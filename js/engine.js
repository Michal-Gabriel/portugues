/* Układanie lekcji. Czyste funkcje: dostają kurs i losowość, oddają listę zadań. */

import { bare, core, distance, tokens, judge, plain, unaccent, similarity } from './text.js';
import { isVerb } from './forms.js';

export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* „to speak, talk” to dwa czasowniki, a „kiss” i „to kiss” to różne odpowiedzi. */
export function senses(en) {
  const list = en.replace(/\([^)]*\)/g, '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  const verb = /^to /.test(list[0] || '');
  return list.map(x => (verb && !/^to /.test(x) ? 'to ' + x : x));
}

export function overlap(a, b) {
  const s = new Set(senses(a));
  return senses(b).some(x => s.has(x));
}

export function kind(w) {
  if (isVerb(w.pt)) return 'verb';
  if (w.gender) return 'noun';
  if (/mente$/.test(w.pt)) return 'adverb';
  return 'other';
}

/* Mylące odpowiedzi: ten sam rodzaj słowa, najlepiej już poznane, nigdy synonim. */
export function distractors(course, w, n, rng, reach) {
  const limit = Math.max(reach == null ? w.order : reach, 30);
  const clash = (a, b) => overlap(a.en, b.en) || a.es.split(' / ').some(x => b.es.split(' / ').includes(x));
  const pool = course.words.filter(x => x !== w && x.order <= limit && !clash(x, w));
  const same = shuffle(pool.filter(x => kind(x) === kind(w)), rng);
  const rest = shuffle(pool.filter(x => kind(x) !== kind(w)), rng);
  const out = [];
  for (const x of same.concat(rest)) {
    if (out.length === n) break;
    if (!out.some(y => clash(x, y))) out.push(x);
  }
  return out;
}

function choice(type, w, right, wrong, rng, extra) {
  const options = shuffle([right, ...wrong], rng);
  return { type, w, options, answer: options.indexOf(right), ...extra };
}

export const make = {
  teach: (c, w) => ({ type: 'teach', w }),
  gift: (c, words) => ({ type: 'gift', words }),
  mean: (c, w, rng, reach) => choice('mean', w, w.en, distractors(c, w, 3, rng, reach).map(x => x.en), rng),
  pick: (c, w, rng, reach) => choice('pick', w, w.pt, distractors(c, w, 3, rng, reach).map(x => x.pt), rng),
  listen: (c, w, rng, reach) => choice('listen', w, w.pt, distractors(c, w, 3, rng, reach).map(x => x.pt), rng),
  type: (c, w) => ({ type: 'type', w }),
  bridge: (c, w) => ({ type: 'bridge', w }),
  trap: (c, w, rng, reach) => {
    const others = distractors(c, w, 6, rng, reach).filter(x => !overlap(x.en, w.trap.en)).slice(0, 2);
    return choice('trap', w, w.en, [w.trap.en, ...others.map(x => x.en)], rng);
  },
  gender: (c, w) => ({ type: 'gender', w, options: ['o', 'a'], answer: w.gender === 'm' ? 0 : 1 }),
  gap: (c, w, rng, reach) => {
    const right = w.form.toLowerCase();
    const wrong = [];
    for (const x of distractors(c, w, 12, rng, reach)) {
      const f = x.form.toLowerCase();
      if (wrong.length < 3 && f !== right && !wrong.includes(f)) wrong.push(f);
    }
    return choice('gap', w, right, wrong, rng);
  },
  build: (c, w, rng, reach) => buildTiles('build', c, w, rng, reach),
  hear: (c, w, rng, reach) => buildTiles('hear', c, w, rng, reach),
};

/* Kafelki zdania. Wśród fałszywych zawsze próbujemy podrzucić hiszpański
 * odpowiednik, bo właśnie on będzie się wpychał w prawdziwej rozmowie. */
function buildTiles(type, course, w, rng, reach) {
  const target = tileTokens(w.sentence.pt, course);
  const have = new Set(target.map(t => t.toLowerCase()));
  const decoys = [];
  const spanish = w.esBest.replace(/[()¿?¡!]/g, '');
  if (type === 'build' && !w.trap && w.kin !== 'same' && !/\s/.test(bare(spanish))
      && !have.has(bare(spanish)) && !course.forms.has(bare(spanish)) && !course.extras.has(bare(spanish))) decoys.push(bare(spanish));
  const others = shuffle(course.words.filter(x => x.order <= Math.max(reach == null ? w.order : reach, 24) && x !== w), rng);
  for (const x of others) {
    if (decoys.length >= 3) break;
    const f = x.form.toLowerCase();
    if (/\s/.test(f) || have.has(f) || decoys.includes(f) || overlap(x.en, w.en)) continue;
    decoys.push(f);
  }
  const wanted = target.length > 6 ? 2 : 3;
  return { type, w, target, spanish: decoys.includes(bare(spanish)) ? bare(spanish) : null,
    bank: shuffle(target.concat(decoys.slice(0, wanted)), rng) };
}

export function tileTokens(sentence, course) {
  return tokens(sentence).map((t, i) => {
    const c = t.replace(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}]+$/gu, '');
    const low = c.toLowerCase();
    return i === 0 && (course.forms.has(low) || course.extras.has(low)) ? low : c;
  }).filter(Boolean);
}

export function canBuild(w) {
  const n = tokens(w.sentence.pt).length;
  return n >= 3 && n <= 10;
}

function trapWorthAsking(w) {
  return Boolean(w.trap) && !/^(only|also)\b/.test(w.trap.en) && !overlap(w.trap.en, w.en);
}

/* Pierwsze pytanie o świeżo poznane słowo: rozpoznawanie. */
function easy(course, w, i, rng, opts) {
  if (trapWorthAsking(w)) return make.trap(course, w, rng, opts.reach);
  if (w.swap) return make.gender(course, w);
  if (w.rules.length && w.kin === 'near') return make.bridge(course, w);
  const menu = opts.audio ? ['mean', 'listen', 'pick'] : ['mean', 'pick'];
  return make[menu[i % menu.length]](course, w, rng, opts.reach);
}

/* Drugie pytanie: użycie słowa w zdaniu albo wpisanie go z pamięci. */
function hard(course, w, i, rng, opts) {
  const menu = [];
  if (canBuild(w)) menu.push('build', opts.audio ? 'hear' : 'gap');
  if (tokens(w.sentence.pt).length > 2) menu.push('gap');
  menu.push('type');
  return make[menu[i % menu.length]](course, w, rng, opts.reach);
}

export function lessonPlan(course, lesson, { rng = Math.random, audio = true } = {}) {
  const words = lesson.words;
  const opts = { audio, reach: words[words.length - 1].order };
  if (lesson.kind === 'review') return practicePlan(course, shuffle(words, rng).slice(0, 15), { rng, audio, reach: opts.reach });

  const plan = [];
  /* Identyczne słowa nie potrzebują osobnych kart, wystarczy je pokazać razem. */
  const free = words.filter(w => w.kin === 'same' && !w.trap && !w.swap);
  const gifted = free.length >= 2 ? free : [];
  const taught = words.filter(w => !gifted.includes(w));
  let i = 0;
  if (gifted.length) {
    plan.push(make.gift(course, gifted));
    gifted.forEach(w => plan.push(make[audio && i++ % 2 === 0 ? 'listen' : 'mean'](course, w, rng, opts.reach)));
  }
  for (let at = 0; at < taught.length; at += 3) {
    const chunk = taught.slice(at, at + 3);
    chunk.forEach(w => plan.push(make.teach(course, w)));
    shuffle(chunk, rng).forEach(w => plan.push(easy(course, w, i++, rng, opts)));
  }
  const start = Math.floor(rng() * 4);
  shuffle(words, rng).forEach((w, k) => plan.push(hard(course, w, start + k, rng, opts)));
  return plan;
}

/* Powtórka: jedno pytanie na słowo, głównie z pamięci, na koniec pary. */
export function practicePlan(course, words, { rng = Math.random, audio = true, reach } = {}) {
  const top = reach == null ? Math.max(...words.map(w => w.order)) : reach;
  const opts = { audio, reach: top };
  const start = Math.floor(rng() * 4);
  return words.map((w, k) => {
    if (trapWorthAsking(w) && rng() < 0.4) return make.trap(course, w, rng, top);
    if (w.swap && rng() < 0.4) return make.gender(course, w);
    if (w.kin === 'near' && w.rules.length && rng() < 0.25) return make.bridge(course, w);
    return hard(course, w, start + k, rng, opts);
  });
}

/* Małe słowa: reguła, potem wybór z czterech, na końcu to samo słowo z pamięci. */
export function basicsPlan(lesson, { rng = Math.random } = {}) {
  const choose = w => { const options = shuffle([w.form, ...w.wrong], rng); return { type: 'gap', w, options, answer: options.indexOf(w.form) }; };
  const fill = w => ({ type: 'fill', w });
  if (lesson.review) return shuffle(lesson.words, rng).slice(0, 16).map((w, i) => (i < 4 ? choose(w) : fill(w)));
  return [{ type: 'rule', lesson, words: [] }, ...shuffle(lesson.words, rng).map(choose), ...shuffle(lesson.words, rng).map(fill)];
}

/* Test przeskoku: szeroka próbka słów z pomijanych działów. */
export function jumpPlan(course, words, { rng = Math.random, audio = true } = {}) {
  const ask = words.filter(w => w.kin !== 'same').length >= 15 ? words.filter(w => w.kin !== 'same') : words;
  return practicePlan(course, shuffle(ask, rng).slice(0, 18), { rng, audio });
}

/* Ocena odpowiedzi. Zwraca { ok, note, retry }: note to uwaga mimo zaliczenia,
 * retry oznacza inne poprawne słowo, po którym można odpowiedzieć jeszcze raz. */
export function check(ex, answer, course) {
  switch (ex.type) {
    case 'teach': case 'gift': case 'rule': return { ok: true };
    case 'mean': case 'pick': case 'listen': case 'trap': case 'gap': case 'gender':
      return { ok: answer === ex.answer };
    case 'build': case 'hear': {
      if (typeof answer === 'string') return checkSentence(ex, answer, course);
      const a = answer.map(x => core(x));
      const t = ex.target.map(x => core(x));
      if (a.join(' ') === t.join(' ')) return { ok: true };
      if (ex.type === 'build' && a.length === t.length && a.slice().sort().join(' ') === t.slice().sort().join(' ')) {
        return { ok: true, note: 'Same words, different order. Compare with the recording.' };
      }
      return { ok: false, note: ex.spanish && a.includes(ex.spanish) ? `“${ex.spanish}” is Spanish. In Brazilian: ${ex.w.pt}.` : '' };
    }
    case 'fill': {
      const g = plain(answer);
      if (g === ex.w.form) return { ok: true };
      if (ex.w.also.includes(g)) return { ok: true, note: `That works too. In this sentence: ${ex.w.form}.` };
      if (unaccent(g) === unaccent(ex.w.form)) return { ok: true, note: `Mind the accent: ${ex.w.form}.` };
      return { ok: false };
    }
    case 'type': case 'bridge': {
      const v = judge(answer, ex.w.pt);
      if (v === 'ok') return { ok: true };
      if (v === 'accent') return { ok: true, note: 'Mind the accents.' };
      if (v === 'article') return { ok: true, note: `Learn it together with the article: ${ex.w.pt}.` };
      if (v === 'gender') return { ok: false, note: 'Right word, wrong article.' };
      if (ex.type === 'type') {
        const g = unaccent(plain(answer));
        const other = course.words.find(x => x !== ex.w && overlap(x.en, ex.w.en) && [x.pt, bare(x.pt)].some(y => unaccent(plain(y)) === g));
        if (other) return { ok: false, retry: true, note: `“${other.pt}” can mean that too. We are after a different word here.` };
      }
      if (v === 'typo') return { ok: true, note: 'A typo, but I\'ll accept it.' };
      const same = ex.w.esList.some(x => unaccent(plain(bare(x))) === unaccent(bare(plain(answer))));
      return { ok: false, note: same ? 'That is the Spanish form.' : '' };
    }
    default: throw new Error('Nieznane zadanie: ' + ex.type);
  }
}

/* Zdanie pisane z klawiatury. Uznajemy to, co Brazylijczyk też by powiedział:
 * bez „eu” na początku, „pra” zamiast „para”, „tá” zamiast „está”. */
const SHORT = { pra: 'para', ta: 'esta', to: 'estou', tava: 'estava', ce: 'voce' };
const wordsOf = s => tokens(plain(s)).map(core).filter(Boolean);
const loose = list => list.map(unaccent).map(x => SHORT[x] || x);
const noSubject = list => (/^(eu|nos)$/.test(list[0]) && list.length > 1 ? list.slice(1) : list);

function checkSentence(ex, answer, course) {
  const g = wordsOf(answer);
  const t = wordsOf(ex.w.sentence.pt);
  if (g.join(' ') === t.join(' ')) return { ok: true };
  if (g.map(unaccent).join(' ') === t.map(unaccent).join(' ')) return { ok: true, note: 'Mind the accents.' };
  const [a, b] = [loose(g), loose(t)];
  if (noSubject(a).join(' ') === noSubject(b).join(' ')) return { ok: true, note: 'People say that too. Compare with the course version.' };
  if (ex.type === 'build' && a.slice().sort().join(' ') === b.slice().sort().join(' ')) {
    return { ok: true, note: 'Same words, different order. Compare with the recording.' };
  }
  const off = a.length === b.length ? b.map((x, i) => i).filter(i => a[i] !== b[i]) : [];
  if (off.length === 1) {
    const [mine, right] = [g[off[0]], t[off[0]]];
    /* „gosta” zamiast „gosto” to błąd w odmianie, a nie literówka. */
    const known = course.forms.has(mine) || course.extras.has(mine);
    if (!known && right.length >= 4 && distance(unaccent(mine), unaccent(right)) === 1
        && !ex.w.esList.some(x => unaccent(plain(bare(x))) === unaccent(mine))) return { ok: true, note: `A typo, but I'll accept it: ${right}.` };
    const other = ex.type === 'build' && right === core(ex.w.form)
      && course.words.find(x => x !== ex.w && core(bare(x.pt)) === mine && overlap(x.en, ex.w.en));
    if (other) return { ok: false, retry: true, keep: true, note: `“${mine}” can mean that too. We are after a different word here.` };
    return { ok: false, note: `It should be “${right}”, not “${mine}”.` };
  }
  const es = ex.w.esList.map(x => unaccent(plain(bare(x))));
  return { ok: false, note: ex.w.kin !== 'same' && !b.some(x => es.includes(x)) && a.some(x => es.includes(x)) ? `Some Spanish slipped in. In Brazilian: ${ex.w.pt}.` : '' };
}

export { similarity };
