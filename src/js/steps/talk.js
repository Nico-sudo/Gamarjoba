// Exercises built on conversation: dialogue (Conversation Detective), scene (Family Dinner), workout, break.
import * as audio from '../audio.js';
import { data } from '../data.js';
import * as fx from '../fx.js';
import { georgian, miniPlay, say, wordAudio } from '../parts.js';
import { shuffle } from '../srs.js';
import { S, addXp, meet, save } from '../store.js';
import { btn, fill, h, icon, toast } from '../ui.js';

const gap = (ms) => new Promise((r) => setTimeout(r, ms));
/** Plays lines one after another. Returns false if anything else took over the audio. */
async function sequence(lines, { slow, on, alive }) {
  for (let i = 0; i < lines.length; i++) { if (!alive()) return false; on?.(i); const ok = await say(lines[i].audio, { slow }); if (!ok || !alive()) { on?.(-1); return false; } await gap(320); }
  on?.(-1); return true;
}

export function dialogue(step, ctx) {
  const d = data.dialogues.find((x) => x.id === step.d); let run = 0, good = 0; audio.preload(d.lines.map((l) => l.audio));
  const faces = ['f', 'm'].map((who, i) => h('div', { class: `face ${who}` }, h('span', null, i + 1), h('small', null, `Speaker ${i + 1}`)));
  const root = h('div', { class: 'card-step' });
  const playAll = async (slow) => { const me = ++run; return sequence(d.lines, { slow, alive: () => me === run && root.isConnected, on: (i) => { faces.forEach((f, k) => f.classList.toggle('on', i >= 0 && d.lines[i].who === (k ? 'm' : 'f'))); root.querySelectorAll('.bubble').forEach((b, k) => b.classList.toggle('on', k === i)); } }); };
  const controls = () => h('div', { class: 'row center' }, btn('Slow', () => playAll(true), 'soft', 'slow'), btn('Play conversation', () => playAll(false), 'primary', 'play'));
  const stage = () => h('div', { class: 'faces' }, faces);
  const listen = () => { root.replaceChildren(h('p', { class: 'kicker' }, `Conversation · level ${d.level}`), h('h2', null, d.title), h('p', { class: 'note' }, 'Two people talk. Catch what you can. Missing words is normal.'), stage(), controls()); ctx.next("I've listened", () => ask('What are they talking about?', d.topic, words)); };
  const ask = (q, options, then) => {
    const right = options[0]; let over = false; const after = h('div', { class: 'after' });
    const bs = shuffle(options).map((o) => { const b = h('button', { type: 'button', class: 'opt', onclick: () => { if (over) return; over = true; const ok = o === right; good += ok; ok ? (fx.right(), addXp(6), ctx.gain(6)) : fx.wrong(); bs.forEach((x) => { x.disabled = true; if (x.textContent === right) x.classList.add('right'); }); if (!ok) b.classList.add('wrong'); ctx.verdict(ok); ctx.next('Next', then); } }, o); return b; });
    ctx.next(null); root.replaceChildren(h('p', { class: 'q' }, q), stage(), controls(), h('div', { class: 'opts' }, bs), after);
  };
  const words = () => {
    const all = shuffle([...d.heard, ...d.decoys]).map((id) => data.byId[id]), sel = new Set();
    const bs = all.map((w) => { const b = h('button', { type: 'button', class: 'chip big', 'aria-pressed': 'false', onclick: () => { const on = !sel.has(w.id); on ? sel.add(w.id) : sel.delete(w.id); b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); fx.tap(); } }, h('span', { class: 'tr' }, w.tr), h('small', null, w.en)); b.w = w; return b; });
    root.replaceChildren(h('p', { class: 'q' }, 'Which words did you catch?'), stage(), controls(), h('div', { class: 'chips' }, bs));
    ctx.next('Check', () => { let ok = 0; bs.forEach((b) => { const was = d.heard.includes(b.w.id), said = sel.has(b.w.id); b.disabled = true; b.classList.add(was ? 'right' : said ? 'wrong' : 'dim'); if (was) { meet(b.w.id); ctx.result(b.w.id, 'listen', said, { kind: 'dialogue', quiet: true, soft: !said }); ok += said; } }); ok === d.heard.length ? fx.right() : fx.tap(); ctx.verdict(ok >= d.heard.length / 2, `You caught ${ok} of ${d.heard.length}`); ctx.next('Next', () => ask('What happened in the end?', d.meaning, transcript)); });
  };
  const transcript = () => {
    S.dialogues[d.id] = Date.now(); save();
    root.replaceChildren(h('p', { class: 'kicker' }, good === 2 ? 'Case closed' : 'Here is what they said'), h('h2', null, d.title), controls(), h('div', { class: 'talk' }, d.lines.map((l) => bubble(l, l.who === 'm', `Speaker ${l.who === 'm' ? 2 : 1}`)))); ctx.next('Done', () => ctx.done());
  };
  listen(); if (S.settings.autoplay) setTimeout(() => root.isConnected && playAll(false), 350);
  ctx.cleanup(() => { run++; });
  return root;
}
const bubble = (l, right, name, showEn = true) => h('div', { class: `bubble ${right ? 'r' : ''}` }, h('div', { class: 'b-head' }, h('small', null, name), h('span', { class: 'b-act' }, miniPlay(l.audio, 'Play line'), h('button', { type: 'button', class: 'ibtn mini', 'aria-label': 'Play line slowly', onclick: () => say(l.audio, { slow: true }) }, icon('slow', 20)))), georgian(l), showEn ? h('span', { class: 'en' }, l.en) : h('button', { type: 'button', class: 'link small', onclick: (e) => e.currentTarget.replaceWith(h('span', { class: 'en' }, l.en)) }, 'Show meaning'));

export function scene(step, ctx) {
  const s = data.scenes.find((x) => x.id === step.s), log = h('div', { class: 'talk' }), foot = h('div', { class: 'replies' }), root = h('div', { class: 'card-step scene' });
  const st = ctx.state.scene?.s === s.id ? ctx.state.scene : { s: s.id, node: s.start, log: [], pts: 0, max: 0 }; let run = 0;
  const cast = (id) => data.cast[id], keep = () => ctx.keep({ scene: st });
  const add = (l, live) => { const b = bubble(l, l.who === 'you', cast(l.who).name, !live); b.classList.add(`c-${cast(l.who).color}`); log.append(b); b.scrollIntoView({ block: 'nearest', behavior: S.settings.motion ? 'smooth' : 'auto' }); return b; };
  const enter = async (key, fresh) => {
    const me = ++run, n = s.nodes[key]; st.node = key; foot.replaceChildren(); ctx.next(null); audio.preload([...n.lines, ...n.say].map((x) => x.audio));
    if (fresh) for (const l of n.lines) { if (me !== run) return; const b = add(l, true); st.log.push({ k: key, i: n.lines.indexOf(l) }); b.classList.add('on'); if (!(await say(l.audio)) && !root.isConnected) return; b.classList.remove('on'); await gap(200); }
    keep(); if (me !== run || !root.isConnected) return;
    if (n.say.length) return replies(n);
    if (n.next) return ctx.next('Continue', () => enter(n.next, true));
    S.scenes[s.id] = Date.now(); const xp = Math.round((st.pts / Math.max(1, st.max)) * 30); addXp(xp); ctx.gain(xp); fx.right(); ctx.keep({ scene: null }); foot.replaceChildren(h('p', { class: 'note center' }, `Scene finished. ${st.pts === st.max ? 'Every reply was spot on.' : 'Scroll up to replay any line.'}`)); ctx.next('Done', () => ctx.done());
  };
  const replies = (n) => {
    let hint = false;
    const draw = () => fill(foot, h('div', { class: 'row between' }, h('p', { class: 'q small' }, 'What do you say?'), !hint && h('button', { type: 'button', class: 'link small', onclick: () => { hint = true; draw(); } }, icon('hint', 20), 'Hint')),
      hint && h('p', { class: 'note' }, n.hint), order.map((r) => h('div', { class: 'reply' }, miniPlay(r.audio, 'Listen first'), h('button', { type: 'button', class: 'opt', onclick: () => choose(r, hint) }, georgian(r), hint && h('span', { class: 'en' }, r.en)))));
    const order = shuffle(n.say); draw(); foot.scrollIntoView({ block: 'end', behavior: S.settings.motion ? 'smooth' : 'auto' });
  };
  const choose = async (r, hinted) => {
    const me = ++run; foot.replaceChildren(); const l = { who: 'you', ...r }; add(l); st.log.push({ r: r.ka, k: st.node }); st.pts += hinted && r.score === 2 ? 1.5 : r.score; st.max += 2; keep();
    r.score === 2 ? fx.right() : fx.tap(); ctx.verdict(r.score > 0, r.tip, r.score === 1 ? 'mid' : null);
    ctx.next('Continue', () => { audio.stop(); ctx.verdict(null); enter(r.next, true); }); if (me === run) say(r.audio);
  };
  root.append(h('p', { class: 'kicker' }, 'Family dinner'), h('h2', null, s.title), h('p', { class: 'note' }, s.setup), log, foot);
  for (const e of st.log) { const n = s.nodes[e.k]; add(e.r ? { who: 'you', ...n.say.find((x) => x.ka === e.r) } : n.lines[e.i]); }
  ctx.cleanup(() => { run++; });
  if (st.log.length) { const last = st.log.at(-1); last.r ? ctx.next('Continue', () => enter(s.nodes[last.k].say.find((x) => x.ka === last.r).next, true)) : setTimeout(() => enter(st.node, false)); }
  else if (S.settings.autoplay) setTimeout(() => root.isConnected && enter(s.start, true), 500); else ctx.next('Ring the bell', () => enter(s.start, true));
  return root;
}

export function workout(step, ctx) {
  const ws = step.ws.map((id) => data.byId[id]), root = h('div', { class: 'card-step' });
  ws.forEach((w) => audio.preload([wordAudio(w)]));
  const start = () => { root.replaceChildren(h('p', { class: 'kicker' }, 'Listening workout'), h('h2', null, `${ws.length} phrases`), h('p', { class: 'note' }, 'Hear it, say the meaning to yourself, then check.'),
    h('div', { class: 'stack' }, btn('Start', () => manual(0), 'primary', 'play'), btn('Hands-free: just listen', hands, 'soft', 'head'))); ctx.next(null); };
  const manual = (i) => {
    if (i >= ws.length) return ctx.done(); const w = ws[i], a = wordAudio(w, i); meet(w.id);
    const ans = h('div', { class: 'after' }); root.replaceChildren(h('p', { class: 'kicker' }, `${i + 1} of ${ws.length}`), h('button', { type: 'button', class: 'pulse', 'aria-label': 'Play again', onclick: () => say(a) }, icon('sound', 56)), h('p', { class: 'q' }, 'What does it mean?'), ans);
    say(a);
    const rate = (ok) => { ctx.result(w.id, 'listen', ok, { kind: 'workout', self: true, quiet: true }); ok ? fx.right() : fx.tap(); manual(i + 1); };
    ctx.next('Reveal', () => { ans.append(georgian(w, { size: 'l' }), h('p', { class: 'meaning' }, w.en)); say(a); ctx.foot(h('div', { class: 'rate' }, btn('Missed it', () => rate(false), 'soft'), btn('Got it', () => rate(true), 'primary'))); });
  };
  // Hands-free joins the recordings and pauses into one track, so it does not depend on timers while the phone is locked.
  const hands = async () => {
    ctx.next(null); root.replaceChildren(h('p', { class: 'note center' }, 'Preparing the track...'));
    try {
      const pause = await (await fetch('pause.mp3')).arrayBuffer(), BPS = 6000, parts = [], marks = []; let at = 0;
      const put = (b) => { parts.push(b); at += b.byteLength / BPS; };
      for (const [i, w] of ws.entries()) {
        const ka = await (await audio.blobFor(wordAudio(w, i))).arrayBuffer(), m = { start: at }; meet(w.id);
        put(ka); put(pause); put(pause); put(pause); m.reveal = at; if (S.settings.readAnswers) { put(await (await audio.blobFor(w.enAudio)).arrayBuffer()); put(pause); } put(ka); put(pause); put(pause); m.end = at; marks.push(m);
      }
      const url = URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' })); ctx.cleanup(() => URL.revokeObjectURL(url));
      const big = h('div', { class: 'hands', 'aria-live': 'off' }), kick = h('p', { class: 'kicker' }); let cur = -1, shown = false, slow = false, ended = false;
      const show = (t) => { const i = Math.max(0, marks.findIndex((m) => t < m.end)), r = t >= marks[i].reveal; if (i === cur && r === shown) return; cur = i; shown = r; kick.textContent = `${i + 1} of ${ws.length}`; big.replaceChildren(icon('sound', 48), ...(r ? [georgian(ws[i], { size: 'l' }), h('p', { class: 'meaning' }, ws[i].en)] : [h('p', { class: 'q' }, 'What does it mean?')])); };
      const toggle = btn('Pause', () => { if (ended) return go(); audio.isPaused() ? audio.resume() : audio.pause(); setTimeout(label, 60); }, 'primary'), label = () => { toggle.lastChild.textContent = ended ? 'Play again' : audio.isPaused() ? 'Play' : 'Pause'; };
      const go = () => { ended = false; audio.playUrl(url, { id: 'workout', onTime: show }).then((done) => { ended = done; if (done) { addXp(10); ctx.gain(10); } label(); }).catch((e) => toast(e.message)); if (slow) audio.setRate(audio.RATE_SLOW); setTimeout(label, 100); };
      root.replaceChildren(kick, big, h('div', { class: 'row center' }, h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Previous phrase', onclick: () => audio.seek(marks[Math.max(0, cur - 1)].start) }, icon('back')), toggle, h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Next phrase', onclick: () => audio.seek(marks[Math.min(ws.length - 1, cur + 1)].start) }, icon('next'))),
        h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: (e) => { slow = !slow; audio.setRate(slow ? audio.RATE_SLOW : 1); e.currentTarget.classList.toggle('sel', slow); e.currentTarget.setAttribute('aria-pressed', slow); } }, 'Slow'));
      if ('mediaSession' in navigator && self.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Listening workout', artist: 'Gamarjoba' });
      show(0); go(); ctx.next('Finish', () => ctx.done());
    } catch (e) { toast(e.message); start(); }
  };
  start(); return root;
}

export function rest(step, ctx) {
  ctx.next('Keep going', () => ctx.done());
  return h('div', { class: 'card-step center' }, h('p', { class: 'kicker' }, 'Optional break'), h('h2', null, 'Look out of the window'), h('p', { class: 'note' }, 'Stretch, drink some water, rest your ears. Your place is saved, so you can also close the app here.'));
}
