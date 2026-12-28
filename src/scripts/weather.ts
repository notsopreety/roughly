/** Weather over the pages, drawn by hand on one see-through canvas, with music to match if it is asked for. */
import { isWeather, weathers, type Weather } from '../lib/weathers';

const files = import.meta.glob<string>('../assets/weather/*.mp3', { eager: true, query: '?url', import: 'default' });
const file = (name: string) => files[`../assets/weather/${name}.mp3`];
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
let art: Record<string, HTMLCanvasElement[]> | undefined;
const drawings = () => (art ??= {
  flake: [
    sprite(26, (c) => { for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * Math.PI) / 3 + 0.06 * i); line(c, 'M0 0L.6-9.5M0-5.5L-3-8M.3-5.5L3.3-8.2', '#5f86ad', 3.4); line(c, 'M0 0L.6-9.5M0-5.5L-3-8M.3-5.5L3.3-8.2', '#fff', 1.7); c.restore(); } }),
    sprite(26, (c) => line(c, 'M-4-1c0-6 8-6 8 0 1 6-8 6-8 0z', '#5f86ad99', 1.3, '#fff')),
    sprite(26, (c) => { for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * Math.PI) / 4); line(c, 'M-6 .4L6-.3', '#5f86ad', 3); line(c, 'M-6 .4L6-.3', '#fff', 1.5); c.restore(); } }),
  ],
  leaf: ['#c8642c', '#d99a2b', '#a43a49', '#8a7a34'].flatMap((f) => [
    sprite(40, (c) => { line(c, 'M-13 8C-13-6-2-13 13-12 14 2 5 12-9 9', '#5a2c18', 1.6, f); line(c, 'M-15 12C-8 5 0-2 9-8M-5 3l-1-7M1-2l7 1', '#5a2c18', 1.2); }),
    sprite(40, (c) => { line(c, 'M0 13L0 5-8 8-6 2-14 0-8-4-10-10-4-8 0-15 4-8 10-11 8-4 14-1 6 2 8 8 0 5', '#5a2c18', 1.5, f); line(c, 'M0 14C0 6 0 0 0-8M0 1L-7-2M0 1L7-2', '#5a2c18', 1); }),
  ]),
  petal: ['#f3b7c0', '#f7cfd3', '#eb9fae'].map((f) => sprite(26, (c) => { line(c, 'M0 9C-9 3-8-6-2-9L0-6 3-9C9-5 8 3 0 9z', '#b4596f', 1.2, f); line(c, 'M0 6C-1 2 0-1 0-3', '#b4596f88', 1); })),
  mist: [sprite(300, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 150); s.addColorStop(0, '#f4f1ea'); s.addColorStop(0.5, '#f4f1ea88'); s.addColorStop(1, '#f4f1ea00'); c.fillStyle = s; c.fillRect(-150, -150, 300, 300); })],
  shade: [sprite(300, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 150); s.addColorStop(0, '#2b2f4a'); s.addColorStop(0.55, '#2b2f4a77'); s.addColorStop(1, '#2b2f4a00'); c.fillStyle = s; c.fillRect(-150, -150, 300, 300); })],
  glow: [sprite(60, (c) => { const s = c.createRadialGradient(0, 0, 0, 0, 0, 28); s.addColorStop(0, '#fffbd0'); s.addColorStop(0.14, '#ffe36e'); s.addColorStop(0.3, '#f7c94499'); s.addColorStop(1, '#f7c94400'); c.fillStyle = s; c.fillRect(-30, -30, 60, 60); })],
  star: [sprite(26, (c) => line(c, 'M0-9C1-2 2-1 9 0 2 1 1 2 0 9-1 2-2 1-9 0-2-1-1-2 0-9z', '#b98a1e', 1.1, '#ffe9a0'))],
  puff: [sprite(170, (c) => line(c, 'M-56 24c-24 0-24-30 0-30-2-28 34-32 44-14C2-34 38-28 34-4c26-4 30 26 6 28C10 27-26 27-56 24z', '#5b6d8a', 2.4, '#ffffffd9'))],
});
const put = (s: HTMLCanvasElement, x: number, y: number, size: number, turn = 0, see = 1, flat = 1) => { g.save(); g.globalAlpha = see; g.translate(x, y); if (turn) g.rotate(turn); if (flat !== 1) g.scale(1, flat); g.drawImage(s, -size / 2, -size / 2, size, size); g.restore(); };

type Scene = (t: number, dt: number) => void;
const many = <T>(per: number, most: number, f: () => T) => Array.from({ length: Math.min(most, Math.round((W * H) / per)) }, f);

function falling(kind: 'leaf' | 'petal'): Scene {
  const a = drawings()[kind], leaf = kind === 'leaf';
  const born = (above = false) => ({ s: any(a), x: rand(-60, W), y: above ? rand(-160, -30) : rand(-60, H), size: leaf ? rand(26, 46) : rand(15, 27), fall: leaf ? rand(38, 75) : rand(24, 48), blow: leaf ? rand(30, 85) : rand(12, 40), turn: rand(0, 6), spin: rand(-1.6, 1.6), sway: rand(0, 6), roll: rand(1.2, 2.6) });
  const all = many(leaf ? 42000 : 30000, 46, born), gusts = leaf ? Array.from({ length: 3 }, (_, i) => ({ x: rand(0, W), y: rand(0.1, 0.8) * H, at: -i * 1.7 })) : [];
  return (t, dt) => {
    const gust = 1 + 0.8 * Math.max(0, Math.sin(t * 0.55));
    for (const p of gusts) { // a curl of wind, drawn in one stroke
      p.at += dt * 0.55; if (p.at > 1.7) { p.at = rand(-3, -0.5); p.x = rand(-80, W * 0.7); p.y = rand(0.1, 0.85) * H; }
      if (p.at > 0) { const l = 330; g.save(); g.translate(p.x, p.y); g.setLineDash([l, 900]); g.lineDashOffset = l - p.at * 720; g.globalAlpha = 0.5 * Math.min(1, (1.7 - p.at) * 2); line(g, 'M0 20C60 4 120 30 190 14 250 0 236-38 208-30 188-22 200 0 226-2 270-6 300 6 340 0', '#6d86a3', 2.2); g.restore(); }
    }
    for (const p of all) {
      p.x += (p.blow * gust + Math.sin(t * 1.3 + p.sway) * 26) * dt; p.y += p.fall * dt * (1 + 0.35 * Math.sin(t * 2 + p.sway)); p.turn += p.spin * dt;
      if (p.y > H + 40 || p.x > W + 60) { Object.assign(p, born(true)); if (Math.random() < 0.4) { p.x = -40; p.y = rand(0, H * 0.7); } }
      put(p.s, p.x, p.y, p.size, p.turn, 0.94, 0.35 + 0.65 * Math.abs(Math.cos(t * p.roll + p.sway)));
    }
  };
}
function snowing(): Scene {
  const a = drawings().flake, born = () => { const near = Math.random(); return { s: near > 0.55 ? any([a[0], a[2]]) : a[1], x: rand(0, W), y: rand(-H, H), size: 9 + near * 17, fall: 22 + near * 48, sway: rand(0, 6), turn: rand(0, 6), spin: rand(-0.7, 0.7), see: 0.55 + near * 0.4 }; };
  const all = many(9000, 170, born), step = 12, heap = Array.from({ length: Math.ceil(W / step) + 2 }, () => 0), most = Math.min(34, H * 0.045);
  return (t, dt) => {
    for (const p of all) {
      p.y += p.fall * dt; p.x += (Math.sin(t * 0.8 + p.sway) * 18 + 7 * Math.sin(t * 0.21)) * dt; p.turn += p.spin * dt;
      const i = Math.round(p.x / step);
      if (p.y > H - (heap[i] ?? 0)) { for (let k = -3; k <= 3; k++) if (heap[i + k] !== undefined && heap[i + k] < most) heap[i + k] += (p.size / 26) * (1 - Math.abs(k) / 4); p.y = rand(-60, -20); p.x = rand(0, W); }
      put(p.s, p.x, p.y, p.size, p.turn, p.see);
    }
    // It settles along the bottom.
    g.beginPath(); g.moveTo(-5, H + 5); heap.forEach((h, i) => g.lineTo(i * step, H - ((heap[i - 1] ?? h) + h + (heap[i + 1] ?? h)) / 3 - 1.4 * Math.sin(i * 0.9))); g.lineTo(W + 5, H + 5); g.fillStyle = '#fdfdff'; g.fill(); g.strokeStyle = '#7f9dbb'; g.lineWidth = 1.6; g.stroke();
  };
}
function raining(storm: boolean): Scene {
  const born = () => { const near = Math.random(); return { x: rand(-80, W + 60), y: rand(-H, H), long: 11 + near * 20, fall: 520 + near * 430, see: 0.34 + near * 0.36, end: rand(0.35, 1.05) * H }; };
  const all = many(storm ? 7600 : 11000, storm ? 210 : 150, born), rings: { x: number; y: number; age: number }[] = [], lean = storm ? -0.34 : -0.14, ink = '#4b7fb3';
  let next = rand(3, 6), flash = 0, bolt = '';
  return (t, dt) => {
    if (storm) {
      next -= dt;
      if (next < 0) { // one soft flash, never a flicker, and seconds apart
        next = rand(8, 16); flash = 1; let x = rand(0.15, 0.85) * W, y = -5; bolt = `M${x} ${y}`;
        while (y < H * 0.42) { x += rand(-34, 30); y += rand(22, 48); bolt += `L${x.toFixed(0)} ${y.toFixed(0)}`; }
      }
      if (flash > 0) { flash = Math.max(0, flash - dt * 1.1); g.globalAlpha = 0.2 * flash; g.fillStyle = '#f3f1ff'; g.fillRect(0, 0, W, H); g.globalAlpha = Math.min(1, flash * 1.4); line(g, bolt, '#4b4470', 6); line(g, bolt, '#ffe58a', 3); g.globalAlpha = 1; }
    }
    g.strokeStyle = ink; g.lineCap = 'round';
    for (const p of all) {
      p.y += p.fall * dt; p.x += p.fall * lean * dt;
      if (p.y > p.end) { if (rings.length < 46) rings.push({ x: p.x, y: p.end, age: 0 }); Object.assign(p, born(), { y: rand(-120, -20), x: rand(-20, W + 260) }); }
      g.globalAlpha = p.see; g.lineWidth = 1.2 + p.long / 18; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.long * lean, p.y - p.long); g.stroke();
    }
    g.lineWidth = 1.4;
    for (let i = rings.length; i--;) {
      const r = rings[i]; r.age += dt * 2.6; if (r.age > 1) { rings.splice(i, 1); continue; }
      g.globalAlpha = 0.5 * (1 - r.age); g.beginPath(); g.ellipse(r.x, r.y, 2 + 9 * r.age, 1 + 3.4 * r.age, 0, 0, 7); g.stroke();
      if (r.age < 0.55) { g.beginPath(); g.moveTo(r.x - 3, r.y - 2); g.lineTo(r.x - 5 - 6 * r.age, r.y - 5 - 9 * r.age); g.moveTo(r.x + 3, r.y - 2); g.lineTo(r.x + 5 + 6 * r.age, r.y - 6 - 7 * r.age); g.stroke(); }
    }
    g.globalAlpha = 1;
  };
}
function drifting(kind: 'fog' | 'cloud'): Scene {
  const fog = kind === 'fog', a = drawings(), soft = Array.from({ length: fog ? 11 : 5 }, () => ({ x: rand(-0.2, 1.2) * W, y: rand(0, 1) * H, size: rand(0.55, 1) * Math.max(560, W * 0.6), go: rand(9, 24), sway: rand(0, 6) }));
  const puffs = fog ? [] : Array.from({ length: W < 700 ? 3 : 5 }, (_, i) => ({ x: (i / 5) * W * 1.3 + rand(-60, 60), y: rand(10, Math.min(190, H * 0.24)), size: rand(90, 170), go: rand(9, 20), sway: rand(0, 6) }));
  return (t, dt) => {
    for (const p of soft) { p.x += p.go * dt; if (p.x - p.size / 2 > W) p.x = -p.size / 2; put(fog ? a.mist[0] : a.shade[0], p.x, p.y + 18 * Math.sin(t * 0.2 + p.sway), p.size, 0, (fog ? 0.32 : 0.12) * (0.8 + 0.2 * Math.sin(t * 0.3 + p.sway)), 0.5); }
    for (const p of puffs) { p.x += p.go * dt; if (p.x - p.size > W) p.x = -p.size; put(a.puff[0], p.x, p.y + 4 * Math.sin(t * 0.7 + p.sway), p.size, 0, 0.9); }
  };
}
function sunny(): Scene {
  const motes = many(26000, 52, () => ({ x: rand(0, W), y: rand(0, H), size: rand(7, 17), go: rand(5, 15), sway: rand(0, 6), star: Math.random() > 0.62 })), a = drawings();
  return (t, dt) => {
    g.save(); g.translate(W * 1.02, -30);
    for (let i = 0; i < 6; i++) { // slow beams from the window
      g.save(); g.rotate(1.75 + i * 0.2 + 0.03 * Math.sin(t * 0.25 + i)); const far = Math.hypot(W, H) * 0.95, s = g.createLinearGradient(0, 0, far, 0); s.addColorStop(0, '#ffd257'); s.addColorStop(1, '#ffd25700');
      g.globalAlpha = 0.15 + 0.07 * Math.sin(t * 0.4 + i * 1.9); g.fillStyle = s; g.beginPath(); g.moveTo(0, 0); g.lineTo(far, -far * 0.045); g.lineTo(far, far * 0.045); g.fill(); g.restore();
    }
    g.restore();
    for (const p of motes) { p.y -= p.go * dt; p.x += Math.sin(t * 0.5 + p.sway) * 9 * dt; if (p.y < -20) { p.y = H + 15; p.x = rand(0, W); } const on = 0.5 + 0.5 * Math.sin(t * 1.4 + p.sway); put(p.star ? a.star[0] : a.glow[0], p.x, p.y, p.star ? p.size * (0.6 + 0.5 * on) : p.size, p.star ? t * 0.3 + p.sway : 0, p.star ? on * 0.9 : 0.35 + 0.35 * on); }
  };
}
function fireflies(): Scene {
  const a = drawings(), flies = many(38000, 34, () => ({ x: rand(0, W), y: rand(0.15, 1) * H, a: rand(0, 6), b: rand(0, 6), size: rand(26, 44) })), stars = many(30000, 34, () => ({ x: rand(0, W), y: rand(0, 0.32) * H, size: rand(8, 17), at: rand(0, 6) }));
  return (t, dt) => {
    const dusk = g.createLinearGradient(0, 0, 0, H); dusk.addColorStop(0, '#12183e55'); dusk.addColorStop(0.5, '#12183e33'); dusk.addColorStop(1, '#12183e4d'); g.fillStyle = dusk; g.fillRect(0, 0, W, H);
    for (const s of stars) put(a.star[0], s.x, s.y, s.size, 0.2, 0.3 + 0.6 * Math.abs(Math.sin(t * 0.7 + s.at)));
    for (const f of flies) { f.x = (f.x + (22 * Math.sin(t * 0.5 + f.a) + 12 * Math.cos(t * 0.9 + f.b)) * dt + W) % W; f.y += 17 * Math.cos(t * 0.6 + f.b) * dt; put(a.glow[0], f.x, f.y, f.size, 0, Math.max(0.05, Math.sin(t * 1.5 + f.a * 2)) ** 1.5); }
  };
}
const scenes: Record<Weather, () => Scene> = { sun: sunny, cloud: () => drifting('cloud'), rain: () => raining(false), storm: () => raining(true), snow: snowing, wind: () => falling('leaf'), fog: () => drifting('fog'), moon: fireflies, petals: () => falling('petal') };

let scene: Scene | null = null, showing: Weather | null = null, running = false, last = 0, clock = 0;
function size() {
  const sharp = Math.min(devicePixelRatio, 1.5); W = root.clientWidth; H = innerHeight;
  canvas.width = W * sharp; canvas.height = H * sharp; g.setTransform(sharp, 0, 0, sharp, 0, 0);
}
function frame(now: number) {
  if (!scene) { running = false; return; }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  clock += dt; g.clearRect(0, 0, W, H); scene(clock, dt);
  if (calm.matches) { running = false; return; } // one still picture
  requestAnimationFrame(frame);
}
function show() {
  const w = today(); root.dataset.weather = w ?? 'none';
  if (w !== showing || (w && calm.matches)) {
    showing = w;
    if (w) { if (!W) size(); scene = scenes[w](); if (!running) { running = true; last = 0; requestAnimationFrame(frame); } } else { scene = null; g.clearRect(0, 0, W, H); }
  }
  if (canvas.parentNode !== document.body) document.body.append(canvas);
}
let wait = 0;
addEventListener('resize', () => { clearTimeout(wait); wait = window.setTimeout(() => { if (root.clientWidth === W && Math.abs(innerHeight - H) < 120) return; size(); showing = null; show(); }, 150); });

/* ---------- music ---------- */
let playing = read('roughly-music') === 'on', hushed = false, heard = '';
const decks: { el: HTMLAudioElement; to: number; loud: number }[] = [];
let fader = 0;
function fade() {
  if (fader) return;
  fader = window.setInterval(() => {
    let busy = false;
    for (let i = decks.length; i--;) {
      const d = decks[i], v = d.el.volume, to = hushed ? 0 : d.to, next = Math.abs(to - v) < 0.03 ? to : v + Math.sign(to - v) * 0.03;
      d.el.volume = next; if (next !== to) busy = true;
      if (!next && !d.to) { d.el.pause(); d.el.removeAttribute('src'); decks.splice(i, 1); } else if (!next && hushed) d.el.pause();
    }
    if (!busy) { clearInterval(fader); fader = 0; }
  }, 50);
}
/** Starts, changes or stops the tune. Browsers only allow the first start from a click or key. */
function tune() {
  const w = playing ? today() ?? 'cloud' : '';
  if (w !== heard) {
    decks.forEach((d) => { d.to = 0; });
    if (w) for (const [name, loud] of [[w, 0.55], [`near-${weathers[w].near}`, 0.5]] as const) { const el = new Audio(file(name)); el.loop = true; el.volume = 0; decks.push({ el, to: loud, loud }); }
    heard = w; root.dataset.tune = w;
  }
  if (!hushed) for (const d of decks) if (d.to && d.el.paused) d.el.play().catch(() => {});
  fade();
}
const wake = () => { if (playing) tune(); };
addEventListener('pointerup', wake, { capture: true }); addEventListener('keydown', wake, { capture: true });
/** The record player asks for quiet while it plays a song. */
document.addEventListener('diary:hush', (e) => { hushed = Boolean((e as CustomEvent).detail); tune(); });

/* ---------- the shelf ---------- */
const $ = <T extends Element>(q: string) => document.querySelector<T>(q);
function label() {
  const w = today(), button = $('[data-weather-open]');
  if (button) { button.setAttribute('aria-label', `Weather: ${w ? weathers[w].name : 'none'}`); button.querySelector('use')?.setAttribute('href', `#${w ?? 'no-weather'}`); }
  const radio = $<HTMLInputElement>(`.weather-box input[value="${picked}"]`); if (radio) radio.checked = true;
  $('[data-music]')?.setAttribute('aria-checked', String(playing));
}
function all() { show(); label(); if (heard) tune(); }
document.addEventListener('change', (e) => {
  const at = e.target as HTMLInputElement;
  if (at.matches?.('.weather-box input')) { picked = at.value; save('roughly-weather', picked); all(); }
});
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest?.('[data-music]')) return;
  playing = !playing; save('roughly-music', playing ? 'on' : 'off'); label(); tune();
});
document.addEventListener('toggle', (e) => {
  const box = e.target as HTMLElement, button = box.matches?.('[data-drop]') && $<HTMLElement>(`[popovertarget="${box.id}"]`);
  if (!button || (e as ToggleEvent).newState !== 'open') return;
  const b = button.getBoundingClientRect(), wide = box.offsetWidth;
  box.style.left = `${Math.max(8, Math.min(root.clientWidth - wide - 8, b.left + b.width / 2 - wide / 2))}px`; box.style.top = `${Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, b.bottom + 14))}px`;
}, { capture: true });
/** The clock on the calendar, in Kathmandu. */
const nepal = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit', hour12: true });
const strike = () => document.querySelectorAll('[data-nepal-time]').forEach((t) => { t.textContent = nepal.format(new Date()); });
setInterval(strike, 10_000); document.addEventListener('astro:after-swap', strike); strike();
document.addEventListener('astro:after-swap', all);
size(); all();
