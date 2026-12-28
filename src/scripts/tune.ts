/** The weather's music. Everything goes through one volume knob, so there is only ever one tune.
    It runs on the browser's own sound thread: a busy page can't make it stutter, and it loops without a gap. */
import { weathers, type Weather } from '../lib/weathers';

const files = import.meta.glob<string>('../assets/weather/*.mp3', { eager: true, query: '?url', import: 'default' });
type Sound = { buffer: AudioBuffer; from: number; to: number };
type Deck = { level: GainNode; parts: AudioBufferSourceNode[] };

let desk: AudioContext | undefined, knob: GainNode, deck: Deck | null = null;
let wanted: Weather | null = null, ticket = 0, hushed = false, elsewhere = false, rest = 0;
let kept = new Map<string, Promise<Sound>>();

/** MP3s start and end with a sliver of silence. Skipping it keeps the loop smooth. */
function trim(buffer: AudioBuffer): Sound {
  const d = buffer.getChannelData(0), reach = Math.min(d.length >> 1, buffer.sampleRate / 5), quiet = (i: number) => Math.abs(d[i]) < 0.0005;
  let a = 0, b = d.length - 1;
  while (a < reach && quiet(a)) a++;
  while (d.length - b < reach && quiet(b)) b--;
  return { buffer, from: a / buffer.sampleRate, to: (b + 1) / buffer.sampleRate };
}
function get(name: string) {
  let s = kept.get(name);
  if (!s) {
    s = fetch(files[`../assets/weather/${name}.mp3`]).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then((d) => desk!.decodeAudioData(d)).then(trim);
    s.catch(() => kept.delete(name)); kept.set(name, s);
  }
  return s;
}
function slide(level: GainNode, to: number, seconds: number) {
  const now = desk!.currentTime, g = level.gain, at = g.value;
  g.cancelScheduledValues(now); g.setValueAtTime(at, now); g.linearRampToValueAtTime(to, now + seconds);
}
function finish() {
  if (!deck) return;
  const { level, parts } = deck; deck = null;
  slide(level, 0, 0.7);
  parts.forEach((p) => p.stop(desk!.currentTime + 0.75));
  parts[0].onended = () => level.disconnect();
}
/** Turns the knob: down for a song, another tab or a hidden page, and up again after. */
function settle() {
  if (!desk) return;
  clearTimeout(rest);
  if (wanted && !hushed && !elsewhere && !document.hidden) { if (desk.state !== 'running') desk.resume().catch(() => {}); slide(knob, 1, 0.6); }
  else { slide(knob, 0, 0.4); rest = window.setTimeout(() => desk!.suspend().catch(() => {}), 900); } // it carries on from the same place later
}
const others = 'BroadcastChannel' in window ? new BroadcastChannel('roughly-music') : null;
if (others) others.onmessage = () => { elsewhere = true; settle(); };
const claim = () => { elsewhere = false; others?.postMessage('mine'); };

/** Plays this weather's tune, or nothing. Call it from a click or key the first time, as browsers require. */
export async function tune(w: Weather | null) {
  if (w && !desk) {
    try { desk = new AudioContext({ latencyHint: 'playback' }); } catch { return; }
    knob = desk.createGain(); knob.gain.value = 0; knob.connect(desk.destination);
  }
  if (w === wanted) return;
  const mine = ++ticket;
  wanted = w;
  if (!desk) return;
  if (!w) { finish(); kept.clear(); settle(); return; }
  claim(); settle();
  const names = [w, `near-${weathers[w].near}`];
  let sounds: Sound[];
  try { sounds = await Promise.all(names.map(get)); } catch { if (mine === ticket) { finish(); wanted = null; } return; }
  if (mine !== ticket) return; // something else was picked while this one loaded
  finish();
  const level = desk.createGain(); level.gain.value = 0; level.connect(knob);
  deck = { level, parts: sounds.map(({ buffer, from, to }, i) => {
    const part = desk!.createBufferSource(), loud = desk!.createGain();
    part.buffer = buffer; part.loop = true; part.loopStart = from; part.loopEnd = to; loud.gain.value = i ? 0.5 : 0.55;
    part.connect(loud).connect(level); part.start(0, from); return part;
  }) };
  slide(level, 1, 1);
  document.documentElement.dataset.tune = w;
  kept = new Map([...kept].filter(([name]) => names.includes(name))); // a decoded tune is big, so only this one is kept
}
/** After a touch on this page: a phone call or another tab may have stopped the sound. */
export function nudge() {
  if (!wanted || !desk) return;
  if (elsewhere) { claim(); settle(); } else if (!hushed && desk.state !== 'running') settle();
}
/** The record player and pasted-in pages ask for quiet while they play. */
document.addEventListener('diary:hush', (e) => { const now = Boolean((e as CustomEvent).detail); if (now) others?.postMessage('mine'); if (now !== hushed) { hushed = now; settle(); } });
document.addEventListener('visibilitychange', settle);
addEventListener('pagehide', () => { desk?.suspend().catch(() => {}); });
addEventListener('pageshow', (e) => { if (e.persisted) settle(); });
