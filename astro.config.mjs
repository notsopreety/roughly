// @ts-check
import { readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

// On Vercel the diary folder travels with the site, so every page you commit is there to read.
const diary = () => readdirSync('diary', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && !`${f.parentPath}/${f.name}`.includes('/.'))
  .map((f) => `./${f.parentPath}/${f.name}`);

// https://astro.build/config
export default defineConfig({
  output: 'server',
  // At home: a small local server, so a page you write is saved to diary/ and shows up straight away.
  adapter: process.env.VERCEL ? vercel({ includeFiles: diary() }) : node({ mode: 'standalone' }),
  // src/lib/guard.ts does this check, including the port and "only from this computer".
  security: { checkOrigin: false },
  // Pages are fetched when you point at a link. src/scripts/warm.ts fetches the main ones ahead of time.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
});
