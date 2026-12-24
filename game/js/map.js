/* Два Берега: карта. Общая для логики и графики.
   Мир: x от -88 до 88 (слева берег Зари, справа берег Сумерек), z от -54 до 54. */
(function (root) {
  'use strict';
  const DB = root.DB = root.DB || {};
  const Math = DB.math, sq = x => x * x; // одинаковая во всех браузерах, см. det.js
  const W = 176, H = 108, CELL = 0.5, GW = W / CELL + 1, GH = H / CELL + 1;

  const riverX = z => 3.5 * Math.sin(z * 0.07);

  // Линии заданы для левой команды, правая идёт по ним в обратную сторону.
  const TOP = [[-67, -3], [-61, -20], [-48, -33], [-26, -39], [0, -36], [26, -39], [48, -33], [61, -20], [67, -3]];
  const MID = [[-67, 0], [-46, 2.5], [-24, -2], [0, 0], [24, -2], [46, 2.5], [67, 0]];
  const BOT = TOP.map(p => [p[0], -p[1]]);
  const LANES = [TOP, MID, BOT];

  const both = a => a.concat(a.map(o => Object.assign({}, o, { x: -o.x, side: 1 })));

  const CAMPS = both([
    { k: 'toad', x: -34, z: -19, side: 0 },
    { k: 'snag', x: -34, z: 19, side: 0 },
    { k: 'hogs', x: -18.5, z: -17, side: 0 },
    { k: 'hogs', x: -18.5, z: 17, side: 0 },
    { k: 'crabs', x: -51, z: -13, side: 0 },
    { k: 'crabs', x: -51, z: 13, side: 0 }
  ]).concat([{ k: 'strider', x: riverX(-19), z: -19, side: 2 }]);
  const BOSS = { x: riverX(19), z: 19 };

  const REEDS = both([
    { x: -10.5, z: -9.5, r: 3.2 }, { x: -10.5, z: 9.5, r: 3.2 },
    { x: -31, z: -32.8, r: 3 }, { x: -31, z: 32.8, r: 3 },
    { x: -26, z: -23.5, r: 2.7 }, { x: -26, z: 23.5, r: 2.7 },
    { x: -42, z: -8, r: 2.8 }, { x: -42, z: 9.5, r: 2.8 },
    { x: -10, z: -29.5, r: 2.9 }, { x: -10, z: 29.5, r: 2.9 }
  ]);

  // Проходимая земля: объединение капсул.
  const prim = [];
  const cap = (ax, az, bx, bz, r) => prim.push([ax, az, bx, bz, r]);
  for (const L of LANES) for (let i = 0; i < L.length - 1; i++) cap(L[i][0], L[i][1], L[i + 1][0], L[i + 1][1], 5.4);
  for (let z = -40; z < 40; z += 5) cap(riverX(z), z, riverX(z + 5), z + 5, 6.8);
  cap(BOSS.x, BOSS.z, BOSS.x, BOSS.z, 10); cap(riverX(-19), -19, riverX(-19), -19, 8.4);
  for (const m of [-1, 1]) {
    cap(68 * m, 0, 68 * m, 0, 15); cap(72 * m, 0, 79 * m, 0, 7.5);
    for (const v of [-1, 1]) {
      cap(34 * m, 19 * v, 34 * m, 19 * v, 6.6); cap(18.5 * m, 17 * v, 18.5 * m, 17 * v, 5.4); cap(51 * m, 13 * v, 51 * m, 13 * v, 5.2);
      cap(60 * m, 7 * v, 51 * m, 13 * v, 2.9); cap(51 * m, 13 * v, 34 * m, 19 * v, 2.8);
      cap(34 * m, 19 * v, 18.5 * m, 17 * v, 2.8); cap(18.5 * m, 17 * v, 5 * m, 19 * v, 3);
      cap(34 * m, 19 * v, 38 * m, 35 * v, 2.8); cap(18.5 * m, 17 * v, 22 * m, 0, 2.7); cap(37 * m, 16 * v, 40 * m, 1 * v, 2.7);
    }
  }
  for (const r of REEDS) cap(r.x, r.z, r.x, r.z, r.r);

  function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
  }
  function segD(px, pz, ax, az, bx, bz) {
    const vx = bx - ax, vz = bz - az, l = vx * vx + vz * vz; let t = l ? ((px - ax) * vx + (pz - az) * vz) / l : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - ax - vx * t, pz - az - vz * t);
  }

  // Поле расстояний: меньше нуля можно ходить, больше нуля скала и лес.
  const F = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CELL - W / 2, z = j * CELL - H / 2; let m = 99;
    for (const p of prim) { const d = segD(x, z, p[0], p[1], p[2], p[3]) - p[4]; if (d < m) m = d; }
    F[j * GW + i] = m + (noise(Math.abs(x) * 0.22 + 9, z * 0.22 + 5) - 0.5) * 1.5;
  }
  function f(x, z) {
    let gx = (x + W / 2) / CELL, gz = (z + H / 2) / CELL;
    if (gx < 0) gx = 0; if (gz < 0) gz = 0; if (gx > GW - 1.001) gx = GW - 1.001; if (gz > GH - 1.001) gz = GH - 1.001;
    const i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, o = j * GW + i;
    return (F[o] * (1 - u) + F[o + 1] * u) * (1 - v) + (F[o + GW] * (1 - u) + F[o + GW + 1] * u) * v;
  }
  function laneD(x, z) { let m = 99; for (const L of LANES) for (let i = 0; i < L.length - 1; i++) { const d = segD(x, z, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1]); if (d < m) m = d; } return m; }

  // Выталкивание из скал: юнит скользит вдоль стены и не застревает.
  function clampWalk(o, pad) {
    for (let k = 0; k < 4; k++) {
      const d = f(o.x, o.z) + pad; if (d <= 0) return;
      const e = 0.4; let gx = f(o.x + e, o.z) - f(o.x - e, o.z), gz = f(o.x, o.z + e) - f(o.x, o.z - e); const l = Math.hypot(gx, gz) || 1;
      o.x -= gx / l * (d + 0.02); o.z -= gz / l * (d + 0.02);
    }
  }
  const inRiver = (x, z) => Math.abs(x - riverX(z)) < 6.6;
  function reedAt(x, z) { for (let i = 0; i < REEDS.length; i++) { const r = REEDS[i]; if (sq(x - r.x) + sq(z - r.z) < r.r * r.r) return i; } return -1; }
  function los(ax, az, bx, bz, pad) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.8);
    for (let i = 1; i <= n; i++) { const t = i / n; if (f(ax + (bx - ax) * t, az + (bz - az) * t) > -pad) return false; } return true;
  }

  // Поиск пути A* по сетке в 1 единицу.
  const NW = W + 1, NH = H + 1, N = NW * NH, block = new Uint8Array(N), cost = new Float32Array(N);
  for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const d = f(i - W / 2, j - H / 2); block[j * NW + i] = d > -0.75 ? 1 : 0; cost[j * NW + i] = d > -1.6 ? 1.6 : 1; }
  const g = new Float32Array(N), from = new Int32Array(N), stamp = new Int32Array(N), closed = new Int32Array(N); let sid = 0;
  const heapK = new Float32Array(N * 4), heapV = new Int32Array(N * 4); let hn = 0;
  function push(k, v) { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; }
  function pop() { const r = heapV[0], k = heapK[--hn], v = heapV[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = v; return r; }
  function near(x, z) {
    let i = Math.round(x + W / 2), j = Math.round(z + H / 2); i = Math.max(0, Math.min(NW - 1, i)); j = Math.max(0, Math.min(NH - 1, j));
    if (!block[j * NW + i]) return j * NW + i;
    for (let r = 1; r < 14; r++) { let best = -1, bd = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NW || v >= NH || block[v * NW + u]) continue; const d = a * a + b * b; if (d < bd) { bd = d; best = v * NW + u; } } if (best >= 0) return best; }
    return -1;
  }
  const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
  function path(ax, az, bx, bz) {
    const s = near(ax, az), t = near(bx, bz); if (s < 0 || t < 0) return null;
    if (los(ax, az, bx, bz, 0.7)) return [[bx, bz]];
    sid++; hn = 0; g[s] = 0; stamp[s] = sid; from[s] = -1; const ti = t % NW, tj = (t / NW) | 0; push(0, s); let ok = false;
    while (hn) {
      const c = pop(); if (closed[c] === sid) continue; closed[c] = sid; if (c === t) { ok = true; break; }
      const ci = c % NW, cj = (c / NW) | 0;
      for (let k = 0; k < 8; k++) {
        const ni = ci + DI[k], nj = cj + DJ[k]; if (ni < 0 || nj < 0 || ni >= NW || nj >= NH) continue; const n = nj * NW + ni; if (block[n] || closed[n] === sid) continue;
        if (k > 3 && (block[cj * NW + ni] || block[nj * NW + ci])) continue;
        const ng = g[c] + (k > 3 ? 1.4142 : 1) * cost[n]; if (stamp[n] === sid && g[n] <= ng) continue;
        g[n] = ng; stamp[n] = sid; from[n] = c; const dx = Math.abs(ni - ti), dy = Math.abs(nj - tj); push(ng + Math.max(dx, dy) + 0.4142 * Math.min(dx, dy), n);
      }
    }
    if (!ok) return null;
    const raw = []; for (let c = t; c >= 0; c = from[c]) raw.push([c % NW - W / 2, ((c / NW) | 0) - H / 2]); raw.reverse();
    if (!block[near(bx, bz)] && f(bx, bz) < -0.6) raw.push([bx, bz]);
    const out = []; let cx = ax, cz = az, i = 0;
    while (i < raw.length) { let j = Math.min(raw.length - 1, i + 28); while (j > i && !los(cx, cz, raw[j][0], raw[j][1], 0.7)) j--; out.push(raw[j]); cx = raw[j][0]; cz = raw[j][1]; i = j + 1; }
    return out;
  }

  // Положение на линии по пройденной длине.
  const laneLen = LANES.map(L => { const a = [0]; for (let i = 1; i < L.length; i++) a.push(a[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return a; });
  function laneAt(l, team, t) {
    const A = laneLen[l], L = LANES[l], T = A[A.length - 1]; if (team === 1) t = T - t; t = Math.max(0, Math.min(T, t));
    let i = 0; while (i < A.length - 2 && A[i + 1] < t) i++; const u = (t - A[i]) / (A[i + 1] - A[i]); return [L[i][0] + (L[i + 1][0] - L[i][0]) * u, L[i][1] + (L[i + 1][1] - L[i][1]) * u];
  }
  function laneT(l, team, x, z) {
    const A = laneLen[l], L = LANES[l]; let best = 1e9, bt = 0;
    for (let i = 0; i < L.length - 1; i++) { const vx = L[i + 1][0] - L[i][0], vz = L[i + 1][1] - L[i][1]; let t = ((x - L[i][0]) * vx + (z - L[i][1]) * vz) / (vx * vx + vz * vz); t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - L[i][0] - vx * t, z - L[i][1] - vz * t); if (d < best) { best = d; bt = A[i] + t * (A[i + 1] - A[i]); } }
    return team === 1 ? A[A.length - 1] - bt : bt;
  }
  const TOWERS = [];
  LANES.forEach((L, l) => { for (const team of [0, 1]) [[0.16, 1], [0.355, 0]].forEach(([k, tier]) => { const T = laneLen[l][laneLen[l].length - 1], p = laneAt(l, team, T * (l === 1 ? (tier ? 0.17 : 0.33) : k)); TOWERS.push({ x: p[0], z: p[1], team, lane: l, tier }); }); });

  DB.map = { W, H, LANES, CAMPS, BOSS, REEDS, TOWERS, CORE: [[-67, 0], [67, 0]], SPRING: [[-80, 0], [80, 0]], f, laneD, riverX, inRiver, reedAt, clampWalk, los, path, laneAt, laneT, laneLen: laneLen.map(a => a[a.length - 1]), noise, hash };
  if (typeof module !== 'undefined') module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
