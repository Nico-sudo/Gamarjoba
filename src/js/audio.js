// All Georgian audio plays through one <audio> element: iOS lets a page play freely once the person has tapped it once.
import { AUDIO_CACHE } from './offline.js';
const el = new Audio(); el.preload = 'auto';
let token = 0, unlocked = false; const urls = new Map(), subs = new Set();
export const RATE_SLOW = 0.68;
export let playing = null; // {id, slow, loop}
const emit = (p) => { playing = p; subs.forEach((f) => f(p)); };
export const onPlay = (f) => { subs.add(f); return () => subs.delete(f); };
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}

export async function blobFor(id) {
  const path = `audio/${id}.mp3`;
  const c = 'caches' in self ? await caches.open(AUDIO_CACHE).catch(() => null) : null;
  let r = await c?.match(path);
  if (!r) { r = await fetch(path).catch(() => null); if (!r?.ok) throw new Error('This recording is not on your phone yet. Open Offline download to get it.'); }
  return new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' });
}
async function urlFor(id) {
  if (urls.has(id)) return urls.get(id);
  const u = URL.createObjectURL(await blobFor(id)); urls.set(id, u);
  if (urls.size > 60) { const [k, v] = urls.entries().next().value; if (!el.src.endsWith(v)) URL.revokeObjectURL(v); urls.delete(k); }
  return u;
}
export const preload = (ids) => ids.filter(Boolean).forEach((id) => urlFor(id).catch(() => {}));
/** Resolves true when the clip finished, false when something else interrupted it. Rejects if it cannot play. */
export function playUrl(u, { slow = false, loop = false, id = null, onTime } = {}) {
  const t = ++token; el.pause();
  return new Promise((res, rej) => {
    const end = (v) => { if (t === token) { emit(null); el.ontimeupdate = null; } res(v); };
    el.onended = () => end(true);
    el.onpause = () => { if (t !== token) res(false); };
    el.onerror = () => { end(false); rej(new Error('This recording could not be played.')); };
    el.ontimeupdate = onTime ? () => onTime(el.currentTime) : null;
    el.loop = loop; el.src = u;
    el.preservesPitch = el.webkitPreservesPitch = true; el.defaultPlaybackRate = el.playbackRate = slow ? RATE_SLOW : 1;
    emit({ id, slow, loop });
    el.play().then(() => { unlocked = true; }, (e) => { if (t !== token || e.name === 'AbortError') return res(false); end(false); if (e.name === 'NotAllowedError') res(false); else rej(new Error('This recording could not be played.')); });
  });
}
export async function play(id, opts = {}) { const t = ++token; const u = await urlFor(id); if (t !== token) return false; return playUrl(u, { ...opts, id }); }
export function stop() { token++; el.pause(); el.ontimeupdate = null; if (playing) emit(null); }
export const pause = () => el.pause();
export const resume = () => el.play().catch(() => {});
export const seek = (s) => { el.currentTime = s; };
export const isPaused = () => el.paused;
export const setRate = (r) => { el.playbackRate = r; };
export const element = el;
// The first touch anywhere primes the element, so that later automatic playback is allowed.
const prime = () => { if (!unlocked && el.paused && !el.src) { const n = 400, b = new Uint8Array(44 + n), d = new DataView(b.buffer); [..."RIFF"].forEach((c, i) => (b[i] = c.charCodeAt())); d.setUint32(4, 36 + n, true); [..."WAVEfmt "].forEach((c, i) => (b[8 + i] = c.charCodeAt())); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); [..."data"].forEach((c, i) => (b[36 + i] = c.charCodeAt())); d.setUint32(40, n, true); b.fill(128, 44); el.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); el.play().then(() => { unlocked = true; }, () => {}); } };
addEventListener('pointerup', prime, { once: true, capture: true });
