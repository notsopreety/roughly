// The picture shown when a page is shared: the diary's own paper, handwriting and photo, 1200 × 630.
import type { APIRoute } from 'astro';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import caveat from '../../assets/fonts/caveat-latin-700-normal.woff?inline';
import reenie from '../../assets/fonts/reenie-beanie-latin-400-normal.woff?inline';
import { getPage, getPages, longDate, named, pictureFolder } from '../../lib/diary';
import { me } from '../../me';
import { site } from '../../site';

const art = import.meta.glob<string>(['../../assets/art/{wood,paper,poppy,tickseed,gentian,wild-rose,california-poppy,baby-blue-eyes,columbine,fern,mushroom,robin,wax-red,washi-ochre}.webp', '../../assets/art/splash-*.webp'], { query: '?inline', import: 'default' });
const bytes = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
const load = async (name: string) => bytes(await art[`../../assets/art/${name}.webp`]());
const fonts = [{ name: 'Reenie', data: bytes(reenie), weight: 400 as const }, { name: 'Caveat', data: bytes(caveat), weight: 700 as const }];
const main: Record<string, { title: string; line: string; plant: string; ink: string }> = {
  home: { title: site.name, line: site.tagline, plant: 'california-poppy', ink: 'rose' }, pages: { title: 'All pages', line: "everything I've written so far", plant: 'columbine', ink: 'sky' },
  pictures: { title: 'Photo booth', line: 'photos from my days', plant: 'wild-rose', ink: 'ochre' }, music: { title: 'Listening booth', line: "songs I'm listening to this week", plant: 'robin', ink: 'plum' },
  me: { title: `Hi, I'm ${me.short}`, line: `from ${me.home.country}, studying in ${me.now.city}`, plant: 'baby-blue-eyes', ink: 'sage' },
};
const words = (type: string, style: Record<string, unknown>, children: unknown) => ({ type, props: { style: { display: 'flex', ...style }, children } });

export const GET: APIRoute = async ({ params }) => {
  const name = named(params.name), page = main[name] ? undefined : await getPage(name);
  if (!page && !main[name]) return new Response('Not found', { status: 404 });
  const { title, line, plant, ink } = page ? { title: page.title, line: longDate(page.date), plant: page.plant as string, ink: page.ink as string } : main[name];
  const file = page?.picture ?? (name === 'pictures' ? (await getPages()).find((p) => p.picture)?.picture : undefined);

  let side: Buffer | undefined;
  if (file && !/^https?:/.test(file)) try {
    const photo = await sharp(await fs.readFile(path.join(pictureFolder, path.basename(file)))).rotate().resize(400, 340, { fit: 'cover' }).toBuffer();
    side = await sharp({ create: { width: 440, height: 440, channels: 4, background: '#fffaf0' } }).composite([{ input: photo, left: 20, top: 20 }]).png().toBuffer()
      .then((b) => sharp(b).rotate(3, { background: '#0000' }).toBuffer());
  } catch { /* photo gone: use the flower */ }
  const framed = Boolean(side);
  side ??= await sharp(await load(plant)).resize(400, 430, { fit: 'inside' }).toBuffer();
  const s = await sharp(side).metadata(), left = 880 - Math.round(s.width / 2), top = 315 - Math.round(s.height / 2);

  const size = title.length > 60 ? 74 : title.length > 34 ? 92 : title.length > 16 ? 116 : 150, short = title.length > 110 ? `${title.slice(0, 108)}…` : title;
  const svg = await satori(words('div', { width: 560, height: 470, flexDirection: 'column', justifyContent: 'center', color: '#2b2f4a' }, [
    words('div', { fontFamily: 'Reenie', fontSize: size, lineHeight: 0.86 }, short), words('div', { fontFamily: 'Caveat', fontSize: 38, marginTop: 26, color: '#7b2736' }, line),
    ...(name === 'home' ? [] : [words('div', { fontFamily: 'Caveat', fontSize: 30, marginTop: 10, color: '#55536b' }, `${site.name}, ${me.short}'s diary`)]),
  ]) as never, { width: 560, height: 470, fonts });

  const shade = (w: number, h: number) => sharp({ create: { width: w + 60, height: h + 60, channels: 4, background: '#0000' } }).composite([{ input: { create: { width: w, height: h, channels: 4, background: '#1a0d05b0' } }, left: 30, top: 30 }]).png().toBuffer().then((b) => sharp(b).blur(12).toBuffer());
  const [wood, paper, splash, shadow] = await Promise.all([load('wood'), load('paper').then((b) => sharp(b).resize(1112, 542, { fit: 'cover' }).toBuffer()), load(`splash-${ink}`).then((b) => sharp(b).resize(420, 380, { fit: 'inside' }).toBuffer()), shade(1112, 542)]);
  const sheet = await sharp({ create: { width: 1112, height: 542, channels: 4, background: '#f4ead7' } }).composite([{ input: paper, blend: 'multiply' }]).png().toBuffer();
  const tape = framed ? await sharp(await load('washi-ochre')).resize(170, 34, { fit: 'fill' }).rotate(-7, { background: '#0000' }).toBuffer() : undefined;
  const png = await sharp({ create: { width: 1200, height: 630, channels: 4, background: '#3a2417' } }).composite([
    { input: await sharp(wood).resize(600).toBuffer(), tile: true, blend: 'over' }, { input: shadow, left: 14, top: 22 }, { input: sheet, left: 44, top: 44 },
    { input: splash, left: 60, top: 60 }, { input: side, left, top }, ...(tape ? [{ input: tape, left: 790, top: top - 14 }] : []), { input: Buffer.from(svg), left: 100, top: 80 },
  ]).png({ palette: true, quality: 88 }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'content-type': 'image/png', 'cache-control': 'no-cache' } });
};
