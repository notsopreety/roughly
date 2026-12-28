import { me } from '../me';
import { site } from '../site';

/** The diary's public address: the one in site.ts, else Vercel's, else wherever it is running. */
export function home(url: URL) {
  const live = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (site.url || (live ? `https://${live}` : url.origin)).replace(/\/$/, '');
}
export const xml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
export const author = (base: string) => ({ '@type': 'Person', '@id': `${base}/me#me`, name: me.name, url: `${base}/me`, sameAs: me.links.map((l) => l.href) });
