// Runs the real studio page in jsdom, with a real WebGL2 (ANGLE) context behind every canvas. No browser.
const { JSDOM, VirtualConsole } = require('jsdom');
const { createCanvas: glCanvas } = require('gl');
const NC = require('@napi-rs/canvas');
const fs = require('fs');
const FILE = process.env.STUDIO || __dirname + '/../um361x-studio.html';
const html = fs.readFileSync(FILE, 'utf8');
const shared = {};               // localStorage shared by windows of one "browser"
function open({ hash = '', w = 1366, h = 768, storage = shared, errors = [], before } = {}) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) errors.push('jsdom: ' + (e.detail && e.detail.stack || e.message)); });
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const dom = new JSDOM(html, {
    url: (process.env.SITE || 'http://studio.test') + '/um361x-studio.html' + hash, runScripts: 'dangerously', pretendToBeVisual: false, virtualConsole: vc,
    beforeParse(win) {
      win.innerWidth = w; win.innerHeight = h; win.devicePixelRatio = 1;
      const raf = []; win.__raf = raf; win.requestAnimationFrame = f => raf.push(f); win.cancelAnimationFrame = () => {};
      Object.defineProperty(win, 'localStorage', { value: { getItem: k => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = String(v); }, removeItem: k => { delete storage[k]; } } });
      win.BroadcastChannel = class { constructor(n) { this.c = new BroadcastChannel(n); this.c.onmessage = e => this.onmessage && this.onmessage({ data: e.data }); win.__ch = this.c; } postMessage(m) { this.c.postMessage(JSON.parse(JSON.stringify(m))); } };
      win.PointerEvent = class extends win.MouseEvent { constructor(t, o = {}) { super(t, o); this.pointerId = o.pointerId || 1; this.pointerType = o.pointerType || 'mouse'; } };
      win.HTMLElement.prototype.setPointerCapture = () => {};
      win.HTMLMediaElement.prototype.play = function () { this.__playing = true; return Promise.resolve(); };
      win.HTMLMediaElement.prototype.pause = function () { this.__playing = false; };
      win.HTMLMediaElement.prototype.load = () => {};
      win.URL.createObjectURL = b => 'blob:x/' + (win.__n = (win.__n || 0) + 1); win.URL.revokeObjectURL = () => {};
      win.ImageData = NC.ImageData;
      const P = win.HTMLCanvasElement.prototype, size = new WeakMap();
      P.getContext = function (type, attrs) {
        const s = size.get(this) || {}; size.set(this, s);
        if (type === 'webgl2') {
          if (!s.gl) {
            s.c = glCanvas(this.width, this.height); s.gl = s.c.getContext('webgl2', attrs); this.__gl = s.gl;
            const tex = s.gl.texImage2D.bind(s.gl), el = this;
            // jsdom images/videos carry their pixels in __px {w,h,data}
            s.gl.texImage2D = (...a) => { const src = a[5]; if (a.length === 6 && src && src.__px) return tex(a[0], a[1], a[2], src.__px.w, src.__px.h, 0, a[3], a[4], src.__px.data); return tex(...a); };
          }
          return s.gl;
        }
        if (!s.n) { s.n = NC.createCanvas(this.width || 1, this.height || 1); s.ctx = s.n.getContext('2d'); const di = s.ctx.drawImage.bind(s.ctx); s.ctx.drawImage = (src, ...a) => { const im = toNative(src); if (im) di(im, ...a); }; }
        if (s.n.width !== this.width || s.n.height !== this.height) { s.n.width = this.width; s.n.height = this.height; }
        this.__native = s.n; return s.ctx;
      };
      const wd = Object.getOwnPropertyDescriptor(P, 'width'), hd = Object.getOwnPropertyDescriptor(P, 'height');
      for (const [k, d] of [['width', wd], ['height', hd]]) Object.defineProperty(P, k, { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); const s = size.get(this); if (s && s.c) s.c[k] = Math.round(v); if (s && s.n) s.n[k] = Math.round(v); } });
      // layout: jsdom has none, so give the boxes that the script measures real sizes
      win.Element.prototype.getBoundingClientRect = function () {
        const mk = (x, y, ww, hh) => ({ left: x, top: y, width: ww, height: hh, right: x + ww, bottom: y + hh, x, y });
        if (this.id === 'stageWrap') return win.document.body.classList.contains('present') ? mk(0, 0, w, h) : mk(272, 90, w - 604, h - 90 - 66);
        if (this.id === 'overlay' || this.id === 'stage') { const s = win.document.getElementById('stage'), sw = parseFloat(s.style.width), sh = parseFloat(s.style.height); return mk(272 + (w - 604 - sw) / 2, 90 + (h - 156 - sh) / 2, sw, sh); }
        return mk(0, 0, 300, 160);
      };
      Object.defineProperty(win.HTMLElement.prototype, 'offsetWidth', { get() { return 272; } });
      win.scrollTo = () => {};
      if (before) before(win);
    }
  });
  const win = dom.window; win.__errors = errors;
  return win;
}
function toNative(src) {
  if (src.__px) { const c = NC.createCanvas(src.__px.w, src.__px.h), x = c.getContext('2d'); x.putImageData(new NC.ImageData(new Uint8ClampedArray(src.__px.data), src.__px.w, src.__px.h), 0, 0); return c; }
  if (src.__gl) return glToCanvas(src.__gl);
  return src.__native || null;
}
function glToCanvas(gl) {
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = pixels(gl), c = NC.createCanvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  x.putImageData(im, 0, 0); return c;
}
function pixels(gl) { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; }
/* colour at normalised position, y from the top */
function at(gl, x, y, p) { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; p = p || pixels(gl); const i = ((h - 1 - Math.min(h - 1, Math.floor(y * h))) * w + Math.min(w - 1, Math.floor(x * w))) * 4; return [p[i], p[i + 1], p[i + 2]]; }
function frame(win, dt = 16.7) { win.__now = Math.max(win.performance.now(), (win.__now || 0) + dt); const q = win.__raf.splice(0); for (const f of q) f(win.__now); }
const save = (gl, name) => fs.writeFileSync(name, glToCanvas(gl).toBuffer('image/png'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* join two windows as opener and popup */
function link(ed, out) {
  const mk = (to, src) => ({ closed: false, focus() {}, close() { this.closed = true; }, postMessage(m) { const e = new to.MessageEvent('message', { data: m }); Object.defineProperty(e, 'source', { value: src() }); to.dispatchEvent(e); } });
  const outRef = mk(out, () => edRef), edRef = mk(ed, () => outRef);
  Object.defineProperty(out, 'opener', { value: edRef, configurable: true });
  return { outRef, edRef };
}
module.exports = { open, frame, pixels, at, save, sleep, link, glToCanvas, toNative, NC, fs, html };
