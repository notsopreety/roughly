import { stickerHref } from '../lib/marks';
import { navigate } from 'astro:transitions/client';

type Stuck = { id: string; x: number; y: number; turn: number };
document.addEventListener('astro:page-load', () => {
  const form = document.querySelector<HTMLFormElement>('form.write');
  if (!form) return;
  const $ = <T extends HTMLElement>(q: string) => form.querySelector<T>(q)!;
  const key = `roughly-draft:${form.dataset.id || 'new'}`, note = $('.draft'), problem = $('.problem'), strip = $('.sticker-strip'), said = $('[data-said]');
  const hidden = $<HTMLInputElement>('[name=stickers]');
  let stuck: Stuck[] = [];

  /* stickers: tap to add, then drag, or use the arrow keys and Delete */
  const clamp = (n: number) => Math.round(Math.min(92, Math.max(8, n)) * 10) / 10;
  const keep = () => { hidden.value = JSON.stringify(stuck); saveDraft(); };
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
    fresh.onclick = () => { localStorage.removeItem(key); form.reset(); restick(original); show(); count(); note.textContent = ''; $('#title').focus(); };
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
  const wrap = (m: string) => {
    const { selectionStart: a, selectionEnd: b, value } = text, words = value.slice(a, b), n = m.length;
    if (value.slice(a - n, a) === m && value.slice(b, b + n) === m) put(a - n, b + n, words, [a - n, b - n]);
    else put(a, b, m + words + m, [a + n, b + n]);
  };
  form.querySelectorAll<HTMLElement>('.pens button:not([data-read])').forEach((b) => b.addEventListener('click', () => {
    const { wrap: w, start, line } = b.dataset, { selectionStart: a, selectionEnd: z, value } = text;
    if (w) return wrap(w);
    if (line) { const gap = value.slice(0, a).trim() ? '\n\n' : '', words = `${gap}${line}\n\n`; return put(z, z, words, [z + words.length, z + words.length]); }
    const from = value.lastIndexOf('\n', a - 1) + 1, words = value.slice(from, z).split('\n').map((l) => start + l).join('\n');
    put(from, z, words, [from + words.length, from + words.length]);
  }));
  form.querySelectorAll<HTMLElement>('[data-put]').forEach((b) => b.addEventListener('click', () => {
    if (!area.hidden) readBack(false);
    const { selectionEnd: z, value } = text, words = `${value.slice(0, z).trim() ? '\n\n' : ''}${b.dataset.put}\n\n`;
    put(z, z, words, [z + words.length, z + words.length]); text.scrollIntoView({ block: 'center' });
  }));
  const area = $('[data-readback]'), reader = $<HTMLButtonElement>('[data-read]');
  async function readBack(on: boolean) {
    if (on) {
      try { const r = await fetch('/api/preview', { method: 'POST', body: text.value }); if (!r.ok) throw new Error(await r.text()); area.innerHTML = (await r.text()) || '<p>Nothing here yet.</p>'; document.dispatchEvent(new Event('diary:look')); }
      catch (e) { return complain(e instanceof TypeError ? "The diary isn't answering, so it can't be read back just now." : (e as Error).message); }
    }
    area.hidden = !on; text.hidden = on; reader.setAttribute('aria-pressed', String(on)); reader.classList.toggle('on', on); reader.textContent = on ? 'keep writing' : 'read it back'; if (on) area.focus({ preventScroll: true }); else text.focus();
  }
  reader.addEventListener('click', () => readBack(area.hidden));
  text.addEventListener('keydown', (e) => {
    const m = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && ({ b: '**', i: '*' } as Record<string, string>)[e.key.toLowerCase()];
    if (m) { e.preventDefault(); wrap(m); }
  });
  const count = () => { const n = text.value.trim() ? text.value.trim().split(/\s+/).length : 0; $('[data-count]').textContent = n ? `${n} ${n === 1 ? 'word' : 'words'} so far.` : 'Any length is fine.'; };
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

  const complain = (text: string, field?: HTMLElement) => {
    problem.textContent = text; problem.hidden = false; problem.scrollIntoView({ block: 'center' }); field?.focus({ preventScroll: true });
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); problem.hidden = true;
    const data = new FormData(form), byFile = data.get('how') === 'file';
    if (!byFile && !String(data.get('text')).trim()) return complain('This page is still blank. Write a line first.', $('#text'));
    if (byFile && !$<HTMLInputElement>('#page').files?.length && form.querySelector('.by-file .hint')?.textContent?.startsWith('It keeps')) return complain('Choose an HTML file first.', $('#page'));
    const button = $<HTMLButtonElement>('.save .button'); button.disabled = true; note.textContent = 'writing it down…';
    try {
      const r = await fetch(form.action, { method: 'POST', body: data });
      if (!r.ok) throw new Error(await r.text());
      saved = true; clearTimeout(timer); localStorage.removeItem(key); navigate(r.url);
    } catch (err) {
      note.textContent = ''; button.disabled = false;
      complain(err instanceof TypeError ? "The diary isn't answering. Check it is still running, then try again. Your words are kept here." : (err as Error).message);
    }
  });
});
