import type { APIRoute } from 'astro';
import { mayChange, say } from '../../lib/guard';
import { toHtml } from '../../lib/pens';

/** How the words will look on the page, for the Write page. */
export const POST: APIRoute = async ({ request }) => {
  if (!mayChange(request)) return say('Pages can only be written on the computer the diary lives on.', 403);
  const text = await request.text();
  if (text.length > 500_000) return say('That is a very long page. Save it to see it.', 413);
  // A free page asks for its pieces one by one, in a list.
  if (request.headers.get('content-type')?.startsWith('application/json')) {
    try { return Response.json((JSON.parse(text) as unknown[]).slice(0, 300).map((t) => toHtml(String(t))), { headers: { 'cache-control': 'no-store' } }); } catch { return say("That list couldn't be read.", 400); }
  }
  return new Response(toHtml(text), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
};
