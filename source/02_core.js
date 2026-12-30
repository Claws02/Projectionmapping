<script id="studio-js">
(() => {
'use strict';
/* The clean page, kept so "Download offline copy" can hand it over unchanged. */
const PRISTINE = {
  css: document.getElementById('studio-css').textContent,
  root: document.getElementById('studio-root').outerHTML,
  js: document.getElementById('studio-js').textContent
};
const IS_OUTPUT = location.hash === '#output' || window.__UM361X_OUTPUT === true;
const FRAMED = (() => { try { return window.self !== window.top; } catch { return true; } })();
const $ = id => document.getElementById(id);

/* Count script errors from the first line, so System check can report them. */
const jsErrors = [];
addEventListener('error', e => { if (e.message) jsErrors.push(e.message); });
addEventListener('unhandledrejection', e => jsErrors.push(String((e.reason && e.reason.message) || e.reason)));

/* ============================ 2. SMALL TOOLS ============================ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (a, n) => ((a % n) + n) % n;
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (v, d, a = -Infinity, b = Infinity) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d);
/* One clock for both windows: wall time in seconds, with sub-millisecond steps. */
const wall = () => (performance.timeOrigin + performance.now()) / 1000;
const hexRgb = h => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h || '');
  return m ? [1, 2, 3].map(i => parseInt(m[i], 16) / 255) : [0.22, 0.74, 0.97];
};
const rgbHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
const hashStr = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; };
/* A finger instead of a mouse, and a phone rather than a tablet. */
const media1 = q => { try { return matchMedia(q).matches; } catch { return false; } };
const touchy = () => media1('(pointer: coarse)');
const isPhone = () => touchy() && Math.min(screen.width || innerWidth, screen.height || innerHeight) < 600;
/* Keep the screen from sleeping while something is being watched. */
let awake = null;
function stayAwake(on) {
  if (!on) { if (awake) awake.release().catch(() => {}); awake = null; return; }
  if (!navigator.wakeLock || document.hidden || awake) return;
  navigator.wakeLock.request('screen').then(w => { awake = w; w.addEventListener('release', () => { if (awake === w) awake = null; }); }).catch(() => { /* low battery: the screen may sleep */ });
}
const isHex = h => /^#[a-f\d]{6}$/i.test(h || '');

/* ============================ 3. GEOMETRY ============================ */
/* Exact 3×3 homography from the unit square to four corners, inverted: this is u_invH. */
function solve8(A, b) {
  const n = 8, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) return null;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c];
    for (let j = c; j <= n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c];
      for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j];
    }
  }
  return M.map(r => r[n]);
}
const UNIT = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
/* Row-major 3×3 that carries src corners to dst corners, or null if the corners are degenerate. */
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], u = dst[i].x, v = dst[i].y;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solve8(A, b);
  return h ? [...h, 1] : null;
}
function invert3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) return null;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / det);
}
const project = (m, x, y) => {
  const w = m[6] * x + m[7] * y + m[8];
  return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w };
};
/* Column-major for WebGL, signed so that w is positive inside the quad. */
function invHFor(pts) {
  const H = homography(UNIT, pts), I = H && invert3(H);
  if (!I) return null;
  const c = project(H, 0.5, 0.5), w = I[6] * c.x + I[7] * c.y + I[8], s = w < 0 ? -1 : 1;
  return new Float32Array([I[0], I[3], I[6], I[1], I[4], I[7], I[2], I[5], I[8]].map(v => v * s));
}
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const isConvex = p => { const s = p.map((_, i) => Math.sign(cross(p[i], p[(i + 1) % 4], p[(i + 2) % 4]))); return s.every(v => v !== 0 && v === s[0]); };

/* Mesh: control points the picture passes through, joined by cubic Bezier spans
   (Catmull-Rom tangents) when smooth, or by straight lines when not. */
function spanWeights(t, n, smooth) {           // t in 0..1 over n points → [[index, weight], …]
  const s = clamp(t, 0, 1) * (n - 1), i = Math.min(Math.floor(s), n - 2), f = s - i;
  const w = new Array(n).fill(0);
  if (!smooth) { w[i] = 1 - f; w[i + 1] += f; return w; }
  const f2 = f * f, f3 = f2 * f;
  const add = (k, v) => {                       // points past either end continue the line
    if (k < 0) { w[0] += 2 * v; w[1] -= v; } else if (k >= n) { w[n - 1] += 2 * v; w[n - 2] -= v; } else w[k] += v;
  };
  add(i - 1, -0.5 * f3 + f2 - 0.5 * f); add(i, 1.5 * f3 - 2.5 * f2 + 1);
  add(i + 1, -1.5 * f3 + 2 * f2 + 0.5 * f); add(i + 2, 0.5 * f3 - 0.5 * f2);
  return w;
}
function meshPoint(m, u, v) {
  const wu = spanWeights(u, m.cols, m.smooth), wv = spanWeights(v, m.rows, m.smooth);
  let x = 0, y = 0;
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
    const w = wu[c] * wv[r], p = m.pts[r * m.cols + c];
    x += p.x * w; y += p.y * w;
  }
  return { x, y };
}
function meshFromQuad(points, cols, rows, smooth = true) {
  const H = homography(UNIT, points), pts = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u = c / (cols - 1), v = r / (rows - 1);
    pts.push(H ? project(H, u, v) : { x: u, y: v });
  }
  return { cols, rows, smooth, pts };
}
function resizeMesh(m, cols, rows) {
  const pts = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pts.push(meshPoint(m, c / (cols - 1), r / (rows - 1)));
  return { cols, rows, smooth: m.smooth, pts };
}
const meshCorners = m => [0, m.cols - 1, m.cols * m.rows - 1, m.cols * (m.rows - 1)];
const MESH_SUB = 10;
function tessellate(m) {
  const nu = (m.cols - 1) * MESH_SUB, nv = (m.rows - 1) * MESH_SUB, v = new Float32Array((nu + 1) * (nv + 1) * 4);
  const WU = [], WV = [];
  for (let i = 0; i <= nu; i++) WU.push(spanWeights(i / nu, m.cols, m.smooth));
  for (let j = 0; j <= nv; j++) WV.push(spanWeights(j / nv, m.rows, m.smooth));
  const rowX = [], rowY = [];
  for (let r = 0; r < m.rows; r++) {
    const X = new Float32Array(nu + 1), Y = new Float32Array(nu + 1);
    for (let i = 0; i <= nu; i++) for (let c = 0; c < m.cols; c++) { const p = m.pts[r * m.cols + c]; X[i] += p.x * WU[i][c]; Y[i] += p.y * WU[i][c]; }
    rowX.push(X); rowY.push(Y);
  }
  let k = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    let x = 0, y = 0;
    for (let r = 0; r < m.rows; r++) { x += rowX[r][i] * WV[j][r]; y += rowY[r][i] * WV[j][r]; }
    v[k++] = x; v[k++] = y; v[k++] = i / nu; v[k++] = j / nv;
  }
  const ix = new Uint16Array(nu * nv * 6); k = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    ix[k++] = a; ix[k++] = b; ix[k++] = d; ix[k++] = a; ix[k++] = d; ix[k++] = c;
  }
  return { v, ix, nu, nv };
}
/* The points a person can drag, and the outline that is drawn around a layer. */
const pinsOf = l => (l.type === 'quad' && l.warp === 'mesh' ? l.mesh.pts : l.points);
function outlineOf(l) {
  if (l.type !== 'quad' || l.warp !== 'mesh') return l.points;
  const m = l.mesh, out = [], n = m.smooth ? 24 : m.cols - 1, k = m.smooth ? 24 : m.rows - 1;
  for (let i = 0; i < n; i++) out.push(meshPoint(m, i / n, 0));
  for (let i = 0; i < k; i++) out.push(meshPoint(m, 1, i / k));
  for (let i = 0; i < n; i++) out.push(meshPoint(m, 1 - i / n, 1));
  for (let i = 0; i < k; i++) out.push(meshPoint(m, 0, 1 - i / k));
  return out;
}
function inPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > py) !== (b.y > py) && px < ((b.x - a.x) * (py - a.y)) / ((b.y - a.y) || 1e-9) + a.x) inside = !inside;
  }
  return inside;
}
function nearestOnSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1);
  return { x: a.x + dx * t, y: a.y + dy * t, t };
}
/* Width ÷ height of a surface as it lands on the projector. */
function surfaceAspect(l, stageAspect) {
  const p = l.warp === 'mesh' ? meshCorners(l.mesh).map(i => l.mesh.pts[i]) : l.points;
  const d = (a, b) => Math.hypot((a.x - b.x) * stageAspect, a.y - b.y);
  return clamp((d(p[0], p[1]) + d(p[3], p[2])) / Math.max(1e-4, d(p[0], p[3]) + d(p[1], p[2])), 0.05, 20);
}
