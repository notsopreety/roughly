import { defineMiddleware } from 'astro:middleware';
import { site } from './site';

export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  const response = await next(), h = response.headers, page = h.get('content-type')?.startsWith('text/html');
  if (process.env.VERCEL && request.method === 'GET' && response.status === 200 && url.pathname !== '/random') {
    // Online, pages only change when you deploy, and a deploy empties the CDN. The music page sets its own, shorter time.
    if (!h.has('Vercel-CDN-Cache-Control')) h.set('Vercel-CDN-Cache-Control', 'max-age=31536000');
    // Lets the browser use the pages it fetched ahead of time.
    h.set('Cache-Control', url.pathname.startsWith('/photos/') || url.pathname.startsWith('/og/') ? 'public, max-age=86400' : 'public, max-age=300');
  } else if (page) h.set('Cache-Control', 'no-store'); // at home a page you just wrote must show at once
  // Uploaded pages are already shown inside their entry, so only the entry should be found.
  if (!site.searchable || url.pathname.startsWith('/raw/')) h.set('X-Robots-Tag', 'noindex');
  return response;
});
