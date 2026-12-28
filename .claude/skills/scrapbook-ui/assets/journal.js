// journal.js: optional behaviour for the journal spread. No dependencies. Import only what you use.
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

/** Remember a textarea's text. Calls onSave(ok) after each save. */
export function rememberEntry(textarea, key, onSave = () => {}) {
  const saved = store.get(key);
  if (typeof saved === 'string') textarea.value = saved;
  let timer;
  const save = () => { clearTimeout(timer); onSave(store.set(key, textarea.value)); };
  textarea.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(save, 600); });
  textarea.addEventListener('blur', () => { if (timer) save(); });
}

/** Remember a radio group. The colours themselves are switched in CSS with :has(). */
export function rememberChoice(fieldset, key) {
  const saved = store.get(key);
  for (const r of fieldset.querySelectorAll('input[type=radio]')) if (r.value === saved) r.checked = true;
  fieldset.addEventListener('change', e => store.set(key, e.target.value));
}

/** Stickers. Pickers are buttons with data-sticker="symbolId" and an accessible name.
    Placed stickers: drag, or focus and use arrow keys; Delete removes. Positions are percentages,
    so they follow the page when it resizes. */
export function stickers({ page, pickers, clear, status, key, start = [50, 40] }) {
  let items = (store.get(key) || []).filter(i => /^[\w-]+$/.test(i?.id) && Number.isFinite(i.x) && Number.isFinite(i.y));
  const save = () => store.set(key, items);
  const say = t => { if (status) status.textContent = t; };
  const clamp = n => Math.min(97, Math.max(3, n));
  function place(item) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'jr-sticker';
    el.setAttribute('aria-label', `${item.name} sticker. Arrow keys move it, Delete removes it.`);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#' + item.id); svg.append(use); el.append(svg);
    const draw = () => { el.style.left = item.x + '%'; el.style.top = item.y + '%'; el.style.rotate = (item.turn || 0) + 'deg'; };
    const move = (x, y) => { item.x = clamp(x); item.y = clamp(y); draw(); };
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      const box = page.getBoundingClientRect(), dx = e.clientX - box.left - item.x / 100 * box.width, dy = e.clientY - box.top - item.y / 100 * box.height;
      el.setPointerCapture(e.pointerId);
      const drag = m => { const b = page.getBoundingClientRect(); move((m.clientX - b.left - dx) / b.width * 100, (m.clientY - b.top - dy) / b.height * 100); };
      el.addEventListener('pointermove', drag);
      el.addEventListener('lostpointercapture', () => { el.removeEventListener('pointermove', drag); save(); }, { once: true });
    });
    el.addEventListener('keydown', e => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (step) { e.preventDefault(); move(item.x + step[0], item.y + step[1]); save(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); items = items.filter(i => i !== item); el.remove(); save(); say(`${item.name} removed`); pickers[0]?.focus(); }
    });
    draw(); page.append(el); return el;
  }
  items.forEach(place);
  pickers.forEach(b => b.addEventListener('click', () => {
    const n = items.length, item = { id: b.dataset.sticker, name: b.getAttribute('aria-label') || b.textContent.trim(), x: clamp(start[0] + (n * 17) % 37 - 18), y: clamp(start[1] + (n * 11) % 23 - 11), turn: (n * 13) % 25 - 12 };
    items.push(item); place(item); save(); say(`${item.name} added to the page. Drag it where you like.`);
  }));
  clear?.addEventListener('click', () => { items = []; page.querySelectorAll('.jr-sticker').forEach(e => e.remove()); save(); say('Stickers cleared'); });
}

/** Snow or rain on a fixed canvas. Off by default for reduced motion; stops work when hidden or off.
    `toggle` is a button; its aria-pressed shows the state. */
export function weather(canvas, toggle, { kind = 'snow', count = 60, color = 'rgb(250 246 238 / .7)' } = {}) {
  const ctx = canvas.getContext('2d'), rain = kind === 'rain';
  let on = !matchMedia('(prefers-reduced-motion: reduce)').matches, raf = 0, last = 0, w = 0, h = 0, drops = [];
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); w = innerWidth; h = innerHeight; canvas.width = w * d; canvas.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
  const seed = () => { drops = Array.from({ length: Math.round(count * Math.min(1, w / 900 + .3)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2, v: (rain ? 420 : 34) * (.6 + Math.random() * .8), p: Math.random() * 6.3 })); };
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t; ctx.clearRect(0, 0, w, h); ctx.fillStyle = ctx.strokeStyle = color;
    for (const d of drops) {
      d.y += d.v * dt; d.p += dt; if (!rain) d.x += Math.sin(d.p) * 14 * dt; if (d.y > h + 12) { d.y = -12; d.x = Math.random() * w; }
      ctx.beginPath(); if (rain) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 1.5, d.y + 11); ctx.stroke(); } else { ctx.arc(d.x, d.y, d.r, 0, 6.3); ctx.fill(); }
    }
    raf = requestAnimationFrame(frame);
  }
  const sync = () => { cancelAnimationFrame(raf); toggle?.setAttribute('aria-pressed', on); if (on && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } else ctx.clearRect(0, 0, w, h); };
  toggle?.addEventListener('click', () => { on = !on; sync(); });
  document.addEventListener('visibilitychange', sync); addEventListener('resize', size);
  size(); seed(); sync();
}
