// Build-time speech generation. Resumable: finished clips are skipped, and progress is saved as it goes.
//   node scripts/generate-audio.mjs            generate what is missing or out of date
//   node scripts/generate-audio.mjs --plan     show what would be generated and exit
//   node scripts/generate-audio.mjs --limit 20 stop after 20 clips
//   node scripts/generate-audio.mjs --rpm 200  Azure requests per minute (default 18, for the free F0 tier)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCurriculum } from './lib/curriculum.mjs';
import { ROOT, allClips, loadConfig, loadLedger, sha256 } from './lib/clips.mjs';
import * as azure from './providers/azure.mjs';
import * as piper from './providers/piper.mjs';

const providers = { azure, piper };
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : Number(process.argv[i + 1]); };
loadCurriculum();
const config = loadConfig(), ledger = loadLedger(), dir = fileURLToPath(new URL('audio/', ROOT));
mkdirSync(dir, { recursive: true });
const fresh = (c) => { const l = ledger[c.id], v = config[c.role]; return l && l.text === c.text && l.provider === v.provider && l.voice === v.voice && existsSync(`${dir}${c.id}.mp3`); };
const clips = allClips(), todo = clips.filter((c) => !fresh(c)).slice(0, arg('--limit', Infinity));
console.log(`${clips.length} clips needed, ${clips.filter(fresh).length} up to date, ${todo.length} to generate (${todo.reduce((n, c) => n + c.text.length, 0)} characters)`);
if (process.argv.includes('--plan')) process.exit(0);

const saveLedger = () => { const f = `${dir}ledger.json`; writeFileSync(`${f}.tmp`, JSON.stringify(ledger, null, 1)); renameSync(`${f}.tmp`, f); };
let ok = 0; const failed = [];
const save = (c, mp3) => {
  writeFileSync(`${dir}${c.id}.mp3`, mp3);
  ledger[c.id] = { text: c.text, role: c.role, ...config[c.role], bytes: mp3.length, sha256: sha256(mp3) };
  if (++ok % 25 === 0) { saveLedger(); console.log(`${ok}/${todo.length}`); }
};
for (const name of new Set(todo.map((c) => config[c.role].provider))) {
  if (!providers[name]) throw new Error(`Unknown provider "${name}" in audio config`);
  const mine = todo.filter((c) => config[c.role].provider === name).map((c) => ({ ...c, voice: config[c.role].voice }));
  try { await providers[name].generate(mine, { save, fail: (c, e) => { failed.push(c); console.error(`FAILED ${c.id} "${c.text}": ${e.message}`); }, rpm: arg('--rpm', 18) }); }
  finally { saveLedger(); }
}
console.log(`Generated ${ok}, failed ${failed.length}.`);
if (failed.length) { console.error('Run the same command again to retry only the failed clips.'); process.exit(1); }
