// Home, Learn, Play and Flight screens.
import { data } from '../data.js';
import { COST, essentialProgress, estimate } from '../queue.js';
import { georgian } from '../parts.js';
import { LEVELS, isDue, level, rank, recognises } from '../srs.js';
import { S, session, setSession } from '../store.js';
import { queue, sessionLabel, startFlight, startMission, startSteps } from '../session.js';
import { bar, btn, confirmSheet, h, icon, sheet, toast } from '../ui.js';
import { readiness } from '../app.js';

/** A qvevri, the clay jar Georgian wine ages in. It fills as essential words become known. */
function qvevri(f) {
  const body = 'M44 14h32c2 0 3 2 2 4l-3 8c22 8 35 26 35 50 0 36-26 60-41 74-5 5-13 5-18 0C36 136 10 112 10 76c0-24 13-42 35-50l-3-8c-1-2 0-4 2-4z', y = 150 - f * 112;
  return h('svg', { viewBox: '0 0 120 160', class: 'qvevri', role: 'img', 'aria-label': `${Math.round(f * 100)} percent of the essential words known` }, h('defs', null, h('clipPath', { id: 'q' }, h('path', { d: body }))), h('path', { d: body, class: 'q-clay' }),
    h('g', { 'clip-path': 'url(#q)' }, h('path', { class: 'q-wine', d: `M-120 ${y}q15 -7 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0V170H-120z` })), h('path', { d: 'M30 52c16 7 44 7 60 0M22 84c22 9 54 9 76 0', class: 'q-line' }), h('path', { d: body, class: 'q-edge' }));
}
const resumeOr = (fn) => () => { if (session && session.i > 0) confirmSheet('You have a session in progress', `"${session.title}" is saved. Starting something new replaces it. Everything you learned in it is kept.`, 'Start new', () => { setSession(null); fn(); }); else fn(); };

export function home() {
  const e = essentialProgress(data, S.items), r = rank(S.xp), q = queue(), next = q.nextPack(), now = Date.now();
  const due = Object.values(S.items).filter((x) => isDue(x, now)).length, miss = Object.values(S.items).filter((x) => x.miss > 0).length, rd = readiness();
  const cta = session ? btn('Continue', () => { location.hash = '#/session'; }, 'primary hero', 'play') : btn(e.met ? 'Continue' : 'Start', () => startMission(), 'primary hero', 'play');
  const what = session ? `${session.title} · ${sessionLabel(session)}` : next ? `${next.title} · about ${Math.max(2, Math.round(estimate(q.mission(next, S.settings.size)) / 60))} min` : 'Review · about 4 min';
  return h('div', { class: 'page home' },
    h('header', { class: 'top' }, h('div', null, h('h1', { class: 'brand' }, 'Gamarjoba'), h('p', { class: 'rank' }, `${r.name} · ${S.xp} XP`)), h('a', { href: '#/offline', class: `pill ${rd.ready ? 'ok' : 'todo'}` }, icon(rd.ready ? 'check' : 'down', 18), rd.ready ? 'Offline ready' : 'Get offline')),
    h('section', { class: 'jar' }, qvevri(e.known / e.total), h('div', null, h('b', { class: 'huge' }, e.known), h('span', null, `of ${e.total} essential words known`), e.met > e.known && h('small', null, `${e.met - e.known} more on the way`))),
    h('section', { class: 'go' }, cta, h('p', { class: 'under' }, what)),
    h('nav', { class: 'quick', 'aria-label': 'Other ways to study' },
      h('a', { href: '#/flight', class: 'q-item' }, icon('plane'), 'Flight mode'),
      h('button', { type: 'button', class: 'q-item', disabled: !due, onclick: resumeOr(() => startSteps('Review', queue().review(14))) }, icon('cards'), due ? `Review ${due}` : 'Nothing to review'),
      h('button', { type: 'button', class: 'q-item', disabled: !miss, onclick: resumeOr(() => startSteps('Mistake rescue', queue().rescue())) }, icon('heart'), miss ? `Rescue ${miss}` : 'No mistakes')));
}

export function learn() {
  const nx = queue().nextPack();
  const row = (p, i) => {
    const known = p.words.filter((w) => recognises(S.items[w])).length, met = p.words.filter((w) => S.items[w]).length, done = !!S.packs[p.id], cur = nx?.id === p.id, open = done || cur || met > 0;
    return h('button', { type: 'button', class: `pack ${done ? 'done' : ''} ${cur ? 'cur' : ''}`, onclick: () => packSheet(p, open) }, h('span', { class: 'num' }, done ? icon('check', 20) : open ? i + 1 : icon('lock', 18)), h('span', { class: 'grow' }, h('b', null, p.title), h('small', null, p.sub), met > 0 && bar(known / p.words.length, `${known} of ${p.words.length} known`)), cur && h('span', { class: 'tag p' }, 'Next'));
  };
  const ess = data.packs.filter((p) => p.essential), rest = data.packs.filter((p) => !p.essential);
  return h('div', { class: 'page' }, h('h1', null, 'Learn'), h('h2', { class: 'sec' }, 'Essential 100'), h('div', { class: 'packs' }, ess.map(row)), h('h2', { class: 'sec' }, 'Going further'), h('div', { class: 'packs' }, rest.map((p, i) => row(p, i + ess.length))),
    h('p', { class: 'foot-link' }, h('a', { href: '#/guide' }, 'Pronunciation guide')));
}
function packSheet(p, open) {
  sheet((close) => h('div', { class: 'stack' }, h('p', { class: 'note' }, open ? p.sub : `${p.sub}. This comes later in the path, but you can start it now if you like.`),
    h('ul', { class: 'wl' }, p.words.map((id) => { const w = data.byId[id]; return h('li', null, h('span', { class: `dot l-${level(S.items[id])}` }), georgian(w), h('span', { class: 'en' }, w.en)); })),
    btn(S.packs[p.id] ? 'Do it again' : open ? 'Start mission' : 'Start anyway', () => { close(); resumeOr(() => startMission(p))(); }, 'primary wide')), p.title);
}

export function play() {
  const g = (ic, name, text, fn, cls = '') => h('button', { type: 'button', class: `game ${cls}`, onclick: fn }, icon(ic, 30), h('b', null, name), h('small', null, text));
  const start = (title, f, extra) => resumeOr(() => { if (!startSteps(title, f(queue()), extra)) toast('Nothing to practise here yet.'); });
  const pick = (title, items) => () => sheet((close) => h('div', { class: 'stack' }, items.map((x) => h('button', { type: 'button', class: 'row-btn', onclick: () => { close(); x.go(); } }, h('span', { class: 'grow' }, h('b', null, x.title), x.sub && h('small', null, x.sub)), x.done && icon('check', 20)))), title);
  const miss = Object.values(S.items).filter((x) => x.miss > 0).length;
  const T = S.settings.sprintTimer;
  return h('div', { class: 'page' }, h('h1', null, 'Play'), h('div', { class: 'games' },
    g('table', 'Family dinner', 'Meet her family. Your replies steer the evening.', pick('Family dinner', data.scenes.map((s) => ({ title: s.title, sub: s.setup, done: S.scenes[s.id], go: start('Family dinner', () => [{ t: 'scene', s: s.id }]) }))), 'wide wine'),
    g('chat', 'Conversation detective', 'Overhear two people. Work out what is going on.', pick('Conversation detective', data.dialogues.map((d) => ({ title: d.title, sub: `Level ${d.level} · ${d.lines.length} lines`, done: S.dialogues[d.id], go: start('Conversation detective', () => [{ t: 'dialogue', d: d.id }]) }))), 'wide'),
    g('sound', 'Sound recognition', 'Hear it, pick the meaning', start('Sound recognition', (q) => q.sound())),
    g('bolt', 'Word sprint', T ? '90 seconds, mixed' : 'Quick and mixed, no clock', start('Word sprint', (q) => q.sprint(T ? 60 : 20), T ? { timer: 90 } : {})),
    g('link', 'Match it', 'Pair sounds and meanings', start('Match it', (q) => q.match())),
    g('tiles', 'Sentence builder', 'Rebuild what you hear', start('Sentence builder', (q) => q.build())),
    g('cards', 'Flashcards', 'Three directions', pick('Flashcards', [['listen', 'Georgian sound to English', 'Recognise by ear'], ['read', 'Spelling to English', 'Recognise in writing'], ['produce', 'English to Georgian', 'Say it yourself, the hardest one']].map(([m, title, sub]) => ({ title, sub, go: start('Flashcards', (q) => q.flash(m)) })))),
    g('head', 'Listening workout', 'With a hands-free option', start('Listening workout', (q) => q.workout(10))),
    g('heart', 'Mistake rescue', miss ? `${miss} waiting` : 'Nothing to rescue', start('Mistake rescue', (q) => q.rescue()), miss ? 'wide' : 'wide quiet')));
}

export function flight() {
  let min = 30; const e = essentialProgress(data, S.items), rd = readiness(), out = h('div', { class: 'fl-plan' }), custom = h('input', { type: 'range', min: 5, max: 240, step: 5, value: 30, 'aria-label': 'Custom duration in minutes', oninput: (ev) => { min = +ev.target.value; draw(); } });
  const opts = [[5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '1 hour'], [120, '2 hours']], bs = opts.map(([m, l]) => h('button', { type: 'button', class: 'chip big', onclick: () => { min = m; custom.value = m; draw(); } }, l));
  const draw = () => {
    bs.forEach((b, i) => { const on = opts[i][0] === min; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
    const bl = queue().flightBlocks(min), n = (k) => bl.filter((x) => x === k).length, left = data.packs.filter((p) => !S.packs[p.id]), nw = left.slice(0, n('mission')), words = nw.flatMap((p) => p.words), ess = words.filter((w) => data.essential.includes(w) && !S.items[w]).length;
    const li = (x, t) => x > 0 && h('li', null, h('b', null, x), t);
    out.replaceChildren(h('p', { class: 'fl-min' }, min < 60 ? `${min} minutes` : `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ''}`), h('ul', null, li(words.length, ' new words'), li(n('dialogue'), n('dialogue') > 1 ? ' conversations' : ' conversation'), li(n('scene'), n('scene') > 1 ? ' dinner scenes' : ' dinner scene'), li(n('workout') + n('review') + n('rescue'), ' reviews and workouts'), li(n('break'), n('break') > 1 ? ' optional breaks' : ' optional break')),
      h('p', { class: 'note' }, `You have met ${e.met} of the 100 essential words. This could take you to about ${Math.min(100, e.met + ess)}.`));
  };
  draw();
  return h('div', { class: 'page flight' }, h('header', { class: 'top' }, h('h1', null, 'Flight mode'), h('a', { href: '#/offline', class: `pill ${rd.ready ? 'ok' : 'todo'}` }, icon(rd.ready ? 'check' : 'down', 18), rd.ready ? 'Offline ready' : 'Get offline')),
    !rd.ready && h('p', { class: 'warn' }, 'Download everything before you board. Without it, sounds will not play in the air.'),
    session?.kind === 'flight' && btn(`Resume, ${sessionLabel(session)}`, () => { location.hash = '#/session'; }, 'soft wide', 'play'),
    h('p', { class: 'q small' }, 'How long do you want to study?'), h('div', { class: 'chips' }, bs), h('label', { class: 'range' }, h('span', null, 'Or choose'), custom), out, btn('Take off', resumeOr(() => startFlight(min)), 'primary wide', 'plane'), h('p', { class: 'note center' }, 'Stop whenever you want. Your place is saved.'));
}
