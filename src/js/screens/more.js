// Words, pronunciation guide, offline download, progress and settings.
import { data } from '../data.js';
import * as off from '../offline.js';
import { exampleRow, georgian, miniPlay, player, tag, wordAudio } from '../parts.js';
import { LEVELS, canSay, level, rank, recognises } from '../srs.js';
import { S, exportText, flush, parseBackup, restore, setting } from '../store.js';
import { essentialProgress } from '../queue.js';
import { bar, btn, confirmSheet, h, icon, mb, put, sheet, toast } from '../ui.js';
import { applySettings, readiness, refreshReadiness, rerender } from '../app.js';

const LV = { new: 'Not met yet', met: 'Just met', learning: 'Learning', known: 'Known', strong: 'Strong', mastered: 'Mastered' };
export function words() {
  let q = '', f = 'all'; const list = h('ul', { class: 'wl tap' }), count = h('p', { class: 'note', role: 'status' });
  const F = [['all', 'All'], ['met', 'Met'], ['weak', 'Weak'], ['known', 'Known'], ['say', 'Can say']];
  const norm = (s) => s.toLowerCase().replace(/['’]/g, '');
  const draw = () => {
    const ok = data.words.filter((w) => { const it = S.items[w.id]; return (f === 'all' || (f === 'met' && it) || (f === 'weak' && it && (it.miss > 0 || !recognises(it))) || (f === 'known' && recognises(it)) || (f === 'say' && canSay(it))) && (!q || norm(w.tr).includes(q) || norm(w.en).includes(q) || w.ka.includes(q)); });
    count.textContent = ok.length ? `${ok.length} words and phrases` : 'Nothing here yet. Try another filter.';
    list.replaceChildren(...ok.map((w) => h('li', null, miniPlay(wordAudio(w)), h('button', { type: 'button', class: 'wl-b', onclick: () => wordSheet(w) }, georgian(w), h('span', { class: 'en' }, w.en)), h('span', { class: `dot l-${level(S.items[w.id])}`, title: LV[level(S.items[w.id])] }))));
  };
  const chips = F.map(([k, l]) => h('button', { type: 'button', class: `chip ${k === f ? 'sel' : ''}`, 'aria-pressed': String(k === f), onclick: () => { f = k; chips.forEach((c, i) => { c.classList.toggle('sel', F[i][0] === k); c.setAttribute('aria-pressed', F[i][0] === k); }); draw(); } }, l));
  draw();
  return h('div', { class: 'page' }, h('h1', null, 'Words'), h('label', { class: 'search' }, icon('search', 20), h('input', { type: 'search', placeholder: 'English or Georgian', 'aria-label': 'Search words', autocomplete: 'off', oninput: (e) => { q = norm(e.target.value.trim()); draw(); } })), h('div', { class: 'chips' }, chips), count, list);
}
function wordSheet(w) {
  const it = S.items[w.id], sk = (k, l) => { const s = it?.[k]; return h('div', { class: 'skill' }, h('span', null, l), bar(s ? s.box / 7 : 0, l), h('small', null, s && s.ok + s.bad ? `${s.ok} right, ${s.bad} wrong` : 'not tried')); };
  sheet(h('div', { class: 'stack' }, player(w.audio.f, { big: true }), !data.oneVoice && h('div', { class: 'row center' }, h('small', null, 'Other voice'), miniPlay(w.audio.m, 'Other voice')), h('div', { class: 'center' }, georgian(w, { size: 'l' }), h('p', { class: 'meaning' }, w.en), tag(w)), (w.ctx || w.note) && h('p', { class: 'note' }, [w.ctx, w.note].filter(Boolean).join(' ')), w.ex && exampleRow(w.ex),
    h('div', { class: 'skills' }, h('b', null, LV[level(it)]), sk('listen', 'By ear'), sk('read', 'In writing'), sk('produce', 'Saying it')),
    h('div', { class: 'src' }, w.src.length ? ['Checked against: ', w.src.map((s, i) => [i ? ', ' : '', h('a', { href: data.sources[s].url, target: '_blank', rel: 'noopener' }, data.sources[s].title)])] : 'Not matched to a published source yet. Ask a native speaker if in doubt.')), w.tr);
}

export function guide() {
  return h('div', { class: 'page' }, h('p', null, h('a', { href: '#/learn', class: 'link' }, icon('back', 20), 'Learn')), h('h1', null, 'How it sounds'), h('p', { class: 'note' }, 'Optional. Tap a letter to hear a word that contains it.'),
    data.guide.map((g) => h('section', { class: 'g-sec' }, h('h2', { class: 'sec' }, g.title), h('p', { class: 'note' }, g.text), h('ul', { class: 'wl' }, g.letters.map((l) => { const w = data.byId[l.word]; return h('li', null, w && miniPlay(wordAudio(w), `Play ${w.tr}`), h('b', { class: 'letter ka', lang: 'ka' }, l.ka), h('span', { class: 'grow' }, h('b', { class: 'tr' }, l.tr), h('small', null, l.tip), w && h('small', null, `${w.tr}, ${w.en}`))); })))));
}

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export function offline() {
  let ctl = null; const state = h('div', { class: 'off-state', role: 'status' }), prog = h('div'), errs = h('div'), acts = h('div', { class: 'stack' }), root = h('div', { class: 'page' });
  const draw = (c, note) => {
    if (c.unsupported) { state.className = 'off-state bad'; state.replaceChildren(h('b', null, 'Offline use is not available here'), h('p', null, 'This browser window cannot store the app. Open the https address in Safari, not in a private tab.')); return; }
    state.className = `off-state ${c.ready ? 'good' : ''}`;
    state.replaceChildren(icon(c.ready ? 'check' : 'down', 34), h('b', null, c.ready ? 'Ready for the flight' : c.have ? 'Not complete yet' : 'Nothing downloaded yet'), h('p', null, note ?? (c.ready ? `All ${c.total} files are stored on this phone.` : !c.missing.length && !c.sw ? 'All files are here, but the offline engine is still starting. Close the app, open it again and check once more.' : `${c.total - c.have} of ${c.total} files are missing.`)));
    meter(c); acts.replaceChildren(...(c.ready ? [btn('Check every file again', full, 'soft wide', 'check')] : [btn(c.have > 20 ? 'Finish download' : `Download everything, ${mb(c.totalBytes - c.bytes)}`, run, 'primary wide', 'down'), btn('Check again', full, 'ghost')]));
  };
  const meter = (p) => prog.replaceChildren(bar(p.have / Math.max(1, p.total), 'Download progress'), h('p', { class: 'row between nums' }, h('span', null, `${p.have} of ${p.total} files`), h('span', null, `${mb(p.bytes)} of ${mb(p.totalBytes)}`)));
  const run = async () => {
    ctl = new AbortController(); errs.replaceChildren(); state.className = 'off-state'; state.replaceChildren(icon('down', 34), h('b', null, 'Downloading'), h('p', null, 'Keep this screen open.')); acts.replaceChildren(btn('Pause', () => ctl.abort(), 'soft wide', 'pause'));
    let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    let r; try { r = await off.download({ onProgress: meter, signal: ctl.signal }); } catch (e) { r = { failed: [{ path: '', why: e.message }] }; }
    lock?.release?.(); await full();
    if (r.failed.length) { const why = {}; r.failed.forEach((f) => (why[f.why] = (why[f.why] ?? 0) + 1)); errs.replaceChildren(h('div', { class: 'warn', role: 'alert' }, h('b', null, `${r.failed.length} file${r.failed.length > 1 ? 's' : ''} failed`), Object.entries(why).map(([w, n]) => h('p', null, `${n}: ${w}`)), btn('Retry failed files', run, 'soft'))); }
  };
  const full = async () => {
    state.className = 'off-state'; state.replaceChildren(icon('search', 34), h('b', null, 'Checking every file'), h('p', null, 'Reading each file back from storage.')); acts.replaceChildren();
    try { const c = await off.check({ full: true }); await refreshReadiness(c); draw(c); } catch (e) { state.className = 'off-state bad'; state.replaceChildren(h('b', null, 'The check could not run'), h('p', null, e.message)); acts.replaceChildren(btn('Try again', full, 'soft wide')); }
  };
  const step = (n, t, x) => h('li', null, h('b', null, t), h('span', null, x));
  put(root, h('p', null, h('a', { href: '#/home', class: 'link' }, icon('back', 20), 'Home')), h('h1', null, 'Offline download'),
    isIOS && !installed() && h('section', { class: 'install' }, h('h2', { class: 'sec' }, 'First, install the app'), h('ol', null, step(1, 'Tap Share in Safari', 'The square with an arrow. It may be behind the three dots.'), step(2, 'Tap Add to Home Screen', 'Scroll down in the list if you do not see it. Then tap Add.'), step(3, 'Open Gamarjoba from your Home Screen', 'Download from inside that app. Safari and the installed app store files separately.'))),
    state, prog, errs, acts, h('details', null, h('summary', null, 'How to be sure before you fly'), h('ol', { class: 'plain' }, h('li', null, 'Wait for "Ready for the flight" above.'), h('li', null, 'Switch on airplane mode and switch off Wi-Fi.'), h('li', null, 'Close the app fully: swipe up from the bottom, then swipe the app away.'), h('li', null, 'Open it again and play a few words.'))));
  state.append(h('p', null, 'Checking...')); off.check().then((c) => { refreshReadiness(c); draw(c); }, (e) => { state.className = 'off-state bad'; state.replaceChildren(h('b', null, 'The check could not run'), h('p', null, e.message)); });
  root.leave = () => ctl?.abort();
  return root;
}

export function me() {
  const r = rank(S.xp), e = essentialProgress(data, S.items), its = Object.values(S.items), n = LEVELS.map((l) => its.filter((x) => level(x) === l).length), sum = (k) => its.reduce((a, x) => ({ ok: a.ok + x[k].ok, all: a.all + x[k].ok + x[k].bad }), { ok: 0, all: 0 }), pct = (x) => (x.all ? `${Math.round((x.ok / x.all) * 100)}%` : '–');
  const st = (a, b) => h('div', { class: 'stat' }, h('b', null, a), h('small', null, b));
  const seg = (key, label, opts, help) => h('fieldset', { class: 'set' }, h('legend', null, label), h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { type: 'button', class: S.settings[key] === v ? 'sel' : '', 'aria-pressed': String(S.settings[key] === v), onclick: (ev) => { setting(key, v); applySettings(); ev.currentTarget.parentNode.querySelectorAll('button').forEach((b) => { const on = b === ev.currentTarget; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }); } }, l))), help && h('small', null, help));
  const sw = (key, label, help) => h('label', { class: 'switch' }, h('span', { class: 'grow' }, label, help && h('small', null, help)), h('input', { type: 'checkbox', role: 'switch', ...(S.settings[key] ? { checked: true } : {}), onchange: (ev) => { setting(key, ev.target.checked); applySettings(); } }));
  const doExport = async () => {
    await flush(); const name = `gamarjoba-progress-${new Date().toISOString().slice(0, 10)}.json`, file = new File([exportText()], name, { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (x) { if (x.name === 'AbortError') return; }
    const u = URL.createObjectURL(file), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  };
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const s = parseBackup(await f.text()); confirmSheet('Restore this backup?', `It holds ${Object.keys(s.items).length} words and ${s.xp} XP. It replaces the progress on this phone.`, 'Restore', async () => { await restore(s); applySettings(); rerender(); toast('Progress restored'); }); } catch (x) { toast(x.message); } } });
  return h('div', { class: 'page' }, h('h1', null, 'Me'),
    h('section', { class: 'panel' }, h('div', { class: 'row between' }, h('b', null, r.name), h('span', null, r.next ? `${r.to - S.xp} XP to ${r.next}` : 'Top rank')), bar(r.frac, 'Rank progress'), h('div', { class: 'stats' }, st(`${e.known}/100`, 'essentials'), st(its.filter(recognises).length, 'recognise'), st(its.filter(canSay).length, 'can say'), st(n[5], 'mastered'))),
    h('section', { class: 'panel' }, h('b', null, 'How well you know your words'), its.length ? h('ul', { class: 'levels' }, LEVELS.slice(1).map((l, i) => h('li', null, h('span', { class: `dot l-${l}` }), h('span', { class: 'w' }, LV[l]), bar(n[i + 1] / its.length, LV[l]), h('b', null, n[i + 1])))) : h('p', { class: 'note' }, 'Finish your first mission to see this fill up.'), h('div', { class: 'stats' }, st(pct(sum('listen')), 'right by ear'), st(pct(sum('read')), 'right in writing'), st(Math.round(S.minutes), 'minutes'))),
    h('h2', { class: 'sec' }, 'Settings'),
    seg('size', 'Mission length', [['short', 'Short'], ['normal', 'Normal'], ['long', 'Long']], 'Every mission teaches 5 to 8 new items. Longer ones practise more.'), seg('script', 'Georgian letters', [['off', 'Hide'], ['after', 'Small'], ['lead', 'First']], 'Start with small. Switch to First when letters look familiar.'), !data.oneVoice && seg('voice', 'Voice', [['mix', 'Both'], ['f', 'Woman'], ['m', 'Man']]), seg('theme', 'Theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]),
    h('div', { class: 'switches' }, sw('autoplay', 'Play sounds automatically'), sw('slowFirst', 'First play of a new word is slow'), sw('readAnswers', 'Read answers aloud in hands-free', 'In an English voice'), sw('sprintTimer', '90-second clock in Word sprint'), sw('sfx', 'Answer sounds'), 'vibrate' in navigator && sw('haptic', 'Vibration'), sw('celebrate', 'Celebrations'), sw('motion', 'Animations')),
    h('h2', { class: 'sec' }, 'Your data'), h('div', { class: 'stack' }, h('a', { class: 'btn soft', href: '#/offline' }, icon('down', 22), h('span', null, 'Offline download')), btn('Save a backup of my progress', doExport, 'soft', 'share'), btn('Restore a backup', () => file.click(), 'soft'), file),
    h('details', null, h('summary', null, 'Sources and voice'), h('p', { class: 'note' }, data.credit), h('p', { class: 'note' }, `${data.words.filter((w) => w.src.length).length} of ${data.words.length} entries were matched to the pages below. The rest, and the conversations, have not been checked by a native speaker.`), h('ul', { class: 'plain' }, Object.values(data.sources).map((s) => h('li', null, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title))))));
}
