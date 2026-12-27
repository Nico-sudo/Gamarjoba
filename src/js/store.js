import * as db from './db.js';
import { answer, newItem, rank } from './srs.js';
export const DEFAULTS = { theme: 'auto', script: 'after', size: 'normal', voice: 'mix', autoplay: true, sfx: true, haptic: true, motion: true, celebrate: true, sprintTimer: false, slowFirst: false, readAnswers: true };
const blank = () => ({ v: 1, created: Date.now(), xp: 0, items: {}, packs: {}, scenes: {}, dialogues: {}, milestones: {}, minutes: 0, settings: { ...DEFAULTS } });
export let S = blank();
export let session = null;
let timer, failed = false;
const listeners = new Set();
export const onSaveError = (f) => listeners.add(f);
export async function load() {
  const [s, ses] = await Promise.all([db.get('state'), db.get('session')]);
  if (s) S = { ...blank(), ...s, settings: { ...DEFAULTS, ...s.settings } };
  session = ses ?? null;
}
export async function flush() { clearTimeout(timer); timer = null; try { await db.set('state', S); await db.set('session', session); failed = false; } catch (e) { if (!failed) listeners.forEach((f) => f(e)); failed = true; } }
export const save = () => { clearTimeout(timer); timer = setTimeout(flush, 120); };
export function setSession(s) { session = s; save(); }
export function setting(k, v) { S.settings[k] = v; save(); }
export function meet(id) { if (!S.items[id]) { S.items[id] = newItem(Date.now()); S.xp += 3; save(); return 3; } return 0; }
export function record(id, skill, ok, opts) { const before = rank(S.xp).i, r = answer(S.items[id] ?? newItem(Date.now()), skill, ok, { now: Date.now(), ...opts }); S.items[id] = r.item; S.xp += r.xp; save(); return { xp: r.xp, rankUp: rank(S.xp).i > before }; }
export function addXp(n) { S.xp += n; save(); }
export const exportText = () => JSON.stringify({ app: 'gamarjoba', exported: new Date().toISOString(), state: S });
export function parseBackup(text) {
  let j; try { j = JSON.parse(text); } catch { throw new Error('This file is not a Gamarjoba backup.'); }
  if (j?.app !== 'gamarjoba' || j.state?.v !== 1 || typeof j.state.items !== 'object' || typeof j.state.xp !== 'number') throw new Error('This file is not a Gamarjoba backup.');
  for (const it of Object.values(j.state.items)) if (!it?.listen || !it.read || !it.produce || !Array.isArray(it.kinds)) throw new Error('This backup is damaged, so nothing was changed.');
  return j.state;
}
export async function restore(state) { S = { ...blank(), ...state, settings: { ...DEFAULTS, ...state.settings } }; session = null; await flush(); }
