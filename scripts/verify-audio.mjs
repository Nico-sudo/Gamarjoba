// Proves that every clip the curriculum needs exists, is the clip generated for exactly that text, and really decodes to audible speech.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { loadCurriculum } from './lib/curriculum.mjs';
import { ROOT, allClips, loadConfig, loadLedger, sha256 } from './lib/clips.mjs';
const run = promisify(execFile), dir = fileURLToPath(new URL('audio/', ROOT));
loadCurriculum();
const clips = allClips(), ledger = loadLedger(), config = loadConfig(), bad = [];
const queue = [...clips]; let seconds = 0, bytes = 0;
async function check(c) {
  const f = `${dir}${c.id}.mp3`, l = ledger[c.id];
  if (!existsSync(f)) return 'file is missing';
  if (!l) return 'not in the ledger, so its origin is unknown';
  if (l.text !== c.text) return `was generated for different text: "${l.text}"`;
  if (l.voice !== config[c.role].voice) return `spoken by ${l.voice}, expected ${config[c.role].voice}`;
  const buf = readFileSync(f);
  if (sha256(buf) !== l.sha256) return 'file changed since it was generated';
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', f, '-af', 'volumedetect', '-f', 'null', '-']);
  const [, h, m, s] = stderr.match(/time=(\d+):(\d+):([\d.]+)/g)?.at(-1)?.match(/(\d+):(\d+):([\d.]+)/) ?? [];
  const dur = Number(h) * 3600 + Number(m) * 60 + Number(s), peak = Number(stderr.match(/max_volume: (-?[\d.]+)/)?.[1]);
  if (!(dur > 0.25)) return `too short (${dur}s)`;
  if (!(peak > -25)) return `almost silent (peak ${peak} dB)`;
  const cps = c.text.length / dur;
  if (cps > 28 || cps < 1.2) return `length does not fit the text (${dur}s for ${c.text.length} characters)`;
  seconds += dur; bytes += buf.length;
}
await Promise.all(cpus().map(async () => { for (let c; (c = queue.pop());) { const why = await check(c).catch((e) => `does not decode: ${e.message.split('\n')[0]}`); if (why) bad.push([c, why]); } }));
const need = new Set(clips.map((c) => `${c.id}.mp3`)), extra = readdirSync(dir).filter((f) => f.endsWith('.mp3') && !need.has(f));
console.log(`${clips.length - bad.length} of ${clips.length} clips verified. ${(bytes / 1e6).toFixed(1)} MB, ${(seconds / 60).toFixed(1)} minutes.${extra.length ? ` ${extra.length} unused files will not be shipped.` : ''}`);
for (const [c, why] of bad.slice(0, 20)) console.error(`BAD ${c.id} [${c.role}] "${c.text}": ${why}`);
if (bad.length) { if (bad.length > 20) console.error(`... and ${bad.length - 20} more`); process.exit(1); }
