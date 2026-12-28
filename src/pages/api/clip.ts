/** Thirty seconds of any Spotify song, for the one that is playing live: GET /api/clip?track=<id>.
    Spotify's own embedded player lists the address of its preview, and that is read here. */
import type { APIRoute } from 'astro';

const kept = new Map<string, string | null>();
export const GET: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('track') ?? '';
  if (!/^[A-Za-z0-9]{22}$/.test(id)) return Response.json({ clip: null }, { status: 400 });
  let clip = kept.get(id), sure = true;
  if (clip === undefined) {
    try {
      const r = await fetch(`https://open.spotify.com/embed/track/${id}`, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error(`answered ${r.status}`);
      clip = (await r.text()).match(/"audioPreview":\{"url":"(https:\/\/p\.scdn\.co\/mp3-preview\/[\w?=&-]+)"/)?.[1] ?? null;
      if (kept.size > 500) kept.clear();
      kept.set(id, clip);
    } catch (e) { console.warn(`Spotify preview: ${(e as Error).message}`); clip = null; sure = false; }
  }
  return Response.json({ clip }, { headers: { 'Vercel-CDN-Cache-Control': `max-age=${!sure ? 30 : clip ? 604800 : 3600}` } });
};
