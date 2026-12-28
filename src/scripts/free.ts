// The desk where a free page is made: pick things up, put them down, turn, stretch and pile them.
import { arts, bitStyle, isFree, kindOf, parseFree, writeFree, words, type Bit } from '../lib/free';

type Live = Bit & { el: HTMLElement; box: HTMLElement; kind: string };
type Stuck = { id: string; x: number; y: number; turn: number };
type Deal = { form: HTMLFormElement; text: HTMLTextAreaElement; changed(): void; complain(t: string): void; stickers(): Stuck[]; setStickers(s: Stuck[]): void; clearPhoto(): void };
type Move = { kind: 'move' | 'size' | 'wide' | 'turn' | 'pinch'; bit: Live; was: Bit; id: number; px: number; py: number; cx: number; cy: number; moved: boolean; tall: number; other?: number; high: number };

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const between = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
/** Paintings, drawings and photos are only ever stretched. Writing and papers also get bigger letters. */
const stretches = (b: Live) => ['art', 'draw', 'photo'].includes(b.kind);
const names: Record<string, string> = { title: 'Title', date: 'Date', mood: 'Feeling', stamp: 'Stamp', art: 'Painting', draw: 'Drawing', photo: 'Photo', paper: 'Paper', text: 'Words' };

export function freeDesk({ form, text, changed, complain, stickers, setStickers, clearPhoto }: Deal) {
  const $ = <T extends HTMLElement>(q: string) => form.querySelector<T>(q)!;
  const leaf = $('.leaf.loose'), sheet = $('.loose .free'), desk = $('.loose .board'), said = $('[data-free-said]'), chosenBar = $('.tools.chosen'), chests = [...form.querySelectorAll<HTMLElement>('.chest')];
  const title = $<HTMLInputElement>('#title'), date = $<HTMLInputElement>('#date'), mood = $<HTMLInputElement>('#mood');
  let bits: Live[] = [], tall = 110, on = false, chosen: Live | null = null, past: string[] = [], ahead: string[] = [], editing: Live | null = null, run = 0;
  let flat: { lines: string; free: string; stickers: Stuck[]; made?: string } | null = null;

  /* ---------- drawing the pieces ---------- */
  const known = new Map<string, string>(); let wanted = new Set<string>(), asking: Promise<void> | null = null;
  /** Pieces drawn in the same moment are asked for together. */
  async function draw(t: string) {
    if (known.has(t)) return known.get(t)!;
    wanted.add(t);
    asking ??= Promise.resolve().then(async () => {
      const list = [...wanted]; wanted = new Set(); asking = null;
      const r = await fetch('/api/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(list) });
      if (!r.ok) throw new Error(await r.text());
      ((await r.json()) as string[]).forEach((h, i) => known.set(list[i], h));
    });
    await asking; return known.get(t) ?? '';
  }
  const esc = (s: string) => { const p = document.createElement('p'); p.textContent = s; return p.innerHTML; };
  function own(kind: string) {
    if (kind === 'title') return `<h1${title.value.trim() ? '' : ' class="faint"'}>${esc(title.value.trim() || 'A page with no name yet')}</h1>`;
    if (kind === 'mood') return `<p class="mood">feeling ${esc(mood.value.trim())}</p>`;
    if (kind === 'stamp') return $<HTMLTemplateElement>('[data-stamp]').innerHTML;
    const day = new Date(`${date.value}T12:00`), sky = form.querySelector<HTMLInputElement>('[name=weather]:checked'), named = sky?.value && sky.parentElement!.querySelector('small')!.textContent;
    return `<p class="when"><time>${Number.isNaN(+day) ? '' : day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>${named ? `<span class="sky"><svg viewBox="0 0 32 32" aria-hidden="true"><use href="#${sky!.value}"></use></svg>${esc(named)}</span>` : ''}</p>`;
  }
  async function fill(b: Live) {
    b.kind = kindOf(b.text); b.el.className = `bit bit-${b.kind}${b.pen ? ` pen-${b.pen}` : ''}${b === chosen ? ' on' : ''}`;
    b.el.setAttribute('aria-label', `${names[b.kind]}: ${(b.kind === 'title' ? title.value : b.kind === 'art' ? arts[b.text.slice(5, -1)] ?? '' : words(b.text).replace(/[:#*>[\]!{}|]+/g, ' ')).trim().slice(0, 60)}`);
    b.box.className = `bit-in${['text', 'paper', 'photo', 'draw'].includes(b.kind) ? ' writing' : ''}`;
    if (b.kind === 'art') { const img = form.querySelector(`[data-art="${b.text.slice(5, -1)}"] img`)?.cloneNode() as HTMLImageElement | undefined; if (img) img.loading = 'eager'; b.box.replaceChildren(...(img ? [img] : [])); }
    else if (['title', 'date', 'mood', 'stamp'].includes(b.kind)) b.box.innerHTML = own(b.kind);
    else try { const t = b.text, h = await draw(t); if (b.text !== t || editing === b) return; b.box.innerHTML = h; b.box.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }); }
    catch (e) { b.box.textContent = b.text; if (!(e instanceof TypeError)) complain((e as Error).message); }
    b.box.querySelectorAll('img').forEach((i) => { if (!i.complete) i.addEventListener('load', () => stretch(), { once: true }); });
    document.dispatchEvent(new Event('diary:look'));
  }
  const lay = (b: Live) => { b.el.style.cssText = bitStyle(b); if (b === chosen) reach(b); };
  /** Handles stay on the page, even when the piece hangs over its edge. */
  function reach(b: Live) { grips.style.cssText = `--over-r:${between(b.x + b.w - 96, 0, b.w - 6)};--over-l:${between(3 - b.x, 0, b.w - 6)}`; grips.classList.toggle('under', b.y < 9 && Math.abs(b.turn) < 60); }
  function make(b: Bit) {
    const el = document.createElement('div'), box = document.createElement('div'), live: Live = { ...b, el, box, kind: '' };
    el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-roledescription', 'movable piece'); el.append(box); lay(live); bits.push(live); desk.append(el);
    (el as HTMLElement & { bit?: Live }).bit = live;
    return live;
  }
  const bitAt = (t: EventTarget | null) => ((t as Element | null)?.closest?.('.bit') as (HTMLElement & { bit?: Live }) | null)?.bit;
  const high = (b: Live) => (100 * b.el.offsetHeight) / (desk.offsetWidth || 1);
  /** The page is as long as what lies on it. */
  function stretch(onlyMore = false) {
    const need = Math.max(110, ...bits.map((b) => b.y + high(b) + 10));
    tall = Math.min(3200, onlyMore ? Math.max(tall, need) : need); sheet.style.setProperty('--tall', String(tall));
    leaf.classList.toggle('bare', !bits.some((b) => !['title', 'date', 'mood', 'stamp'].includes(b.kind)));
  }

  /* ---------- keeping it ---------- */
  const say = (t: string) => { said.textContent = t; };
  const stepped = () => { $<HTMLButtonElement>('[data-do=undo]').disabled = past.length < 2; $<HTMLButtonElement>('[data-do=redo]').disabled = !ahead.length; };
  function keep(remember = true) {
    stretch(); text.value = writeFree(tall, bits);
    if (remember && past.at(-1) !== text.value) { past.push(text.value); if (past.length > 120) past.shift(); ahead = []; }
    stepped(); changed();
  }
  async function load(body: string) {
    editing = null; pick(null); desk.replaceChildren(); bits = [];
    const page = parseFree(body); tall = page.tall; const mine = page.bits.map(make);
    sheet.style.setProperty('--tall', String(tall));
    await Promise.all(mine.map(fill));
  }
  async function step(from: string[], to: string[]) {
    if (from === past ? past.length < 2 : !ahead.length) return;
    to.push(from.pop()!); if (from === ahead) past.push(to.pop()!);
    text.value = past.at(-1)!; await load(text.value); stretch(); stepped(); changed(); say(from === past ? 'Undone.' : 'Done again.');
  }

  /* ---------- picking ---------- */
  const grips = document.createElement('div'); grips.className = 'grips';
  grips.innerHTML = '<i data-grip="turn" title="Turn"></i><i data-grip="size" title="Bigger or smaller"></i><i data-grip="wide" title="Wider or narrower"></i>';
  function pick(b: Live | null, quietly = false) {
    if (editing && editing !== b) finish();
    if (chosen !== b) { chosen?.el.classList.remove('on'); chosen = b; if (!b) grips.remove(); open(null); }
    chosenBar.hidden = !b; leaf.classList.toggle('picking', Boolean(b));
    if (!b) return;
    b.el.classList.add('on'); b.el.append(grips); grips.classList.toggle('plain', stretches(b)); reach(b);
    $('[data-do=edit]').hidden = ['art', 'draw', 'stamp'].includes(b.kind); $('.chosen .pots').hidden = stretches(b) || b.kind === 'stamp';
    chosenBar.querySelectorAll<HTMLElement>('[data-pen]').forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.pen === b.pen)));
    if (!quietly && document.activeElement !== b.el && !b.el.contains(document.activeElement)) b.el.focus({ preventScroll: true });
  }
  const top = () => Math.max(0, ...bits.map((b) => b.layer)) + 1;
  /** Puts something new on the page, in the middle of what can be seen unless told where. */
  function add(t: string, w: number, at?: { x: number; y: number }, more: Partial<Bit> = {}) {
    const d = desk.getBoundingClientRect(), k = 100 / d.width, n = bits.length, middle = (between(innerHeight * 0.4, d.top + 20, Math.max(d.top + 21, d.bottom - 20)) - d.top) * k;
    const b = make({ text: t, w, x: at ? at.x : between(50 - w / 2 + ((n * 7) % 13) - 6, 1, 95), y: Math.max(0, at ? at.y : middle - 8 + ((n * 5) % 11)), turn: 0, size: 1, layer: top(), pen: '', ...more });
    if (!calm.matches) b.box.animate([{ scale: 1.25, opacity: 0 }, { scale: 0.97, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
    return { b, ready: fill(b) };
  }
  async function putOn(t: string, w: number, more?: Partial<Bit>) { const { b, ready } = add(t, w, undefined, more); await ready; if (!bits.includes(b)) return; b.y = Math.max(0, b.y - Math.max(0, high(b) / 2 - 8)); lay(b); pick(b); keep(); say(`${names[b.kind]} put on the page.`); }
  function bin(b: Live) { bits = bits.filter((i) => i !== b); if (chosen === b) pick(null); b.el.remove(); keep(); say(`${names[b.kind]} removed. Undo brings it back.`); }

  /* ---------- writing on it ---------- */
  function edit(b: Live) {
    if (b.kind === 'photo') { const m = /^!\[([^\]]*)\]\([^\s)]*(?:\s+"([^"]*)")?\)$/.exec(b.text); pick(b); open('photo'); $<HTMLInputElement>('[data-alt]').value = m?.[1] ?? ''; $<HTMLInputElement>('[data-caption]').value = m?.[2] ?? ''; $('[data-caption]').focus(); return; }
    if (b.kind === 'date' || b.kind === 'mood') { const f = b.kind === 'date' ? date : mood; f.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); f.focus({ preventScroll: true }); return; }
    if (['art', 'draw', 'stamp'].includes(b.kind) || editing === b) return;
    pick(b, true); editing = b; b.el.classList.add('writing-on');
    const a = document.createElement('textarea'); a.className = 'on-page'; a.value = b.kind === 'title' ? title.value : b.text; a.placeholder = b.kind === 'title' ? 'the day in a few words' : 'write here…'; a.rows = 1; a.setAttribute('aria-label', b.kind === 'title' ? 'Title' : 'What it says');
    if (b.kind === 'title') a.maxLength = 120;
    const fit = () => { a.style.height = 'auto'; a.style.height = `${a.scrollHeight}px`; stretch(true); };
    b.box.replaceChildren(a); fit(); a.focus({ preventScroll: true }); a.setSelectionRange(a.value.length, a.value.length);
    a.addEventListener('input', (e) => { e.stopPropagation(); fit(); if (b.kind === 'title') { title.value = a.value.replace(/\n/g, ' '); return; } b.text = a.value; text.value = writeFree(tall, bits.filter((i) => i.text.trim())); changed(); });
    a.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey || b.kind === 'title'))) { e.preventDefault(); finish(); b.el.isConnected && b.el.focus({ preventScroll: true }); }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); finish(); form.requestSubmit(); }
    });
    a.addEventListener('blur', () => { if (editing === b) finish(); });
  }
  function finish() {
    const b = editing; if (!b) return;
    editing = null; b.el.classList.remove('writing-on');
    if (b.kind !== 'title' && !b.text.trim()) { bits = bits.filter((i) => i !== b); if (chosen === b) pick(null); b.el.remove(); keep(); return; }
    b.text = b.text.trim(); const old = run; fill(b).then(() => { if (old === run && bits.includes(b)) { if (chosen === b) pick(b, true); keep(); } });
  }
  const write = (at?: { x: number; y: number }) => { const w = at ? between(96 - at.x, 24, 62) : 60, { b } = add('', w, at && { x: between(at.x, 0, 74), y: at.y - 3 }); b.kind = 'text'; edit(b); };

  /* ---------- picking up and putting down ---------- */
  let act: Move | null = null, wait: { bit: Live; id: number; x: number; y: number; timer: number } | null = null, tap = { at: 0, x: 0, y: 0, bit: null as Live | null | undefined }, roll = 0, down: { id: number; x: number; y: number; bit?: Live; touch: boolean } | null = null;
  const fingers = new Map<number, { x: number; y: number }>();
  const spot = (x: number, y: number) => { const d = desk.getBoundingClientRect(), k = 100 / d.width; return { x: (x - d.left) * k, y: (y - d.top) * k }; };
  function begin(kind: Move['kind'], bit: Live, id: number, x: number, y: number) {
    const p = spot(x, y), h = high(bit); if (editing) finish(); pick(bit);
    act = { kind, bit, was: { ...bit }, id, px: p.x, py: p.y, cx: bit.x + bit.w / 2, cy: bit.y + h / 2, moved: false, tall, high: h };
    fingers.set(id, { x, y }); leaf.classList.add('moving-it'); bit.el.classList.add('held'); cancelAnimationFrame(roll); roll = requestAnimationFrame(near);
  }
  function resize(b: Live, by: number, a: Move) {
    const most = stretches(b) ? 140 / a.was.w : Math.min(140 / a.was.w, 3 / a.was.size), least = stretches(b) ? 5 / a.was.w : Math.max(8 / a.was.w, 0.5 / a.was.size); by = between(by, least, Math.max(least, most));
    b.w = a.was.w * by; if (!stretches(b)) b.size = a.was.size * by;
    b.x = a.cx - b.w / 2; b.y = a.cy - (a.high * by) / 2;
  }
  function step2() {
    if (!act) return;
    const a = act, b = a.bit, f = fingers.get(a.id); if (!f) return;
    const p = spot(f.x, f.y);
    if (a.kind === 'pinch') {
      const g = fingers.get(a.other!); if (!g) return; const q = spot(g.x, g.y), now = { d: Math.hypot(q.x - p.x, q.y - p.y), r: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, s = pinch!;
      resize(b, now.d / s.d, a); b.turn = level(a.was.turn + ((now.r - s.r) * 180) / Math.PI); b.x += now.x - s.x; b.y += now.y - s.y;
    } else if (a.kind === 'move') { b.x = between(a.was.x + p.x - a.px, 6 - b.w, 94); b.y = between(a.was.y + p.y - a.py, 2 - a.high, 3000); }
    else if (a.kind === 'turn') b.turn = level((Math.atan2(p.y - a.cy, p.x - a.cx) * 180) / Math.PI + 90);
    else if (a.kind === 'size') resize(b, Math.hypot(p.x - a.cx, p.y - a.cy) / Math.max(2, Math.hypot(a.px - a.cx, a.py - a.cy)), a);
    else { const t = (a.was.turn * Math.PI) / 180; b.w = between(a.was.w + (p.x - a.px) * Math.cos(t) + (p.y - a.py) * Math.sin(t), 8, 140); }
    lay(b); if (a.kind !== 'move' || b.y + a.high + 10 > tall) stretch(true);
    leaf.classList.toggle('over-bin', overBin(f));
  }
  /** Nearly straight becomes straight. */
  const level = (n: number) => { n = ((((n + 180) % 360) + 360) % 360) - 180; return Math.abs(n) < 2.5 ? 0 : n; };
  let pinch: { d: number; r: number; x: number; y: number } | null = null;
  const overBin = (f: { x: number; y: number }) => { const r = $('[data-do=bin]').getBoundingClientRect(); return act?.kind === 'move' && r.width > 0 && f.x > r.left - 6 && f.x < r.right + 6 && f.y > r.top - 6 && f.y < r.bottom + 6; };
  /** Near the edge of the screen, the page rolls along. */
  function near() {
    if (!act) return;
    const f = fingers.get(act.id);
    if (f && act.moved && act.kind === 'move' && !overBin(f)) {
      const edge = 70, low = innerHeight - 90, by = f.y < edge ? -(edge - f.y) / 5 : f.y > low ? Math.min(16, (f.y - low) / 5) : 0, d = desk.getBoundingClientRect();
      if (by && (by < 0 ? d.top < 40 : true)) { scrollBy({ top: by, behavior: 'instant' }); step2(); }
    }
    roll = requestAnimationFrame(near);
  }
  function end(drop = true) {
    if (!act) return;
    const a = act, f = fingers.get(a.id), gone = drop && f && overBin(f); act = null; pinch = null; cancelAnimationFrame(roll);
    leaf.classList.remove('moving-it', 'over-bin'); a.bit.el.classList.remove('held');
    if (gone) return bin(a.bit);
    if (!drop) { Object.assign(a.bit, a.was); lay(a.bit); }
    if (a.moved) keep();
  }
  const letGo = () => { if (wait) { clearTimeout(wait.timer); wait = null; } };
  /** Mouse: drag at once. Finger: hold a moment first, so the page can still be scrolled. */
  sheet.addEventListener('pointerdown', (e) => {
    if (e.button || (e.target as Element).closest('.on-page')) return;
    const b = bitAt(e.target), grip = (e.target as Element).closest<HTMLElement>('[data-grip]')?.dataset.grip as Move['kind'] | undefined, touch = e.pointerType === 'touch';
    if (act && touch && act.id !== e.pointerId) {
      // A second finger: turn and stretch.
      const f = fingers.get(act.id); if (!f || act.other !== undefined) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = act; begin('pinch', m.bit, m.id, f.x, f.y); act!.other = e.pointerId; act!.moved = true;
      const p = spot(f.x, f.y), q = spot(e.clientX, e.clientY); pinch = { d: Math.max(2, Math.hypot(q.x - p.x, q.y - p.y)), r: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; return;
    }
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, bit: b, touch };
    if (!b) return;
    if (!touch) e.preventDefault();
    if (grip) return begin(grip, b, e.pointerId, e.clientX, e.clientY);
    if (touch && b !== chosen) { wait = { bit: b, id: e.pointerId, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => { const w = wait!; wait = null; begin('move', w.bit, w.id, w.x, w.y); navigator.vibrate?.(8); }, 230) }; return; }
    begin('move', b, e.pointerId, e.clientX, e.clientY);
  });
  function moved(e: PointerEvent) {
    if (wait?.id === e.pointerId && Math.hypot(e.clientX - wait.x, e.clientY - wait.y) > 8) letGo();
    if (!act || !fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!act.moved && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return;
    act.moved = true; step2();
  }
  function lifted(e: PointerEvent) {
    letGo(); const still = down?.id === e.pointerId && !act?.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && e.type === 'pointerup', d = down;
    if (act && (act.id === e.pointerId || act.other === e.pointerId)) end();
    fingers.delete(e.pointerId); if (!act) fingers.clear();
    if (d?.id === e.pointerId) down = null;
    if (!still || !d) return;
    const again = e.timeStamp - tap.at < 380 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 24 && tap.bit === (d.bit ?? null);
    tap = { at: again ? 0 : e.timeStamp, x: e.clientX, y: e.clientY, bit: d.bit ?? null };
    if (d.bit) { if (again) edit(d.bit); else pick(d.bit); } else if (again) write(spot(e.clientX, e.clientY)); else pick(null);
  }
  leaf.addEventListener('touchmove', (e) => { if (act && e.cancelable) e.preventDefault(); }, { passive: false });
  leaf.addEventListener('contextmenu', (e) => { if (act || (e.target as Element).closest('.bit')) e.preventDefault(); });

  /* ---------- the chests ---------- */
  let opened: string | null = null;
  function open(name: string | null) {
    opened = name; chests.forEach((c) => { c.hidden = c.dataset.chest !== name; });
    form.querySelectorAll<HTMLElement>('[data-open]').forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.open === name)));
    if (name === 'papers' || name === 'drawings') stock(name);
    document.dispatchEvent(new Event('diary:look'));
  }
  /** Fills a chest the first time it is opened, from the lists further up the page. */
  function stock(name: string) {
    const box = $(`[data-chest=${name}] .chest-in`); if (box.childElementCount) return;
    if (name === 'drawings') return box.append(...[...form.querySelectorAll<HTMLElement>('.named [data-draw]')].map((d) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.thing = `:${d.dataset.draw}:`; b.dataset.w = '18'; b.setAttribute('aria-label', d.getAttribute('aria-label')!); b.title = d.dataset.draw!; b.append(d.querySelector('svg')!.cloneNode(true)); return b; }));
    const paper = (p: HTMLElement) => /^(:::|>|---|\||\*\*\*)/.test(p.dataset.put!), all = [...form.querySelectorAll<HTMLElement>('.pen-box [data-put]')];
    [...all.filter(paper), ...all.filter((p) => !paper(p))].forEach((p) => {
      const t = p.dataset.put!, li = p.closest('li')!, shown = li.querySelector('.writing'); if (!shown || /^(#|---\n|```)/.test(t)) return;
      known.set(t, shown.innerHTML);
      const b = document.createElement('button'), look = document.createElement('span'), label = document.createElement('small'); b.type = 'button'; b.dataset.thing = t; b.dataset.w = /^(:::|>|---|\|)/.test(t) ? '56' : '60'; look.className = 'writing bit-in'; look.setAttribute('aria-hidden', 'true'); look.innerHTML = shown.innerHTML; look.querySelectorAll('input, summary').forEach((i) => i.setAttribute('tabindex', '-1')); look.inert = true;
      label.textContent = li.querySelector('b')!.textContent; b.append(look, label);
      box.append(b);
    });
  }
  const thing = (b: HTMLElement) => { const a = b.dataset.art; return a ? { t: `{art ${a}}`, w: /^(splash|stroke|lace|branch|coffee)/.test(a) ? 44 : /^(wax|shell|butter|robin)/.test(a) ? 17 : 28, more: /^(splash|stroke|lace|coffee|ink)/.test(a) ? { layer: Math.min(1, ...bits.map((i) => i.layer)) - 1 } : {} } : { t: b.dataset.thing!, w: +b.dataset.w!, more: {} }; };
  let skip = false;
  // Things can be tapped onto the page, or dragged straight out of the chest.
  $('.bench').addEventListener('pointerdown', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-thing], [data-art]'); if (!b || e.button) return;
    const { pointerId: id, clientX: x, clientY: y } = e, touch = e.pointerType === 'touch'; skip = false;
    const go = (nx: number, ny: number) => { off(); skip = true; addEventListener('pointerup', () => setTimeout(() => { skip = false; }), { once: true }); const { t, w, more } = thing(b), p = spot(nx, ny), { b: bit, ready } = add(t, w, { x: p.x - w / 2, y: Math.max(0, p.y - 6) }, more); down = { id, x, y, touch }; begin('move', bit, id, nx, ny); act!.moved = true; ready.then(() => { if (act?.bit === bit) act.high = high(bit); else if (bits.includes(bit)) keep(); }); };
    const see = (m: PointerEvent) => { if (m.pointerId !== id) return; const far = Math.hypot(m.clientX - x, m.clientY - y); if (touch ? far > 9 : far > 6) { if (touch) off(); else go(m.clientX, m.clientY); } };
    const timer = touch ? window.setTimeout(() => { go(x, y); navigator.vibrate?.(8); }, 260) : 0;
    const off = () => { clearTimeout(timer); removeEventListener('pointermove', see); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); };
    addEventListener('pointermove', see); addEventListener('pointerup', off); addEventListener('pointercancel', off);
    if (!touch) e.preventDefault();
  });
  $('.bench').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button'); if (!b) return;
    if (b.matches('[data-thing], [data-art]')) { if (skip) { skip = false; return; } const { t, w, more } = thing(b); putOn(t, w, more); return; }
    if (b.dataset.open) { const to = opened === b.dataset.open ? null : b.dataset.open; pick(null); open(to); return; }
    if (b.dataset.add) { open(null); return write(); }
    if (b.dataset.pen !== undefined && chosen) { chosen.pen = b.dataset.pen; const c = chosen; c.el.className = `bit bit-${c.kind} on${c.pen ? ` pen-${c.pen}` : ''}`; pick(c); keep(); return; }
    if (b.dataset.do) act2(b.dataset.do);
  });
  function act2(what: string) {
    if (what === 'undo') return void step(past, ahead); if (what === 'redo') return void step(ahead, past);
    const b = chosen; if (!b) return;
    const a = { was: { ...b }, cx: b.x + b.w / 2, cy: b.y + high(b) / 2, high: high(b) } as Move;
    if (what === 'done') { pick(null); return; } if (what === 'edit') return edit(b); if (what === 'bin') return bin(b);
    if (what === 'copy') { const c = make({ text: b.text, x: Math.min(90, b.x + 4), y: b.y + 4, w: b.w, turn: b.turn, size: b.size, layer: top(), pen: b.pen }); fill(c).then(() => { pick(c); keep(); }); return; }
    if (what === 'bigger') resize(b, 1.1, a); if (what === 'smaller') resize(b, 1 / 1.1, a);
    if (what === 'left') b.turn = level(b.turn - 5); if (what === 'right') b.turn = level(b.turn + 5);
    if (what === 'front') b.layer = top(); if (what === 'back') b.layer = Math.min(1, ...bits.map((i) => i.layer)) - 1;
    lay(b); keep();
  }
  $<HTMLInputElement>('[data-chest=drawings] input').addEventListener('input', (e) => { e.stopPropagation(); const q = (e.target as HTMLInputElement).value.trim().toLowerCase(); $('[data-chest=drawings] .chest-in').querySelectorAll<HTMLElement>('button').forEach((b) => { b.hidden = !`${b.title} ${b.getAttribute('aria-label')!.slice(8)}`.toLowerCase().includes(q); }); });
  chests.forEach((c) => c.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); if (c.dataset.chest === 'photo') { open(null); chosen?.el.focus({ preventScroll: true }); } else c.querySelector<HTMLElement>('button:not([hidden])')?.click(); } if (e.key === 'Escape') { e.stopPropagation(); open(null); } }));
  $('[data-chest=photo]').addEventListener('input', (e) => {
    e.stopPropagation(); if (chosen?.kind !== 'photo') return;
    const clean = (q: string) => $<HTMLInputElement>(q).value.replace(/["[\]\n]/g, ' ').trim(), file = /\]\(([^\s)]*)/.exec(chosen.text)![1], c = clean('[data-caption]'), b = chosen;
    b.text = `![${clean('[data-alt]')}](${file}${c ? ` "${c}"` : ''})`; fill(b).then(() => { if (chosen === b) b.el.append(grips); keep(); });
  });

  /* ---------- photos ---------- */
  async function photos(files: File[], at?: { x: number; y: number }) {
    let n = 0;
    for (const f of files.filter((f) => f.type.startsWith('image/'))) {
      say('Sticking the photo on…'); leaf.classList.add('fetching');
      try {
        const data = new FormData(); data.set('photo', f);
        const r = await fetch('/api/picture', { method: 'POST', body: data }), t = await r.text(); if (!r.ok) throw new Error(t);
        const w = 46, { b, ready } = add(`![](${t})`, w, at && { x: at.x - w / 2 + n * 5, y: at.y - 10 + n * 6 }, { turn: [-3, 2.5, -1.5, 4][(bits.length + n) % 4] }); await ready; pick(b); keep(); n++; say('Photo put on the page.');
      } catch (e) { complain(e instanceof TypeError ? "The diary isn't answering, so the photo couldn't be kept." : (e as Error).message); }
    }
    leaf.classList.remove('fetching');
  }
  const chooser = $<HTMLInputElement>('[data-photos]');
  chooser.addEventListener('change', (e) => { e.stopPropagation(); const f = [...chooser.files!]; chooser.value = ''; open(null); photos(f); });
  leaf.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); leaf.classList.add('dropping'); } });
  leaf.addEventListener('dragleave', () => leaf.classList.remove('dropping'));
  leaf.addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); leaf.classList.remove('dropping'); photos([...e.dataTransfer.files], spot(e.clientX, e.clientY)); });

  /* ---------- keys ---------- */
  desk.addEventListener('focusin', (e) => { const b = bitAt(e.target); if (b && b !== chosen && !act && !down) pick(b); });
  function keys(e: KeyboardEvent) {
    if (!on || (e.target as Element).closest?.('input, textarea, select, dialog, [popover]')) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (ctrl && k === 'z') { e.preventDefault(); return void (e.shiftKey ? step(ahead, past) : step(past, ahead)); } if (ctrl && k === 'y') { e.preventDefault(); return void step(ahead, past); }
    if (ctrl && k === 's') { e.preventDefault(); return form.requestSubmit(); }
    if (e.key === 'Escape') { if (act) return end(false); if (opened) return open(null); return pick(null); }
    const b = chosen; if (!b || !(document.activeElement === b.el || document.activeElement === document.body)) return;
    if (ctrl && k === 'd') { e.preventDefault(); return act2('copy'); } if (ctrl) return;
    const far = e.shiftKey ? 5 : 1, go = ({ ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far] } as Record<string, number[]>)[e.key];
    if (go) { e.preventDefault(); b.x = between(b.x + go[0], 6 - b.w, 94); b.y = Math.max(0, b.y + go[1]); lay(b); b.el.scrollIntoView({ block: 'nearest' }); return keep(); }
    const did = ({ '+': 'bigger', '=': 'bigger', '-': 'smaller', '[': 'left', ']': 'right', Delete: 'bin', Backspace: 'bin', Enter: 'edit' } as Record<string, string>)[e.key];
    if (did) { e.preventDefault(); act2(did); }
  }
  const paste = (e: ClipboardEvent) => { if (!on || (e.target as Element).closest?.('input, textarea')) return; const f = [...(e.clipboardData?.files ?? [])]; if (f.length) { e.preventDefault(); photos(f); } };
  const gone = new AbortController(), signal = gone.signal;
  document.addEventListener('astro:before-swap', () => gone.abort(), { once: true });
  addEventListener('pointermove', moved, { signal }); addEventListener('pointerup', lifted, { signal }); addEventListener('pointercancel', lifted, { signal }); addEventListener('keydown', keys, { signal }); addEventListener('paste', paste, { signal });
  const sizes = new ResizeObserver(() => { if (on && desk.offsetWidth) desk.style.setProperty('--k', String(sheet.clientWidth / desk.offsetWidth)); }); sizes.observe(sheet); signal.addEventListener('abort', () => sizes.disconnect());

  /* what the other fields say shows on the page too */
  const again = (kind: string) => { const b = bits.find((i) => i.kind === kind); if (b && editing !== b) fill(b).then(() => { if (b === chosen) b.el.append(grips); }); };
  title.addEventListener('input', () => { if (on) again('title'); });
  form.addEventListener('change', (e) => { if (on && ['date', 'weather'].includes((e.target as HTMLInputElement).name)) again('date'); });
  mood.addEventListener('input', () => {
    if (!on) return; const b = bits.find((i) => i.kind === 'mood');
    if (!mood.value.trim()) { if (b) { bits = bits.filter((i) => i !== b); if (chosen === b) pick(null); b.el.remove(); keep(); } return; }
    if (b) return again('mood');
    const under = bits.find((i) => i.kind === 'title'), m = make({ text: '{mood}', x: 8, y: under ? under.y + high(under) + 1 : 4, w: 60, turn: 0, size: 1, layer: top(), pen: '' }); fill(m).then(() => keep());
  });

  /* ---------- from lines to a free page, and back ---------- */
  /** Splits writing at blank lines, but keeps papers and code whole. */
  function pieces(body: string) {
    const out: string[] = []; let now: string[] = [], shut: RegExp | null = null;
    const done = () => { if (now.join('').trim()) out.push(now.join('\n').trim()); now = []; };
    for (const l of body.split('\n')) {
      if (shut) { now.push(l); if (shut.test(l)) { shut = null; done(); } continue; }
      if (/^::: ?[a-z]/.test(l)) { done(); now.push(l); shut = /^:::\s*$/; } else if (/^```/.test(l)) { done(); now.push(l); shut = /^```\s*$/; } else if (!l.trim()) done(); else now.push(l);
    }
    done(); return out;
  }
  async function arrange(body: string) {
    const mine = ++run, put: Bit[] = [], base = { turn: 0, size: 1, pen: '' }; let n = 1;
    put.push({ ...base, text: '{stamp}', x: 81, y: 5, w: 14, layer: n++ }, { ...base, text: '{date}', x: 8, y: 5, w: 58, layer: n++ }, { ...base, text: '{title}', x: 8, y: 11, w: 70, layer: n++ });
    if (mood.value.trim()) put.push({ ...base, text: '{mood}', x: 8, y: 30, w: 60, layer: n++ });
    const list = pieces(body); let photo = form.dataset.picture && !form.querySelector<HTMLInputElement>('[name=drop]')?.checked ? form.dataset.picture : '';
    const chosenFile = $<HTMLInputElement>('#photo').files?.[0];
    if (chosenFile) { const d = new FormData(); d.set('photo', chosenFile); const r = await fetch('/api/picture', { method: 'POST', body: d }).catch(() => null); if (r?.ok) { photo = await r.text(); clearPhoto(); } }
    if (mine !== run) return;
    if (photo) { const c = (q: string) => $<HTMLInputElement>(q).value.replace(/["[\]\n]/g, ' ').trim(); list.splice(Math.min(1, list.length), 0, `![${c('#alt')}](${photo}${c('#caption') ? ` "${c('#caption')}"` : ''})`); }
    list.forEach((t) => put.push({ ...base, text: t, x: 8, y: 0, w: kindOf(t) === 'photo' ? 58 : kindOf(t) === 'draw' ? 18 : 84, turn: kindOf(t) === 'photo' ? -2 : 0, layer: n++ }));
    pick(null); desk.replaceChildren(); bits = []; const live = put.map(make); await Promise.all(live.map(fill));
    await Promise.all([...desk.querySelectorAll('img')].map((i) => Promise.race([i.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1500))])));
    if (mine !== run) return;
    // Lay them down the page one under the other, ready to be moved.
    let y = 11; live.filter((b) => !['stamp', 'date'].includes(b.kind)).forEach((b) => { b.y = y; if (b.kind === 'photo') b.x = 21; lay(b); y += high(b) + (b.kind === 'title' ? 2 : 5); });
    const s = stickers(); s.forEach((k, i) => { const b = make({ ...base, text: `:${k.id.replace(/^[as]-/, '')}:`, x: between(k.x * 0.86, 2, 82), y: y + (k.y - 30) * 0.2, w: 15, turn: k.turn, layer: n + i }); fill(b); });
    if (s.length) setStickers([]);
    past = []; ahead = []; keep();
  }
  return {
    async start() {
      if (on) { if (isFree(text.value)) return; } on = true;
      if (isFree(text.value)) { run++; await load(text.value); past = []; ahead = []; stretch(); past.push(text.value); stepped(); return; }
      if (flat && flat.lines === text.value && flat.free) { text.value = flat.free; run++; await load(text.value); past = [text.value]; ahead = []; setStickers([]); stepped(); changed(); return; }
      const lines = text.value, s = structuredClone(stickers()); await arrange(lines); flat = { lines, free: '', stickers: s, made: text.value };
    },
    stop() {
      if (!on) return; on = false; finish(); run++; pick(null); open(null);
      const free = text.value; if (!isFree(free)) return;
      // Nothing was moved: give back exactly what there was.
      if (flat?.made === free) { text.value = flat.lines; setStickers(flat.stickers); flat = null; return; }
      text.value = words(free); flat = { lines: text.value, free, stickers: [] };
    },
    blank: () => !bits.some((b) => !['title', 'date', 'mood', 'stamp'].includes(b.kind) && b.text.trim()),
  };
}

