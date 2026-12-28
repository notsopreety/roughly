// An uploaded HTML page, just as it was made, in a sealed box: its scripts run, but they can't
// see the diary, its storage or the save address.
import type { APIRoute } from 'astro';
import { getPage, named } from '../../lib/diary';
import hand from '../../assets/fonts/caveat-latin-400-normal.woff2?inline';

/** The diary's own handwriting, for pages that ask for Caveat. */
const pen = `<style>@font-face{font-family:Caveat;src:url(${hand})}</style>`;

/** A sealed page has no storage, and just touching it would stop the page's script. This gives it a
    pretend one that lasts until the page is closed. */
const storage = `<script>for(const k of['localStorage','sessionStorage'])try{window[k]}catch{const m=new Map,s={getItem:i=>m.get(String(i))??null,setItem:(i,v)=>{m.set(String(i),String(v))},removeItem:i=>{m.delete(String(i))},clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}};Object.defineProperty(window,k,{value:s,configurable:true})}</script>`;

/** Tells the diary when the page makes a sound, so the weather music can be quiet meanwhile. */
const listen = `<script>(()=>{if(parent===window)return;const on=new Set,known=new WeakSet;let was=false,due=0;const look=()=>{clearTimeout(due);const now=[...on].some(s=>!s.context||s.context.state==='running');if(now===was)return;due=setTimeout(()=>{was=now;parent.postMessage({diarySound:now},'*')},now?0:1200)};for(const P of[self.AudioScheduledSourceNode,self.AudioBufferSourceNode]){if(!P||!Object.hasOwn(P.prototype,'start'))continue;const start=P.prototype.start;P.prototype.start=function(...a){start.apply(this,a);on.add(this);this.addEventListener('ended',()=>{on.delete(this);look()});if(!known.has(this.context)){known.add(this.context);this.context.addEventListener('statechange',look)}look()}}const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(!known.has(this)){known.add(this);for(const e of['pause','ended','emptied'])this.addEventListener(e,()=>{on.delete(this);look()});this.addEventListener('playing',()=>{if(!this.muted){on.add(this);look()}})}return play.call(this)}})()</script>`;

/** The small preview in the feed runs for two seconds and then holds still, like a photo. */
const peek = `<script>(()=>{let end=Infinity;const now=()=>performance.now(),raf=requestAnimationFrame,every=setInterval;window.requestAnimationFrame=f=>now()<end?raf(f):0;window.setInterval=(f,ms,...a)=>{const id=every((...x)=>{if(now()>end)clearInterval(id);else if(typeof f==='function')f(...x)},ms,...a);return id};addEventListener('load',()=>{end=now()+2000;setTimeout(()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after{animation-play-state:paused!important}';document.head.append(s)},2000)})})()</script>`;

/** Tells the diary how tall the page is. If the page is sized by its window it would grow with every
    answer, so it stops after a few steps of the same size. */
const measure = `<script>(()=>{if(parent===window)return;let last=0,step=0,same=0;const tell=()=>{const b=document.body;if(!b||document.fullscreenElement)return;const m=parseFloat(getComputedStyle(b).marginBottom)||0,h=Math.ceil(Math.max(b.getBoundingClientRect().bottom+scrollY+m,b.scrollHeight)),d=h-last;if(Math.abs(d)<5)return;same=d>0&&Math.abs(d-step)<3?same+1:0;step=d;if(same>2)return;last=h;parent.postMessage({diaryHeight:h},'*')};new ResizeObserver(tell).observe(document.body);addEventListener('load',tell);document.fonts?.ready.then(tell);tell();let due=0;addEventListener('mousemove',e=>{if(e.timeStamp<due)return;due=e.timeStamp+80;parent.postMessage({diaryPointer:[e.clientX,e.clientY]},'*')},true)})()</script>`;

/** Adds to the start of the head, wherever a page keeps it. */
function atStart(html: string, extra: string) {
  for (const place of [/<head\b[^>]*>/i, /<html\b[^>]*>/i, /<!doctype[^>]*>/i]) {
    const m = html.match(place);
    if (m) { const at = m.index! + m[0].length; return html.slice(0, at) + extra + html.slice(at); }
  }
  return extra + html;
}

export const GET: APIRoute = async ({ params, url }) => {
  const page = await getPage(named(params.id));
  if (page?.kind !== 'html') return new Response('Not found', { status: 404 });
  const whole = /<(!doctype|html|head|body)\b/i.test(page.body);
  let html = whole
    ? page.body
    : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0 auto;max-width:44rem;padding:2rem 1.25rem;font:1.6rem/1.35 Caveat,cursive;color:#2b2f4a;background:#fdf7ea;overflow-wrap:anywhere}img,video,table,iframe{max-width:100%}img,video{height:auto}</style></head><body>${page.body}</body></html>`;
  html = atStart(html, '<style>html{-webkit-tap-highlight-color:transparent}</style>' + storage + (url.searchParams.has('peek') ? peek : listen) + (/caveat/i.test(html) ? pen : ''));
  const end = html.toLowerCase().lastIndexOf('</body>');
  return new Response(end < 0 ? html + measure : html.slice(0, end) + measure + html.slice(end), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': 'sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals allow-forms allow-downloads', 'x-content-type-options': 'nosniff' },
  });
};
