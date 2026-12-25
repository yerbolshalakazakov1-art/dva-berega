/* Два Берега: логика матча. Не знает о графике, поэтому матч можно прогнать и без экрана. */
(function (root) {
  'use strict';
  const DB = root.DB = root.DB || {};
  const Math = DB.math, sq = x => x * x; // одинаковая во всех браузерах, см. det.js
  const M = DB.map, TICK = 1 / 30;
  const rnd = seed => { const f = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.state = () => seed | 0; return f; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const need = l => 90 + l * 55;
  const MAXL = 15;

  const CREEP = {
    oar: { hp: 390, atk: 19, arm: 8, range: 2.1, as: .8, r: .6, gold: 38, xp: 34 },
    sling: { hp: 270, atk: 27, arm: 0, range: 7.5, as: .7, r: .55, gold: 34, xp: 30, missile: 'pebble' },
    raft: { hp: 820, atk: 44, arm: 26, range: 8.5, as: .5, r: .95, gold: 66, xp: 55, missile: 'log' }
  };
  const MOB = {
    toad: { n: 1, hp: 1250, atk: 58, arm: 14, range: 2.8, as: .6, r: 1.35, gold: 85, xp: 95, back: 75, name: 'Жаба-фонарщица' },
    snag: { n: 1, hp: 1250, atk: 62, arm: 16, range: 2.8, as: .6, r: 1.35, gold: 85, xp: 95, back: 75, name: 'Коряга' },
    hogs: { n: 3, hp: 420, atk: 24, arm: 6, range: 2, as: .7, r: .6, gold: 27, xp: 30, back: 55, name: 'Ежи' },
    crabs: { n: 2, hp: 560, atk: 30, arm: 18, range: 2.1, as: .6, r: .75, gold: 36, xp: 40, back: 55, name: 'Крабы' },
    strider: { n: 1, hp: 780, atk: 26, arm: 8, range: 2.4, as: .6, r: 1, gold: 60, xp: 60, back: 60, name: 'Водомер' }
  };

  const EMO = ['hi', 'dance', 'ha', 'no', 'go'];
  DB.nick = s => String(s == null ? '' : s).replace(/[<>&"'`]/g, '').trim().slice(0, 14);

  class Sim {
    constructor(o) {
      o = o || {}; this.mode = o.mode || 'full'; const MD = this.mode; this.lanes = DB.modes[MD].lanes; const small = MD === 'brawl' || MD === 'duel'; this.small = small; this.rng = rnd(o.seed || 1); this.t = 0; this.units = []; this.byId = new Map(); this.projs = []; this.zones = []; this.lines = []; this.timers = []; this.ev = []; this.nid = 1; this.over = null;
      this.score = [0, 0]; this.towersDown = [0, 0]; this.diff = o.diff == null ? 1 : o.diff; this.waveT = 8; this.wave = 0; this.tide = { high: false, t: 90, n: 0 }; this.boss = null; this.bossN = 0; this.cmds = [null, null]; this.first = false; this.visT = 0; this.goldT = 0; this.blessed = [0, 0];
      this.heroes = []; this.player = null; this.towers = []; this.cores = [];
      for (const T of M.TOWERS) { if (!this.lanes.includes(T.lane)) continue; const u = this.add({ type: 'tower', team: T.team, x: T.x, z: T.z, lane: T.lane, tier: T.tier, hp: Math.round((T.tier ? 3300 : 2700) * (small ? .8 : 1)), atk: T.tier ? 185 : 160, arm: 40, mr: 40, range: 10.5, as: .85, ms: 0, r: 1.5, missile: 'light' }); this.towers.push(u); }
      M.CORE.forEach((p, team) => { const u = this.add({ type: 'core', team, x: p[0], z: p[1], hp: 4600, atk: 200, arm: 45, mr: 45, range: 11, as: .9, ms: 0, r: 2.4, missile: 'light' }); this.cores.push(u); });
      this.camps = (small ? [] : M.CAMPS).map((c, i) => ({ i, k: c.k, x: c.x, z: c.z, side: c.side, t: c.k === 'strider' ? 45 : 22, live: 0 }));
      const teams = o.teams || (o.net ? DB.draftNet(o.net, this.rng, MD) : DB.draft(o.pick || 'kochet', this.rng, MD));
      teams.forEach((T, team) => T.forEach((h, i) => { const u = this.addHero(h.id, team, h.pos, i, !o.noPlayer && team === 0 && h.player, h.skin); if (h.pid) this.human(u, h); }));
      if (this.player && o.spell && DB.spells[o.spell]) this.player.spell = o.spell;
      if (MD === 'brawl' || MD === 'duel') for (const h of this.heroes) { h.lvl = MD === 'brawl' ? 4 : 2; h.gold = h.worth = MD === 'brawl' ? 1400 : 800; this.recalc(h); h.hp = h.maxhp; h.mp = h.maxmp; }
      if (MD === 'train') { const P = M.laneAt(1, 0, M.laneLen[1] * .4); for (const h of this.heroes) if (h.team === 1) { h.dummy = 1; h.bot = null; h.home0 = P; h.x = h.px = P[0]; h.z = h.pz = P[1]; h.name = 'Чучело'; } const u = this.player; if (u) { u.gold = 99999; u.lvl = 4; this.recalc(u); u.hp = u.maxhp; u.mp = u.maxmp; } }
    }
    fx(k, o) { o.e = 'fx'; o.k = k; this.ev.push(o); }
    say(e, o) { o = o || {}; o.e = e; this.ev.push(o); }
    later(t, fn) { this.timers.push({ t: this.t + t, fn }); }

    add(o) {
      const u = Object.assign({ id: this.nid++, mr: 0, arm: 0, ap: 0, crit: 0, ls: 0, pen: 0, mpen: 0, st: [], sh: [], acd: 0, wind: 0, dir: o.team === 1 ? -Math.PI / 2 : Math.PI / 2, px: o.x, pz: o.z, dead: false, vis: [true, true], lastHit: -99, lastDeal: -99, slowK: 0, haste: 0, reed: -1, nAtk: 0 }, o);
      u.maxhp = u.hp; this.units.push(u); this.byId.set(u.id, u); return u;
    }
    addHero(id, team, pos, i, player, skin) {
      const h = DB.heroes[id], b = h.b, sp = M.SPRING[team], a = (i - 2) * .7;
      const u = this.add({ type: 'hero', hero: id, def: h, team, pos, x: sp[0] + Math.sin(a) * 1.5 * (team ? 1 : -1), z: sp[1] + (i - 2) * 1.6, hp: b.hp, mp: b.mp, maxmp: b.mp, range: b.range, r: h.r, missile: h.missile, lvl: 1, xp: 0, gold: 500, worth: 500, items: [], cds: [0, 0, 0], blinkCd: 0, buffs: {}, k: 0, d: 0, a: 0, cs: 0, dmgDone: 0, streak: 0, healDone: 0, took: 0, skin: skin || 0, hurtBy: new Map(), input: { mx: 0, mz: 0, atk: 0 }, bonus: { cdr: 0 } });
      u.name = h.name; { const L = DB.botSpell[h.role]; u.spell = player ? 'skok' : L[Math.floor(this.rng() * L.length)]; } this.recalc(u); u.hp = u.maxhp; u.mp = u.maxmp; this.heroes.push(u);
      if (player) { u.player = true; this.player = u; } else u.bot = { t: this.rng() * .3, mode: 'lane', aim: 0, react: 0 };
      return u;
    }
    /* Живой игрок в сетевом бою: занимает героя, которым до этого управлял бот */
    human(u, o) { u.pid = o.pid; u.bot = null; u.name = DB.nick(o.name) || u.def.name; u.nick = 1; if (DB.spells[o.spell]) u.spell = o.spell; u.auto = false; this.idle(u); }
    robot(u) { u.bot = { t: this.rng() * .3, mode: 'lane', aim: 0, react: 0 }; this.idle(u); }
    idle(u) { u.input = { mx: 0, mz: 0, atk: 0, ax: null, az: 0 }; u.order = null; u.path = null; u.goal = null; }
    byPid(pid) { return this.heroes.find(h => h.pid === pid); }

    /* Единственная дверь для действий игрока. В одиночном бою команда выполняется сразу,
       в сетевом приходит от сервера всем одновременно. Форма: [действие, ...числа]. */
    exec(u, c) {
      if (!u || !Array.isArray(c) || this.over) return false; const n = (v, d) => typeof v === 'number' && v > -1e4 && v < 1e4 ? v : d, T = c[1] != null && this.byId.get(c[1]);
      if (c[0] === 'e') { if (u.dead || this.t - (u.emT || -9) < 1.4 || !EMO.includes(c[1])) return false; u.emT = this.t; this.say('emote', { u: u.id, k: c[1] }); return true; }
      if (c[0] === 'i') { u.input = { mx: n(c[1], 0), mz: n(c[2], 0), atk: c[3] ? 1 : 0, ax: n(c[4], null), az: n(c[5], 0) }; return true; } if (c[0] === 'auto') { u.auto = !!c[1]; return true; }
      if (c[0] === 'buy') return this.buy(u, c[1]); if (c[0] === 'sell') { this.sell(u, c[1] | 0); return true; }
      if (c[0] === 'o') { // приказ своим ботам
        const k = c[1], C = this.cmds; if (k !== 'attack' && k !== 'back' && k !== 'gather') return false; if (C[u.team] && C[u.team].k === k) { C[u.team] = null; return true; } const q = C[u.team] = { k, x: u.x, z: u.z, until: this.t + 12 };
        if (k === 'attack') { let b = null, bd = 1e9; for (const w of this.towers.concat(this.cores)) if (w.team !== u.team && !w.dead && this.open(w)) { const d = dist(w, u); if (d < bd) { bd = d; b = w; } } if (b) { q.x = b.x + (u.team ? 12 : -12); q.z = b.z; } } this.say('order', { u: u.id, k, team: u.team }); return true;
      }
      if (u.dead) return false; switch (c[0]) {
        case 'm': { const x = n(c[1], u.x), z = n(c[2], u.z); this.stopRecall(u); if (c[3]) u.goal = null; else if (u.goal && Math.hypot(u.goal[0] - x, u.goal[1] - z) < .3) return true; else u.goal = null; this.moveTo(u, x, z); return true; }
        case 'a': if (!T || !this.canTarget(u, T)) return false; this.stopRecall(u); this.attackCmd(u, T); return true;
        case 's': if (u.recall) this.stopRecall(u); else this.startRecall(u); return true;
        case 'c': { const i = c[1] | 0; if (i < 0 || i > 2) return false; const a = {}, dx = n(c[2], null), dz = n(c[3], null), x = n(c[4], null), z = n(c[5], null), t = c[6] != null && this.byId.get(c[6]); if (dx != null && dz != null) { a.dx = dx; a.dz = dz; } if (x != null && z != null) { a.x = x; a.z = z; } if (t) a.t = t; return this.cast(u, i, a); }
        case 'f': return this.castSpell(u, { dx: n(c[1], 0), dz: n(c[2], 0) });
      } return false;
    }
    /* Команды самого сервера: кто-то вошёл, пропал, вернулся */
    admin(pid, c) {
      const u = this.byPid(pid); if (c[0] === 'join' && !u) { const t = c[1] ? 1 : 0, f = this.heroes.filter(h => !h.pid && h.bot), v = f.find(h => h.team === t) || f[0]; if (v) { this.human(v, { pid, name: c[2], spell: c[3] }); this.say('joined', { u: v.id }); } }
      if (!u) return; if (c[0] === 'bot') { if (c[1]) this.robot(u); else { u.bot = null; this.idle(u); } this.say(c[1] ? 'lost' : 'back', { u: u.id }); } if (c[0] === 'left') { this.say('gone', { u: u.id, name: u.name }); u.pid = 0; u.nick = 0; u.name = u.def.name; if (!u.bot) this.robot(u); }
    }
    /* Отпечаток боя: если у двух игроков он разный, бой где-то разошёлся */
    hash() {
      const L = [this.t, this.rng.state(), this.units.length, this.projs.length, this.nid, this.waveT]; for (const h of this.heroes) L.push(h.x, h.z, h.hp, h.mp, h.gold, h.xp, h.items.length, h.dir); for (const u of this.units) L.push(u.x + u.z * 3, u.hp);
      const b = new Uint32Array(new Float64Array(L).buffer); let h = 2166136261 | 0; for (let i = 0; i < b.length; i++) { h = Math.imul(h ^ b[i], 16777619); h ^= h >>> 15; } return h | 0;
    }
    recalc(u) {
      const b = u.def.b, L = u.lvl - 1, s = { atk: b.atk + b.atkL * L, ap: 0, hp: b.hp + b.hpL * L, mp: b.mp + b.mpL * L, arm: b.arm + b.armL * L, mr: b.mr + b.mrL * L, asp: (b.asL || .015) * L, ms: 0, crit: 0, ls: 0, pen: 0, mpen: 0, cdr: 0, hpow: 0, atkp: 0, range: 0, dmgp: 0 };
      for (const it of u.items) { const q = DB.items[it].s; for (const k in q) s[k] += q[k]; }
      for (const k in u.buffs) { const q = u.buffs[k].s; for (const j in q) s[j] = (s[j] || 0) + q[j]; }
      const hr = u.maxhp ? u.hp / u.maxhp : 1; const mh = Math.round(s.hp); if (mh !== u.maxhp) { u.maxhp = mh; u.hp = u.dead ? 0 : Math.max(1, mh * hr); }
      u.maxmp = Math.round(s.mp); u.atk = s.atk * (1 + s.atkp); u.ap = s.ap; u.arm = s.arm; u.mr = s.mr; u.as = Math.min(2.4, b.as * (1 + s.asp)); u.crit = Math.min(.8, s.crit); u.ls = s.ls; u.pen = s.pen; u.mpen = s.mpen; u.cdr = Math.min(.4, s.cdr); u.hpow = s.hpow; u.range = b.range + s.range; u.ms = b.ms * (1 + s.ms); u.dmgp = s.dmgp;
    }
    has(u, it) { return u.items && u.items.includes(it); }
    buy(u, id) {
      const it = DB.items[id]; if (!it || u.items.length >= 6 || u.items.includes(id) || u.gold < it.cost) return false;
      u.gold -= it.cost; u.items.push(id); this.recalc(u); this.say('buy', { u: u.id, id }); return true;
    }
    sell(u, i) { const id = u.items[i]; if (!id) return; u.items.splice(i, 1); u.gold += Math.round(DB.items[id].cost * .6); this.recalc(u); this.say('buy', { u: u.id, id, sold: 1 }); }
    nextItem(u) { const B = DB.build[u.def.role]; for (const id of B) if (!u.items.includes(id)) return u.items.length < 6 ? id : null; return null; }

    /* Состояния */
    is(u, k) { for (const s of u.st) if (s.k === k) return s; return null; }
    status(u, k, t, v) {
      if (u.dead) return; if (u.type === 'tower' || u.type === 'core') return; if ((k === 'stun' || k === 'slow' || k === 'root') && this.is(u, 'clean')) return;
      const s = this.is(u, k); if (s) { s.t = Math.max(s.t, t); s.v = Math.max(s.v || 0, v || 0); } else u.st.push({ k, t, v: v || 0, d: t });
    }
    stun(u, t, up) { if (u.type === 'boss' || u.type === 'tower' || u.type === 'core' || (u.dash && u.dash.tough) || this.is(u, 'clean')) return; this.status(u, 'stun', t); if (up) { u.up = t; u.upD = t; } if (u.casting) u.casting = null; if (u.dash && !u.dash.pull) u.dash = null; u.wind = 0; if (u.recall) this.stopRecall(u); if (u.type === 'hero') this.fx('stun', { u: u.id, t }); }
    slow(u, v, t) { if (u.type === 'boss') v *= .4; this.status(u, 'slow', t, v); }
    buff(u, k, t, s, q) { if (u.type !== 'hero' || u.dead) return; u.buffs[k] = { t, d: t, s }; this.recalc(u); if (!q) this.fx('buff', { u: u.id, name: k, t }); }
    shield(u, v, t) { u.sh.push({ v, t, d: t }); }
    shieldOf(u) { let s = 0; for (const q of u.sh) s += q.v; return s; }
    untouch(u) { return u.dead || !!this.is(u, 'gone') || !!this.is(u, 'air') || (u.type === 'boss' && u.under); }
    canTarget(u, t) {
      if (!t || t.dead || t === u || t.team === u.team || this.untouch(t)) return false;
      if (t.type === 'tower' || t.type === 'core') return this.open(t);
      return u.team === 2 || t.vis[u.team];
    }
    open(t) { // порядок сноса: внешний маяк, внутренний, колокол
      if (t.type === 'tower') return t.tier === 0 || this.towers.some(q => q.team === t.team && q.lane === t.lane && q.tier === 0 && q.dead);
      if (t.type === 'core') return this.towers.some(q => q.team === t.team && q.tier === 1 && q.dead); return true;
    }
    foes(u, x, z, r, fn, all) {
      const L = []; for (const t of this.units) { if (t.dead || t.team === u.team || this.untouch(t)) continue; if (!all && (t.type === 'tower' || t.type === 'core')) continue; const q = r + t.r * .8; if (sq(t.x - x) + sq(t.z - z) <= q * q) L.push(t); }
      for (const t of L) fn(t); return L.length;
    }
    pals(u, x, z, r, fn) { for (const t of this.heroes) if (!t.dead && t.team === u.team && sq(t.x - x) + sq(t.z - z) <= r * r) fn(t); }
    cone(u, dx, dz, r, deg, fn) { const c = Math.cos(deg / 2 * Math.PI / 180); this.foes(u, u.x, u.z, r, t => { const x = t.x - u.x, z = t.z - u.z, l = Math.hypot(x, z) || 1; if (l < 1.6 || (x * dx + z * dz) / l >= c - .3 / l) fn(t); }); }

    /* Урон и лечение */
    deal(src, t, amt, kind, o) {
      o = o || {}; if (!t || t.dead || this.over || this.untouch(t)) return 0;
      if (t.type === 'tower' || t.type === 'core') { if (!this.open(t)) return 0; let near = false; for (const c of this.units) if (!c.dead && c.type === 'creep' && c.team !== t.team && dist(c, t) < 14) { near = true; break; } if (!near) amt *= .3; if (src && src.type === 'hero') amt *= .85; if (src && src.type === 'creep') amt *= 1.35; if (this.small) amt *= 1 + Math.max(0, this.t - 210) / 110 + Math.max(0, this.t - 540) / 40; }
      if (src && src.dmgp) amt *= 1 + src.dmgp; if (src && src.hero === 'kopach' && t.hp < t.maxhp * .5) amt *= 1.14; if (src && src.hero === 'shchuka' && t.type === 'hero' && t.hp < t.maxhp * .4) amt *= 1.15;
      if (src && src.type === 'hero' && t.type === 'boss') amt *= .9; if (src && src.beat > this.t) amt *= 1.15; if (t.crew) amt *= 1 - .03 * t.crew; if (src && src.type === 'hero' && t.type === 'hero' && ((t.tie && t.tie.id !== src.id) || (src.tie && src.tie.id !== t.id))) amt *= .5;
      let res = kind === 'p' ? t.arm : kind === 'm' ? t.mr : 0; if (src) res *= 1 - (kind === 'p' ? src.pen : src.mpen);
      amt *= 100 / (100 + Math.max(0, res)); if (this.is(t, 'soft')) amt *= .8; amt *= .96 + this.rng() * .08; const full = amt;
      if (t.sh.length) for (const s of t.sh) { const k = Math.min(s.v, amt); s.v -= k; amt -= k; if (amt <= 0) break; }
      t.hp -= amt; if (t.type === 'hero') t.took += full; t.lastHit = this.t; t.lastSrc = src ? src.id : 0;
      this.ev.push({ e: 'hit', u: t.id, src: src ? src.id : 0, amt: full, kind, crit: o.crit, skill: o.skill, dot: o.dot });
      if (src) {
        if (src.type === 'hero') {
          src.lastDeal = this.t; if (t.type === 'hero') { src.dmgDone += full; t.hurtBy.set(src.id, this.t); src.aggro = this.t; src.aggroOn = t.team; }
          if (o.skill && !o.dot) { if (src.hero === 'bankaya' && t.type === 'hero' && this.t >= (src.feeT || 0)) this.fee(src, t); if (this.has(src, 'chime')) this.slow(t, .15, 1); if (src.hero === 'luchina' && t.type === 'hero' && !o.burn) t.burn = { t: 3, src, dps: t.maxhp * .05 / 3 }; }
        }
        if (t.type === 'mob' || t.type === 'boss') { t.anger = this.t; if (!t.tgt || this.byId.get(t.tgt) == null) t.tgt = src.id; }
      }
      if (t.type === 'hero' && t.recall) this.stopRecall(t);
      if (t.hp <= 0) this.kill(t, src); return full;
    }
    heal(src, t, v) { if (t.dead) return; v *= 1 + (src && src.hpow || 0); const k = Math.min(v, t.maxhp - t.hp); if (k <= 0) return; t.hp += k; if (src && src.healDone != null) src.healDone += k; if (k > 8) this.ev.push({ e: 'heal', u: t.id, amt: k }); }
    kill(t, src) {
      t.hp = 0; t.dead = true; t.deadAt = this.t; t.dash = null; t.casting = null; t.st = []; t.sh = []; t.burn = null; t.hexed = null; t.path = null; t.order = null; if (t.tie) { const o = this.byId.get(t.tie.id); t.tie = null; if (o && !o.dead && o.hero === 'zagrebnaya') this.heal(o, o, o.maxhp * .2); }
      this.say('die', { u: t.id, src: src ? src.id : 0 });
      if (t.type === 'hero') return this.heroDown(t, src);
      const foe = t.team === 2 ? null : 1 - t.team;
      if (t.type === 'creep') {
        const c = CREEP[t.kind], near = this.heroes.filter(h => h.team === foe && !h.dead && dist(h, t) < 15), g = c.gold * (1 + this.t / 1500);
        const last = src && src.type === 'hero' ? src : null; if (last) { last.cs++; this.gold(last, g, t); }
        near.forEach(h => { if (h !== last) this.gold(h, g * .5 / Math.max(1, near.length - .4)); this.xp(h, c.xp * [0, 1, .68, .52, .42, .36][Math.min(5, near.length)]); });
      } else if (t.type === 'mob') {
        const m = MOB[t.kind], C = this.camps[t.camp]; if (--C.live <= 0) C.t = m.back;
        if (src && src.type === 'hero') { const k = 1 + this.t / 900; src.cs++; this.gold(src, m.gold * k, t); this.xp(src, m.xp * k); this.heroes.forEach(h => { if (h !== src && h.team === src.team && !h.dead && dist(h, t) < 12) this.xp(h, m.xp * .5 * k); });
          if (t.kind === 'toad') this.buff(src, 'fireflies', 70, { cdr: .15 }); if (t.kind === 'snag') this.buff(src, 'resin', 70, { atkp: .06 });
          if (t.kind === 'strider') this.heroes.forEach(h => { if (h.team === src.team && !h.dead) this.buff(h, 'strider', 12, { ms: .22 }); }); this.heal(src, src, src.maxhp * .04); }
      } else if (t.type === 'boss') {
        const team = src ? src.team : 0; this.boss = null; this.blessed[team] = this.t + 80; this.heroes.forEach(h => { if (h.team === team) { this.gold(h, 180); this.xp(h, 160); if (!h.dead) this.buff(h, 'catfish', 80, { dmgp: .16, ms: .06 }); } }); this.say('bossdown', { team });
      } else if (t.type === 'tower') {
        this.towersDown[t.team]++; this.heroes.forEach(h => { if (h.team === foe) this.gold(h, t.tier ? 170 : 140, h.player ? h : null); }); if (src && src.type === 'hero') this.gold(src, 90); this.say('tower', { u: t.id, team: t.team, lane: t.lane, tier: t.tier });
      } else if (t.type === 'core') { this.over = { win: foe, t: this.t }; this.say('end', { win: foe, x: t.x, z: t.z }); }
    }
    heroDown(t, src) {
      t.d++; const st = t.streak; t.streak = 0; let k = src && src.type === 'hero' ? src : null;
      const as = []; t.hurtBy.forEach((w, id) => { if (this.t - w < 9) { const h = this.byId.get(id); if (h && h.team !== t.team) as.push(h); } }); if (!k && as.length) { let b = -1; as.forEach(h => { if (t.hurtBy.get(h.id) > b) { b = t.hurtBy.get(h.id); k = h; } }); }
      t.hurtBy.clear(); t.buffs = {}; this.recalc(t); t.respawn = Math.min(42, 5 + t.lvl * 1.5 + this.t / 60) * (this.small ? .6 : 1); if (t.dummy) t.respawn = 2.5; t.respD = t.respawn; const foe = 1 - t.team; this.score[foe]++; if (this.mode === 'duel' && this.score[foe] >= 3 && !this.over) { this.over = { win: foe, t: this.t }; this.say('end', { win: foe, x: this.cores[t.team].x, z: this.cores[t.team].z, duel: 1 }); }
      if (k) {
        k.k++; k.streak++; const bounty = 200 + Math.min(5, st) * 60 + t.lvl * 6; this.gold(k, bounty, t); this.xp(k, 70 + t.lvl * 24); if (this.t - (k.lastKill || -99) < 9) k.multi = (k.multi || 1) + 1; else k.multi = 1; k.lastKill = this.t;
      }
      const helpers = as.filter(h => h !== k); helpers.forEach(h => { h.a++; this.gold(h, 110 / Math.max(1, helpers.length * .6), h.player ? t : null); this.xp(h, 50 + t.lvl * 14); });
      this.heroes.forEach(h => { if (h.team === foe && !h.dead && h.hero === 'mol' && (h === k || as.includes(h))) { h.cds[0] = 0; h.cds[2] *= .6; } });
      this.say('kill', { v: t.id, k: k ? k.id : 0, as: helpers.map(h => h.id), multi: k ? k.multi : 0, streak: k ? k.streak : 0, ended: st >= 3, first: !this.first }); this.first = true;
      if ([0, 1].some(x => x === t.team && this.heroes.every(h => h.team !== x || h.dead))) this.say('wipe', { team: t.team });
    }
    gold(u, g, at) { if (u.bot && u.team === 1) g *= [.8, 1, 1.18][this.diff]; u.gold += g; u.worth += g; if (at && u.player) this.say('gold', { amt: g, x: at.x, z: at.z }); }
    xp(u, v) { if (u.lvl >= MAXL) return; u.xp += v; while (u.lvl < MAXL && u.xp >= need(u.lvl)) { u.xp -= need(u.lvl); u.lvl++; const h = u.hp, m = u.maxhp; this.recalc(u); if (!u.dead) { u.hp = Math.min(u.maxhp, h + (u.maxhp - m) + u.maxhp * .06); } this.say('level', { u: u.id, lvl: u.lvl }); } }

    /* Снаряды и области */
    proj(o) { const p = Object.assign({ id: this.nid++, x: o.src.x, z: o.src.z, tr: 0, seen: new Set(), rad: .5, team: o.src.team }, o); if (p.target) { const l = dist(p, p.target) || 1; p.dx = (p.target.x - p.x) / l; p.dz = (p.target.z - p.z) / l; } p.px = p.x; p.pz = p.z; this.projs.push(p); return p; }
    zone(o) { const q = Object.assign({ id: this.nid++, t: 0, life: o.delay || 1, team: o.src.team, nt: 0 }, o); this.zones.push(q); return q; }
    line(o) { const q = Object.assign({ id: this.nid++, t: 0, team: o.src.team }, o); this.lines.push(q); return q; }
    dash(u, dx, dz, d, sp, o) { u.dash = Object.assign({ dx, dz, left: d, d, sp, seen: new Set() }, o || {}); u.path = null; u.wind = 0; u.dir = Math.atan2(dx, dz); }
    pull(t, x, z, sp) { if (t.type === 'boss' || t.type === 'tower' || t.type === 'core' || (t.dash && t.dash.tough)) return; const l = Math.hypot(x - t.x, z - t.z); if (l < .3) return; t.dash = { dx: (x - t.x) / l, dz: (z - t.z) / l, left: l, d: l, sp, seen: new Set(), pull: 1 }; t.path = null; }
    face(u, t) { u.dir = Math.atan2(t.x - u.x, t.z - u.z); }

    /* Приказы */
    moveTo(u, x, z) {
      const g = u.goal; if (g && u.path && Math.hypot(g[0] - x, g[1] - z) < 1.2 && this.t - u.goalT < 2.5) return;
      u.goal = [x, z]; u.goalT = this.t + this.rng() * .5; u.path = M.path(u.x, u.z, x, z); u.order = null;
    }
    attackCmd(u, t) { u.order = { t: t.id, at: this.t }; }
    stop(u) { u.path = null; u.order = null; u.goal = null; }
    startRecall(u) { if (u.recall || u.dead || dist(u, { x: M.SPRING[u.team][0], z: 0 }) < 8) return; this.stop(u); u.recall = 6; this.say('recall', { u: u.id, on: 1 }); }
    stopRecall(u) { if (!u.recall) return; u.recall = 0; this.say('recall', { u: u.id, on: 0 }); }
    blink(u, dx, dz) { if (u.dead || u.blinkCd > 0 || this.is(u, 'stun') || this.is(u, 'gone')) return false; if (!dx && !dz) { dx = Math.sin(u.dir); dz = Math.cos(u.dir); } this.stopRecall(u); const x0 = u.x, z0 = u.z; let d = 6.5; const o = { x: u.x + dx * d, z: u.z + dz * d }; if (M.f(o.x, o.z) > 1.6) { while (d > 0 && M.f(u.x + dx * d, u.z + dz * d) > -.6) d -= .4; o.x = u.x + dx * d; o.z = u.z + dz * d; } M.clampWalk(o, .6); u.x = u.px = o.x; u.z = u.pz = o.z; u.path = null; u.dir = Math.atan2(dx, dz); this.fx('blink', { x: x0, z: z0, tx: u.x, tz: u.z, team: u.team }); return true; }
    castSpell(u, a) { const Z = DB.spells[u.spell]; if (!Z || u.dead || u.blinkCd > 0 || this.over || this.is(u, 'gone') || this.is(u, 'air') || (!Z.free && this.is(u, 'stun'))) return false; this.stopRecall(u); if (!Z.cast(this, u, a || {})) return false; u.blinkCd = Z.cd * (this.mode === 'train' ? .1 : 1); this.say('spell', { u: u.id, id: u.spell }); return true; }
    ready(u, i) { const sk = u.def.skills[i], r = DB.skillRank(u, i); return r > 0 && u.cds[i] <= 0 && u.mp >= sk.mp && !u.dead && !u.casting && !this.is(u, 'stun') && !this.is(u, 'gone') && !this.is(u, 'air') && !(u.dash && u.dash.pull); }
    /* a: {dx,dz} направление, {x,z} точка, {t} цель. Без прицела наводится сама. */
    cast(u, i, a) {
      if (!this.ready(u, i) || this.over) return false; const sk = u.def.skills[i], r = DB.skillRank(u, i); a = Object.assign({}, a); if (this.is(u, 'root') && (sk.ai === 'dashin' || sk.ai === 'kite' || sk.ai === 'engage')) return false;
      if (sk.only) { const ok = t => t && t.type === sk.only && this.canTarget(u, t) && dist(u, t) < sk.range + 1.5; if (!ok(a.t)) { a.t = null; for (const h of this.heroes) if (ok(h) && (!a.t || dist(u, h) < dist(u, a.t))) a.t = h; if (!a.t) return false; } }
      if (sk.aim === 'unit') { if (!this.canTarget(u, a.t) || dist(u, a.t) > sk.range + 1.5) a.t = this.autoTarget(u, sk.range + 1, a); if (!a.t || a.t.type === 'tower' || a.t.type === 'core') return false; a.dx = a.t.x - u.x; a.dz = a.t.z - u.z; }
      if (a.t && a.dx == null) { a.dx = a.t.x - u.x; a.dz = a.t.z - u.z; a.x = a.t.x; a.z = a.t.z; }
      if (a.x != null && a.dx == null) { a.dx = a.x - u.x; a.dz = a.z - u.z; } if (a.dx == null) { a.dx = Math.sin(u.dir); a.dz = Math.cos(u.dir); }
      const l = Math.hypot(a.dx, a.dz); if (l < .01) { a.dx = Math.sin(u.dir); a.dz = Math.cos(u.dir); } else { a.dx /= l; a.dz /= l; }
      if (sk.aim === 'point') { if (a.x == null) { a.x = u.x + a.dx * sk.range * .7; a.z = u.z + a.dz * sk.range * .7; } const d = Math.hypot(a.x - u.x, a.z - u.z); if (d > sk.range) { a.x = u.x + (a.x - u.x) / d * sk.range; a.z = u.z + (a.z - u.z) / d * sk.range; } }
      u.mp -= sk.mp; u.cds[i] = sk.cd[Math.min(r, sk.cd.length) - 1] * (1 - u.cdr) * (this.mode === 'train' && u.player ? .15 : 1); this.stopRecall(u); u.wind = 0; if (sk.aim !== 'self') u.dir = Math.atan2(a.dx, a.dz);
      this.say('cast', { u: u.id, i, dx: a.dx, dz: a.dz, ct: sk.ct }); u.reveal = this.t + 1;
      const go = () => { sk.cast(this, u, a, r); if (u.hero === 'zhernov' || u.hero === 'sych') u.empower = 1; if (u.hero === 'pryaha') { let b = null; this.pals(u, u.x, u.z, 9, t => { if (t.hp < t.maxhp && (!b || t.hp / t.maxhp < b.hp / b.maxhp)) b = t; }); if (b) { this.shield(b, 35 + 9 * u.lvl + .15 * u.ap, 3); this.fx('shield', { u: b.id, c: 'pink', t: 3 }); if (b !== u) this.fx('knot', { x: u.x, z: u.z, tx: b.x, tz: b.z }); } } };
      if (sk.ct > 0) u.casting = { t: sk.ct, go }; else go(); return true;
    }
    autoTarget(u, range, hint) {
      let best = null, bs = 1e9; for (const t of this.units) {
        if (!this.canTarget(u, t)) continue; const d = dist(u, t) - t.r; if (d > range) continue;
        let s = d; if (t.type === 'hero') s -= 30 - 12 * (1 - t.hp / t.maxhp) * -1; else if (t.type === 'creep') s += 0 + (t.hp / t.maxhp) * 3; else if (t.type === 'tower' || t.type === 'core') s += 14; else if (t.type === 'boss') s += 2; else s += 3;
        if (hint && hint.dx != null) { const l = Math.hypot(hint.dx, hint.dz) || 1, q = ((t.x - u.x) * hint.dx + (t.z - u.z) * hint.dz) / l / (dist(u, t) || 1); s += (1 - q) * 25; } if (s < bs) { bs = s; best = t; }
      } return best;
    }

    /* Такт */
    step() {
      const dt = TICK; if (this.over) { this.t += dt; for (const u of this.units) { u.px = u.x; u.pz = u.z; } this.moveProjs(dt); return; } this.t += dt;
      for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].t <= this.t) { const q = this.timers[i]; this.timers.splice(i, 1); q.fn(); }
      this.world(dt); if ((this.visT -= dt) <= 0) { this.visT = .15; this.vision(); }
      for (const u of this.units) { u.px = u.x; u.pz = u.z; if (u.warp) { u.warp = 0; } }
      const L = this.units; for (let i = 0; i < L.length; i++) this.unit(L[i], dt);
      this.separate(); this.ties(); this.moveProjs(dt); this.moveZones(dt);
      if (this.units.some(u => u.dead && u.type !== 'hero' && this.t - u.deadAt > 1.5 && u.type !== 'tower' && u.type !== 'core')) { for (const u of this.units) if (u.dead && u.type !== 'hero' && u.type !== 'tower' && u.type !== 'core' && this.t - u.deadAt > 1.5) this.byId.delete(u.id); this.units = this.units.filter(u => this.byId.has(u.id)); }
    }
    world(dt) {
      if ((this.waveT -= dt) <= 0) { this.waveT = this.small ? 19 : 25; this.wave++; const big = this.wave % 3 === 0; for (const l of this.lanes) for (const team of [0, 1]) { const bl = this.blessed[team] > this.t; const kinds = ['oar', 'oar', 'oar', 'sling'].concat(big ? ['raft'] : [], this.t > 480 ? ['sling'] : []); kinds.forEach((k, i) => this.later(i * .75, () => this.creep(k, team, l, bl))); } if (this.wave === 1) this.say('wave'); }
      for (const c of this.camps) if (c.live <= 0 && (c.t -= dt) <= 0) { const m = MOB[c.k], g = 1 + this.t / 700; c.live = m.n; for (let i = 0; i < m.n; i++) { const a = i / m.n * 6.283 + .5, rr = m.n > 1 ? 1.5 : 0; const u = this.add({ type: 'mob', kind: c.k, team: 2, x: c.x + Math.cos(a) * rr, z: c.z + Math.sin(a) * rr, hp: Math.round(m.hp * g), atk: m.atk * g, arm: m.arm, mr: m.arm * .6, range: m.range, as: m.as, ms: 6, r: m.r, camp: c.i, name: m.name }); u.home = [u.x, u.z]; u.dir = c.side === 0 ? Math.PI / 2 : c.side === 1 ? -Math.PI / 2 : 0; u.vis = [false, false]; } }
      const T = this.tide; if ((T.t -= dt) <= 0) { T.high = !T.high; T.t = T.high ? 32 : 65; if (T.high) T.n++; this.say('tide', { high: T.high }); if (T.high && T.n >= 2 && !this.boss && !this.small && this.mode !== 'train') { const k = 1 + this.t / 420, B = M.BOSS; this.boss = this.add({ type: 'boss', kind: 'catfish', team: 2, x: B.x, z: B.z, hp: Math.round(3600 * k), atk: 120 * k, arm: 30, mr: 25, range: 4.6, as: .6, ms: 0, r: 2.6, name: 'Старый Сом' }); this.boss.home = [B.x, B.z]; this.boss.dir = 0; this.bossN++; this.say('boss', { x: B.x, z: B.z }); } }
      if (this.boss && !T.high && this.t - (this.boss.anger || -99) > 5) { const b = this.boss; this.boss = null; b.dead = true; b.deadAt = this.t; b.sank = 1; this.say('bosssink', { x: b.x, z: b.z }); }
      if ((this.goldT -= dt) <= 0) { this.goldT = 1; if (this.t > 8) for (const h of this.heroes) { this.gold(h, 3.6); this.xp(h, 1.6); } }
      for (const i of [0, 1]) if (this.cmds[i] && this.t > this.cmds[i].until) this.cmds[i] = null;
      // Быстрые режимы не тянутся: с девятой минуты колокола трескаются сами, у отстающего быстрее
      if (this.small && this.mode !== 'train' && this.t > 540 && !this.over) {
        if (!this.crack) { this.crack = 1; this.say('crack'); }
        for (const team of [0, 1]) { const c = this.cores[team], lag = Math.max(0, this.score[1 - team] - this.score[team]), lost = this.towers.filter(t => t.team === team && t.dead).length; c.hp -= c.maxhp * dt * (.0045 + .0006 * Math.min(5, lag) + .001 * lost); }
        const c = this.cores.slice().sort((a, b) => a.hp - b.hp)[0]; if (c.hp <= 0 && !c.dead) { c.hp = 0; this.kill(c, null); }
      }
    }
    creep(k, team, lane, bl) { if (this.over) return; const c = CREEP[k], g = 1 + this.t / 520, p = M.laneAt(lane, team, 4); const u = this.add({ type: 'creep', kind: k, team, lane, x: p[0] + (this.rng() - .5), z: p[1] + (this.rng() - .5), hp: Math.round(c.hp * g * (bl ? 1.35 : 1)), atk: c.atk * g * (bl ? 1.3 : 1), arm: c.arm, mr: 0, range: c.range, as: c.as, ms: 5.6, r: c.r, missile: c.missile, bless: bl, off: (this.rng() - .5) * 3.4 }); u.vis = [team === 0, team === 1]; u.lt = 4; }
    vision() {
      const U = this.units; for (const u of U) u.reed = u.dead ? -1 : M.reedAt(u.x, u.z);
      for (const u of U) {
        if (u.type === 'tower' || u.type === 'core') { u.vis = [true, true]; continue; } const v = [u.team === 0, u.team === 1]; const inv = this.is(u, 'invis');
        for (let team = 0; team < 2; team++) { if (v[team]) continue; if (u.reveal > this.t && u.type === 'hero' && !inv) { for (const q of U) if (q.team === team && !q.dead && dist(q, u) < 16) { v[team] = true; break; } if (v[team]) continue; }
          for (const q of U) { if (q.team !== team || (q.dead && q.type !== 'x')) continue; const d = sq(q.x - u.x) + sq(q.z - u.z), s = q.type === 'hero' ? 19 : q.type === 'creep' ? 13 : 15; if (d > s * s) continue; if (inv) { if (d < 5) { v[team] = true; break; } continue; } if (u.reed >= 0 && u.type === 'hero' && q.reed !== u.reed && d > 9) continue; v[team] = true; break; } }
        u.vis = v;
      }
    }
    unit(u, dt) {
      if (u.dead) { if (u.type === 'hero' && (u.respawn -= dt) <= 0) { const s = u.home0 || M.SPRING[u.team]; u.dead = false; u.x = u.px = s[0]; u.z = u.pz = s[1] + (u.home0 ? 0 : (this.rng() - .5) * 5); u.hp = u.maxhp; u.mp = u.maxmp; u.st = []; u.path = null; u.order = null; u.dir = u.team ? -Math.PI / 2 : Math.PI / 2; this.say('spawn', { u: u.id }); } return; }
      for (let i = u.st.length - 1; i >= 0; i--) if ((u.st[i].t -= dt) <= 0) u.st.splice(i, 1);
      if (u.sh.length) { for (let i = u.sh.length - 1; i >= 0; i--) if ((u.sh[i].t -= dt) <= 0 || u.sh[i].v <= 0) u.sh.splice(i, 1); }
      if (u.up > 0) u.up -= dt; if (u.acd > 0) u.acd -= dt;
      if (u.burn) { u.burn.t -= dt; u.burn.n = (u.burn.n || 0) + dt; if (u.burn.n >= .5) { const b = u.burn; b.n = 0; this.deal(b.src, u, b.dps * .5, 'm', { dot: 1, skill: 1, burn: 1 }); if (u.dead) return; } if (u.burn && u.burn.t <= 0) u.burn = null; }
      if (u.hexed) { const b = u.hexed; b.t -= dt; b.n = (b.n || 0) + dt; if (b.n >= .5) { b.n = 0; this.deal(b.src, u, b.dps * .5, 't', { dot: 1 }); if (u.dead) return; } if (u.hexed && b.t <= 0) u.hexed = null; }
      if (u.type === 'hero') this.heroTick(u, dt); if (u.type === 'tower' || u.type === 'core') return this.towerTick(u, dt);
      if (u.dash) { this.dashTick(u, dt); return; }
      if (u.bot && u.spell === 'wash' && u.blinkCd <= 0) { const q = this.is(u, 'stun') || this.is(u, 'root'); if (q && q.t > .5 && u.hp < u.maxhp * .7 && this.rng() < .04) this.castSpell(u); }
      if (this.is(u, 'stun') || this.is(u, 'gone') || this.is(u, 'air')) return;
      if (u.casting) { if ((u.casting.t -= dt) <= 0) { const g = u.casting.go; u.casting = null; g(); } return; }
      if (u.wind > 0) { const t = this.byId.get(u.windT); if (!t || t.dead || this.untouch(t)) { u.wind = 0; u.acd = Math.min(u.acd, .1); } else { this.face(u, t); if ((u.wind -= dt) <= 0) { u.wind = 0; this.strike(u, t); } return; } }
      if (u.type === 'creep') return this.creepTick(u, dt); if (u.type === 'mob' || u.type === 'boss') return this.mobTick(u, dt);
      if (u.dummy) { if (this.t - u.lastHit > 3) u.hp = Math.min(u.maxhp, u.hp + u.maxhp * .5 * dt); if (dist(u, { x: u.home0[0], z: u.home0[1] }) > 1.5 && this.t - u.lastHit > 2) { const h = u.home0, d = Math.hypot(h[0] - u.x, h[1] - u.z); this.walk(u, (h[0] - u.x) / d, (h[1] - u.z) / d, dt); } return; }
      if (u.bot) DB.bot(this, u, dt); else this.playerTick(u, dt);
    }
    heroTick(u, dt) {
      const sp = M.SPRING[u.team], home = Math.hypot(u.x - sp[0], u.z - sp[1]) < 8.5; for (let i = 0; i < 3; i++) if (u.cds[i] > 0) u.cds[i] -= dt; if (u.blinkCd > 0) u.blinkCd -= dt;
      for (const k in u.buffs) if ((u.buffs[k].t -= dt) <= 0) { delete u.buffs[k]; this.recalc(u); }
      const ooc = this.t - u.lastHit > 5 && this.t - u.lastDeal > 5; let hr = 3 + u.lvl * .7 + (ooc ? u.maxhp * .006 : 0); if (this.has(u, 'oak') && ooc) hr += u.maxhp * .015; let mr = 5 + u.lvl * .8 + u.maxmp * .006 + (u.buffs.fireflies ? 14 : 0); if (home) { hr += u.maxhp * .16; mr += u.maxmp * .2; }
      u.hp = Math.min(u.maxhp, u.hp + hr * dt); u.mp = Math.min(u.maxmp, u.mp + mr * dt); u.home = home;
      if (u.hero === 'lipa') { u.aura = (u.aura || 0) + dt; if (u.aura > 1) { u.aura = 0; this.pals(u, u.x, u.z, 7.5, t => { t.hp = Math.min(t.maxhp, t.hp + (6 + u.lvl * 1.6 + u.ap * .05)); }); } }
      if (u.hero === 'guslyar') { u.aura = (u.aura || 0) + dt; if (u.aura > 1) { u.aura = 0; this.pals(u, u.x, u.z, 8, t => { t.mp = Math.min(t.maxmp, t.mp + 3 + u.lvl * .6); if (t !== u) this.buff(t, 'choir', 1.5, { ms: .05 }, 1); }); } }
      if (u.hero === 'zagrebnaya') { u.aura = (u.aura || 0) + dt; if (u.aura > .5) { u.aura = 0; let k = 0; for (const c of this.units) if (c.type === 'creep' && !c.dead && c.team === u.team && dist(c, u) < 9) { c.beat = this.t + .8; k++; } u.crew = Math.min(4, k); } }
      if (u.hero === 'volchok' && u.vst && !u.buffs.windup) u.vst = 0;
      if (this.mode === 'train' && u.player) { u.gold = Math.max(u.gold, 50000); u.mp = u.maxmp; }
      if (u.hero === 'kesson' && !(u.helm > 0) && !u.helmOn) u.helmOn = true; if (u.helm > 0) u.helm -= dt;
      if (u.recall) { if ((u.recall -= dt) <= 0) { u.recall = 0; u.x = u.px = sp[0]; u.z = u.pz = sp[1]; u.warp = 1; this.say('recalled', { u: u.id }); } }
      if (u.bot || u.auto) { const n = this.nextItem(u); if (n && u.gold >= DB.items[n].cost) this.buy(u, n); }
    }
    speed(u) { let m = u.ms; if (u.beat > this.t) m *= 1.1; const s = this.is(u, 'slow'); if (s) m *= 1 - Math.min(.7, s.v); if (u.type === 'hero') { const wet = (this.tide.high || u.hero === 'shchuka') && M.inRiver(u.x, u.z); if (wet && this.tide.high) m *= 1.25; if (wet && u.hero === 'shchuka') m *= 1.12; if (this.t - u.lastHit > 5 && this.t - u.lastDeal > 5) m *= 1.06; } return m; }
    walk(u, dx, dz, dt, k) { const v = this.speed(u) * (k || 1) * dt; u.x += dx * v; u.z += dz * v; const a = Math.atan2(dx, dz); let d = a - u.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); u.dir += d * Math.min(1, dt * 14); M.clampWalk(u, u.type === 'hero' ? .55 : .4); u.moving = this.t; }
    follow(u, dt) { if (!u.path || !u.path.length) return false; if (this.is(u, 'root')) return true; let p = u.path[0]; let d = Math.hypot(p[0] - u.x, p[1] - u.z); while (d < .5) { u.path.shift(); if (!u.path.length) { u.path = null; return false; } p = u.path[0]; d = Math.hypot(p[0] - u.x, p[1] - u.z); } this.walk(u, (p[0] - u.x) / d, (p[1] - u.z) / d, dt); return true; }
    inRange(u, t, e) { return dist(u, t) <= u.range + t.r * .8 + (e || 0); }
    tryHit(u, t) { if (u.acd > 0 || !this.inRange(u, t, .2)) return false; this.stopRecall(u); u.acd = 1 / u.as; u.wind = Math.min(.26, .3 / u.as); u.windT = t.id; this.face(u, t); this.say('aa', { u: u.id, t: t.id, d: u.wind }); if (u.type === 'hero') u.reveal = this.t + 1.2; return true; }
    chase(u, t, dt) { if (this.inRange(u, t)) { u.path = null; if (u.acd <= 0) this.tryHit(u, t); else this.face(u, t); return; } if (this.is(u, 'root')) return; if (M.los(u.x, u.z, t.x, t.z, .6)) { const d = dist(u, t); u.path = null; this.walk(u, (t.x - u.x) / d, (t.z - u.z) / d, dt); } else { if (!u.path || this.t > (u.rep || 0)) { u.path = M.path(u.x, u.z, t.x, t.z); u.rep = this.t + .6; } this.follow(u, dt); } }
    strike(u, t) {
      if (u.missile) { const range = 1; this.proj({ src: u, target: t, speed: u.type === 'tower' || u.type === 'core' ? 26 : u.type === 'hero' ? 30 : 18, vis: u.missile, hit: () => { this.land(u, t); return range; } }); if (u.buffs && u.buffs.multi) { let k = 0; this.foes(u, t.x, t.z, 5.5, q => { if (q !== t && k < 2) { k++; this.proj({ src: u, target: q, speed: 30, vis: u.missile, hit: () => { this.deal(u, q, u.atk * .7, 'p', {}); return true; } }); } }); } } else this.land(u, t);
    }
    land(u, t) { // попадание обычной атаки
      if (t.dead) return; if (t.hero === 'arsentor') this.rod(t); if (t.hero === 'kesson' && t.helmOn && u.type === 'hero') { t.helmOn = false; t.helm = 9; this.fx('block', { u: t.id }); return; }
      let a = u.atk, crit = false; if (u.type !== 'hero') { this.deal(u, t, a, 'p', { aa: 1 }); if (t.hero === 'samovar' && !u.missile) this.deal(t, u, 10 + t.lvl * 3, 'm', {}); if (t.hero === 'sugrob' && !u.missile) this.slow(u, .18, 1.2); return; } u.nAtk++;
      if (u.crit && this.rng() < u.crit) { a *= 1.8; crit = true; }
      if (u.hero === 'kochet' && u.nAtk % 3 === 0) { a *= 1.4; this.heal(u, u, u.maxhp * .04); this.fx('slash', { x: t.x, z: t.z, c: 'red' }); }
      if (u.hero === 'mol' && u.fresh) { a *= 1.7; crit = true; u.fresh = false; this.fx('slash', { x: t.x, z: t.z, c: 'violet' }); }
      if (u.hero === 'ostroga') { if (u.stackT === t.id) u.stack = Math.min(5, u.stack + 1); else { u.stackT = t.id; u.stack = 0; } a *= 1 + u.stack * .04; }
      if (u.hero === 'tuman' && (u.crackN = (u.crackN || 0) + 1) >= (u.buffs.stove ? 2 : 3)) { u.crackN = 0; const x = t.x, z = t.z, v = 24 + u.lvl * 6.5 + u.atk * .26; this.fx('crack', { x, z, r: 2.6 }); this.later(.4, () => { let k = 0; this.fx('erupt', { x, z, r: 2.6 }); this.foes(u, x, z, 2.6, q => { k++; this.deal(u, q, v, 'p', {}); }); if (k) this.heal(u, u, 14 + u.lvl * 4.5); }); }
      if (u.hero === 'volchok') { u.vst = Math.min(5, (u.vst || 0) + 1); this.buff(u, 'windup', 2.6, { asp: .06 * u.vst }, 1); }
      if (u.hero === 'pasechnik' && u.nAtk % 3 === 0) { this.deal(u, t, 26 + u.lvl * 7 + u.ap * .3, 'm', {}); this.slow(t, .2, 1); this.fx('sting', { x: t.x, z: t.z }); }
      if (u.hero === 'shutiha' && u.nAtk % 4 === 0) { this.fx('salute', { x: t.x, z: t.z, r: 2.8 }); this.foes(u, t.x, t.z, 2.8, q => { if (q !== t) this.deal(u, q, u.atk * .55, 'p', {}); }); }
      if (t.hero === 'sugrob' && !u.missile) this.slow(u, .18, 1.2);
      if (u.hero === 'pustelga' && u.nAtk % 5 === 0) this.buff(u, 'gust', 2, { ms: .25 });
      const d = this.deal(u, t, a, 'p', { aa: 1, crit }); if (u.empower) { const e = u.empower; u.empower = 0; if (e > 1) this.deal(u, t, e, 'p', {}); else if (u.hero === 'zhernov') this.deal(u, t, u.maxhp * .04, 'p', {}); else this.deal(u, t, 50 + u.lvl * 8 + u.ap * .35, 'm', {}); this.fx('ping', { x: t.x, z: t.z }); }
      if (u.buffs.resin && t.type !== 'tower' && t.type !== 'core') { this.slow(t, .12, 1); this.deal(u, t, 14 + u.lvl * 4, 't', { dot: 1 }); }
      if (u.ls) this.heal(u, u, d * u.ls); if (this.has(u, 'thunder') && u.nAtk % 4 === 0) { let k = 0; const pts = [[t.x, t.z]]; this.foes(u, t.x, t.z, 6, q => { if (q !== t && k < 3) { k++; pts.push([q.x, q.z]); this.deal(u, q, 60 + u.atk * .3, 'm', {}); } }); this.fx('zap', { pts }); }
      if (this.has(t, 'tile')) this.deal(t, u, d * .18, 'm', { dot: 1 }); if (t.hero === 'samovar' && !u.missile) this.deal(t, u, 10 + t.lvl * 3, 'm', { dot: 1 });
    }
    /* Громоотвод: пятый удар по АрсенТОРу возвращается громом */
    rod(t) { if (this.t < (t.rodT || 0) || (t.rod = (t.rod || 0) + 1) < 5) return; t.rod = 0; t.rodT = this.t + 3; const v = 34 + t.lvl * 8 + t.maxhp * .012; this.fx('rod', { u: t.id, x: t.x, z: t.z, r: 3.8 }); this.foes(t, t.x, t.z, 3.8, q => { this.deal(t, q, v, 'm', { dot: 1 }); this.slow(q, .25, 1); }); }
    /* Процент: золото БанкАе и ближайшему союзнику за попадание по герою */
    fee(u, t) { u.feeT = this.t + 2; let b = null, bd = 144; for (const h of this.heroes) if (h !== u && !h.dead && h.team === u.team) { const d = sq(h.x - u.x) + sq(h.z - u.z); if (d < bd) { bd = d; b = h; } } this.gold(u, 8, t); if (b) this.gold(b, 8, t); this.fx('fee', { x: t.x, z: t.z, u: u.id, to: b ? b.id : 0 }); }
    playerTick(u, dt) {
      const I = u.input, mv = Math.hypot(I.mx, I.mz); if (this.t - u.lastDeal > 4 && this.t - u.lastHit > 4) u.fresh = true;
      if (mv > .15) { u.path = null; this.stopRecall(u); if (!I.atk) u.order = null; if (I.atk && u.acd <= 0) { const t = this.pickAttack(u, .3); if (t && this.tryHit(u, t)) return; } if (!this.is(u, 'root')) this.walk(u, I.mx / mv, I.mz / mv, dt, Math.min(1, mv)); u.idle = 0; return; }
      if (I.atk) { let t = u.order && this.byId.get(u.order.t); if (!this.canTarget(u, t) || !this.inRange(u, t, 5)) t = this.pickAttack(u, 6); if (t) { this.stopRecall(u); this.attackCmd(u, t); } }
      if (u.order) { const t = this.byId.get(u.order.t); if (this.canTarget(u, t)) { this.chase(u, t, dt); u.idle = 0; return; } u.order = null; }
      if (this.follow(u, dt)) { u.idle = 0; this.stopRecall(u); return; }
      if (u.recall) return; u.idle = (u.idle || 0) + dt; if (u.idle > .35 && u.acd <= 0) { const t = this.pickAttack(u, 0); if (t && t.type !== 'mob' && !(t.type === 'boss')) this.tryHit(u, t); }
    }
    pickAttack(u, extra) { const I = u.input; return this.autoTarget(u, u.range + extra, I.ax != null ? { dx: I.ax, dz: I.az } : null); }
    creepTick(u, dt) {
      if ((u.think = (u.think || 0) - dt) <= 0) {
        u.think = .3 + this.rng() * .1; let b = null, bs = 1e9; for (const t of this.units) { if (t.dead || t.team === u.team || t.team === 2 || !this.canTarget(u, t)) continue; const d = dist(u, t) - t.r; if (d > 9) continue; let s = d; if (t.type === 'hero') s += this.t - (t.aggro || -99) < 1.5 && d < 7 ? -1 : 5; if (t.type === 'tower' || t.type === 'core') s += 2; if (s < bs) { bs = s; b = t; } } u.tgt = b ? b.id : 0;
        const lt = M.laneT(u.lane, u.team, u.x, u.z); u.lt = lt;
      }
      const t = u.tgt && this.byId.get(u.tgt); if (t && this.canTarget(u, t)) return this.chase(u, t, dt);
      if (this.is(u, 'root')) return; const L = M.laneLen[u.lane], a = M.laneAt(u.lane, u.team, Math.min(L, u.lt + 5)), b = M.laneAt(u.lane, u.team, Math.min(L, u.lt + 6)); let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; const gx = a[0] + nx / l * u.off, gz = a[1] + nz / l * u.off, d = Math.hypot(gx - u.x, gz - u.z) || 1; this.walk(u, (gx - u.x) / d, (gz - u.z) / d, dt);
    }
    mobTick(u, dt) {
      const t = u.tgt && this.byId.get(u.tgt), h = u.home, away = Math.hypot(u.x - h[0], u.z - h[1]);
      if (t && !t.dead && !this.untouch(t) && Math.hypot(t.x - h[0], t.z - h[1]) < (u.type === 'boss' ? 11 : 10) && !u.back) {
        if (u.type === 'boss') { u.sw = (u.sw || 4) - dt; if (u.sw <= 0) { u.sw = 6; let far = t; this.zone({ src: u, x: far.x, z: far.z, rad: 3.4, delay: 1, vis: 'geyser', boom: q => { this.deal(u, q, u.atk * 1.5, 'm', { skill: 1 }); this.stun(q, .6, 1); } }); } if (!this.inRange(u, t)) { let b = null, bd = 1e9; for (const q of this.heroes) if (!q.dead && !this.untouch(q)) { const d = dist(u, q); if (d < bd) { bd = d; b = q; } } if (b && bd < 11) u.tgt = b.id; this.face(u, t); return; } }
        return this.chase(u, t, dt);
      }
      u.tgt = 0; if (away > .6 && u.ms) { u.back = true; this.walk(u, (h[0] - u.x) / away, (h[1] - u.z) / away, dt); u.hp = Math.min(u.maxhp, u.hp + u.maxhp * .25 * dt); } else { u.back = false; if (this.t - (u.anger || -99) > 4) u.hp = Math.min(u.maxhp, u.hp + u.maxhp * .1 * dt); }
    }
    towerTick(u, dt) {
      if (u.wind > 0) { const t = this.byId.get(u.windT); if ((u.wind -= dt) <= 0) { u.wind = 0; if (t && !t.dead && !this.untouch(t)) { const hero = t.type === 'hero'; if (hero) u.heat = Math.min(1.6, (u.heat || 0) + .3); else u.heat = 0; const a = u.atk * (1 + (hero ? u.heat : 0)) * (1 + this.t / 1100); this.proj({ src: u, target: t, speed: 27, vis: 'light', hit: () => { this.deal(u, t, t.type === 'creep' ? a * 1.25 : a, t.type === 'creep' ? 't' : 'p', { aa: 1 }); return true; } }); } } return; }
      let t = u.tgt && this.byId.get(u.tgt); const ok = q => q && !q.dead && !this.untouch(q) && q.vis[u.team] && dist(u, q) <= u.range + q.r;
      for (const h of this.heroes) if (h.team !== u.team && ok(h) && this.t - (h.aggro || -99) < 1.2) { const v = this.heroes.some(a => a.team === u.team && !a.dead && dist(a, u) < 14); if (v) { t = h; break; } }
      if (!ok(t)) { t = null; let bs = 1e9; for (const q of this.units) { if (q.team === u.team || q.team === 2 || !ok(q)) continue; const s = dist(u, q) + (q.type === 'hero' ? 40 : 0); if (s < bs) { bs = s; t = q; } } u.heat = 0; } u.tgt = t ? t.id : 0; if (t && u.acd <= 0) { u.acd = 1 / u.as; u.wind = .22; u.windT = t.id; this.say('aa', { u: u.id, t: t.id, d: .22 }); }
      if (!t && this.t - u.lastHit > 12 && u.type === 'core' && !this.crack) u.hp = Math.min(u.maxhp, u.hp + 25 * dt);
    }
    dashTick(u, dt) {
      const d = u.dash, s = Math.min(d.left, d.sp * dt), x0 = u.x, z0 = u.z; u.x += d.dx * s; u.z += d.dz * s; d.left -= s; u.moving = this.t;
      if (M.f(u.x, u.z) > -.5) { const o = { x: u.x, z: u.z }; M.clampWalk(o, .55); const cut = Math.hypot(o.x - u.x, o.z - u.z); u.x = o.x; u.z = o.z; if (cut > .3 && Math.hypot(u.x - x0, u.z - z0) < s * .35) d.left = 0; }
      if (d.hit) this.foes(u, u.x, u.z, d.r || 1.5, t => { if (!d.seen.has(t.id)) { d.seen.add(t.id); d.hit(t); } }); if (d.left <= 0.001 && u.dash === d) { u.dash = null; if (d.end && !u.dead) d.end(); }
    }
    /* Швартовы: двое связаны и не выходят из круга, пока не кончится время или один не упадёт */
    ties() {
      for (const u of this.heroes) { const q = u.tie; if (!q) continue; const o = this.byId.get(q.id); if (u.dead || !o || o.dead || this.t > q.t) { u.tie = null; continue; } const x = u.x - q.x, z = u.z - q.z, l = Math.hypot(x, z); if (l > q.r) { u.x = q.x + x / l * q.r; u.z = q.z + z / l * q.r; if (u.dash) u.dash = null; M.clampWalk(u, .55); } }
    }
    separate() {
      const U = this.units, n = U.length; for (let i = 0; i < n; i++) { const a = U[i]; if (a.dead || a.dash || this.is(a, 'gone')) continue; for (let j = i + 1; j < n; j++) { const b = U[j]; if (b.dead || b.dash) continue; let dx = b.x - a.x; if (dx > 4.5 || dx < -4.5) continue; let dz = b.z - a.z; if (dz > 4.5 || dz < -4.5) continue; const stA = !a.ms || a.type === 'boss', stB = !b.ms || b.type === 'boss'; if (stA && stB) continue; const heroes = a.type === 'hero' && b.type === 'hero'; let min = (a.r + b.r) * (heroes ? .75 : stA || stB ? .95 : .85); if ((a.type === 'hero') !== (b.type === 'hero') && !stA && !stB) min *= .55; let d = Math.hypot(dx, dz); if (d >= min) continue; if (d < .01) { dx = .01 * (i - j); dz = .01; d = Math.hypot(dx, dz); } const p = (min - d) / d * (stA || stB ? 1 : .35); if (stA) { b.x += dx * p; b.z += dz * p; } else if (stB) { a.x -= dx * p; a.z -= dz * p; } else { a.x -= dx * p * .5; a.z -= dz * p * .5; b.x += dx * p * .5; b.z += dz * p * .5; } } }
      for (const u of U) if (!u.dead && u.ms && (u.x !== u.px || u.z !== u.pz)) M.clampWalk(u, .4);
    }
    moveProjs(dt) {
      for (let i = this.projs.length - 1; i >= 0; i--) {
        const p = this.projs[i]; p.px = p.x; p.pz = p.z; let done = false;
        if (p.target) { const t = p.target; if (t.dead || (this.untouch(t) && t.type === 'hero')) done = true; else { const d = Math.hypot(t.x - p.x, t.z - p.z), s = p.speed * dt; if (d <= s + .3) { p.x = t.x; p.z = t.z; if (!this.over) p.hit(t, p); done = true; } else { p.dx = (t.x - p.x) / d; p.dz = (t.z - p.z) / d; p.x += p.dx * s; p.z += p.dz * s; } } }
        else { const s = p.speed * dt; p.x += p.dx * s; p.z += p.dz * s; p.tr += s; const L = []; this.foes(p.src, p.x, p.z, p.rad, t => { if (!p.seen.has(t.id) && !(p.heroOnly && t.type !== 'hero' && t.type !== 'boss')) L.push(t); }); L.sort((a, b) => dist(a, p) - dist(b, p)); for (const t of L) { p.seen.add(t.id); const stop = p.hit(t, p); if (stop && !p.pierce) { done = true; break; } } if (!done && p.tr >= p.range) { if (p.end) p.end(p); done = true; } }
        if (done) { this.projs.splice(i, 1); this.say('pend', { id: p.id, x: p.x, z: p.z, vis: p.vis }); }
      }
    }
    moveZones(dt) {
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const q = this.zones[i]; q.t += dt; let done = false; if (q.at) { q.x = q.at.x; q.z = q.at.z; } else if (q.vx != null) { q.x += q.vx * dt; q.z += q.vz * dt; }
        if (q.delay) { if (q.t >= q.delay) { this.foes(q.src, q.x, q.z, q.rad, q.boom); done = true; this.fx('boom', { vis: q.vis, x: q.x, z: q.z, r: q.rad, team: q.team }); } }
        else if (q.pick) { if (q.t > q.wait) { for (const h of this.heroes) if (!h.dead && h.team === q.team && h.hp < h.maxhp * .985 && sq(h.x - q.x) + sq(h.z - q.z) < q.rad * q.rad) { q.pick(h); done = true; break; } } if (q.t >= q.life) done = true; }
        else { if (q.t >= (q.wait || 0) + q.nt * q.every && q.t < (q.wait || 0) + q.life) { q.nt++; if (q.tick) this.foes(q.src, q.x, q.z, q.rad, q.tick); if (q.pal) this.pals(q.src, q.x, q.z, q.rad, q.pal); } if (q.t >= (q.wait || 0) + q.life || (q.at && q.at.dead)) done = true; if (q.own && !done && q.t > .35 && !q.src.dead && sq(q.src.x - q.x) + sq(q.src.z - q.z) < 2.6) { q.own(); done = true; } }
        if (done) { this.zones.splice(i, 1); this.say('zend', { id: q.id }); }
      }
      for (let i = this.lines.length - 1; i >= 0; i--) { const q = this.lines[i]; q.t += dt; if (q.t >= q.delay) { for (const t of this.units.slice()) { if (t.dead || t.team === q.team || t.type === 'tower' || t.type === 'core' || this.untouch(t)) continue; const x = t.x - q.x, z = t.z - q.z, a = x * q.dx + z * q.dz, b = Math.abs(-x * q.dz + z * q.dx); if (a > -1 && a < q.len + t.r && b < q.wid / 2 + t.r) q.hit(t); } this.lines.splice(i, 1); this.fx(q.vis === 'zip' ? 'zipped' : q.vis === 'rocks' ? 'rocks' : 'beam', { x: q.x, z: q.z, dx: q.dx, dz: q.dz, len: q.len, wid: q.wid }); this.say('zend', { id: q.id }); } }
    }
  }

  /* Набор команд: игрок занимает свою роль, остальное распределяется случайно */
  DB.draft = function (pick, rng, mode) {
    const pool = p => Object.values(DB.heroes).filter(h => h.pos.includes(p)).map(h => h.id), used = new Set([pick]); const me = DB.heroes[pick];
    const take = p => { const L = pool(p).filter(x => !used.has(x)); const id = L.length ? L[Math.floor(rng() * L.length)] : pool(p)[0]; used.add(id); return id; };
    if (mode === 'duel' || mode === 'train') { const L = Object.values(DB.heroes).filter(h => h.id !== pick && h.role !== 'Поддержка').map(h => h.id); return [[{ id: pick, pos: 'mid', player: true }], [{ id: mode === 'train' ? (pick === 'zhernov' ? 'samovar' : 'zhernov') : L[Math.floor(rng() * L.length)], pos: 'mid' }]]; }
    const order = ['top', 'jungle', 'mid', 'bot', 'sup'], A = {}, B = {}; const mp = me.pos[0]; A[mp] = pick;
    if (mp === 'jungle' || mp === 'top') { const o = mp === 'top' ? 'jungle' : 'top'; A[o] = take(o); }
    for (const p of order) if (!A[p]) A[p] = take(p); for (const p of order) B[p] = take(p);
    return [order.map(p => ({ id: A[p], pos: p, player: A[p] === pick })), order.map(p => ({ id: B[p], pos: p }))];
  };
  /* Состав сетевого боя: живые игроки на своих героях, остальные места у ботов. Герои не повторяются, кроме выбора самих игроков. */
  DB.draftNet = function (P, rng, mode) {
    const all = Object.values(DB.heroes), used = new Set(), order = ['top', 'jungle', 'mid', 'bot', 'sup'], res = [[], []], skin = () => rng() < .4 ? 1 + Math.floor(rng() * 2) : 0; P = P.map(p => Object.assign({}, p, { hero: DB.heroes[p.hero] ? p.hero : 'molniya', team: p.team ? 1 : 0 })); for (const p of P) used.add(p.hero);
    const take = L => { let Q = L.filter(h => !used.has(h.id)); if (!Q.length) Q = all.filter(h => !used.has(h.id)); const h = Q[Math.floor(rng() * Q.length)]; used.add(h.id); return h.id; };
    for (const t of [0, 1]) {
      const mine = P.filter(p => p.team === t), slot = {}, put = (p, k) => { slot[k] = { id: p.hero, pos: k, pid: p.pid, name: p.name, spell: p.spell, skin: Math.max(0, Math.min(2, p.skin | 0)) }; };
      if (mode === 'duel') { if (mine[0]) put(mine[0], 'mid'); else slot.mid = { id: take(all.filter(h => h.role !== 'Поддержка')), pos: 'mid', skin: skin() }; res[t] = [slot.mid]; continue; }
      for (const p of mine.slice(0, 5)) put(p, DB.heroes[p.hero].pos.find(k => !slot[k]) || order.find(k => !slot[k])); for (const k of order) if (!slot[k]) slot[k] = { id: take(all.filter(h => h.pos.includes(k))), pos: k, skin: skin() }; res[t] = order.map(k => slot[k]);
    } return res;
  };
  DB.rate = h => (h.k * 3 + h.a * 1.6 - h.d * 1.5 + h.dmgDone / 1500 + h.healDone / 1300 + h.took / 4200 + h.cs * .03);
  DB.Sim = Sim; DB.TICK = TICK; DB.need = need; DB.dist = dist; DB.MOB = MOB; DB.CREEP = CREEP;
  if (typeof module !== 'undefined') module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
