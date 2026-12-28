import type { APIRoute } from 'astro';
import { countTags, getPages, pictureUrl } from '../lib/diary';
import { home, xml } from '../lib/seo';
export const GET: APIRoute = async ({ url }) => {
  const base = home(url), pages = await getPages(), newest = pages[0]?.date;
  const at = (path: string, when?: string, picture?: string) => `<url><loc>${xml(base + path)}</loc>${when ? `<lastmod>${when}</lastmod>` : ''}${picture ? `<image:image><image:loc>${xml(new URL(picture, base).href)}</image:loc></image:image>` : ''}</url>`;
  const body = [at('/', newest), at('/pages', newest), at('/pictures', pages.find((p) => p.picture)?.date), at('/music'), at('/me'),
    ...pages.map((p) => at(`/pages/${encodeURIComponent(p.id)}`, p.date, p.picture && pictureUrl(p.picture))),
    ...countTags(pages).map(([t]) => at(`/tag/${encodeURIComponent(t)}`, pages.find((p) => p.tags.includes(t))?.date))].join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>`, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
