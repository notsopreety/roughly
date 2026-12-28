/** Only what is on screen moves. Everything else holds still, which saves a lot of work and battery. */
/** Lights that come back into view pick up the beat of all the others, so every string blinks as one. */
const beat = (el: Element) => requestAnimationFrame(() => el.getAnimations({ subtree: true }).forEach((a) => { if ((a as CSSAnimation).animationName === 'twinkle') a.startTime = 0; }));
const pens = (el: Element) => el.matches('svg');
const seen = new IntersectionObserver((all) => all.forEach(({ target, isIntersecting }) => (pens(target) ? target.classList.toggle('go', isIntersecting) : target.classList.toggle('rest', !isIntersecting), isIntersecting && target.matches('.lights, .booth') && beat(target))), { rootMargin: '30px' });
/** Papers further down slide into place the first time they are reached. */
const calm = matchMedia('(prefers-reduced-motion: reduce)'), known = new WeakSet<Element>();
const land = new IntersectionObserver((all) => all.forEach(({ target, isIntersecting }) => {
  if (!isIntersecting) return;
  land.unobserve(target);
  target.animate([{ translate: '0 38px', opacity: 0.25 }, { translate: '0 0', opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.2, .8, .3, 1)' });
}));
function settle() {
  if (calm.matches) return;
  document.querySelectorAll('.post, .side > :is(.scrap, .patro, .presence, .snaps, .pressed), .polaroid, .sleeve, .entry .writing > .p, .about-me .card').forEach((el) => {
    if (known.has(el)) return;
    known.add(el); if (el.getBoundingClientRect().top > innerHeight) land.observe(el);
  });
}
function look() {
  settle();
  seen.disconnect();
  document.querySelectorAll('svg:has(> use[href^="#a-"]), .lights, .booth, .moth, .stage, .route, .reels, .cassette, .via, .zed, .fx, .p-line, .p-bars, .p-habits, .p-week').forEach((el) => seen.observe(el));
}
document.addEventListener('astro:page-load', look);
document.addEventListener('diary:look', look); // new stickers were put on this page
