/* Postęp: w przeglądarce i, gdy działa lokalny serwer, w pliku data/progress.json.
 * Zapisy z różnych miejsc się łączą, więc wyczyszczenie przeglądarki niczego nie kasuje.
 *
 * log trzyma punkty osobno dla każdego urządzenia: { urządzenie: { dzień: punkty } }.
 * Przy łączeniu bierzemy większą liczbę z tego samego urządzenia i sumujemy
 * urządzenia, więc powtórzone łączenie niczego nie policzy dwa razy. days i xp
 * są z tego wyliczane. epoch to chwila ostatniego „Zacznij od zera”. */

import { addDays, dayOf } from './srs.js';

const KEY = 'open-portuguese.v1';
const LOCAL = new Set(['localhost', '127.0.0.1']);

export const fresh = () => ({
  v: 1, savedAt: 0, epoch: 0, xp: 0, days: {}, log: {}, done: {}, cards: {},
  settings: { goal: 40, audio: true, sounds: true, typing: true },
});

export function normalize(raw) {
  const base = fresh();
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  /* Zapis sprzed synchronizacji ma tylko days. Wspólna nazwa „start” sprawia,
     że kopia przeniesiona plikiem na drugie urządzenie nie policzy się podwójnie. */
  const log = raw.log || (raw.days && Object.keys(raw.days).length ? { start: raw.days } : {});
  return tally({ ...base, ...raw, log, settings: { ...base.settings, ...(raw.settings || {}) } });
}

function tally(state) {
  const days = {};
  for (const one of Object.values(state.log)) for (const [d, n] of Object.entries(one)) days[d] = (days[d] || 0) + n;
  state.days = days;
  state.xp = Object.values(days).reduce((a, b) => a + b, 0);
  return state;
}

function join(a, b, pick) {
  const out = { ...a };
  for (const k of Object.keys(b)) out[k] = k in a ? pick(a[k], b[k]) : b[k];
  return out;
}

/* Łączy dwa zapisy. Ustawienia zostają z pierwszego, bo należą do urządzenia. */
export function merge(a, b) {
  if ((a.epoch || 0) !== (b.epoch || 0)) return { ...((a.epoch || 0) > (b.epoch || 0) ? a : b), settings: a.settings };
  const later = (x, y) => ((y.at || 0) > (x.at || 0) ? y : x);
  return tally({ ...a, savedAt: Math.max(a.savedAt || 0, b.savedAt || 0),
    log: join(a.log, b.log, (x, y) => join(x, y, Math.max)),
    cards: join(a.cards, b.cards, later),
    done: join(a.done, b.done, (x, y) => ({ ...later(x, y), ...(x.n || y.n ? { n: Math.max(x.n || 0, y.n || 0) } : {}) })) });
}

const sorted = v => (v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
export function sameProgress(a, b) {
  const only = s => JSON.stringify(sorted({ epoch: s.epoch || 0, log: s.log, cards: s.cards, done: s.done }));
  return only(a) === only(b);
}

export function newer(a, b) {
  if (!a) return b;
  if (!b) return a;
  return (b.savedAt || 0) > (a.savedAt || 0) ? b : a;
}

/* Seria liczona z dni nauki, a nie trzymana osobno, więc nie może się rozjechać. */
export function streak(days, now) {
  let d = dayOf(now);
  if (!days[d]) d = addDays(d, -1);
  let n = 0;
  while (days[d]) { n++; d = addDays(d, -1); }
  return n;
}

function deviceId() {
  const key = 'open-portuguese.device';
  try {
    const id = localStorage.getItem(key) || Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, id);
    return id;
  } catch { return 'start'; }
}

export class Store {
  constructor(device = deviceId()) { this.state = fresh(); this.device = device; this.remote = false; this.timer = null; this.onSave = null; }

  async load() {
    let local = null;
    try { local = normalize(JSON.parse(localStorage.getItem(KEY))); } catch { /* pierwszy raz albo uszkodzony zapis */ }
    let file = null;
    if (LOCAL.has(location.hostname)) try {
      const r = await fetch('api/progress', { cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) { this.remote = true; file = normalize(await r.json()); }
    } catch { /* bez serwera zostaje sama przeglądarka */ }
    const top = newer(local, file);
    this.state = local && file ? merge(top, top === local ? file : local) : top || fresh();
    /* Prosimy przeglądarkę, żeby nie czyściła zapisu, gdy zabraknie miejsca. */
    if (!this.remote && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return this.state;
  }

  save() {
    this.state.savedAt = Date.now();
    this.write();
    if (this.onSave) this.onSave();
  }

  write() {
    const body = JSON.stringify(this.state);
    try { localStorage.setItem(KEY, body); } catch { /* pełny lub zablokowany magazyn */ }
    if (!this.remote) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), 250);
  }

  async push() {
    try {
      const r = await fetch('api/progress', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.state), keepalive: false });
      if (!r.ok) throw new Error(String(r.status));
      this.failed = false;
    } catch { this.failed = true; }
  }

  addXp(n, now) {
    const d = dayOf(now);
    const mine = this.state.log[this.device] || (this.state.log[this.device] = {});
    mine[d] = (mine[d] || 0) + n;
    tally(this.state);
  }
}
