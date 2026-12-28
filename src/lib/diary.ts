// The diary is a folder of files. Each page is one .md or .html file in diary/,
// read when it is asked for, so changes show up without a rebuild.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parse, stringify } from 'yaml';
import { marked, type Tokens } from 'marked';
import { z } from 'astro/zod';
import { site } from '../site';
import { inks, plants, skies, stickerIds, type Ink, type Plant } from './marks';

export const folder = path.resolve(process.env.DIARY_DIR || 'diary');
export const pictureFolder = path.join(folder, 'pictures');
const bin = path.join(folder, '.bin');

const text = (max: number) => z.coerce.string().transform((s) => s.trim().slice(0, max));
const keepsake = z.discriminatedUnion('type', [
  z.object({ type: z.literal('receipt'), title: z.string(), lines: z.array(z.tuple([z.coerce.string(), z.coerce.string()])), note: z.string().optional() }),
  z.object({ type: z.literal('list'), title: z.string(), items: z.array(z.coerce.string()) }),
  z.object({ type: z.literal('note'), text: z.string() }),
]);
const sticker = z.object({ id: z.enum(stickerIds), x: z.number().min(0).max(100), y: z.number().min(0).max(100), turn: z.number().min(-180).max(180).default(0) });

// Files get edited by hand, so a bad value falls back instead of breaking the diary.
const schema = z.object({
  title: text(120).optional().catch(undefined),
  date: z.preprocess((d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? '').slice(0, 10)), z.string().refine(isDay)).optional().catch(undefined),
  weather: z.enum(skies).optional().catch(undefined),
  mood: text(80).optional().catch(undefined),
  tags: z.preprocess((t) => (typeof t === 'string' ? t.split(',') : t), z.array(text(30))).transform(cleanTags).catch([]),
  picture: z.string().optional().catch(undefined),
  alt: text(300).catch(''),
  caption: text(120).optional().catch(undefined),
  pressed: z.enum(plants).optional().catch(undefined),
  keepsakes: z.array(keepsake).catch([]),
  stickers: z.array(sticker).max(40).catch([]),
});
export type Details = z.infer<typeof schema>;
export type Keepsake = z.infer<typeof keepsake>;
export type Page = Omit<Details, 'title' | 'date'> & { id: string; kind: 'md' | 'html'; title: string; date: string; body: string; plant: Plant; ink: Ink };

function isDay(s: string) {
  return /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
}
export function cleanTags(tags: string[]) {
  return [...new Set(tags.map((t) => t.replace(/[#/?\\]/g, '').trim().toLowerCase()).filter(Boolean))].slice(0, 12);
}
export const readDetails = (raw: unknown): Details => schema.parse(raw && typeof raw === 'object' ? raw : {});

const validId = (id: string) => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.,!'’()&+-]{0,120}$/u.test(id);

/** Details sit in front matter for .md, and in an opening comment for .html so the page still works on its own. */
const mdHead = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const htmlHead = /^\uFEFF?\s*<!--\s*diary\r?\n([\s\S]*?)-->\s*/;

function split(kind: Page['kind'], source: string) {
  const m = source.match(kind === 'md' ? mdHead : htmlHead);
  if (!m) return { raw: {}, body: source };
  let raw: unknown = {};
  try { raw = parse(m[1]); } catch { /* keep the writing even if the details are unreadable */ }
  return { raw, body: source.slice(m[0].length).trimStart() };
}
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', hellip: '…' };
const decode = (s: string) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (all, e: string) => {
  if (e[0] !== '#') return entities[e.toLowerCase()] ?? all;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
});
export const htmlTitle = (html: string) => decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim();

const pick = <T,>(list: readonly T[], id: string) => list[[...id].reduce((n, c) => (n * 31 + c.codePointAt(0)!) >>> 0, 7) % list.length];

const remembered = new Map<string, { stamp: string; page: Page }>();
async function read(file: string): Promise<Page | undefined> {
  const ext = path.extname(file).toLowerCase(), id = path.basename(file, path.extname(file));
  if (!['.md', '.html', '.htm'].includes(ext) || !validId(id)) return;
  const full = path.join(folder, file);
  try {
    const stat = await fs.stat(full);
    if (!stat.isFile()) return;
    const stamp = `${stat.mtimeMs}-${stat.size}`, old = remembered.get(file);
    if (old?.stamp === stamp) return old.page;
    const kind = ext === '.md' ? 'md' : 'html';
    const { raw, body } = split(kind, await fs.readFile(full, 'utf8'));
    const d = readDetails(raw), day = id.slice(0, 10);
    const page: Page = {
      ...d, id, kind, body,
      title: d.title || (kind === 'html' && htmlTitle(body)) || id.replace(/^\d{4}-\d\d-\d\d-?/, '').replace(/[-_]+/g, ' ') || 'Untitled',
      date: d.date ?? (isDay(day) ? day : stat.mtime.toISOString().slice(0, 10)),
      plant: d.pressed ?? pick(plants, id), ink: pick(inks, id),
    };
    remembered.set(file, { stamp, page });
    return page;
  } catch { return; }
}

/** Every page, newest first. */
export async function getPages(): Promise<Page[]> {
  const files = await fs.readdir(folder).catch(() => [] as string[]);
  const pages = (await Promise.all(files.map(read))).filter((p) => p !== undefined);
  return pages.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}
const fileOf = async (id: string) => (validId(id) ? (await fs.readdir(folder).catch(() => [] as string[])).find((f) => /\.(md|html?)$/i.test(f) && path.basename(f, path.extname(f)) === id) : undefined);
export async function getPage(id: string) {
  const file = await fileOf(id);
  return file ? read(file) : undefined;
}

/** Writes to a spare file first, so a crash can't leave half a page behind. */
async function write(file: string, content: string | Uint8Array) {
  const spare = `${file}.${process.pid}-${Date.now()}.tmp`;
  await fs.writeFile(spare, content);
  await fs.rename(spare, file);
}
export function slug(title: string) {
  return title.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^[-\p{M}]+|-+$/gu, '').slice(0, 50).replace(/-+$/, '') || 'page';
}
async function freeId(base: string) {
  let id = base;
  for (let n = 2; await fileOf(id); n++) id = `${base}-${n}`;
  return id;
}
export async function savePage(input: { id?: string; kind: Page['kind']; details: Details; body: string }) {
  await fs.mkdir(folder, { recursive: true });
  const { details, kind } = input;
  const kept = Object.fromEntries(Object.entries(details).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));
  const head = stringify(kept, { lineWidth: 0 });
  const body = input.body.replace(/\r\n/g, '\n').trim();
  // "--" would end an HTML comment early.
  const source = kind === 'md' ? `---\n${head}---\n\n${body}\n` : `<!-- diary\n${head.replace(/--/g, '—')}-->\n${body}\n`;
  const old = input.id ? await fileOf(input.id) : undefined;
  const id = old ? input.id! : await freeId(`${details.date}-${slug(details.title ?? '')}`);
  const file = `${id}.${kind}`;
  await write(path.join(folder, file), source);
  if (old && old !== file) await throwAway(old);
  return id;
}
async function throwAway(file: string) {
  await fs.mkdir(bin, { recursive: true });
  await fs.rename(path.join(folder, file), path.join(bin, `${Date.now()}-${file}`));
}
/** Moves a page to diary/.bin, where it can be rescued. */
export async function removePage(id: string) {
  const file = await fileOf(id);
  if (!file) return false;
  await throwAway(file);
  return true;
}
/** Straightens, shrinks and saves a photo. Location and camera details are not kept. */
export async function savePicture(data: Uint8Array, name: string) {
  const { default: sharp } = await import('sharp');
  const picture = await sharp(data, { limitInputPixels: 100_000_000 }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  await fs.mkdir(pictureFolder, { recursive: true });
  const file = `${name}-${Date.now().toString(36)}.webp`;
  await write(path.join(pictureFolder, file), picture);
  return file;
}
const shapes = new Map<string, { at: number; shape: number }>();
/** Width over height, so a page can leave the right space for a picture. Very long ones are trimmed a little.
    Nothing if the file has gone. */
export async function pictureShape(name: string) {
  if (/^https?:/.test(name)) return 4 / 3;
  const file = path.join(pictureFolder, path.basename(name));
  try {
    const at = (await fs.stat(file)).mtimeMs, known = shapes.get(file);
    if (known?.at === at) return known.shape;
    const { default: sharp } = await import('sharp');
    const { width, height, orientation = 1 } = await sharp(file).metadata();
    const shape = Math.round(100 * Math.min(1.8, Math.max(0.72, orientation > 4 ? height / width : width / height))) / 100;
    shapes.set(file, { at, shape });
    return shape;
  } catch { return undefined; }
}
/** A name taken from an address. Astro leaves marks such as commas and ampersands encoded. */
export const named = (part = '') => { try { return decodeURIComponent(part); } catch { return part; } };
export const pictureUrl = (name: string) => (/^https?:/.test(name) ? name : `/photos/${encodeURIComponent(path.basename(name))}`);

/* ---------- words ---------- */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const safe = (href: string) => /^(https?:|mailto:|\/(?!\/)|#|[^:]*$)/i.test(href.replace(/[\s\u0000-\u001f]/g, ''));
marked.use({
  // ==words== get a pen circle around them.
  extensions: [{
    name: 'circled', level: 'inline',
    start: (src: string) => src.indexOf('=='),
    tokenizer(src: string) { const m = /^==(?=\S)([^\n]*?\S)==/.exec(src); if (m) return { type: 'circled', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) }; },
    renderer(token) { return `<mark>${this.parser.parseInline(token.tokens ?? [])}</mark>`; },
  }],
  breaks: true, gfm: true,
  renderer: {
    html: ({ text }: Tokens.HTML | Tokens.Tag) => esc(text), // HTML belongs in an .html page, where it is sealed off
    link({ href, tokens }: Tokens.Link) {
      const words = this.parser.parseInline(tokens);
      return safe(href) ? `<a href="${esc(href)}"${/^https?:/i.test(href) ? ' rel="noopener"' : ''}>${words}</a>` : words;
    },
    image: ({ href, text }: Tokens.Image) => (safe(href) ? `<img src="${esc(/^(https?:|\/)/i.test(href) ? href : pictureUrl(href))}" alt="${esc(text)}" loading="lazy">` : esc(text)),
    heading({ tokens, depth }: Tokens.Heading) { const n = Math.min(6, depth + 1); return `<h${n}>${this.parser.parseInline(tokens)}</h${n}>`; },
  },
});
export const toHtml = (body: string) => marked.parse(body, { async: false });

/** Plain words, for search and previews. */
export function plain(page: Page) {
  const s = page.kind === 'html'
    ? decode((page.body.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? page.body).replace(/<(script|style|svg|template|head|button|select)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' '))
    : page.body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*(#+|>|[-*]|\d+\.)\s+/gm, '').replace(/^---+$/gm, '').replace(/[*_`~]|==/g, '');
  return s.replace(/\s+/g, ' ').trim();
}
export function opening(page: Page, length = 230) {
  // For an HTML page, its paragraphs read better than its buttons and headings.
  const said = page.kind === 'html' ? (page.body.match(/<p[\s>][\s\S]*?<\/p>/gi) ?? []).join(' ') : '';
  const s = (said && plain({ ...page, body: said })) || plain(page);
  if (s.length <= length) return s;
  const cut = s.slice(0, length), stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return stop > length * 0.55 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : length)}…`;
}

/* ---------- dates ---------- */
// A day has no time zone, so format it as UTC or it can slip by one.
const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat(site.language, { ...options, timeZone: 'UTC' });
  return (day: string) => f.format(new Date(`${day}T00:00:00Z`));
};
export const longDate = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDate = format({ day: 'numeric', month: 'short' });
export const monthName = format({ month: 'long', year: 'numeric' });
export function byMonth(pages: Page[]) {
  const months = new Map<string, Page[]>();
  for (const p of pages) months.set(p.date.slice(0, 7), [...(months.get(p.date.slice(0, 7)) ?? []), p]);
  return [...months].map(([key, pages]) => ({ key, pages }));
}
export function countTags(pages: Page[]) {
  const n = new Map<string, number>();
  for (const t of pages.flatMap((p) => p.tags)) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
