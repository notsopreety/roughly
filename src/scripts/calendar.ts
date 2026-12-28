/** The wall calendar: circles today, crosses off the days gone by, turns the months, and says what was written on a day. */
import { me } from '../me';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: me.now.zone });
function mark() {
  const now = today.format(new Date());
  document.querySelectorAll<HTMLElement>('.cal-days li').forEach((li) => {
    const is = li.dataset.date === now;
    li.classList.toggle('gone', li.dataset.date! < now); li.classList.toggle('today', is);
    if (is) li.setAttribute('aria-current', 'date'); else li.removeAttribute('aria-current');
  });
  document.querySelectorAll<HTMLElement>('[data-months]').forEach((book) => ends(book));
}
const all = (book: HTMLElement) => [...book.querySelectorAll<HTMLElement>('.calendar')];
/** At either end the button stays where it is, so the keyboard doesn't lose its place. */
function ends(book: HTMLElement) {
  const list = all(book), at = list.findIndex((c) => !c.hidden);
  book.querySelector('[data-turn=back]')?.setAttribute('aria-disabled', String(at === list.length - 1)); book.querySelector('[data-turn=on]')?.setAttribute('aria-disabled', String(at <= 0));
}
document.addEventListener('click', (e) => {
  const button = (e.target as Element).closest?.<HTMLElement>('[data-turn]'), book = button?.closest<HTMLElement>('[data-months]');
  if (!button || !book) return;
  const list = all(book), at = list.findIndex((c) => !c.hidden), back = button.dataset.turn === 'back', next = list[at + (back ? 1 : -1)];
  if (!next) return;
  list[at].hidden = true; next.hidden = false; next.classList.remove('from-back', 'from-on'); next.classList.add(back ? 'from-back' : 'from-on'); ends(book);
});
const tell = (e: Event) => {
  const month = (e.target as Element).closest?.('.calendar'); if (!month) return;
  const line = month.querySelector<HTMLElement>('.cal-say')!, day = (e.target as Element).closest<HTMLElement>('[data-say]');
  line.textContent = day && !/out$/.test(e.type) ? day.dataset.say! : line.dataset.usual!;
};
for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) document.addEventListener(type, tell);
document.addEventListener('astro:page-load', mark); setInterval(mark, 60_000);
