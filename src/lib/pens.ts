/** Every way of writing on a diary page. The Write page shows them all (see `samples`). */
import { marked, type TokenizerAndRendererExtension, type Tokens } from 'marked';
import { stickerHref, stickerIds } from './marks';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const safe = (href: string) => /^(https?:|mailto:|\/(?!\/)|#|[^:]*$)/i.test(href.replace(/[\s\u0000-\u001f]/g, ''));
const picture = (name: string) => (/^(https?:|\/)/i.test(name) ? name : `/photos/${encodeURIComponent(name.split(/[\\/]/).pop()!)}`);

/** Stickers by short name. A moving one wins over a still one. */
const stickers = new Map([...stickerIds].sort((a, b) => Number(a.startsWith('a-')) - Number(b.startsWith('a-'))).map((id) => [id.replace(/^[as]-/, ''), id]));
export const stickerWords = [...stickers.keys()];
const sticker = (id: string) => `<svg class="doodle inked" viewBox="0 0 48 48" aria-hidden="true"><use href="${stickerHref(id)}"></use></svg>`;

/** ==words between marks== */
const around = (name: string, mark: string, open: string, close: string): TokenizerAndRendererExtension => {
  const m = mark.replace(/[+^]/g, '\\$&'), rule = new RegExp(`^${m}(?=\\S)([^\\n]*?\\S)${m}`);
  return { name, level: 'inline', start: (s) => { const i = s.indexOf(mark); return i < 0 ? undefined : i; }, tokenizer(src) { const x = rule.exec(src); if (x) return { type: name, raw: x[0], tokens: this.lexer.inlineTokens(x[1]) }; }, renderer(t) { return open + this.parser.parseInline(t.tokens ?? []) + close; } };
};
const find = (rule: RegExp) => (s: string) => { const i = s.search(rule); return i < 0 ? undefined : i; };
const inks = 'red|blue|green|gold|purple|pink';
const inline: TokenizerAndRendererExtension[] = [
  around('circled', '==', '<mark>', '</mark>'), around('marker', '^^', '<span class="marker">', '</span>'), around('wavy', '++', '<u>', '</u>'),
  around('secret', '%%', '<label class="secret"><input type="checkbox" aria-label="Show the hidden words"><span>', '</span></label>'),
  { name: 'key', level: 'inline', start: find(/\[\[/), tokenizer(src) { const m = /^\[\[([^\[\]\n]{1,24})\]\]/.exec(src); if (m) return { type: 'key', raw: m[0], text: m[1] }; }, renderer: (t) => `<kbd>${esc(t.text)}</kbd>` },
  { name: 'ink', level: 'inline', start: find(new RegExp(`\\{(${inks}):`)), tokenizer(src) { const m = new RegExp(`^\\{(${inks}):[ ]?([^{}\\n]+)\\}`).exec(src); if (m) return { type: 'ink', raw: m[0], pen: m[1], tokens: this.lexer.inlineTokens(m[2]) }; }, renderer(t) { return `<span class="pen-${t.pen}">${this.parser.parseInline(t.tokens ?? [])}</span>`; } },
  { name: 'aside', level: 'inline', start: find(/\^\[/), tokenizer(src) { const m = /^\^\[([^\[\]\n]+)\]/.exec(src); if (m) return { type: 'aside', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) }; }, renderer(t) { return `<small class="squeezed">${this.parser.parseInline(t.tokens ?? [])}</small>`; } },
  { name: 'stick', level: 'inline', start: find(/:[a-z][a-z-]+:/), tokenizer(src) { const m = /^:([a-z][a-z-]+):/.exec(src), id = m && stickers.get(m[1]); if (m && id) return { type: 'stick', raw: m[0], id }; }, renderer: (t) => sticker(t.id) },
];

/** ::: kind title … ::: puts something on its own piece of paper. */
const papers = new Set(['sticky', 'letter', 'torn', 'chalk', 'fold', 'two']), lists = new Set(['receipt', 'mixtape', 'timeline', 'rate']);
const tape = '<i class="strip" aria-hidden="true"></i>';
const block: TokenizerAndRendererExtension = {
  name: 'paper', level: 'block', start: find(/^::: ?[a-z]/m),
  tokenizer(src) {
    const m = /^::: ?([a-z]+)(?:[ \t]+([^\n]*))?\n([\s\S]*?)(?:\n|^):::[ \t]*(?:\n+|$)/.exec(src);
    if (!m || !(papers.has(m[1]) || lists.has(m[1]))) return;
    const [raw, kind, title = '', body] = m, token: Tokens.Generic = { type: 'paper', raw, kind, head: this.lexer.inlineTokens(title.trim()) };
    if (lists.has(kind)) token.rows = body.split('\n').filter((l) => l.trim()).map((l) => { const [a, ...b] = l.split('|'), end = b.join('|').trim(); return { a: this.lexer.inlineTokens(a.trim()), b: this.lexer.inlineTokens(end), end, total: /^total\b/i.test(a.trim()) }; });
    else token.parts = (kind === 'two' ? body.split(/^\|\|\|[ \t]*$/m).slice(0, 2) : [body]).map((p) => this.lexer.blockTokens(p.trim(), []));
    return token;
  },
  renderer(t) {
    const line = (x: Tokens.Generic[]) => this.parser.parseInline(x), head = line(t.head), title = head && `<p class="p-head">${head}</p>`;
    if (t.rows) {
      const rows: { a: Tokens.Generic[]; b: Tokens.Generic[]; end: string; total: boolean }[] = t.rows;
      if (t.kind === 'receipt') return `<div class="p p-receipt">${title}<ul>${rows.map((r) => `<li${r.total ? ' class="total"' : ''}><span>${line(r.a)}</span><span>${line(r.b)}</span></li>`).join('')}</ul></div>\n`;
      if (t.kind === 'mixtape') return `<div class="p p-mixtape">${title}<svg viewBox="0 0 220 44" aria-hidden="true"><path d="M6 5c70-3 140-3 208 0 2 12 2 23 0 34-68 3-138 3-208 0-2-11-2-22 0-34z"/><circle cx="66" cy="22" r="11"/><circle cx="154" cy="22" r="11"/><path d="M66 15v14M59 22h14M154 15v14M147 22h14M86 14c16-1 32-1 48 0v16c-16 1-32 1-48 0z"/></svg><ol>${rows.map((r) => `<li>${line(r.a)}${r.end ? ` <small>${line(r.b)}</small>` : ''}</li>`).join('')}</ol></div>\n`;
      if (t.kind === 'timeline') return `<div class="p p-timeline">${title}<ol>${rows.map((r) => `<li><b>${line(r.a)}</b><span>${line(r.b)}</span></li>`).join('')}</ol></div>\n`;
      return `<div class="p p-rate">${title}<ul>${rows.map((r) => { const n = Math.min(5, Math.max(0, Math.round(parseFloat(r.end) || 0))); return `<li><span>${line(r.a)}</span><span role="img" aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 48 48" aria-hidden="true"${i <= n ? ' class="on"' : ''}><path d="M24 5l6 13 14 1-10 10 3 14-13-7-12 7 2-14L4 19l14-2z"/></svg>`).join('')}</span></li>`; }).join('')}</ul></div>\n`;
    }
    const [one, two] = (t.parts as Tokens.Generic[][]).map((p) => this.parser.parse(p));
    if (t.kind === 'two') return `<div class="p p-two">${title}<div>${one}</div><div>${two ?? ''}</div></div>\n`;
    if (t.kind === 'fold') return `<details class="p p-fold"><summary>${head || 'unfold this'}</summary><div>${one}</div></details>\n`;
    return `<div class="p p-${t.kind}">${t.kind === 'sticky' || t.kind === 'chalk' ? '' : tape}${title}${one}</div>\n`;
  },
};

/** > [!note] and friends become little slips with a drawing. */
const slips: Record<string, [string, string]> = { note: ['pencil', 'note to self'], idea: ['a-candle', 'an idea'], love: ['a-heart', 'love this'], careful: ['a-cloud', 'careful'], warning: ['a-cloud', 'careful'], todo: ['pencil', 'to do'], song: ['a-radio', 'on repeat'], sleep: ['a-moon', 'sleepy thought'], food: ['a-momo', 'ate'] };

marked.use({
  extensions: [block, ...inline], breaks: true, gfm: true,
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
export const unmark = (body: string) => body
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\[\]]*)\]\([^)]*\)/g, '$1').replace(/^::: ?[a-z]+[ \t]*|^:::[ \t]*$|^\|\|\|[ \t]*$|^```.*$/gm, '').replace(/%%[^\n]*?%%/g, '…').replace(/\^\[([^\]\n]+)\]/g, ' ($1)').replace(/\[\[([^\]\n]+)\]\]/g, '$1')
  .replace(new RegExp(`\\{(?:${inks}):[ ]?([^{}\\n]+)\\}`, 'g'), '$1').replace(/:([a-z][a-z-]+):/g, (all, n) => (stickers.has(n) ? '' : all)).replace(/^[ \t]*>[ \t]*\[![a-z]+\]/gim, '').replace(/^\s*(#+|>|[-*]|\d+\.)\s+/gm, '').replace(/^\[[ x]\]\s*/gim, '').replace(/^\s*([-*_])\1{2,}\s*$/gm, '').replace(/^\|?[\s:|-]+\|[\s:|-]*$/gm, '').replace(/[ \t]*\|[ \t]*/g, ' ').replace(/[*_`~]|==|\+\+(?=\S)|(?<=\S)\+\+|\^\^/g, '');

/** Shown on the Write page, each with a button that puts it in. */
export const samples: [string, string][] = [
  ['Words', 'I was **so** *very* ==happy==, ^^truly^^ ++happy++, not ~~sad~~.'],
  ['Coloured pens', '{red: red}, {blue: blue}, {green: green}, {gold: gold}, {purple: purple} and {pink: pink}.'],
  ['Hidden words', 'My crush is %%not telling%%.'],
  ['Squeezed in', 'We ate momo ^[ten plates, no regrets] and slept.'],
  ['Stickers and keys', 'Tea :coffee: then [[Ctrl]] [[S]] and bed :moon:'],
  ['Headings', '# A big one\n## A smaller one\n### A small one'],
  ['Things to do', '- [x] wake up\n- [ ] get out of bed'],
  ['A quote', '> Sleep is the best song.\n> — me, at noon'],
  ['A slip', '> [!idea] Shower thought\n> What if I finished one thing?'],
  ['Sticky note', '::: sticky Remember\nBuy batteries. The big ones.\n:::'],
  ['A letter', '::: letter Dear me,\nPlease go to bed before two.\n:::'],
  ['Torn paper', '::: torn\nFound this in my pocket.\n:::'],
  ['Blackboard', '::: chalk Today I learned\nA little of everything.\n:::'],
  ['Receipt', '::: receipt Corner shop\nMilk tea | Rs 40\nSamosa x2 | Rs 50\nTotal | Rs 90\n:::'],
  ['Mixtape', '::: mixtape Side A\nFirst song | who sang it\nSecond song | who sang it\n:::'],
  ['How the day went', '::: timeline\n7:00 | alarm, ignored\n9:30 | alarm, believed\n23:00 | one more song\n:::'],
  ['Marks out of five', '::: rate\nSleep | 5\nHomework | 2\n:::'],
  ['Folded up', '::: fold Open if curious\nThere was nothing in here. Sorry.\n:::'],
  ['Side by side', '::: two\n**Good**\nIt rained.\n|||\n**Bad**\nIt rained on me.\n:::'],
  ['A table', '| Day | Mood |\n| --- | --- |\n| Sunday | sleepy |\n| Monday | sleepier |'],
  ['Code', '```js\nwhile (alive) learn(anything);\n```'],
  ['Dividers', '---\n\n***\n\n___'],
  ['A picture', '![What it shows](file-name.jpg "written under it")'],
];
