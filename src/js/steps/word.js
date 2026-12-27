// Exercises about words: intro, choice, match, build, flash.
import * as audio from '../audio.js';
import { data } from '../data.js';
import * as fx from '../fx.js';
import { exampleRow, georgian, miniPlay, player, say, tag, wordAudio } from '../parts.js';
import { distractors } from '../queue.js';
import { LEVELS, level, shuffle } from '../srs.js';
import { S, meet } from '../store.js';
import { btn, h, icon, put } from '../ui.js';

const W = (id) => data.byId[id], lv = (id) => LEVELS.indexOf(level(S.items[id]));
const auto = (id, o) => { if (S.settings.autoplay) say(id, o); };

export function intro(step, ctx) {
  const w = W(step.w), a = wordAudio(w, ctx.i);
  auto(a, { slow: S.settings.slowFirst }); ctx.gain(meet(w.id));
  ctx.next('Got it', () => ctx.done());
  return h('div', { class: 'card-step intro' }, h('p', { class: 'kicker' }, 'New word'), player(a, { big: true }), georgian(w, { size: 'xl' }), h('p', { class: 'meaning' }, w.en), tag(w),
    (w.ctx || w.note) && h('p', { class: 'note' }, [w.ctx, w.note].filter(Boolean).join(' ')), w.ex && exampleRow(w.ex));
}

const reveal = (w, a) => h('div', { class: 'reveal' }, miniPlay(a), h('div', null, georgian(w), h('span', { class: 'en' }, w.en)));

export function choice(step, ctx) {
  const w = W(step.w), l = lv(w.id), mode = step.mode === 'context' && !w.ex ? 'listen' : step.mode, ctxMode = mode === 'context';
  const n = l === 0 || l === 1 ? 2 : 3, others = distractors(w, ctxMode ? data.words.filter((x) => x.ex && x.ex.en !== w.ex.en) : data.words, n, l, Math.random);
  const a = ctxMode ? w.ex.audio : wordAudio(w, ctx.i), skill = mode === 'read' ? 'read' : 'listen';
  let replays = -1, hinted = false, over = false; audio.preload([a]);
  const label = (x) => (ctxMode ? x.ex.en : x.en);
  const optAudio = (x) => wordAudio(x, 0);
  const answer = (x, b) => {
    if (over) return; over = true; const ok = x.id === w.id;
    box.querySelectorAll('.opt').forEach((o) => { o.disabled = mode !== 'reverse'; if (o.dataset.id === w.id) o.classList.add('right'); });
    b.classList.add(ok ? 'right' : 'wrong'); audio.stop(); ok ? fx.right() : fx.wrong(); if (hintB) hintB.remove();
    ctx.result(w.id, skill, ok, { hinted, replays: Math.max(0, replays), kind: mode });
    after.append(ctxMode ? h('div', { class: 'reveal' }, miniPlay(a), h('div', null, georgian(w.ex), h('span', { class: 'en' }, w.ex.en))) : reveal(w, wordAudio(w)));
    if (!ok && !ctxMode && mode !== 'reverse') after.append(h('div', { class: 'reveal other' }, miniPlay(optAudio(x)), h('div', null, h('small', null, 'You chose'), georgian(x), h('span', { class: 'en' }, x.en))));
    ctx.verdict(ok);
    if (step.fast && ok) setTimeout(() => ctx.done(), 650); else ctx.next(ok ? 'Next' : 'OK, next', () => ctx.done());
  };
  const opts = shuffle([w, ...others]).map((x) => {
    if (mode !== 'reverse') { const b = h('button', { type: 'button', class: 'opt', 'data-id': x.id, onclick: () => answer(x, b) }, label(x)); return b; }
    const b = h('button', { type: 'button', class: 'opt voice', 'data-id': x.id, 'aria-label': `Option ${x === w ? '' : ''}`, onclick: () => { say(optAudio(x)); if (over) return; box.querySelectorAll('.opt').forEach((o) => o.classList.toggle('sel', o === b)); ctx.next('Choose this one', () => answer(x, b)); } }, icon('sound', 26));
    return b;
  });
  opts.forEach((b, i) => mode === 'reverse' && (b.setAttribute('aria-label', `Recording ${i + 1}`), b.append(String(i + 1))));
  // Hints fade: free for young words, gone once a word is known.
  const hintB = mode !== 'read' && mode !== 'reverse' && l < 3 && !step.fast && h('button', { type: 'button', class: 'link', onclick: () => { hinted = true; hintB.replaceWith(h('p', { class: 'tr hint' }, ctxMode ? w.ex.tr : w.tr)); } }, icon('hint', 20), 'Show how it is spelled');
  const Q = { listen: 'What did you hear?', read: 'What does this mean?', context: 'What does the whole sentence mean?', reverse: 'Which recording means this?' }[mode];
  const top = mode === 'read' ? georgian(w, { size: 'xl' }) : mode === 'reverse' ? h('p', { class: 'meaning big' }, w.en) : player(a, { big: true, onplay: () => replays++ });
  const box = h('div', { class: `opts ${mode === 'reverse' ? 'grid' : ''}` }, opts), after = h('div', { class: 'after', 'aria-live': 'polite' });
  if (mode === 'listen' || ctxMode) { replays = 0; auto(a); }
  return h('div', { class: 'card-step' }, h('p', { class: 'q' }, Q), top, hintB, box, after);
}

export function match(step, ctx) {
  const ws = step.ws.map(W).filter((w, i, all) => all.findIndex((x) => x.en === w.en || x.ka === w.ka) === i), L = shuffle(ws), Rr = shuffle(ws);
  let sel = null, left = ws.length; const missed = new Set();
  audio.preload(ws.map((w) => wordAudio(w)));
  const lb = L.map((w, i) => { const b = h('button', { type: 'button', class: 'opt voice', 'aria-label': `Recording ${i + 1}`, onclick: () => { say(wordAudio(w)); if (b.classList.contains('right')) return; sel = { w, b }; lb.forEach((x) => x.classList.toggle('sel', x === b)); } }, icon('sound', 24), String(i + 1)); return b; });
  const rb = Rr.map((w) => { const b = h('button', { type: 'button', class: 'opt', onclick: () => {
    if (!sel) return ctx.say('Tap a sound first');
    if (sel.w.id === w.id) {
      b.classList.add('right'); sel.b.classList.remove('sel'); sel.b.classList.add('right'); sel.b.replaceChildren(h('span', { class: 'tr' }, w.tr)); b.disabled = true; fx.tap();
      ctx.result(w.id, 'listen', !missed.has(w.id), { kind: 'match', quiet: true }); sel = null;
      if (!--left) { fx.right(); ctx.verdict(!missed.size, missed.size ? 'All matched' : 'All right first time'); ctx.next('Next', () => ctx.done()); }
    } else { missed.add(sel.w.id); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); fx.wrong(); }
  } }, w.en); return b; });
  return h('div', { class: 'card-step' }, h('p', { class: 'q' }, 'Match each sound to its meaning'), h('div', { class: 'match' }, h('div', null, lb), h('div', null, rb)));
}

export function build(step, ctx) {
  const w = W(step.w), src = w.ex ?? { ka: w.ka, tr: w.tr, en: w.en, audio: wordAudio(w) }, clean = (s) => s.replace(/[.,!?:]/g, '');
  const target = src.ka.split(/\s+/).map((k, i) => ({ ka: clean(k), tr: clean(src.tr.split(/\s+/)[i]) }));
  const extra = lv(w.id) >= 3 ? [shuffle(data.words.filter((x) => !x.ka.includes(' ') && !target.some((t) => t.ka === clean(x.ka))))[0]].map((x) => ({ ka: clean(x.ka), tr: clean(x.tr) })) : [];
  let picked = [], tries = 0; audio.preload([src.audio]);
  const tiles = shuffle([...target, ...extra]).map((t) => { const b = h('button', { type: 'button', class: 'tile', onclick: () => { fx.tap(); picked.push(b); b.hidden = true; draw(); } }, h('span', { class: 'tr' }, t.tr), S.settings.script !== 'off' && h('span', { class: 'ka', lang: 'ka' }, t.ka)); b.t = t; return b; });
  const line = h('div', { class: 'line', 'aria-label': 'Your sentence' }), bank = h('div', { class: 'bank' }, tiles);
  const draw = () => { line.replaceChildren(...picked.map((b) => h('button', { type: 'button', class: 'tile', 'aria-label': `Remove ${b.t.tr}`, onclick: () => { picked = picked.filter((x) => x !== b); b.hidden = false; draw(); } }, [...b.childNodes].map((n) => n.cloneNode(true))))); picked.length >= target.length ? ctx.next('Check', check) : ctx.next(null); };
  const check = () => {
    const ok = picked.length === target.length && picked.every((b, i) => b.t.ka === target[i].ka); tries++;
    if (ok || tries === 2) {
      ok ? fx.right() : fx.wrong(); ctx.result(w.id, 'read', ok, { hinted: tries > 1, kind: 'build' }); ctx.verdict(ok); bank.remove(); line.classList.add(ok ? 'right' : 'wrong'); line.querySelectorAll('button').forEach((b) => (b.disabled = true));
      after.append(h('div', { class: 'reveal' }, miniPlay(src.audio), h('div', null, georgian(src), h('span', { class: 'en' }, src.en)))); ctx.next('Next', () => ctx.done());
    } else { fx.wrong(); line.classList.remove('shake'); void line.offsetWidth; line.classList.add('shake'); ctx.say('Not that order yet. Listen again.'); say(src.audio, { slow: true }); }
  };
  const after = h('div', { class: 'after' }); auto(src.audio);
  return h('div', { class: 'card-step' }, h('p', { class: 'q' }, 'Rebuild the sentence you hear'), player(src.audio, {}), h('p', { class: 'meaning small' }, src.en), line, bank, after);
}

export function flash(step, ctx) {
  const w = W(step.w), a = wordAudio(w, ctx.i), m = step.mode; let hinted = false; audio.preload([a]);
  const skill = m === 'produce' ? 'produce' : m === 'read' ? 'read' : 'listen';
  const front = m === 'produce' ? h('p', { class: 'meaning big' }, w.en) : m === 'read' ? georgian(w, { size: 'xl' }) : player(a, { big: true });
  if (m === 'listen') auto(a);
  const rate = (ok, close) => { ok ? fx.right() : fx.tap(); ctx.result(w.id, skill, ok, { kind: `flash-${m}`, self: true, hinted: hinted || close }); ctx.done(); };
  const back = h('div', { class: 'after' }), root = h('div', { class: 'card-step' }, h('p', { class: 'q' }, m === 'produce' ? 'Say this in Georgian, out loud' : 'What does it mean?'), front, back);
  ctx.next('Show answer', () => {
    put(back, m === 'produce' ? h('div', { class: 'reveal' }, miniPlay(a), h('div', null, georgian(w))) : reveal(w, a), w.ex && exampleRow(w.ex)); if (m !== 'listen') say(a);
    ctx.foot(h('div', { class: 'rate' }, btn('Not yet', () => rate(false), 'soft'), btn('Almost', () => rate(true, true), 'soft'), btn('Knew it', () => rate(true), 'primary')));
  });
  return root;
}
