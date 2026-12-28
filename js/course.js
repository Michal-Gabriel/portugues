/* Wczytuje kurs z plików content/*.txt.
 *
 * Format jest celowo zwykłym tekstem, żeby dało się go poprawiać bez dotykania kodu:
 *   # miasto | tytuł działu | podtytuł
 *   ? wskazówka gramatyczna
 *   słowo | angielski | hiszpański | zdanie ze *słowem* | tłumaczenie | uwaga | es=pułapka
 * Dwa ostatnie pola są opcjonalne. Pułapkę poznaje się po znaku = bez spacji. */

import { bare, core, similarity, tokens, unaccent } from './text.js';
import { rulesFor } from './bridges.js';

export const FILES = ['units-1.txt', 'units-2.txt', 'units-3.txt', 'units-4.txt'];
const LESSON_SIZES = [7, 6, 6, 6];
const FEMININE_WITH_EL = new Set(['agua', 'arma', 'alma', 'hambre']);

function genderOf(word) {
  const m = /^(o|os|a|as|el|los|la|las)\s/.exec(word);
  if (!m) return null;
  if (m[1] === 'el' && FEMININE_WITH_EL.has(bare(word))) return 'f';
  return /^(a|as|la|las)$/.test(m[1]) ? 'f' : 'm';
}

function parseWord(line) {
  const p = line.split(' | ').map(x => x.trim());
  let note = '';
  let trap = null;
  for (const extra of p.slice(5)) {
    if (/\S=\S/.test(extra)) {
      const i = extra.indexOf('=');
      trap = { es: extra.slice(0, i), en: extra.slice(i + 1) };
    } else note = extra;
  }
  const es = p[2].split(' / ').map(x => x.replace(/\(se\)$/, '').trim());
  const marked = /\*(.+?)\*/.exec(p[3]);
  const w = {
    id: p[0], pt: p[0], en: p[1], es: p[2], esList: es,
    gender: genderOf(p[0]), form: marked[1], note, trap,
    sentence: { pt: p[3].replace(/\*/g, ''), en: p[4], marked: p[3] },
  };
  /* Najbliższy hiszpański odpowiednik decyduje o tym, jak duży jest skok. */
  w.esBest = es.map(x => ({ x, s: similarity(bare(x), bare(w.pt)) })).sort((a, b) => b.s - a.s)[0].x;
  const s = similarity(bare(w.esBest), bare(w.pt));
  w.rules = rulesFor(w.esBest, w.pt);
  if (unaccent(bare(w.esBest)).toLowerCase() === unaccent(bare(w.pt)).toLowerCase()) w.kin = 'same';
  else if (w.rules.length || s >= 0.55) w.kin = 'near';
  else w.kin = 'new';
  const eg = es.filter(x => x === w.esBest || x === 'la orden').map(genderOf);
  w.swap = Boolean(w.kin !== 'new' && w.gender && eg[0] && !eg.includes(w.gender)
    && !['a internet', 'a ordem'].includes(w.pt));
  return w;
}

export function parseCourse(text) {
  const units = [];
  let unit = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line[0] === '#') {
      const [place, title, subtitle] = line.slice(1).split('|').map(x => x.trim());
      unit = { id: 'u' + (units.length + 1), n: units.length + 1, place, title, subtitle, tip: '', words: [] };
      units.push(unit);
    } else if (line[0] === '?') unit.tip = line.slice(1).trim();
    else unit.words.push(parseWord(line));
  }
  const words = [];
  const lessons = [];
  for (const u of units) {
    u.words.forEach(w => { w.unit = u.n; w.order = words.length; words.push(w); });
    let at = 0;
    u.lessons = LESSON_SIZES.map((size, i) => {
      const slice = u.words.slice(at, at + size);
      at += size;
      return { id: u.id + 'l' + (i + 1), unit: u, n: i + 1, words: slice, kind: 'lesson' };
    });
    u.lessons.push({ id: u.id + 'r', unit: u, n: LESSON_SIZES.length + 1, words: u.words, kind: 'review' });
    lessons.push(...u.lessons);
  }
  return { units, words, lessons, byId: new Map(words.map(w => [w.id, w])) };
}

/* Małe słowa: rodzajniki i przyimki, dział bez numeru wpleciony w trasę. Format basics.txt:
 *   # etykieta | podtytuł lekcji
 *   ! wyjaśnienie
 *   = hiszpański | portugalski | przykład | po angielsku
 *   zdanie z *luką* | tłumaczenie | złe odpowiedzi | dlaczego | inne dobre
 * Nie należą do tysiąca słów, więc nie trafiają do powtórek ani do licznika. */
export const BASICS = 'basics.txt';
/* Po ilu miastach pojawiają się małe słowa. Od początku byłyby za trudne. */
export const BASICS_AFTER = 3;

export const pathUnits = c => [...c.units.slice(0, BASICS_AFTER), c.basics, ...c.units.slice(BASICS_AFTER)];

/* Małe słowa proponujemy, gdy przyjdzie na nie kolej. Kto poszedł dalej, nie jest do nich cofany. */
export function suggested(c, isDone) {
  const next = c.lessons.find(l => !isDone(l)) || null;
  return (next === c.units[BASICS_AFTER].lessons[0] && c.basics.lessons.find(l => !isDone(l))) || next;
}

export function parseBasics(text) {
  const unit = { id: 'b', n: 0, place: 'On the way', title: 'Small words', subtitle: 'o, a, um, uma, do, na and the rest', lessons: [] };
  let l = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const p = line.replace(/^[#!=]\s*/, '').split(' | ').map(x => x.trim());
    if (line[0] === '#') {
      l = { id: 'b' + (unit.lessons.length + 1), unit, n: unit.lessons.length + 1, kind: 'basics', label: p[0], subtitle: p[1], notes: [], rows: [], words: [] };
      unit.lessons.push(l);
    } else if (line[0] === '!') l.notes.push(p[0]);
    else if (line[0] === '=') l.rows.push({ es: p[0], pt: p[1], example: p[2], en: p[3] });
    else {
      const form = /\*(.+?)\*/.exec(p[0])[1].toLowerCase();
      const es = (l.rows.find(r => r.pt === form) || { es: form }).es;
      l.words.push({ id: 'b:' + p[0], small: true, pt: form, en: p[1], es, esBest: es, esList: [es], form, kin: 'near', rules: [], trap: null, swap: false, gender: null, order: 24,
        wrong: p[2].split(',').map(x => x.trim()), why: p[3] || '', also: (p[4] || '').split(',').map(x => x.trim()).filter(Boolean), sentence: { pt: p[0].replace(/\*/g, ''), en: p[1], marked: p[0] } });
    }
  }
  unit.lessons.push({ id: 'b' + (unit.lessons.length + 1), unit, n: unit.lessons.length + 1, kind: 'basics', review: true, label: 'Review', subtitle: 'All together', notes: [], rows: [], words: unit.lessons.flatMap(x => x.words) });
  return unit;
}

/* Tabelki gramatyczne do wskazówek. Format grammar.txt:
 *   # numer działu | tytuł tabelki
 *   = nagłówki kolumn, gwiazdka oznacza kolumnę po brazylijsku
 *   wiersze z tyloma polami, ile jest nagłówków
 *   > uwaga pod tabelką */
export const GRAMMAR = 'grammar.txt';

export function parseGrammar(text) {
  const units = new Map();
  let t = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const p = line.replace(/^[#=>]\s*/, '').split(' | ').map(x => x.trim());
    if (line[0] === '#') {
      t = { title: p[1], cols: [], rows: [], notes: [] };
      units.set(+p[0], [...(units.get(+p[0]) || []), t]);
    } else if (line[0] === '=') t.cols = p.map(x => ({ name: x.replace(/^\*/, ''), lang: x[0] === '*' ? 'pt-BR' : /^Spanish( \(|$)/.test(x) ? 'es' : null }));
    else if (line[0] === '>') t.notes.push(p.join(' | '));
    else t.rows.push(p);
  }
  return units;
}

/* Teksty do nagrania. */
export const basicsTexts = unit => unit.lessons.flatMap(l => [...l.rows.map(r => r.example), ...(l.review ? [] : l.words.map(w => w.sentence.pt))]);

/* Które słowo kursu stoi za danym słowem w zdaniu. */
export function lookup(token, formIndex, extras, prefer) {
  const c = core(token);
  const hits = formIndex.get(c) || [];
  const word = (prefer && hits.includes(prefer) && prefer) || hits[0] || null;
  return { form: c, word, extra: (extras && extras.get(c)) || null };
}

export { tokens };
