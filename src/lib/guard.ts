const here = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Writing is only possible from the computer the diary runs on. The Host check also stops
    another website from reaching it by pointing its own domain at this machine. */
export function canWrite(request: Request) {
  if (process.env.VERCEL) return false; // nothing saved there would last
  try {
    return here.has(new URL(`http://${request.headers.get('host')}`).hostname) && !request.headers.has('x-forwarded-for');
  } catch { return false; }
}
/** A change must also come from the diary's own pages, not another site or an uploaded page. */
export function mayChange(request: Request) {
  const origin = request.headers.get('origin');
  if (!canWrite(request) || !origin) return false;
  try { return new URL(origin).host === request.headers.get('host'); } catch { return false; }
}
export const say = (message: string, status: number) => new Response(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
