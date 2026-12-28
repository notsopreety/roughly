/** Once the first page is up and the browser is idle, fetch the other main pages and their pictures,
    so turning to them is instant. Skipped on slow or metered connections. */
const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
const got = new Set<string>();
const picture = (url: string) => { if (got.has(url) || got.size > 160) return; got.add(url); const i = new Image(); i.decoding = 'async'; i.src = url; };

/** Paper, tape and wood live in the stylesheet, which only loads what the current page uses. */
function papers() {
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) for (const [, url] of rule.cssText.matchAll(/url\("?((?!data:)[^")]+\.webp[^")]*)"?\)/g)) picture(new URL(url, sheet.href ?? location.href).href);
    } catch { /* a stylesheet from elsewhere */ }
  }
}
async function warm() {
  papers();
  const pages = [...document.querySelectorAll<HTMLAnchorElement>('.tabs a:not([aria-current])')].map((a) => a.href).filter((h) => !h.endsWith('/write'));
  for (const href of pages) {
    try {
      const page = new DOMParser().parseFromString(await (await fetch(href)).text(), 'text/html');
      page.querySelectorAll('img[src]:not([loading=lazy])').forEach((img) => { const u = new URL(img.getAttribute('src')!, href); if (u.origin === location.origin) picture(u.href); });
    } catch { return; } // offline: nothing to gain by trying the rest
  }
}
if (!line?.saveData && !/2g/.test(line?.effectiveType ?? '')) {
  const soon = () => ('requestIdleCallback' in window ? requestIdleCallback(() => warm(), { timeout: 2500 }) : setTimeout(warm, 600));
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
}

/* A pencil line across the top, only if a page takes a moment. */
let timer = 0;
document.addEventListener('astro:before-preparation', () => { clearTimeout(timer); timer = window.setTimeout(() => document.documentElement.classList.add('turning'), 220); });
for (const e of ['astro:before-swap', 'astro:page-load']) document.addEventListener(e, () => { clearTimeout(timer); document.documentElement.classList.remove('turning'); });

/* Have a new page's first pictures ready to paint, so nothing pops in after it appears. */
document.addEventListener('astro:before-preparation', (event) => {
  const e = event as Event & { to: URL; newDocument: Document; loader: () => Promise<void> }, load = e.loader;
  e.loader = async () => {
    await load();
    const first = [...(e.newDocument?.querySelectorAll('img[src]:not([loading=lazy])') ?? [])].slice(0, 14).map((el) => new URL(el.getAttribute('src')!, e.to)).filter((u) => u.origin === location.origin);
    await Promise.race([Promise.all(first.map((u) => { const i = new Image(); i.src = u.href; return i.decode().catch(() => {}); })), new Promise((r) => setTimeout(r, 300))]);
  };
});
