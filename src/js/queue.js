// Turns the learner's current state into study steps. Pure: takes state, data, time and randomness as arguments.
import { LEVELS, level, pickReviews, recognises, shuffle } from './srs.js';

/** Rough seconds per step, used only for estimates shown before a session. */
export const COST = { intro: 18, choice: 11, match: 35, build: 28, flash: 10, dialogue: 100, scene: 200, workout: 110, break: 0 };
export const estimate = (steps) => steps.reduce((n, s) => n + (COST[s.t] ?? 10), 0);

const segs = (en) => en.toLowerCase().replace(/\([^)]*\)/g, '').replace(/yeah/g, 'yes').split(/[,;/]/).map((x) => x.replace(/[^a-z' ]/g, '').trim()).filter(Boolean);
/** True when two meanings are too close to be fair as rival options ("now" and "now (everyday form)"). */
export function clash(a, b) {
  if (a.ka === b.ka) return true;
  const x = segs(a.en), y = segs(b.en);
  return x.some((p) => y.some((q) => p === q || (p.length > 3 && q.startsWith(p)) || (q.length > 3 && p.startsWith(q))));
}
/** Wrong options get closer in meaning as a word gets stronger. */
export function distractors(w, words, n, lvl, rng) {
  const ok = words.filter((x) => x.id !== w.id && !clash(w, x)), near = shuffle(ok.filter((x) => x.cat === w.cat), rng), far = shuffle(ok.filter((x) => x.cat !== w.cat), rng);
  const pool = lvl >= 3 ? [...near, ...far] : lvl >= 1 ? [...near.slice(0, 1), ...far, ...near.slice(1)] : [...far, ...near], out = [];
  for (const x of pool) { if (out.length === n) break; if (!out.some((y) => clash(x, y))) out.push(x); }
  return out;
}

export function makeQueue({ data, items, packsDone, scenesDone, dialoguesDone, now, rng = Math.random }) {
  const W = data.byId, lv = (id) => LEVELS.indexOf(level(items[id]));
  const known = data.words.filter((w) => items[w.id]).map((w) => w.id);
  const tokens = (w) => (w.ex?.ka ?? w.ka).split(/\s+/).length;
  const buildable = (id) => tokens(W[id]) >= 3 && tokens(W[id]) <= 6;
  const choice = (id, mode = 'listen') => ({ t: 'choice', w: id, mode });
  const nextPack = () => data.packs.find((p) => !packsDone[p.id]);

  const listenOrRead = (id, i) => choice(id, lv(id) >= 2 && i % 3 === 2 ? 'read' : lv(id) >= 2 && i % 4 === 1 && W[id].ex ? 'context' : 'listen');
  const mixed = (ids) => ids.map((id, i) => (i % 5 === 4 && buildable(id) ? { t: 'build', w: id } : i % 5 === 2 ? { t: 'flash', w: id, mode: lv(id) >= 3 ? 'produce' : 'listen' } : listenOrRead(id, i)));

  const api = {
    nextPack,
    review: (n) => mixed(pickReviews(items, known, n, now, rng)),
    rescue: (n = 12) => { const ids = known.filter((id) => items[id].miss > 0).sort((a, b) => items[b].miss - items[a].miss).slice(0, n); return ids.flatMap((id, i) => [choice(id, i % 2 ? 'read' : 'listen'), ...(i % 4 === 3 ? [{ t: 'match', ws: ids.slice(i - 3, i + 1) }] : [])]); },
    /** One learning cycle: warm up, meet half the words, hear them, meet the rest, mix, use in context. */
    mission(pack, size = 'normal') {
      const fresh = pack.words, mid = Math.ceil(fresh.length / 2), a = fresh.slice(0, mid), b = fresh.slice(mid), steps = [];
      const warm = pickReviews(items, known.filter((id) => !fresh.includes(id)), size === 'short' ? 2 : 3, now, rng);
      steps.push(...warm.map((id, i) => listenOrRead(id, i)));
      steps.push(...a.map((w) => ({ t: 'intro', w })), ...shuffle(a, rng).map((w) => choice(w)));
      steps.push(...b.map((w) => ({ t: 'intro', w })), { t: 'match', ws: shuffle(fresh, rng).slice(0, 5) });
      steps.push(...shuffle(b, rng).map((w) => choice(w)));
      const ctx = shuffle(fresh.filter((w) => W[w].ex), rng);
      steps.push(...ctx.slice(0, size === 'short' ? 1 : 2).map((w) => choice(w, 'context')));
      const bd = shuffle(fresh.filter(buildable), rng)[0]; if (bd) steps.push({ t: 'build', w: bd });
      if (size !== 'short') steps.push(...shuffle(fresh, rng).slice(0, 2).map((w) => choice(w, 'read')));
      if (size === 'long') steps.push(...shuffle(fresh, rng).slice(0, 3).map((w) => ({ t: 'flash', w, mode: 'produce' })), ...api.review(5));
      const d = size === 'short' ? null : api.dialogueReady(); if (d && data.packs.indexOf(pack) % 2 === 1) steps.push({ t: 'dialogue', d: d.id });
      return steps;
    },
    /** Next unheard dialogue whose words are mostly known, else the least recently played. */
    dialogueReady() {
      const share = (d) => d.heard.filter((w) => items[w]).length / d.heard.length;
      const open = data.dialogues.filter((d) => share(d) >= 0.6);
      return open.find((d) => !dialoguesDone[d.id]) ?? [...open].sort((x, y) => (dialoguesDone[x.id] ?? 0) - (dialoguesDone[y.id] ?? 0))[0];
    },
    nextScene: () => data.scenes.find((s) => !scenesDone[s.id]) ?? data.scenes[0],
    workout: (n = 8) => { let ids = pickReviews(items, known, n, now, rng); if (ids.length < 4) ids = data.words.slice(0, n).map((w) => w.id); return [{ t: 'workout', ws: ids }]; },
    sound: (n = 12) => pool(n).map((id) => choice(id)),
    sprint: (n = 20) => { const ids = pool(n), modes = ['listen', 'read', 'listen', 'reverse']; return ids.map((id, i) => ({ ...choice(id, modes[i % 4]), fast: true })); },
    match: (rounds = 4) => { const ids = pool(rounds * 5); return Array.from({ length: rounds }, (_, i) => ({ t: 'match', ws: ids.slice(i * 5, i * 5 + 5) })).filter((s) => s.ws.length >= 4); },
    build: (n = 8) => { const c = data.words.filter((w) => buildable(w.id)), mine = c.filter((w) => items[w.id]); return shuffle(mine.length >= 4 ? mine : c.slice(0, 14), rng).slice(0, n).map((w) => ({ t: 'build', w: w.id })); },
    flash: (mode, n = 12) => pool(n).map((id) => ({ t: 'flash', w: id, mode })),
    /** Blocks for a timed flight session. Each block becomes steps only when reached, so it adapts to mistakes. */
    flightBlocks(minutes) {
      if (minutes <= 7) return ['mission'];
      const cycle = ['mission', 'workout', 'mission', 'dialogue', 'rescue', 'mission', 'review', 'scene'], out = []; let t = 0, sinceBreak = 0;
      const mins = { mission: 5, workout: 2, dialogue: 2, rescue: 1.5, review: 2, scene: 4 };
      for (let i = 0; t < minutes; i++) { const k = cycle[i % cycle.length]; out.push(k); t += mins[k]; sinceBreak += mins[k]; if (sinceBreak >= 22 && minutes - t > 8) { out.push('break'); sinceBreak = 0; } }
      return out;
    },
    expand(block, size) {
      const p = nextPack(), d = api.dialogueReady();
      switch (block) {
        case 'mission': return p ? { steps: api.mission(p, size), pack: p.id } : { steps: api.review(14) };
        case 'workout': return { steps: api.workout(8) };
        case 'dialogue': return { steps: d ? [{ t: 'dialogue', d: d.id }] : api.review(6) };
        case 'rescue': return { steps: api.rescue(8) };
        case 'review': return { steps: api.review(10) };
        case 'scene': return { steps: [{ t: 'scene', s: api.nextScene().id }] };
        case 'break': return { steps: [{ t: 'break' }] };
      }
    },
  };
  /** Words for games: what you have met, topped up with the first essential words if you are just starting. */
  function pool(n) { const r = pickReviews(items, known, n, now, rng); if (r.length < Math.min(n, 10)) for (const w of data.words) { if (r.length >= Math.max(10, Math.min(n, 14))) break; if (!r.includes(w.id)) r.push(w.id); } return shuffle(r, rng).slice(0, n); }
  return api;
}
export const essentialProgress = (data, items) => { const e = data.essential, n = e.filter((id) => recognises(items[id])).length; return { known: n, met: e.filter((id) => items[id]).length, total: e.length }; };
