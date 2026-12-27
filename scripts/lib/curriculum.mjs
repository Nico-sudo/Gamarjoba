import { readFileSync } from 'node:fs';
import { translit, isGeorgian } from './translit.mjs';
import { SOURCES } from '../../curriculum/sources.mjs';
import { DIALOGUES } from '../../curriculum/dialogues.mjs';
import { CAST, SCENES } from '../../curriculum/dinner.mjs';
import { GUIDE } from '../../curriculum/alphabet.mjs';
import { clip } from './clips.mjs';

const ROOT = new URL('../../', import.meta.url);
const slug = (s) => translit(s).toLowerCase().replace(/[^a-z' -]/g, '').trim().replace(/[ -]+/g, '_').replaceAll("'", 'x');
const srcs = (s, where) => (s || '').split(',').map((x) => x.trim()).filter(Boolean).map((id) => { if (!SOURCES[id]) throw new Error(`Unknown source "${id}" at ${where}`); return id; });

/** Parses the curriculum and resolves every Georgian text to the audio clips it needs. */
export function loadCurriculum() {
  const packs = [], words = [], ids = new Set();
  let pack = null, essential = true;
  readFileSync(new URL('curriculum/words.txt', ROOT), 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.trim(), at = `words.txt:${i + 1}`;
    if (!line || (line.startsWith('#') && !line.startsWith('##'))) return;
    if (line.startsWith('===')) { essential = false; return; }
    if (line.startsWith('##')) {
      const [id, title, sub, cat] = line.slice(2).split('|').map((x) => x.trim());
      pack = { id, title, sub, cat, essential, words: [] }; packs.push(pack); return;
    }
    const [ka, en, reg, src, ctx, note, ex, exSrc] = line.split('|').map((x) => x.trim());
    if (!isGeorgian(ka)) throw new Error(`${at}: "${ka}" is not pure Georgian script`);
    if (!en || !['n', 'i', 'p'].includes(reg)) throw new Error(`${at}: meaning or register missing`);
    let id = slug(ka); if (ids.has(id)) id += `_${pack.id}`;
    if (ids.has(id)) throw new Error(`${at}: duplicate ${id}`); ids.add(id);
    const w = { id, ka, tr: translit(ka), en, reg, cat: pack.cat, pack: pack.id, src: srcs(src, at), audio: { f: clip('f', ka), m: clip('m', ka) }, enAudio: clip('en', en) };
    if (ctx) w.ctx = ctx; if (note) w.note = note;
    if (ex) {
      const [exKa, exEn] = ex.split(' = ').map((x) => x.trim());
      if (!exEn || !isGeorgian(exKa)) throw new Error(`${at}: bad example "${ex}"`);
      const v = words.length % 2 ? 'm' : 'f';
      w.ex = { ka: exKa, tr: translit(exKa), en: exEn, src: srcs(exSrc, at), audio: clip(v, exKa) };
    }
    pack.words.push(id); words.push(w);
  });
  const byKa = (ka) => { const w = words.find((x) => x.ka === ka); if (!w) throw new Error(`Dialogue word not in curriculum: ${ka}`); return w.id; };
  const dialogues = DIALOGUES.map((d) => ({ ...d, heard: d.heard.map(byKa), decoys: d.decoys.map(byKa),
    lines: d.lines.map(([who, ka, en]) => ({ who, ka, tr: translit(ka), en, audio: clip(who, ka) })) }));
  const say = (who, ka) => clip(CAST[who].voice, ka, CAST[who]);
  const scenes = SCENES.map((s) => ({ ...s, nodes: Object.fromEntries(Object.entries(s.nodes).map(([k, n]) => {
    for (const r of n.say) if (!s.nodes[r.next]) throw new Error(`${s.id}.${k}: missing node ${r.next}`);
    if (n.next && !s.nodes[n.next]) throw new Error(`${s.id}.${k}: missing node ${n.next}`);
    return [k, { ...n, lines: n.lines.map((l) => ({ ...l, tr: translit(l.ka), audio: say(l.who, l.ka) })), say: n.say.map((r) => ({ ...r, tr: translit(r.ka), audio: say('you', r.ka) })) }];
  })) }));
  const guide = GUIDE.map((g) => ({ ...g, letters: g.letters.map(([ka, tip]) => {
    const ex = words.find((w) => w.ka.startsWith(ka)) ?? words.find((w) => w.ka.includes(ka));
    return { ka, tr: translit(ka), tip, word: ex?.id };
  }) }));
  return { packs, words, dialogues, scenes, cast: CAST, guide, sources: SOURCES };
}
