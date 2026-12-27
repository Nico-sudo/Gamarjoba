// Tiny static server for local testing: node scripts/serve.mjs [port] [folder]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
export function serve(port = 0, dir = fileURLToPath(new URL('../dist/', import.meta.url)), { base = '/', intercept } = {}) {
  return new Promise((res) => { const s = createServer(async (q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (!p.startsWith(base)) { r.writeHead(404).end(); return; } p = p.slice(base.length - 1); if (p.endsWith('/')) p += 'index.html';
    if (intercept?.(p, r)) return;
    try { const b = await readFile(join(dir, normalize(p))); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { r.writeHead(404).end('not found'); }
  }); s.listen(port, () => res(s)); });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(Number(process.argv[2]) || 8080, process.argv[3]); console.log(`http://localhost:${s.address().port}/`); }
