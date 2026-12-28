import type { APIRoute } from 'astro';
import { removePage } from '../../lib/diary';
import { mayChange, say } from '../../lib/guard';

export const POST: APIRoute = async ({ request }) => {
  if (!mayChange(request)) return say('Pages can only be removed on the computer the diary lives on.', 403);
  const id = String((await request.formData().catch(() => null))?.get('id') ?? '');
  if (!(await removePage(id))) return say('That page is no longer in the diary folder.', 404);
  return new Response(null, { status: 303, headers: { location: '/' } });
};
