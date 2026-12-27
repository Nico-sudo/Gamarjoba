export function h(tag, props, ...kids) {
  const svg = tag === 'svg' || tag === 'path' || tag === 'g' || tag === 'circle' || tag === 'rect' || tag === 'clipPath' || tag === 'defs' || tag === 'ellipse';
  const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.setAttribute('class', v);
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false).map((x) => (x instanceof Node ? x : String(x))));
  return e;
}
/** Like append and replaceChildren, but skips false and flattens lists, so optional pieces can be written inline. */
const nodes = (k) => k.flat(9).filter((x) => x != null && x !== false);
export const put = (el, ...kids) => { el.append(...nodes(kids)); return el; };
export const fill = (el, ...kids) => { el.replaceChildren(...nodes(kids)); return el; };
const P = {
  home: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', path: 'M6 20c0-5 12-4 12-9s-6-4-6-8M6 20h.01M12 3h.01', play: 'M8 5.5v13l11-6.5z', words: 'M5 5h14M5 12h14M5 19h9', me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500',
  sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', slow: 'M3.500 17a8.500 8.500 0 1 1 17 0M12 17 6.500 12.500M12 17h.01', loop: 'M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.500 10 17.500 19.500 7', plane: 'M3 14l18-9-6 15-3.500-6.500zM11.500 13.500 21 5', hint: 'M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3M10 20h4', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', down: 'M12 4v11m-5-4.500 5 5 5-5M5 20h14', pause: 'M8 5v14M16 5v14', heart: 'M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20', chat: 'M4 5h16v11H10l-5 4v-4H4z', table: 'M3 10h18M5 10v9M19 10v9M8 10V6h3v4M14 10c0-3 4-3 4 0', bolt: 'M13 3 5 14h6l-1 7 8-11h-6z', link: 'M4 7h5M15 7h5M4 17h5M15 17h5M9 7l6 10M9 17l6-10', tiles: 'M3 6h8v5H3zM13 6h8v5h-8zM7 14h10v5H7z', cards: 'M7 7h13v13H7zM4 16V4h12', head: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12l2-1-1.500-3.500-2.200.700-1.500-1.500.700-2.200L13 3l-1 2-1-2-3.500 1.500.700 2.200-1.500 1.500-2.200-.700L3 11l2 1-2 1 1.500 3.500 2.200-.700 1.500 1.500-.700 2.200L11 21l1-2 1 2 3.500-1.500-.700-2.200 1.500-1.500 2.200.700L21 13z', share: 'M12 15V4M8 7.500 12 3.500l4 4M6 11H5v9h14v-9h-1', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l4.500 4.500', lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',
};
export const icon = (n, s = 24) => h('svg', { viewBox: '0 0 24 24', width: s, height: s, class: `i i-${n}`, 'aria-hidden': 'true' }, h('path', { d: P[n] }));
export const btn = (label, onclick, cls = '', ic) => h('button', { class: `btn ${cls}`, type: 'button', onclick }, ic && icon(ic, 22), h('span', null, label));
export const iconBtn = (ic, label, onclick, cls = '') => h('button', { class: `ibtn ${cls}`, type: 'button', 'aria-label': label, title: label, onclick }, icon(ic));
export const bar = (f, label) => h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(f * 100), 'aria-label': label }, h('i', { style: { transform: `scaleX(${Math.max(0, Math.min(1, f))})` } }));
export const mb = (b) => `${(b / 1e6).toFixed(1)} MB`;
export function toast(msg) { document.querySelector('.toast')?.remove(); const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), 3800); }
export function sheet(content, label) {
  const last = document.activeElement, close = () => { wrap.remove(); removeEventListener('keydown', key); last?.focus?.({ preventScroll: true }); onclose.forEach((f) => f()); }, onclose = [];
  const key = (e) => { if (e.key === 'Escape') close(); };
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: -1 }, h('div', { class: 'sheet-top' }, h('b', null, label), iconBtn('x', 'Close', () => close())), typeof content === 'function' ? content(() => close()) : content);
  const wrap = h('div', { class: 'scrim', onclick: (e) => { if (e.target === wrap) close(); } }, box);
  document.body.append(wrap); addEventListener('keydown', key); box.focus({ preventScroll: true });
  return { close, onclose: (f) => onclose.push(f) };
}
export const confirmSheet = (title, text, yes, fn, danger) => sheet((close) => h('div', { class: 'stack' }, h('p', null, text), btn(yes, () => { close(); fn(); }, danger ? 'danger' : 'primary'), btn('Cancel', close, 'ghost')), title);
