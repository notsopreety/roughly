/** Live Discord status from Lanyard. One connection for the whole visit, opened the first time a page needs it. */
export interface Activity { type: number; name: string; state?: string; details?: string; application_id?: string; timestamps?: { start?: number; end?: number }; assets?: { large_image?: string; large_text?: string }; emoji?: { name?: string; id?: string } }
export interface Song { song: string; artist: string; album: string; album_art_url?: string; track_id?: string; timestamps: { start: number; end: number } }
export interface Presence { discord_status: 'online' | 'idle' | 'dnd' | 'offline'; discord_user: { id: string; avatar?: string; username: string }; activities: Activity[]; listening_to_spotify: boolean; spotify: Song | null; active_on_discord_mobile?: boolean }

const tell = new Set<(p: Presence) => void>();
let last: Presence | undefined, who = '', socket: WebSocket | undefined, beat = 0, tries = 0, poll = 0;
const heard = (p?: Presence) => { if (p?.discord_status && p.discord_user) { last = p; tell.forEach((f) => f(p)); } };

function connect() {
  clearInterval(beat);
  socket = new WebSocket('wss://api.lanyard.rest/socket');
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.op === 1) {
      socket!.send(JSON.stringify({ op: 2, d: { subscribe_to_id: who } }));
      beat = window.setInterval(() => socket?.readyState === 1 && socket.send('{"op":3}'), m.d.heartbeat_interval);
    } else if (m.op === 0) { tries = 0; clearInterval(poll); poll = 0; heard(m.d); }
  };
  socket.onclose = () => {
    clearInterval(beat);
    // Some networks block sockets. Ask the ordinary way meanwhile, and try again less and less often.
    if (++tries > 1 && !poll) { ask(); poll = window.setInterval(ask, 30000); }
    setTimeout(connect, Math.min(60000, 1500 * 2 ** tries));
  };
}
const ask = () => fetch(`https://api.lanyard.rest/v1/users/${who}`).then((r) => r.json()).then((j) => heard(j.data)).catch(() => {});

export function onPresence(id: string, f: (p: Presence) => void, signal: AbortSignal) {
  tell.add(f); signal.addEventListener('abort', () => tell.delete(f));
  if (last) f(last);
  if (!who) { who = id; connect(); }
}
export const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
