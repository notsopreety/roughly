import { defineMiddleware } from 'astro:middleware';
import { site } from './site';

// Online, pages only change when you deploy, and a deploy empties this cache. So keep them close to readers.
export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  const response = await next();
  if (process.env.VERCEL && request.method === 'GET' && response.status === 200 && url.pathname !== '/random')
    response.headers.set('Vercel-CDN-Cache-Control', 'max-age=31536000');
  if (!site.searchable) response.headers.set('X-Robots-Tag', 'noindex'); // uploaded pages and photos too
  return response;
});
