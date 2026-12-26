/* Два Берега: Молния. Фигура из Blender (molniya-mesh.js) на костях игры: все позы и пружины общие с остальными героями.
   Живые разряды вокруг неё собирает bodies.js, облики красят одежду по карте «куртка / футболка / штаны». */
(function () {
  'use strict';
  const DB = window.DB, T = window.THREE, Q = DB.models, M = DB.MOLNIYA3D || { bones: [] }, base = Q.hero, ID = 'molniya', KEYS = ['map', 'emit', 'orm', 'norm', 'cloth'];
  const dec = (s, A) => new A(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), img = {}; let C = null;
  /* Картинки раскрываются до сборки героев: main.js ждёт это обещание. В фоновой вкладке decode() молчит, пока на неё не посмотрят, поэтому ждём его недолго */
  const pic = DB.pic = (o, k, src) => new Promise(r => { const i = o[k] = new Image(); i.onerror = () => { o[k] = null; r(); }; i.onload = () => { setTimeout(r, 500); i.decode().then(r, r); }; i.src = src; });
  DB.ready = Promise.all(!DB.MOLNIYA3D ? [] : KEYS.map(k => pic(img, k, M[k])));

  const PAR = { chest: 'body', head: 'chest', eyes: 'head', armR: 'chest', armL: 'chest', foreR: 'armR', foreL: 'armL', shinR: 'legR', shinL: 'legL', footR: 'shinR', footL: 'shinL', tailR: 'body', tailL: 'body', coil: 'chest', bees: 'body' }, ORDER = M.bones.concat(['eyes', 'coil', 'bees']);
  const LOOK = [null, { jacket: '#b9b7c6', shirt: '#3a4a6a' }, { jacket: '#2f56a8', shirt: '#e8f4ff', pants: '#22283a', metal: '#a9ecff' }];

  const GAP = { map: [96, 92, 104, 255], emit: [0, 0, 0, 255], orm: [255, 200, 0, 255], cloth: [0, 0, 0, 255] }; // если картинка не раскрылась, герой просто серый, игра идёт дальше
  function tex(i, k, srgb, weak) {
    if (!i) { if (k === 'norm') return null; const d = new T.DataTexture(new Uint8Array(GAP[k]), 1, 1); d.needsUpdate = true; return d; } if (weak) { const c = document.createElement('canvas'); c.width = c.height = i.width / 2; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i = c; }
    const t = new T.Texture(i); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = weak ? 2 : 8; t.needsUpdate = true; return t;
  }
  /* Отражения для кожи и латуни: тёплый верх, лиловый низ, два мягких окна */
  function sky() {
    const w = 128, h = 64, d = new Float32Array(w * h * 4), g = (x, c, s) => Math.exp(-((x - c) * (x - c)) / (2 * s * s));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = j / (h - 1), u = i / w, k = Math.max(0, Math.min(1, (v - .42) / .2)), a = g(u, .3, .05) * g(v, .7, .09) * 7, b = g(u, .82, .035) * g(v, .62, .12) * 4, o = (j * w + i) * 4; d[o] = .16 + .5 * k + a + b * .35; d[o + 1] = .13 + .42 * k + a * .93 + b * .75; d[o + 2] = .22 + .42 * k + a * .82 + b; d[o + 3] = 1; }
    const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.colorSpace = T.LinearSRGBColorSpace; t.needsUpdate = true; return t;
  }
  function data() {
    if (C) return C; const n = M.v, weak = !Q.CFG.hi, q = dec(M.P, Uint16Array), P = new Float32Array(n * 3), N = dec(M.N, Int8Array), I = dec(M.I, Uint16Array), O = dec(M.O, Uint8Array); for (let i = 0; i < n * 3; i++) P[i] = q[i] / 65535 * M.s + M.lo[i % 3];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('uv', new T.BufferAttribute(dec(M.U, Uint16Array), 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(dec(M.J, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(dec(M.W, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere();
    // обводка тоньше общей и без лица: брови и губы уже нарисованы
    const ok = i => O[i >> 3] >> (7 - (i & 7)) & 1, L = [], LP = new Float32Array(n * 3); for (let i = 0; i < I.length; i += 3) if (ok(I[i]) && ok(I[i + 1]) && ok(I[i + 2])) L.push(I[i], I[i + 1], I[i + 2]); for (let i = 0; i < n * 3; i++) LP[i] = P[i] - N[i] / 127 * .013;
    const ln = g.clone(); ln.setAttribute('position', new T.BufferAttribute(LP, 3)); ln.setAttribute('color', new T.BufferAttribute(new Uint8Array(n * 3).fill(20), 3, true)); ln.setIndex(new T.BufferAttribute(new Uint16Array(L), 1));
    const skin = '#ecb79d', lid = [new T.SphereGeometry(1, 16, 10), new T.MeshStandardMaterial({ color: skin, roughness: .7 }), new T.TorusGeometry(1, .07, 6, 16, Math.PI), new T.MeshBasicMaterial({ color: '#2a1a16' })];
    return C = { g, ln, lid, weak, map: tex(img.map, 'map', 1, weak), emit: tex(img.emit, 'emit', 1, weak), orm: tex(img.orm, 'orm', 0, weak), norm: weak ? null : tex(img.norm, 'norm', 0), cloth: tex(img.cloth, 'cloth', 0, weak), ref: M.ref, hot: [.05, .5, .9], sph: new T.Sphere(g.boundingSphere.center.clone(), g.boundingSphere.radius * 1.45), env: sky() };
  }
  function material(D, look) {
    const m = new T.MeshStandardMaterial({ map: D.map, normalMap: D.norm, roughnessMap: D.orm, metalnessMap: D.orm, aoMap: D.orm, roughness: 1, metalness: 1, envMap: D.env, envMapIntensity: .75, aoMapIntensity: .8 }), cl = (c, r) => { const q = new T.Color(c || '#000000'); return new T.Vector4(q.r, q.g, q.b, c ? 1 / r : 0); }; m.normalScale.set(.9, .9); m.userData.hot = { value: 0 };
    m.onBeforeCompile = s => {
      s.uniforms.uHot = m.userData.hot; s.uniforms.uHotC = { value: new T.Vector3(...D.hot) }; s.uniforms.uT = Q.UT; s.uniforms.uRim = Q.RIM; s.uniforms.glowMap = { value: D.emit }; if (look) { s.uniforms.clothMap = { value: D.cloth }; s.uniforms.uJ = { value: cl(look.jacket, D.ref[0]) }; s.uniforms.uS = { value: cl(look.shirt, D.ref[1]) }; s.uniforms.uP = { value: cl(look.pants, D.ref[2]) }; s.uniforms.uM = { value: cl(look.metal, .35) }; }
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D glowMap;uniform float uHot,uT;uniform vec3 uRim,uHotC;${look ? `
      uniform sampler2D clothMap;uniform vec4 uJ,uS,uP,uM;
      vec3 dye(vec3 c,vec4 q,float k){float l=dot(c,vec3(.3,.59,.11))*q.a;return q.a>0.?mix(c,q.rgb*mix(1.,clamp(l,0.,1.6),.7),k):c;}` : ''}`).replace('#include <map_fragment>', `#include <map_fragment>
      {float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));vec3 d0=diffuseColor.rgb;diffuseColor.rgb=mix(vec3(l),d0,1.12)*1.32+vec3(.008,.009,.014);${look ? `
      vec3 k=texture2D(clothMap,vMapUv).rgb;float mt=smoothstep(.45,.7,texture2D(metalnessMap,vMapUv).b);diffuseColor.rgb=dye(dye(dye(dye(diffuseColor.rgb,uJ/vec4(1.,1.,1.,1.32),k.r),uS/vec4(1.,1.,1.,1.32),k.g),uP/vec4(1.,1.,1.,1.32),k.b),uM,mt);` : ''}}`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=texture2D(glowMap,vMapUv).rgb*(1.55+.1*sin(uT*5.+vMapUv.y*30.)+uHot*1.5);').replace('#include <opaque_fragment>', 'float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=uRim*fr*(.05+diffuseColor.rgb*.5)*(.35+.9*saturate(normal.y*.6+.4))+uHotC*fr*uHot*.5;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'molniya' + (look ? 1 : 0); return m;
  }
  /* Обводка чуть глубже самой фигуры: контур по краям есть, а сквозь складки одежды не проступает */
  const edge = (o, k) => { const m = o.clone(); m.onBeforeCompile = s => { o.onBeforeCompile(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 far=projectionMatrix*(mvPosition+vec4(normalize(mvPosition.xyz)*.09,0.));gl_Position.z=far.z/far.w*gl_Position.w;'); }; m.customProgramCacheKey = () => 'edge' + k; return m; };
  let EDGE = null;
  function make(skin) {
    if (!EDGE) EDGE = [edge(Q.lineMat, 0), edge(Q.hotMat, 1)];
    const D = data(), g = new T.Group(), J = {}, K = M.k, h = M.at.head, G = Object.assign({}, M.at, { eyes: [h[0], h[1] + .2 * K, h[2] + .2 * K], coil: [0, 1.72 * K, 0], bees: [0, 1.42 * K, 0] }), I = new T.Matrix4();
    // пола плаща отходит вместе с бедром, чтобы нога не протыкала кожу; этот объект обновляется раньше костей
    const drv = new T.Object3D(); g.add(drv);
    for (const k of ORDER) { const b = J[k] = new T.Bone(), p = PAR[k], o = p ? G[p] : [0, 0, 0]; b.name = k; b.userData.at = G[k].map((x, i) => x - o[i]); b.position.set(...b.userData.at); } for (const k of ORDER) (PAR[k] ? J[PAR[k]] : g).add(J[k]);
    const flap = { tailR: new T.Bone(), tailL: new T.Bone() }; for (const k in flap) J[k].add(flap[k]);
    drv.updateMatrixWorld = () => { for (const s of ['R', 'L']) { const l = J['leg' + s].rotation, t = J['tail' + s].rotation, c = flap['tail' + s].rotation; c.x = Math.max(0, l.x - t.x) * .92; c.z = (s === 'R' ? Math.min(0, l.z - t.z) : Math.max(0, l.z - t.z)) * .8; } };
    const sk = new T.Skeleton(M.bones.map(k => flap[k] || J[k]), M.bones.map(k => new T.Matrix4().makeTranslation(-G[k][0], -G[k][1], -G[k][2]))), mat = material(D, LOOK[skin]), mesh = new T.SkinnedMesh(D.g, mat), line = new T.SkinnedMesh(D.ln, EDGE[0]); line.userData.m = EDGE; for (const q of [mesh, line]) { q.boundingSphere = D.sph; q.bind(sk, I); g.add(q); } mesh.castShadow = true;
    // разряды: сетка из bodies.js, её суставы сажаем на новые кости
    const v = base(ID, skin).userData, nm = v.sk.bones.map(b => Object.keys(v.J).find(k => v.J[k] === b)), arcs = new T.SkinnedMesh(v.mesh.geometry, v.mat); arcs.bind(new T.Skeleton(nm.map(k => J[k] || J.body), v.sk.boneInverses.map((q, i) => { const k = nm[i], c = K * (k === 'head' ? .62 : k === 'coil' ? .72 : /arm|fore/.test(k) ? .8 : 1); return new T.Matrix4().makeScale(c, c, c).multiply(q); })), I); arcs.boundingSphere = D.sph; g.add(arcs); v.mat.userData.hot = mat.userData.hot;
    const lids = [-1, 1].flatMap(s => { const e = M.eye[s < 0 ? 0 : 1], a = new T.Mesh(D.lid[0], D.lid[1]), b = new T.Mesh(D.lid[2], D.lid[3]); a.position.set(...e); a.scale.set(.045 * K, .029 * K, .03 * K); b.position.set(e[0], e[1] - .008 * K, e[2] + .018 * K); b.scale.set(.04 * K, .016 * K, .06 * K); b.rotation.x = Math.PI + .3; a.visible = b.visible = false; J.head.add(a, b); return [a, b]; });
    mesh.onBeforeRender = () => { const s = J.eyes.scale.y < .5; for (const q of lids) q.visible = s; arcs.visible = mat.opacity > .9; };
    const sp = [['tailR', 46, 4.4], ['tailL', 42, 4]].map(([k, a, c]) => ({ j: J[k], k: a, c, g: .6, a: 0, x: 0, z: 0, vx: 0, vz: 0, rx: 0, w: 1 })); g.scale.setScalar(1.24); g.userData = { J, mat, line, sp, mesh, sk, id: ID }; return g;
  }
  DB.M3 = { dec, tex, sky, material, edge }; // этими же заготовками пользуется geroi3d.js
  Q.hero = (id, skin) => id === ID && DB.MOLNIYA3D ? make(skin || 0) : base(id, skin);
})();
