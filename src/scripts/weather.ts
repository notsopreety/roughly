/** Weather over the pages, drawn by hand on one see-through canvas, with music to match if it is asked for. */
import { isWeather, weathers, type Weather } from '../lib/weathers';
import { nudge, tune } from './tune';

const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

/** 'page': whatever the weather was that day. 'off': none. Otherwise the one that was picked. */
let picked = read('roughly-weather') ?? 'page';
const today = (): Weather | null => { const w = picked === 'page' ? document.getElementById('main')?.dataset.sky : picked; return isWeather(w) ? w : null; };

/* ---------- drawing ---------- */
const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
canvas.className = 'weather'; canvas.setAttribute('aria-hidden', 'true');
let W = 0, H = 0;
const rand = (a: number, b: number) => a + Math.random() * (b - a), any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
function sprite(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'), k = 2; c.width = c.height = size * k;
  const x = c.getContext('2d')!; x.scale(k, k); x.translate(size / 2, size / 2); x.lineCap = x.lineJoin = 'round'; draw(x); return c;
}
const line = (c: CanvasRenderingContext2D, d: string, stroke: string, wide = 1.6, fill?: string) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } c.strokeStyle = stroke; c.lineWidth = wide; c.stroke(p); };
const recipes: Record<string, () => HTMLCanvasElement[]> = {
  flake: () => [
    sprite(26, (c) => { for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * Math.PI) / 3 + 0.06 * i); line(c, 'M0 0L.6-9.5M0-5.5L-3-8M.3-5.5L3.3-8.2', '#5f86ad', 3.4); line(c, 'M0 0L.6-9.5M0-5.5L-3-8M.3-5.5L3.3-8.2', '#fff', 1.7); c.restore(); } }),
    sprite(26, (c) => line(c, 'M-4-1c0-6 8-6 8 0 1 6-8 6-8 0z', '#5f86ad99', 1.3, '#fff')),
    sprite(26, (c) => { for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * Math.PI) / 4); line(c, 'M-6 .4L6-.3', '#5f86ad', 3); line(c, 'M-6 .4L6-.3', '#fff', 1.5); c.restore(); } }),
  ],
  leaf: () => ['#c8642c', '#d99a2b', '#a43a49', '#8a7a34'].flatMap((f) => [
    sprite(40, (c) => { line(c, 'M-13 8C-13-6-2-13 13-12 14 2 5 12-9 9', '#5a2c18', 1.6, f); line(c, 'M-15 12C-8 5 0-2 9-8M-5 3l-1-7M1-2l7 1', '#5a2c18', 1.2); }),
    sprite(40, (c) => { line(c, 'M0 13L0 5-8 8-6 2-14 0-8-4-10-10-4-8 0-15 4-8 10-11 8-4 14-1 6 2 8 8 0 5', '#5a2c18', 1.5, f); line(c, 'M0 14C0 6 0 0 0-8M0 1L-7-2M0 1L7-2', '#5a2c18', 1); }),
  ]),
  petal: () => ['#f3b7c0', '#f7cfd3', '#eb9fae'].map((f) => sprite(26, (c) => { line(c, 'M0 9C-9 3-8-6-2-9L0-6 3-9C9-5 8 3 0 9z', '#b4596f', 1.2, f); line(c, 'M0 6C-1 2 0-1 0-3', '#b4596f88', 1); })),
  mist: () => [sprite(300, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 150); s.addColorStop(0, '#f4f1ea'); s.addColorStop(0.5, '#f4f1ea88'); s.addColorStop(1, '#f4f1ea00'); c.fillStyle = s; c.fillRect(-150, -150, 300, 300); })],
  shade: () => [sprite(300, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 150); s.addColorStop(0, '#2b2f4a'); s.addColorStop(0.55, '#2b2f4a77'); s.addColorStop(1, '#2b2f4a00'); c.fillStyle = s; c.fillRect(-150, -150, 300, 300); })],
  glow: () => [sprite(60, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 28); s.addColorStop(0, '#fffbd0'); s.addColorStop(0.14, '#ffe36e'); s.addColorStop(0.3, '#f7c94499'); s.addColorStop(1, '#f7c94400'); c.fillStyle = s; c.fillRect(-30, -30, 60, 60); })],
  rays: () => [sprite(512, (c) => fan(c, '255,206,104', 11, 0.055, 0)), sprite(512, (c) => fan(c, '255,172,118', 17, 0.035, 1))],
  bokeh: () => ['255,205,96', '255,170,120', '250,150,160', '255,232,170'].map((tint) => sprite(120, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 58); [[0, 0.1], [0.6, 0.2], [0.86, 0.36], [0.93, 0.62], [1, 0]].forEach(([at, v]) => s.addColorStop(at, `rgba(${tint},${v})`)); c.fillStyle = s; c.fillRect(-60, -60, 120, 120); })),
  gold: () => [sprite(24, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 11); s.addColorStop(0, '#fff6cf'); s.addColorStop(0.25, '#f6c445'); s.addColorStop(0.5, '#e09a2a88'); s.addColorStop(1, '#e09a2a00'); c.fillStyle = s; c.fillRect(-12, -12, 24, 24); })],
  glint: () => [sprite(80, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 30); s.addColorStop(0, '#ffe58ae6'); s.addColorStop(0.35, '#ffc64a55'); s.addColorStop(1, '#ffc64a00'); c.fillStyle = s; c.fillRect(-40, -40, 80, 80); c.save(); c.rotate(Math.PI / 4); line(c, 'M0-15C.8-3 3-.8 15 0 3 .8 .8 3 0 15-.8 3-3 .8-15 0-3-.8-.8-3 0-15z', '#e2a02f', 0.5, '#ffe9a6'); c.restore(); line(c, 'M0-38C1.500-6 6-1.500 38 0 6 1.500 1.500 6 0 38-1.500 6-6 1.500-38 0-6-1.500-1.500-6 0-38z', '#dc9423', 0.9, '#fffbe6'); })],
  wing: () => [['#f3b63a', '#fbe08c'], ['#ef8f6b', '#fbd0a6'], ['#e8879b', '#f9cdd0']].map(([dark, pale]) => sprite(60, (c) => { line(c, 'M1-2C6-17 20-22 25-15 27-7 17 0 1 1z', '#5a3418', 1.5, dark); line(c, 'M1 1C12 0 20 5 18 12 14 19 5 14 1 4z', '#5a3418', 1.5, pale); line(c, 'M3-3C9-9 15-13 21-14M4-2C11-5 17-7 22-8', '#5a341899', 0.9); line(c, 'M12 8a2.200 2.200 0 1 0 .1 0z', '#5a3418', 0.9, dark); })),
  sunburst: () => [sprite(250, (c) => { for (let i = 0; i < 22; i++) { c.save(); c.rotate((i * Math.PI) / 11 + 0.05 * Math.sin(i * 4)); const l = i % 2 ? 92 : 116 + 5 * Math.sin(i * 3); line(c, `M-${i % 2 ? 4 : 7}-72C-3-${l - 14} 3-${l - 10} 0-${l} 5-${l - 14} 4-86 ${i % 2 ? 4 : 7}-72z`, '#b86a1a', 1.8, i % 2 ? '#f08c5a' : '#ffcf56'); c.restore(); } })],
  sundisc: () => [sprite(134, (c) => { const s = c.createRadialGradient(-14, 14, 6, 0, 0, 64); s.addColorStop(0, '#fff3b8'); s.addColorStop(0.55, '#ffd45e'); s.addColorStop(1, '#f5a13c'); c.beginPath(); for (let i = 0; i <= 60; i++) { const r = 60 + 1.4 * Math.sin(i * 1.3), q = (i * Math.PI) / 30; c.lineTo(r * Math.cos(q), r * Math.sin(q)); } c.closePath(); c.fillStyle = s; c.fill(); c.strokeStyle = '#b86a1a'; c.lineWidth = 2.6; c.stroke(); line(c, 'M-47 12C-44 26-34 38-20 44M-51 0l.4 4', '#fffbe0', 3.6); })],
  star: () => [sprite(26, (c) => line(c, 'M0-9C1-2 2-1 9 0 2 1 1 2 0 9-1 2-2 1-9 0-2-1-1-2 0-9z', '#b98a1e', 1.1, '#ffe9a0'))],
  puff: () => [sprite(170, (c) => line(c, 'M-56 24c-24 0-24-30 0-30-2-28 34-32 44-14C2-34 38-28 34-4c26-4 30 26 6 28C10 27-26 27-56 24z', '#5b6d8a', 2.4, '#ffffffd9'))],
  cloudy: () => [['#ffffff', '#cfd8e6', '#5b6d8a'], ['#fdfbf6', '#d9d3e0', '#6d6a8a'], ['#c9d3e0', '#8b9bb3', '#465873'], ['#8d92ad', '#4f5474', '#2b2f4a']].map(([top, low, ink], n) => sprite(320, (c) => cloud(c, top, low, ink, n))),
  fanrose: () => [sprite(512, (c) => fan(c, '255,176,190', 13, 0.05, 2))],
  fanamber: () => [sprite(512, (c) => fan(c, '255,176,84', 11, 0.055, 1))],
  fansilver: () => [sprite(512, (c) => fan(c, '255,240,205', 9, 0.06, 3))],
  bead: () => [sprite(40, (c) => { const s = c.createRadialGradient(-3, -5, 1, 0, 1, 15); s.addColorStop(0, '#ffffff66'); s.addColorStop(0.6, '#a9cbe03d'); s.addColorStop(0.9, '#4b7fb38c'); s.addColorStop(1, '#2f5f8f99'); line(c, 'M0-15C5-8 11-3 11 4 11 11 6 15 0 15-6 15-11 11-11 4-11-3-5-8 0-15z', '#3f6f9e99', 1, '#0000'); c.fillStyle = s; c.fill(new Path2D('M0-15C5-8 11-3 11 4 11 11 6 15 0 15-6 15-11 11-11 4-11-3-5-8 0-15z')); line(c, 'M-6 1C-6-2-4-5-2-7', '#fffffff0', 2.4); line(c, 'M4 10C6 9 7 7 7 5', '#ffffffb3', 1.6); })],
  boat: () => [sprite(90, (c) => { line(c, 'M-34 4L-12 7 0-26 13 7 34 4 22 24-22 24z', '#2b2f4a', 2.2, '#fffaf0'); line(c, 'M-12 7L0 24 13 7M0-26L0 24', '#2b2f4a', 1.6); line(c, 'M0-26L13 7 0 24z', '#2b2f4a', 1.6, '#e4d9c4'); line(c, 'M0-26C6-32 10-24 17-29L16-21C10-17 6-24 0-19', '#2b2f4a', 1.5, '#d8455a'); })],
  crystal: () => [0, 1].map((n) => sprite(80, (c) => { for (const [ink, wide] of [['#6f97bd', 4.2], ['#ffffff', 2.1]] as const) for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * Math.PI) / 3); line(c, n ? 'M0 0V-34M0-12L-8-19M0-12L8-19M0-22L-7-29M0-22L7-29M-5-8L5-8' : 'M0 0V-35M0-16L-10-24M0-16L10-24M0-27L-5-32M0-27L5-32M0-8L-6-13M0-8L6-13', ink, wide); c.restore(); } })),
  snowman: () => [sprite(90, (c) => { line(c, 'M-22 40C-34 22-18 6 0 7 20 6 32 24 22 40z', '#5f86ad', 2, '#fdfdff'); line(c, 'M-14 6C-20-10-8-18 0-18 10-18 18-9 14 6 6 12-7 12-14 6z', '#5f86ad', 2, '#fdfdff'); line(c, 'M-13-17L-11-38 10-38 13-17M-19-16C-8-20 8-20 20-16', '#2b2f4a', 2.2, '#2b2f4a'); line(c, 'M-11-23C-4-25 5-25 11-23', '#d8455a', 4); line(c, 'M1-4L15-1 1 2z', '#a8541a', 1.3, '#ef8a3a'); line(c, 'M-6-8v.1M6-8v.1M0 18v.1M1 27v.1', '#2b2f4a', 4.4); line(c, 'M-14 8C-5 13 6 13 14 8M9 11L14 25', '#d8455a', 6); line(c, 'M-24 20L-40 8M-35 12l-1-8M24 20L40 10M36 12l5 5', '#6b4931', 2.4); })],
  pine: () => [sprite(90, (c) => { line(c, 'M-4 44v-10h8v10z', '#3a2415', 1.6, '#7a5230'); for (const [y, w] of [[36, 27], [18, 22], [1, 16]]) { line(c, `M0 ${y - 32}C${w * 0.3} ${y - 16} ${w * 0.8} ${y - 6} ${w} ${y} ${w * 0.4} ${y + 4} ${-w * 0.4} ${y + 4} ${-w} ${y} ${-w * 0.8} ${y - 6} ${-w * 0.3} ${y - 16} 0 ${y - 32}z`, '#234034', 2, '#4f7f66'); line(c, `M${-w * 0.85} ${y - 3}C${-w * 0.5} ${y - 9} ${-w * 0.2} ${y - 3} 0 ${y - 7} ${w * 0.3} ${y - 2} ${w * 0.5} ${y - 9} ${w * 0.85} ${y - 3}`, '#fdfdff', 5); } })],
  frost: () => [sprite(420, (c) => { c.translate(-205, -205); const grow = (x: number, y: number, way: number, long: number, deep: number) => { if (long < 7) return; const x2 = x + Math.cos(way) * long, y2 = y + Math.sin(way) * long; line(c, `M${x} ${y}Q${(x + x2) / 2 + long * 0.08} ${(y + y2) / 2 - long * 0.08} ${x2} ${y2}`, deep ? '#ffffffd9' : '#ffffff', 0.7 + long / 60); for (let i = 1; i < 6; i++) { const at = i / 6, l = long * 0.42 * (1.15 - at); for (const side of [-0.75, 0.75]) grow(x + (x2 - x) * at, y + (y2 - y) * at, way + side, l * 0.9, deep + 1); } }; [[0.12, 300], [0.45, 250], [0.8, 330], [1.15, 240], [1.46, 310]].forEach(([w, l]) => grow(0, 0, w, l, 0)); })],
  blossom: () => ['#f9cdd6', '#fde4e8', '#f3a9b8'].map((f) => sprite(48, (c) => { for (let i = 0; i < 5; i++) { c.save(); c.rotate((i * Math.PI * 2) / 5 + 0.1); line(c, 'M0-2C-10-6-9-19-3-20L0-17 3-20C9-19 10-6 0-2z', '#b4596f', 1.4, f); line(c, 'M0-5V-11', '#d0617c', 1.2); c.restore(); } line(c, 'M0-3a3 3 0 1 0 .1 0z', '#a8541a', 1.1, '#f7c948'); })),
  boughs: () => (['petal', 'leaf'] as const).map((kind, n) => sprite(460, (c) => { // a branch that hangs in from the top right
    const wood = n ? '#4b2a17' : '#5b3a30', twigs = ['M235-215C150-190 90-170 40-120 0-82-50-70-120-62', 'M120-182C100-130 96-90 60-30', 'M40-120C20-60 10-30-30 10', 'M-20-86C-60-110-90-116-130-112', 'M170-198C165-150 170-110 150-60'];
    twigs.forEach((d, i) => { line(c, d, '#24140d', i ? 6.5 : 12); line(c, d, wood, i ? 3.6 : 8.5); });
    const at = [[-120, -62], [-92, -70], [-56, -72], [-128, -112], [-88, -114], [-34, -86], [60, -30], [78, -62], [92, -100], [-30, 10], [-8, -30], [18, -66], [150, -60], [164, -104], [166, -146], [40, -118], [104, -166], [2, -98], [-66, -92], [132, -186]], set = drawings()[n ? 'leaf' : 'blossom'];
    at.forEach(([x, y], i) => { c.save(); c.translate(x + 5 * Math.sin(i * 3), y + 6 * Math.cos(i * 5)); c.rotate(i * 1.9); const q = n ? 44 + 10 * Math.sin(i) : 38 + 10 * Math.sin(i * 2); c.drawImage(set[(i * 3) % set.length], -q / 2, -q / 2, q, q); c.restore(); });
  })),
  lantern: () => [sprite(240, (c) => { const s = c.createRadialGradient(0, 14, 4, 0, 14, 118); s.addColorStop(0, '#ffe9a0f2'); s.addColorStop(0.25, '#ffc95c99'); s.addColorStop(1, '#ffb04a00'); c.fillStyle = s; c.fillRect(-120, -120, 240, 240); line(c, 'M0-120V-46M-14-34C-14-52 14-52 14-34', '#2b2118', 3); line(c, 'M-24-32L24-32 17-46-17-46z', '#2b2118', 2.4, '#5b4632'); line(c, 'M-22-30L22-30 28 48-28 48z', '#2b2118', 2.8, '#ffe39ab3'); line(c, 'M0 40C-13 30-7 14 0 2 8 14 13 30 0 40z', '#c9621b', 1.6, '#ffb73d'); line(c, 'M0 38C-5 32-3 25 0 19 4 25 5 32 0 38z', '#0000', 0, '#fff6cf'); line(c, 'M-31 48L31 48 27 60-27 60z', '#2b2118', 2.4, '#5b4632'); line(c, 'M-8-30L-10 48M9-30L11 48', '#2b2118', 1.8); })],
  moon: () => [sprite(300, (c) => { const s = c.createRadialGradient(0, 0, 40, 0, 0, 148); s.addColorStop(0, '#fff3c4b3'); s.addColorStop(0.35, '#e8dcff59'); s.addColorStop(1, '#b9b4ff00'); c.fillStyle = s; c.fillRect(-150, -150, 300, 300); const f = c.createLinearGradient(-50, 40, 50, -40); f.addColorStop(0, '#fff8d8'); f.addColorStop(1, '#f3d489'); const d = new Path2D('M18-62C-26-60-58-32-60 4-60 42-28 66 8 62 34 60 52 44 60 24 34 40-2 32-12 2-20-26-6-50 18-62z'); c.fillStyle = f; c.fill(d); c.strokeStyle = '#8a6a2c'; c.lineWidth = 2.6; c.stroke(d); line(c, 'M-42 0a6 6 0 1 0 .1 0zM-24 34a8 7 0 1 0 .1 0zM-30-26a4 4 0 1 0 .1 0z', '#c99f4e', 1.4, '#ecc97a'); line(c, 'M-20 8C-17 12-13 13-9 11M-14 22C-9 27-3 28 3 26', '#8a6a2c', 2.4); })],
};
const drawn: Record<string, HTMLCanvasElement[]> = {};
/** Each drawing is made the first time a weather asks for it. */
const shelf = new Proxy(drawn, { get: (o, k: string) => (o[k] ??= recipes[k]()) }), drawings = () => shelf;
/** A heap of round puffs with one ink line around them all. */
function cloud(c: CanvasRenderingContext2D, top: string, low: string, ink: string, n: number) {
  const puffs = [[-92, 26, 40], [-52, -4, 48], [-4, -26 + 5 * n, 58], [50, -8, 50], [94, 22, 42], [26, 30, 44], [-34, 32, 42]].map(([x, y, q], i) => [x + 7 * Math.sin(n * 5 + i), y, q + 6 * Math.sin(n * 3 + i * 2)]), fill = c.createLinearGradient(0, -80, 0, 72); fill.addColorStop(0, top); fill.addColorStop(0.45, top); fill.addColorStop(1, low);
  const ring = (x: number, y: number, q: number) => { c.beginPath(); c.arc(x, y, q, 0, 7); };
  c.strokeStyle = ink; c.lineWidth = 5; for (const [x, y, q] of puffs) { ring(x, y, q); c.stroke(); } c.fillStyle = fill; for (const [x, y, q] of puffs) { ring(x, y, q); c.fill(); }
  c.lineCap = 'round'; c.lineWidth = 2; c.globalAlpha = 0.45; for (const [x, y, q] of puffs.slice(0, 5)) { c.beginPath(); c.arc(x, y, q - 11, 3.5, 4.7); c.stroke(); } c.globalAlpha = 1;
}
/** Soft beams in one colour. */
function fan(c: CanvasRenderingContext2D, tint: string, n: number, thin: number, seed: number) {
  if (!c.createConicGradient) return; // older browsers keep the glow without the beams
  const f = c.createConicGradient(0.4 + seed, 0, 0); f.addColorStop(0, `rgba(${tint},0)`);
  for (let i = 0; i < n; i++) { const mid = (i + 0.5 + 0.28 * Math.sin(i * 7.3 + seed)) / n, half = thin * (0.35 + 0.6 * Math.abs(Math.sin(i * 3.7 + seed))) * 0.62, see = 0.28 + 0.34 * Math.abs(Math.sin(i * 5.1)); for (const [at, v] of [[-half, 0], [-half * 0.45, see * 0.55], [0, see], [half * 0.45, see * 0.55], [half, 0]]) f.addColorStop(Math.min(1, Math.max(0, mid + at)), `rgba(${tint},${v})`); }
  f.addColorStop(1, `rgba(${tint},0)`); c.fillStyle = f; c.fillRect(-256, -256, 512, 512);
  const fade = c.createRadialGradient(0, 0, 0, 0, 0, 256); fade.addColorStop(0, '#000'); fade.addColorStop(0.4, '#000b'); fade.addColorStop(0.75, '#0004'); fade.addColorStop(1, '#0000'); c.globalCompositeOperation = 'destination-in'; c.fillStyle = fade; c.fillRect(-256, -256, 512, 512);
}
const put = (s: HTMLCanvasElement, x: number, y: number, size: number, turn = 0, see = 1, flat = 1) => { g.save(); g.globalAlpha = see; g.translate(x, y); if (turn) g.rotate(turn); if (flat !== 1) g.scale(1, flat); g.drawImage(s, -size / 2, -size / 2, size, size); g.restore(); };

type Scene = (t: number, dt: number) => void;
const many = <T>(per: number, most: number, f: () => T) => Array.from({ length: Math.min(most, Math.round((W * H) / per)) }, f);

/** Things that have already landed along the bottom, painted once. */
function carpet(a: HTMLCanvasElement[], each: number, small: number, big: number, deep: number) {
  const c = document.createElement('canvas'); c.width = W; c.height = deep + 40; const x = c.getContext('2d')!;
  for (let i = 0; i < W / each; i++) { const at = rand(-20, W + 20), edge = Math.abs(at / W - 0.5) * 2, q = rand(small, big); x.save(); x.translate(at, c.height + 6 - rand(0, deep * (0.25 + 0.75 * edge ** 2))); x.rotate(rand(0, 6)); x.scale(1, rand(0.6, 1)); x.drawImage(any(a), -q / 2, -q / 2, q, q); x.restore(); }
  return c;
}
function falling(kind: 'leaf' | 'petal'): Scene {
  const a = drawings()[kind], leaf = kind === 'leaf', whole = leaf ? [] : drawings().blossom, small = W < 700;
  const born = (above = false) => { const near = Math.random() ** 2, bloom = !leaf && Math.random() < 0.16; return { s: bloom ? any(whole) : any(a), x: rand(-60, W), y: above ? rand(-160, -30) : rand(-60, H), size: (leaf ? 22 + near * (small ? 26 : 44) : bloom ? rand(20, 34) : 13 + near * 20), fall: (leaf ? 34 : 22) + near * 46, blow: (leaf ? 34 : 14) + near * 52, turn: rand(0, 6), spin: rand(-1.6, 1.6), sway: rand(0, 6), roll: bloom ? 0 : rand(1.2, 2.6) }; };
  const all = many(leaf ? 34000 : 21000, leaf ? 48 : 64, born), gusts = Array.from({ length: leaf ? 3 : 2 }, (_, i) => ({ x: rand(0, W), y: rand(0.1, 0.8) * H, at: -i * 1.7 }));
  const floor = carpet(leaf ? a : [...a, ...whole], leaf ? 13 : 8, leaf ? 24 : 13, leaf ? 44 : 24, small ? 22 : 40), gold = many(60000, 22, () => ({ x: rand(0, W), y: rand(0, H), size: rand(4, 11), go: rand(6, 16), sway: rand(0, 6) }));
  return (t, dt) => {
    const gust = 1 + 0.9 * Math.max(0, Math.sin(t * 0.55)) ** 2;
    for (const p of gold) { p.y -= p.go * dt; p.x += (8 * gust + Math.sin(t + p.sway) * 10) * dt; if (p.y < -12 || p.x > W + 12) { p.y = rand(0.3, 1.05) * H; p.x = rand(-0.1, 1) * W; } put(drawings().gold[0], p.x, p.y, p.size, 0, 0.25 + 0.5 * Math.abs(Math.sin(t * 0.9 + p.sway))); }
    for (const p of gusts) { // a curl of wind, drawn in one stroke
      p.at += dt * 0.55; if (p.at > 1.7) { p.at = rand(-3, -0.5); p.x = rand(-80, W * 0.7); p.y = rand(0.1, 0.85) * H; }
      if (p.at > 0) { const l = 330; g.save(); g.translate(p.x, p.y); g.setLineDash([l, 900]); g.lineDashOffset = l - p.at * 720; g.globalAlpha = 0.45 * Math.min(1, (1.7 - p.at) * 2); const d = 'M0 20C60 4 120 30 190 14 250 0 236-38 208-30 188-22 200 0 226-2 270-6 300 6 340 0'; line(g, d, '#fffaf0', 4.4); line(g, d, leaf ? '#a8743f' : '#c97f95', 2); g.restore(); }
    }
    for (const p of all) {
      p.x += (p.blow * gust + Math.sin(t * 1.3 + p.sway) * 26) * dt; p.y += p.fall * dt * (1 + 0.45 * Math.sin(t * 2 + p.sway)); p.turn += p.spin * dt;
      if (p.y > H + 40 || p.x > W + 60) { Object.assign(p, born(true)); if (Math.random() < 0.4) { p.x = -40; p.y = rand(0, H * 0.7); } }
      put(p.s, p.x, p.y, p.size, p.turn, 0.95, p.roll ? 0.35 + 0.65 * Math.abs(Math.cos(t * p.roll + p.sway)) : 0.86);
    }
    g.drawImage(floor, 0, H - floor.height);
  };
}
function snowing(): Scene {
  const a = drawings(), born = () => { const near = Math.random(), star = near > 0.93; return { s: star ? any(a.crystal) : near > 0.6 ? any([a.flake[0], a.flake[2]]) : a.flake[1], x: rand(0, W), y: rand(-H, H), size: star ? rand(30, W < 700 ? 38 : 54) : 7 + near * 17, fall: star ? rand(26, 40) : 20 + near * 48, sway: rand(0, 6), turn: rand(0, 6), spin: rand(-0.7, 0.7) * (star ? 0.5 : 1), see: star ? 0.95 : 0.5 + near * 0.45 }; };
  const all = many(9500, 150, born), step = 12, most = Math.min(36, H * 0.045), small = W < 700, heap = Array.from({ length: Math.ceil(W / step) + 2 }, (_, i) => most * (0.42 + 0.2 * Math.sin(i * 0.13) + 0.1 * Math.sin(i * 0.41)));
  const glints = many(110000, 9, () => ({ x: rand(0, W), y: rand(0, H), size: rand(14, 30), at: rand(-4, 0) })), size = small ? 56 : 84, stand = small ? [['pine', 0.93, 0.8], ['snowman', 0.8, 0.8]] as const : [['pine', 0.035, 1.25], ['pine', 0.085, 0.85], ['snowman', 0.15, 0.95], ['pine', 0.93, 1.05]] as const;
  const snow = g.createLinearGradient(0, H - 40, 0, H); snow.addColorStop(0, '#ffffff'); snow.addColorStop(1, '#cfe0f0');
  return (t, dt) => {
    const wind = 14 * Math.sin(t * 0.21) + 8 * Math.sin(t * 0.53);
    for (const [name, at, k] of stand) put(a[name][0], at * W, H - (heap[Math.round((at * W) / step)] ?? 0) - size * k * 0.44, size * k);
    for (const p of all) {
      p.y += p.fall * dt; p.x += (Math.sin(t * 0.8 + p.sway) * 18 + wind) * dt; p.turn += p.spin * dt; if (p.x < -30) p.x = W + 25; if (p.x > W + 30) p.x = -25;
      const i = Math.round(p.x / step);
      if (p.y > H - (heap[i] ?? 0)) { for (let k = -3; k <= 3; k++) if (heap[i + k] !== undefined && heap[i + k] < most) heap[i + k] += (Math.min(26, p.size) / 26) * (1 - Math.abs(k) / 4); p.y = rand(-60, -20); p.x = rand(0, W); }
      put(p.s, p.x, p.y, p.size, p.turn, p.see);
    }
    for (const p of glints) { p.at += dt * 0.8; if (p.at > 1) { p.at = rand(-4, -0.5); p.x = rand(0, W); p.y = Math.random() < 0.4 ? H - rand(2, 26) : rand(0, H); } if (p.at > 0) put(a.star[0], p.x, p.y, p.size, 0.3 * p.at, Math.sin(p.at * Math.PI)); }
    // It settles along the bottom.
    g.beginPath(); g.moveTo(-5, H + 5); heap.forEach((h, i) => g.lineTo(i * step, H - ((heap[i - 1] ?? h) + h + (heap[i + 1] ?? h)) / 3 - 1.4 * Math.sin(i * 0.9))); g.lineTo(W + 5, H + 5); g.fillStyle = snow; g.fill(); g.strokeStyle = '#7f9dbb'; g.lineWidth = 1.8; g.stroke();
  };
}
function raining(storm: boolean): Scene {
  const a = drawings(), small = W < 700, pool = small ? 16 : 26, born = () => { const near = Math.random(); return { x: rand(-80, W + 60), y: rand(-H, H), long: 11 + near * 22, fall: 520 + near * 460, see: 0.26 + near * 0.4, end: near > 0.55 ? H - rand(2, pool) : rand(0.35, 1) * H }; };
  const all = many(storm ? 8600 : 12500, storm ? 180 : 125, born), rings: { x: number; y: number; age: number }[] = [], lean = storm ? -0.34 : -0.14;
  // Drops that sit on the window, then let go and run.
  const beads = many(52000, 24, () => ({ x: rand(0, W), y: rand(0, H - 60), size: rand(9, small ? 22 : 30), wait: rand(1, 14), go: 0, from: 0 })), boat = { x: rand(0.1, 0.5) * W }, water = g.createLinearGradient(0, H - pool, 0, H); water.addColorStop(0, '#9cc3dcb3'); water.addColorStop(1, '#4b7fb3d9');
  let next = rand(2, 4), flash = 0, bolts: string[] = [];
  const strike = () => {
    bolts = []; let x = rand(0.12, 0.88) * W, y = -5, d = `M${x} ${y}`; const low = H * rand(0.38, 0.62);
    while (y < low) { x += rand(-36, 32); y += rand(20, 44); d += `L${x.toFixed(0)} ${y.toFixed(0)}`; if (Math.random() < 0.3) { let u = x, v = y, e = `M${u} ${v}`; const way = Math.random() < 0.5 ? -1 : 1; for (let i = 0; i < 4; i++) { u += way * rand(12, 34); v += rand(10, 30); e += `L${u.toFixed(0)} ${v.toFixed(0)}`; } bolts.push(e); } }
    bolts.unshift(d);
  };
  return (t, dt) => {
    if (storm) {
      next -= dt;
      if (next < 0) { next = rand(8, 15); flash = 1; strike(); light?.parts[0].animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)', offset: 0.15 }, { filter: 'brightness(1)' }], { duration: 1000 }); } // one soft flash, never a flicker, and seconds apart
      if (flash > 0) { flash = Math.max(0, flash - dt * 0.95); g.globalAlpha = 0.17 * flash; g.fillStyle = '#efeaff'; g.fillRect(0, 0, W, H); const see = Math.min(1, flash * 1.5); bolts.forEach((d, i) => { const k = i ? 0.5 : 1; g.globalAlpha = 0.22 * see; line(g, d, '#a58cff', 22 * k); g.globalAlpha = 0.5 * see; line(g, d, '#7a63d8', 9 * k); g.globalAlpha = see; line(g, d, '#ffe58a', 4.4 * k); line(g, d, '#fffdf0', 1.8 * k); }); g.globalAlpha = 1; }
    }
    g.lineCap = 'round';
    for (const p of all) {
      p.y += p.fall * dt; p.x += p.fall * lean * dt;
      if (p.y > p.end) { if (rings.length < 54) rings.push({ x: p.x, y: p.end, age: 0 }); Object.assign(p, born(), { y: rand(-120, -20), x: rand(-20, W + 260) }); }
      g.strokeStyle = p.long > 22 ? '#3f6f9e' : '#6c9cc6'; g.globalAlpha = p.see; g.lineWidth = 1 + p.long / 17; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.long * lean, p.y - p.long); g.stroke();
    }
    for (const b of beads) {
      b.wait -= dt;
      if (b.wait < 0) { if (!b.go) b.from = b.y; b.go = Math.min(230, b.go + 150 * dt * (0.4 + Math.abs(Math.sin(t * 3 + b.x)))); b.y += b.go * dt; g.globalAlpha = 0.3; g.strokeStyle = '#8fb6d4'; g.lineWidth = b.size * 0.2; g.beginPath(); g.moveTo(b.x, Math.max(b.from, b.y - 130)); g.lineTo(b.x, b.y - b.size * 0.3); g.stroke(); }
      if (b.y > H - pool) { if (rings.length < 60) rings.push({ x: b.x, y: H - pool * 0.6, age: 0 }); b.y = rand(0.02, 0.7) * H; b.x = rand(0, W); b.go = 0; b.wait = rand(3, 15); b.size = rand(9, small ? 22 : 30); }
      put(a.bead[0], b.x, b.y, b.size, 0, 0.95, b.go ? 1.2 : 1);
    }
    // A puddle, with a paper boat out on it.
    const wave = (x: number) => H - pool + 2.6 * Math.sin(x * 0.021 + t * 1.5) + 1.6 * Math.sin(x * 0.047 - t * 1.1);
    boat.x += (storm ? 26 : 13) * dt; if (boat.x > W + 60) boat.x = -60; const bob = wave(boat.x), q = small ? 42 : 66; put(a.boat[0], boat.x, bob - q * 0.2, q, Math.sin(t * 1.3) * (storm ? 0.2 : 0.09));
    g.globalAlpha = 0.85; g.beginPath(); g.moveTo(-5, H + 5); for (let x = -5; x <= W + 24; x += 24) g.lineTo(x, wave(x)); g.lineTo(W + 24, H + 5); g.fillStyle = water; g.fill(); g.strokeStyle = '#3f6f9e'; g.lineWidth = 1.8; g.stroke();
    g.lineWidth = 1.5;
    for (let i = rings.length; i--;) {
      const r = rings[i]; r.age += dt * 2.3; if (r.age > 1) { rings.splice(i, 1); continue; }
      const wet = r.y > H - pool - 4; g.strokeStyle = wet ? '#ffffff' : '#4b7fb3'; g.globalAlpha = (wet ? 0.85 : 0.5) * (1 - r.age); g.beginPath(); g.ellipse(r.x, r.y, 2 + (wet ? 15 : 9) * r.age, 1 + (wet ? 4 : 3.4) * r.age, 0, 0, 7); g.stroke();
      if (r.age < 0.55) { g.beginPath(); g.moveTo(r.x - 3, r.y - 2); g.lineTo(r.x - 5 - 6 * r.age, r.y - 5 - 9 * r.age); g.moveTo(r.x + 3, r.y - 2); g.lineTo(r.x + 5 + 6 * r.age, r.y - 6 - 7 * r.age); g.stroke(); }
    }
    g.globalAlpha = 1;
  };
}
/** Clouds and fog are mostly in the layer behind the book. Here, birds cross now and then, and soft specks hang in the air. */
function drifting(kind: 'fog' | 'cloud'): Scene {
  const fog = kind === 'fog', a = drawings(), flock = { x: 0, y: 0, go: 0, wait: 0.5 }, birds = Array.from({ length: fog ? 3 : 6 }, (_, i) => ({ x: -Math.ceil(i / 2) * 34 - rand(0, 8), y: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 17 + rand(-4, 4), beat: rand(5, 7), size: rand(0.8, 1.2) }));
  // On a phone the book hides the clouds behind it, so a few small ones float across the page.
  const puffs = fog || W >= 768 ? [] : [0.12, 0.5, 0.86].map((at, i) => ({ s: a.cloudy[i % 2], x: at * W, y: [0.2, 0.52, 0.8][i] * H, size: rand(88, 124), go: rand(5, 11), sway: rand(0, 6) }));
  const specks = many(fog ? 52000 : 70000, 22, () => ({ x: rand(0, W), y: rand(0, H), size: rand(4, 12), go: rand(4, 11), sway: rand(0, 6) }));
  return (t, dt) => {
    for (const p of specks) { p.x += p.go * dt; p.y += Math.sin(t * 0.5 + p.sway) * 5 * dt; if (p.x > W + 10) { p.x = -10; p.y = rand(0, H); } put(fog ? a.mist[0] : a.gold[0], p.x, p.y, fog ? p.size * 3 : p.size, 0, 0.3 + 0.35 * Math.sin(t * 0.7 + p.sway)); }
    for (const p of puffs) { p.x += p.go * dt; if (p.x > W + p.size / 2) { p.x = -p.size / 2; p.y = rand(0.12, 0.85) * H; } put(p.s, p.x, p.y + 4 * Math.sin(t * 0.6 + p.sway), p.size, 0, 0.78); }
    if (flock.go) flock.x += flock.go * dt; else if ((flock.wait -= dt) < 0) { flock.go = rand(48, 70); flock.x = -30; flock.y = rand(0.12, 0.55) * H; }
    if (flock.x > W + 150) { flock.go = 0; flock.wait = rand(4, 11); }
    if (flock.go) for (const b of birds) { const up = Math.sin(t * b.beat * (0.6 + 0.4 * Math.sin(t * 0.4 + b.x))) * 6, x = flock.x + b.x, y = flock.y + b.y + 14 * Math.sin(flock.x * 0.006 + b.x * 0.01), k = b.size; g.globalAlpha = fog ? 0.5 : 0.85; line(g, `M${x - 13 * k} ${y - up * k}Q${x - 6 * k} ${y - (up * 0.6 + 5) * k} ${x} ${y}Q${x + 6 * k} ${y - (up * 0.6 + 5) * k} ${x + 13 * k} ${y - up * k}`, '#2b2f4a', 2.4 * k); }
    g.globalAlpha = 1;
  };
}
/** Each weather's own light. The strong part lies on the desk behind the book, with only a faint tint over the paper so
    writing stays dark. It is painted once and moved by CSS, which costs next to nothing. */
const setting: Record<Weather, { back: [string, number, string][]; over?: [string, number, string][] }> = {
  sun: { back: [['rays', 0, 'beams'], ['rays', 1, 'beams back'], ['sunburst', 0, 'burst'], ['sundisc', 0, 'disc']], over: [['rays', 0, 'beams'], ['rays', 1, 'beams back']] },
  cloud: { back: [['fansilver', 0, 'beams'], ['cloudy', 2, 'cloud c1'], ['cloudy', 1, 'cloud c2'], ['cloudy', 0, 'cloud c3'], ['cloudy', 1, 'cloud c4'], ['cloudy', 0, 'cloud c5'], ['cloudy', 0, 'cloud c6']], over: [['shade', 0, 'veil v1'], ['shade', 0, 'veil v2']] },
  rain: { back: [['cloudy', 2, 'cloud c1'], ['cloudy', 2, 'cloud c2'], ['cloudy', 0, 'cloud c3'], ['cloudy', 2, 'cloud c4'], ['cloudy', 2, 'cloud c5']] },
  storm: { back: [['cloudy', 3, 'cloud c1'], ['cloudy', 3, 'cloud c2'], ['cloudy', 2, 'cloud c3'], ['cloudy', 3, 'cloud c4'], ['cloudy', 3, 'cloud c5'], ['cloudy', 3, 'cloud c6']] },
  snow: { back: [['frost', 0, 'frost f1'], ['frost', 0, 'frost f2'], ['frost', 0, 'frost f3'], ['frost', 0, 'frost f4']] },
  wind: { back: [['fanamber', 0, 'beams'], ['boughs', 1, 'bough']], over: [['fanamber', 0, 'beams']] },
  fog: { back: [['lantern', 0, 'lantern'], ['mist', 0, 'veil v1'], ['mist', 0, 'veil v2'], ['mist', 0, 'veil v3']], over: [['mist', 0, 'veil v1'], ['mist', 0, 'veil v2'], ['mist', 0, 'veil v3'], ['mist', 0, 'veil v4']] },
  moon: { back: [['moon', 0, 'moon']] },
  petals: { back: [['fanrose', 0, 'beams'], ['boughs', 0, 'bough']], over: [['fanrose', 0, 'beams']] },
};
let light: { is: Weather; parts: HTMLElement[] } | null = null;
function shine(w: Weather | null) {
  if (light && light.is !== w) { light.parts.forEach((l) => l.remove()); light = null; }
  if (!w) return;
  if (!light) {
    const a = drawings(), copy = ([name, n, as]: [string, number, string]) => { const c = a[name][n], k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d')!.drawImage(c, 0, 0); k.className = as; return k; };
    light = { is: w, parts: [setting[w].back, setting[w].over ?? []].map((list, i) => { const d = document.createElement('div'); d.className = `skylight in-${w}${i ? ' over' : ''}`; d.setAttribute('aria-hidden', 'true'); d.append(...list.map(copy)); return d; }) };
  }
  light.parts.forEach((l) => { if (l.parentNode !== document.body) document.body.append(l); });
}
/** Golden hour: bubbles of light, gold dust, glints and butterflies in the sun. */
function sunny(): Scene {
  const a = drawings();
  const bubbles = many(95000, 13, () => ({ s: any(a.bokeh), x: rand(0, W), y: rand(0, H), size: rand(38, W < 700 ? 100 : 170), go: rand(3, 10), sway: rand(0, 6), see: rand(0.35, 0.8) }));
  const dust = many(24000, 58, () => ({ x: rand(0, W), y: rand(0, H), size: rand(5, 15), go: rand(6, 20), sway: rand(0, 6) }));
  const glints = many(90000, 14, () => ({ x: rand(0, W), y: rand(0, H), size: rand(26, 62), at: rand(-5, 0), pace: rand(0.5, 0.95) }));
  const flies = Array.from({ length: W < 700 ? 2 : 3 }, (_, i) => ({ s: a.wing[i % a.wing.length], x: rand(0.1, 0.9) * W, y: rand(0.25, 0.85) * H, way: rand(0, 6), size: rand(20, 30), beat: rand(7, 10), sway: rand(0, 6) }));
  return (t, dt) => {
    for (const p of bubbles) { p.y -= p.go * dt; p.x += Math.sin(t * 0.22 + p.sway) * 7 * dt; if (p.y < -p.size) { p.y = H + p.size; p.x = rand(0, W); } put(p.s, p.x, p.y, p.size * (1 + 0.05 * Math.sin(t * 0.5 + p.sway)), 0, p.see * (0.6 + 0.4 * Math.sin(t * 0.45 + p.sway))); }
    for (const p of dust) { p.y -= p.go * dt; p.x += Math.sin(t * 0.6 + p.sway) * 12 * dt; if (p.y < -20) { p.y = H + 15; p.x = rand(0, W); } put(a.gold[0], p.x, p.y, p.size, 0, 0.3 + 0.65 * Math.abs(Math.sin(t * 0.9 + p.sway))); }
    for (const p of glints) { // each one flares, turns a little, and fades somewhere new
      p.at += dt * p.pace; if (p.at > 1) { p.at = rand(-3.5, -0.4); p.x = rand(0, W); p.y = rand(0, H); p.size = rand(26, 62); }
      if (p.at > 0) { const up = Math.sin(p.at * Math.PI) ** 1.6; put(a.glint[0], p.x, p.y, p.size * (0.35 + 0.65 * up), 0.25 * p.at, up); }
    }
    for (const f of flies) {
      f.way += (Math.sin(t * 0.7 + f.sway) * 0.9 + Math.sin(t * 1.9 + f.sway * 2) * 0.7) * dt;
      f.x += Math.cos(f.way) * 46 * dt; f.y += (Math.sin(f.way) * 34 + Math.sin(t * f.beat) * 16) * dt;
      if (f.x < -40) f.x = W + 35; if (f.x > W + 40) f.x = -35; if (f.y < 40) f.y += 40 * dt; if (f.y > H + 30) f.y = H + 25;
      const open = 0.25 + 0.75 * Math.abs(Math.sin(t * f.beat * 0.5 + f.sway));
      g.save(); g.translate(f.x, f.y); g.rotate(0.35 * Math.cos(f.way)); for (const side of [1, -1]) { g.save(); g.scale(side * open, 1); g.drawImage(f.s, -f.size * 1.5, -f.size * 1.5, f.size * 3, f.size * 3); g.restore(); }
      line(g, 'M0-7C.6-2 .6 4 0 9M0-7C-1-11-3-13-6-14M0-7C1-11 3-13 6-14', '#5a3418', 1.8); g.restore();
    }
  };
}
function fireflies(): Scene {
  const a = drawings(), small = W < 700, flies = many(32000, 38, () => ({ x: rand(0, W), y: rand(0.12, 1) * H, a: rand(0, 6), b: rand(0, 6), size: rand(26, small ? 44 : 62), tail: [] as number[] })), stars = many(20000, 54, () => ({ x: rand(0, W), y: rand(0, 1) ** 2 * 0.5 * H, size: rand(7, 20), at: rand(0, 6), pace: rand(0.5, 1.3) }));
  const fall = { x: 0, y: 0, at: -1.5, long: 0 };
  return (t, dt) => {
    for (const s of stars) put(a.star[0], s.x, s.y, s.size * (0.8 + 0.25 * Math.sin(t * s.pace + s.at)), 0.2, 0.25 + 0.7 * Math.abs(Math.sin(t * 0.7 * s.pace + s.at)));
    fall.at += dt * 0.9; // a shooting star every few seconds
    if (fall.at > 1) { fall.at = rand(-6, -3); fall.x = rand(0.25, 1) * W; fall.y = rand(0.02, 0.3) * H; fall.long = rand(180, 340); }
    if (fall.at > 0) {
      const go = 1 - (1 - fall.at) ** 2, x = fall.x - go * fall.long * 1.5, y = fall.y + go * fall.long * 0.62, k = Math.sin(fall.at * Math.PI), tx = x + 150 * k, ty = y - 62 * k, trail = g.createLinearGradient(x, y, tx, ty); trail.addColorStop(0, '#fff6cf'); trail.addColorStop(0.3, '#ffe08ab3'); trail.addColorStop(1, '#ffe08a00');
      g.globalAlpha = k; g.strokeStyle = trail; g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.globalAlpha = 1; put(a.glint[0], x, y, 46, t, k);
    }
    for (const f of flies) {
      f.x = (f.x + (26 * Math.sin(t * 0.5 + f.a) + 14 * Math.cos(t * 0.9 + f.b)) * dt + W) % W; f.y += 20 * Math.cos(t * 0.6 + f.b) * dt;
      const on = Math.max(0.06, Math.sin(t * 1.3 + f.a * 2)) ** 1.4; f.tail.push(f.x, f.y); if (f.tail.length > 28) f.tail.splice(0, 2);
      for (let i = 0; i < f.tail.length - 8; i += 6) put(a.gold[0], f.tail[i], f.tail[i + 1], 3 + i * 0.22, 0, on * 0.02 * i);
      put(a.glow[0], f.x, f.y, f.size, 0, on);
    }
  };
}
const scenes: Record<Weather, () => Scene> = { sun: sunny, cloud: () => drifting('cloud'), rain: () => raining(false), storm: () => raining(true), snow: snowing, wind: () => falling('leaf'), fog: () => drifting('fog'), moon: fireflies, petals: () => falling('petal') };

let scene: Scene | null = null, showing: Weather | null = null, running = false, last = 0, clock = 0;
/** Goes up when the device can't keep up: first a softer picture, then every other frame. */
let ease = 0, slow = 0, skip = false;
function size() {
  const sharp = ease ? 1 : Math.min(devicePixelRatio, 1.5); W = root.clientWidth; H = innerHeight;
  canvas.width = W * sharp; canvas.height = H * sharp; g.setTransform(sharp, 0, 0, sharp, 0, 0);
}
function frame(now: number) {
  if (!scene) { running = false; return; }
  const gentle = W < 700 || (showing !== 'rain' && showing !== 'storm'); // all but rain drifts slowly, and phones have less to spare, so half the frames are plenty
  if (ease > 1 && !gentle && (skip = !skip)) { requestAnimationFrame(frame); return; }
  const gap = last ? now - last : 16, dt = Math.min(0.05, gap / 1000); last = now;
  if (ease < 2 && gap < 400) { slow = Math.max(0, slow + (gap > (gentle ? 48 : 26) ? 1 : -0.5)); if (slow > 24) { slow = 0; ease++; size(); } }
  clock += dt; g.clearRect(0, 0, W, H); scene(clock, dt);
  if (calm.matches) { running = false; return; } // one still picture
  if (gentle) setTimeout(() => requestAnimationFrame(frame), ease > 1 ? 34 : 20); else requestAnimationFrame(frame); // resting in between, rather than waking for nothing
}
function show() {
  const w = today(); root.dataset.weather = w ?? 'none';
  if (w !== showing || (w && calm.matches)) {
    showing = w;
    if (w) { if (!W) size(); scene = scenes[w](); if (!running) { running = true; last = 0; requestAnimationFrame(frame); } } else { scene = null; g.clearRect(0, 0, W, H); }
  }
  shine(w);
  if (canvas.parentNode !== document.body) document.body.append(canvas);
}
let wait = 0;
addEventListener('resize', () => { clearTimeout(wait); wait = window.setTimeout(() => { if (root.clientWidth === W && Math.abs(innerHeight - H) < 120) return; size(); showing = null; show(); }, 150); });

/* ---------- music ---------- */
let playing = read('roughly-music') === 'on';
const music = () => { tune(playing ? today() ?? 'cloud' : null); };
/** Browsers only allow the first start from a click or key. The music button itself decides below, so it is left out. */
const wake = (e: Event) => { if (!playing || (e.target as Element).closest?.('[data-music]')) return; started = true; music(); nudge(); };
let started = false;
addEventListener('pointerup', wake, { capture: true }); addEventListener('keydown', wake, { capture: true });
addEventListener('storage', (e) => { if (e.key === 'roughly-music') { playing = e.newValue === 'on'; label(); if (started || !playing) music(); } }); // switched in another tab

/* ---------- the shelf ---------- */
const $ = <T extends Element>(q: string) => document.querySelector<T>(q);
function label() {
  const w = today(), button = $('[data-weather-open]');
  if (button) { button.setAttribute('aria-label', `Weather: ${w ? weathers[w].name : 'none'}`); button.querySelector('use')?.setAttribute('href', `#${w ?? 'no-weather'}`); }
  const radio = $<HTMLInputElement>(`.weather-box input[value="${picked}"]`); if (radio) radio.checked = true;
  $('[data-music]')?.setAttribute('aria-checked', String(playing));
}
function all() { show(); label(); if (started) music(); }
document.addEventListener('change', (e) => {
  const at = e.target as HTMLInputElement;
  if (at.matches?.('.weather-box input')) { picked = at.value; save('roughly-weather', picked); all(); }
});
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest?.('[data-music]')) return;
  playing = !playing; started = true; save('roughly-music', playing ? 'on' : 'off'); label(); music(); nudge();
});
document.addEventListener('toggle', (e) => {
  const box = e.target as HTMLElement, button = box.matches?.('[data-drop]') && $<HTMLElement>(`[popovertarget="${box.id}"]`);
  if (!button || (e as ToggleEvent).newState !== 'open') return;
  const b = button.getBoundingClientRect(), wide = box.offsetWidth;
  box.style.left = `${Math.max(8, Math.min(root.clientWidth - wide - 8, b.left + b.width / 2 - wide / 2))}px`; box.style.top = `${Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, b.bottom + 14))}px`;
}, { capture: true });
/** The clocks for home and here. Each says its own time zone. */
const clocks = new Map<string, Intl.DateTimeFormat>();
const hands = (zone: string) => clocks.get(zone) ?? clocks.set(zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: true })).get(zone)!;
const strike = () => document.querySelectorAll<HTMLElement>('[data-clock]').forEach((t) => { t.textContent = hands(t.dataset.clock!).format(new Date()); });
setInterval(strike, 10_000); document.addEventListener('astro:after-swap', strike); strike();
document.addEventListener('astro:after-swap', all);
size(); all();
