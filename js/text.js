/* Drobne operacje na tekście, wspólne dla silnika, odmiany i testów. */

export const ARTICLES = /^(o|a|os|as|el|la|los|las)\s+/i;

export function bare(word) { return String(word).replace(ARTICLES, ''); }

export function unaccent(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}

/* Porównywalna postać odpowiedzi: bez interpunkcji, wielkich liter i podwójnych spacji. */
export function plain(s) {
  return String(s).toLowerCase().normalize('NFC')
    .replace(/[?!.,;:„"”“()…]/g, ' ').replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ').trim();
}

export function tokens(sentence) {
  return String(sentence).replace(/\*/g, '').split(/\s+/).filter(Boolean);
}

/* Słowo z tekstu bez interpunkcji na brzegach. */
export function core(token) {
  return String(token).toLowerCase().normalize('NFC')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

export function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = row[j];
      row[j] = Math.min(up + 1, row[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return row[b.length];
}

export function similarity(a, b) {
  const x = unaccent(a.toLowerCase());
  const y = unaccent(b.toLowerCase());
  const n = Math.max(x.length, y.length);
  return n ? 1 - distance(x, y) / n : 1;
}

/* Ocena wpisanej odpowiedzi.
 * ok: zgadza się; accent: zgadza się poza akcentami; article: brak lub zły rodzajnik;
 * typo: jedna litera obok w dłuższym słowie; no: źle. */
export function judge(given, target) {
  const g = plain(given);
  const t = plain(target);
  if (!g) return 'no';
  if (g === t) return 'ok';
  if (unaccent(g) === unaccent(t)) return 'accent';
  const gb = bare(g);
  const tb = bare(t);
  if (tb !== t) {
    if (gb === g && unaccent(g) === unaccent(tb)) return 'article';
    if (unaccent(gb) === unaccent(tb)) return 'gender';
  }
  const gu = unaccent(gb);
  const tu = unaccent(tb);
  if (tu.length >= 6 && distance(gu, tu) === 1) return 'typo';
  return 'no';
}
