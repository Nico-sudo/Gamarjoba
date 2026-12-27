// Downloading and, more importantly, checking. "Ready" is only ever said after counting what is really in the cache.
export const AUDIO_CACHE = 'gj-audio';
export const shellCache = (v) => `gj-shell-${v}`;
let assets;
export async function getAssets() { if (assets) return assets; const r = await fetch('assets.json'); if (!r.ok) throw new Error('The file list could not be loaded.'); return (assets = await r.json()); }
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const hash = async (buf) => hex(await crypto.subtle.digest('SHA-256', buf));
export const supported = () => 'caches' in self && 'serviceWorker' in navigator && self.isSecureContext;

/** full = re-read every byte and compare fingerprints. Quick = compare the fingerprint stored with each file. */
export async function check({ full = false, onProgress } = {}) {
  if (!supported()) return { ready: false, unsupported: true, have: 0, total: 0, bytes: 0, totalBytes: 0, missing: [], sw: false };
  const a = await getAssets(), missing = []; let have = 0, bytes = 0, done = 0;
  const [sc, ac] = await Promise.all([caches.open(shellCache(a.version)), caches.open(AUDIO_CACHE)]);
  const list = [...a.shell.map((f) => [f, sc]), ...a.audio.map((f) => [f, ac])];
  const names = new Set((await ac.keys()).map((r) => r.url));
  const one = async ([f, c]) => {
    const isAudio = c === ac; let ok = false;
    if (!isAudio || names.has(new URL(f.p, location.href).href)) {
      const r = await c.match(f.p);
      if (r) ok = full ? (await hash(await r.arrayBuffer())) === f.h : isAudio ? r.headers.get('x-sha256') === f.h : r.ok;
    }
    if (ok) { have++; bytes += f.b; } else missing.push(f);
    if (++done % 40 === 0) onProgress?.(done / list.length);
  };
  const q = [...list]; await Promise.all(Array.from({ length: 12 }, async () => { for (let x; (x = q.pop());) await one(x); }));
  const reg = await navigator.serviceWorker.getRegistration(), sw = !!reg?.active;
  return { ready: !missing.length && sw, sw, have, total: list.length, bytes, totalBytes: list.reduce((n, [f]) => n + f.b, 0), missing, full, controlled: !!navigator.serviceWorker.controller };
}

/** Fetches what is missing, checks each file before storing it, and reports every failure. */
export async function download({ onProgress, signal } = {}) {
  const a = await getAssets(), sc = await caches.open(shellCache(a.version)), ac = await caches.open(AUDIO_CACHE);
  try { await navigator.storage?.persist?.(); } catch {}
  const before = await check(), queue = [...before.missing], failed = []; let have = before.have, bytes = before.bytes;
  const tell = () => onProgress?.({ have, bytes, total: before.total, totalBytes: before.totalBytes, failed: failed.length });
  tell();
  const inShell = new Set(a.shell.map((f) => f.p));
  const get = async (f) => {
    for (let n = 1; ; n++) {
      try {
        const r = await fetch(f.p, { cache: n > 1 ? 'reload' : 'default', signal });
        if (!r.ok) throw new Error(r.status === 404 ? 'not found on the server' : `server error ${r.status}`);
        const buf = await r.arrayBuffer();
        if ((await hash(buf)) !== f.h) throw new Error('arrived damaged');
        await (inShell.has(f.p) ? sc : ac).put(f.p, new Response(buf, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream', 'content-length': String(buf.byteLength), 'x-sha256': f.h } }));
        return;
      } catch (e) {
        if (signal?.aborted) throw e;
        if (e.name === 'QuotaExceededError') throw Object.assign(new Error('your phone is out of storage space'), { stop: true });
        if (n >= 3) throw e instanceof TypeError ? new Error(navigator.onLine ? 'connection dropped' : 'no internet connection') : e;
        await new Promise((r) => setTimeout(r, 400 * n));
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, async () => { for (let f; !signal?.aborted && (f = queue.shift());) { try { await get(f); have++; bytes += f.b; } catch (e) { if (!signal?.aborted) failed.push({ path: f.p, why: e.message }); if (e.stop) queue.length = 0; } tell(); } }));
  // Remove recordings that this version no longer uses.
  const keep = new Set(a.audio.map((f) => new URL(f.p, location.href).href));
  await Promise.all((await ac.keys()).filter((r) => !keep.has(r.url)).map((r) => ac.delete(r)));
  return { failed, aborted: !!signal?.aborted };
}
export async function removeAudio() { await caches.delete(AUDIO_CACHE); }
