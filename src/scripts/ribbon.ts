/** The bookmark ribbon. Pull it down and let go, or just tap it, and the book glides back to the top. */
import { clip } from './sounds';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const enough = 34, most = 92;
let gliding = 0, held: { el: HTMLElement; y: number; id: number } | null = null, dragged = false;

const stop = () => { cancelAnimationFrame(gliding); gliding = 0; };
/** Starts gently, travels, and settles softly. A longer way takes a little longer. */
function glide() {
  stop();
  const from = scrollY;
  if (from < 2) return;
  if (calm.matches) { scrollTo({ top: 0, behavior: 'instant' }); return; }
  const time = Math.min(1900, 650 + from * 0.16);
  let began = 0;
  const step = (now: number) => {
    began ||= now;
    const t = Math.min(1, (now - began) / time), eased = t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
    scrollTo({ top: from * (1 - eased), behavior: 'instant' });
    gliding = t < 1 ? requestAnimationFrame(step) : 0;
  };
  gliding = requestAnimationFrame(step);
}
// Any touch, wheel or key takes over from the glide.
for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => gliding && stop(), { passive: true, capture: true });
document.addEventListener('astro:before-swap', () => { stop(); held = null; });

const pull = (el: HTMLElement, by: number) => { el.style.setProperty('--pull', `${by}px`); el.classList.toggle('ready', by >= enough); };
const spring = (el: HTMLElement) => { el.classList.remove('held'); pull(el, 0); };
const go = () => { clip('lift'); glide(); };

document.addEventListener('pointerdown', (e) => {
  const el = (e.target as Element).closest?.<HTMLElement>('.ribbon');
  if (!el || e.button) return;
  dragged = false; held = { el, y: e.clientY, id: e.pointerId };
  el.setPointerCapture(e.pointerId); el.classList.add('held');
});
document.addEventListener('pointermove', (e) => {
  if (held?.id !== e.pointerId) return;
  const far = Math.max(0, e.clientY - held.y);
  if (Math.abs(e.clientY - held.y) > 6) dragged = true;
  pull(held.el, most * (1 - Math.exp(-far / 75))); // cloth: the further it goes, the harder it pulls back
});
const drop = (e: PointerEvent) => {
  if (held?.id !== e.pointerId) return;
  const { el } = held, ready = el.classList.contains('ready'); held = null; spring(el);
  if (e.type === 'pointerup' && dragged && ready) go();
};
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
document.addEventListener('dragstart', (e) => { if ((e.target as Element).closest?.('.ribbon')) e.preventDefault(); });

document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest?.<HTMLElement>('.ribbon');
  if (!el || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); // no jump
  if (dragged) { dragged = false; return; } // the pull has already decided
  if (!calm.matches) { pull(el, 26); setTimeout(() => spring(el), 170); }
  go();
  if (!e.detail) document.getElementById('main')?.focus({ preventScroll: true }); // from the keyboard, so reading starts at the top too
}, { capture: true });
