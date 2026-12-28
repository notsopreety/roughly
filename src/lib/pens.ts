/** Every way of writing on a diary page. The Write page shows them all (see `samples`). */
import { marked, type TokenizerAndRendererExtension, type Tokens } from 'marked';
import { stickerHref, stickerIds, stickerNames } from './marks';
import { scribbles } from './scribbles';
import { words } from './free';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const safe = (href: string) => /^(https?:|mailto:|\/(?!\/)|#|[^:]*$)/i.test(href.replace(/[\s\u0000-\u001f]/g, ''));
const picture = (name: string) => (/^(https?:|\/)/i.test(name) ? name : `/photos/${encodeURIComponent(name.split(/[\\/]/).pop()!)}`);

/** Stickers by short name. A moving one wins over a still one. */
const stickers = new Map([...stickerIds].sort((a, b) => Number(a.startsWith('a-')) - Number(b.startsWith('a-'))).map((id) => [id.replace(/^[as]-/, ''), id]));
const sticker = (id: string) => `<svg class="doodle inked" viewBox="0 0 48 48" aria-hidden="true"><use href="${stickerHref(id)}"></use></svg>`;

/** ==words between marks== */
const around = (name: string, mark: string, open: string, close: string): TokenizerAndRendererExtension => {
  const m = mark.replace(/[+^]/g, '\\$&'), rule = new RegExp(`^${m}(?=\\S)([^\\n]*?\\S)${m}`);
  return { name, level: 'inline', start: (s) => { const i = s.indexOf(mark); return i < 0 ? undefined : i; }, tokenizer(src) { const x = rule.exec(src); if (x) return { type: name, raw: x[0], tokens: this.lexer.inlineTokens(x[1]) }; }, renderer(t) { return open + this.parser.parseInline(t.tokens ?? []) + close; } };
};
const find = (rule: RegExp) => (s: string) => { const i = s.search(rule); return i < 0 ? undefined : i; };
const inks = 'red|blue|green|gold|purple|pink', looks = 'big|tiny|box|stamp|tape|glow', acts = 'wave|jump|shake|rainbow|cutout';
const letters = new Intl.Segmenter('ne', { granularity: 'grapheme' });
/** Letters that move or differ one by one. Screen readers get the plain words. */
const spell = (words: string) => { let n = 0; return `<span class="sr">${esc(words)}</span><span aria-hidden="true">${words.split(/(\s+)/).map((w) => (/^\s*$/.test(w) ? ' ' : `<span class="w">${[...letters.segment(w)].map((l) => `<i style="--i:${n++}">${esc(l.segment)}</i>`).join('')}</span>`)).join('')}</span>`; };
const arrows = { '-->': 'M3 13c10-6 22 5 33 0 8-4 14-1 21 0M46 4c4 4 8 6 12 9-5 2-8 5-11 10', '<--': 'M57 13c-10-6-22 5-33 0-8-4-14-1-21 0M14 4C10 8 6 10 2 13c5 2 8 5 11 10' } as const;
const inline: TokenizerAndRendererExtension[] = [
  around('circled', '==', '<mark>', '</mark>'), around('marker', '^^', '<span class="marker">', '</span>'), around('wavy', '++', '<u>', '</u>'),
  around('secret', '%%', '<label class="secret"><input type="checkbox" aria-label="Show the hidden words"><span>', '</span></label>'),
  { name: 'key', level: 'inline', start: find(/\[\[/), tokenizer(src) { const m = /^\[\[([^\[\]\n]{1,24})\]\]/.exec(src); if (m) return { type: 'key', raw: m[0], text: m[1] }; }, renderer: (t) => `<kbd>${esc(t.text)}</kbd>` },
  { name: 'ink', level: 'inline', start: find(new RegExp(`\\{(${inks}|${looks}):`)), tokenizer(src) { const m = new RegExp(`^\\{(${inks}|${looks}):[ ]?([^{}\\n]+)\\}`).exec(src); if (m) return { type: 'ink', raw: m[0], pen: m[1], tokens: this.lexer.inlineTokens(m[2]) }; }, renderer(t) { return `<span class="pen-${t.pen}">${this.parser.parseInline(t.tokens ?? [])}</span>`; } },
  { name: 'act', level: 'inline', start: find(new RegExp(`\\{(${acts}):`)), tokenizer(src) { const m = new RegExp(`^\\{(${acts}):[ ]?([^{}\\n]{1,120})\\}`).exec(src); if (m) return { type: 'act', raw: m[0], act: m[1], text: m[2] }; }, renderer: (t) => `<span class="fx fx-${t.act} moving">${spell(t.text)}</span>` },
  { name: 'gloss', level: 'inline', start: find(/\{[^{}|:\n]+\|/), tokenizer(src) { const m = /^\{([^{}|:\n]+)\|([^{}|\n]+)\}/.exec(src); if (m) return { type: 'gloss', raw: m[0], text: m[1].trim(), over: m[2].trim() }; }, renderer: (t) => `<ruby>${esc(t.text)}<rp> (</rp><rt>${esc(t.over)}</rt><rp>)</rp></ruby>` },
  { name: 'arrow', level: 'inline', start: find(/-->|<--/), tokenizer(src) { const m = /^(-->|<--)/.exec(src); if (m) return { type: 'arrow', raw: m[0] }; }, renderer: (t) => `<svg class="arrow" viewBox="0 0 60 26" role="img" aria-label="${t.raw === '-->' ? 'to' : 'from'}"><path d="${arrows[t.raw as '-->']}"/></svg>` },
  { name: 'aside', level: 'inline', start: find(/\^\[/), tokenizer(src) { const m = /^\^\[([^\[\]\n]+)\]/.exec(src); if (m) return { type: 'aside', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) }; }, renderer(t) { return `<small class="squeezed">${this.parser.parseInline(t.tokens ?? [])}</small>`; } },
  { name: 'stick', level: 'inline', start: find(/:[a-z][a-z-]+:/), tokenizer(src) { const m = /^:([a-z][a-z-]+):/.exec(src), id = m && stickers.get(m[1]); if (m && id) return { type: 'stick', raw: m[0], id }; }, renderer: (t) => sticker(t.id) },
];

/** Papers that are made of rows. */
type Row = { start: string; end: string; a: string; b: string };
const faces: Record<string, [string, string]> = {
  happy: ['#f7d84a', 'M15 20v2M33 20v2M14 28c5 8 15 8 20 0'], love: ['#f6b8c4', 'M12 19c2-4 5-2 5 0 0-2 4-3 5 0 0 3-4 5-5 6-2-1-5-3-5-6zM27 19c2-4 5-2 5 0 0-2 4-3 5 0 0 3-4 5-5 6-2-1-5-3-5-6zM16 31c4 5 12 5 16 0'],
  okay: ['#cfe0a8', 'M15 20v2M33 20v2M15 31c6 0 12 0 18-1'], sad: ['#a9cbe0', 'M15 21v2M33 21v2M15 34c5-6 13-6 18 0M34 26c2 3 2 5 0 5s-2-2 0-5'],
  sleepy: ['#d6c9ea', 'M12 22c2 2 4 2 6 0M30 22c2 2 4 2 6 0M21 31c0-3 6-3 6 0s-6 3-6 0z'], angry: ['#ef9a82', 'M12 16l7 4M36 16l-7 4M16 22v1M32 22v1M16 33c5-4 11-4 16 0'], sick: ['#b9d4a0', 'M13 19l5 3-5 3M35 19l-5 3 5 3M14 33c3-4 5 1 8-1s5-3 8 0 3 1 4 0'],
};
const face = (name: string) => { const mood = faces[name.toLowerCase()] ? name.toLowerCase() : 'okay', [skin, d] = faces[mood]; return `<svg viewBox="0 0 48 48" role="img" aria-label="${mood}"><path d="M24 5c12-1 19 8 19 19-1 12-8 19-19 19C12 43 5 35 5 24 6 12 13 5 24 5z" fill="${skin}"/><path d="${d}"/></svg>`; };
/** Days from today in Nepal. A date without a year means the next one. */
function daysTo(date: string) {
  const today = new Date(Date.now() + 20_700_000).toISOString().slice(0, 10), full = /^\d{4}-\d\d-\d\d$/.test(date), short = /^\d\d-\d\d$/.test(date);
  if (!full && !short) return NaN;
  const far = (d: string) => Math.round((Date.parse(d) - Date.parse(today)) / 86_400_000), year = +today.slice(0, 4);
  return full ? far(date) : far(`${year}-${date}`) >= 0 ? far(`${year}-${date}`) : far(`${year + 1}-${date}`);
}
const more: Record<string, (rows: Row[]) => string> = {
  photos: (rows) => `<div>${rows.filter((r) => safe(r.start)).map((r) => `<figure>${tape}<img src="${esc(picture(r.start))}" alt="${r.b ? '' : 'A picture'}" loading="lazy">${r.b ? `<figcaption>${r.b}</figcaption>` : ''}</figure>`).join('')}</div>`,
  habits: (rows) => `<ul>${rows.map((r) => { const days = r.end.replace(/\s/g, '').split('').slice(0, 14), done = days.filter((d) => /[x✓]/i.test(d)).length; return `<li><span>${r.a}</span><span class="days" role="img" aria-label="${done} of ${days.length} days">${days.map((d) => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 6c7-1 15-1 21 0 1 7 1 14 0 20-7 1-14 1-21 0-1-7-1-13 0-20z"/>${/[x✓]/i.test(d) ? '<path class="done" d="M7 8c6 5 12 11 18 17M25 6C19 12 13 19 6 26"/>' : ''}</svg>`).join('')}</span></li>`; }).join('')}</ul>`,
  bars: (rows) => { const n = rows.map((r) => Math.max(0, parseFloat(r.end) || 0)), most = Math.max(...n, 1); return `<ul>${rows.map((r, i) => `<li><span>${r.a}</span><span class="rail"><i class="grow-in" style="--n:${((100 * n[i]) / most).toFixed(1)}%"></i></span><b>${r.b}</b></li>`).join('')}</ul>`; },
  chat: (rows) => `<ul>${rows.map((r) => `<li${/^me$/i.test(r.start) ? ' class="mine-said"' : ''}><small>${r.a}</small><span>${r.b}</span></li>`).join('')}</ul>`,
  ticket: (rows) => `<dl>${rows.map((r) => `<div><dt>${r.a}</dt><dd>${r.b}</dd></div>`).join('')}</dl><i class="bars-code" aria-hidden="true"></i>`,
  countdown: (rows) => `<ul>${rows.map((r) => { const n = daysTo(r.end); return `<li><b>${Number.isNaN(n) ? '?' : Math.abs(n)}</b><span>${Number.isNaN(n) ? 'a date like 2027-08-11, please' : n > 0 ? `${n === 1 ? 'day' : 'days'} until` : n < 0 ? `${n === -1 ? 'day' : 'days'} since` : 'it is today!'}</span><strong>${r.a}</strong></li>`; }).join('')}</ul>`,
  draw: (rows) => `<div>${rows.flatMap((r) => r.start.split(/[\s,]+/)).map((n) => stickers.get(n.replace(/:/g, ''))).filter((id) => id !== undefined).slice(0, 24).map(sticker).join('')}</div>`,
  week: (rows) => `<ul>${rows.slice(0, 14).map((r) => `<li>${face(r.end)}<span>${r.a}</span></li>`).join('')}</ul>`,
  route: (rows) => `<ol>${rows.map((r) => `<li><b>${r.a}</b>${r.b ? `<span>${r.b}</span>` : ''}</li>`).join('')}</ol>`,
};

/** --- vine --- and friends: a drawn line. */
const line = (kind: string) => {
  if (kind === 'lights') return `<svg viewBox="0 0 420 46"><path d="M4 8c70 26 140 26 206 6 66 20 136 20 206-6"/>${[34, 82, 132, 180, 238, 288, 338, 386].map((x, i) => `<g class="bulb-in" style="--i:${i}"><path d="M${x} ${[17, 24, 27, 22, 22, 27, 24, 17][i]}v4"/><circle cx="${x}" cy="${[28, 35, 38, 33, 33, 38, 35, 28][i]}" r="7" fill="${['#ffd45a', '#f08a78', '#8fc7b0', '#f3b0c3'][i % 4]}"/></g>`).join('')}</svg>`;
  if (kind === 'paws') return `<svg viewBox="0 0 420 46">${Array.from({ length: 9 }, (_, i) => `<g class="step" style="--i:${i}" transform="translate(${18 + i * 46} ${i % 2 ? 30 : 14}) rotate(${i % 2 ? 78 : 98}) scale(1.02)"><path d="M-8 6c0-7 16-7 16 0 1 6-4 5-8 5s-9 1-8-5z" fill="currentColor"/><circle cx="-10" cy="-4" r="2.600" fill="currentColor"/><circle cx="-3.500" cy="-9" r="2.800" fill="currentColor"/><circle cx="3.500" cy="-9" r="2.800" fill="currentColor"/><circle cx="10" cy="-4" r="2.600" fill="currentColor"/></g>`).join('')}</svg>`;
  if (kind === 'stitches') return '<svg viewBox="0 0 420 46"><path d="M6 24c60-7 130 6 200 0s140-5 208 1" stroke-dasharray="15 10" stroke-width="4"/><path d="M196 14l22 20M218 13l-23 21" stroke-width="4"/></svg>';
  if (kind === 'birds') return '<svg viewBox="0 0 420 46"><path d="M4 34c80-10 150 6 220 0s130-6 192 1"/><path d="M92 31c-2-9 7-15 15-12 5 2 8 6 14 5-3 7-10 10-18 9-4 0-8-1-11-2zM106 33v3M92 24l-5 1M250 32c2-9-7-15-15-12-5 2-8 6-14 5 3 7 10 10 18 9 4 0 8-1 11-2zM236 34v3M250 25l5 1M318 32c-2-9 7-14 14-11 5 2 7 6 13 5-3 7-9 9-17 8" fill="var(--pale)"/></svg>';
  return `<svg viewBox="${scribbles[kind as 'vine'][0]}" class="scribble scribble-${kind}">${scribbles[kind as 'vine'][1]}</svg>`;
};
const rule: TokenizerAndRendererExtension = {
  name: 'drawn', level: 'block', start: find(/^--- ?[a-z]+ ?---/m),
  tokenizer(src) { const m = /^--- ?(vine|hearts|grass|bunting|loops|lights|paws|stitches|birds) ?---[ \t]*(?:\n+|$)/.exec(src); if (m) return { type: 'drawn', raw: m[0], kind: m[1] }; },
  renderer: (t) => `<div class="p-line line-${t.kind} moving" role="separator">${line(t.kind)}</div>\n`,
};

/** ::: kind title … ::: puts something on its own piece of paper. */
const papers = new Set(['sticky', 'letter', 'torn', 'chalk', 'fold', 'two', 'card', 'postcard', 'envelope', 'bubble', 'thought', 'banner', 'napkin', 'frame']), lists = new Set(['receipt', 'mixtape', 'timeline', 'rate', 'photos', 'habits', 'bars', 'chat', 'ticket', 'countdown', 'draw', 'week', 'route']);
const tape = '<i class="strip" aria-hidden="true"></i>';
const block: TokenizerAndRendererExtension = {
  name: 'paper', level: 'block', start: find(/^::: ?[a-z]/m),
  tokenizer(src) {
    const m = /^::: ?([a-z]+)(?:[ \t]+([^\n]*))?\n([\s\S]*?)(?:\n|^):::[ \t]*(?:\n+|$)/.exec(src);
    if (!m || !(papers.has(m[1]) || lists.has(m[1]))) return;
    const [raw, kind, title = '', body] = m, token: Tokens.Generic = { type: 'paper', raw, kind, head: this.lexer.inlineTokens(title.trim()) };
    if (lists.has(kind)) token.rows = body.split('\n').filter((l) => l.trim()).map((l) => { const [a, ...b] = l.split('|'), end = b.join('|').trim(); return { start: a.trim(), a: this.lexer.inlineTokens(a.trim()), b: this.lexer.inlineTokens(end), end, total: /^total\b/i.test(a.trim()) }; });
    else token.parts = (kind === 'two' ? body.split(/^\|\|\|[ \t]*$/m).slice(0, 2) : [body]).map((p) => this.lexer.blockTokens(p.trim(), []));
    return token;
  },
  renderer(t) {
    const line = (x: Tokens.Generic[]) => this.parser.parseInline(x), head = line(t.head), title = head && `<p class="p-head">${head}</p>`;
    if (t.rows) {
      const rows: { start: string; a: Tokens.Generic[]; b: Tokens.Generic[]; end: string; total: boolean }[] = t.rows;
      if (t.kind === 'receipt') return `<div class="p p-receipt">${title}<ul>${rows.map((r) => `<li${r.total ? ' class="total"' : ''}><span>${line(r.a)}</span><span>${line(r.b)}</span></li>`).join('')}</ul></div>\n`;
      if (t.kind === 'mixtape') return `<div class="p p-mixtape">${title}<svg viewBox="0 0 220 44" aria-hidden="true"><path d="M6 5c70-3 140-3 208 0 2 12 2 23 0 34-68 3-138 3-208 0-2-11-2-22 0-34z"/><circle cx="66" cy="22" r="11"/><circle cx="154" cy="22" r="11"/><path d="M66 15v14M59 22h14M154 15v14M147 22h14M86 14c16-1 32-1 48 0v16c-16 1-32 1-48 0z"/></svg><ol>${rows.map((r) => `<li>${line(r.a)}${r.end ? ` <small>${line(r.b)}</small>` : ''}</li>`).join('')}</ol></div>\n`;
      if (t.kind === 'timeline') return `<div class="p p-timeline">${title}<ol>${rows.map((r) => `<li><b>${line(r.a)}</b><span>${line(r.b)}</span></li>`).join('')}</ol></div>\n`;
      if (more[t.kind]) return `<div class="p p-${t.kind}">${title}${more[t.kind](rows.map((r) => ({ start: r.start, end: r.end, a: line(r.a), b: line(r.b) })))}</div>\n`;
      return `<div class="p p-rate">${title}<ul>${rows.map((r) => { const n = Math.min(5, Math.max(0, Math.round(parseFloat(r.end) || 0))); return `<li><span>${line(r.a)}</span><span role="img" aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 48 48" aria-hidden="true"${i <= n ? ' class="on"' : ''}><path d="M24 5l6 13 14 1-10 10 3 14-13-7-12 7 2-14L4 19l14-2z"/></svg>`).join('')}</span></li>`; }).join('')}</ul></div>\n`;
    }
    const [one, two] = (t.parts as Tokens.Generic[][]).map((p) => this.parser.parse(p));
    if (t.kind === 'two') return `<div class="p p-two">${title}<div>${one}</div><div>${two ?? ''}</div></div>\n`;
    if (t.kind === 'fold') return `<details class="p p-fold"><summary>${head || 'unfold this'}</summary><div>${one}</div></details>\n`;
    if (t.kind === 'envelope') return `<details class="p p-envelope"><summary><i class="flap" aria-hidden="true"></i><span>${head || 'open me'}</span></summary><div>${one}</div></details>\n`;
    if (t.kind === 'postcard') return `<div class="p p-postcard"><div>${one}</div><div><svg class="doodle go" viewBox="0 0 48 48" aria-hidden="true"><use href="#a-everest"></use></svg>${title}<i></i><i></i></div></div>\n`;
    return `<div class="p p-${t.kind}">${['letter', 'torn', 'card', 'frame'].includes(t.kind) ? tape : ''}${title}${one}</div>\n`;
  },
};

/** > [!note] and friends become little slips with a drawing. */
const slips: Record<string, [string, string]> = { note: ['pencil', 'note to self'], idea: ['a-candle', 'an idea'], love: ['a-heart', 'love this'], careful: ['a-cloud', 'careful'], warning: ['a-cloud', 'careful'], todo: ['pencil', 'to do'], song: ['a-radio', 'on repeat'], sleep: ['a-moon', 'sleepy thought'], food: ['a-momo', 'ate'],
  movie: ['a-tv', 'watched'], book: ['a-book', 'reading'], game: ['s-dice', 'played'], win: ['s-trophy', 'a small win'], sad: ['a-rain', 'not my best day'], travel: ['a-bus', 'went somewhere'], home: ['s-house', 'at home'], study: ['a-pencil', 'studied'], code: ['a-laptop', 'built'], question: ['s-question', 'still wondering'], secret: ['a-ghost', 'just between us'], dream: ['a-sheep', 'dreamt'], birthday: ['a-cake', 'birthday'], money: ['a-gift', 'treated myself'], thanks: ['a-flower', 'thankful for'], sun: ['a-sun', 'good day'] };

marked.use({
  extensions: [block, rule, ...inline], breaks: true, gfm: true,
  renderer: {
    html: ({ text }: Tokens.HTML | Tokens.Tag) => esc(text), // HTML belongs in an .html page, where it is sealed off
    link({ href, tokens }: Tokens.Link) {
      const words = this.parser.parseInline(tokens);
      return safe(href) ? `<a href="${esc(href)}"${/^https?:/i.test(href) ? ' rel="noopener"' : ''}>${words}</a>` : words;
    },
    image: ({ href, text, title }: Tokens.Image) => (safe(href) ? `<span class="snap">${tape}<img src="${esc(picture(href))}" alt="${esc(text)}" loading="lazy">${title ? `<span>${esc(title)}</span>` : ''}</span>` : esc(text)),
    heading({ tokens, depth }: Tokens.Heading) { const n = Math.min(6, depth + 1); return `<h${n}><span>${this.parser.parseInline(tokens)}</span></h${n}>\n`; },
    hr: ({ raw }: Tokens.Hr) => `<hr class="${raw.trim()[0] === '*' ? 'stars' : raw.trim()[0] === '_' ? 'wave' : 'dots'}">\n`,
    checkbox: ({ checked }: Tokens.Checkbox) => `<svg class="box" viewBox="0 0 32 32" role="img" aria-label="${checked ? 'Done:' : 'Not done:'}"><path d="M5 6c7-1 15-1 21 0 1 7 1 14 0 20-7 1-14 1-21 0-1-7-1-13 0-20z"/>${checked ? '<path class="done" d="M9 16l6 7C18 14 23 7 30 2"/>' : ''}</svg> `,
    code: ({ text, lang }: Tokens.Code) => `<div class="p p-code">${tape}${lang ? `<p class="p-head">${esc(lang.split(/\s/)[0])}</p>` : ''}<pre><code>${esc(text)}</code></pre></div>\n`,
    blockquote({ text, tokens }: Tokens.Blockquote) {
      const m = /^\[!([a-z]+)\][ \t]*([^\n]*)(?:\n|$)/i.exec(text), slip = m && slips[m[1].toLowerCase()];
      if (m && slip) return `<div class="p p-slip slip-${m[1].toLowerCase()}">${sticker(slip[0])}<div><p class="p-head">${m[2].trim() ? marked.parseInline(m[2].trim()) : slip[1]}</p>${marked.parse(text.slice(m[0].length), { async: false })}</div></div>\n`;
      // A last line starting with a dash says who said it.
      return `<blockquote>${this.parser.parse(tokens).replace(/(?:<br>|<p>)\s*(?:—|--)\s*((?:(?!<\/p>).)+)<\/p>\s*$/, (all, who) => `${all.startsWith('<br>') ? '</p>' : ''}<cite>${who}</cite>`)}</blockquote>\n`;
    },
  },
});
export const toHtml = (body: string) => marked.parse(body, { async: false }).replace(/<table>/g, '<div class="ledger" role="region" aria-label="Table" tabindex="0"><table>').replace(/<\/table>/g, '</table></div>');

/** The words alone, without any pens. */
export const unmark = (body: string) => words(body)
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\[\]]*)\]\([^)]*\)/g, '$1').replace(/^--- ?[a-z]+ ?---[ \t]*$/gm, '').replace(/^::: ?draw[^\n]*\n[^\n]*$/gm, '').replace(/^::: ?[a-z]+[ \t]*|^:::[ \t]*$|^\|\|\|[ \t]*$|^```.*$/gm, '').replace(/%%[^\n]*?%%/g, '…').replace(/\^\[([^\]\n]+)\]/g, ' ($1)').replace(/\[\[([^\]\n]+)\]\]/g, '$1')
  .replace(new RegExp(`\\{(?:${inks}|${looks}|${acts}):[ ]?([^{}\\n]+)\\}`, 'g'), '$1').replace(/\{([^{}|:\n]+)\|[^{}|\n]+\}/g, '$1').replace(/-->/g, '→').replace(/<--/g, '←').replace(/:([a-z][a-z-]+):/g, (all, n) => (stickers.has(n) ? '' : all)).replace(/^[ \t]*>[ \t]*\[![a-z]+\]/gim, '').replace(/^\s*(#+|>|[-*]|\d+\.)\s+/gm, '').replace(/^\[[ x]\]\s*/gim, '').replace(/^\s*([-*_])\1{2,}\s*$/gm, '').replace(/^\|?[\s:|-]+\|[\s:|-]*$/gm, '').replace(/[ \t]*\|[ \t]*/g, ' ').replace(/[*_`~]|==|\+\+(?=\S)|(?<=\S)\+\+|\^\^/g, '');

/** Shown on the Write page, each with a button that puts it in. */
export const samples: Record<string, [string, string][]> = {
  'Marks on words': [
    ['Everyday marks', 'I was **so** *very* ==happy==, ^^truly^^ ++happy++, not ~~sad~~.'],
    ['Coloured pens', '{red: red}, {blue: blue}, {green: green}, {gold: gold}, {purple: purple} and {pink: pink}.'],
    ['Wavy letters', '{wave: under the sea}'], ['Jumping letters', '{jump: it is Friday}'], ['Shivering letters', '{shake: so cold today}'], ['Rainbow letters', '{rainbow: all the colours}'], ['Cut from a magazine', '{cutout: guess who}'],
    ['Big and tiny', 'A {big: BIG} feeling and a {tiny: tiny} voice.'], ['Rubber stamp', '{stamp: approved}'], ['Boxed, taped, glowing', '{box: boxed}, {tape: taped} and {glow: glowing}.'],
    ['Words over words', '{नमस्ते|namaste} and {धन्यवाद|dhanyabaad}'], ['Arrows', 'home --> school --> home <-- finally'],
    ['Hidden words', 'My crush is %%not telling%%.'], ['Squeezed in', 'We ate momo ^[ten plates, no regrets] and slept.'], ['Drawings and keys', 'Tea :coffee: then [[Ctrl]] [[S]] and bed :moon:'],
  ],
  'Notes and papers': [
    ['A slip', '> [!idea] Shower thought\n> What if I finished one thing?'], ['Sticky note', '::: sticky Remember\nBuy batteries. The big ones.\n:::'], ['A letter', '::: letter Dear me,\nPlease go to bed before two.\n:::'],
    ['Envelope to open', '::: envelope Open on a bad day\nYou got through all the other ones.\n:::'], ['Postcard', '::: postcard Future me\nThe view was worth the walk. Bring better shoes.\n:::'], ['Index card', '::: card How to make chiya\nWater, tea, milk, sugar. Then more sugar.\n:::'],
    ['Torn paper', '::: torn\nFound this in my pocket.\n:::'], ['Napkin', '::: napkin\nBig plans were made on this.\n:::'], ['Blackboard', '::: chalk Today I learned\nA little of everything.\n:::'], ['In a frame', '::: frame\nWorld\'s okayest cook\n:::'],
    ['Said out loud', '::: bubble\nFive more minutes.\n:::'], ['Only thought', '::: thought\nDid I lock the door?\n:::'], ['Banner', '::: banner\nIt is the weekend\n:::'], ['Folded up', '::: fold Open if curious\nThere was nothing in here. Sorry.\n:::'],
    ['Side by side', '::: two\n**Good**\nIt rained.\n|||\n**Bad**\nIt rained on me.\n:::'], ['A quote', '> Sleep is the best song.\n> — me, at noon'],
  ],
  'Lists and keeping track': [
    ['Things to do', '- [x] wake up\n- [ ] get out of bed'], ['How the day went', '::: timeline\n7:00 | alarm, ignored\n9:30 | alarm, believed\n23:00 | one more song\n:::'], ['A week of moods', '::: week\nSun | happy\nMon | sleepy\nTue | okay\nWed | sad\nThu | angry\nFri | love\nSat | sick\n:::'],
    ['Habits', '::: habits This week\nSlept early | x--x--x\nDrank water | xxxx-xx\n:::'], ['Marks out of five', '::: rate\nSleep | 5\nHomework | 2\n:::'], ['Drawn chart', '::: bars Hours well spent\nSleeping | 9\nSongs | 5\nStudying | 1\n:::'], ['Counting down', '::: countdown\nMy birthday | 08-11\n:::'],
    ['Where I went', '::: route\nHome | late already\nRatna Park | wrong bus\nBoudha | right place\n:::'], ['A chat', '::: chat\nAama | Did you eat?\nme | yes\nAama | What did you eat?\n:::'], ['Ticket', '::: ticket One evening out\nFilm | the long one\nSeat | F12\nSnack | popcorn\n:::'],
    ['Receipt', '::: receipt Corner shop\nMilk tea | Rs 40\nSamosa x2 | Rs 50\nTotal | Rs 90\n:::'], ['Mixtape', '::: mixtape Side A\nFirst song | who sang it\nSecond song | who sang it\n:::'], ['A table', '| Day | Mood |\n| --- | --- |\n| Sunday | sleepy |\n| Monday | sleepier |'],
  ],
  'Drawings, lines and pictures': [
    ['A row of drawings', '::: draw\nstupa everest rhododendron chai\n:::'], ['Fairy lights', '--- lights ---'], ['Paw prints', '--- paws ---'], ['A vine', '--- vine ---'], ['Hearts', '--- hearts ---'], ['Grass', '--- grass ---'], ['Birds on a wire', '--- birds ---'], ['Bunting', '--- bunting ---'], ['Stitches', '--- stitches ---'], ['Loops', '--- loops ---'], ['Plain dividers', '---\n\n***\n\n___'],
    ['A picture', '![What it shows](file-name.jpg "written under it")'], ['A row of photos', '::: photos\nfirst.jpg | before\nsecond.jpg | after\n:::'], ['Headings', '# A big one\n## A smaller one\n### A small one'], ['Code', '```js\nwhile (alive) learn(anything);\n```'],
  ],
};
/** Every drawing, by the word that calls it. */
export const drawings = [...stickers].map(([word, id]) => ({ word, href: stickerHref(id), name: stickerNames[id] }));
