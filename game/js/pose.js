/* Два Берега: движение фигур. Ведёт корпус, за ним с опозданием идут локти, колени, плащи и косы. */
(function (root) {
  'use strict';
  const DB = root.DB, PI = Math.PI, sin = Math.sin, cos = Math.cos, exp = Math.exp, abs = Math.abs;
  const cl = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
  function bez(x1, y1, x2, y2) { const f = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t, N = 96, tab = new Float32Array(N + 1); for (let k = 0; k <= N; k++) { let lo = 0, hi = 1, t = k / N; for (let i = 0; i < 16; i++) { const v = f(x1, x2, t); if (v < k / N) lo = t; else hi = t; t = (lo + hi) / 2; } tab[k] = f(y1, y2, t); } return x => { if (x <= 0) return 0; if (x >= 1) return 1; const q = x * N, i = q | 0; return tab[i] + (tab[i + 1] - tab[i]) * (q - i); }; }
  const E = DB.ease = { land: bez(.1, .75, .15, 1), heavy: bez(.75, 0, .18, 1), leave: bez(.55, 0, .9, .35), wind: bez(.45, 0, .55, 1), whip: bez(.85, 0, .15, 1), out: bez(.16, 1, .3, 1), back: bez(.3, 1.5, .5, 1) };

  /* Чем и как держит. k: стойка, tr: точки клинка для следа */
  const ST = {
    arsentor: { k: 'fist', w: 1.4, tr: [[0, -.5, .1], [0, -1.15, .3]] }, bankaya: { k: 'hands', w: .9 },
    zhernov: { k: 'fist', w: 1.45, tr: [[0, -.5, .1], [0, -1.1, .3]] }, sugrob: { k: 'fist', w: 1.4, tr: [[0, -.3, .1], [0, -.75, .25]] }, kesson: { k: 'heavy', w: 1.35, tr: [[0, .4, 0], [.5, -.5, 0]] }, samovar: { k: 'fist', w: 1.15, tr: [[0, -.2, .1], [0, -.6, .1]] }, tuman: { k: 'fist', w: 1.35, tr: [[0, -.45, .1], [0, -1.15, .2]] },
    kochet: { k: 'pole', w: 1.1, tr: [[0, .9, .2], [0, 2, .3]] }, kopach: { k: 'heavy', w: 1.15, tr: [[0, .8, .3], [0, 1.35, .7]] }, volchok: { k: 'top', w: .9, tr: [[0, .3, 0], [0, .9, 0]] }, mol: { k: 'dual', w: .75, tr: [[0, 0, .3], [0, 0, 1.4]] }, shchuka: { k: 'dual', w: .8, tr: [[0, .1, .1], [0, .3, .65]] },
    zagrebnaya: { k: 'fist', w: .9, tr: [[0, -.2, 0], [0, -.6, .1]] }, luchina: { k: 'staff', w: .95 }, sych: { k: 'staff', w: 1 }, lipa: { k: 'staff', w: 1.1 }, pasechnik: { k: 'staff', w: 1 }, pryaha: { k: 'staff', w: .95 }, ostroga: { k: 'gun', w: 1 }, shutiha: { k: 'gun', w: .95 }, pustelga: { k: 'bow', w: .85 }, molniya: { k: 'hands', w: .85 }, guslyar: { k: 'gusli', w: 1.15 }
  };
  DB.stance = ST;

  function sway(v, dt, fx, fz) { // затухающая пружина для плащей, хвостов, кос
    const S = v.g.userData.sp; if (!S.length) return; dt = Math.min(dt, .033); for (const s of S) { const n = dt > .02 ? 2 : 1, h = dt / n; for (let i = 0; i < n; i++) { const tx = cl(fx * s.g, -1.35, 1.35), tz = cl(fz * s.g, -.9, .9); s.vx += (-(s.x - tx) * s.k - s.vx * s.c) * h; s.vz += (-(s.z - tz) * s.k - s.vz * s.c) * h; s.x += s.vx * h; s.z += s.vz * h; } s.j.rotation.x = s.x; s.j.rotation.z = s.z; }
  }
  DB.sway = sway;

  DB.pose = function (V, v, u, dt, mv) {
    const J = v.J; if (!J.body) return; const id = u.hero, S = ST[id] || ST.tuman, k0 = S.k, moving = mv > .4, t = V.t * (1.06 - S.w * .06) + (u.id || 0) * 1.7, W = S.w;
    v.run += ((moving ? 1 : 0) - v.run) * Math.min(1, dt * 12 / W); v.lag += (v.run - v.lag) * Math.min(1, dt * 4.2); v.ph += mv * dt * (1.62 - W * .22); const r = v.run, q = 1 - r, s = sin(v.ph), c = cos(v.ph), at = n => J[n].userData.at;
    let dr = v.g.rotation.y - (v.pry == null ? v.g.rotation.y : v.pry); dr = Math.atan2(sin(dr), cos(dr)); v.pry = v.g.rotation.y; v.turn = lerp(v.turn || 0, cl(dt > 0 ? dr / dt : 0, -9, 9), Math.min(1, dt * 9));

    /* Основа: шаг, наклон, дыхание */
    const br = sin(t * 1.9), sh = sin(t * .55), lean = (.13 + .06 * W) * r;
    let bx = lean, by = s * .16 * r + sh * .05 * q, bz = c * .05 * W * r + sh * .035 * q - cl(v.turn * .035, -.2, .2) * r, cx = br * .022 * q + .04 * r, cy = -s * .3 * r, cz = -sh * .03 * q, hx = -.1 * r + sin(t * 1.3) * .035, hy = sin(t * .47) * .3 * q * (sin(t * .21) > 0 ? 1 : .25), hz = sin(t * .8) * .04 * q, up = 0, low = 0;
    let lR = -s * .82 * r, lL = s * .82 * r, kR = (Math.max(0, c) * 1.25 + .12) * r + .04, kL = (Math.max(0, -c) * 1.25 + .12) * r + .04, zl = .03 + .03 * W * q, px = sh * .03 * q;
    let aR = s * .6 * r - .1, aL = -s * .7 * r - .08, fR = -.32 - .55 * r - br * .03, fL = -.3 - .6 * r - br * .03, zR = -.14 - .02 * br, zL = .14 + .02 * br, yR = 0, yL = 0, wx = 0, wz = 0, spin = 0;
    switch (k0) {
      case 'pole': case 'staff': aR = -.42 + s * .2 * r; fR = -.75; zR = -.2; if (k0 === 'pole') aL = -.2 - s * .5 * r; wx = .05 * r + br * .012; break;
      case 'heavy': aR = -.18 + s * .32 * r; fR = -.7 - .2 * r; wx = -.28 * r; zR = -.2; break;
      case 'gun': aR = -.28 + s * .1 * r; fR = -1.12; aL = -.92 + s * .08 * r; fL = -.72; yL = -.55; zL = -.12; wx = .12 * q - .3 * r; break;
      case 'bow': aL = -.5 + s * .14 * r; fL = -.42; break;
      case 'dual': aR = -.35 + s * .5 * r; aL = -.35 - s * .5 * r; fR = fL = -.85; zR = -.28; zL = .28; wx = .28; low = .05; bx += .08; break;
      case 'gusli': { const pl = sin(t * 5.2) * (moving ? .3 : 1); aR = -.62; fR = -.98 + pl * .07; zR = .1; yR = .32 + pl * .16; aL = -.66; fL = -.9; zL = -.12; yL = -.3 + sin(t * 2.6) * .06; hz += sin(t * 2.6) * .06 * q; break; }
      case 'top': zR = -.95 - .1 * br; zL = .95 + .1 * br; aR = -.25; aL = -.25; fR = fL = -.35; bx = .2 * r; bz = sin(t * 2.3) * .075 * q - cl(v.turn * .05, -.25, .25); by = 0; cy = 0; up = abs(sin(t * 3.1)) * .03; spin = 5 + 13 * r; wx = -.4; break;
      case 'fist': if (id === 'zhernov' || id === 'sugrob' || id === 'tuman' || id === 'arsentor') { zR -= .1; zL += .1; bz *= 1.9; fR = -.35 - .3 * r; fL = -.35 - .3 * r; up = abs(c) * .02; } break;
    }

    /* Маленькие жесты в покое */
    if (!moving && v.at < 0 && v.ct < 0 && !v.em) { v.fid = (v.fid == null ? 2 + (u.id || 0) % 4 : v.fid) - dt; if (v.fid < 0) { const a = -v.fid, D = 1.7, k = sin(cl(a / D, 0, 1) * PI); const f = v.fk = v.fk == null ? ((u.id || 0) + (V.t | 0)) % 3 : v.fk; if (f === 0) { hx -= .22 * k; cx -= .14 * k; zR -= .35 * k; zL += .35 * k; fR -= .5 * k; fL -= .5 * k; } else if (f === 1) { hy += .75 * k; cy += .22 * k; } else { hx += .24 * k; bz += .05 * k; if (J.footL) kL += .15 * abs(sin(a * 9)) * k; } if (a > D) { v.fid = 4 + Math.random() * 5; v.fk = null; } } } else if (v.fid < 0) v.fid = 3;

    /* Обычная атака: замах, рывок, хвост. Три разных удара подряд */
    if (v.at >= 0) {
      v.at += dt; const d = v.ad, a = v.at, n = (v.alt || 0) % 3;
      if (u.missile) {
        const k = a < d ? E.out(a / d) : 1 - E.wind((a - d) / .3), rc = a > d ? exp(-(a - d) * 13) : 0;
        if (k0 === 'bow') { aL = lerp(aL, -1.52, k); fL = lerp(fL, -.05, k); aR = lerp(aR, -1.35 + rc * .3, k); fR = lerp(fR, -2 + rc * 1.4, k); yR = lerp(yR, .55, k); by -= .5 * k; cy -= .25 * k; hy += .6 * k; wx = lerp(wx, .05, k); cx -= rc * .1; }
        else if (k0 === 'gun') { aR = lerp(aR, -1.05 + rc * .25, k); fR = lerp(fR, -.5 - rc * .35, k); aL = lerp(aL, -1.35, k); fL = lerp(fL, -.3, k); by -= .24 * k; bx += -.12 * rc; cx -= rc * .28; wx = lerp(wx, -rc * .55, k); hx -= rc * .1; }
        else if (k0 === 'staff') { aR = lerp(aR, -2.25 + rc * 1.35, k); fR = lerp(fR, -.55 + rc * .35, k); wx = lerp(wx, -.55 + rc * 1.5, k); aL = lerp(aL, .35 - rc * .9, k); zL += .3 * k; by += (-.35 + rc * .7) * k; cx += (-.12 + rc * .3) * k; }
        else if (k0 === 'gusli') { fR += (-.5 + rc * 1) * k; yR += (.3 - rc * .8) * k; cx += (-.1 + rc * .22) * k; hx += (-.15 + rc * .35) * k; up += rc * .06; }
        else { const l = n % 2; aR = lerp(aR, l ? -1.1 : -1.62 + rc * .25, k); aL = lerp(aL, l ? -1.62 + rc * .25 : -1.1, k); fR = lerp(fR, l ? -1.5 : -.1 - rc * .5, k); fL = lerp(fL, l ? -.1 - rc * .5 : -1.5, k); by += (l ? .35 : -.35) * k; cx -= rc * .14; }
        if (a > d + .3) v.at = -1;
      } else {
        const k1 = cl(a / d, 0, 1), k2 = E.leave(cl((a - d * .7) / (d * .3 + .05), 0, 1)), k3 = cl((a - d - .08) / .26, 0, 1), w = 1 - E.wind(k3), wu = E.out(k1) * (1 - k2); // замах гаснет, пока растёт удар
        if (k0 === 'dual' || k0 === 'fist') { const L = n % 2 === 1, both = n === 2; const A = lerp(lerp(0, .9, wu), k0 === 'dual' ? -1.75 : -1.6, k2), F = lerp(-1.7 * k1, -.12, k2); if (!L || both) { aR = lerp(aR, A, w); fR = lerp(fR, F, w); } if (L || both) { aL = lerp(aL, A, w); fL = lerp(fL, F, w); } const sg = both ? 0 : L ? -1 : 1; by += sg * (-.55 * wu + .6 * k2) * w; cy += sg * (-.35 * wu + .4 * k2) * w; bx += (-.12 * wu + (both ? .42 : .24) * k2) * w; if (k0 === 'dual') wx = lerp(wx, both ? .9 * k2 : .25, w); low += .1 * k2 * w; }
        else if (k0 === 'top') { spin += 34 * k2 * w; aR = lerp(aR, -1.5 * k2, w); zR = lerp(zR, -.4, k2 * w); wx = lerp(-.4, 1.6 * k2 - 1.1 * wu, w); bx += (.3 * k2 - .15 * wu) * w; }
        else { const A = n === 1 ? [-1.25, -1.35] : [-2.9, -.72]; aR = lerp(aR, lerp(lerp(aR, A[0], E.out(k1)), A[1], k2), w); fR = lerp(fR, lerp(lerp(fR, n === 1 ? -.6 : -.9, k1), -.12, k2), w); if (n === 1) { by += (-.95 * wu + 1.15 * k2) * w; yR = lerp(0, -.7 * wu + .75 * k2, w); wz = (1.35 * Math.min(1, k1 * 1.5)) * w; wx = lerp(wx, .35, w); } else if (n === 2) { aR = lerp(aR, lerp(-.1, -1.5, k2), w); fR = lerp(fR, lerp(-1.6, -.1, k2), w); wx = lerp(wx, 1.45, w * Math.min(1, k1 * 2)); by += (-.5 * wu + .4 * k2) * w; bx += .25 * k2 * w; } else { by += (-.55 * wu + .5 * k2) * w; wx = lerp(wx, -.85 * wu + 1.65 * k2, w); } aL = lerp(aL, -1.05 * k1, w); fL = lerp(fL, -1.05, w); zL = lerp(zL, -.25, w); bx += (-.16 * wu + .34 * k2) * w; low += .13 * k2 * w; }
        if (!r || r < .4) { lR += (.3 * wu - .5 * k2) * w; lL += (-.12 * wu + .36 * k2) * w; kR += .45 * k2 * w; } if (a > d + .34) v.at = -1;
      }
    }

    /* Умения: у каждого типа своя поза */
    if (v.ct >= 0) {
      v.ct += dt; const D = Math.max(.1, v.cd), a = v.ct, up1 = E.out(cl(a / D, 0, 1)), out = 1 - E.wind(cl((a - D - (v.ci === 2 ? .18 : .05)) / .34, 0, 1)), sn = a > D ? exp(-(a - D) * 8) : 0, k = up1 * out, ku = v.ck;
      if (ku === 'dash') { bx += .5 * k; aR = lerp(aR, 1, k); aL = lerp(aL, 1, k); zR -= .3 * k; zL += .3 * k; hx -= .4 * k; }
      else if (ku === 'self') { const o = a < D ? E.out(a / D) : 0, b = a > D ? exp(-(a - D) * 4.5) : 0; low += .22 * o * (a < D ? 1 : 0); aR = lerp(aR, a < D ? -.9 : -.6, k); aL = lerp(aL, a < D ? -.9 : -.6, k); fR = lerp(fR, a < D ? -2 : -.15, k); fL = lerp(fL, a < D ? -2 : -.15, k); zR = lerp(zR, a < D ? .1 : -1.45, k); zL = lerp(zL, a < D ? -.1 : 1.45, k); cx += (a < D ? .3 * o : -.3 * b) * out; hx += (a < D ? .2 : -.3) * k; kR += .5 * o * (a < D); kL += .5 * o * (a < D); lR -= .28 * o * (a < D); lL -= .28 * o * (a < D); up += b * .12; }
      else if (ku === 'point') { aL = lerp(aL, -2.7 + sn * 1.5, k); fL = lerp(fL, -.15, k); zL = lerp(zL, .1, k); aR = lerp(aR, -1 + sn * -.3, k); fR = lerp(fR, -.9, k); by += (.3 - sn * .3) * k; cx += (-.25 + sn * .5) * k; hx += -.3 * k; up += .05 * k; wx += (-.3 + sn * .8) * k; }
      else { aR = lerp(aR, a < D ? .55 : -1.62, k); fR = lerp(fR, a < D ? -1.7 : -.05, k); aL = lerp(aL, a < D ? -1.1 : .5, k); fL = lerp(fL, -.6, k); by += (a < D ? -.6 : .42) * k; cy += (a < D ? -.3 : .2) * k; bx += (a < D ? -.1 : .22) * k; wx = lerp(wx, a < D ? -.4 : k0 === 'gun' || k0 === 'dual' ? 0 : 1.05, k); if (r < .4) { lR += (a < D ? .35 : -.45) * k; lL += (a < D ? -.2 : .4) * k; kR += .4 * k; } }
      if (v.ci === 2) { const j = sin(cl(a / (D + .22), 0, 1) * PI); up += j * .55 / W; kR += j * .8; kL += j * .55; lR -= j * .5; lL += j * .15; hx -= .15 * j; } if (a > D + .6) v.ct = -1;
    }

    /* Рывок, полёт, возврат, оглушение, вздрагивание */
    if (u.dash && !u.dash.pull) { const ds = u.dash; if (ds.roll) { low += .1; kR = kL = 1.9; lR = lL = -1.5; aR = aL = -1.2; fR = fL = -1.8; hx = .6; bx = .3; } else { aR = .95; aL = .95; fR = fL = -.4; zR = -.45; zL = .45; lR = -.95; kR = 1.25; lL = .65; kL = .5; hx = -.35; if (k0 === 'pole' || k0 === 'heavy') { aR = -1.9; wx = -.6; } } }
    if (u.recall > 0) { const k = cl((6 - u.recall) * 3, 0, 1); aR = lerp(aR, -.5, k); aL = lerp(aL, -.5, k); zR = lerp(zR, -1, k); zL = lerp(zL, 1, k); fR = lerp(fR, -.5, k); fL = lerp(fL, -.5, k); hx = lerp(hx, -.4, k); up += (.18 + sin(t * 2.4) * .06) * k; kR += .3 * k; kL += .5 * k; }
    let stun = 0; if (u.st) for (const z of u.st) { if (z.k === 'stun') stun = 1; } v.stn = lerp(v.stn || 0, stun, Math.min(1, dt * 14)); if (v.stn > .02) { const k = v.stn; hx = lerp(hx, .4 + sin(t * 8) * .1, k); hy = lerp(hy, sin(t * 6) * .45, k); bz += sin(t * 6) * .1 * k; cx += .25 * k; aR = lerp(aR, .1, k); aL = lerp(aL, .1, k); fR = lerp(fR, -.1, k); fL = lerp(fL, -.1, k); kR += .28 * k; kL += .28 * k; low += .06 * k; }
    if (v.hx > .01) { v.hx *= exp(-dt * 11); cx -= v.hx * .5; hx -= v.hx * .75; cy += v.hx * (v.hs || 1) * .55; zR -= v.hx * .4; zL += v.hx * .4; }

    /* Эмоции и победный танец */
    if (v.em) { v.em.t += dt; const e = v.em, a = e.t, D = e.d, k = Math.min(1, a * 7, (D - a) * 6), b = a * PI * 2 * 1.05; if (a >= D || (moving && !e.loop)) v.em = null; else switch (e.k) {
      case 'hi': aR = lerp(aR, -2.85, k); fR = lerp(fR, -.25, k); zR = lerp(zR, -.35 + sin(a * 11) * .42, k); hz += .14 * k; by += .1 * k; break;
      case 'ha': cx += (-.2 + abs(sin(a * 10)) * .12) * k; hx += -.38 * k + sin(a * 20) * .05; up += abs(sin(a * 10)) * .07 * k; aR = lerp(aR, -.55, k); aL = lerp(aL, -.55, k); fR = lerp(fR, -1.75, k); fL = lerp(fL, -1.75, k); zR = lerp(zR, .12, k); zL = lerp(zL, -.12, k); break;
      case 'no': aR = lerp(aR, -.9, k); fR = lerp(fR, -2.1, k); zR = lerp(zR, .35, k); hy = lerp(hy, sin(a * 9) * .5, k); hx += .16 * k; break;
      case 'go': aR = lerp(aR, -2.5 + sin(a * 8) * .3, k); fR = lerp(fR, -.6 + sin(a * 8) * .4, k); up += Math.max(0, sin(a * 8)) * .22 * k; kR += .3 * k; kL += .3 * k; hx -= .15 * k; break;
      default: { const st = (Math.floor(a / 1.9) + (e.v || 0)) % 4, h = abs(sin(b)); up += h * .14 * k; low += (1 - h) * .06 * k; kR += (1 - h) * .45 * k; kL += (1 - h) * .45 * k; lR -= (1 - h) * .22 * k; lL -= (1 - h) * .22 * k; bz += sin(b) * .13 * k; hz -= sin(b) * .16 * k; cy += sin(b) * .28 * k; if (st === 0) { aR = lerp(aR, -2.6 + sin(b * 2) * .3, k); aL = lerp(aL, -2.6 - sin(b * 2) * .3, k); zR = lerp(zR, -.35, k); zL = lerp(zL, .35, k); } else if (st === 1) { aR = lerp(aR, -.7, k); aL = lerp(aL, -.7, k); fR = lerp(fR, -1.9 + sin(b * 2) * .4, k); fL = lerp(fL, -1.9 - sin(b * 2) * .4, k); zR = lerp(zR, -.9, k); zL = lerp(zL, .9, k); } else if (st === 2) { by += a % 1.9 / 1.9 * PI * 2 * k; zR = lerp(zR, -1.4, k); zL = lerp(zL, 1.4, k); aR = lerp(aR, 0, k); aL = lerp(aL, 0, k); fR = fL = -.2; } else { const o = sin(b) > 0; aR = lerp(aR, o ? -2.9 : -.3, k); aL = lerp(aL, o ? -.3 : -2.9, k); lR += (o ? -.7 : 0) * k; kR += (o ? 1 : 0) * k; lL += (o ? 0 : -.7) * k; kL += (o ? 0 : 1) * k; } }
    } }

    /* На кости */
    const B = J.body, bp = at('body'), leg = J.legL ? bp[1] * .5 : 0, dip = J.shinL ? (1 - cos(Math.min(kR, kL) * .5)) * leg * .9 : 0; B.position.set(bp[0] + px, bp[1] + abs(c) * .085 * r + br * .012 * q + up - low - dip, bp[2]); B.rotation.set(bx, by, bz);
    if (J.chest) { J.chest.rotation.set(cx, cy, cz); const b = 1 + br * .012; J.chest.scale.set(b, 1, b); } if (J.head) J.head.rotation.set(hx - bx * .55 - cx * .5, hy - by * .6 - cy * .55, hz - bz * .8);
    if (J.legL) { const drop = up - low - dip + br * .012 * q; J.legL.position.y = at('legL')[1] + drop * .96; J.legR.position.y = at('legR')[1] + drop * .96; J.legL.position.x = at('legL')[0] + px; J.legR.position.x = at('legR')[0] + px; J.legL.rotation.set(lL - kL * .32 * q, 0, zl); J.legR.rotation.set(lR - kR * .32 * q, 0, -zl); if (J.shinL) { J.shinL.rotation.x = kL; J.shinR.rotation.x = kR; J.footL.rotation.x = cl(-(lL + kL) * .55, -.6, .5); J.footR.rotation.x = cl(-(lR + kR) * .55, -.6, .5); } }
    if (J.armR) { J.armR.rotation.set(aR, yR, zR); J.armL.rotation.set(aL, yL, zL); if (J.foreR) { J.foreR.rotation.x = fR; J.foreL.rotation.x = fL; } }
    const tot = bx + cx; if (J.weapon) { const par = k0 === 'bow' ? aL + fL : aR + fR; J.weapon.rotation.set(-par - tot + wx, 0, wz); if (J.weapon2) J.weapon2.rotation.set(-(aL + fL) - tot + wx, 0, 0); }
    if (J.top) { v.sw2 = lerp(v.sw2 || 0, spin + (v.sp >= 0 ? 34 : 0), Math.min(1, dt * 6)); J.top.rotation.y += v.sw2 * dt; } if (J.wheel) J.wheel.rotation.z -= dt * (mv * .75 + .25 + (v.sp >= 0 ? 24 : 0)); if (J.bees) J.bees.rotation.y += dt * (1.6 + 2.4 * r);
    if (J.wingL) { const f = v.lag, w = sin(t * (2 + 15 * f + (v.at >= 0 || v.ct >= 0 ? 9 : 0))) * (.2 + .34 * f); J.wingL.rotation.set(0, .5 + w + f * .3, w * .15); J.wingR.rotation.set(0, -.5 - w - f * .3, -w * .15); }
    if (J.jaw) J.jaw.rotation.x = .06 + (br + 1) * .03 + (v.at >= 0 || v.ct >= 0 ? .42 * abs(sin(Math.max(v.at, v.ct) * 11)) : 0);
    if (J.eyes || J.lids) { v.bl = (v.bl == null ? Math.random() * 3 : v.bl) - dt; if (v.bl < -.13) v.bl = Math.random() < .2 ? .16 : 1.8 + Math.random() * 3.4; const sq = v.stn > .4 || (v.em && v.em.k === 'ha') || v.hx > .35; if (J.eyes) J.eyes.scale.y = v.bl < 0 ? .1 : sq ? .3 : 1; else J.lids.rotation.x = v.bl < 0 ? 1.5 : sq ? 1.1 : 0; }
    sway(v, dt, cl(mv * .1, 0, 1) * 1.15 + (u.dash ? .8 : 0) - cl((B.position.y - (v.py == null ? B.position.y : v.py)) / Math.max(dt, .004) * .16, -.6, .6) + sin(t * 2.3) * .045 + bx * .4, -v.turn * .1 + s * .1 * r + sin(t * 1.7) * .03); v.py = B.position.y;
  };

  /* Смерть: оседает на колени и валится набок либо падает навзничь */
  DB.deathPose = function (v, a) { const J = v.J, k = E.heavy(cl(a / .34, 0, 1)), k2 = E.leave(cl((a - .2) / .3, 0, 1)); if (!J.body) return 0; const alt = (v.dv || 0) % 2; if (J.shinL) { J.shinL.rotation.x = 1.5 * k * (1 - k2 * .7); J.shinR.rotation.x = 1.2 * k * (1 - k2 * .5); J.legL.rotation.x = -.5 * k; J.legR.rotation.x = -.2 * k; } if (J.head) J.head.rotation.x = (alt ? .5 : -.45) * k; if (J.armR) { J.armR.rotation.set(-.6 * k2, 0, -1.2 * k); J.armL.rotation.set(-.6 * k2, 0, 1.2 * k); if (J.foreR) { J.foreR.rotation.x = -.5; J.foreL.rotation.x = -.4; } } if (J.eyes) J.eyes.scale.y = .1; else if (J.lids) J.lids.rotation.x = 1.5; return k2; };

  /* Гребцы, лесные жители, Сом */
  DB.creepPose = function (V, v, u, dt, mv) {
    const J = v.J, K = u.kind, t = V.t + u.id * .7, on = mv > .4; v.run += ((on ? 1 : 0) - v.run) * Math.min(1, dt * 12); const r = v.run, q = 1 - r, at = n => J[n].userData.at; v.ph += mv * dt * (K === 'crabs' ? 3.4 : K === 'hogs' ? 3 : 2); const s = sin(v.ph), c = cos(v.ph), br = sin(t * 2.1);
    let hit = 0, win = 0; if (v.at >= 0) { v.at += dt; const a = v.at, d = v.ad; win = a < d ? E.out(a / d) : 0; hit = a >= d * .8 ? exp(-(a - d * .8) * 8) : 0; if (a > d + .5) v.at = -1; } if (v.hx > .01) v.hx *= exp(-dt * 10); const fl = v.hx || 0;
    const B = J.body; let y = abs(s) * .07 * r + br * .012 * q, bx = .1 * r - win * .2 + hit * .32 - fl * .35, bz = c * .07 * r, by = (win * -.35 + hit * .4);
    if (K === 'oar' || K === 'sling') { J.legL.rotation.x = s * .95 * r; J.legR.rotation.x = -s * .95 * r; J.armL.rotation.set(-s * .7 * r - .15, 0, .16); const A = K === 'oar' ? lerp(-.35 + s * .2 * r, -2.7, win) : lerp(-.4 + s * .2 * r, .7, win), Z = hit > 0 ? lerp(A, K === 'oar' ? -.75 : -2.1, hit) : A; J.armR.rotation.set(Z, 0, -.18); if (J.arm) J.arm.rotation.x = -Z * .85 - bx + hit * .9 - win * .4; J.head.rotation.set(-bx * .6, sin(t * .7) * .2 * q, -bz); v.bl = (v.bl || 1 + Math.random() * 3) - dt; }
    else if (K === 'raft') { y = sin(v.ph * 1.5) * .02; bx = -hit * .14; bz = sin(v.ph * 2) * .02; by = 0; for (const w of ['w1', 'w2', 'w3', 'w4']) J[w].rotation.x += mv * dt * 3.2; J.arm.rotation.x = -win * .3; J.arm.position.z = at('arm')[2] - hit * .32; }
    else if (K === 'toad') { const j = on ? abs(s) : 0; y = j * .5; bx = on ? c * .16 : hit * .3 - win * .2; const p = 1 + Math.max(0, sin(t * 1.6)) * .26 + win * .3; J.throat.scale.set(p, p, p); J.legL.rotation.x = J.legR.rotation.x = -j * .7; v.bl = (v.bl == null ? 2 : v.bl) - dt; if (v.bl < -.2) v.bl = 2 + Math.random() * 4; J.lids.rotation.x = v.bl < 0 ? .75 : -.35; J.lids.position.y = at('lids')[1] + (v.bl < 0 ? .02 : .06); }
    else if (K === 'snag') { J.legL.rotation.x = s * .7 * r; J.legR.rotation.x = -s * .7 * r; J.arm.rotation.set(s * .5 * r - win * 2.2 - hit * .9, 0, -.1 + br * .04); J.armL.rotation.set(-s * .5 * r - win * 1.2 - hit * .5, 0, .1 - br * .04); bz *= 1.6; }
    else if (K === 'hogs') { J.legL.rotation.x = J.leg2R.rotation.x = s * .9 * r; J.legR.rotation.x = J.leg2L.rotation.x = -s * .9 * r; bx = hit * .35 - win * .12; if (on) y = abs(s) * .1; }
    else if (K === 'crabs') { J.legL.rotation.z = abs(s) * .25 * r + br * .03; J.legR.rotation.z = -abs(c) * .25 * r - br * .03; bz = s * .1 * r; J.arm.rotation.set(-.2 - win * 1, win * .5 - hit * .6, 0); J.armL.rotation.set(-.2 - win * .8, -win * .5 + hit * .6, 0); J.arm.position.z = at('arm')[2] + hit * .4; y = .03 * br; }
    else if (K === 'strider') { const w = sin(t * 46) * .4; J.wL.rotation.set(0, 0, .25 + w); J.wR.rotation.set(0, 0, -.25 - w); J.legL.rotation.x = s * .3 * r; J.legR.rotation.x = -s * .3 * r; y = br * .06; }
    else if (K === 'catfish') { y = br * .1; bz = sin(t * .8) * .04; bx = -win * .16 + hit * .26; by = sin(t * .5) * .06; J.jaw.rotation.x = .05 + (br + 1) * .03 + win * .4 - hit * .1; J.wL.rotation.set(sin(t * 1.4) * .12, sin(t * 1.7) * .22, 0); J.wR.rotation.set(sin(t * 1.4 + .8) * .12, -sin(t * 1.7 + .6) * .22, 0); J.w3.rotation.y = sin(t * 2) * .2; J.w4.rotation.y = -sin(t * 2 + .5) * .2; J.armL.rotation.z = sin(t * 1.9) * .24; J.armR.rotation.z = -sin(t * 1.9 + .4) * .24; }
    if (J.legL && K !== 'toad' && K !== 'crabs' && K !== 'strider') { J.legL.position.y = at('legL')[1] + y * .5; J.legR.position.y = at('legR')[1] + y * .5; }
    B.position.y = at('body')[1] + y; B.rotation.set(bx, by, bz); const sq = 1 - fl * .12; B.scale.set(2 - sq, sq, 2 - sq); sway(v, dt, cl(mv * .12, 0, 1) + (B.position.y - (v.py == null ? B.position.y : v.py)) / Math.max(dt, .004) * -.1 + hit * .8, s * .1 * r); v.py = B.position.y;
  };
})(typeof window !== 'undefined' ? window : globalThis);
