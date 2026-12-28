/** Listening history from the Spotify API named in src/site.ts, trimmed to what the page shows. */
import { me } from '../me';
import { site } from '../site';

export interface Song { name: string; artists: string; album: string; cover: string; link: string; clip?: string; length: string; ms: number }
export interface Played extends Song { at: string }
export interface Ranked extends Song { place: number; move: Move }
export interface Artist { name: string; image: string; link: string; genres: string[]; place: number; move: Move }
type Move = 'up' | 'down' | 'new' | 'same';
type Raw = Record<string, any>;

// Only addresses that are plainly https end up in the page.
const https = (u: unknown) => (typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : '');
/** Ask for a size that suits the page, not the largest one. */
const small = (u: unknown) => https(u).replace('ab67616d0000b273', 'ab67616d00001e02').replace('ab6761610000e5eb', 'ab67616100005174').replace(/\/\d+x\d+bb\./, '/300x300bb.');
/** The same cover for a picture the size of a stamp. */
export const tiny = (u: string) => u.replace('/300x300bb.', '/160x160bb.');
const move = (x: Raw): Move => { const m = String(x.indicator).toLowerCase(); return m === 'up' || m === 'down' || m === 'new' ? m : 'same'; };
const song = (x: Raw): Song => ({
  name: String(x.track.name), artists: (x.artists ?? []).map((a: Raw) => a.name).join(', '), album: String(x.album?.name ?? ''),
  cover: small(x.track.image ?? x.album?.image), link: https(x.track.spotifyUrl), clip: https(x.track.previewUrl) || undefined, length: String(x.track.duration ?? ''), ms: Number(x.track.durationMs) || 0,
});

const kept = new Map<string, { at: number; list: Raw[] }>(), asking = new Map<string, Promise<Raw[] | undefined>>();
const fresh = 5 * 60_000;
async function get(path: string, key: string): Promise<Raw[] | undefined> {
  const old = kept.get(path);
  if (old && Date.now() - old.at < fresh) return old.list;
  const renew = async () => {
    try {
      const r = await fetch(`${site.spotifyApi}/${path}`, { signal: AbortSignal.timeout(7000) }), list = (await r.json())?.data?.[key];
      if (!r.ok || !Array.isArray(list)) throw new Error(`answered ${r.status}`);
      kept.set(path, { at: Date.now(), list });
      return list;
    } catch (e) {
      console.warn(`Spotify ${path}: ${(e as Error).message}`);
      if (old) old.at = Date.now() - fresh + 60_000; // show the older list, ask again in a minute
      return old?.list;
    } finally { asking.delete(path); }
  };
  if (!asking.has(path)) asking.set(path, renew());
  // Up to an hour old: show it at once and fetch the new list behind the scenes, so the page never waits.
  return old && Date.now() - old.at < 60 * 60_000 ? old.list : asking.get(path);
}
const each = <T>(list: Raw[] | undefined, f: (x: Raw) => T) => (list ?? []).flatMap((x) => { try { return [f(x)]; } catch { return []; } });

/** What the latest plays add up to: how much, who, which song, and at what hours where I live. */
export function sumUp(recent: Played[]) {
  if (recent.length < 8) return null;
  const hours = Array<number>(24).fill(0), songs = new Map<string, number>(), singers = new Map<string, number>(), add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const at = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: me.now.zone });
  for (const s of recent) { hours[Number(at.format(new Date(s.at))) % 24]++; add(songs, s.name); s.artists.split(', ').filter(Boolean).forEach((a) => add(singers, a)); }
  const best = (m: Map<string, number>) => [...m].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0] as [string, number]), busiest = hours.indexOf(Math.max(...hours));
  return { count: recent.length, minutes: Math.round(recent.reduce((n, s) => n + s.ms, 0) / 60000), since: recent[recent.length - 1].at, hours, busiest, song: best(songs), singer: best(singers) };
}
export const spell = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}`);
export const hourName = (h: number) => (h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`);

export async function getMusic() {
  const [recent, tracks, artists, genres] = await Promise.all([get('recent', 'streams'), get('top/tracks', 'tracks'), get('top/artists', 'artists'), get('top/genres', 'genres')]);
  return {
    whole: Boolean(recent && tracks && artists && genres),
    recent: each(recent, (x): Played => ({ ...song(x), at: new Date(x.playedAt).toISOString() })),
    songs: each(tracks, (x): Ranked => ({ ...song(x), place: x.position, move: move(x) })),
    artists: each(artists, (x): Artist => ({ name: String(x.name), image: small(x.image), link: https(x.spotifyUrl), genres: x.genres ?? [], place: x.position, move: move(x) })),
    genres: each(genres, (x) => ({ name: String(x.genre), count: Number(x.artistCount) || 1 })),
  };
}
