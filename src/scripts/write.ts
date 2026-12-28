import { stickerHref } from '../lib/marks';
import { words as onlyWords } from '../lib/free';
import { freeDesk } from './free';
import { navigate } from 'astro:transitions/client';

type Stuck = { id: string; x: number; y: number; turn: number };
document.addEventListener('astro:page-load', () => {
  const form = document.querySelector<HTMLFormElement>('form.write');
  if (!form) return;
  const $ = <T extends HTMLElement>(q: string) => form.querySelector<T>(q)!;
  const key = `roughly-draft:${form.dataset.id || 'new'}`, note = $('.draft'), problem = $('.problem'), strip = $('.side .sticker-strip'), said = $('[data-said]');
  const hidden = $<HTMLInputElement>('[name=stickers]');
  let stuck: Stuck[] = [], redraw = () => {};

  /* stickers: tap to add, then drag, or use the arrow keys and Delete */
  const clamp = (n: number) => Math.round(Math.min(92, Math.max(8, n)) * 10) / 10;
  const keep = () => { hidden.value = JSON.stringify(stuck); saveDraft(); redraw(); };
  function stick(s: Stuck) {
    const name = $(`[data-sticker="${s.id}"]`).getAttribute('aria-label')!, el = document.createElement('button');
    el.type = 'button'; el.className = 'stuck';
    el.setAttribute('aria-label', `${name} sticker. Arrow keys move it, Delete peels it off.`);
    el.innerHTML = `<svg class="doodle" viewBox="0 0 48 48" aria-hidden="true"><use href="${stickerHref(s.id)}"></use></svg>`;
    const draw = () => { el.style.left = `${s.x}%`; el.style.top = `${s.y}%`; el.style.rotate = `${s.turn}deg`; };
    const peel = () => { stuck = stuck.filter((i) => i !== s); el.remove(); keep(); said.textContent = `${name} peeled off.`; };
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const b = strip.getBoundingClientRect(), dx = e.clientX - b.left - (s.x / 100) * b.width, dy = e.clientY - b.top - (s.y / 100) * b.height;
      el.setPointerCapture(e.pointerId);
      const drag = (m: PointerEvent) => { const r = strip.getBoundingClientRect(); s.x = clamp(((m.clientX - r.left - dx) / r.width) * 100); s.y = clamp(((m.clientY - r.top - dy) / r.height) * 100); draw(); };
      el.addEventListener('pointermove', drag);
      el.addEventListener('lostpointercapture', () => { el.removeEventListener('pointermove', drag); keep(); }, { once: true });
    });
    el.addEventListener('dblclick', peel);
    el.addEventListener('keydown', (e) => {
      const step = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] } as Record<string, number[]>)[e.key];
      if (step) { e.preventDefault(); s.x = clamp(s.x + step[0]); s.y = clamp(s.y + step[1]); draw(); keep(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); peel(); $('[data-sticker]').focus(); }
    });
    draw(); strip.append(el);
    if (el.isConnected && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ scale: 1.9, opacity: 0 }, { scale: 0.9, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 300, easing: 'ease-out' });
  }
  const restick = (json: string) => { strip.replaceChildren(); try { stuck = JSON.parse(json); } catch { stuck = []; } stuck.forEach(stick); hidden.value = JSON.stringify(stuck); };
  form.querySelectorAll<HTMLElement>('[data-sticker]').forEach((b) => b.addEventListener('click', () => {
    if (stuck.length >= 40) { said.textContent = 'That is all the stickers one page can hold.'; return; }
    const n = stuck.length, s = { id: b.dataset.sticker!, x: clamp(14 + ((n * 23) % 74)), y: clamp(35 + ((n * 17) % 34)), turn: ((n * 13) % 25) - 12 };
    stuck.push(s); stick(s); keep(); said.textContent = `${b.getAttribute('aria-label')} stuck on. Double-tap it to peel it off.`;
  }));

  /* an unfinished page is remembered in this browser until it is saved */
  const fields = ['title', 'date', 'how', 'text', 'weather', 'mood', 'tags', 'caption', 'alt', 'pressed', 'stickers'];
  let timer = 0, saved = false;
  function saveDraft() {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (saved) return;
      const data = new FormData(form!);
      try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(fields.map((f) => [f, data.get(f) ?? ''])))); note.textContent = 'draft kept'; } catch { /* private window */ }
    }, 400);
  }
  let draft: Record<string, string> | null = null;
  try { draft = JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { /* ignore */ }
  const original = hidden.value;
  if (draft) {
    for (const f of fields) {
      const el = form.elements.namedItem(f);
      if (typeof draft[f] === 'string' && el) (el as HTMLInputElement | RadioNodeList).value = draft[f];
    }
    note.textContent = 'picked up where you left off. ';
    const fresh = document.createElement('button');
    fresh.type = 'button'; fresh.className = 'link'; fresh.textContent = form.dataset.id ? 'Undo my changes' : 'Start fresh';
    fresh.onclick = () => { localStorage.removeItem(key); form.reset(); restick(original); show(); count(); switched(); redraw(); note.textContent = ''; $('#title').focus(); };
    note.append(fresh);
  }
  restick(draft?.stickers || original);
  form.addEventListener('input', saveDraft);

  /* pens: wrap the chosen words, or start a line */
  const text = $<HTMLTextAreaElement>('#text');
  const put = (from: number, to: number, words: string, pick: [number, number]) => {
    text.focus(); text.setSelectionRange(from, to);
    // insertText keeps undo working; setRangeText is the plain fallback.
    if (!document.execCommand('insertText', false, words)) { text.setRangeText(words, from, to); text.dispatchEvent(new Event('input', { bubbles: true })); }
    text.setSelectionRange(...pick);
  };
  const wrap = (m: string, close = m) => {
    const { selectionStart: a, selectionEnd: b, value } = text, words = value.slice(a, b), n = m.length;
    if (value.slice(a - n, a) === m && value.slice(b, b + close.length) === close) put(a - n, b + close.length, words, [a - n, b - n]);
    else put(a, b, m + words + close, [a + n, b + n]);
  };
  form.querySelectorAll<HTMLElement>('.pens button').forEach((b) => b.addEventListener('click', () => {
    const { wrap: w, start, line, close } = b.dataset, { selectionStart: a, selectionEnd: z, value } = text;
    if (w) return wrap(w, close);
    if (line) { const gap = value.slice(0, a).trim() ? '\n\n' : '', words = `${gap}${line}\n\n`; return put(z, z, words, [z + words.length, z + words.length]); }
    const from = value.lastIndexOf('\n', a - 1) + 1, words = value.slice(from, z).split('\n').map((l) => start + l).join('\n');
    put(from, z, words, [from + words.length, from + words.length]);
  }));
  const insert = (paper: string, from = text.selectionEnd, to = from) => {
    const before = text.value.slice(0, from), gap = !before.trim() ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n', words = `${gap}${paper}\n\n`;
    put(from, to, words, [from + words.length, from + words.length]);
  };
  form.querySelectorAll<HTMLElement>('[data-put]').forEach((b) => b.addEventListener('click', () => { if (view === 'read') look('write'); insert(b.dataset.put!); text.scrollIntoView({ block: 'center' }); }));

  /* the drawer of drawings */
  const drawer = [...form.querySelectorAll<HTMLElement>('[data-draw]')], finder = $<HTMLInputElement>('#find-drawing');
  drawer.forEach((b) => b.addEventListener('click', () => {
    const at = text.selectionEnd, space = at && !/\s$/.test(text.value.slice(0, at)) ? ' ' : '', words = `${space}:${b.dataset.draw}: `;
    put(at, at, words, [at + words.length, at + words.length]);
  }));
  finder.addEventListener('input', (e) => {
    e.stopPropagation();
    const want = finder.value.trim().toLowerCase(); let any = false;
    drawer.forEach((b) => { b.hidden = Boolean(want) && !`${b.dataset.draw} ${b.getAttribute('aria-label')!.slice(8)}`.toLowerCase().includes(want); any ||= !b.hidden; });
    $('[data-none]').hidden = any;
  });
  finder.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); drawer.find((b) => !b.hidden)?.click(); } });

  /* suggestions while writing: / for papers, : for drawings */
  const hints = $('.hints'), sheets = [...form.querySelectorAll<HTMLElement>('[data-put]')].map((b) => ({ name: b.closest('li')!.querySelector('b')!.textContent!, text: b.dataset.put! }));
  let shut = '';
  function suggest() {
    const at = text.selectionEnd, before = text.value.slice(0, at), m = /(^|\n)\/([a-z ]{0,20})$/i.exec(before) ?? /(^|[\s(]):([a-z][a-z-]*)$/.exec(before);
    const paper = m?.[0].includes('/'), want = m?.[2].toLowerCase() ?? '', from = at - want.length - 1;
    if (!m || text.selectionStart !== at || shut === m[0]) { hints.hidden = true; return; }
    shut = '';
    const found = (paper ? sheets.filter((s) => s.name.toLowerCase().includes(want)).sort((a, b) => Number(b.name.toLowerCase().startsWith(want)) - Number(a.name.toLowerCase().startsWith(want))).map((s) => ({ label: s.name, go: () => insert(s.text, from, text.selectionEnd), art: null as Node | null }))
      : drawer.filter((b) => b.dataset.draw!.includes(want)).sort((a, b) => Number(b.dataset.draw!.startsWith(want)) - Number(a.dataset.draw!.startsWith(want))).map((b) => ({ label: b.dataset.draw!, go: () => { const w = `:${b.dataset.draw}: `; put(from, text.selectionEnd, w, [from + w.length, from + w.length]); }, art: b.querySelector('svg')!.cloneNode(true) as Node | null }))).slice(0, paper ? 60 : 12);
    hints.replaceChildren(...found.map(({ label, go, art }, i) => {
      const b = document.createElement('button'); b.type = 'button'; if (art) b.append(art); b.append(label); if (!i) b.append(Object.assign(document.createElement('kbd'), { textContent: 'Tab' }));
      b.addEventListener('pointerdown', (e) => e.preventDefault()); b.addEventListener('click', () => { go(); hints.hidden = true; }); return b;
    }));
    hints.hidden = !found.length; hints.scrollLeft = 0; document.dispatchEvent(new Event('diary:look'));
  }
  text.addEventListener('input', suggest); text.addEventListener('click', suggest); text.addEventListener('blur', () => setTimeout(() => { if (!hints.contains(document.activeElement)) hints.hidden = true; }, 150));
  text.addEventListener('keydown', (e) => {
    const m = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && ({ b: '**', i: '*' } as Record<string, string>)[e.key.toLowerCase()];
    if (m) { e.preventDefault(); wrap(m); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'Enter')) { e.preventDefault(); form.requestSubmit(); return; }
    if (!hints.hidden && e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); hints.querySelector('button')?.click(); return; }
    if (!hints.hidden && e.key === 'Escape') { e.preventDefault(); shut = /(?:^|\n|[\s(])[/:][^\n/:]*$/.exec(text.value.slice(0, text.selectionEnd))?.[0] ?? ''; hints.hidden = true; return; }
    // Enter carries a list on. Enter on an empty item ends it.
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && text.selectionStart === text.selectionEnd) {
      const at = text.selectionEnd, from = text.value.lastIndexOf('\n', at - 1) + 1, item = /^(\s*)([-*] \[[ x]\] |[-*] |(\d+)\. |> )(.*)$/i.exec(text.value.slice(from, at));
      if (!item) return;
      e.preventDefault();
      if (!item[4].trim()) return put(from, at, '', [from, from]);
      const next = `\n${item[1]}${item[3] ? `${+item[3] + 1}. ` : item[2].replace(/\[x\]/i, '[ ]')}`; put(at, at, next, [at + next.length, at + next.length]);
    }
  });
  const count = () => { const all = onlyWords(text.value).trim(), n = all ? all.split(/\s+/).length : 0; $('[data-count]').textContent = n ? `${n} ${n === 1 ? 'word' : 'words'} so far.` : 'Any length is fine.'; $('.sprout').style.setProperty('--tall', String(Math.min(1, n / 250))); };
  text.addEventListener('input', count); count();

  /* pictures and choices */
  const photo = $<HTMLInputElement>('#photo'), preview = $<HTMLImageElement>('.preview'), had = preview.getAttribute('src');
  let url = '';
  function show() {
    const drop = form!.querySelector<HTMLInputElement>('[name=drop]')?.checked, file = photo.files?.[0];
    if (url) URL.revokeObjectURL(url);
    url = file ? URL.createObjectURL(file) : '';
    const src = url || (drop ? '' : had);
    preview.hidden = !src; if (src) preview.src = src;
    $('.with-photo').hidden = !src;
  }
  form.addEventListener('change', show); show();

  /* the page as it will look, drawn again as you write */
  const area = $('[data-readback]'), shown = $('.look-in'), views = [...document.querySelectorAll<HTMLButtonElement>('.views [data-view]')], wide = matchMedia('(min-width: 64rem)');
  const part = <T extends HTMLElement = HTMLElement>(n: string) => $<T>(`[data-look=${n}]`), made = new WeakMap<Element, string>();
  const how = () => String(new FormData(form!).get('how'));
  let view = 'write', ask: AbortController | null = null, asked: string | null = null, due = 0, fileUrl = '';
  try { view = localStorage.getItem('roughly-view') ?? (wide.matches ? 'both' : 'write'); } catch { /* private window */ }
  /** Changes only the parts that differ, so pictures don't blink and opened envelopes stay open. */
  function lay(html: string) {
    const t = document.createElement('template'); t.innerHTML = html || '<p class="blank-line">Nothing here yet. It will appear as you write.</p>';
    const next = [...t.content.children], old = [...area.children], src = next.map((n) => n.outerHTML);
    let a = 0, z = 0;
    while (a < next.length && a < old.length && made.get(old[a]) === src[a]) a++;
    while (z < next.length - a && z < old.length - a && made.get(old[old.length - 1 - z]) === src[next.length - 1 - z]) z++;
    const gone = old.slice(a, old.length - z), fresh = next.slice(a, next.length - z), before = old[old.length - z] ?? null;
    next.forEach((n, i) => made.set(n, src[i]));
    gone.forEach((g, i) => { if (g.matches('details[open]') && fresh[i]?.matches('details')) (fresh[i] as HTMLDetailsElement).open = true; g.remove(); });
    fresh.forEach((n, i) => { area.insertBefore(n, before); if (i >= gone.length && old.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) n.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'ease-out' }); });
    if (fresh.length) document.dispatchEvent(new Event('diary:look'));
    // Keep the line being written in sight.
    const at = fresh.at(-1);
    if (at && view === 'both' && document.activeElement === text) { const b = at.getBoundingClientRect(), s = shown.getBoundingClientRect(); if (b.bottom > s.bottom - 20 || b.top < s.top) shown.scrollTo({ top: shown.scrollTop + b.bottom - s.bottom + s.height * 0.3, behavior: 'smooth' }); }
  }
  async function read() {
    if (how() === 'free') return;
    const data = new FormData(form!), get = (n: string) => String(data.get(n) ?? '').trim(), file = get('how') === 'file';
    part('title').textContent = get('title') || (file ? 'Your HTML page' : 'A page with no name yet');
    const day = new Date(`${get('date')}T12:00`); part('date').textContent = Number.isNaN(+day) ? '' : day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const mark = $<HTMLElement>('.sky-mark'), sky = get('weather'); mark.toggleAttribute('hidden', !sky); if (sky) mark.querySelector('use')!.setAttribute('href', `#${sky}`);
    part('mood').hidden = !get('mood'); part('mood').textContent = `feeling ${get('mood')}`;
    const snap = part('photo'), src = preview.hidden ? '' : preview.src; snap.hidden = !src || file; if (src) { const img = snap.querySelector('img')!; if (img.src !== src) img.src = src; } snap.querySelector('span')!.textContent = get('caption');
    const stuckOn = part('stickers'); stuckOn.hidden = !stuck.length || file; stuckOn.replaceChildren(...stuck.map((s) => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); c.setAttribute('viewBox', '0 0 48 48'); c.setAttribute('class', 'doodle go'); c.setAttribute('style', `--size:3.6rem;left:${s.x}%;top:${s.y}%;rotate:${s.turn}deg`); c.innerHTML = `<use href="${stickerHref(s.id)}"></use>`; return c; }));
    const frame = part<HTMLIFrameElement>('file'), page = $<HTMLInputElement>('#page').files?.[0]; frame.hidden = !file || !page; area.hidden = file && Boolean(page);
    if (file) { const name = page ? `${page.name}${page.size}${page.lastModified}` : ''; if (page && name !== fileUrl) { fileUrl = name; frame.srcdoc = await page.text(); } if (!page) lay('<p>Choose an HTML file and it will show here.</p>'); asked = null; return; }
    if (asked === text.value) return;
    const words = text.value; ask?.abort(); ask = new AbortController();
    if (!words.trim()) { asked = words; return lay(''); }
    try {
      const r = await fetch('/api/preview', { method: 'POST', body: words, signal: ask.signal });
      if (!r.ok) throw new Error(await r.text());
      const html = await r.text(); if (words !== text.value) return; asked = words; lay(html);
    } catch (e) { if ((e as Error).name !== 'AbortError') lay(`<p>${e instanceof TypeError ? "The diary isn't answering, so the page can't be shown just now." : 'That page is too long to show here. Saving still works.'}</p>`); }
  }
  const soon = () => { clearTimeout(due); if (view !== 'write') due = window.setTimeout(read, 180); };
  function look(to: string, by = false) {
    view = to === 'both' && !wide.matches ? 'write' : to; form!.dataset.view = view;
    views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    if (by) { try { localStorage.setItem('roughly-view', view); } catch { /* same */ } const s = view === 'write' ? $('.leaf') : $('.look'); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) s.animate([{ opacity: 0.2, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2, .8, .3, 1)' }); }
    if (view !== 'write') read();
  }
  views.forEach((b) => b.addEventListener('click', () => look(b.dataset.view!, true)));
  const resized = () => { if (!form!.isConnected) return wide.removeEventListener('change', resized); look(view); }; wide.addEventListener('change', resized);
  form.addEventListener('input', soon); form.addEventListener('change', soon); redraw = soon;

  /* a free page, where things are put by hand */
  const desk = freeDesk({ form, text, changed: () => { count(); saveDraft(); }, complain: (t) => complain(t), stickers: () => stuck, setStickers: (s) => { restick(JSON.stringify(s)); }, clearPhoto: () => { photo.value = ''; show(); } });
  function switched() { if (how() === 'free') { desk.start(); } else { desk.stop(); look(view); count(); } }
  form.querySelectorAll('[name=how]').forEach((r) => r.addEventListener('change', () => { try { localStorage.setItem('roughly-how', how()); } catch { /* same */ } switched(); }));
  if (!form.dataset.id && !draft) { let last = null; try { last = localStorage.getItem('roughly-how'); } catch { /* same */ } if (last === 'text' || last === 'free') (form.elements.namedItem('how') as RadioNodeList).value = last; }
  look(view); switched();


  const complain = (text: string, field?: HTMLElement) => {
    if (view === 'read') look('write'); problem.textContent = text; problem.hidden = false; problem.scrollIntoView({ block: 'center' }); field?.focus({ preventScroll: true });
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); problem.hidden = true;
    const data = new FormData(form), byFile = data.get('how') === 'file';
    if (data.get('how') === 'free' && desk.blank()) return complain('This page is still blank. Double-tap it and write something first.');
    if (!byFile && !String(data.get('text')).trim()) return complain('This page is still blank. Write a line first.', $('#text'));
    if (byFile && !$<HTMLInputElement>('#page').files?.length && form.querySelector('.by-file .hint')?.textContent?.startsWith('It keeps')) return complain('Choose an HTML file first.', $('#page'));
    const button = $<HTMLButtonElement>('.save .button'); button.disabled = true; button.classList.add('busy-pen'); note.textContent = 'writing it down…';
    try {
      const r = await fetch(form.action, { method: 'POST', body: data });
      if (!r.ok) throw new Error(await r.text());
      saved = true; clearTimeout(timer); localStorage.removeItem(key); navigate(r.url);
    } catch (err) {
      note.textContent = ''; button.disabled = false; button.classList.remove('busy-pen');
      complain(err instanceof TypeError ? "The diary isn't answering. Check it is still running, then try again. What you wrote is still here." : (err as Error).message);
    }
  });
});
