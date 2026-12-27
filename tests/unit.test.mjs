import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INTERVALS, answer, canSay, level, newItem, pickReviews } from '../src/js/srs.js';
import { clash, distractors, makeQueue } from '../src/js/queue.js';
import { translit } from '../scripts/lib/translit.mjs';
import { loadCurriculum } from '../scripts/lib/curriculum.mjs';
const c = loadCurriculum(), data = { ...c, byId: Object.fromEntries(c.words.map((w) => [w.id, w])), essential: c.packs.filter((p) => p.essential).flatMap((p) => p.words) };
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T0 = 1e12;

test('transliteration marks ejectives and keeps them apart from breathy sounds', () => {
  assert.equal(translit('წყალი'), "ts'q'ali"); assert.equal(translit('კი'), "k'i"); assert.equal(translit('ქალი'), 'kali'); assert.equal(translit('ჭამე'), "ch'ame"); assert.equal(translit('ღვინო'), 'ghvino');
});
test('one right answer never masters a word, and cramming does not either', () => {
  let it = newItem(T0); it = answer(it, 'listen', true, { now: T0 }).item; assert.equal(level(it), 'learning');
  for (let i = 1; i < 30; i++) it = answer(it, 'listen', true, { now: T0 + i * 1000 }).item;
  assert.equal(it.listen.box, 1); assert.equal(level(it), 'learning');
});
test('spaced answers in two kinds of exercise lead to mastery', () => {
  let it = newItem(T0), now = T0;
  for (let i = 0; i < 6; i++) { it = answer(it, 'listen', true, { now, kind: i % 2 ? 'match' : 'listen' }).item; it = answer(it, 'read', true, { now, kind: 'read' }).item; now += INTERVALS[Math.min(it.listen.box, 7)]; }
  assert.equal(level(it), 'mastered'); assert.equal(canSay(it), false, 'recognising is not the same as producing');
});
test('a mistake lowers the word, is remembered, and is cleared by a later success', () => {
  let it = newItem(T0); it = answer(it, 'listen', true, { now: T0 }).item; it = answer(it, 'listen', true, { now: T0 + 4 * 60e3 }).item; assert.equal(it.listen.box, 2);
  it = answer(it, 'listen', false, { now: T0 + 5 * 60e3 }).item; assert.equal(it.listen.box, 0); assert.equal(it.miss, 1); assert.equal(it.lapses, 1);
  it = answer(it, 'listen', true, { now: T0 + 7 * 60e3 }).item; assert.equal(it.miss, 0);
});
test('self-rating alone cannot pass box 3, and hints do not promote known words', () => {
  let it = newItem(T0), now = T0; for (let i = 0; i < 9; i++) { it = answer(it, 'produce', true, { now, self: true }).item; now += INTERVALS[7]; } assert.equal(it.produce.box, 3);
  it = newItem(T0); it = answer(it, 'listen', true, { now: T0 }).item; it = answer(it, 'listen', true, { now: T0 + INTERVALS[2], hinted: true }).item; assert.equal(it.listen.box, 1);
});
test('repeated tapping earns less XP than due answers', () => { const it = newItem(T0), a = answer(it, 'listen', true, { now: T0 }), b = answer(a.item, 'listen', true, { now: T0 + 1 }); assert.ok(a.xp > b.xp); assert.equal(answer(it, 'listen', false, { now: T0 }).xp, 0); });
test('reviews put missed words first and include a few strong ones', () => {
  const ids = data.words.slice(0, 40).map((w) => w.id), items = {};
  ids.forEach((id, i) => { items[id] = newItem(T0); if (i < 20) { items[id].listen = { ...items[id].listen, box: 5, ok: 9, last: T0, due: T0 + INTERVALS[5] }; } else items[id].listen = { ...items[id].listen, box: 1, ok: 1, last: T0, due: T0 + 1000 }; if (i >= 36) items[id].miss = 2; });
  const r = pickReviews(items, ids, 12, T0 + 60e3, rng); assert.equal(r.length, 12); for (const id of ids.slice(36)) assert.ok(r.includes(id)); assert.equal(r.filter((id) => ids.indexOf(id) < 20).length, 2);
});
test('answer options are never ambiguous', () => {
  assert.ok(clash(data.words.find((w) => w.ka === 'ახლა'), data.words.find((w) => w.ka === 'ეხლა')));
  for (const w of data.words) for (const l of [0, 1, 3]) { const d = distractors(w, data.words, 3, l, rng); assert.equal(d.length, 3, w.id); for (const x of d) assert.ok(!clash(w, x), `${w.en} / ${x.en}`); assert.equal(new Set([w, ...d].map((x) => x.en)).size, 4); }
});
const q = (o = {}) => makeQueue({ data, items: {}, packsDone: {}, scenesDone: {}, dialoguesDone: {}, now: T0, rng, ...o });
test('every mission introduces its whole pack, 5 to 8 words, mixed with other exercises', () => {
  for (const p of data.packs) for (const size of ['short', 'normal', 'long']) { const s = q().mission(p, size); assert.deepEqual(new Set(s.filter((x) => x.t === 'intro').map((x) => x.w)), new Set(p.words)); assert.ok(new Set(s.map((x) => x.t)).size >= 3); let run = 0; for (const x of s) { run = x.t === 'intro' ? run + 1 : 0; assert.ok(run <= 4); } }
});
test('flight plans fill the time and offer breaks only in long sessions', () => { assert.deepEqual(q().flightBlocks(5), ['mission']); assert.ok(!q().flightBlocks(15).includes('break')); const b = q().flightBlocks(120); assert.ok(b.includes('break') && b.includes('scene') && b.includes('dialogue') && b.filter((x) => x === 'mission').length >= 8); });
test('games work for a brand new learner', () => { const n = q(); for (const s of [n.sound(), n.sprint(), n.match(), n.build(), n.flash('listen'), n.workout()]) assert.ok(s.length); assert.deepEqual(n.rescue(), []); });
test('every dinner path reaches an ending', () => { for (const s of data.scenes) { const seen = new Set(), go = (k) => { if (seen.has(k)) return; seen.add(k); const n = s.nodes[k]; [...n.say.map((r) => r.next), ...(n.next ? [n.next] : [])].forEach(go); }; go(s.start); assert.equal(seen.size, Object.keys(s.nodes).length, `${s.id} has unreachable nodes`); assert.ok([...seen].some((k) => !s.nodes[k].say.length && !s.nodes[k].next)); } });
