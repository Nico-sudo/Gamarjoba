// Serves the app from storage. The version changes with every build, so an update never mixes old and new files.
const VERSION = '__VERSION__', SHELL = `gj-shell-${VERSION}`, AUDIO = 'gj-audio';
addEventListener('install', (e) => e.waitUntil((async () => {
  const res = await fetch('assets.json', { cache: 'reload' }), text = await res.text(), list = JSON.parse(text), c = await caches.open(SHELL);
  if (list.version !== VERSION) throw new Error('Version mismatch, will retry later');
  await c.put('assets.json', new Response(text, { headers: { 'content-type': 'application/json' } }));
  await Promise.all(list.shell.map(async (f) => { const r = await fetch(f.p, { cache: 'reload' }); if (!r.ok) throw new Error(`${f.p}: ${r.status}`); await c.put(f.p, new Response(await r.blob(), { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } })); }));
})()));
addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('gj-shell-') && k !== SHELL) await caches.delete(k); await clients.claim(); })()));
addEventListener('message', (e) => { if (e.data === 'activate') skipWaiting(); });
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    const shell = await caches.open(SHELL);
    const hit = e.request.mode === 'navigate' ? await shell.match('./') : (await shell.match(e.request, { ignoreSearch: true })) ?? (await (await caches.open(AUDIO)).match(e.request, { ignoreSearch: true }));
    return hit ?? fetch(e.request);
  })());
});
