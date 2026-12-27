// Browser tests on the real build, with the real recordings. Usage: npm run build && npm run test:e2e
// Needs Playwright: set PLAYWRIGHT to its path if it is not installed next to this project.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from '../scripts/serve.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'gj-e2e-')), BASE = '/Gamarjoba/';
let broken = null; const hits = { audio: 0 };
const intercept = (p, r) => { if (p.startsWith('/audio/')) { hits.audio++; if (broken?.(p, r)) return true; } return false; };
let server = await serve(0, undefined, { base: BASE, intercept }); const port = server.address().port, url = `http://localhost:${port}${BASE}`;
const stopServer = () => new Promise((r) => { server.closeAllConnections(); server.close(r); });
const errors = [];
const opts = { viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, acceptDownloads: true, args: ['--autoplay-policy=document-user-activation-required'] };
let ctx = await chromium.launchPersistentContext(dir, opts), page;
const fresh = async () => { page = ctx.pages()[0] ?? (await ctx.newPage()); page.removeAllListeners(); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); }); };
const shot = async (n) => { if (shots) await page.screenshot({ path: join(shots, `${n}.png`) }); };
const go = (r) => page.evaluate((x) => { location.hash = `#/${x}`; }, r).then(() => page.waitForTimeout(150));
const state = () => page.evaluate(() => new Promise((res) => { const q = indexedDB.open('gamarjoba', 1); q.onsuccess = () => { const s = q.result.transaction('kv').objectStore('kv'), a = s.get('state'), b = s.get('session'); b.onsuccess = () => { q.result.close(); res({ state: a.result, session: b.result }); }; }; }));
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// PART=1, 2 or 3 runs a third of the suite, so the parts can run side by side.
let part = 0; const step = async (name, f) => { if (part && process.env.PART && String(part) !== process.env.PART) return; const t = Date.now(); await f(); console.log(`ok   ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`); };
/** Plays through whatever is on screen like a person would. Returns the kinds of exercise it met. */
async function bot({ until = () => false, max = 260, right = 0.8 } = {}) {
  const seen = new Set();
  for (let n = 0; n < max; n++) {
    if (await page.locator('.end').count()) return { ended: true, seen };
    if (await until(seen)) return { ended: false, seen };
    seen.add(await page.evaluate(() => (document.querySelector('.card-step.intro') ? 'intro' : document.querySelector('.match') ? 'match' : document.querySelector('.bank') ? 'build' : document.querySelector('.scene') ? 'scene' : document.querySelector('.faces') ? 'dialogue' : document.querySelector('.pulse') ? 'workout' : document.querySelector('.card-step .q')?.textContent ?? 'other')));
    await page.evaluate((right) => {
      const vis = (e) => e && !e.disabled && !e.hidden, foot = [...document.querySelectorAll('.s-foot .btn')].filter(vis);
      if (foot.length) return foot.at(-1).click();
      const m = document.querySelector('.match');
      if (m) { const [a, b] = m.children, v = [...a.children].find((x) => !x.classList.contains('right')); if (v) { v.click(); for (const o of [...b.children].filter((x) => !x.disabled)) { o.click(); if (v.classList.contains('right')) break; v.click(); } } return; }
      const tile = [...document.querySelectorAll('.bank .tile')].find(vis); if (tile) return tile.click();
      const start = [...document.querySelectorAll('.card-step > .stack .btn')].find(vis); if (start) return start.click();
      const o = [...document.querySelectorAll('.replies .opt, .opts .opt')].filter(vis); if (!o.length) return;
      const id = window.__answers?.(); (Math.random() < right && o[0]).click?.() ?? o.at(-1).click();
    }, right);
    await page.waitForTimeout(45);
  }
  return { ended: false, seen };
}
try {
  await fresh();
  await step('first load, nothing claims to be ready for offline use', async () => { await page.goto(url); await page.waitForSelector('.hero'); assert.match(await page.locator('.pill').textContent(), /Get offline/); assert.equal(await wide(), 0); await shot('01-home'); });
  part = 1;
  await step('mission: resume after the app is closed mid-way', async () => {
    await page.click('.hero'); await page.waitForSelector('.card-step'); await page.waitForTimeout(500); await shot('02-intro');
    assert.ok(await page.evaluate(async () => { const a = await import(new URL('js/audio.js', location.href)); return a.element.currentTime > 0 || !a.isPaused(); }), 'recording plays by itself after a tap');
    await bot({ until: async () => (await state()).session?.i >= 6 }); const before = await state(); await page.reload(); await page.waitForSelector('.card-step'); const after = await state(); assert.equal(after.session.i, before.session.i); await shot('03-choice');
  });
  await step('mission: finishes, saves words, XP and the finished pack', async () => { const r = await bot(); assert.ok(r.ended); await page.waitForTimeout(400); await shot('04-end'); const s = (await state()).state; assert.ok(s.xp > 30); assert.ok(s.packs.hello); assert.ok(Object.keys(s.items).length >= 7); assert.equal((await state()).session, null); assert.ok(r.seen.size >= 2, 'more than one kind of exercise'); });
  await step('wrong answers are tracked and Mistake rescue uses exactly those words', async () => {
    await go('play'); await page.click('text=Sound recognition'); await page.waitForSelector('.opt');
    const target = await page.evaluate(async () => { const d = await import(new URL('js/data.js', location.href)); const { session } = await import(new URL('js/store.js', location.href)); const id = session.steps[session.i].w; [...document.querySelectorAll('.opt')].find((o) => o.dataset.id !== id).click(); return id; });
    await page.waitForTimeout(250); await shot('05-wrong'); assert.ok(await page.locator('.opt.right').count() === 1 && await page.locator('.opt.wrong').count() === 1); assert.ok((await state()).state.items[target].miss >= 1);
    const n = await page.evaluate(async () => (await import(new URL('js/store.js', location.href))).session.steps.filter((s) => s.retry).length); assert.equal(n, 1, 'the miss comes back in this session');
    await go('home'); await page.click('text=/Rescue \\d/'); if (await page.locator('.sheet').count()) await page.click('.sheet .btn.primary'); await page.waitForSelector('.card-step');
    const ids = await page.evaluate(async () => { const s = await import(new URL('js/store.js', location.href)); return s.session.steps.filter((x) => x.w).map((x) => s.S.items[x.w].miss); }); assert.ok(ids.length && ids.every((m) => m > 0));
  });
  await step('player: slow, loop and stop', async () => {
    await go('words'); await page.locator('.wl-b').first().click(); await page.waitForSelector('.sheet .player'); await shot('06-word');
    const a = (f) => page.evaluate(async (s) => { const m = await import(new URL('js/audio.js', location.href)); return new Function('m', `return ${s}`)(m); }, f);
    await page.click('.sheet [aria-label=Slow]'); await page.waitForTimeout(250); assert.equal(await a('m.element.playbackRate'), 0.68); assert.ok(await a('m.element.preservesPitch'));
    await page.click('.sheet [aria-label=Loop]'); await page.waitForTimeout(2600); assert.ok(await a('m.element.loop && !m.isPaused()'), 'still looping'); await page.click('.sheet [aria-label=Loop]'); await page.waitForTimeout(100); assert.ok(await a('m.isPaused()')); await page.click('.sheet [aria-label=Close]');
  });
  await step('every game opens, runs to its end and scores', async () => {
    const games = [['Word sprint'], ['Match it'], ['Sentence builder'], ['Flashcards', 0], ['Flashcards', 1], ['Flashcards', 2], ['Listening workout'], ['Conversation detective', 0]];
    for (const [g, i] of games) { await go('play'); await page.locator('.game', { hasText: g }).click(); await page.waitForTimeout(120); if (i != null) await page.locator('.row-btn').nth(i).click(); else if (await page.locator('.sheet .btn.primary').count()) await page.click('.sheet .btn.primary'); await page.waitForTimeout(120); if (await page.locator('.sheet .btn.primary').count()) await page.click('.sheet .btn.primary'); await page.waitForSelector('.session .card-step'); await page.waitForTimeout(150); await shot(`g-${g.replace(/ /g, '-')}${i ?? ''}`); const r = await bot({ max: 400 }); assert.ok(r.ended, `${g} ${i ?? ''} did not finish`); }
  });
  part = 2;
  await step('family dinner: all scenes can be played through', async () => {
    for (let i = 0; i < 6; i++) { await go('play'); await page.locator('.game', { hasText: 'Family dinner' }).click(); await page.locator('.row-btn').nth(i).click(); await page.waitForSelector('.scene');
      if (i === 0) { await page.waitForSelector('.reply', { timeout: 9000 }); await page.click('text=Hint'); await shot('07-dinner'); const k = await page.locator('.bubble').count(); await page.reload(); await page.waitForSelector('.reply'); assert.equal(await page.locator('.bubble').count(), k, 'dinner resumes where it was'); }
      // Skip through spoken lines quickly; playback itself was checked above.
      await page.evaluate(async () => { const a = await import(new URL('js/audio.js', location.href)); a.element.addEventListener('playing', () => { a.element.playbackRate = 12; }); });
      let r; for (let k = 0; k < 40 && !(r = await bot({ max: 30 })).ended; k++); assert.ok(r.ended, `scene ${i + 1}`); }
    assert.equal(Object.keys((await state()).state.scenes).length, 6);
  });
  await step('hands-free workout builds one continuous track', async () => { await go('play'); await page.locator('.game', { hasText: 'Listening workout' }).click(); await page.click('text=Hands-free'); await page.waitForSelector('.hands'); await page.waitForTimeout(900); const d = await page.evaluate(async () => (await import(new URL('js/audio.js', location.href))).element.duration); assert.ok(d > 40, `track is ${d}s`); await page.evaluate(async () => (await import(new URL('js/audio.js', location.href))).seek(4.8)); await page.waitForTimeout(700); await shot('08-hands'); });
  await step('flight mode plans, starts and resumes', async () => { await go('flight'); await page.click('text=1 hour'); await shot('09-flight'); assert.equal(await wide(), 0); await page.click('text=Take off'); if (await page.locator('.sheet .btn.primary').count()) await page.click('.sheet .btn.primary'); await page.waitForSelector('.card-step'); await bot({ max: 25 }); await go('home'); await page.waitForTimeout(100); assert.match(await page.locator('.under').textContent(), /Flight mode/); await shot('10-home-resume'); await page.click('.hero'); await page.waitForSelector('.card-step'); });
  part = 3;
  await step('failed downloads are reported, not hidden, and can be retried', async () => {
    broken = (p, r) => { const n = parseInt(p.slice(7, 9), 16); if (n < 16) { r.writeHead(503).end(); return true; } if (n < 22) { r.writeHead(200, { 'content-type': 'audio/mpeg' }).end('damaged'); return true; } };
    await go('offline'); await page.click('text=/Download everything|Finish download/'); await page.waitForTimeout(700); await shot('11-downloading'); await page.waitForSelector('.warn', { timeout: 60000 }); const t = await page.locator('.warn').textContent(); assert.match(t, /server error 503/); assert.match(t, /arrived damaged/); assert.match(await page.locator('.off-state').textContent(), /Not complete/); await shot('12-failed'); await go('home'); assert.match(await page.locator('.pill').textContent(), /Get offline/);
    broken = null; await go('offline'); await page.click('text=Finish download'); await page.waitForSelector('.off-state.good', { timeout: 60000 }); await shot('13-ready'); await go('home'); assert.match(await page.locator('.pill').textContent(), /Offline ready/);
  });
  await step('a deleted file is noticed', async () => { await page.evaluate(async () => { const c = await caches.open('gj-audio'); await c.delete((await c.keys())[5]); }); await go('offline'); await page.waitForSelector('text=Not complete yet'); await page.click('text=Finish download'); await page.waitForSelector('.off-state.good', { timeout: 20000 }); });
  await step('cold start with the server gone: app, lesson and sound all work', async () => {
    await page.evaluate(async () => { const s = await import(new URL('js/store.js', location.href)); s.addXp(25); await s.flush(); }); const before = (await state()).state.xp; await page.waitForTimeout(200); await ctx.close(); await stopServer(); await new Promise((r) => setTimeout(r, 300));
    ctx = await chromium.launchPersistentContext(dir, opts); await fresh(); await page.goto(url); await page.waitForSelector('.hero'); assert.equal((await state()).state.xp, before); await page.waitForSelector('.pill.ok');
    await page.reload(); await page.waitForSelector('.hero'); await page.click('.hero'); await page.waitForSelector('.card-step'); await go('words'); await page.locator('.wl .ibtn').nth(3).click(); await page.waitForTimeout(400);
    const a = await page.evaluate(async () => { const m = await import(new URL('js/audio.js', location.href)); return { t: m.element.currentTime, d: m.element.duration, e: m.element.error }; }); assert.ok(a.t > 0 && a.d > 0.3 && !a.e, JSON.stringify(a)); await shot('14-offline-words');
    const all = await page.evaluate(async () => { const m = await import(new URL('js/audio.js', location.href)), o = await import(new URL('js/offline.js', location.href)); const f = (await o.getAssets()).audio; const x = new (self.OfflineAudioContext)(1, 24000, 24000); let bad = 0; for (const { p } of f) { try { const b = await x.decodeAudioData(await (await m.blobFor(p.slice(6, -4))).arrayBuffer()); if (b.duration < 0.25) bad++; } catch { bad++; } } return { n: f.length, bad }; }); assert.equal(all.bad, 0); console.log(`     ${all.n} recordings decoded in the browser with no network`);
    await go('play'); if (await page.locator('.game').count()) { await page.locator('.game', { hasText: 'Sound recognition' }).click(); if (await page.locator('.sheet .btn.primary').count()) await page.click('.sheet .btn.primary'); assert.ok((await bot({ max: 300 })).ended); }
  });
  await step('missing sound gives a clear message', async () => { await page.evaluate(async () => { await caches.delete('gj-audio'); }); await page.reload(); await page.waitForSelector('.tabs, .session'); await go('words'); await page.locator('.wl .ibtn').nth(8).click(); await page.waitForSelector('.toast'); assert.match(await page.locator('.toast').textContent(), /not on your phone yet/); assert.match(await page.evaluate(async () => (location.hash = '#/home', await new Promise((r) => setTimeout(r, 400)), document.querySelector('.pill').textContent)), /Get offline/); });
  await step('backup and restore', async () => {
    await go('me'); await page.waitForTimeout(100); await shot('15-me'); const [d] = await Promise.all([page.waitForEvent('download'), page.click('text=Save a backup')]); const f = await d.path(), b = JSON.parse(readFileSync(f)); assert.equal(b.app, 'gamarjoba'); const xp = b.state.xp;
    await page.evaluate(async () => (await import(new URL('js/store.js', location.href))).addXp(5000)); await page.setInputFiles('input[type=file]', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await page.waitForSelector('text=not a Gamarjoba backup');
    await page.setInputFiles('input[type=file]', f); await page.click('.sheet .btn.primary'); await page.waitForSelector('text=Progress restored'); assert.equal((await state()).state.xp, xp);
  });
  await step('no sideways scrolling on small and large phones, light and dark', async () => {
    for (const [w, hh] of [[320, 568], [375, 667], [430, 932]]) { await page.setViewportSize({ width: w, height: hh }); for (const r of ['home', 'learn', 'play', 'flight', 'words', 'guide', 'offline', 'me']) { await go(r); assert.ok((await wide()) <= 0, `${r} at ${w}`); const small = await page.evaluate(() => [...document.querySelectorAll('button, .tabs a, .pill')].filter((b) => { const x = b.getBoundingClientRect(); return x.width && (x.height < 43.5 || x.width < 43.5); }).map((b) => b.className + b.textContent.slice(0, 20))); assert.deepEqual(small, [], `${r} touch targets`); if (w === 320) await shot(`s-${r}`); } }
    await page.setViewportSize({ width: 393, height: 760 }); await page.emulateMedia({ colorScheme: 'dark' }); for (const r of ['home', 'learn', 'play', 'me']) { await go(r); await shot(`d-${r}`); }
  });
  await step('installable: manifest, icons and service worker', async () => { if (!server.listening) server = await serve(port, undefined, { base: BASE }); const m = await (await fetch(`${url}manifest.webmanifest`)).json(); assert.equal(m.display, 'standalone'); for (const i of m.icons) assert.equal((await fetch(url + i.src)).status, 200); const html = await (await fetch(url)).text(); assert.match(html, /apple-touch-icon/); assert.ok(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active)); });
  assert.deepEqual(errors, [], 'no script errors');
  console.log('All browser tests passed.');
} catch (e) { console.error('FAILED', e); await shot('fail').catch(() => {}); console.error('page errors:', errors); process.exitCode = 1; }
finally { await ctx.close().catch(() => {}); server.close(); server.closeAllConnections?.(); rmSync(dir, { recursive: true, force: true }); }
