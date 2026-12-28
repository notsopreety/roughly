import type { APIRoute } from 'astro';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { named, pictureFolder } from '../../lib/diary';

const types: Record<string, string> = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml' };

export const GET: APIRoute = async ({ params, request }) => {
  const name = path.basename(named(params.name)), type = types[path.extname(name).toLowerCase()];
  if (!type || name.startsWith('.')) return new Response('Not found', { status: 404 });
  try {
    const file = path.join(pictureFolder, name), stat = await fs.stat(file), etag = `"${stat.mtimeMs.toString(36)}-${stat.size}"`;
    const headers = { 'content-type': type, etag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" };
    if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
    return new Response(new Uint8Array(await fs.readFile(file)), { headers });
  } catch { return new Response('Not found', { status: 404 }); }
};
