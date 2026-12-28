/* Open Portuguese: ekrany i przebieg sesji. Układanie zadań jest w engine.js. */

import { BASICS, FILES, GRAMMAR, lookup, parseBasics, parseCourse, parseGrammar, pathUnits, suggested } from './course.js';
import { buildFormIndex } from './forms.js';
import { RULES, RULE_BY_ID } from './bridges.js';
import { basicsPlan, check, jumpPlan, lessonPlan, make, overlap, practicePlan, shuffle } from './engine.js';
import { bare, core, tokens, unaccent } from './text.js';
import { pronounce } from './pronounce.js';
import { Store, fresh, merge, normalize, streak } from './store.js';
import { NEW_KEY_URL, REPO, Sync } from './sync.js';
import { LEVELS, dayOf, dueWords, firstCard, grade, levelOf } from './srs.js';
import { canSay, chime, hush, loadAudio, speak } from './audio.js';
import { capy, h, icon } from './dom.js';

const root = document.getElementById('app');
const store = new Store();
const sync = new Sync(store, {
  /* Przyszedł postęp z innego urządzenia. Nie przerysowujemy ekranu komuś, kto właśnie pisze. */
  onChange: () => { if (course && !ses && !document.querySelector('dialog[open]') && !(document.activeElement && document.activeElement.matches('input'))) route(); },
  onStatus: () => { if (course && !ses) { const p = document.getElementById('sync-status'); if (p) p.replaceWith(syncStatus()); } },
});
let course;
let ses = null;

const S = () => store.state;
const COLORS = ['#0b7d53', '#1d5fbf', '#6a3d9a', '#c2374f', '#b4530f'];
const colorOf = u => COLORS[(u.n + COLORS.length - 1) % COLORS.length];
const PRAISE = ['Isso!', 'Muito bem!', 'Boa!', 'Perfeito!', 'Arrasou!', 'Legal!'];

const nWords = n => `${n} ${n === 1 ? 'word' : 'words'}`;

/* ================= postęp ================= */

const isDone = l => Boolean(S().done[l.id]);
/* Małe słowa są zawsze otwarte i niczego nie blokują. */
const nextOnRoute = () => course.lessons.find(l => !isDone(l)) || null;
const currentLesson = () => suggested(course, isDone);
const isOpen = l => l.kind === 'basics' || isDone(l) || l === nextOnRoute();
const known = () => Object.keys(S().cards).filter(id => course.byId.has(id));
const due = () => dueWords(S().cards).filter(id => course.byId.has(id)).map(id => course.byId.get(id));
const today = () => S().days[dayOf()] || 0;

/* Jaka część słów w napisach filmowych to formy, które już były na lekcjach. */
function coverage() {
  const ids = known();
  if (!ids.length) return 0;
  return Math.round(ids.reduce((s, id) => s + (course.rank.share[id] || 0), course.rank.base) / 10);
}

/* ================= drobne elementy ================= */

function sayButton(text, big) {
  const main = h('button', { class: 'say' + (big ? ' big' : ''), type: 'button', 'aria-label': 'Listen', onclick: e => { e.stopPropagation(); speak(text); } }, icon('sound'));
  if (!big) return main;
  return h('div', { class: 'say-row' }, main,
    h('button', { class: 'say slow', type: 'button', 'aria-label': 'Listen slowly', onclick: () => speak(text, true) }, icon('slow')));
}

/* Zdanie, którego każde słowo można dotknąć, żeby zobaczyć, skąd się wzięło. */
function sentence(text, { focus, blank } = {}) {
  const box = h('span', { class: 'pt-line', lang: 'pt-BR' });
  const parts = tokens(text);
  const target = blank ? blank.toLowerCase().split(/\s+/) : [];
  let hidden = 0;
  parts.forEach((t, i) => {
    if (i) box.append(' ');
    const c = core(t);
    if (hidden < target.length && c === core(target[hidden])
        && (hidden || target.every((x, k) => core(parts[i + k] || '') === core(x)))) {
      if (!hidden) box.append(h('span', { class: 'blank', 'aria-label': 'gap' }, '\u00a0'));
      hidden++;
      const tail = /[?!.,]+$/.exec(t);
      if (hidden === target.length && tail) box.append(tail[0]);
      return;
    }
    const hit = lookup(t, course.forms, course.extras, focus);
    if (!hit.word && !hit.extra) { box.append(t); return; }
    const b = h('button', { class: 'tok' + (focus && (focus.small ? i === parts.findIndex(x => core(x) === focus.form) : hit.word === focus) ? ' focus' : ''), type: 'button' }, t);
    b.addEventListener('click', e => { e.stopPropagation(); showHint(b, hit); });
    box.append(b);
  });
  return box;
}

let tip = null;
function closeHint() { if (tip) { tip.remove(); tip = null; } }
function showHint(at, hit) {
  closeHint();
  const w = hit.word;
  tip = h('div', { class: 'tip', role: 'status' },
    w && !hit.extra ? [h('b', { lang: 'pt-BR' }, w.pt), h('span', null, w.en), h('i', { lang: 'es' }, 'Spanish ' + w.es)]
      : [h('b', { lang: 'pt-BR' }, hit.form), h('span', null, hit.extra)]);
  document.body.append(tip);
  const r = at.getBoundingClientRect();
  const x = Math.min(Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2), innerWidth - tip.offsetWidth - 8);
  const below = r.bottom + tip.offsetHeight + 12 < innerHeight;
  tip.style.left = x + 'px';
  tip.style.top = (below ? r.bottom + 6 : r.top - tip.offsetHeight - 6) + 'px';
}
document.addEventListener('click', closeHint);
addEventListener('scroll', closeHint, true);

function sound(w) {
  const box = h('span', { class: 'ipa', title: 'Approximate pronunciation: vowels as in Spanish, consonants as in English. The recording is the real model.' });
  box.append('[');
  for (const c of pronounce(w.pt)) box.append(c !== c.toLowerCase() ? h('b', null, c.toLowerCase()) : c);
  box.append(']');
  return box;
}

function chips(w) {
  const out = [];
  if (w.kin === 'same') out.push(h('span', { class: 'chip same' }, 'same as in Spanish'));
  w.rules.forEach(id => { const r = RULE_BY_ID.get(id); out.push(h('span', { class: 'chip rule' }, `${r.from} → ${r.to}`)); });
  if (w.swap) out.push(h('span', { class: 'chip swap' }, 'different gender than in Spanish'));
  return out;
}

function trapBox(w) {
  if (!w.trap) return null;
  return h('p', { class: 'trap-box' }, h('b', null, 'Trap. '), 'Spanish ', h('i', { lang: 'es' }, w.trap.es), ` means “${w.trap.en}”.`);
}

function wordCard(w) {
  return h('article', { class: 'card word' },
    h('div', { class: 'word-top' }, sayButton(w.pt, true)),
    h('h2', { class: 'pt', lang: 'pt-BR' }, w.pt), sound(w),
    h('p', { class: 'en' }, w.en),
    h('p', { class: 'es' }, 'in Spanish ', h('b', { lang: 'es' }, w.es)),
    h('div', { class: 'chips' }, chips(w)),
    trapBox(w),
    w.note && h('p', { class: 'note' }, w.note),
    h('div', { class: 'example' }, sayButton(w.sentence.pt), h('div', null, sentence(w.sentence.pt, { focus: w }), h('p', { class: 'tr' }, w.sentence.en))));
}

function dialog(title, body, actions) {
  const d = h('dialog', { class: 'dlg', 'aria-label': title });
  const close = () => { d.close(); d.remove(); };
  d.append(h('div', { class: 'dlg-head' }, h('h2', null, title), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, icon('close'))),
    h('div', { class: 'dlg-body' }, body), actions ? h('div', { class: 'dlg-foot' }, actions(close)) : '');
  d.addEventListener('click', e => { if (e.target === d) close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return close;
}

/* ================= szkielet ================= */

const TABS = [['', 'map', 'Path'], ['review', 'repeat', 'Review'], ['bridges', 'bridge', 'Bridges'], ['words', 'words', 'Words'], ['settings', 'gear', 'Settings']];

function shell(tab, ...main) {
  const n = due().length;
  root.className = 'shell';
  root.replaceChildren(
    h('nav', { class: 'nav', 'aria-label': 'Main' },
      h('a', { class: 'brand', href: '#/' }, capy('calm', 'brand-capy'), h('span', null, 'Open', h('br'), 'Portuguese')),
      TABS.map(([id, ic, label]) => h('a', { class: 'tab', href: '#/' + id, 'aria-current': tab === id ? 'page' : null },
        icon(ic), h('span', null, label), id === 'review' && n ? h('em', { 'aria-label': `to review: ${n}` }, n > 99 ? '99+' : String(n)) : null))),
    h('main', { class: 'main' }, main));
}

function stats() {
  const goal = S().settings.goal;
  const t = today();
  const s = streak(S().days);
  const cell = (cls, big, small) => h('div', { class: 'stat ' + cls }, h('b', null, big), h('span', null, small));
  return h('section', { class: 'stats', 'aria-label': 'Progress' },
    cell('fire', String(s), 'day streak'),
    h('div', { class: 'stat goal' }, h('b', null, `${t}/${goal}`), h('span', null, 'points today'),
      h('progress', { max: String(goal), value: String(Math.min(t, goal)), 'aria-label': 'Daily goal' })),
    cell('words', `${known().length}`, 'of 1000 words'),
    cell('cover', `${coverage()}%`, 'of words in film subtitles'));
}

/* ================= trasa ================= */

const OFFSETS = [0, 46, 66, 34, -20, -46];

function viewMap() {
  const cur = currentLesson();
  const n = due().length;
  shell('', stats(),
    n > 0 && h('a', { class: 'callout', href: '#/review' }, icon('repeat'),
      h('span', null, h('b', null, `${nWords(n)} to review.`), ' Start with these before taking new ones.')),
    store.failed && h('p', { class: 'warn' }, 'Could not save your progress to the file. It is kept in this browser. Check that the server is running.'),
    sync.error && h('p', { class: 'warn' }, 'Your progress did not reach GitHub. ', h('a', { href: '#/settings' }, 'Check in Settings')),
    pathUnits(course).map(u => unitBlock(u, cur)),
    h('div', { class: 'finish' }, capy(cur ? 'calm' : 'happy'), h('p', null, cur ? 'Manaus. This is where the thousand words end.' : 'A thousand words behind you. Parabéns!')));
  if (cur) {
    const node = document.getElementById('n-' + cur.id);
    if (node && cur !== course.lessons[0]) requestAnimationFrame(() => node.scrollIntoView({ block: 'center' }));
  }
}

function unitBlock(u, cur) {
  const locked = !isOpen(u.lessons[0]);
  const done = u.lessons.filter(isDone).length;
  return h('section', { class: 'unit' + (locked ? ' locked' : ''), style: `--unit:${colorOf(u)}`, 'aria-label': u.n ? `Unit ${u.n}: ${u.title}` : u.title },
    h('header', { class: 'unit-head' },
      h('div', null, h('p', { class: 'where' }, u.n ? `${u.n}. ${u.place}` : u.place), h('h2', null, u.title), h('p', { class: 'sub' }, u.subtitle)),
      h('button', { class: 'tip-btn', type: 'button', onclick: () => openTip(u) }, icon('bulb'), 'Tips')),
    h('div', { class: 'path' }, u.lessons.map((l, i) => lessonNode(l, i, cur))),
    locked ? h('button', { class: 'jump', type: 'button', onclick: () => startJump(u) }, icon('skip'), 'I know this, jump here')
      : h('p', { class: 'unit-count' }, `${done} of ${u.lessons.length}`));
}

function lessonNode(l, i, cur) {
  const done = isDone(l);
  const now = l === cur;
  const open = isOpen(l);
  const cup = l.kind === 'review' || l.review;
  const label = cup ? 'Unit review' : `Lesson ${l.n}`;
  const side = l.unit.n % 2 ? 1 : -1;
  return h('div', { class: 'node-wrap', style: `--x:${OFFSETS[i] * side}px`, id: 'n-' + l.id },
    now && h('span', { class: 'bubble' }, done ? 'Again' : 'Start'),
    h('button', { class: `node ${done ? 'done' : now ? 'now' : open ? 'free' : 'shut'}`, type: 'button', disabled: !open,
      'aria-label': `${label}, ${done ? 'completed' : now ? 'next' : open ? 'open' : 'locked'}`,
      onclick: () => startLesson(l) }, icon(cup ? 'cup' : done ? 'check' : open ? 'star' : 'lock')),
    h('span', { class: 'node-label' }, l.label ? l.label : l.kind === 'review' ? 'Review' : l.words.slice(0, 2).map(w => bare(w.pt)).join(', ')));
}

function ruleTable(l) {
  return h('ul', { class: 'rule-table' }, l.rows.map(r => h('li', null, sayButton(r.example),
    h('i', { lang: 'es' }, r.es), h('b', { lang: 'pt-BR' }, r.pt),
    h('span', null, h('span', { lang: 'pt-BR' }, r.example), h('small', null, r.en)))));
}

function grammarTable(t) {
  const cell = (x, i) => {
    const { lang } = t.cols[i];
    if (lang === 'pt-BR' && canSay(x)) return h('td', { class: 'pt' }, h('button', { class: 'tok', type: 'button', lang, onclick: () => speak(x) }, x));
    return i ? h('td', { class: lang === 'pt-BR' ? 'pt' : lang, lang }, x) : h('th', { scope: 'row' }, x);
  };
  return h('section', { class: 'grammar' }, h('h3', null, t.title),
    h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': t.title }, h('table', null,
      h('thead', null, h('tr', null, t.cols.map(c => h('th', { scope: 'col' }, c.name)))),
      h('tbody', null, t.rows.map(r => h('tr', null, r.map(cell)))))),
    t.notes.map(n => h('p', null, n)));
}

function openTip(u) {
  if (!u.n) { dialog(u.title, u.lessons.filter(l => l.rows.length).map(l => [h('h3', null, l.subtitle), ruleTable(l)])); return; }
  dialog(`${u.title}`, [
    h('p', { class: 'tip-text' }, u.tip),
    (course.grammar.get(u.n) || []).map(grammarTable),
    h('h3', null, 'Words in this unit'),
    h('ul', { class: 'mini' }, u.words.map(w => h('li', null, h('b', { lang: 'pt-BR' }, w.pt), h('span', null, w.en))))]);
}

/* ================= sesja ================= */

function begin(opts) {
  hush();
  ses = { i: 0, missed: new Set(), firstTry: 0, asked: 0, lives: null, repeat: new Set(), ...opts };
  ses.total = ses.plan.length;
  setUp();
  renderSession();
}

const sesOpts = () => ({ audio: S().settings.audio });

function startLesson(l) {
  if (l.kind === 'basics') { begin({ mode: 'lesson', lesson: l, title: l.subtitle, plan: basicsPlan(l) }); return; }
  begin({ mode: 'lesson', lesson: l, title: l.kind === 'review' ? `Review: ${l.unit.title}` : l.unit.title, plan: lessonPlan(course, l, sesOpts()) });
}

function startReview(words) {
  begin({ mode: 'review', title: 'Review', plan: practicePlan(course, words, sesOpts()) });
}

function startJump(u) {
  const skipped = course.lessons.filter(l => l.unit.n < u.n && !isDone(l) && l.kind === 'lesson').flatMap(l => l.words);
  dialog(`Jump to unit ${u.n}`, [
    h('p', null, `The test has 18 questions from the ${nWords(skipped.length)} you will skip. You can make three mistakes.`),
    h('p', null, 'If you pass, the earlier lessons are marked as done and their words go into your reviews.')],
  close => h('button', { class: 'btn', type: 'button', onclick: () => {
    close();
    begin({ mode: 'jump', unit: u, skipped, lives: 3, title: `Jump: ${u.title}`, plan: jumpPlan(course, skipped, sesOpts()) });
  } }, 'Start the test'));
}

function startBridge(rule) {
  const words = shuffle(course.words.filter(w => w.rules.includes(rule.id) && (w.kin === 'near' || !bare(w.esBest).includes(' ')))).slice(0, 10);
  begin({ mode: 'drill', back: '#/bridges', title: `${rule.from} → ${rule.to}`, plan: words.map(w => make.bridge(course, w)) });
}

function startTraps() {
  const seen = course.words.filter(w => w.trap && !/^(only|also)\b/.test(w.trap.en) && !overlap(w.trap.en, w.en));
  begin({ mode: 'drill', back: '#/bridges', title: 'False friends', plan: shuffle(seen).slice(0, 12).map(w => make.trap(course, w, Math.random, 999)) });
}

const cur = () => ses.plan[ses.i];

function setUp() {
  Object.assign(ses, { state: 'open', pick: null, built: [], result: null, text: '', nudge: '' });
  closeHint();
}

function leave() {
  const out = () => { hush(); const to = ses && ses.back; ses = null; if (to && location.hash !== to) location.hash = to; else route(); };
  if (ses.finished || ses.i === 0) return out();
  return dialog('Stop here?', h('p', null, 'Your answers from this session will not be saved.'), close => [
    h('button', { class: 'btn ghost', type: 'button', onclick: () => { close(); out(); } }, 'Stop'),
    h('button', { class: 'btn', type: 'button', onclick: close }, 'Keep learning')]);
}

const PROMPTS = {
  rule: 'Small words', fill: 'Type the missing word', teach: 'New word', gift: 'You already know these from Spanish', mean: 'What does this mean?', pick: 'How do you say this in Brazilian?',
  listen: 'Which word do you hear?', type: 'Write it in Brazilian', bridge: 'Turn the Spanish into Brazilian',
  trap: 'Careful, a trap. What does it really mean?', gender: 'Which gender is it in Portuguese?', gap: 'Complete the sentence',
  build: 'Build this in Brazilian', hear: 'Build what you hear',
};

const isSentence = ex => ex.type === 'build' || ex.type === 'hear';
const byTyping = ex => ex.type === 'type' || ex.type === 'fill' || ex.type === 'bridge' || (isSentence(ex) && S().settings.typing);
const promptOf = ex => (isSentence(ex) && byTyping(ex) ? (ex.type === 'hear' ? 'Write what you hear' : 'Write this in Brazilian') : PROMPTS[ex.type]);

function renderSession() {
  if (ses.finished) return renderDone();
  const ex = cur();
  const stage = h('div', { class: 'stage' }, h('h1', { class: 'prompt' }, promptOf(ex)));
  STAGE[ex.type](stage, ex);
  root.className = 'session';
  root.replaceChildren(
    h('header', { class: 'ses-head' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Quit', onclick: leave }, icon('close')),
      h('progress', { class: 'bar', max: String(ses.plan.length), value: String(ses.i), 'aria-label': 'Session progress' }),
      ses.lives != null ? h('span', { class: 'lives', 'aria-label': `Mistakes left: ${ses.lives}` }, `${ses.lives} ♥`) : null),
    h('main', { class: 'ses-main' }, stage), foot(ex));
  const field = root.querySelector('input.answer');
  if (field && ses.state === 'open') field.focus({ preventScroll: true });
  autoplay(ex);
  return undefined;
}

let played = null;
function autoplay(ex) {
  if (ses.state !== 'open' || played === ex) return;
  played = ex;
  if (ex.type === 'teach' || ex.type === 'listen' || (ex.type === 'mean' && S().settings.audio)) speak(ex.w.pt);
  if (ex.type === 'hear') speak(ex.w.sentence.pt);
}

function options(ex, labels, cls, lang) {
  return h('div', { class: 'options ' + (cls || ''), role: 'group' }, labels.map((t, i) => {
    let st = '';
    if (ses.state === 'done') st = i === ex.answer ? ' right' : i === ses.pick ? ' wrong' : '';
    else if (ses.pick === i) st = ' sel';
    return h('button', { class: 'option' + st, type: 'button', lang, disabled: ses.state === 'done', 'aria-pressed': String(ses.pick === i),
      onclick: () => {
        ses.pick = i;
        if ((ex.type === 'pick' || ex.type === 'listen') && S().settings.audio) speak(t);
        renderSession();
      } }, h('kbd', null, String(i + 1)), h('span', null, t));
  }));
}

function skipAudio(ex) {
  if (ses.state !== 'open') return null;
  return h('button', { class: 'link', type: 'button', onclick: () => {
    const swap = e => (e.type === 'listen' ? make.mean(course, e.w, Math.random) : e.type === 'hear' ? make.build(course, e.w, Math.random) : e);
    ses.plan = ses.plan.map((e, i) => (i >= ses.i ? swap(e) : e));
    hush(); setUp(); renderSession();
  } }, 'I can\'t listen now');
}

function answerField(ex) {
  const input = h('input', { class: 'answer', type: 'text', lang: 'pt-BR', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    'aria-label': 'Your answer', placeholder: ex.type === 'fill' ? 'one small word' : isSentence(ex) ? 'type the whole sentence' : ex.w.gender ? 'with the article: o or a' : 'type here', disabled: ses.state === 'done' });
  input.value = ses.text;
  const sync = () => { ses.text = input.value; const b = root.querySelector('.ses-foot .btn:last-child'); if (b) b.disabled = !input.value.trim(); };
  input.addEventListener('input', sync);
  const keys = h('div', { class: 'letters' }, [...'ãõçáéíóúâêôà'].map(c => h('button', { type: 'button', tabIndex: -1, disabled: ses.state === 'done', onclick: () => {
    const [a, b] = [input.selectionStart, input.selectionEnd];
    input.setRangeText(c, a, b, 'end'); input.focus(); sync();
  } }, c)));
  return [input, ses.state === 'open' && keys];
}

/* Zdanie można napisać albo ułożyć z klocków. Wybór zostaje na następne razy. */
function sentenceStage(stage, ex) {
  if (byTyping(ex)) stage.append(...answerField(ex).filter(Boolean), ses.nudge ? h('p', { class: 'nudge', role: 'status' }, ses.nudge) : '');
  else tilesStage(stage, ex);
  if (ses.state === 'open') {
    stage.append(h('button', { class: 'link', type: 'button', onclick: () => {
      S().settings.typing = !S().settings.typing; store.save();
      ses.text = ''; ses.built = []; ses.nudge = null; renderSession();
    } }, byTyping(ex) ? 'I\'d rather use tiles' : 'I\'d rather type'));
  }
}

function tilesStage(stage, ex) {
  const row = h('div', { class: 'answer-row', 'aria-label': 'Your sentence' }, ses.built.map((k, pos) =>
    h('button', { class: 'tile', type: 'button', lang: 'pt-BR', disabled: ses.state === 'done', onclick: () => { ses.built.splice(pos, 1); renderSession(); } }, ex.bank[k])));
  const bank = h('div', { class: 'bank' }, ex.bank.map((t, k) => {
    const used = ses.built.includes(k);
    return h('button', { class: 'tile' + (used ? ' used' : ''), type: 'button', lang: 'pt-BR', disabled: used || ses.state === 'done', onclick: () => { ses.built.push(k); renderSession(); } }, t);
  }));
  stage.append(row, bank);
}

const isPassive = ex => ['teach', 'gift', 'rule'].includes(ex.type);

const STAGE = {
  rule: (s, { lesson: l }) => { s.firstChild.textContent = l.subtitle; s.append(ruleTable(l), ...l.notes.map(n => h('p', { class: 'rule-note' }, n))); },
  teach: (s, ex) => s.append(wordCard(ex.w)),
  gift: (s, ex) => s.append(h('p', { class: 'lead' }, 'They mean the same and look almost identical. Just listen to how they sound.'),
    h('ul', { class: 'gift' }, ex.words.map(w => h('li', null, sayButton(w.pt), h('div', null, h('b', { lang: 'pt-BR' }, w.pt), sound(w), h('span', { class: 'en' }, w.en)), h('i', { lang: 'es' }, w.esBest))))),
  mean: (s, ex) => s.append(h('div', { class: 'ask' }, sayButton(ex.w.pt), h('strong', { lang: 'pt-BR' }, ex.w.pt)), options(ex, ex.options)),
  pick: (s, ex) => s.append(h('div', { class: 'ask' }, h('strong', null, ex.w.en)), options(ex, ex.options, 'pt', 'pt-BR')),
  listen: (s, ex) => s.append(h('div', { class: 'ask' }, sayButton(ex.w.pt, true)), options(ex, ex.options, 'pt', 'pt-BR'), skipAudio(ex) || ''),
  type: (s, ex) => s.append(h('div', { class: 'ask' }, h('strong', null, ex.w.en)), ...answerField(ex).filter(Boolean),
    ses.nudge ? h('p', { class: 'nudge', role: 'status' }, ses.nudge) : '',
    ses.state === 'open' ? h('button', { class: 'link', type: 'button', onclick: () => { ses.nudge = `In Spanish: ${ex.w.es}`; renderSession(); } }, 'Give me the Spanish') : ''),
  bridge: (s, ex) => s.append(h('div', { class: 'ask' }, h('strong', { lang: 'es' }, ex.w.esBest), h('span', { class: 'gloss' }, ex.w.en)),
    h('p', { class: 'hint-rule' }, ex.w.rules.map(id => RULE_BY_ID.get(id)).map(r => h('span', { class: 'chip rule' }, `${r.from} → ${r.to}`))), ...answerField(ex).filter(Boolean)),
  trap: (s, ex) => s.append(h('div', { class: 'ask' }, sayButton(ex.w.pt), h('strong', { lang: 'pt-BR' }, ex.w.pt)), options(ex, ex.options)),
  gender: (s, ex) => s.append(h('div', { class: 'ask' }, h('strong', { lang: 'pt-BR' }, bare(ex.w.pt)), h('span', { class: 'gloss' }, `${ex.w.en}, in Spanish ${ex.w.esBest}`)),
    options(ex, ex.options.map(a => `${a} ${bare(ex.w.pt)}`), 'two pt', 'pt-BR')),
  gap: (s, ex) => s.append(h('div', { class: 'sentence' }, sentence(ex.w.sentence.pt, { focus: ex.w, blank: ses.state === 'done' ? null : ex.w.form }), h('p', { class: 'tr' }, ex.w.sentence.en)),
    options(ex, ex.options, 'two pt', 'pt-BR')),
  fill: (s, ex) => s.append(h('div', { class: 'sentence' }, sentence(ex.w.sentence.pt, { focus: ex.w, blank: ses.state === 'done' ? null : ex.w.form }), h('p', { class: 'tr' }, ex.w.sentence.en)), ...answerField(ex).filter(Boolean)),
  build: (s, ex) => { s.append(h('div', { class: 'ask line' }, capy('calm', 'mini-capy'), h('p', { class: 'speech' }, ex.w.sentence.en))); sentenceStage(s, ex); },
  hear: (s, ex) => { s.append(h('div', { class: 'ask' }, sayButton(ex.w.sentence.pt, true))); sentenceStage(s, ex); s.append(skipAudio(ex) || ''); },
};

function ready(ex) {
  if (isPassive(ex)) return true;
  if (byTyping(ex)) return Boolean(ses.text.trim());
  if (isSentence(ex)) return ses.built.length > 0;
  return ses.pick != null;
}

function foot(ex) {
  const r = ses.result;
  const passive = isPassive(ex);
  if (ses.state === 'open') {
    return h('footer', { class: 'ses-foot' }, h('div', { class: 'foot-in' },
      !passive ? h('button', { class: 'btn ghost', type: 'button', onclick: () => submit(true) }, 'I don\'t know') : h('span'),
      h('button', { class: 'btn', type: 'button', disabled: !ready(ex), onclick: () => (passive ? next() : submit()) }, passive ? 'Continue' : 'Check')));
  }
  return h('footer', { class: 'ses-foot ' + (r.ok ? 'ok' : 'bad') }, h('div', { class: 'foot-in' },
    capy(r.ok ? 'happy' : 'sad', 'foot-capy'),
    h('div', { class: 'verdict', role: 'status' }, h('b', null, r.ok ? ses.praise : 'Not yet.'), solution(ex, r)),
    h('button', { class: 'btn' + (r.ok ? '' : ' red'), type: 'button', onclick: next }, 'Continue')));
}

function solution(ex, r) {
  const w = ex.w;
  const whole = ex.type === 'build' || ex.type === 'hear' || ex.type === 'gap' || ex.type === 'fill';
  return h('div', { class: 'solution' },
    r.note ? h('p', { class: 'r-note' }, r.note) : null,
    w.why ? h('p', { class: 'r-note' }, w.why) : null,
    whole ? [h('p', null, sayButton(w.sentence.pt), sentence(w.sentence.pt, { focus: w })), ex.type !== 'gap' ? h('p', { class: 'tr' }, w.sentence.en) : null]
      : h('p', null, sayButton(w.pt), h('b', { lang: 'pt-BR' }, w.pt), ` is “${w.en}”`),
    ex.type === 'trap' ? h('p', null, 'Spanish ', h('i', { lang: 'es' }, w.trap.es), ` is “${w.trap.en}”.`) : null);
}

function submit(giveUp) {
  const ex = cur();
  if (ses.state !== 'open' || (!giveUp && !ready(ex))) return;
  const answer = byTyping(ex) ? ses.text : isSentence(ex) ? ses.built.map(k => ex.bank[k]) : ses.pick;
  const r = giveUp ? { ok: false } : check(ex, answer, course);
  if (r.retry) { ses.nudge = r.note; if (!r.keep) ses.text = ''; renderSession(); return; }
  ses.state = 'done';
  ses.result = r;
  ses.praise = PRAISE[Math.floor(Math.random() * PRAISE.length)];
  if (!ses.repeat.has(ex)) { ses.asked++; if (r.ok) ses.firstTry++; }
  if (!r.ok) {
    ses.missed.add(ex.w);
    if (ses.lives != null) ses.lives--;
    else {
      /* Zadanie wraca na koniec, aż się uda, z kafelkami w nowej kolejności. */
      const again = { ...ex };
      if (again.bank) again.bank = shuffle(again.bank);
      ses.plan.push(again);
      ses.repeat.add(again);
    }
  }
  if (S().settings.sounds) chime(r.ok);
  renderSession();
  if (S().settings.audio) {
    const text = ['build', 'hear', 'gap', 'fill'].includes(ex.type) ? ex.w.sentence.pt : ex.w.pt;
    setTimeout(() => { if (ses && ses.state === 'done' && cur() === ex) speak(text); }, S().settings.sounds ? 380 : 0);
  }
  const b = root.querySelector('.ses-foot .btn:last-child');
  if (b) b.focus({ preventScroll: true });
}

function next() {
  hush();
  if (ses.lives != null && ses.lives < 0) return finish(false);
  ses.i++;
  if (ses.i >= ses.plan.length) return finish(true);
  setUp();
  scrollTo(0, 0);
  return renderSession();
}

function learn(w, clean) {
  const c = S().cards[w.id];
  S().cards[w.id] = c ? grade(c, clean) : firstCard(w.kin, clean);
}

function finish(passed) {
  const before = streak(S().days);
  let xp = 0;
  const words = new Set(ses.plan.flatMap(e => e.words || [e.w]));
  if (ses.mode === 'jump') {
    if (passed) {
      xp = 30;
      course.lessons.filter(l => l.unit.n < ses.unit.n && !isDone(l)).forEach(l => { S().done[l.id] = { at: Date.now(), jump: true }; });
      ses.skipped.forEach(w => { if (!S().cards[w.id]) S().cards[w.id] = spread(w, !ses.missed.has(w)); });
    }
  } else {
    xp = ses.mode === 'lesson' ? 15 : Math.max(5, Math.min(15, words.size));
    if (!ses.missed.size) xp += 5;
    if (ses.mode === 'lesson') {
      const old = S().done[ses.lesson.id];
      S().done[ses.lesson.id] = { at: Date.now(), n: ((old && old.n) || 0) + 1 };
    }
    /* Ćwiczenie jednej reguły to rozgrzewka: nie dokłada słów, których lekcje jeszcze nie uczyły. */
    words.forEach(w => { if (w.small) return; if (ses.mode !== 'drill') learn(w, !ses.missed.has(w)); else if (S().cards[w.id]) learn(w, !ses.missed.has(w)); });
  }
  if (xp) store.addXp(xp);
  store.save();
  Object.assign(ses, { finished: true, passed, xp, count: words.size, streakUp: streak(S().days) > before });
  renderSession();
}

/* Po przeskoku setki słów miałyby termin tego samego dnia. Rozkładamy je na dwa tygodnie. */
function spread(w, clean) {
  const card = firstCard(w.kin, clean);
  if (!clean) return card;
  const days = 3 + (w.order % 12);
  return { ...card, interval: days, due: dayOf(Date.now() + days * 864e5) };
}

function renderDone() {
  const pct = ses.asked ? Math.round(100 * ses.firstTry / ses.asked) : 100;
  const missed = [...ses.missed];
  root.className = 'session';
  const after = ses.mode !== 'lesson' ? null : (ses.lesson.kind === 'basics' && course.basics.lessons.find(l => !isDone(l))) || currentLesson();
  root.replaceChildren(h('main', { class: 'finale' },
    capy(ses.passed ? 'happy' : 'sad', 'finale-capy'),
    h('h1', null, ses.passed ? (ses.mode === 'jump' ? 'Jump passed' : 'Done!') : 'Not this time'),
    ses.passed ? h('div', { class: 'finale-stats' },
      h('div', null, h('b', null, `+${ses.xp}`), h('span', null, 'points')),
      h('div', null, h('b', null, `${pct}%`), h('span', null, 'right first time')),
      h('div', null, h('b', null, String(streak(S().days))), h('span', null, 'day streak')))
      : h('p', null, 'You ran out of spare mistakes. Do a few more lessons in order and try again.'),
    missed.length ? h('section', { class: 'missed' }, h('h2', null, missed[0].small ? 'Watch out for these' : 'These words will come back sooner'),
      h('ul', { class: 'mini' }, missed.map(w => (w.small ? { pt: w.sentence.pt, en: w.en } : w)).map(w => h('li', null, sayButton(w.pt), h('b', { lang: 'pt-BR' }, w.pt), h('span', null, w.en))))) : null,
    h('div', { class: 'finale-btns' },
      after ? h('button', { class: 'btn', type: 'button', onclick: () => startLesson(after) }, 'Next lesson') : null,
      h('button', { class: 'btn' + (after ? ' ghost' : ''), type: 'button', onclick: leave }, 'Back'))));
  const b = root.querySelector('.finale-btns .btn');
  if (b) b.focus({ preventScroll: true });
}

addEventListener('keydown', e => {
  if (!ses || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (ses.finished) return;
  const typing = e.target.matches && e.target.matches('input');
  if (e.key === 'Enter') {
    if (e.target.matches && e.target.matches('.tile, .tok, .say, .link, .icon-btn, .ghost')) return;
    e.preventDefault();
    if (e.repeat) return;
    const ex = cur();
    if (ses.state === 'done' || isPassive(ex)) next(); else submit();
  } else if (!typing && /^[1-4]$/.test(e.key) && ses.state === 'open') {
    const o = root.querySelectorAll('.option')[Number(e.key) - 1];
    if (o) o.click();
  } else if (e.key === 'Escape') leave();
});

/* ================= powtórka ================= */

function viewReview() {
  const list = due();
  const learned = known().map(id => course.byId.get(id));
  const weak = learned.slice().sort((a, b) => S().cards[a.id].ease - S().cards[b.id].ease || S().cards[a.id].interval - S().cards[b.id].interval).slice(0, 15);
  const counts = LEVELS.map(l => ({ ...l, n: course.words.filter(w => levelOf(S().cards[w.id]) === l.id).length }));
  shell('review', h('h1', null, 'Review'),
    h('section', { class: 'card hero' }, capy(list.length ? 'calm' : 'happy'),
      h('div', null,
        h('p', { class: 'hero-line' }, list.length ? `${nWords(list.length)} waiting today` : learned.length ? 'All reviewed for today' : 'Nothing to review yet'),
        h('p', null, list.length ? 'Words come back just before you would forget them.' : learned.length ? 'You can practise your weakest words or take a new lesson.' : 'Do your first lesson and its words will show up here tomorrow.'),
        list.length ? h('button', { class: 'btn', type: 'button', onclick: () => startReview(list.slice(0, 15)) }, 'Review now') : null,
        !list.length && learned.length ? h('button', { class: 'btn', type: 'button', onclick: () => startReview(weak) }, 'Practise the weakest') : null,
        !learned.length ? h('a', { class: 'btn', href: '#/' }, 'Go to lessons') : null)),
    h('h2', null, 'Your thousand words'),
    h('div', { class: 'levels' }, h('div', { class: 'level-bar' }, counts.map(c => h('i', { class: c.id, style: `flex:${c.n}` }))),
      h('ul', null, counts.map(c => h('li', { class: c.id }, h('b', null, String(c.n)), ' ', c.label.toLowerCase())))));
}

/* ================= mosty ================= */

function viewBridges() {
  const traps = course.words.filter(w => w.trap);
  const same = course.words.filter(w => w.kin === 'same').length;
  const near = course.words.filter(w => w.kin === 'near').length;
  shell('bridges', h('h1', null, 'Bridges from Spanish'),
    h('p', { class: 'lead' }, `Of the thousand words in the course, ${same} are spelled the same as in Spanish and ${near} differ slightly, usually by one of these rules.`),
    h('div', { class: 'rules' }, RULES.map(r => {
      const words = course.words.filter(w => w.rules.includes(r.id));
      return h('article', { class: 'card rule-card' },
        h('h2', null, h('span', { lang: 'es' }, r.from), h('span', { class: 'arrow', 'aria-label': 'turns into' }, '→'), h('span', { lang: 'pt-BR' }, r.to)),
        h('p', null, r.say),
        h('ul', { class: 'pairs-list' }, words.slice(0, 4).map(w => h('li', null, h('i', { lang: 'es' }, bare(w.esBest)), h('button', { class: 'tok', type: 'button', lang: 'pt-BR', onclick: () => speak(w.pt) }, bare(w.pt))))),
        h('button', { class: 'btn small', type: 'button', onclick: () => startBridge(r) }, `Practise (${Math.min(10, words.length)})`));
    })),
    h('h2', { class: 'gap-top' }, 'False friends'),
    h('p', { class: 'lead' }, 'They look familiar but mean something else.'),
    h('button', { class: 'btn', type: 'button', onclick: startTraps }, 'Practise the traps'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'traps' },
      h('thead', null, h('tr', null, h('th', null, 'Brazilian'), h('th', null, 'Means'), h('th', null, 'Spanish…'), h('th', null, '…means'))),
      h('tbody', null, traps.map(w => h('tr', null, h('td', null, h('button', { class: 'tok', type: 'button', lang: 'pt-BR', onclick: () => speak(w.pt) }, w.pt)), h('td', null, w.en), h('td', { lang: 'es' }, w.trap.es), h('td', null, w.trap.en)))))));
}

/* ================= słowa ================= */

const FILTERS = [['all', 'All', () => true], ['known', 'Learned', w => Boolean(S().cards[w.id])], ['same', 'Same as Spanish', w => w.kin === 'same'],
  ['near', 'Similar', w => w.kin === 'near'], ['new', 'Completely different', w => w.kin === 'new'], ['trap', 'Traps', w => Boolean(w.trap)], ['swap', 'Different gender', w => w.swap]];
let filter = 'all';
let query = '';

function viewWords() {
  const list = h('ul', { class: 'word-list' });
  const count = h('p', { class: 'count', role: 'status' });
  const fill = () => {
    const q = unaccent(query.toLowerCase().trim());
    const test = FILTERS.find(f => f[0] === filter)[2];
    const found = course.words.filter(w => test(w) && (!q || [w.pt, w.en, w.es].some(x => unaccent(x.toLowerCase()).includes(q))
      || (course.forms.get(query.toLowerCase().trim()) || []).includes(w)));
    count.textContent = nWords(found.length);
    list.replaceChildren(...found.map(w => h('li', null, h('button', { type: 'button', onclick: () => { speak(w.pt); dialog(w.pt, wordCard(w)); } },
      h('i', { class: 'dot ' + levelOf(S().cards[w.id]), title: LEVELS.find(l => l.id === levelOf(S().cards[w.id])).label }),
      h('b', { lang: 'pt-BR' }, w.pt), h('span', null, w.en), h('em', { lang: 'es' }, w.es)))));
  };
  const search = h('input', { type: 'search', placeholder: 'Search in Brazilian, English or Spanish', 'aria-label': 'Search for a word', value: query, oninput: e => { query = e.target.value; fill(); } });
  const tabs = h('div', { class: 'filters' }, FILTERS.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(filter === id), onclick: e => {
    filter = id; tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); fill();
  } }, label)));
  shell('words', h('h1', null, 'Words'), search, tabs, count, list);
  fill();
}

/* ================= ustawienia ================= */

function syncStatus() {
  const when = sync.at ? new Date(sync.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  return h('p', { id: 'sync-status', class: sync.error ? 'warn' : 'lead', role: 'status' },
    sync.error || (when ? `Connected. Last synced at ${when}.` : 'Connected.'));
}

function syncSection() {
  const [owner, name] = REPO.split('/');
  const again = () => { if (!ses && location.hash === '#/settings') viewSettings(); };
  if (sync.on) {
    return h('section', { class: 'card sync' }, syncStatus(),
      h('p', null, 'Progress from this device and your other ones goes to the private repository ', h('a', { href: `https://github.com/${REPO}`, target: '_blank', rel: 'noreferrer' }, name), '.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', type: 'button', onclick: async e => { e.target.disabled = true; await sync.run(); again(); } }, 'Sync now'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { sync.disconnect(); again(); } }, 'Disconnect this device')));
  }
  const field = h('input', { type: 'password', name: 'github-key', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'github_pat_…', 'aria-label': 'GitHub access key' });
  const out = h('p', { class: 'warn', role: 'status', hidden: true });
  const go = h('button', { class: 'btn', type: 'submit' }, 'Connect');
  return h('form', { class: 'card sync', onsubmit: async e => {
    e.preventDefault();
    if (!field.value.trim()) { field.focus(); return; }
    go.disabled = true; go.textContent = 'Connecting…'; out.hidden = true;
    try { await sync.connect(field.value); again(); }
    catch (err) { out.textContent = err.message; out.hidden = false; go.disabled = false; go.textContent = 'Connect'; }
  } },
  h('p', null, 'Connect each device to a private GitHub repository and they will share your progress. You do this once per device.'),
  h('ol', null,
    h('li', null, h('a', { href: NEW_KEY_URL, target: '_blank', rel: 'noreferrer' }, 'Open key creation on GitHub'), ` as ${owner}.`),
    h('li', null, 'Under Repository access choose Only select repositories and pick ', h('b', null, name), '.'),
    h('li', null, 'Permissions should say Contents: Read and write.'),
    h('li', null, 'Press Generate token, copy the key and paste it here.')),
  h('div', { class: 'row' }, field, go), out,
  h('small', null, 'The key stays in this browser and only opens this one repository.'));
}

function viewSettings() {
  const set = S().settings;
  const toggle = (key, label, hint) => h('label', { class: 'set' }, h('span', null, h('b', null, label), h('small', null, hint)),
    h('input', { type: 'checkbox', checked: set[key], onchange: e => { set[key] = e.target.checked; store.save(); } }));
  const file = h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async e => {
    let data = null;
    try { data = normalize(JSON.parse(await e.target.files[0].text())); } catch { /* zły plik obsłużony niżej */ }
    if (!data) { dialog('Not loaded', h('p', null, 'This file is not a progress backup from Open Portuguese.')); return; }
    dialog('Load this backup?', h('p', null, `The file has ${nWords(Object.keys(data.cards).length)}. It will be added to your current progress (${nWords(known().length)}) without deleting anything.`),
      close => h('button', { class: 'btn', type: 'button', onclick: () => { close(); store.state = merge(S(), { ...data, epoch: S().epoch }); store.save(); route(); } }, 'Load'));
  } });
  shell('settings', h('h1', null, 'Settings'),
    h('section', { class: 'card sets' },
      h('label', { class: 'set' }, h('span', null, h('b', null, 'Daily goal'), h('small', null, 'One lesson is 15 to 20 points.')),
        h('select', { onchange: e => { set.goal = Number(e.target.value); store.save(); } }, [20, 40, 60, 100].map(n => h('option', { value: String(n), selected: set.goal === n }, `${n} points`)))),
      toggle('typing', 'Typing whole sentences', 'Turn off if you would rather build sentences from tiles.'),
      toggle('audio', 'Listening exercises', 'Turn off when you are somewhere you cannot listen.'),
      toggle('sounds', 'Answer sounds', 'A short sound after each answer.')),
    h('h2', null, 'Progress'),
    h('p', { class: 'lead' }, store.remote ? 'Saved to data/progress.json next to the app and in this browser.' : 'Saved automatically after every lesson, in this browser on this device.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(S(), null, 1)], { type: 'application/json' }));
        h('a', { href: url, download: `open-portuguese-${dayOf()}.json` }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } }, 'Download a backup'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => file.click() }, 'Load a backup'), file,
      h('button', { class: 'btn ghost danger', type: 'button', onclick: () => dialog('Start over?', h('p', null, `This deletes all completed lessons, reviews and points${sync.on ? ', on your other connected devices too' : ''}. It cannot be undone unless you have a backup.`),
        close => h('button', { class: 'btn red', type: 'button', onclick: () => { close(); const s = fresh(); s.settings = set; s.epoch = Date.now(); store.state = s; store.save(); location.hash = '#/'; route(); } }, 'Delete progress')) }, 'Start over')),
    h('h2', null, 'Shared progress on phone and computer'), syncSection(),
    h('h2', null, 'About the course'),
    h('p', { class: 'lead' }, 'The voice in the recordings is artificial, generated by AI (OpenAI). The sentences were not checked by a native speaker. Word frequency: ',
      h('a', { href: 'https://github.com/hermitdave/FrequencyWords', rel: 'noreferrer' }, 'FrequencyWords'), ' (Hermit Dave, CC BY-SA 4.0), subtitles from OpenSubtitles 2018.'));
}

/* ================= start ================= */

const ROUTES = { '': viewMap, review: viewReview, bridges: viewBridges, words: viewWords, settings: viewSettings };

function route() {
  if (ses) return;
  closeHint();
  const id = location.hash.replace(/^#\/?/, '');
  (ROUTES[id] || viewMap)();
  if (id) scrollTo(0, 0);
}
addEventListener('hashchange', () => {
  /* Wstecz w trakcie sesji kończy ją, zamiast zmieniać adres pod spodem. */
  if (ses) { hush(); ses = null; document.querySelectorAll('dialog').forEach(d => d.remove()); }
  route();
});

/* Wracasz do karty: pobierz, co zrobiło drugie urządzenie. Wychodzisz: wyślij od razu, nie za chwilę. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' ? Date.now() - sync.at > 30000 : sync.pending) sync.run();
});
addEventListener('online', () => sync.run());

async function boot() {
  try {
    const text = f => fetch('content/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.text(); });
    const [parts, extra, rank, basics, grammar] = await Promise.all([Promise.all(FILES.map(text)), text('extra.txt'), text('rank.json'), text(BASICS), text(GRAMMAR), loadAudio(), store.load()]);
    course = parseCourse(parts.join('\n'));
    course.forms = buildFormIndex(course.words);
    course.extras = new Map(extra.trim().split('\n').map(l => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1)]; }));
    course.rank = JSON.parse(rank);
    course.basics = parseBasics(basics);
    course.grammar = parseGrammar(grammar);
    route();
    sync.run();
  } catch (e) {
    console.error(e);
    root.replaceChildren(h('p', { class: 'boot' }, `Could not load the course (${e.message}). Start the app with start.command, not by opening the file.`));
  }
}
boot();
