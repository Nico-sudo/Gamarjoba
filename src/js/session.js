// Runs any list of steps: draws them, saves the position after each one, and brings mistakes back later.
import * as audio from './audio.js';
import { data } from './data.js';
import * as fx from './fx.js';
import { essentialProgress, estimate, makeQueue } from './queue.js';
import { rank } from './srs.js';
import { S, addXp, flush, record, save, session, setSession } from './store.js';
import * as talk from './steps/talk.js';
import * as word from './steps/word.js';
import { bar, btn, h, iconBtn } from './ui.js';

const RENDER = { intro: word.intro, choice: word.choice, match: word.match, build: word.build, flash: word.flash, dialogue: talk.dialogue, scene: talk.scene, workout: talk.workout, break: talk.rest };
export const queue = () => makeQueue({ data, items: S.items, packsDone: S.packs, scenesDone: S.scenes, dialoguesDone: S.dialogues, now: Date.now() });
const fresh = (o) => ({ id: Date.now(), i: 0, steps: [], blocks: [], sec: 0, xp: 0, ok: 0, bad: 0, state: {}, met: Object.keys(S.items).length, essential: essentialProgress(data, S.items).known, rank: rank(S.xp).i, ...o });

export function startMission(pack = queue().nextPack()) { if (!pack) return startSteps('Review', queue().review(16)); setSession(fresh({ kind: 'mission', title: pack.title, pack: pack.id, steps: queue().mission(pack, S.settings.size) })); go(); }
export function startSteps(title, steps, extra = {}) { if (!steps.length) return false; setSession(fresh({ kind: 'game', title, steps, ...extra })); go(); return true; }
export function startFlight(minutes) { const s = fresh({ kind: 'flight', title: 'Flight mode', budget: minutes * 60, blocks: queue().flightBlocks(minutes) }); setSession(s); expand(s); go(); }
const go = () => { location.hash = '#/session'; };
function expand(s) { while (s.i >= s.steps.length && s.blocks.length) { const x = queue().expand(s.blocks.shift(), S.settings.size); s.steps = x.steps.map((y, i) => (i === x.steps.length - 1 && x.pack ? { ...y, donePack: x.pack } : y)); s.i = 0; s.state = {}; } }
const over = (s) => s.timer && s.sec >= s.timer;

export function screen() {
  const s = session; if (!s) { location.hash = '#/home'; return h('div'); }
  let last = Date.now(), clean = [], ended = false;
  const prog = h('div', { class: 's-prog' }), stage = h('main', { class: 's-stage' }), foot = h('footer', { class: 's-foot' }), xp = h('b', { class: 's-xp' }), say = h('p', { class: 'verdict', role: 'status' });
  const tick = () => { const now = Date.now(); if (!document.hidden) s.sec += Math.min(5, (now - last) / 1000); last = now; if (s.kind === 'flight') draw(); if (s.timer) { draw(); if (over(s) && !ended) finish(); } };
  const iv = setInterval(tick, 1000);
  const draw = () => { const f = s.budget ? s.sec / s.budget : s.timer ? 1 - s.sec / s.timer : s.i / Math.max(1, s.steps.length); prog.replaceChildren(bar(f, 'Session progress'), h('small', null, s.budget ? `${Math.max(0, Math.ceil((s.budget - s.sec) / 60))} min left` : s.timer ? `${Math.max(0, Math.ceil(s.timer - s.sec))} s` : `${Math.min(s.i + 1, s.steps.length)}/${s.steps.length}`)); xp.textContent = `+${s.xp}`; };
  const wipe = () => { clean.forEach((f) => f()); clean = []; audio.stop(); };
  const show = () => {
    wipe(); say.replaceChildren(); say.className = 'verdict'; foot.replaceChildren(); draw();
    const step = s.steps[s.i], at = s.i; let left = false;
    const ctx = {
      i: s.i, state: s.state, keep: (o) => { Object.assign(s.state, o); save(); }, cleanup: (f) => clean.push(f),
      gain: (n) => { if (n) { s.xp += n; draw(); } }, say: (t) => { say.className = 'verdict'; say.textContent = t; },
      verdict: (ok, text, tone) => { say.className = `verdict ${ok == null ? '' : tone ?? (ok ? 'ok' : 'no')}`; say.textContent = ok == null ? '' : text ?? (ok ? 'Right' : 'Not quite. It will come back soon.'); },
      foot: (el) => foot.replaceChildren(el), next: (label, fn) => { foot.replaceChildren(...(label ? [btn(label, fn, 'primary wide')] : [])); },
      result: (id, skill, ok, { quiet, soft, ...o } = {}) => {
        if (soft) return; // A word not noticed in a conversation is not counted as a mistake.
        const r = record(id, skill, ok, o); s.xp += r.xp; ok ? s.ok++ : s.bad++;
        // Bring a miss back a few steps later, as an easier listening question, at most twice.
        if (!ok) { const n = (step.retry ?? 0) + 1; if (n <= 2 && !step.fast) s.steps.splice(Math.min(s.i + 4, s.steps.length), 0, { t: 'choice', w: id, mode: skill === 'read' ? 'read' : 'listen', retry: n }); }
        draw(); save();
      },
      done: () => { if (left || at !== s.i) return; left = true; if (step.donePack) markPack(step.donePack); s.i++; s.state = {}; const timeUp = s.budget && s.sec >= s.budget; if (!timeUp) expand(s); save(); if (timeUp || s.i >= s.steps.length) finish(); else show(); },
    };
    stage.replaceChildren((RENDER[step.t] ?? word.choice)(step, ctx)); stage.scrollTop = 0;
  };
  const markPack = (id) => { S.packs[id] ??= Date.now(); };
  const finish = () => {
    if (ended) return; ended = true; clearInterval(iv); wipe(); if (s.pack) markPack(s.pack); S.minutes += s.sec / 60;
    const e = essentialProgress(data, S.items), met = Object.keys(S.items).length - s.met, r = rank(S.xp), tot = s.ok + s.bad, notes = [];
    if (r.i > s.rank) notes.push(`New rank: ${r.name}`);
    for (const n of [10, 25, 50, 75, 100]) if (e.known >= n && !S.milestones[n]) { S.milestones[n] = Date.now(); notes.push(n === 100 ? 'All 100 essential words known' : `${n} essential words known`); }
    const good = tot >= 5 && s.ok / tot >= 0.9; if (good && !notes.length) notes.push('Almost everything right');
    if (notes.length || s.kind === 'mission') fx.celebrate();
    setSession(null); flush(); say.textContent = '';
    const row = (a, b) => h('div', { class: 'stat' }, h('b', null, a), h('small', null, b)), miss = Object.values(S.items).filter((x) => x.miss > 0).length;
    prog.replaceChildren(bar(1, 'Session progress'));
    stage.replaceChildren(h('div', { class: 'card-step center end' }, h('p', { class: 'kicker' }, s.title), h('h2', null, tot ? (s.ok / tot >= 0.8 ? 'That went well' : s.ok / tot >= 0.5 ? 'Good work' : 'A tough one, and it counts') : 'Done'), notes.map((n) => h('p', { class: 'mile' }, n)),
      h('div', { class: 'stats' }, row(`+${s.xp}`, 'XP'), tot > 0 && row(`${s.ok}/${tot}`, 'right'), met > 0 && row(met, 'new words'), row(`${e.known}/100`, 'essentials known')),
      h('p', { class: 'note' }, 'A word counts as known after you recognise it at two separate moments.')));
    foot.replaceChildren(h('div', { class: 'stack' }, btn('Keep going', () => { location.hash = '#/home'; setTimeout(startMission, 0); }, 'primary wide'), h('div', { class: 'row' }, miss > 0 && btn(`Fix ${miss} mistake${miss > 1 ? 's' : ''}`, () => { location.hash = '#/home'; setTimeout(() => startSteps('Mistake rescue', queue().rescue()), 0); }, 'soft'), btn('Home', () => { location.hash = '#/home'; }, 'ghost'))));
  };
  const root = h('div', { class: 'session' }, h('header', { class: 's-top' }, iconBtn('x', 'Save and leave', () => { location.hash = '#/home'; }), prog, xp), stage, say, foot);
  root.leave = () => { clearInterval(iv); wipe(); if (!ended) flush(); };
  if (s.i >= s.steps.length) expand(s); if (s.i >= s.steps.length) finish(); else queueMicrotask(show);
  return root;
}
export const sessionLabel = (s) => (s.kind === 'flight' ? `${Math.max(1, Math.ceil((s.budget - s.sec) / 60))} min left` : `${Math.max(1, Math.round(estimate(s.steps.slice(s.i)) / 60))} min left`);
