import type { APIRoute } from 'astro';
import { mayChange, say } from '../../lib/guard';
import { toHtml } from '../../lib/pens';

/** How the words will look on the page, for the Write page. */
export const POST: APIRoute = async ({ request }) => {
  if (!mayChange(request)) return say('Pages can only be written on the computer the diary lives on.', 403);
  const text = await request.text();
  if (text.length > 500_000) return say('That is a very long page. Save it to see it.', 413);
  return new Response(toHtml(text), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
};
