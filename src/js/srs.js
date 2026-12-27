// Spaced repetition. Pure functions, no storage and no UI, so everything here is unit-tested.
// Each word has three separate skills, because hearing a word, reading it and saying it are different abilities.
export const SKILLS = ['listen', 'read', 'produce'];
const MIN = 60e3, H = 60 * MIN, D = 24 * H;
/** Wait after reaching each box. The first steps are short so that one long flight already spaces reviews. */
export const INTERVALS = [0, 3 * MIN, 15 * MIN, 90 * MIN, 12 * H, 2 * D, 6 * D, 16 * D];
const skill = () => ({ box: 0, ok: 0, bad: 0, last: 0, due: 0, conf: 0 });
export const newItem = (now) => ({ seen: now, listen: skill(), read: skill(), produce: skill(), miss: 0, lapses: 0, kinds: [] });

/**
 * Record one answer. Being right only moves a word up when it was actually due: answering the same word five
 * times in a minute proves nothing. Self-rated answers cannot lift a word past box 3 on their own.
 */
export function answer(item, which, ok, { now, kind = 'choice', hinted = false, replays = 0, self = false } = {}) {
  const it = structuredClone(item), s = it[which], due = now >= s.due;
  let xp = 0;
  if (ok) {
    s.ok++;
    if (due && (!hinted || s.box === 0) && !(self && s.box >= 3)) s.box = Math.min(s.box + 1, INTERVALS.length - 1);
    if (due) s.due = now + INTERVALS[s.box];
    xp = due ? (hinted ? 5 : 10) : 2;
    if (it.miss > 0) { it.miss--; xp = Math.max(xp, 6); }
    if (!it.kinds.includes(kind)) it.kinds.push(kind);
  } else {
    s.bad++; it.miss = Math.min(it.miss + 1, 3);
    if (s.box >= 2) it.lapses++;
    s.box = Math.max(0, s.box - 2); s.due = now + MIN;
  }
  // Confidence falls when a right answer needed a hint or many replays.
  const q = ok ? Math.max(0.35, 1 - (hinted ? 0.35 : 0) - Math.min(replays, 4) * 0.1) : 0;
  s.conf = s.ok + s.bad === 1 ? q * 0.6 : s.conf * 0.65 + q * 0.35;
  s.last = now;
  return { item: it, xp };
}

export const LEVELS = ['new', 'met', 'learning', 'known', 'strong', 'mastered'];
export function level(it) {
  if (!it) return 'new';
  const l = it.listen, n = l.ok + it.read.ok + it.produce.ok;
  if (l.box >= 5 && it.read.box >= 2 && n >= 7 && it.kinds.length >= 2 && it.miss === 0) return 'mastered';
  if (l.box >= 4) return 'strong';
  if (l.box >= 2) return 'known';
  return n ? 'learning' : 'met';
}
export const recognises = (it) => LEVELS.indexOf(level(it)) >= 3;
export const canSay = (it) => !!it && it.produce.box >= 2;

/** Higher = needs practice sooner. */
export function urgency(it, now) {
  if (!it) return -1;
  const over = Math.max(...['listen', 'read'].map((k) => { const s = it[k]; return s.last ? (now - s.due) / Math.max(INTERVALS[s.box], 5 * MIN) : 0; }));
  return it.miss * 3 + it.lapses * 0.5 + Math.min(Math.max(over, -1), 4) + (1 - it.listen.conf);
}
export const isDue = (it, now) => !!it && now >= it.listen.due;

/** Reviews: mostly weak and due words, with about one in six already strong so they do not fade. */
export function pickReviews(items, ids, n, now, rng = Math.random) {
  const seen = ids.filter((id) => items[id]);
  const strong = seen.filter((id) => LEVELS.indexOf(level(items[id])) >= 4 && items[id].miss === 0), rest = seen.filter((id) => !strong.includes(id));
  const nStrong = Math.min(strong.length, rest.length ? Math.floor(n / 6) : n);
  const old = shuffle(strong, rng).slice(0, nStrong);
  const weak = rest.map((id) => [id, urgency(items[id], now) + rng() * 0.3]).sort((a, b) => b[1] - a[1]).slice(0, n - old.length).map((x) => x[0]);
  return shuffle([...weak, ...old], rng);
}
export function shuffle(a, rng = Math.random) { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }

export const RANKS = [[0, 'Guest', 'სტუმარი'], [150, 'Friend', 'მეგობარი'], [500, 'Good friend', 'კარგი მეგობარი'], [1200, 'Relative', 'ნათესავი'], [2500, 'Family', 'ოჯახი'], [4500, 'Tamada', 'თამადა']];
export function rank(xp) { let i = 0; while (RANKS[i + 1] && xp >= RANKS[i + 1][0]) i++; const next = RANKS[i + 1]; return { i, name: RANKS[i][1], next: next?.[1], from: RANKS[i][0], to: next?.[0], frac: next ? (xp - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 }; }
