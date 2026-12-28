/** Paper sounds, off until someone turns them on. Recordings by Kenney (kenney.nl), CC0. */
import flip1 from '../assets/sounds/flip-1.mp3?url'; import flip2 from '../assets/sounds/flip-2.mp3?url'; import flip3 from '../assets/sounds/flip-3.mp3?url';
import place from '../assets/sounds/place.mp3?url'; import tap from '../assets/sounds/tap.mp3?url'; import toggle from '../assets/sounds/switch.mp3?url'; import lift from '../assets/sounds/lift.mp3?url'; import crack from '../assets/sounds/crack.mp3?url';

/** Files to pick from, and how loud. */
const all = { flip: [[flip1, flip2, flip1, flip3], 0.75], place: [[place], 0.16], tap: [[tap], 0.8], switch: [[toggle], 0.22], lift: [[lift], 0.9], crack: [[crack], 0.3] } as const;
const key = 'roughly-sounds', kept = new Map<string, Promise<AudioBuffer>>();
let on = false, desk: AudioContext | undefined, turns = 0;
/** The one sound that is playing. A new one replaces it, so they never pile up. */
let now: { from: AudioBufferSourceNode; level: GainNode; name: string; at: number } | null = null;
try { on = localStorage.getItem(key) === 'on'; } catch { /* private window */ }

const load = (url: string) => { let b = kept.get(url); if (!b) { b = fetch(url).then((r) => r.arrayBuffer()).then((d) => desk!.decodeAudioData(d)); b.catch(() => kept.delete(url)); kept.set(url, b); } return b; };
/** Browsers only allow sound after a click or a key, so this runs from one. */
function wake() {
  if (!on) return;
  try { desk ??= new AudioContext(); } catch { return; }
  if (desk.state !== 'running') desk.resume().catch(() => {});
  for (const [files] of Object.values(all)) for (const f of files) load(f).catch(() => {});
}
export async function clip(name: keyof typeof all) {
  if (!on || !desk || document.hidden) return;
  const asked = performance.now(), [files, loud] = all[name];
  try {
    if (desk.state !== 'running') await desk.resume();
    const sound = await load(files[name === 'flip' ? turns++ % files.length : 0]);
    const time = performance.now();
    if (!on || time - asked > 400) return; // too late to belong to anything
    if (now && time - now.at < (now.name === 'crack' ? 700 : 40)) return; // one press, one sound
    if (now) { now.level.gain.setTargetAtTime(0, desk.currentTime, 0.012); now.from.stop(desk.currentTime + 0.08); }
    const from = desk.createBufferSource(), level = desk.createGain();
    from.buffer = sound; from.playbackRate.value = 0.94 + Math.random() * 0.12; level.gain.value = loud;
    from.connect(level).connect(desk.destination); from.start();
    const mine = now = { from, level, name, at: time }; from.onended = () => { level.disconnect(); if (now === mine) now = null; };
    document.documentElement.dataset.heard = name;
  } catch { /* no sound is fine */ }
}
const show = () => { const key = document.querySelector<HTMLInputElement>('[data-sounds]'); if (key) key.checked = on; };
show(); document.addEventListener('astro:after-swap', show);
addEventListener('storage', (e) => { if (e.key === key) { on = e.newValue === 'on'; show(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) desk?.suspend().catch(() => {}); });
document.addEventListener('astro:after-swap', () => clip('flip')); // paper, for a new page
addEventListener('pointerdown', wake, { capture: true }); addEventListener('keydown', wake, { capture: true });

document.addEventListener('click', (e) => {
  const at = e.target as Element, hit = (q: string) => at.closest?.(q), label = at.closest?.('label');
  if (label && !at.matches('input') && label.control) return; // the browser clicks the box itself next, and that one counts
  if (hit('[data-sounds]')) {
    on = (at as HTMLInputElement).checked; wake(); clip('switch');
    try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* same */ }
  } else if (hit('.cord')) clip('switch');
  else if (hit('a[href^="/random"]')) clip('crack');
  else if (hit('[data-shot], [data-step], [data-go]')) clip('lift');
  else if (hit('[data-shut]')) clip('place');
  else if (hit('button, summary, label:has(input[type=radio], input[type=checkbox])')) clip('tap');
}, { capture: true });
