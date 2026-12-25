/* Два Берега: поведение ботов. */
(function (root) {
  'use strict';
  const DB = root.DB = root.DB || {}, M = DB.map, dist = DB.dist;
  const Math = DB.math; // одинаковая во всех браузерах, см. det.js
  const LANE = { top: 0, mid: 1, bot: 2, sup: 2, jungle: 1 };
  const ln = (s, u) => s.lanes.length === 1 ? s.lanes[0] : LANE[u.pos];
  // Лёгкий, обычный, тяжёлый: задержка реакции, промах прицела, охота жать умения
  const SKILL = [{ re: .55, err: 2.6, use: .4, aggr: .82, dodge: 0 }, { re: .3, err: 1.3, use: .7, aggr: 1, dodge: .35 }, { re: .16, err: .5, use: .95, aggr: 1.08, dodge: .75 }];
  const power = h => (h.hp / h.maxhp * .75 + .25) * (1 + h.lvl * .13) * (1 + h.worth / 9000) * (h.def.role === 'Поддержка' ? .8 : 1);

  function frontOf(s, team, lane) { // насколько далеко продвинулись наши гребцы
    let t = -1; for (const u of s.units) if (u.type === 'creep' && !u.dead && u.team === team && u.lane === lane && u.lt > t) t = u.lt; return t;
  }
  function ownTowerT(s, team, lane) { let best = 6; for (const w of s.towers) if (w.team === team && w.lane === lane && !w.dead) best = Math.max(best, M.laneT(lane, team, w.x, w.z)); return best; }
  function enemyTower(s, team, lane) { let b = null, bt = 1e9; for (const w of s.towers) if (w.team !== team && w.lane === lane && !w.dead) { const t = M.laneT(lane, team, w.x, w.z); if (t < bt) { bt = t; b = w; } } return b || s.cores[1 - team]; }
  function towerDanger(s, u, x, z) { for (const w of s.towers) if (w.team !== u.team && !w.dead && Math.hypot(w.x - x, w.z - z) < w.range + 1.2) return w; const c = s.cores[1 - u.team]; return !c.dead && Math.hypot(c.x - x, c.z - z) < c.range + 1.2 ? c : null; }
  function tanked(s, u, w) { let n = 0; for (const c of s.units) if (c.team === u.team && !c.dead && c !== u && (c.type === 'creep' || c.type === 'hero') && dist(c, w) < w.range + .5) n += c.type === 'creep' ? 1 : (c.hp / c.maxhp > .5 ? 1 : 0); return w.tgt === u.id ? 0 : n; }

  function aim(s, u, t, sk, S) { // упреждение по скорости цели
    const vx = (t.x - t.px) / DB.TICK, vz = (t.z - t.pz) / DB.TICK; const d = dist(u, t), sp = sk.name === 'Полдень' ? 32 : 26; const lead = (sk.ct || 0) + (sk.aim === 'point' ? .55 : d / sp); const e = S.err * (d / 10); const x = t.x + vx * lead * .8 + (s.rng() - .5) * e, z = t.z + vz * lead * .8 + (s.rng() - .5) * e; return { x, z, dx: x - u.x, dz: z - u.z, t };
  }
  function crowd(s, u, r) { let n = 0; for (const c of s.units) if (!c.dead && (c.type === 'creep' || c.type === 'mob') && c.team !== u.team && dist(c, u) < r) n++; return n; }

  function useSkills(s, u, t, foes, pals, S, win) {
    if (s.rng() > S.use) return false; const d = dist(u, t);
    if (u.blinkCd <= 0 && t.type === 'hero') { const Z = u.spell, h = u.hp / u.maxhp; if ((Z === 'hex' && d < 8.5 && t.hp / t.maxhp < .55) || (Z === 'ward' && h < .5 && d < 9) || (Z === 'herb' && (h < .45 || pals.some(p => p.hp / p.maxhp < .35 && dist(p, u) < 9)))) { if (s.castSpell(u)) return false; } }
    for (const i of [2, 1, 0]) {
      if (!s.ready(u, i)) continue; const sk = u.def.skills[i], R = (sk.range || sk.radius || 0);
      switch (sk.ai) {
        case 'shot': if (d < R * .88 && !(u.hero === 'kesson' && towerDanger(s, u, u.x, u.z))) return s.cast(u, i, aim(s, u, t, sk, S)); break;
        case 'zone': if (d < R * .95) return s.cast(u, i, aim(s, u, t, sk, S)); break;
        case 'near': if (d < sk.radius * .85) return s.cast(u, i); break;
        case 'shield': if (d < 6.5) return s.cast(u, i); break;
        case 'big': { const near = foes.filter(f => dist(f, u) < (sk.range || sk.radius) * .8).length; if (sk.aim === 'self' ? foes.filter(f => dist(f, u) < sk.radius * .75).length >= (t.hp / t.maxhp < .5 ? 1 : 2) : d < R * .75 && (near >= 2 || t.hp / t.maxhp < .5)) return s.cast(u, i, aim(s, u, t, sk, S)); break; }
        case 'engage': if (win > .95 && d < R * .8 && d > 3) return s.cast(u, i, aim(s, u, t, sk, S)); break;
        case 'dashin': if (win > .9 && d < R + 1.5 && d > 2.2 && !(towerDanger(s, u, t.x, t.z) && t.hp / t.maxhp > .25)) return s.cast(u, i, aim(s, u, t, sk, S)); break;
        case 'steroid': if (d < u.range + 2 && (t.hp / t.maxhp > .25 || foes.length > 1)) return s.cast(u, i); break;
        case 'execute': if (d < R && t.hp < sk.dmg(u, DB.skillRank(u, i)) * 100 / (100 + t.arm) * 1.25 + (t.maxhp - t.hp) * .2) return s.cast(u, i, { t }); break;
        case 'kite': if (d < u.range * .6 || d < u.range) { const a = Math.atan2(u.x - t.x, u.z - t.z) + (s.rng() < .5 ? 1 : -1) * (d < u.range * .55 ? .3 : 1.3); return s.cast(u, i, { dx: Math.sin(a), dz: Math.cos(a) }); } break;
        case 'lock': if (d < R && t.type === 'hero' && (!sk.ult || (t.chg || 0) > s.t || t.hp < sk.dmg(u, DB.skillRank(u, i)) * .7)) return s.cast(u, i, { t }); break;
        case 'heal': if (pals.some(p => p.hp / p.maxhp < .75 && dist(p, u) < (sk.radius || 6))) return s.cast(u, i); break;
        case 'bigheal': if (foes.length >= 1 && pals.filter(p => p.hp / p.maxhp < .55 && dist(p, u) < sk.radius + 2).length >= (foes.length > 1 ? 1 : 2)) return s.cast(u, i, { x: u.x, z: u.z }); break;
      }
    } return false;
  }
  function escape(s, u, foe, S) {
    const sp = M.SPRING[u.team], p = M.path(u.x, u.z, sp[0], sp[1]), n = p && p[0] || sp; let dx = n[0] - u.x, dz = n[1] - u.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (let i = 0; i < 3; i++) { if (!s.ready(u, i)) continue; const sk = u.def.skills[i]; if (sk.ai === 'dashin' || sk.ai === 'kite') return s.cast(u, i, { dx, dz }); if (sk.ai === 'shield' || (sk.ai === 'heal' && u.hp / u.maxhp < .7)) return s.cast(u, i); if (sk.ai === 'bigheal' && dist(u, foe) < 7 && u.hp / u.maxhp < .35) return s.cast(u, i, { x: u.x, z: u.z }); if ((sk.ai === 'shot' || sk.ai === 'zone') && dist(u, foe) < sk.range * .6 && s.rng() < .35 * S.use) return s.cast(u, i, aim(s, u, foe, sk, S)); }
    const Z = u.spell, h = u.hp / u.maxhp; if (u.blinkCd <= 0 && dist(u, foe) < 8.5 && s.rng() < S.use * .5 && (Z === 'skok' ? h < .2 : Z === 'herb' || Z === 'ward' ? h < .3 : Z === 'wind')) return s.castSpell(u, { dx, dz }); return false;
  }

  function plan(s, team) { // командный план раз в несколько секунд
    const P = s.plans = s.plans || [{ t: 0 }, { t: 0 }], p = P[team]; if (s.t < p.t) return p; p.t = s.t + 6; const alive = s.heroes.filter(h => h.team === team && !h.dead).length, foe = s.heroes.filter(h => h.team !== team && !h.dead).length;
    p.boss = s.boss && !s.boss.dead && alive >= 3 && alive >= foe - 1 && s.t > 150; p.group = -1; p.def = -1;
    const threat = [0, 0, 0]; for (const c of s.units) if (!c.dead && c.team === 1 - team && c.type !== 'tower' && c.type !== 'core' && Math.hypot(c.x - s.cores[team].x, c.z - s.cores[team].z) < 27) threat[s.lanes.length === 1 ? 1 : c.lane != null ? c.lane : 1] += c.type === 'hero' ? 3 : 1; const mt = Math.max(...threat); if (mt >= 4) p.def = threat.indexOf(mt);
    if (s.t > 300 || alive - foe >= 2) { let b = -1, bs = -1e9; for (const l of s.lanes) { const w = enemyTower(s, team, l), f = frontOf(s, team, l); const sc = f / M.laneLen[l] * 2 + (w.type === 'core' ? 1.3 : w.tier ? .5 : 0) + (1 - w.hp / w.maxhp) + (p.last === l ? .5 : 0); if (sc > bs) { bs = sc; b = l; } } p.group = b; p.last = b; } return p;
  }

  DB.bot = function (s, u, dt) {
    const B = u.bot; if (s.t - u.lastDeal > 4 && s.t - u.lastHit > 4) u.fresh = true;
    if ((B.t -= dt) <= 0) { const S = SKILL[u.team === 1 ? s.diff : 1]; B.t = S.re * (.7 + s.rng() * .6); think(s, u, B, S); }
    if (u.dead || u.casting || u.dash) return; if (u.order) { const t = s.byId.get(u.order.t); if (s.canTarget(u, t) && !(B.leash && dist(u, t) > B.leash)) { if (B.kite && u.acd > .12 && u.range > 5) { const d = dist(u, t); if (d < u.range * .72 && !s.is(u, 'root')) { const a = Math.atan2(u.x - t.x, u.z - t.z) + (B.side || 0) * .6; s.walk(u, Math.sin(a), Math.cos(a), dt); return; } } s.chase(u, t, dt); return; } u.order = null; }
    s.follow(u, dt);
  };

  function think(s, u, B, S) {
    if (u.recall) { const f = s.heroes.some(h => h.team !== u.team && !h.dead && h.vis[u.team] && dist(h, u) < 15); if (!f) return; s.stopRecall(u); }
    const foes = s.heroes.filter(h => h.team !== u.team && s.canTarget(u, h) && dist(h, u) < 17), pals = s.heroes.filter(h => h.team === u.team && !h.dead && dist(h, u) < 14), hp = u.hp / u.maxhp, home = M.SPRING[u.team], cmd = s.cmds[u.team], P = plan(s, u.team);
    B.side = s.rng() < .5 ? -1 : 1; B.leash = 0;
    const nf = foes.length ? foes.reduce((a, b) => dist(a, u) < dist(b, u) ? a : b) : null;

    // Уклонение от области под ногами
    if (s.rng() < S.dodge) { for (const q of s.zones) if (q.team !== u.team && q.vis !== 'cup' && Math.hypot(q.x - u.x, q.z - u.z) < q.rad + .6) { const a = Math.atan2(u.x - q.x, u.z - q.z); s.moveTo(u, u.x + Math.sin(a) * 4, u.z + Math.cos(a) * 4); return; } for (const q of s.lines) if (q.team !== u.team) { const x = u.x - q.x, z = u.z - q.z, b = -x * q.dz + z * q.dx; if (Math.abs(b) < q.wid / 2 + 1 && x * q.dx + z * q.dz > 0) { const k = b >= 0 ? 1 : -1; s.moveTo(u, u.x - q.dz * k * 4, u.z + q.dx * k * 4); return; } } }

    // Отход
    const low = u.def.role === 'Танк' ? .24 : .3; if (hp < low || (B.mode === 'back' && hp < .86) || (u.home && (hp < .9 || u.mp < u.maxmp * .6))) {
      B.mode = 'back'; const dh = Math.hypot(u.x - home[0], u.z - home[1]);
      if (nf && dist(nf, u) < 11) { if (hp > .1 && nf.hp / nf.maxhp < .14 && dist(nf, u) < u.range + 2 && !towerDanger(s, u, nf.x, nf.z)) { s.attackCmd(u, nf); return; } if (s.rng() < S.use && escape(s, u, nf, S)) return; }
      else if (dh > 28 && s.t - u.lastHit > 2.5 && !towerDanger(s, u, u.x, u.z) && !foes.length) { s.startRecall(u); return; } if (dh > 3) s.moveTo(u, home[0], home[1]); else s.stop(u); return;
    } B.mode = 'lane';

    // Драка
    const danger = towerDanger(s, u, u.x, u.z);
    if (foes.length) {
      const mine = pals.reduce((a, h) => a + power(h), 0), their = foes.filter(f => dist(f, u) < 14).reduce((a, h) => a + power(h), 0) + (danger && !tanked(s, u, danger) ? 1.6 : 0); let win = mine / Math.max(.3, their) * S.aggr; if (cmd && cmd.k === 'attack') win *= 1.25; if (cmd && cmd.k === 'back') win *= .55; if (s.cores[u.team] && dist(u, s.cores[u.team]) < 26) win *= 1.35;
      let t = null, bs = 1e9; for (const f of foes) { const d = dist(f, u), tw = towerDanger(s, u, f.x, f.z); let sc = d * .9 + f.hp / 140 * (1 + f.arm / 120) - (f.def.role === 'Маг' || f.def.role === 'Стрелок' ? 3 : 0) + (tw && !tanked(s, u, tw) ? 9 : 0); if (sc < bs) { bs = sc; t = f; } }
      const d = dist(t, u), tw = towerDanger(s, u, t.x, t.z), kill = t.hp / t.maxhp < .22 && hp > .5, reach = Math.max(u.range + 3.5, 8.5);
      if (win > .8 && d < reach + (kill ? 5 : win > 1.4 ? 4 : 0) && (!tw || kill || tanked(s, u, tw))) { B.mode = 'fight'; if (useSkills(s, u, t, foes, pals, S, win)) return; B.kite = u.range > 5; B.leash = 15; u.path = null; s.attackCmd(u, t); return; }
      if (d < u.def.b.range + 1 && u.range > 5 && win > .55 && !tw) { if (useSkills(s, u, t, foes, pals, S, win)) return; if (!danger && d > u.range * .6) { B.kite = true; B.leash = u.range + 1; s.attackCmd(u, t); return; } }
      if (win < .62 && nf && dist(nf, u) < 11) { if (s.rng() < .5 && useSkills(s, u, nf, foes, pals, S, win)) return; const f = ownTowerT(s, u.team, ln(s, u)), p = M.laneAt(ln(s, u), u.team, Math.max(3, Math.min(f - 3, M.laneT(ln(s, u), u.team, u.x, u.z) - 8))); u.order = null; s.moveTo(u, p[0], p[1]); return; }
    }
    // Лечение вне драки
    for (let i = 0; i < 2; i++) if (u.def.skills[i].ai === 'heal' && u.mp > u.maxmp * .45 && s.ready(u, i) && pals.some(p => p.hp / p.maxhp < .6 && dist(p, u) < 7)) { s.cast(u, i); return; }

    if (danger && danger.tgt === u.id && !(danger.hp < u.atk * 4)) { const p = M.laneAt(ln(s, u), u.team, Math.max(3, M.laneT(ln(s, u), u.team, danger.x, danger.z) - danger.range - 4)); u.order = null; s.moveTo(u, p[0], p[1]); return; }

    // Команды игрока
    if (cmd && u.pos !== 'x') { const d = Math.hypot(cmd.x - u.x, cmd.z - u.z); if (cmd.k === 'gather' && d > 7) { s.moveTo(u, cmd.x + (u.id % 5 - 2) * 1.6, cmd.z + (u.id % 3 - 1) * 1.6); return; } if (cmd.k === 'back') { const L = ln(s, u), p = M.laneAt(L, u.team, Math.max(4, ownTowerT(s, u.team, L) - 2)); if (Math.hypot(p[0] - u.x, p[1] - u.z) > 5) { s.moveTo(u, p[0], p[1]); return; } } if (cmd.k === 'attack' && d > 10 && d < 60) { s.moveTo(u, cmd.x, cmd.z); return; } }

    // Сом
    if (P.boss && s.boss && u.pos !== 'top' && hp > .5) { const b = s.boss, d = dist(b, u); if (d < 45) { if (d < u.range + 6) { if (s.canTarget(u, b)) { useSkills(s, u, b, [], pals, S, 1.2); s.attackCmd(u, b); return; } } s.moveTo(u, b.x + (u.team ? 4 : -4), b.z + (u.id % 3 - 1) * 2); return; } }

    // Лес
    if (u.pos === 'jungle' && s.camps.length && P.def < 0 && !(s.t > 480 && P.group >= 0)) {
      if (s.t > 60 && hp > .55 && u.lvl >= 3) { let g = null; for (const f of s.heroes) if (f.team !== u.team && s.canTarget(u, f) && f.hp / f.maxhp < .6 && dist(f, u) < 34 && !towerDanger(s, u, f.x, f.z)) { if (!g || f.hp < g.hp) g = f; } if (g) { s.moveTo(u, g.x, g.z); return; } }
      let m = null, bs = 1e9; for (const c of s.units) if (c.type === 'mob' && !c.dead) { const C = s.camps[c.camp]; if (C.side === 1 - u.team && s.t < 200) continue; const d = dist(c, u) + (C.side === 1 - u.team ? 24 : 0) + c.hp / c.maxhp * 1.5; if (d < bs) { bs = d; m = c; } } if (m && bs < 80) { const d = dist(m, u); if (d < Math.max(u.range + 1.5, 6) && (s.canTarget(u, m) || d < 6)) { if (u.mp > u.maxmp * .3) farm(s, u, m, S); B.kite = false; s.attackCmd(u, m); if (!s.canTarget(u, m)) s.moveTo(u, m.x, m.z); } else s.moveTo(u, m.x, m.z); return; }
    }

    // Линия
    let L = ln(s, u); if (P.def >= 0 && (u.pos !== 'top' || P.def === 0)) L = P.def; else if (P.group >= 0 && (u.pos !== 'top' || s.t > 600)) L = P.group;
    const len = M.laneLen[L], fr = frontOf(s, u.team, L), ot = ownTowerT(s, u.team, L), W = enemyTower(s, u.team, L), wt = M.laneT(L, u.team, W.x, W.z);
    if (W && !W.dead && s.open(W) && dist(u, W) < u.range + 9) { const k = tanked(s, u, W); if (k >= 1 && W.tgt !== u.id && !foes.some(f => dist(f, u) < 7)) { const cr = nearCreep(s, u, 5); if (!cr || k >= 2) { B.kite = false; s.attackCmd(u, W); return; } } }
    const c = nearCreep(s, u, u.range + 5); if (c && (!towerDanger(s, u, c.x, c.z) || tanked(s, u, W) || dist(u, c) < u.range)) { if (u.mp > u.maxmp * .5 && crowd(s, u, 9) >= 3 && s.rng() < S.use * .5 && farm(s, u, c, S)) return; B.kite = u.range > 5; if (u.pos === 'sup' && s.t < 240 && c.hp / c.maxhp < .5 && pals.some(p => p.pos === 'bot')) { /* добивание оставляем стрелку */ } else { s.attackCmd(u, c); return; } }
    let goal = fr > 0 ? fr - (u.range > 5 ? 4 : .5) : ot - 1; goal = Math.max(goal, Math.min(ot - 1, len * .3)); if (tanked(s, u, W) < 1) goal = Math.min(goal, wt - W.range - 2.5); if (u.pos === 'sup') goal -= 1.5; const p = M.laneAt(L, u.team, Math.max(3, goal)), o = (u.id % 5 - 2) * .9; u.order = null; if (Math.hypot(p[0] - u.x, p[1] - u.z) > 1.8) s.moveTo(u, p[0] + (L === 1 ? 0 : o * .3), p[1] + o); else s.stop(u);
  }
  function nearCreep(s, u, r) { let b = null, bs = 1e9; for (const c of s.units) { if (c.type !== 'creep' || !s.canTarget(u, c)) continue; const d = dist(c, u); if (d > r) continue; const sc = d * .5 + c.hp / Math.max(60, u.atk) * 1.4; if (sc < bs) { bs = sc; b = c; } } return b; }
  function farm(s, u, c, S) { const d = dist(u, c); for (const i of [0, 1]) { if (!s.ready(u, i)) continue; const sk = u.def.skills[i]; if (sk.ai === 'near' && d < sk.radius) return s.cast(u, i); if (sk.ai === 'shot' && u.hero !== 'kesson' && u.hero !== 'lipa' && u.hero !== 'pryaha' && d < (sk.range) * .8) return s.cast(u, i, aim(s, u, c, sk, S)); if (sk.ai === 'zone' && (u.hero === 'luchina' || u.hero === 'pasechnik') && d < sk.range) return s.cast(u, i, aim(s, u, c, sk, S)); } return false; }
  DB.enemyTower = enemyTower;
  if (typeof module !== 'undefined') module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
