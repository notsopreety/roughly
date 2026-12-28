// A free page: every piece lies wherever it was put. It is still an ordinary .md file.
// Each piece is normal writing, with a line above it that says where it goes:
//   <!-- at 8 24, wide 60, turn -2, size 1.2, layer 3, pen red -->
// All distances are hundredths of the page's width, so a page looks the same on every screen.

export type Bit = { text: string; x: number; y: number; w: number; turn: number; size: number; layer: number; pen: string };
export const pens = ['red', 'blue', 'green', 'gold', 'purple', 'pink'] as const;
/** Paintings that can be put on a page, written {art poppy}. */
export const arts: Record<string, string> = {
  'washi-rose': 'Rose tape', 'washi-sky': 'Blue tape', 'washi-sage': 'Green tape', 'washi-ochre': 'Yellow tape', 'washi-plum': 'Plum tape',
  'splash-rose': 'Rose splash', 'splash-sky': 'Blue splash', 'splash-sage': 'Green splash', 'splash-ochre': 'Yellow splash', 'splash-plum': 'Plum splash',
  'stroke-rose': 'Rose brush stroke', 'stroke-sky': 'Blue brush stroke', 'stroke-sage': 'Green brush stroke', 'stroke-ochre': 'Yellow brush stroke', 'stroke-plum': 'Plum brush stroke',
  poppy: 'Red poppy', tickseed: 'Tickseed', gentian: 'Gentian', 'wild-rose': 'Wild rose', 'california-poppy': 'California poppy', 'baby-blue-eyes': 'Baby blue eyes', columbine: 'Columbine', fern: 'Fern', mushroom: 'Mushroom', branch: 'Birds on a branch',
  'butterfly-red': 'Red butterfly', 'butterfly-moon': 'Moon butterfly', robin: 'Robin', 'shell-round': 'Round shell', 'shell-fan': 'Fan shell', 'shell-cone': 'Cone shell',
  'wax-red': 'Red wax seal', 'wax-plum': 'Plum wax seal', lace: 'Lace', coffee: 'Coffee ring', 'ink-blue': 'Blue ink blot', 'ink-black': 'Black ink blot',
};
const head = /^<!-- free page(?:, tall (\d+(?:\.\d+)?))? -->[ \t]*$/m, spot = /^<!-- at (-?[\d.]+) (-?[\d.]+)([^>\n]*)-->[ \t]*$/;
const special = /^\{(?:title|date|mood|stamp|art [a-z-]+)\}$/;
export const isFree = (body: string) => /^\s*<!-- free page\b/.test(body);
export const artOf = (text: string) => { const n = /^\{art ([a-z-]+)\}$/.exec(text)?.[1]; return n && Object.hasOwn(arts, n) ? n : undefined; };

const keep = (n: number, least: number, most: number, or: number) => (Number.isFinite(n) ? Math.min(most, Math.max(least, n)) : or);
export function parseFree(body: string): { tall: number; bits: Bit[] } {
  const bits: Bit[] = []; let now: Bit | null = null;
  for (const l of body.replace(/\r\n/g, '\n').split('\n')) {
    const m = spot.exec(l);
    if (m) {
      const n = (name: string) => parseFloat(new RegExp(`\\b${name} (-?[\\d.]+)`).exec(m[3])?.[1] ?? ''), pen = /\bpen ([a-z]+)/.exec(m[3])?.[1] ?? '';
      bits.push(now = { text: '', x: keep(+m[1], -100, 100, 8), y: keep(+m[2], -30, 3000, 8), w: keep(n('wide'), 4, 160, 60), turn: keep(n('turn'), -180, 180, 0), size: keep(n('size'), 0.4, 4, 1), layer: Math.round(keep(n('layer'), -500, 999, 1)), pen: (pens as readonly string[]).includes(pen) ? pen : '' });
    } else if (now) now.text += `${l}\n`;
  }
  const kept = bits.map((b) => ({ ...b, text: b.text.trim() })).filter((b) => b.text).slice(0, 300);
  return { tall: keep(parseFloat(head.exec(body)?.[1] ?? ''), 40, 3200, Math.max(110, ...kept.map((b) => b.y + 40))), bits: kept };
}
const r = (n: number) => String(Math.round(n * 10) / 10);
/** Pieces are filed from the top of the page down, so the file and screen readers follow the page. */
export const inOrder = <T extends Bit>(bits: T[]) => [...bits].sort((a, b) => a.y - b.y || a.x - b.x);
export const writeFree = (tall: number, bits: Bit[]) => [`<!-- free page, tall ${r(tall)} -->`, ...inOrder(bits).map((b) =>
  `<!-- at ${r(b.x)} ${r(b.y)}, wide ${r(b.w)}${b.turn ? `, turn ${r(b.turn)}` : ''}${b.size !== 1 ? `, size ${Math.round(b.size * 100) / 100}` : ''}, layer ${b.layer}${b.pen ? `, pen ${b.pen}` : ''} -->\n${b.text.trim().replace(/^<!-- (at|free page) /gm, '<!- $1 ')}`)].join('\n\n');
/** Only the writing, in reading order. */
export const words = (body: string) => (isFree(body) ? parseFree(body).bits.map((b) => b.text).filter((t) => !special.test(t)).join('\n\n') : body);
export const kindOf = (text: string) => (special.test(text) ? text.slice(1, -1).split(' ')[0] : /^:[a-z][a-z-]+:$/.test(text) ? 'draw' : /^!\[[^\]\n]*\]\([^)\n]*\)$/.test(text) ? 'photo' : /^(:::|> ?\[!)/.test(text) ? 'paper' : 'text');
export const bitStyle = (b: Bit) => `--x:${r(b.x)};--y:${r(b.y)};--w:${r(b.w)};--t:${r(b.turn)};--s:${Math.round(b.size * 100) / 100};z-index:${b.layer}`;
