// Piper, a neural voice that runs locally. No account and no network. Needs:
//   PIPER_PYTHON  a Python that has the piper-tts package   PIPER_VOICES  a folder with <voice>.onnx and <voice>.onnx.json
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
export async function generate(clips, { save, fail }) {
  const { PIPER_PYTHON: py = 'python3', PIPER_VOICES: voices } = process.env;
  if (!voices) throw new Error('PIPER_VOICES is not set. See "Generating the audio" in README.md. No audio was created.');
  const tmp = mkdtempSync(join(tmpdir(), 'gj-')), byId = new Map(clips.map((c) => [c.id, c]));
  try {
    await new Promise((res, rej) => {
      const p = spawn(py, [fileURLToPath(new URL('./piper_batch.py', import.meta.url)), voices, tmp], { stdio: ['pipe', 'pipe', 'inherit'] });
      p.on('error', rej); p.on('close', (code) => (code ? rej(new Error(`Piper exited with code ${code}`)) : res()));
      createInterface({ input: p.stdout }).on('line', (l) => {
        const { id, error } = JSON.parse(l), c = byId.get(id);
        if (error) fail(c, new Error(error)); else save(c, readFileSync(join(tmp, `${id}.mp3`)));
      });
      p.stdin.end(clips.map((c) => JSON.stringify(c)).join('\n'));
    });
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
