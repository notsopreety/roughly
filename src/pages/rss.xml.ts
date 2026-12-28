import type { APIRoute } from 'astro';
import { getPages, opening } from '../lib/diary';
import { home, xml } from '../lib/seo';
import { site } from '../site';
export const GET: APIRoute = async ({ url }) => {
  const base = home(url), pages = (await getPages()).slice(0, 30);
  const items = pages.map((p) => { const link = xml(`${base}/pages/${encodeURIComponent(p.id)}`); return `<item><title>${xml(p.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate><description>${xml(opening(p, 400))}</description>${p.tags.map((t) => `<category>${xml(t)}</category>`).join('')}</item>`; }).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xml(site.name)}</title><link>${base}/</link><description>${xml(site.about)}</description><language>${site.language}</language><atom:link href="${base}/rss.xml" rel="self" type="application/rss+xml"/>\n${items}\n</channel></rss>`, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
};
