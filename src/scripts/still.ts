/** Only what is on screen moves. Everything else holds still, which saves a lot of work and battery. */
const pens = (el: Element) => el.matches('svg');
const seen = new IntersectionObserver((all) => all.forEach(({ target, isIntersecting }) => (pens(target) ? target.classList.toggle('go', isIntersecting) : target.classList.toggle('rest', !isIntersecting))), { rootMargin: '30px' });
function look() {
  seen.disconnect();
  document.querySelectorAll('svg:has(> use[href^="#a-"]), .lights, .booth, .moth, .player, .cassette, .via, .zed').forEach((el) => seen.observe(el));
}
document.addEventListener('astro:page-load', look);
document.addEventListener('diary:look', look); // new stickers were put on this page
