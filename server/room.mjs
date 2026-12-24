// Два Берега: сервер комнат. Не считает бой, а собирает команды игроков и раздаёт их всем одинаковыми тактами.
// Не зависит от площадки: ему нужны только сокеты с send() и close(). Работает в Node и в Cloudflare Workers.
export const PROTO = 1, TURN = 1000 / 30, MODES = { full: 10, brawl: 10, duel: 2 };
const OPS = new Set(['i', 'm', 'a', 's', 'c', 'f', 'b', 'buy', 'sell', 'e', 'o', 'auto']), AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const validCode = c => /^[A-Z0-9]{4,10}$/.test(c);
export const newCode = n => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => AB[x % AB.length]).join(''); };
const clean = (s, n) => String(s == null ? '' : s).normalize('NFC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
const key = s => typeof s === 'string' && /^[a-z]{2,14}$/.test(s) ? s : '', tx = o => typeof o === 'string' ? o : JSON.stringify(o);

export class Room {
  constructor(code, onEmpty) { this.code = code; this.onEmpty = onEmpty; this.reset(); }
  reset() { clearInterval(this.timer); clearTimeout(this.idle); this.P = new Map(); this.S = new Map(); this.phase = 'none'; this.mode = 'full'; this.pub = false; this.host = 0; this.nid = 1; this.turns = []; this.cur = []; this.timer = null; this.autoAt = 0; this.cfg = null; this.hash = new Map(); this.ends = new Set(); }
  get cap() { return MODES[this.mode]; }
  send(p, o) { if (p.sock) try { p.sock.send(tx(o)); } catch (e) {} }
  all(o) { const s = tx(o); for (const p of this.P.values()) this.send(p, s); }
  live() { return [...this.P.values()].filter(p => p.sock); }

  message(sock, raw) {
    if (typeof raw !== 'string' || raw.length > 2000) return; let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    const p = this.S.get(sock); if (m.k === 'hi') return p ? null : this.hello(sock, m); if (!p) return; const now = Date.now();
    if (now - p.w0 > 1000) { p.w0 = now; p.wn = 0; } if (++p.wn > 70) return;
    switch (m.k) {
      case 'c': if (this.phase === 'play' && Array.isArray(m.c) && OPS.has(m.c[0]) && m.c.length <= 7 && raw.length < 260) { if (m.c[0] === 'i') { const i = this.cur.findIndex(q => q[0] === p.pid && q[1][0] === 'i'); if (i >= 0) this.cur.splice(i, 1); } this.cur.push([p.pid, m.c]); } break;
      case 'p': this.send(p, { k: 'p', t: +m.t || 0 }); break;
      case 'set': this.set(p, m); if (this.phase === 'lobby') this.lobby(); break;
      case 'mode': if (p.pid === this.host && this.phase === 'lobby' && !this.pub && MODES[m.mode]) { if (this.P.size > MODES[m.mode]) return this.send(p, { k: 'err', m: 'many' }); this.mode = m.mode; for (const q of this.P.values()) if (!this.room(q.team, q)) q.team = 1 - q.team; this.lobby(); } break;
      case 'go': if (p.pid === this.host && this.phase === 'lobby' && !this.pub) this.start(); break;
      case 'h': this.check(p, m.t | 0, m.h | 0); break;
      case 'sync': if (this.phase === 'play' && now - (p.sy || 0) > 1500) { p.sy = now; this.log(p, m.from | 0); } break;
      case 'end': if (this.phase === 'play') { this.ends.add(p.pid); if (this.ends.size * 2 >= this.live().length) this.stop(); } break;
      case 'bye': this.gone(p, true); break;
    }
  }
  set(p, m) { if ('name' in m) p.name = clean(m.name, 14) || 'Гребец'; if ('hero' in m) p.hero = key(m.hero); if ('spell' in m) p.spell = key(m.spell); if ('skin' in m) p.skin = Math.max(0, Math.min(2, m.skin | 0)); if ((m.team === 0 || m.team === 1) && this.phase === 'lobby' && !this.pub && this.room(m.team, p)) p.team = m.team; }
  room(t, p) { let n = 0; for (const q of this.P.values()) if (q !== p && q.team === t) n++; return n < this.cap / 2; }
  less() { let a = 0, b = 0; for (const q of this.P.values()) q.team ? b++ : a++; return a <= b ? 0 : 1; }

  hello(sock, m) {
    const no = c => { try { sock.send(tx({ k: 'err', m: c })); sock.close(1000, c); } catch (e) {} }; if (m.v !== PROTO) return no('old'); const sid = clean(m.sid, 40); if (sid.length < 8) return no('bad'); clearTimeout(this.idle);
    let p = [...this.P.values()].find(q => q.sid === sid); if (this.phase === 'done' || (m.make && m.make.fresh && !p && this.phase !== 'none')) return no(this.phase === 'done' ? 'done' : 'taken');
    if (p) { if (p.sock) { const o = p.sock; this.S.delete(o); try { o.send('{"k":"err","m":"again"}'); o.close(1000, 'again'); } catch (e) {} } p.sock = sock; p.off = 0; this.S.set(sock, p); }
    else {
      if (this.phase === 'none') { if (!m.make || !MODES[m.make.mode]) return no('none'); this.phase = 'lobby'; this.mode = m.make.mode; this.pub = !!m.make.pub; if (this.pub) { this.autoAt = Date.now() + 25000; this.timer = setInterval(() => this.wait(), 500); } }
      if (this.P.size >= this.cap) return no('full');
      p = { pid: this.nid++, sid, sock, team: this.less(), off: 0, w0: 0, wn: 0, bot: false, hero: '', spell: '', skin: 0, name: 'Гребец' }; this.set(p, m); this.P.set(p.pid, p); this.S.set(sock, p); if (!this.host) this.host = p.pid;
      if (this.phase === 'play') this.cur.push([p.pid, ['join', p.team, p.name, p.spell]]);
    }
    this.send(p, { k: 'me', pid: p.pid, code: this.code }); if (this.phase === 'play') { if (p.bot) { p.bot = false; this.cur.push([p.pid, ['bot', 0]]); } this.log(p, m.from | 0); } else this.lobby();
    if (this.pub && this.phase === 'lobby' && this.P.size >= this.cap) this.start();
  }
  lobby() { this.all({ k: 'lobby', code: this.code, pub: this.pub, host: this.host, mode: this.mode, cap: this.cap, left: this.autoAt ? Math.max(0, this.autoAt - Date.now()) : 0, players: [...this.P.values()].map(p => ({ pid: p.pid, name: p.name, hero: p.hero, skin: p.skin, team: p.team, on: !!p.sock })) }); }
  wait() { this.sweep(); if (this.phase === 'lobby' && this.autoAt && Date.now() >= this.autoAt && this.live().length) this.start(); }

  start() {
    clearInterval(this.timer); this.phase = 'play'; this.autoAt = 0; this.turns = []; this.cur = []; this.hash.clear(); this.ends.clear(); const pl = this.live(); for (const p of [...this.P.values()]) if (!p.sock) this.P.delete(p.pid); for (const p of pl) p.bot = false;
    this.cfg = { seed: crypto.getRandomValues(new Uint32Array(1))[0] >>> 1, mode: this.mode, pub: this.pub, players: pl.map(p => ({ pid: p.pid, name: p.name, hero: p.hero, spell: p.spell, skin: p.skin, team: p.team })) };
    this.all({ k: 'start', cfg: this.cfg }); this.t0 = Date.now() + 3300; this.sw = 0; this.timer = setTimeout(() => this.beat(), 200);
  }
  beat() {
    const now = Date.now(); let g = 0; while (now >= this.t0 + this.turns.length * TURN && g++ < 40) { const c = this.cur; this.cur = []; const n = this.turns.length; this.turns.push(c.length ? c : 0); this.all(c.length ? JSON.stringify([n, c]) : `[${n}]`); }
    if (now - this.sw > 1000) { this.sw = now; this.sweep(); if (this.turns.length > 30 * 60 * 45) this.stop(); }
    if (this.phase === 'play') { clearTimeout(this.timer); this.timer = setTimeout(() => this.beat(), Math.max(1, this.t0 + this.turns.length * TURN - Date.now())); }
  }
  /* Кто пропал: через 4 секунды за него играет бот, через полторы минуты место свободно */
  sweep() { const now = Date.now(); for (const p of [...this.P.values()]) if (!p.sock) { if (this.phase === 'play' && !p.bot && now - p.off > 4000) { p.bot = true; this.cur.push([p.pid, ['bot', 1]]); } if (now - p.off > (this.phase === 'play' ? 90000 : 8000)) this.gone(p); } }
  /* Весь бой с нужного такта, кусками: вернувшийся игрок проживает его ускоренно */
  log(p, from) { from = Math.max(0, Math.min(from, this.turns.length)); let L = [], sz = 0, i = 0; const n = this.turns.length, out = more => { this.send(p, { k: 'log', cfg: this.cfg, from, n, turns: L, i: i++, more }); L = []; sz = 0; }; for (let t = from; t < n; t++) if (this.turns[t]) { L.push([t, this.turns[t]]); sz += this.turns[t].length * 34 + 12; if (sz > 180000) out(1); } out(0); }
  /* Сверка отпечатков: прав тот, с кем согласно большинство */
  check(p, t, h) { if (this.phase !== 'play') return; let q = this.hash.get(t); if (!q) { this.hash.set(t, q = new Map()); if (this.hash.size > 40) this.hash.delete(this.hash.keys().next().value); } if (!q.has(h)) q.set(h, []); q.get(h).push(p); if (q.size < 2) return; let best = null; for (const L of q.values()) if (!best || L.length > best.length) best = L; for (const L of q.values()) if (L !== best) for (const o of L.splice(0)) { this.bad = (this.bad || 0) + 1; this.send(o, { k: 'desync', t }); } }
  stop() { clearInterval(this.timer); this.timer = null; this.phase = this.pub ? 'done' : 'lobby'; this.turns = []; this.cur = []; for (const p of [...this.P.values()]) if (!p.sock) this.P.delete(p.pid); this.rehost(); if (!this.pub) this.lobby(); this.empty(); }

  close(sock) { const p = this.S.get(sock); if (!p) return; this.S.delete(sock); if (p.sock !== sock) return; p.sock = null; p.off = Date.now(); if (this.phase === 'lobby') { this.lobby(); setTimeout(() => { this.sweep(); }, 8200); } this.empty(); }
  gone(p, bye) { if (!this.P.has(p.pid)) return; this.P.delete(p.pid); if (p.sock) { const s = p.sock; p.sock = null; this.S.delete(s); try { s.close(1000, 'bye'); } catch (e) {} } if (this.phase === 'play') this.cur.push([p.pid, ['left']]); this.rehost(); if (this.phase === 'lobby') this.lobby(); this.empty(); }
  rehost() { if (!this.P.has(this.host)) { const q = this.live()[0] || this.P.values().next().value; this.host = q ? q.pid : 0; } }
  empty() { if (this.live().length) return; clearTimeout(this.idle); this.idle = setTimeout(() => { if (!this.live().length) { this.reset(); if (this.onEmpty) this.onEmpty(); } }, this.phase === 'play' ? 60000 : 9000); }
}

/* Быстрый бой: всем, кто ищет в одно время, даёт одну и ту же комнату */
export class Hub {
  constructor() { this.open = {}; }
  message(sock, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || m.k !== 'quick' || !MODES[m.mode]) return; const now = Date.now(); let q = this.open[m.mode];
    if (!q || q.n >= MODES[m.mode] || now - q.t > (m.mode === 'duel' ? 22000 : 120000) || m.not === q.code) q = this.open[m.mode] = { code: newCode(7), n: 0, t: now }; q.n++; try { sock.send(tx({ k: 'code', code: q.code })); } catch (e) {}
  }
  close() {}
}
