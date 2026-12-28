/** The cat that chases the pointer. This is oneko.js by adryd (https://github.com/adryd325/oneko.js, MIT, see
    src/assets/oneko/LICENSE) with its own sprites, speed and habits. Only the housekeeping is new: it stays
    through page turns, starts on the desk instead of over the tabs, and can be led across pasted-in pages. */
import sprites from '../assets/oneko/oneko.gif';

type Spot = [number, number];
const sets: Record<string, Spot[]> = {
  idle: [[-3, -3]], alert: [[-7, -3]], tired: [[-3, -2]], sleeping: [[-2, 0], [-2, -1]], scratchSelf: [[-5, 0], [-6, 0], [-7, 0]],
  scratchWallN: [[0, 0], [0, -1]], scratchWallS: [[-7, -1], [-6, -2]], scratchWallE: [[-2, -2], [-2, -3]], scratchWallW: [[-4, 0], [-4, -1]],
  N: [[-1, -2], [-1, -3]], NE: [[0, -2], [0, -3]], E: [[-3, 0], [-3, -1]], SE: [[-5, -1], [-5, -2]],
  S: [[-6, -3], [-7, -2]], SW: [[-5, -3], [-6, -1]], W: [[-4, -2], [-4, -3]], NW: [[-1, 0], [-1, -1]],
};
const speed = 10, inside = (v: number, most: number) => Math.min(Math.max(16, v), most - 16);

function oneko() {
  const cat = document.createElement('div');
  let x = 48, y = innerHeight - 34, toX = x, toY = y, count = 0, idleTime = 0, habit: string | null = null, step = 0;
  try {
    const was = JSON.parse(sessionStorage.getItem('oneko') ?? 'null');
    if (Array.isArray(was) && was.every(Number.isFinite)) [x, y, toX, toY] = was;
  } catch { /* private window */ }

  cat.id = 'oneko'; cat.setAttribute('aria-hidden', 'true'); cat.style.backgroundImage = `url(${sprites.src})`;
  const put = () => { x = inside(x, innerWidth); y = inside(y, innerHeight); cat.style.translate = `${x - 16}px ${y - 16}px`; };
  const show = (name: string, n: number) => { const [a, b] = sets[name][n % sets[name].length]; cat.style.backgroundPosition = `${a * 32}px ${b * 32}px`; };
  const rest = () => { habit = null; step = 0; };

  function idle() {
    idleTime += 1;
    // every 20 seconds or so
    if (idleTime > 10 && !habit && Math.floor(Math.random() * 200) === 0) {
      const can = ['sleeping', 'scratchSelf'];
      if (x < 32) can.push('scratchWallW');
      if (y < 32) can.push('scratchWallN');
      if (x > innerWidth - 32) can.push('scratchWallE');
      if (y > innerHeight - 32) can.push('scratchWallS');
      habit = can[Math.floor(Math.random() * can.length)];
    }
    if (!habit) return show('idle', 0);
    if (habit === 'sleeping') {
      if (step < 8) show('tired', 0); else show('sleeping', Math.floor(step / 4));
      if (step > 192) rest();
    } else { show(habit, step); if (step > 9) rest(); }
    step += 1;
  }
  function frame() {
    if (document.hidden) return;
    count += 1;
    const dx = x - toX, dy = y - toY, far = Math.hypot(dx, dy);
    if (far < 48) return idle();
    rest();
    if (idleTime > 1) { show('alert', 0); idleTime = Math.min(idleTime, 7) - 1; return; } // notices first, then runs
    show((dy / far > 0.5 ? 'N' : dy / far < -0.5 ? 'S' : '') + (dx / far > 0.5 ? 'W' : dx / far < -0.5 ? 'E' : ''), count);
    x -= (dx / far) * speed; y -= (dy / far) * speed; put();
  }

  put(); show('idle', 0); document.body.append(cat);
  const lead = (a: number, b: number) => { toX = a; toY = b; };
  document.addEventListener('mousemove', (e) => lead(e.clientX, e.clientY));
  // A pasted-in page keeps the pointer to itself, so it passes the place on (see pages/raw).
  addEventListener('message', (e) => {
    const at = e.data?.diaryPointer, f = Array.isArray(at) && at.every(Number.isFinite) && document.querySelector<HTMLIFrameElement>('.pasted');
    if (!f || e.source !== f.contentWindow) return;
    const box = f.getBoundingClientRect(); lead(box.left + at[0], box.top + at[1]);
  });
  addEventListener('resize', () => { toX = Math.min(toX, innerWidth); toY = Math.min(toY, innerHeight); put(); });
  document.addEventListener('astro:after-swap', () => document.body.append(cat));
  addEventListener('pagehide', () => { try { sessionStorage.setItem('oneko', JSON.stringify([x, y, toX, toY])); } catch { /* same */ } });
  setInterval(frame, 100);
}
if (document.documentElement.dataset.cat && !matchMedia('(prefers-reduced-motion: reduce)').matches) oneko();
