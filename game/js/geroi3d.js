/* Два Берега: АрсенТОР и БанкАя. Фигуры из Blender (arsentor-mesh.js, bankaya-mesh.js) на костях игры.
   Материал, отражения и обводка общие с Миратом (molniya.js). Облики красят только ткань по карте «цвет 1 / цвет 2 / цвет 3». */
(function () {
  'use strict';
  const DB = window.DB, T = window.THREE, Q = DB.models, X = DB.GEROI3D || {}, M3 = DB.M3, base = Q.hero, KEYS = ['map', 'emit', 'orm', 'norm', 'cloth'], IMG = {}, CC = {};
  const old = DB.ready; DB.ready = Promise.all([old].concat(...Object.keys(X).map(id => { const o = IMG[id] = {}; return KEYS.map(k => { const i = o[k] = new Image(); i.src = X[id][k]; return i.decode().catch(() => { o[k] = null; }); }); })));
  /* jacket / shirt / pants здесь просто три краски карты одежды: у АрсенТОРа плащ, мех, юбка; у БанкАи камзол, рубашка со штанами, кошели */
  const HERO = {
    arsentor: { sc: 1.34, hot: [.9, .45, .08], look: [null, { jacket: '#93a6bd', shirt: '#c3c7cf', pants: '#46546b' }, { jacket: '#4a2458', shirt: '#2c2933', pants: '#191822', metal: '#8f7f9e' }] },
    bankaya: { sc: 1.2, hot: [.9, .62, .1], look: [null, { jacket: '#0f6a52', shirt: '#f2efe2' }, { jacket: '#8f1f2c', shirt: '#2b2630' }] }
  };
  let ENV = null, EDGE = null;
  function data(id) {
    if (CC[id]) return CC[id]; const M = X[id], H = HERO[id], im = IMG[id], dec = M3.dec, n = M.v, weak = !Q.CFG.hi, q = dec(M.P, Uint16Array), P = new Float32Array(n * 3), N = dec(M.N, Int8Array), I = dec(M.I, Uint16Array), O = dec(M.O, Uint8Array); for (let i = 0; i < n * 3; i++) P[i] = q[i] / 65535 * M.s + M.lo[i % 3];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('uv', new T.BufferAttribute(dec(M.U, Uint16Array), 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(dec(M.J, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(dec(M.W, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere();
    const ok = i => O[i >> 3] >> (7 - (i & 7)) & 1, L = [], LP = new Float32Array(n * 3); for (let i = 0; i < I.length; i += 3) if (ok(I[i]) && ok(I[i + 1]) && ok(I[i + 2])) L.push(I[i], I[i + 1], I[i + 2]); for (let i = 0; i < n * 3; i++) LP[i] = P[i] - N[i] / 127 * .013;
    const ln = g.clone(); ln.setAttribute('position', new T.BufferAttribute(LP, 3)); ln.setAttribute('color', new T.BufferAttribute(new Uint8Array(n * 3).fill(20), 3, true)); ln.setIndex(new T.BufferAttribute(new Uint16Array(L), 1));
    const lid = M.eye && [new T.SphereGeometry(1, 16, 10), new T.MeshStandardMaterial({ color: M.skin, roughness: .7 }), new T.TorusGeometry(1, .07, 6, 16, PI), new T.MeshBasicMaterial({ color: '#2a1a16' })];
    ENV = ENV || M3.sky(); const t = (k, c) => M3.tex(im[k], k, c, weak); return CC[id] = { g, ln, lid, weak, map: t('map', 1), emit: t('emit', 1), orm: t('orm', 0), norm: weak ? null : t('norm', 0), cloth: t('cloth', 0), ref: M.ref, hot: H.hot, sph: new T.Sphere(g.boundingSphere.center.clone(), g.boundingSphere.radius * 1.45), env: ENV };
  }
  const PI = Math.PI;
  function make(id, skin) {
    EDGE = EDGE || [M3.edge(Q.lineMat, 0), M3.edge(Q.hotMat, 1)];
    const M = X[id], H = HERO[id], D = data(id), g = new T.Group(), J = {}, K = M.k, h = M.at.head, G = Object.assign({}, M.at, { eyes: [h[0], h[1] + .2 * K, h[2] + .2 * K] }), PAR = Object.assign({ eyes: 'head' }, M.par), ORDER = M.bones.concat('eyes'), drv = new T.Object3D(), flap = {}; g.add(drv);
    for (const k of ORDER) { const b = J[k] = new T.Bone(), p = PAR[k], o = p ? G[p] : [0, 0, 0]; b.name = k; b.userData.at = G[k].map((x, i) => x - o[i]); b.position.set(...b.userData.at); } for (const k of ORDER) (PAR[k] ? J[PAR[k]] : g).add(J[k]);
    // нижняя половина плаща (или пола камзола) отходит вместе с бедром, чтобы нога не протыкала ткань
    for (const k of M.flap) { flap[k] = new T.Bone(); J[k].add(flap[k]); }
    drv.updateMatrixWorld = () => { for (const k in M.min) if (J[k].rotation.x < M.min[k]) J[k].rotation.x = M.min[k]; for (const k of M.flap) { const s = k.slice(-1), l = J['leg' + s].rotation, u = PAR[k] in J && /tail/.test(PAR[k]) ? J[PAR[k]].rotation.x : 0, t = J[k].rotation, c = flap[k].rotation; c.x = Math.max(0, l.x - t.x - u) * .92; c.z = (s === 'R' ? Math.min(0, l.z - t.z) : Math.max(0, l.z - t.z)) * .8; } };
    const I = new T.Matrix4(), sk = new T.Skeleton(M.bones.map(k => flap[k] || J[k]), M.bones.map(k => new T.Matrix4().makeTranslation(-G[k][0], -G[k][1], -G[k][2]))), mat = Object.assign(M3.material(D, H.look[skin]), { side: T.DoubleSide }), mesh = new T.SkinnedMesh(D.g, mat), line = new T.SkinnedMesh(D.ln, EDGE[0]); line.userData.m = EDGE; for (const q of [mesh, line]) { q.boundingSphere = D.sph; q.bind(sk, I); g.add(q); } mesh.castShadow = true;
    if (M.eye) { const lids = [0, 1].flatMap(i => { const e = M.eye[i], z = M.lid, a = new T.Mesh(D.lid[0], D.lid[1]), b = new T.Mesh(D.lid[2], D.lid[3]); a.position.set(...e); a.scale.set(z[0], z[1], z[2]); b.position.set(e[0], e[1] - z[1] * .28, e[2] + z[2] * .6); b.scale.set(z[0] * .9, z[1] * .55, z[2] * 2); b.rotation.x = PI + .3; a.visible = b.visible = false; J.head.add(a, b); return [a, b]; }); mesh.onBeforeRender = () => { const s = J.eyes.scale.y < .5; for (const q of lids) q.visible = s; }; }
    const sp = M.sway.map(([k, a, c, q]) => ({ j: J[k], k: a, c, g: q, a: 0, x: 0, z: 0, vx: 0, vz: 0, rx: 0, w: 1 })); g.scale.setScalar(H.sc); g.userData = { J, mat, line, sp, mesh, sk, id }; return g;
  }
  Q.hero = (id, skin) => X[id] ? make(id, skin || 0) : base(id, skin);
})();
