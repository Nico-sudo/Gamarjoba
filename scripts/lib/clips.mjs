import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
// A clip's file name is a hash of role + delivery + exact text. Editing a sentence therefore changes the
// file it needs, so stale audio can never be attached to new text. Which engine spoke it is in the ledger.
export const LANG = { f: 'ka-GE', m: 'ka-GE', en: 'en-GB' };
const registry = new Map();
let oneVoice;
export function clip(role, text, { pitch = '+0%', rate = '+0%' } = {}) {
  // With a single Georgian voice, asking for both roles would only store every word twice.
  oneVoice ??= isOneVoice();
  if (oneVoice && role === 'm') role = 'f';
  const spoken = role === 'en' ? text.replace(/\s*\(([^)]*)\)/g, ', $1').replace(/[!?]$/, '') : text;
  const id = createHash('sha256').update([role, pitch, rate, spoken].join('|')).digest('hex').slice(0, 14);
  if (!registry.has(id)) registry.set(id, { id, role, lang: LANG[role], pitch, rate, text: spoken });
  return id;
}
export const allClips = () => [...registry.values()];
export const ROOT = new URL('../../', import.meta.url);
export const configFile = () => process.env.AUDIO_CONFIG || 'audio.config.json';
export const loadConfig = () => JSON.parse(readFileSync(new URL(configFile(), ROOT), 'utf8'));
export const isOneVoice = (c = loadConfig()) => c.f.voice === c.m.voice;
export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
export function loadLedger() { try { return JSON.parse(readFileSync(new URL('audio/ledger.json', ROOT), 'utf8')); } catch { return {}; } }
