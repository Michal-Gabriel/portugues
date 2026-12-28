/* Mosty: regularne zmiany, które z hiszpańskiego słowa robią portugalskie.
 *
 * Każda reguła sama sprawdza, czy zaszła w danej parze, więc przypisania nie
 * trzeba nigdzie wpisywać ani pilnować. */

import { bare, similarity, unaccent } from './text.js';

const lower = s => bare(s).toLowerCase();
const close = (a, b, min) => similarity(a, b) >= (min == null ? 0.5 : min);

/* Czy podmiana `from` na `to` w hiszpańskim słowie zbliża je do portugalskiego. */
function helps(es, pt, from, to) {
  if (!from.test(es)) return false;
  const moved = es.replace(from, to);
  return similarity(moved, pt) > similarity(es, pt) && close(moved, pt, 0.55);
}

export const RULES = [
  { id: 'cao', from: '-ción, -sión', to: '-ção, -são', say: 'Pronounced “sãu”. Always feminine, plural -ções, -sões.',
    test: (e, p) => (/ci[oó]n$/.test(e) && /ção$/.test(p)) || (/si[oó]n$/.test(e) && /são$/.test(p)) },
  { id: 'ao', from: '-ón, -án, -ano', to: '-ão', say: 'The most Portuguese sound of all: a nasal “ãu”.',
    test: (e, p) => /([oa]n|[óá]n|ano|ana)$/.test(e) && /(ão|ã)$/.test(p) && !/[cs]i[oó]n$/.test(e) && close(e, p, 0.4) },
  { id: 'dade', from: '-dad, -tad', to: '-dade', say: 'The ending is pronounced “dadji”.',
    test: (e, p) => /[dt]ad$/.test(e) && /[dt]ade$/.test(p) },
  { id: 'agem', from: '-aje', to: '-agem', say: 'Mind the gender: el viaje, but a viagem.',
    test: (e, p) => /aje$/.test(e) && /agem$/.test(p) },
  { id: 'vel', from: '-ble', to: '-vel', say: 'The final l sounds like English w. Plural -veis.',
    test: (e, p) => /ble(mente)?$/.test(e) && /vel(mente)?$/.test(p) },
  { id: 'eiro', from: '-ero, -era', to: '-eiro, -eira', say: 'Names of jobs, trees and plenty of ordinary words.',
    test: (e, p) => /er[oa]$/.test(e) && /eir[oa]$/.test(p) && close(e, p, 0.6) },
  { id: 'inho', from: '-ino, -ina', to: '-inho, -inha', say: 'The same nh as in senhor.',
    test: (e, p) => /in[oa]$/.test(e) && /inh[oa]$/.test(p) },
  { id: 'llch', from: 'll- at the start', to: 'ch-', say: 'Portuguese ch is English “sh”.',
    test: (e, p) => /^ll/.test(e) && /^ch/.test(p) },
  { id: 'lllh', from: '-ll- in the middle', to: '-lh-', say: 'A soft “ly”, like lli in million.',
    test: (e, p) => /.ll/.test(e) && /lh/.test(p) },
  { id: 'jlh', from: '-j-', to: '-lh-', say: 'The Spanish throat sound turns into a soft “ly”.',
    test: (e, p) => /.j/.test(e) && /lh/.test(p) && close(e, p, 0.4) },
  { id: 'jx', from: '-j-', to: '-x-, -ix-', say: 'Here x is pronounced “sh”.',
    test: (e, p) => /j/.test(e) && /x/.test(p) && close(e, p) },
  { id: 'yj', from: 'y', to: 'j', say: 'Portuguese j is the s in “measure”.',
    test: (e, p) => /y/.test(e) && /j/.test(p) && close(e, p, 0.4) },
  { id: 'nh', from: 'ñ', to: 'nh', say: 'Same sound, different spelling.',
    test: (e, p) => /ñ/.test(e) && /nh/.test(p) },
  { id: 'chit', from: '-ch-', to: '-it-', say: 'Leche, noche, ocho: leite, noite, oito.',
    test: (e, p) => /ch/.test(e) && /[iu]t/.test(p) && close(e, p, 0.4) },
  { id: 'hf', from: 'h- at the start', to: 'f-', say: 'Spanish lost this f, Portuguese kept it.',
    test: (e, p) => /^h/.test(e) && /^f/.test(p) },
  { id: 'ueo', from: '-ue-', to: '-o-', say: 'Portuguese does not split the vowel. The same goes for verbs.',
    test: (e, p) => !/ue/.test(p.replace(/qu|gu/g, '')) && helps(e.replace(/que|gue/g, m => m[0] + 'Q'), p, /[uü]e/, 'o') },
  { id: 'iee', from: '-ie-', to: '-e-', say: 'Tiempo, tierra, miedo: tempo, terra, medo.',
    test: (e, p) => !/ie/.test(p) && helps(e, p, /ie/, 'e') },
  { id: 'drop', from: '-l-, -n- between vowels', to: 'gone', say: 'The word gets shorter and sometimes leaves a nasal vowel behind.',
    test: (e, p) => [...e.matchAll(/[aeiouáéíóú]([ln])(?=[aeiouáéíóú])/g)].some(m => {
      const i = m.index + 1;
      const cut = e.slice(0, i) + e.slice(i + 1);
      return !p.includes(m[0] + e[i + 1]) && !/(nh|lh)/.test(p) && !/ão$|ã$/.test(p)
        && similarity(cut, p) > similarity(e, p) && close(cut, p, 0.66)
        && !['escalera', 'naturaleza'].includes(e);
    }) },
  { id: 'lr', from: 'pl-, bl-, gl-, fl-, cl-', to: 'pr-, br-, gr-, fr-, cr-', say: 'Plaza, blanco, iglesia: praça, branco, igreja.',
    test: (e, p) => ['pr', 'br', 'gr', 'fr', 'cr'].some(x => p.includes(x) && e.includes(x[0] + 'l')) && !/[pbgfc]r/.test(e) && close(e, p, 0.5) },
  { id: 'bv', from: '-b-', to: '-v-', say: 'In Brazil b and v are two different sounds, so keep them apart.',
    test: (e, p) => helps(e, p, /b(?!le(mente)?$)/, 'v') && /v/.test(p) },
  { id: 'zc', from: '-z-, -ci-', to: '-ç-', say: 'Pronounced like a plain “s”.',
    test: (e, p) => /ç/.test(p) && !/ção$/.test(p) && (/z/.test(e) || /ci/.test(e)) && close(e, p, 0.4) },
  { id: 'ct', from: '-ct-, -cc-', to: '-t-, -it-, -ç-', say: 'Spanish c before t simply drops out.',
    test: (e, p) => /c[tc]/.test(e) && !/c[tc]/.test(p) && close(e, p, 0.6) },
];

export function rulesFor(es, pt) {
  const e = lower(es);
  const p = lower(pt);
  if (unaccent(e) === unaccent(p)) return [];
  return RULES.filter(r => r.test(e, p)).map(r => r.id);
}

export const RULE_BY_ID = new Map(RULES.map(r => [r.id, r]));
