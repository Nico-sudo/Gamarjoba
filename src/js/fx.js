import { S } from './store.js';
import { h } from './ui.js';
let ac;
const still = () => !S.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
function tone(freqs, len = 0.09, vol = 0.05) {
  if (!S.settings.sfx) return;
  try { ac ??= new (self.AudioContext || self.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); freqs.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * len; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len * 1.8); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len * 2); }); } catch {}
}
const buzz = (p) => { if (S.settings.haptic) try { navigator.vibrate?.(p); } catch {} };
export const right = () => { tone([523, 784]); buzz(12); };
export const wrong = () => { tone([233, 196], 0.12, 0.04); buzz([20, 40, 20]); };
export const tap = () => buzz(6);
export function celebrate() {
  tone([523, 659, 784, 1047], 0.1);
  if (still() || !S.settings.celebrate) return;
  const c = h('div', { class: 'drops', 'aria-hidden': 'true' }, Array.from({ length: 22 }, (_, i) => h('i', { style: { left: `${4 + ((i * 37) % 92)}%`, '--d': `${(i % 7) * 60}ms`, '--s': `${7 + (i % 4) * 4}px`, '--c': `var(--${['amber', 'wine', 'green', 'blue'][i % 4]})` } })));
  document.body.append(c); setTimeout(() => c.remove(), 1900);
}
