import { loadData } from './data.js';
import * as off from './offline.js';
import { S, flush, load, onSaveError } from './store.js';
import { btn, h, icon, toast } from './ui.js';
import * as main from './screens/main.js';
import * as more from './screens/more.js';
import { screen as sessionScreen } from './session.js';

const ROUTES = { home: main.home, learn: main.learn, play: main.play, flight: main.flight, words: more.words, guide: more.guide, offline: more.offline, me: more.me, session: sessionScreen };
const TABS = [['home', 'Home', 'home'], ['learn', 'Learn', 'path'], ['play', 'Play', 'play'], ['words', 'Words', 'words'], ['me', 'Me', 'me']], PARENT = { flight: 'home', offline: 'home', guide: 'learn' };
const app = document.getElementById('app'); let cur;
let ready = { ready: false }; export const readiness = () => ready;
export async function refreshReadiness(c) { try { ready = c ?? (await off.check()); } catch { ready = { ready: false }; } return ready; }

export function applySettings() { const r = document.documentElement, t = S.settings.theme; t === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', t); r.toggleAttribute('data-still', !S.settings.motion); const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); document.querySelector('meta[name=theme-color]').content = dark ? '#1a0e14' : '#f4ecee'; }
const tabs = (name) => h('nav', { class: 'tabs', 'aria-label': 'Main' }, TABS.map(([k, l, i]) => h('a', { href: `#/${k}`, 'aria-current': k === name || PARENT[name] === k ? 'page' : null }, icon(i), l)));
export function rerender() {
  const name = location.hash.slice(2).split('?')[0] || 'home', f = ROUTES[name] ?? ROUTES.home;
  cur?.leave?.(); document.querySelectorAll('.scrim').forEach((x) => x.remove());
  cur = f(); app.replaceChildren(cur, ...(name === 'session' ? [] : [tabs(name)])); scrollTo(0, 0);
}
const fatal = (e) => app.replaceChildren(h('div', { class: 'page center' }, h('h1', null, 'Gamarjoba could not start'), h('p', null, e.message), btn('Try again', () => location.reload(), 'primary')));

async function boot() {
  try { await loadData(); } catch (e) { return fatal(e); }
  try { await load(); } catch { toast('Your phone is not letting the app save progress. Private browsing blocks it.'); }
  onSaveError(() => toast('Progress could not be saved. Check your free storage.'));
  applySettings(); addEventListener('hashchange', rerender); rerender();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);
  for (const ev of ['pagehide', 'visibilitychange']) (ev === 'pagehide' ? window : document).addEventListener(ev, () => { if (ev === 'pagehide' || document.hidden) flush(); });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const offer = (w) => w && navigator.serviceWorker.controller && document.body.append(h('div', { class: 'toast act' }, 'A new version is ready.', btn('Update', () => { flush().then(() => w.postMessage('activate')); }, 'soft')));
      offer(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    }).catch(() => {});
    const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
  }
  refreshReadiness().then(() => { const n = location.hash.slice(2) || 'home'; if (n === 'home' && ready.ready) rerender(); });
}
boot();
