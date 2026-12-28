import type { APIRoute } from 'astro';
import { home } from '../lib/seo';
import { site } from '../site';
export const GET: APIRoute = ({ url }) => new Response(site.searchable
  ? `User-agent: *\nDisallow: /write\nDisallow: /random\nDisallow: /api/\n\nSitemap: ${home(url)}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
