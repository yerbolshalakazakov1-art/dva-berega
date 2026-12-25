/* Два Берега: сетевой бой. Сервер собирает команды игроков в такты (30 в секунду) и рассылает всем,
   а сам бой каждый считает у себя: одинаковые команды и одинаковая математика дают одинаковый бой. */
(function (root) {
  'use strict';
  const DB = root.DB, PT = 1000 / 30, TURN = PT, PROTO = 2, now = () => performance.now(), cl = (x, a, b) => x < a ? a : x > b ? b : x, r2 = x => x == null ? null : Math.round(x * 100) / 100;
  const AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => AB[x % AB.length]).join('');

  class Net {
    /* o: base адрес сокетов, sid ключ игрока, me() что послать о себе, on(событие, данные) */
    constructor(o) { Object.assign(this, o); this.state = 'off'; this.clear(); }
    clear() { this.turns = []; this.tick = 0; this.f = 0; this.sim = null; this.cfg = null; this.samples = []; this.lag = 120; this.seq = 0; this.sent = []; this.live = false; this.stall = 0; this.parts = null; this.resync = 0; this.over = false; this.inp = null; this.inpT = 0; }
    get backlog() { return this.turns.length - this.tick; }

    /* Вход: быстрый бой, своя комната, чужая комната по коду */
    quick(mode, not) { this.leave(true); this.state = 'wait'; this.want = { mode, pub: 1 }; this.tries = this.tries || 0; const w = this.sock('hub'); w.onopen = () => w.send(JSON.stringify({ k: 'quick', mode, not })); w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } w.onclose = null; w.close(); if (m.k === 'code') this.open(m.code, { mode, pub: 1 }); }; w.onclose = () => { if (this.state === 'wait' && !this.ws) this.fail('net'); }; this.hub = w; this.on('state'); }
    create(mode) { this.leave(true); this.want = null; this.open(rid(5), { mode, fresh: 1 }); }
    join(code) { this.leave(true); this.want = null; this.open(String(code).toUpperCase().replace(/[^A-Z0-9]/g, '')); }
    sock(c) { return new WebSocket(this.base + c); }
    fail(why) { const w = this.want, c = this.code; this.leave(true); if (w && ['full', 'none', 'done'].includes(why) && this.tries++ < 3) return this.quick(w.mode, c); this.tries = 0; this.on('fail', why); }
    open(code, make) {
      if (code.length < 4 || code.length > 10) return this.fail('code'); this.code = code; this.make = make; this.state = this.state === 'play' ? 'play' : 'wait'; const w = this.ws = this.sock(code); w.binaryType = 'arraybuffer';
      w.onopen = () => { if (this.ws !== w) return; this.beat = now(); w.send(JSON.stringify(Object.assign({ k: 'hi', v: PROTO, sid: this.sid, make, from: this.cfg && !this.parts ? this.turns.length : 0 }, this.me()))); };
      w.onmessage = e => { if (this.ws === w) { this.beat = now(); this.get(e.data); } }; w.onclose = () => { if (this.ws === w) this.lost(); }; clearInterval(this.pt); this.pt = setInterval(() => this.ping(), 2000); this.on('state');
    }
    lost() { // связь пропала: возвращаемся сами, бой не бросаем
      this.ws = null; this.live = false; this.parts = null; if (this.state === 'off') return; this.back = this.back || now(); if (now() - this.back > (this.state === 'play' ? 85000 : 9000)) return this.fail('net'); this.on('link', false); clearTimeout(this.rt); this.rt = setTimeout(() => { if (this.state !== 'off' && !this.ws) this.open(this.code, this.state === 'play' || this.lobby ? null : this.make); }, Math.min(3000, 250 + (this.fails = (this.fails || 0) + 1) * 450));
    }
    leave(quiet) { const w = this.ws; this.ws = null; clearInterval(this.pt); clearTimeout(this.rt); if (this.hub) { this.hub.onclose = null; try { this.hub.close(); } catch (e) {} this.hub = null; } if (w) { try { if (w.readyState === 1) w.send('{"k":"bye"}'); w.onclose = null; w.close(); } catch (e) {} } this.state = 'off'; this.lobby = null; this.back = 0; this.fails = 0; this.code = null; this.pid = 0; this.clear(); if (!quiet) { this.tries = 0; this.on('state'); } }
    send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
    ping() { if (!this.ws) return; if (this.beat && now() - this.beat > 7000) { const w = this.ws; w.onclose = null; try { w.close(); } catch (e) {} return this.lost(); } this.send({ k: 'p', t: Math.round(now()) }); }

    get(raw) {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (Array.isArray(m)) { if (this.parts || !this.cfg) return; const n = m[0], L = this.turns.length; if (n > L) return this.live && this.send({ k: 'sync', from: L }); if (n < L) return; this.turns.push(m[1] || 0); this.live = true; const S = this.samples; S.push(now() - n * TURN); if (S.length > 60) S.shift(); if (this.hidden) this.advance(0, this.tickCb, true); return; }
      switch (m.k) {
        case 'me': this.pid = m.pid; this.code = m.code; this.back = 0; this.fails = 0; this.on('link', true); break;
        case 'lobby': { const was = this.state; if (was === 'play' && !this.over) { this.clear(); this.on('missed'); } this.state = 'lobby'; this.lobby = m; this.lobbyT = now() + m.left; this.on('lobby', m); break; }
        case 'start': this.clear(); this.state = 'play'; this.build(m.cfg); this.on('start', this.sim); break;
        case 'log': {
          if (m.from === 0 && !m.i) { const r = this.resync; this.clear(); this.resync = r; this.parts = []; this.state = 'play'; this.build(m.cfg); } else if (!m.i) this.parts = [];
          for (const [i, c] of m.turns) { while (this.turns.length < i) this.turns.push(0); if (this.turns.length === i) this.turns.push(c); } if (m.more) break; while (this.turns.length < m.n) this.turns.push(0); this.parts = null; this.samples = []; this.live = true; this.state = 'play'; this.on('log'); break;
        }
        case 'p': { const d = now() - m.t; this.rtt = this.rtt == null ? d : this.rtt * .7 + d * .3; this.on('ping', this.rtt); break; }
        case 'desync': if (this.resync++ < 2) { this.on('desync', m.t); this.send({ k: 'sync', from: 0 }); } else this.fail('desync'); break;
        case 'err': if (this.make && this.make.fresh && m.m === 'taken') { this.ws.onclose = null; this.ws.close(); this.ws = null; return this.open(rid(5), this.make); } if (m.m === 'many') return this.on('note', 'many'); this.ws && (this.ws.onclose = null); this.fail(m.m); break;
      }
    }
    build(cfg) { this.cfg = cfg; this.sim = new DB.Sim({ seed: cfg.seed, mode: DB.modes[cfg.mode] ? cfg.mode : 'full', diff: 1, net: cfg.players }); }
    hero() { return this.sim && this.sim.byPid(this.pid); }

    /* Команда своего героя. Движение шлём, только когда оно изменилось, и не чаще 20 раз в секунду */
    cmd(c) { if (this.state !== 'play' || !this.sim || this.sim.over) return; if (c[0] === 'i') return this.input(c); this.send({ k: 'c', c: c.map(x => typeof x === 'number' ? r2(x) : x) }); }
    input(c) { const q = [c[1], c[2], c[3], c[4] == null ? null : Math.round(c[4] * 2) / 2, c[4] == null ? 0 : Math.round(c[5] * 2) / 2].map(r2), p = this.inp, t = now(); if (p && q.every((x, i) => x === p[i]) && t - this.inpT < 1000) return; const turn = !p || (q[0] === 0 && q[1] === 0) !== (p[0] === 0 && p[1] === 0) || q[2] !== p[2]; if (!turn && t - this.inpT < 50) return; if (p && q.every((x, i) => x === p[i]) && !q[0] && !q[1] && !q[2]) return; this.inp = q; this.inpT = t; const s = this.seq = (this.seq + 1) % 9000; this.sent.push([s, t]); if (this.sent.length > 90) this.sent.shift(); this.send({ k: 'c', c: ['i', ...q, s] }); }

    /* Сколько тактов прожить к этому кадру. cb вызывается после каждого, quiet = догоняем, без звука и эффектов */
    advance(dt, cb, hidden) {
      this.tickCb = cb; const S = this.sim; if (!S || this.parts) return 0; const have = this.turns.length; let want = have;
      if (!hidden && this.samples.length) { const Q = this.samples.slice().sort((a, b) => a - b), lo = Q[0], hi = Q[Math.floor((Q.length - 1) * .93)]; this.jit = cl(hi - lo, 0, 260); want = Math.min(have, (now() - lo - this.jit - 8) / PT); }
      const gap = want - this.tick - this.f; if (hidden || gap > 40) { const lim = now() + (hidden ? 120 : 13); while (this.tick < Math.floor(want) && now() < lim) this.one(cb, have - this.tick > 20 || hidden); this.f = 0; return 1; }
      this.f += dt * 1000 / PT * (1 + cl(gap * .07, -.2, .4)); let n = 0; while (this.f >= 1 && this.tick < have && n++ < 8) { this.f--; this.one(cb, false); } if (this.f > 1) this.f = 1; this.stall = this.tick >= have ? this.stall + dt : 0; return n;
    }
    one(cb, quiet) {
      const S = this.sim; { const T = this.turns[this.tick]; if (T) for (const q of T) { const pid = q[0], c = q[1]; if (!Array.isArray(c)) continue; if (c[0] === 'join' || c[0] === 'bot' || c[0] === 'left') { S.admin(pid, c); continue; } const u = S.byPid(pid); if (pid === this.pid && c[0] === 'i') { while (this.sent.length && this.sent[0][0] !== c[6]) this.sent.shift(); if (this.sent.length) { const d = now() - this.sent[0][1]; if (d < 1500) this.lag += (d - this.lag) * .2; } } if (u && !u.bot) S.exec(u, c); } }
      S.step(); this.tick++; if (S.over && !this.over) { this.over = true; this.send({ k: 'end' }); } if (this.tick % 60 === 0 && !quiet && !S.over) this.send({ k: 'h', t: this.tick, h: S.hash() }); if (cb) cb(quiet); S.ev.length = 0;
    }
  }

  /* Свой герой отвечает на управление сразу, не дожидаясь круга до сервера. На бой это не влияет:
     рисуем его там, где он окажется через мгновение, и мягко сводим с настоящим местом. */
  class Lead {
    constructor() { this.H = []; this.path = null; this.x = null; }
    go(S, u, x, z) { this.path = DB.map.path(this.x == null ? u.x : this.x, this.z == null ? u.z : this.z, x, z); this.pt = now(); }
    stop() { this.path = null; }
    tick(S, u, dt, lag, mx, mz, al) {
      const t = now(), sx = u.px + (u.x - u.px) * al, sz = u.pz + (u.z - u.pz) * al, can = !u.dead && !u.dash && !u.casting && !S.over && !(u.wind > 0) && !S.is(u, 'stun') && !S.is(u, 'root') && !S.is(u, 'gone') && !S.is(u, 'air'); if (this.x == null || u.dead) { this.x = sx; this.z = sz; this.H = []; this.dir = null; if (u.dead) { this.path = null; return this; } }
      let l = Math.sqrt(mx * mx + mz * mz), k = Math.min(1, l), dx = 0, dz = 0; if (l > .15) { this.path = null; dx = mx / l; dz = mz / l; } else { k = 0; const P = this.path; if (P) { while (P.length && Math.hypot(P[0][0] - this.x, P[0][1] - this.z) < .5) P.shift(); if (!P.length) this.path = null; else { l = Math.hypot(P[0][0] - this.x, P[0][1] - this.z); dx = (P[0][0] - this.x) / l; dz = (P[0][1] - this.z) / l; k = 1; } } }
      if (can && k) { const v = S.speed(u) * k * dt, o = { x: this.x + dx * v, z: this.z + dz * v }; DB.map.clampWalk(o, .55); this.x = o.x; this.z = o.z; this.dir = Math.atan2(dx, dz); } else this.dir = null;
      const H = this.H; H.push([t, this.x, this.z]); while (H.length > 2 && H[1][0] < t - lag) H.shift(); const h = H[0]; let ex = sx - h[1], ez = sz - h[2]; const e = Math.hypot(ex, ez), q = e > 4.5 ? 1 : 1 - Math.exp(-dt * (can ? 5 : 11)); if (!can) { ex = sx - this.x; ez = sz - this.z; } ex *= q; ez *= q; this.x += ex; this.z += ez; for (const p of H) { p[1] += ex; p[2] += ez; } return this;
    }
  }
  DB.Net = Net; DB.Lead = Lead; if (typeof module !== 'undefined') module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
