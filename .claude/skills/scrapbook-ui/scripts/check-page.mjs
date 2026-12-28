#!/usr/bin/env node
// Loads a page at several real viewport widths, reports layout faults, saves screenshots.
// Usage: node check-page.mjs <url-or-html-file>... [--out DIR] [--widths 320,375,768,1024,1440]
// Needs Node 22+ and Chrome/Chromium/Brave/Edge (or set CHROME=/path). No npm packages.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args.splice(i, 2)[1]; };
const out = resolve(opt('--out', 'scrapbook-check'));
const widths = opt('--widths', '320,375,768,1024,1440').split(',').map(Number);
const toUrl = t => /^https?:/.test(t) ? t : pathToFileURL(resolve(t)).href;
const urls = args.map(toUrl);
if (!urls.length || widths.some(w => !(w > 0))) { console.error('usage: check-page.mjs <url|file>... [--out DIR] [--widths 320,768]'); process.exit(2); }
// With several pages, each gets its own folder of screenshots.
const folder = url => urls.length < 2 ? out : join(out, new URL(url).pathname.replace(/\.html$/, '').split('/').filter(Boolean).slice(-2).join('-') || 'home');

const bin = [process.env.CHROME, 'google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', 'brave', 'brave-browser', 'microsoft-edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean)
  .find(b => spawnSync(b, ['--version'], { stdio: 'ignore' }).status === 0);
if (!bin) { console.error('No Chromium-based browser found. Set CHROME=/path/to/browser.'); process.exit(2); }

const wait = ms => new Promise(r => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'sbcheck-'));
const chrome = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });

// Runs inside the page.
const audit = () => {
  const vw = document.documentElement.clientWidth, errors = [], warnings = [];
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].slice(0, 2).map(c => '.' + c).join('') +
    ` "${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 28).replace(/\s+/g, ' ')}"`;
  const seen = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const all = [...document.body.querySelectorAll('*')].filter(seen);
  const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  if (sw > vw + 1) errors.push(`page scrolls sideways: content ${sw}px in a ${vw}px viewport`);
  const inScroller = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true; return false; };
  for (const e of all) {
    // Text lost off the edge; overflow-x: clip hides this from the scroll test.
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) {
      const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect();
      const hiddenLabel = b.right < 0 || e.getBoundingClientRect().width <= 1;
      if (!hiddenLabel && (b.right > vw + 1 || b.left < -1) && !inScroller(e)) errors.push(`text runs off screen: ${name(e)}`);
      const fs = parseFloat(getComputedStyle(e).fontSize);
      if (fs < 14 && !hiddenLabel) warnings.push(`text only ${fs}px: ${name(e)}`);
      for (let p = e; p && p !== document.documentElement; p = p.parentElement)
        if (getComputedStyle(p).filter.includes('url(')) { errors.push(`SVG filter distorts text: ${name(p)}`); break; }
    }
    if (e.matches('a[href],button,summary,select,textarea,input:not([type=hidden])')) {
      const box = (e.matches('input') && e.closest('label')) || e;
      const w = box.offsetWidth, h = box.offsetHeight, inline = getComputedStyle(e).display === 'inline';
      if (w <= 1 || h <= 1) continue; // visually hidden until focused, such as a skip link
      if (!inline && (w < 24 || h < 24)) errors.push(`target ${w}x${h}px, under 24: ${name(e)}`);
      else if (!inline && (w < 44 || h < 44)) warnings.push(`target ${w}x${h}px, under 44: ${name(e)}`);
      if (e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea') && parseFloat(getComputedStyle(e).fontSize) < 16) errors.push(`field text under 16px, iOS zooms in on focus: ${name(e)}`);
      if (e.matches('input,select,textarea') && !e.labels?.length && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')) errors.push(`field has no label: ${name(e)} ${e.name || ''}`);
    }
    if (e.matches('img')) {
      if (!e.hasAttribute('alt')) errors.push(`img has no alt: ${e.src.slice(-60)}`);
      if (e.complete && !e.naturalWidth) errors.push(`img failed to load: ${e.src.slice(-60)}`);
    }
  }
  for (const f of document.fonts) if (f.status === 'error' && !/fallback/i.test(f.family)) // generated fallbacks point at local fonts that may be absent
    errors.push(`font failed to load: ${f.family}`);
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)], height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) };
};

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl), pending = new Map(), on = {};
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('lost the browser connection')); });
  let id = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
    else on[m.method]?.(m.params);
  };
  return { on, close: () => ws.close(), send: (method, params = {}) => new Promise((ok, no) => { pending.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); }) };
}

async function check(url, width, browser, port) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', newWindow: true });
  const { on, send, close } = await connect(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
  const logs = [], mobile = width < 768;
  on['Runtime.exceptionThrown'] = p => logs.push('script error: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).split('\n')[0]);
  // Failed imports, stylesheets and fetches never raise an exception; they only reach the log.
  on['Log.entryAdded'] = ({ entry }) => { if (entry.level === 'error' && !/favicon/.test(entry.url || '')) logs.push(`${entry.text} ${entry.url || ''}`.trim()); };
  on['Runtime.consoleAPICalled'] = p => { if (p.type === 'error') logs.push('console.error: ' + p.args.map(x => x.value ?? x.description ?? '').join(' ').slice(0, 200)); };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 740 : 900, deviceScaleFactor: 1, mobile });
  const ready = new Promise(r => { on['Page.loadEventFired'] = () => r(true); });
  const nav = await send('Page.navigate', { url });
  if (nav.errorText) throw new Error(`${url}: ${nav.errorText}`);
  if (!await Promise.race([ready, wait(20000)])) logs.push('page did not finish loading in 20s');
  // Scroll through once so lazy images and scroll reveals settle, then return to the top.
  await send('Runtime.evaluate', { awaitPromise: true, expression: `(async()=>{await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,5000))]);for(let y=0;y<document.documentElement.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}scrollTo(0,0);await new Promise(r=>setTimeout(r,500))})()` });
  const res = await send('Runtime.evaluate', { returnByValue: true, expression: `(${audit})()` });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description);
  const { errors, warnings, height } = res.result.value;
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(height, 12000), scale: 1 } });
  mkdirSync(folder(url), { recursive: true });
  const file = join(folder(url), `${width}.png`);
  writeFileSync(file, Buffer.from(shot.data, 'base64'));
  close();
  await browser.send('Target.closeTarget', { targetId });
  return { errors: [...errors, ...new Set(logs)], warnings, file };
}

let failed = false;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await wait(100);
  if (!existsSync(portFile)) throw new Error('browser did not start');
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const browser = await connect((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
  // One window per page and width, four at a time: quick without swamping the machine or a dev server.
  const jobs = urls.flatMap(url => widths.map(width => ({ url, width }))), queue = [...jobs], reports = new Map();
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
    while (queue.length) { const job = queue.shift(); reports.set(job, await check(job.url, job.width, browser, port)); }
  }));
  for (const job of jobs) {
    const { url, width } = job, { errors, warnings, file } = reports.get(job);
    if (urls.length > 1 && width === widths[0]) console.log(`\n== ${url}`);
    if (errors.length) failed = true;
    console.log(`\n${width}px  ${errors.length ? 'FAIL' : 'ok'}  ${file}`);
    errors.forEach(e => console.log('  error  ' + e));
    warnings.slice(0, 12).forEach(w => console.log('  warn   ' + w));
    if (warnings.length > 12) console.log(`  warn   ...and ${warnings.length - 12} more`);
  }
  browser.close();
} catch (e) { console.error('check failed to run: ' + e.message); process.exitCode = 2; }
finally {
  const gone = new Promise(r => chrome.once('exit', r)); chrome.kill(); await Promise.race([gone, wait(3000)]);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
if (failed) process.exitCode = 1;
