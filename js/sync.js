/* Wspólny postęp na wszystkich urządzeniach: plik progress.json w prywatnym
 * repozytorium na GitHubie. Klucz dostępu leży tylko w tej przeglądarce
 * i trafia wyłącznie do api.github.com. */

import { merge, normalize, sameProgress } from './store.js';

export const REPO = 'Michal-Gabriel/open-portuguese-postep';
const API = 'https://api.github.com/repos/' + REPO;
const KEY = 'open-portuguese.sync';

export const NEW_KEY_URL = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
  name: 'Open Portuguese', description: 'Learning progress', target_name: REPO.split('/')[0], expires_in: '366', contents: 'write' });

const encode = text => {
  let s = '';
  for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b);
  return btoa(s);
};
const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

class SyncError extends Error {
  constructor(message, fatal) { super(message); this.fatal = fatal; }
}

export class Sync {
  constructor(store, { fetcher = (...a) => fetch(...a), storage = localStorage, onChange = () => {}, onStatus = () => {}, delay = 2000, file = 'progress.json' } = {}) {
    Object.assign(this, { store, fetcher, storage, onChange, onStatus, delay, file, token: '', error: '', at: 0, busy: null, again: false, pending: false, timer: null });
    try { this.token = JSON.parse(storage.getItem(KEY)).token || ''; } catch { /* jeszcze nie połączono */ }
    store.onSave = () => this.soon();
  }

  get on() { return Boolean(this.token); }

  async call(method, path, body, token = this.token) {
    let r;
    try {
      r = await this.fetcher(API + path, { method, cache: 'no-store', body: body && JSON.stringify(body),
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) } });
    } catch { throw new SyncError('Cannot reach GitHub. Your progress is safe in this browser and will sync later.'); }
    if (r.status === 401) throw new SyncError('The key is invalid or has expired. Paste a new one.', true);
    if (r.status === 403 || r.status === 429) {
      if (r.headers.get('x-ratelimit-remaining') === '0' || r.status === 429) throw new SyncError('GitHub is asking for a short break. The app will try again later.');
      throw new SyncError('The key does not allow saving. Set Contents: Read and write in it.', true);
    }
    return r;
  }

  /* Pierwsze połączenie zawsze kończy się zapisem, więc od razu wiadomo, czy klucz wystarcza. */
  async connect(token) {
    token = token.trim();
    const r = await this.call('GET', '', null, token);
    if (r.status === 404) throw new SyncError(`The key cannot see the repository ${REPO}. Select it under Repository access.`, true);
    if (!r.ok) throw new SyncError(`GitHub returned error ${r.status}.`);
    if (!(await r.json()).private) throw new SyncError(`The repository ${REPO} is public. Make it private first.`, true);
    await this.busy;
    this.token = token;
    try { await this.exchange(true); } catch (e) { this.token = ''; throw e; }
    this.storage.setItem(KEY, JSON.stringify({ token }));
    this.error = ''; this.at = Date.now();
  }

  disconnect() {
    clearTimeout(this.timer);
    this.token = ''; this.error = '';
    this.storage.removeItem(KEY);
  }

  soon(ms = this.delay) {
    if (!this.on) return;
    clearTimeout(this.timer);
    this.pending = true;
    this.timer = setTimeout(() => this.run(), ms);
  }

  /* Jedna wymiana naraz. Prośba w trakcie wymiany powtarza ją na końcu. */
  run() {
    if (!this.on) return Promise.resolve();
    if (this.busy) { this.again = true; return this.busy; }
    clearTimeout(this.timer);
    this.pending = false;
    this.busy = (async () => {
      try { do { this.again = false; await this.exchange(); } while (this.again && this.on); this.error = ''; this.at = Date.now(); }
      catch (e) { this.error = e instanceof SyncError ? e.message : `Sync failed (${e.message}).`; }
      finally { this.busy = null; this.onStatus(); }
    })();
    return this.busy;
  }

  async exchange(first = false) {
    const token = this.token;
    for (let i = 0; i < 5; i++) {
      const r = await this.call('GET', `/contents/${this.file}`);
      if (!r.ok && r.status !== 404) throw new SyncError(`GitHub returned error ${r.status}.`);
      if (this.token !== token) return;
      const found = r.ok ? await r.json() : null;
      let remote = null;
      if (found) {
        try { remote = normalize(JSON.parse(decode(found.content))); } catch { /* sprawdzone niżej */ }
        if (!remote) throw new SyncError('The progress file on GitHub is damaged, so it was not overwritten. Earlier versions are in the repository history.', true);
      }
      if (this.token !== token) return;
      /* Od tego miejsca do zapisu w przeglądarce nic nie czeka na sieć, więc
         odpowiedź udzielona w trakcie pobierania nie może się zgubić. */
      const mine = this.store.state;
      if (remote && first && i === 0) mine.epoch = remote.epoch;
      const both = remote ? merge(mine, remote) : mine;
      const changed = !sameProgress(both, mine);
      if (changed || first) { this.store.state = both; this.store.write(); }
      if (changed) this.onChange();
      if (remote && sameProgress(both, remote) && !first) return;
      const { settings, ...progress } = this.store.state;
      const put = await this.call('PUT', `/contents/${this.file}`, { message: 'Progress', content: encode(JSON.stringify(progress)), ...(found ? { sha: found.sha } : {}) });
      if (put.ok) return;
      /* 409 i 422: inne urządzenie zapisało w tej samej chwili. Pobieramy i łączymy jeszcze raz. */
      if (put.status === 404) throw new SyncError('The key does not allow saving. Set Contents: Read and write in it.', true);
      if (put.status !== 409 && put.status !== 422) throw new SyncError(`GitHub returned error ${put.status}.`);
    }
    throw new SyncError('Another device keeps saving. The app will try again later.');
  }
}
