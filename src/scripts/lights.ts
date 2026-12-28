/** One switch for every fairy light in the diary: pull any cord and they all go on or off, on each page and in each open tab. */
const root = document.documentElement, key = 'roughly-lights';
let on = true;
try { on = localStorage.getItem(key) !== 'off'; } catch { /* private window */ }
function show() { root.toggleAttribute('data-lights-off', !on); document.querySelectorAll('.cord').forEach((c) => c.setAttribute('aria-checked', String(on))); }
document.addEventListener('astro:after-swap', show); show();
addEventListener('storage', (e) => { if (e.key === key) { on = e.newValue !== 'off'; show(); } });
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest?.('.cord')) return;
  on = !on; show(); try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* same */ }
});
/** The cord follows the hand, stiffer the further it goes. Letting go is the click that switches. */
document.addEventListener('pointerdown', (e) => {
  const cord = (e.target as Element).closest?.<HTMLElement>('.cord'); if (!cord || e.button) return;
  const from = e.clientY, done = new AbortController(), { signal } = done;
  cord.setPointerCapture(e.pointerId); cord.classList.add('held'); cord.style.setProperty('--pull', '8px');
  cord.addEventListener('pointermove', (m) => cord.style.setProperty('--pull', `${8 + 44 * (1 - Math.exp(-Math.max(0, m.clientY - from) / 60))}px`), { signal });
  const drop = () => { done.abort(); cord.classList.remove('held'); cord.style.removeProperty('--pull'); };
  cord.addEventListener('pointerup', drop, { signal }); cord.addEventListener('pointercancel', drop, { signal });
});
