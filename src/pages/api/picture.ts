import type { APIRoute } from 'astro';
import { savePicture } from '../../lib/diary';
import { mayChange, say } from '../../lib/guard';

/** Keeps a photo that was put on a free page, and answers with its name. */
export const POST: APIRoute = async ({ request }) => {
  if (!mayChange(request)) return say('Pages can only be written on the computer the diary lives on.', 403);
  if (Number(request.headers.get('content-length') ?? 0) > 31 * 1024 * 1024) return say('That photo is over 30 MB. Try a smaller one.', 413);
  const photo = (await request.formData().catch(() => null))?.get('photo');
  if (!(photo instanceof File) || !photo.size) return say("That photo didn't arrive. Try again.", 400);
  try { return new Response(await savePicture(new Uint8Array(await photo.arrayBuffer()), `${new Date().toISOString().slice(0, 10)}-scrap`), { headers: { 'content-type': 'text/plain; charset=utf-8' } }); }
  catch { return say("That photo couldn't be opened. JPG, PNG, WebP, GIF and AVIF work.", 400); }
};
