import type { APIRoute } from 'astro';
import { getPage, htmlTitle, readDetails, savePage, savePicture, slug } from '../../lib/diary';
import { mayChange, say } from '../../lib/guard';

const MB = 1024 * 1024;

export const POST: APIRoute = async ({ request }) => {
  if (!mayChange(request)) return say('Pages can only be written on the computer the diary lives on.', 403);
  if (Number(request.headers.get('content-length') ?? 0) > 60 * MB) return say('That is too big. Try a smaller photo.', 413);
  const form = await request.formData().catch(() => null);
  if (!form) return say("That didn't arrive in one piece. Try again.", 400);
  const field = (name: string) => { const v = form.get(name); return typeof v === 'string' ? v.trim() : ''; };
  const file = (name: string) => { const v = form.get(name); return v instanceof File && v.size ? v : undefined; };

  const id = field('id');
  const old = id ? await getPage(id) : undefined;
  if (id && !old) return say('That page is no longer in the diary folder.', 404);

  let kind = old?.kind ?? 'md', body = field('text');
  if (field('how') === 'file') {
    const upload = file('page');
    if (upload) {
      if (!/\.html?$/i.test(upload.name)) return say('Choose a file that ends in .html', 400);
      if (upload.size > 15 * MB) return say('That HTML file is over 15 MB. Try a smaller one.', 413);
      body = await upload.text(); kind = 'html';
      if (!body.trim()) return say('That file is empty.', 400);
    } else if (old?.kind === 'html') body = old.body;
    else return say('Choose an HTML file first.', 400);
  } else {
    kind = 'md';
    if (!body) return say('This page is still blank. Write a line first.', 400);
  }

  let stickers: unknown = [];
  try { stickers = JSON.parse(field('stickers') || '[]'); } catch { /* none */ }
  const details = readDetails({
    title: field('title') || (kind === 'html' && htmlTitle(body)) || 'Untitled',
    date: field('date'), weather: field('weather'), mood: field('mood') || undefined, tags: field('tags'),
    alt: field('alt'), caption: field('caption') || undefined, pressed: field('pressed') || undefined,
    picture: field('drop') ? undefined : old?.picture, keepsakes: old?.keepsakes, stickers,
  });
  if (!details.date) return say('Pick the day this page is for.', 400);

  if (field('how') === 'free') {
    // The first photo on the page also stands for it in the feed and the album.
    const first = /!\[([^\]\n]*)\]\(([^\s)]+)(?:\s+"([^"\n]*)")?\)/.exec(body), own = first && !/^(https?:|\/)/i.test(first[2]);
    details.picture = own ? first[2] : undefined; details.alt = own ? first[1] : ''; details.caption = own ? first[3] || undefined : undefined; details.stickers = [];
  }
  const photo = field('how') === 'free' ? undefined : file('photo');
  if (photo) {
    if (photo.size > 30 * MB) return say('That photo is over 30 MB. Try a smaller one.', 413);
    try { details.picture = await savePicture(new Uint8Array(await photo.arrayBuffer()), `${details.date}-${slug(details.title!)}`); }
    catch { return say("That photo couldn't be opened. JPG, PNG, WebP, GIF and AVIF work.", 400); }
  }
  try {
    const saved = await savePage({ id: old?.id, kind, details, body });
    return new Response(null, { status: 303, headers: { location: `/pages/${encodeURIComponent(saved)}` } });
  } catch (e) {
    console.error('Could not save a page:', e);
    return say("The page couldn't be saved to the diary folder. Check that the disk isn't full or locked.", 500);
  }
};
