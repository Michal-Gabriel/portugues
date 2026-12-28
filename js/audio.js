/* Odtwarzanie nagrań. Gdy pliku brakuje, mówi głos przeglądarki, jeśli zna pt-BR. */

/* Numer kompletu nagrań. Po zmianie głosu trzeba go zwiększyć, bo pliki zachowują nazwy. */
const VOICE = 3;

let index = {};
let playing = null;
let ctx = null;

export async function loadAudio() {
  ptVoice(); /* Chrome wczytuje listę głosów dopiero po pierwszym pytaniu. */
  try { index = await (await fetch('audio/index.json', { cache: 'no-cache' })).json(); } catch { index = {}; }
}

function synth(text, rate) {
  const voice = ptVoice();
  if (!voice) return;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = 'pt-BR'; u.rate = rate;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

const ptVoice = () => ('speechSynthesis' in window ? speechSynthesis.getVoices().find(v => /^pt[-_]BR/i.test(v.lang)) : null);

/* Czy cokolwiek zabrzmi: nagranie albo brazylijski głos urządzenia. */
export const canSay = text => Boolean(index[text] || ptVoice());

export function speak(text, slow = false) {
  hush();
  const id = index[text];
  if (!id) return synth(text, slow ? 0.6 : 0.95);
  const a = new Audio(`audio/${id}.mp3?v=${VOICE}`);
  a.preservesPitch = true;
  a.playbackRate = slow ? 0.65 : 1;
  playing = a;
  /* Przeglądarka blokuje dźwięk przed pierwszym kliknięciem. To nie błąd. */
  a.play().catch(e => { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') synth(text, 0.95); });
}

export function hush() {
  if (playing) { playing.pause(); playing = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

export function chime(ok) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    (ok ? [659, 988] : [233, 175]).forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.09;
      o.type = ok ? 'sine' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.24);
    });
  } catch { /* bez dźwięku też da się uczyć */ }
}
