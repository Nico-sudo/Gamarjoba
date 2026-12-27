// Assembles dist/: copies the app, writes the lesson data and a fingerprinted list of every file to download.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { loadCurriculum } from './lib/curriculum.mjs';
import { ROOT, allClips, isOneVoice, loadConfig, sha256 } from './lib/clips.mjs';
const root = fileURLToPath(ROOT), dist = join(root, process.env.OUT_DIR || 'dist');
const cur = loadCurriculum(), clips = allClips(), cfg = loadConfig();
const gone = clips.filter((c) => !existsSync(join(root, 'audio', `${c.id}.mp3`)));
if (gone.length) { console.error(`Build stopped: ${gone.length} of ${clips.length} recordings are missing. Run "npm run audio" first. Nothing is replaced by silence or by another language.`); process.exit(1); }
execFileSync(process.execPath, [join(root, 'scripts/verify-audio.mjs')], { stdio: 'inherit' });
rmSync(dist, { recursive: true, force: true }); mkdirSync(join(dist, 'audio'), { recursive: true });
cpSync(join(root, 'src'), dist, { recursive: true });
for (const c of clips) cpSync(join(root, 'audio', `${c.id}.mp3`), join(dist, 'audio', `${c.id}.mp3`));
const credit = cfg.f.provider === 'piper'
  ? 'Georgian voice: Natia, a computer voice by Beqa Gozalishvili, Olga Yakovleva and Vladimer Urdulashvili (RHVoice project), spoken through Piper. Free for personal use by individuals only. She speaks every character. English answers: Piper voice Alba, CC BY 4.0.'
  : 'Georgian voices: Microsoft Azure Speech, Eka and Giorgi.';
writeFileSync(join(dist, 'data.json'), JSON.stringify({ ...cur, oneVoice: isOneVoice(cfg), credit }));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '1', '-b:a', '48k', '-write_xing', '0', '-id3v2_version', '0', '-fflags', '+bitexact', join(dist, 'pause.mp3')]);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const entry = (f, p = relative(dist, f)) => ({ p, b: statSync(f).size, h: sha256(readFileSync(f)) });
const shell = walk(dist).map((f) => entry(f)).filter((x) => !x.p.startsWith('audio/') && x.p !== 'sw.js' && !x.p.endsWith('LICENSE.txt')).sort((a, b) => (a.p < b.p ? -1 : 1));
shell.find((x) => x.p === 'index.html').p = './';
const audio = clips.map((c) => entry(join(dist, 'audio', `${c.id}.mp3`)));
const swSrc = readFileSync(join(dist, 'sw.js'), 'utf8'), version = sha256(JSON.stringify([shell, audio, swSrc])).slice(0, 12);
writeFileSync(join(dist, 'sw.js'), swSrc.replace('__VERSION__', version));
// assets.json cannot contain its own fingerprint, so the service worker stores it alongside the listed files.
writeFileSync(join(dist, 'assets.json'), JSON.stringify({ version, shell, audio }));
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`Built ${version}: ${shell.length + audio.length} files, ${([...shell, ...audio].reduce((n, x) => n + x.b, 0) / 1e6).toFixed(1)} MB`);
