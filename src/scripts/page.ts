/** Runs `setup` each time a page holding `selector` is shown. Listeners given `signal` go when the page does. */
export function onPage<T extends HTMLElement>(selector: string, setup: (el: T, signal: AbortSignal) => void) {
  document.addEventListener('astro:page-load', () => {
    const el = document.querySelector<T>(selector);
    if (!el) return;
    const gone = new AbortController();
    document.addEventListener('astro:before-swap', () => gone.abort(), { once: true });
    setup(el, gone.signal);
  });
}
