// Shared pieces used by exercises and screens.
import * as audio from './audio.js';
import { S } from './store.js';
import { h, icon, toast } from './ui.js';
import * as D from './data.js';

export const say = (id, o) => audio.play(id, o).catch((e) => { toast(e.message); return false; });
export function wordAudio(w, i = 0) { const v = S.settings.voice; return D.data.oneVoice ? w.audio.f : v === 'mix' ? w.audio[(i + w.ka.length) % 2 ? 'm' : 'f'] : w.audio[v]; }
/** Play, slow and loop controls for one recording. onplay lets an exercise count replays. */
export function player(id, { big = false, onplay } = {}) {
  const mk = (ic, label, o) => {
    const b = h('button', { type: 'button', class: `ibtn ${o.main ? 'main' : ''}`, 'aria-label': label, 'aria-pressed': 'false', onclick: () => {
      const p = audio.playing; if (p?.id === id && p.slow === !!o.slow && p.loop === !!o.loop) return audio.stop();
      onplay?.(o); say(id, o); } }, icon(ic, o.main && big ? 44 : 24), !o.main && h('small', null, label));
    b.match = (p) => p?.id === id && p.slow === !!o.slow && p.loop === !!o.loop; return b;
  };
  const bs = [mk('slow', 'Slow', { slow: true }), mk('sound', 'Play', { main: true }), mk('loop', 'Loop', { loop: true })];
  const el = h('div', { class: `player ${big ? 'big' : ''}` }, bs);
  const off = audio.onPlay((p) => { if (!el.isConnected && el.dataset.on) return off(); if (el.isConnected) el.dataset.on = 1; bs.forEach((b) => { const on = b.match(p); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); });
  return el;
}
export const miniPlay = (id, label = 'Play') => h('button', { type: 'button', class: 'ibtn mini', 'aria-label': label, onclick: (e) => { e.stopPropagation(); audio.playing?.id === id ? audio.stop() : say(id); } }, icon('sound', 20));
/** Transliteration and script together, ordered by the learner's script setting. */
export function georgian(x, { size = '' } = {}) {
  const m = S.settings.script, tr = h('span', { class: 'tr', lang: 'ka-Latn' }, x.tr), ka = m !== 'off' && h('span', { class: 'ka', lang: 'ka' }, x.ka);
  return h('span', { class: `geo ${size} ${m === 'lead' ? 'lead' : ''}` }, m === 'lead' ? [ka, tr] : [tr, ka]);
}
export const REG = { i: 'Informal', p: 'Polite' };
export const tag = (w) => REG[w.reg] && h('span', { class: `tag ${w.reg}` }, REG[w.reg]);
export const exampleRow = (ex) => h('div', { class: 'example' }, miniPlay(ex.audio, 'Play example'), h('div', null, georgian(ex), h('span', { class: 'en' }, ex.en)));
