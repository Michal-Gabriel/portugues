/* Harmonogram powtórek: uproszczone SM-2, wzięte z OpenThai.
 * Daty są lokalne. Liczone w UTC przesuwałyby dzień nauki o godzinę lub dwie. */

const EASE_START = 2.5;
const EASE_FLOOR = 1.3;

export function dayOf(ms) {
  const d = new Date(ms == null ? Date.now() : ms);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + days, 12).getTime());
}

export function daysBetween(a, b) {
  const t = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 864e5);
}

/* Pierwsze spotkanie. Słowo identyczne z hiszpańskim startuje z zapasem,
 * bo powtarzanie „casa” co drugi dzień to strata czasu. */
export function firstCard(kin, clean, now) {
  const easy = kin === 'same' && clean;
  const interval = easy ? 4 : 1;
  return {
    reps: 1, lapses: clean ? 0 : 1,
    ease: easy ? 2.8 : clean ? EASE_START : 2.3,
    interval, due: addDays(dayOf(now), interval), at: now == null ? Date.now() : now,
  };
}

export function grade(card, right, now) {
  const at = now == null ? Date.now() : now;
  const today = dayOf(at);
  let { reps, lapses, ease, interval } = card;
  if (!right) {
    return { reps: 0, lapses: lapses + 1, ease: Math.max(EASE_FLOOR, ease - 0.2), interval: 0, due: today, at };
  }
  /* Ćwiczenie przed terminem nie wydłuża przerwy, inaczej jeden wieczór
     klikania wypchnąłby słowo na pół roku. */
  if (card.due > today) return { ...card, at };
  reps += 1;
  interval = reps === 1 ? 1 : reps === 2 ? Math.max(3, interval) : Math.max(interval + 1, Math.round(interval * ease));
  interval = Math.min(interval, 365);
  return { reps, lapses, ease: Math.round((ease + 0.03) * 100) / 100, interval, due: addDays(today, interval), at };
}

export const LEVELS = [
  { id: 'new', label: 'Not learned' },
  { id: 'fresh', label: 'Fresh' },
  { id: 'good', label: 'Settling in' },
  { id: 'strong', label: 'Mastered' },
];

export function levelOf(card) {
  if (!card) return 'new';
  if (card.interval >= 21) return 'strong';
  if (card.interval >= 6) return 'good';
  return 'fresh';
}

export function dueWords(cards, now) {
  const today = dayOf(now);
  return Object.keys(cards).filter(id => cards[id].due <= today)
    .sort((a, b) => (cards[a].due < cards[b].due ? -1 : cards[a].due > cards[b].due ? 1 : cards[a].ease - cards[b].ease));
}
