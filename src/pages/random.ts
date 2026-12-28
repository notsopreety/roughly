import type { APIRoute } from 'astro';
import { getPages } from '../lib/diary';

/** Lets the book fall open anywhere. */
export const GET: APIRoute = async ({ request }) => {
  const last = request.headers.get('referer') ?? '', pages = await getPages();
  const others = pages.filter((p) => !last.endsWith(`/${encodeURIComponent(p.id)}`)), from = others.length ? others : pages;
  const page = from[Math.floor(Math.random() * from.length)];
  return new Response(null, { status: 302, headers: { location: page ? `/pages/${encodeURIComponent(page.id)}` : '/', 'cache-control': 'no-store' } });
};
