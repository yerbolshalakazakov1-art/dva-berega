/* Два Берега: картинка после отрисовки. Свечение ярких мест, цвет, виньетка.
   Сцена рисуется в буфер сразу в sRGB, чтобы шейдеры эффектов выглядели так же, как напрямую на экране. */
(function (root) {
  'use strict';
  const DB = root.DB, T = root.THREE, V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pass = (fs, un) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform vec2 px;' + fs, uniforms: Object.assign({ a: { value: null }, px: { value: new T.Vector2() } }, un), depthTest: false, depthWrite: false });
  class Post {
    constructor(r) {
      this.r = r; const rt = (s) => { const t = new T.WebGLRenderTarget(4, 4, { samples: s || 0, depthBuffer: !!s, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); t.texture.generateMipmaps = false; return t; };
      this.main = rt(4); this.main.texture.colorSpace = T.SRGBColorSpace; this.main.texture.internalFormat = 'RGBA8'; this.main.isXRRenderTarget = true; this.B = [rt(), rt(), rt(), rt()]; this.C = [rt(), rt(), rt()];
      this.s = new T.Scene(); this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2), null); this.q.frustumCulled = false; this.s.add(this.q);
      const K4 = 'vec3 k=(texture2D(a,u+px*vec2(-1.,-1.)).rgb+texture2D(a,u+px*vec2(1.,-1.)).rgb+texture2D(a,u+px*vec2(-1.,1.)).rgb+texture2D(a,u+px*vec2(1.,1.)).rgb)*.25;';
      this.pre = pass(`void main(){${K4}float m=max(k.r,max(k.g,k.b));float w=smoothstep(.84,1.,m);gl_FragColor=vec4(k*w,1.);}`); this.dn = pass(`void main(){${K4}gl_FragColor=vec4(k,1.);}`);
      this.up = pass(`uniform sampler2D b;void main(){vec3 k=(texture2D(a,u+px*vec2(-1.,0.)).rgb+texture2D(a,u+px*vec2(1.,0.)).rgb+texture2D(a,u+px*vec2(0.,-1.)).rgb+texture2D(a,u+px*vec2(0.,1.)).rgb)*.17+(texture2D(a,u+px*vec2(-.7,-.7)).rgb+texture2D(a,u+px*vec2(.7,-.7)).rgb+texture2D(a,u+px*vec2(-.7,.7)).rgb+texture2D(a,u+px*vec2(.7,.7)).rgb)*.08;gl_FragColor=vec4(k*.85+texture2D(b,u).rgb,1.);}`, { b: { value: null } });
      this.out = pass(`uniform sampler2D b;uniform float t,sat,tilt,vig,glow;uniform vec2 foc;
      vec3 S(vec2 p){return texture2D(a,p).rgb;}
      void main(){vec3 c;float d=tilt*smoothstep(.16,.62,length((u-foc)*vec2(1.25,.72)));if(d>.02){vec2 r=px*d;c=S(u)*.16;for(int i=0;i<14;i++){float g=float(i)*2.39996,q=sqrt((float(i)+.5)/14.);c+=S(u+vec2(cos(g),sin(g))*q*r)*.06;}}else c=S(u);
      vec3 bl=texture2D(b,u).rgb;c=1.-(1.-c)*(1.-min(bl*glow,vec3(1.)));
      float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),.1);c+=mix(vec3(-.006,-.004,.022),vec3(.016,.007,-.014),smoothstep(.1,.85,l));
      vec2 q=(u-.5)*vec2(1.,.92);c*=1.-vig*smoothstep(.36,.82,length(q));
      c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(c,1.);}`, { b: { value: null }, t: { value: 0 }, sat: { value: 1.08 }, tilt: { value: 0 }, vig: { value: .2 }, glow: { value: .4 }, foc: { value: new T.Vector2(.5, .5) } });
      this.sat = 1.08; this.tilt = 0; this.w = 0;
    }
    size(w, h) { w = Math.max(8, w | 0); h = Math.max(8, h | 0); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.main.setSize(w, h); let x = w, y = h; this.B.forEach((b, i) => { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); b.setSize(x, y); if (i < 3) this.C[i].setSize(x, y); }); }
    go(m, a, to) { m.uniforms.a.value = a.texture; m.uniforms.px.value.set(1 / a.width, 1 / a.height); this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.c); }
    render(scene, cam, t) {
      const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam); const au = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false;
      this.go(this.pre, this.main, this.B[0]); for (let i = 1; i < 4; i++) this.go(this.dn, this.B[i - 1], this.B[i]); let p = this.B[3]; for (let i = 2; i >= 0; i--) { this.up.uniforms.b.value = this.B[i].texture; this.go(this.up, p, this.C[i]); p = this.C[i]; }
      const o = this.out.uniforms; o.b.value = p.texture; o.t.value = t % 10; o.sat.value += (this.sat - o.sat.value) * .06; o.tilt.value = this.tilt * this.h / 900; this.go(this.out, this.main, null); r.autoClear = au; r.shadowMap.autoUpdate = sh;
    }
  }
  DB.Post = Post;
})(window);
