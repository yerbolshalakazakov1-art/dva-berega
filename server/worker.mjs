// Два Берега: тот же сервер комнат для Cloudflare Workers. Одна комната = один Durable Object, поэтому все её игроки попадают в одно место.
// Привязки: ROOM (Durable Object, класс GameRoom) и ASSETS (папка game). Адреса: /ws/<код>, /ws/hub, остальное: файлы игры.
import { Room, Hub, validCode } from './room.mjs';
const find = req => { const m = /^\/ws\/([A-Za-z0-9]{3,10})$/.exec(new URL(req.url).pathname), c = m && m[1].toUpperCase(); return c && (c === 'HUB' || validCode(c)) ? c : null; };
export class GameRoom {
  fetch(req) {
    const c = find(req); if (!c || (req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('ws', { status: 426 });
    const R = this.R || (this.R = c === 'HUB' ? new Hub() : new Room(c)), pair = new WebSocketPair(), w = pair[1]; w.accept(); let off = false;
    const end = () => { if (!off) { off = true; R.close(w); } }; w.addEventListener('message', e => R.message(w, e.data)); w.addEventListener('close', end); w.addEventListener('error', end);
    if (R.S) setTimeout(() => { if (!off && !R.S.has(w)) try { w.close(1000, 'idle'); } catch (e) {} }, 12000); // молчунов не держим
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
}
export default {
  fetch(req, env) {
    const p = new URL(req.url).pathname; if (p.startsWith('/ws/')) { const c = find(req); return c ? env.ROOM.get(env.ROOM.idFromName(c)).fetch(req) : new Response('404', { status: 404 }); }
    if (p === '/js/net-config.js') return new Response('(window.DB=window.DB||{}).netcfg={ws:1};', { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });
    if (/preview/.test(p)) return new Response('404', { status: 404 }); return env.ASSETS.fetch(req);
  }
};
