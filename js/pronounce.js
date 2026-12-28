/* Przybliżona wymowa brazylijska: samogłoski jak po hiszpańsku, spółgłoski jak
 * po angielsku (sh, ch, zh, y, w), miękkie d to „dj”.
 *
 * Zapis portugalski jest dość regularny, więc wystarczą reguły i krótka lista
 * wyjątków, głównie dla x. Akcentowana samogłoska wraca wielką literą. To ściąga
 * dla oka, wzorcem jest nagranie. Nie rozróżnia otwartego i zamkniętego e/o,
 * bo pisownia zwykle tego nie zdradza. */

const EXCEPTIONS = {
  muito: 'mũytu', sexta: 'sEsta', 'sexta-feira': 'sEsta-fEyra', cinquenta: 'sĩkwẼta', táxi: 'tAksi', próximo: 'prOsimu', site: 'sAychi', time: 'chImi',
  internet: 'internEchi', 'wi-fi': 'uwayfAy', trouxe: 'trOsi', de: 'dji', e: 'i', o: 'u', os: 'us',
  se: 'si', me: 'mi', te: 'chi', lhe: 'lyi', que: 'ki', do: 'du', no: 'nu', por: 'pur', ao: 'aw',
};

const V = 'aeiouáéíóúâêôãõà';
const isV = c => Boolean(c) && V.includes(c);
const NASAL = { a: 'ã', â: 'ã', á: 'ã', ã: 'ã', e: 'ẽ', é: 'ẽ', ê: 'ẽ', i: 'ĩ', í: 'ĩ', o: 'õ', ó: 'õ', ô: 'õ', õ: 'õ', u: 'ũ', ú: 'ũ' };
const PLAIN = { á: 'a', â: 'a', à: 'a', ã: 'ã', é: 'e', ê: 'e', í: 'i', ó: 'o', ô: 'o', õ: 'õ', ú: 'u' };

/* Indeks akcentowanej samogłoski w zapisie. */
export function stressIndex(w) {
  const mark = [...w].findIndex(c => 'áéíóúâêô'.includes(c));
  if (mark >= 0) return mark;
  const nuclei = [];
  for (let i = 0; i < w.length; i++) {
    if (!isV(w[i])) continue;
    if (w[i] === 'u' && /[qg]/.test(w[i - 1] || '') && isV(w[i + 1])) continue;
    const next = w[i + 1];
    const after = w[i + 2];
    const glide = (next === 'i' || next === 'u') && !'iu'.includes(w[i])
      || (w[i] + next === 'iu') || (w[i] + next === 'ui');
    /* i/u zostaje osobną sylabą przed r, z, l, m, n zamykającym sylabę oraz przed nh. */
    const broken = (next === 'i' && after === 'u')
      || (after && /[rzlmn]/.test(after) && (!isV(w[i + 3]) || w.slice(i + 2, i + 4) === 'nh'));
    nuclei.push(i);
    if ('ãõ'.includes(w[i]) && isV(next)) i++;
    else if (glide && !broken) i++;
  }
  if (!nuclei.length) return -1;
  const tilde = [...w].findIndex(c => 'ãõ'.includes(c));
  if (tilde >= 0) return tilde;
  const penult = /([aeo]|[aeo]s|am|em|ens)$/.test(w) && !/([aeiou][iu]s?)$/.test(w);
  return nuclei.length > 1 && penult ? nuclei[nuclei.length - 2] : nuclei[nuclei.length - 1];
}

/* Jednosylabowe słowa nie potrzebują znaku akcentu. */
function syllables(w) {
  return w.replace(/[qg]u(?=[aeiouáéíóúâêôãõ])/g, 'q').replace(/([aeoáéóâêôãõ])[iueo](?![rzlmn]($|[^aeiouáéíóú]|h))/g, '$1').replace(/[iu][iu]/g, 'i')
    .replace(/[^aeiouáéíóúâêôãõ]+/g, ' ').trim().split('').filter(c => c !== ' ').length;
}

function sayWord(w) {
  if (EXCEPTIONS[w]) return EXCEPTIONS[w];
  const st = syllables(w) > 1 ? stressIndex(w) : -1;
  let out = '';
  const put = (i, s) => { out += i === st ? s.toUpperCase() : s; };
  const end = w.length;
  for (let i = 0; i < end; i++) {
    const c = w[i];
    const n = w[i + 1];
    const last = i === end - 1;
    const lastS = i === end - 2 && n === 's';
    if (isV(c)) {
      if (c === 'ã' && n === 'o') { put(i, 'ã'); out += 'u'; i++; continue; }
      if (c === 'ã' && n === 'e') { put(i, 'ã'); out += 'y'; i++; continue; }
      if (c === 'õ' && n === 'e') { put(i, 'õ'); out += 'y'; i++; continue; }
      /* Nosowość: samogłoska przed m/n zamykającym sylabę. */
      if ((n === 'm' || n === 'n') && !isV(w[i + 2]) && w[i + 2] !== 'h') {
        const fin = i + 2 >= end || (i + 3 === end && w[end - 1] === 's');
        if ('eéê'.includes(c) && fin) { put(i, 'ẽ'); out += 'y'; }
        else if (c === 'a' && fin && n === 'm') { put(i, 'ã'); out += 'u'; }
        else put(i, NASAL[c]);
        i++;
        continue;
      }
      if (i !== st && (last || lastS) && st >= 0) {
        if (c === 'o') { out += 'u'; continue; }
        if (c === 'e') { out += 'i'; continue; }
      }
      const prevV = isV(w[i - 1]) && i - 1 >= 0;
      if (c === 'i' && i !== st && prevV && !(n && /[rzlmn]/.test(n) && !isV(w[i + 2]))) { out += 'y'; continue; }
      if (c === 'u' && i !== st && prevV) { out += 'w'; continue; }
      if (c === 'i' && i !== st && isV(n) && i > 0) { out += 'i'; continue; }
      put(i, PLAIN[c] || c);
      continue;
    }
    const softE = n && 'eiéêí'.includes(n);
    const finalI = n === 'e' && i + 1 !== st && (i + 2 === end || (i + 3 === end && w[end - 1] === 's'));
    const beforeI = n === 'i' || n === 'í' || finalI;
    if (c === 'c') {
      if (n === 'h') { out += 'sh'; i++; } else out += softE ? 's' : 'k';
    } else if (c === 'ç') out += 's';
    else if (c === 'q') {
      if (n === 'u') { i++; out += w[i + 1] && 'eiéêí'.includes(w[i + 1]) ? 'k' : 'kw'; } else out += 'k';
    } else if (c === 'g') {
      if (n === 'u' && isV(w[i + 2])) { i++; out += 'eiéêí'.includes(w[i + 1]) ? 'g' : 'gw'; } else out += softE ? 'zh' : 'g';
    } else if (c === 'j') out += 'zh';
    else if (c === 'l') {
      if (n === 'h') { out += 'ly'; i++; } else out += !n || !isV(n) ? 'w' : 'l';
    } else if (c === 'n' && n === 'h') { out += 'ny'; i++; }
    else if (c === 'r') {
      if (n === 'r') { out += 'h'; i++; } else out += i === 0 || /[nls]/.test(w[i - 1]) ? 'h' : 'r';
    } else if (c === 's') {
      if (n === 's') { out += 's'; i++; }
      else if (n === 'c' && w[i + 2] && 'ei'.includes(w[i + 2])) { out += 's'; i++; }
      else out += (isV(w[i - 1]) && isV(n)) || (n && /[bdgmnlrv]/.test(n)) ? 'z' : 's';
    } else if (c === 'z') out += last ? 's' : 'z';
    else if (c === 'x') {
      if (i === 1 && w[0] === 'e') { if (n === 'c' && 'ei'.includes(w[i + 2])) { out += 's'; i++; } else out += isV(n) ? 'z' : 's'; }
      else out += 'sh';
    } else if (c === 't') out += beforeI ? 'ch' : 't';
    else if (c === 'd') out += beforeI ? 'dj' : 'd';
    else if (c === 'v') out += 'v';
    else if (c === 'h') out += '';
    else if (c === 'm' && last) out += 'm';
    else if (c !== '-') out += c;
    else out += '-';
  }
  return out;
}

export function pronounce(text) {
  return String(text).toLowerCase().normalize('NFC').replace(/[?!.,;:]/g, '').split(/\s+/).map(sayWord).join(' ');
}
