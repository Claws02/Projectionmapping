
/* ============================ 6. WEBGL2 RENDERER (same code in both windows) ============================ */
const VERT = `#version 300 es
in vec2 a_pos; in vec2 a_uv; out vec2 v_canvasPos; out vec2 v_uv;
void main(){ v_canvasPos=a_pos; v_uv=a_uv; gl_Position=vec4(a_pos.x*2.-1.,1.-a_pos.y*2.,0.,1.); }`;
/* v2 shaders ran on WebGL1. They still run, unchanged, into a flat texture that is then warped. */
const VERT_OLD = `attribute vec2 a_pos; attribute vec2 a_uv; varying vec2 v_canvasPos;
void main(){ v_canvasPos=a_pos; gl_Position=vec4(a_pos*2.-1.,0.,1.); }`;
const FRAG_TEX = PRELUDE + `
uniform sampler2D u_tex; uniform vec4 u_crop; uniform vec4 u_keyColor; uniform vec2 u_keyRange;
vec2 chroma(vec3 c){ return vec2(-.169*c.r-.331*c.g+.5*c.b, .5*c.r-.419*c.g-.081*c.b); }
void main(){
  bool inside; vec2 uv=surfaceUV(inside);
  if(!inside) discard;
  vec4 c=texture(u_tex,u_crop.xy+uv*u_crop.zw);
  float a=c.a;
  if(u_keyColor.a>1.5){
    float d=distance(chroma(c.rgb),chroma(u_keyColor.rgb));
    float k=smoothstep(u_keyRange.x,u_keyRange.x+u_keyRange.y,d);
    if(u_keyColor.g>u_keyColor.r&&u_keyColor.g>u_keyColor.b) c.g=mix(min(c.g,max(c.r,c.b)),c.g,smoothstep(0.,.35,d-u_keyRange.x));
    a*=k;
  } else if(u_keyColor.a>.5){
    a*=smoothstep(u_keyRange.x,u_keyRange.x+u_keyRange.y,max(c.r,max(c.g,c.b)));
  }
  fragColor=vec4(calibrate(c.rgb),a*u_opacity);
}`;
/* Signed distance to the polygon in picture pixels: one shader does hard edges, feather and invert. */
const FRAG_MASK = `#version 300 es
precision highp float; precision highp int;
in vec2 v_canvasPos; out vec4 fragColor;
uniform vec2 u_pts[${MAX_MASK_PTS}]; uniform int u_n; uniform vec2 u_px; uniform float u_feather, u_invert;
void main(){
  vec2 p=v_canvasPos*u_px; float d=1e9; bool inside=false;
  for(int i=0;i<${MAX_MASK_PTS};i++){
    if(i>=u_n) break;
    vec2 a=u_pts[i]*u_px, b=u_pts[i==0?u_n-1:i-1]*u_px, e=b-a, w=p-a;
    vec2 q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-6),0.,1.); d=min(d,dot(q,q));
    if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  float s=inside?-sqrt(d):sqrt(d), f=max(u_feather,1.);
  float m=smoothstep(f*.5,-f*.5,s);
  fragColor=vec4(0.,0.,0.,mix(m,1.-m,u_invert));
}`;
const FRAG_BLIT = `#version 300 es
precision highp float; in vec2 v_canvasPos; out vec4 fragColor; uniform sampler2D u_tex; uniform float u_mix;
void main(){ fragColor=vec4(texture(u_tex,vec2(v_canvasPos.x,1.-v_canvasPos.y)).rgb,u_mix); }`;
const FRAG_DOT = `#version 300 es
precision highp float; in vec2 v_canvasPos; out vec4 fragColor; uniform vec2 u_at, u_px; uniform float u_frame;
void main(){
  vec2 p=v_canvasPos*u_px;
  if(u_frame>.5){ vec2 e=min(p,u_px-p); vec2 c=abs(p-u_px*.5);
    float on=max(step(min(e.x,e.y),4.),max(step(c.x,1.)*step(c.y,24.),step(c.y,1.)*step(c.x,24.)));
    fragColor=vec4(vec3(on),1.); return; }
  float d=distance(p,u_at*u_px); fragColor=vec4(1.,.25,.2,smoothstep(3.6,2.2,d));
}`;

const PRESET_CODE = new Set(Object.values(D).map(d => d.code));
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.mesh = new Map(); this.flat = new Map(); this.tex = new Map();
    this.uni = new Float32Array(MAX_MASK_PTS * 2);
    this.held = null; this.fadeId = null;
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!this.gl) return;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); });
    this.setup();
  }
  setup() {
    const gl = this.gl;
    this.progs = new Map(); this.mesh.clear(); this.flat.clear(); this.tex.clear();
    this.fx = null; this.hold = null; this.held = null;
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.quad = this.vao(); this.full = this.vao();
    this.fill(this.quad, new Float32Array(16));
    this.fill(this.full, new Float32Array([0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1]));
    this.pTex = this.link('tex', VERT, FRAG_TEX); this.pMask = this.link('mask', VERT, FRAG_MASK);
    this.pBlit = this.link('blit', VERT, FRAG_BLIT); this.pDot = this.link('dot', VERT, FRAG_DOT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  }
  vao() {
    const gl = this.gl, v = gl.createVertexArray(), b = gl.createBuffer(), i = gl.createBuffer();
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { v, b, i, n: 6 };
  }
  fill(o, verts, ix) {
    const gl = this.gl;
    gl.bindVertexArray(o.v); gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    if (ix && ix.length !== o.n) { gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); o.n = ix.length; }
  }
  /* Programs are cached by their text. link() starts the compile; done() reads the result. */
  link(key, vs, fs) {
    const gl = this.gl, mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const o = { p: gl.createProgram(), vs: mk(gl.VERTEX_SHADER, vs), fs: mk(gl.FRAGMENT_SHADER, fs), state: 0, err: null, u: new Map() };
    gl.attachShader(o.p, o.vs); gl.attachShader(o.p, o.fs);
    gl.bindAttribLocation(o.p, 0, 'a_pos'); gl.bindAttribLocation(o.p, 1, 'a_uv');
    gl.linkProgram(o.p); this.progs.set(key, o);
    return o;
  }
  done(o) {
    if (o.state) return o.state > 0;
    const gl = this.gl;
    if (gl.getProgramParameter(o.p, gl.LINK_STATUS)) o.state = 1;
    else {
      o.state = -1;
      o.err = (gl.getShaderInfoLog(o.fs) || gl.getProgramInfoLog(o.p) || 'The shader did not link.').replace(/\0/g, '').trim();
      gl.deleteProgram(o.p);
    }
    gl.deleteShader(o.vs); gl.deleteShader(o.fs);
    return o.state > 0;
  }
  ready(o) { return o.state !== 0 || !this.par || this.gl.getProgramParameter(o.p, this.par.COMPLETION_STATUS_KHR); }
  static isOld(code) { return /\bvoid\s+main\s*\(/.test(code); }
  program(code) {
    const old = Renderer.isOld(code), key = (old ? 'o' : 'd') + code;
    const o = this.progs.get(key) || this.link(key, old ? VERT_OLD : VERT, old ? code : PRELUDE + code + DESIGN_MAIN);
    o.old = old; o.seen = performance.now(); return o;
  }
  /* Compile without touching what is on screen. Returns null or the error text. */
  test(code) {
    if (!this.gl) return 'WebGL2 is not available in this browser.';
    if (!Renderer.isOld(code) && !/\bvec3\s+design\s*\(\s*(in\s+)?vec2\s+\w+\s*\)/.test(code)) return 'ERROR: 0:1: write a function called  vec3 design(vec2 uv)';
    const o = this.program(code);
    if (this.done(o)) return null;
    this.progs.delete((o.old ? 'o' : 'd') + code);
    return o.err;
  }
  loc(o, name) { let l = o.u.get(name); if (l === undefined) { l = this.gl.getUniformLocation(o.p, name); o.u.set(name, l); } return l; }
  target(w, h) {
    const gl = this.gl, t = { w, h, ms: gl.createFramebuffer(), rb: gl.createRenderbuffer(), fb: gl.createFramebuffer(), tex: gl.createTexture() };
    gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.RGBA8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.rb);
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); this.texParams();
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    return t;
  }
  freeTarget(t) { const gl = this.gl; if (t) { gl.deleteFramebuffer(t.ms); gl.deleteFramebuffer(t.fb); gl.deleteRenderbuffer(t.rb); gl.deleteTexture(t.tex); } }
  resolve(t) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fb);
    gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  texParams() {
    const gl = this.gl;
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  texture(key) {
    let t = this.tex.get(key);
    if (!t) { t = { t: this.gl.createTexture(), stamp: null, seen: 0 }; this.tex.set(key, t); this.gl.bindTexture(this.gl.TEXTURE_2D, t.t); this.texParams(); }
    t.seen = performance.now(); return t;
  }
  upload(t, src) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); return true; } catch (e) { jsErrors.push(e.message); return false; }
  }
  resize(w, h) {
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w; this.canvas.height = h; this.stale = true;   // resizing blanks the canvas, so the next frame must draw
    this.freeTarget(this.fx); this.freeTarget(this.hold); this.fx = this.hold = this.held = null;
  }

  audioUniforms(o, react) {
    const gl = this.gl, a = audioNow;
    gl.uniform1f(this.loc(o, 'u_bass'), a.bass * react); gl.uniform1f(this.loc(o, 'u_mid'), a.mid * react);
    gl.uniform1f(this.loc(o, 'u_high'), a.high * react); gl.uniform1f(this.loc(o, 'u_beat'), a.beat * react);
    gl.uniform1f(this.loc(o, 'u_level'), a.level * react);
    const s = this.loc(o, 'u_spectrum[0]');
    if (s) { for (let i = 0; i < 32; i++) this.uni[i] = Math.min(1.2, a.spec[i] * react); gl.uniform1fv(s, this.uni, 0, 32); }
  }
  lookUniforms(o, l, phase, speed) {
    const gl = this.gl;
    gl.uniform1f(this.loc(o, 'u_time'), phase); gl.uniform1f(this.loc(o, 'u_speed'), speed); gl.uniform1f(this.loc(o, 'u_scale'), l.scale);
    ['color', 'color2', 'color3'].forEach(k => { const u = this.loc(o, 'u_' + k); if (u) gl.uniform3fv(u, hexRgb(l[k])); });
    this.audioUniforms(o, l.react);
  }
  drawLayers(layers, t, slot) {
    const solo = layers.some(l => l.solo && l.type === 'quad');
    for (const l of layers) {
      if (!l.visible) continue;
      if (l.type === 'mask') this.drawMask(l); else if (!solo || l.solo) this.drawQuad(l, t, slot);
    }
  }
  drawQuad(l, t, slot) {
    const gl = this.gl, stage = this.canvas.width / this.canvas.height;
    let texKey = null, o;
    if (l.source === 'shader') {
      o = this.program(l.glsl || D[l.preset].code);
      if (!this.done(o)) o = this.program(D[l.preset].code);
      if (!this.done(o)) return;
      if (o.old) { texKey = this.drawOld(l, o, t, slot); o = this.pTex; }
    } else {
      texKey = media.frame(this, l, t);
      if (!texKey) return;                                 // nothing loaded: the surface stays dark
      o = this.pTex;
    }
    if (!this.done(o)) return;
    let shape = this.quad, invH = null;
    if (l.warp === 'mesh') {
      const id = slot + l.id, key = l.mesh.cols + ',' + l.mesh.rows + ',' + l.mesh.smooth + l.mesh.pts.map(p => p.x + ' ' + p.y).join();
      let m = this.mesh.get(id);
      if (!m) { m = { o: this.vao(), key: '' }; this.mesh.set(id, m); }
      if (m.key !== key) { const s = tessellate(l.mesh); this.fill(m.o, s.v, s.ix); m.key = key; }
      m.seen = performance.now(); shape = m.o;
    } else {
      invH = invHFor(l.points);
      if (!invH) return;
      const p = l.points;
      this.fill(shape, new Float32Array([p[0].x, p[0].y, 0, 0, p[1].x, p[1].y, 1, 0, p[2].x, p[2].y, 1, 1, p[3].x, p[3].y, 0, 1]));
    }
    gl.useProgram(o.p);
    gl.uniform1f(this.loc(o, 'u_isMesh'), invH ? 0 : 1);
    if (invH) gl.uniformMatrix3fv(this.loc(o, 'u_invH'), false, invH);
    gl.uniform1f(this.loc(o, 'u_opacity'), l.opacity);
    gl.uniform1f(this.loc(o, 'u_aspect'), surfaceAspect(l, stage));
    gl.uniform3f(this.loc(o, 'u_cal'), l.cal.black, l.cal.gamma, l.cal.bright);
    if (texKey) {
      const c = l.source === 'capture' || l.source === 'video' || l.source === 'image' ? l.crop : { x: 0, y: 0, w: 1, h: 1 };
      const k = l.source === 'shader' ? 'off' : l.key.mode, rgb = k === 'custom' ? hexRgb(l.key.color) : k === 'green' ? [0, 1, 0] : [0, 0, 0];
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texKey.t); gl.uniform1i(this.loc(o, 'u_tex'), 0);
      gl.uniform4f(this.loc(o, 'u_crop'), c.x, c.y, c.w, c.h);
      gl.uniform4f(this.loc(o, 'u_keyColor'), rgb[0], rgb[1], rgb[2], k === 'off' ? 0 : k === 'black' ? 1 : 2);
      gl.uniform2f(this.loc(o, 'u_keyRange'), l.key.thr, l.key.soft);
    } else this.lookUniforms(o, l, phaseOf(l, t), 1);
    gl.bindVertexArray(shape.v);
    gl.drawElements(gl.TRIANGLES, shape.n, gl.UNSIGNED_SHORT, 0);
  }
  drawOld(l, o, t, slot) {
    const gl = this.gl, back = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), id = slot + l.id;
    let f = this.flat.get(id);
    if (!f) {
      f = { t: gl.createTexture(), fb: gl.createFramebuffer() }; this.flat.set(id, f);
      gl.bindTexture(gl.TEXTURE_2D, f.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 1024); this.texParams();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.t, 0);
    }
    f.seen = performance.now();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.viewport(0, 0, 1024, 1024); gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(o.p);
    gl.uniformMatrix3fv(this.loc(o, 'u_invH'), false, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]));
    gl.uniform1f(this.loc(o, 'u_opacity'), 1);
    this.lookUniforms(o, l, phaseOf(l, t), 1);
    gl.bindVertexArray(this.full.v); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, back); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    return f;
  }
  drawMask(l) {
    const gl = this.gl, o = this.pMask, n = Math.min(l.points.length, MAX_MASK_PTS);
    if (n < 3 || !this.done(o)) return;
    const W = this.canvas.width, H = this.canvas.height, s = H / 768, f = l.feather * s;
    for (let i = 0; i < n; i++) { this.uni[i * 2] = l.points[i].x; this.uni[i * 2 + 1] = l.points[i].y; }
    if (l.invert) this.shapeRect(0, 0, 1, 1);
    else {
      const xs = l.points.map(p => p.x), ys = l.points.map(p => p.y), px = (f + 2) / W, py = (f + 2) / H;
      this.shapeRect(Math.min(...xs) - px, Math.min(...ys) - py, Math.max(...xs) + px, Math.max(...ys) + py);
    }
    gl.useProgram(o.p);
    gl.uniform2fv(this.loc(o, 'u_pts[0]'), this.uni, 0, n * 2); gl.uniform1i(this.loc(o, 'u_n'), n);
    gl.uniform2f(this.loc(o, 'u_px'), W, H); gl.uniform1f(this.loc(o, 'u_feather'), f); gl.uniform1f(this.loc(o, 'u_invert'), l.invert ? 1 : 0);
    gl.bindVertexArray(this.quad.v); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }
  shapeRect(a, b, c, d) { this.fill(this.quad, new Float32Array([a, b, 0, 0, c, b, 1, 0, c, d, 1, 1, a, d, 0, 1])); }
  blit(tex, k) {
    const gl = this.gl, o = this.pBlit;
    if (!this.done(o)) return;
    gl.useProgram(o.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.loc(o, 'u_tex'), 0); gl.uniform1f(this.loc(o, 'u_mix'), k);
    gl.bindVertexArray(this.full.v); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }
  begin(fb) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /* The whole picture: one scene, or two scenes mixed while a cue fades. */
  compose(s, t, fb) {
    const fade = s.fade, k = fade ? clamp((t - fade.start) / fade.dur, 0, 1) : 1;
    const W = this.canvas.width, H = this.canvas.height;
    if (k >= 1) { this.begin(fb); if (!s.black) this.drawLayers(s.layers, t, 'A'); return; }
    if (!this.fx) this.fx = this.target(W, H);
    this.begin(this.fx.ms); if (!s.black) this.drawLayers(s.layers, t, 'A');
    this.resolve(this.fx);
    this.begin(fb);
    if (this.held === fade.id) this.blit(this.hold.tex, 1);
    else if (!fade.from.black) this.drawLayers(fade.from.layers, t, 'B');
    this.blit(this.fx.tex, k * k * (3 - 2 * k));
  }
  /* A cue fired during a fade starts from the picture on screen, so nothing jumps. */
  adopt(prev, next, t) {
    const a = prev && prev.fade, b = next.fade;
    if (!b || (a && a.id === b.id) || !a || t >= a.start + a.dur || !this.gl || this.lost) return;
    if (!this.hold) this.hold = this.target(this.canvas.width, this.canvas.height);
    this.compose(prev, t, this.hold.ms); this.resolve(this.hold); this.held = b.id;
  }
  draw(s, t) {
    const gl = this.gl;
    if (!gl || this.lost) return;
    if (s.blackout) { this.begin(null); return; }
    if (s.pattern) { this.begin(null); this.dot({ x: 0, y: 0 }, 1); return; }
    this.compose(s.show ? showPicture(s, t) : s, t, null);
    if (s.laser) this.dot(s.laser, 0);
    this.sweep();
  }
  dot(at, frame) {
    const gl = this.gl, o = this.pDot;
    if (!this.done(o)) return;
    gl.useProgram(o.p); gl.uniform2f(this.loc(o, 'u_at'), at.x, at.y); gl.uniform2f(this.loc(o, 'u_px'), this.canvas.width, this.canvas.height); gl.uniform1f(this.loc(o, 'u_frame'), frame);
    gl.bindVertexArray(this.full.v); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }
  /* Free what no layer has used for a while. */
  sweep() {
    const now = performance.now(), gl = this.gl;
    if (now - (this.swept || 0) < 5000) return;
    this.swept = now;
    for (const [k, m] of this.mesh) if (now - m.seen > 15000) { gl.deleteVertexArray(m.o.v); gl.deleteBuffer(m.o.b); gl.deleteBuffer(m.o.i); this.mesh.delete(k); }
    for (const [k, f] of this.flat) if (now - f.seen > 15000) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.fb); this.flat.delete(k); }
    for (const [k, o] of this.progs) if (o.seen && o.state && now - o.seen > 60000 && !PRESET_CODE.has(k.slice(1))) { if (o.state > 0) gl.deleteProgram(o.p); this.progs.delete(k); }
    for (const [k, x] of this.tex) if (now - x.seen > 30000) { gl.deleteTexture(x.t); this.tex.delete(k); }
  }
  /* Small still or moving picture of a design for the gallery. */
  thumb(key, w, h, phase, colors) {
    const gl = this.gl, d = D[key], o = this.program(d.code);
    if (!gl || !this.ready(o) || !this.done(o)) return null;     // a big design may still be compiling: ask again later
    if (!this.th || this.th.w !== w) { this.th = { w, h, fb: gl.createFramebuffer(), t: gl.createTexture(), px: new Uint8Array(w * h * 4) }; gl.bindTexture(gl.TEXTURE_2D, this.th.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.th.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.th.t, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.th.fb); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
    gl.useProgram(o.p);
    const c = colors || d.colors;
    gl.uniform1f(this.loc(o, 'u_isMesh'), 1); gl.uniform1f(this.loc(o, 'u_opacity'), 1); gl.uniform1f(this.loc(o, 'u_aspect'), w / h); gl.uniform3f(this.loc(o, 'u_cal'), 0, 1, 1);
    this.lookUniforms(o, { scale: d.scale, react: 1, color: c[0], color2: c[1], color3: c[2] }, phase, 1);
    gl.bindVertexArray(this.full.v); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, this.th.px);
    gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.th.px;                                        // bottom row first
  }
}

/* Frame rate: counts rendered frames, never runs faster than a projector needs, and lowers its own
   resolution one step at a time if 60 FPS is slipping. If that does not help, it goes back. */
class Pace {
  constructor() { this.last = 0; this.n = 0; this.t0 = 0; this.fps = 0; this.q = 1; this.slow = 0; this.before = 0; this.stuck = false; this.onQuality = null; }
  due(now) { if (now - this.last < 11.5) return false; this.last = now; return true; }
  count(now) {
    if (!this.t0 || now - this.t0 > 2500) { this.t0 = now; this.n = 0; return false; }
    this.n++;
    if (now - this.t0 < 1000) return false;
    this.fps = (this.n * 1000) / (now - this.t0); this.t0 = now; this.n = 0;
    if (this.stuck || !this.onQuality) return true;
    if (this.before && this.fps < this.before * 1.08 && this.fps < 55) { this.q = 1; this.stuck = true; this.before = 0; this.onQuality(); return true; }
    this.before = 0;
    this.slow = this.fps < 54 ? this.slow + 1 : 0;
    if (this.slow >= 3 && this.q > 0.5) { this.before = this.fps; this.q -= 0.25; this.slow = 0; this.onQuality(); }
    return true;
  }
}
/* Picture size for a window, letterboxed to the chosen NEC shape. */
function fitSize(aspect, w, h, fillRatio) {
  const r = aspect === '4:3' ? 4 / 3 : aspect === '16:9' ? 16 / 9 : fillRatio || w / h;
  return w / h > r ? { w: Math.round(h * r), h: Math.round(h) } : { w: Math.round(w), h: Math.round(w / r) };
}
