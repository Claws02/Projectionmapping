
/* ============================ 5. PROJECT, UNDO, SCENES ============================ */
const STORE_KEY = 'um361x_studio_state_v3', STORE_V2 = 'um361x_studio_state_v2';
const MAX_MASK_PTS = 32;
/* The 15 shader texts of the v2 studio, so an old project's untouched designs move to the new library. */
const V2_CODE = {"139789873":"sweep","1489591251":"lava","1598014812":"sunset","1666152849":"plasma","2054748678":"stars","2180541465":"breathgrid","2249568101":"ambient","2287450902":"caustics","2822902368":"bokeh","2889077911":"scanlines","2922545982":"grid","3006719701":"aurora","3020418611":"outline","3248120559":"tunnel","3395130668":"rings"};
let nextId = 1;
const newId = p => p + '_' + nextId++;
const derive2 = hex => { const [r, g, b] = hexRgb(hex); return rgbHex([b, r * 0.7 + 0.3, g * 0.9 + 0.1]); };

function makeQuad(name, points, preset = 'aurora', color = null) {
  const d = D[preset] || D.aurora;
  return {
    id: newId('q'), type: 'quad', name, visible: true, locked: false, solo: false, group: null,
    points, warp: 'quad', mesh: null,
    source: 'shader', preset: D[preset] ? preset : 'aurora', glsl: null,
    color: color || d.colors[0], color2: color ? derive2(color) : d.colors[1], color3: d.colors[2],
    speed: d.speed, scale: d.scale, opacity: 1, react: 1,
    clock: { t: wall(), p: 0 },
    media: null, video: { paused: false, rate: 1, in: 0, out: 0, dur: 0, t: wall(), p: 0 },
    capture: null, crop: { x: 0, y: 0, w: 1, h: 1 },
    key: { mode: 'off', color: '#00ff00', thr: 0.2, soft: 0.12 },
    cal: { black: 0, gamma: 1, bright: 1 }
  };
}
const makeMask = (name, points) => ({ id: newId('m'), type: 'mask', name, visible: true, locked: false, solo: false, group: null, points, feather: 0, invert: false });

const rect = (a, b, c, d) => [{ x: a, y: b }, { x: c, y: b }, { x: c, y: d }, { x: a, y: d }];
const P4 = (...v) => [0, 2, 4, 6].map(i => ({ x: v[i], y: v[i + 1] }));
function buildRoom(kind) {
  if (kind === 'wall') return [makeQuad('Full wall', rect(0.06, 0.08, 0.94, 0.92), 'aurora')];
  if (kind === 'triptych') return [
    makeQuad('Left panel', P4(0.05, 0.14, 0.31, 0.10, 0.31, 0.90, 0.05, 0.86), 'outline'),
    makeQuad('Center stage', rect(0.34, 0.08, 0.66, 0.92), 'rings', '#a855f7'),
    makeQuad('Right panel', P4(0.69, 0.10, 0.95, 0.14, 0.95, 0.86, 0.69, 0.90), 'outline')];
  if (kind === 'doorway') return [
    makeQuad('Main wall', rect(0.06, 0.08, 0.94, 0.92), 'sunset'),
    makeMask('Doorway cutout', rect(0.38, 0.34, 0.62, 0.92))];
  return [
    makeQuad('Left wall', P4(0.06, 0.10, 0.50, 0.15, 0.50, 0.85, 0.06, 0.90), 'aurora'),
    makeQuad('Right wall', P4(0.50, 0.15, 0.94, 0.10, 0.94, 0.90, 0.50, 0.85), 'outline', '#a855f7')];
}

/* Read a layer from storage or a file: every field is checked, so a damaged project can't break the renderer. */
function cleanPts(a, lo, hi) {
  if (!Array.isArray(a)) return null;
  const p = a.slice(0, hi).map(q => ({ x: num(q && q.x, NaN, -1, 2), y: num(q && q.y, NaN, -1, 2) }));
  return p.length >= lo && p.every(q => isFinite(q.x) && isFinite(q.y)) ? p : null;
}
function cleanLayer(l) {
  if (!l || typeof l !== 'object') return null;
  const base = { id: typeof l.id === 'string' ? l.id.slice(0, 40) : newId('x'), name: String(l.name || 'Layer').slice(0, 60), visible: l.visible !== false, locked: !!l.locked, solo: !!l.solo, group: typeof l.group === 'string' ? l.group.slice(0, 40) : null };
  if (l.type === 'mask') {
    const points = cleanPts(l.points, 3, MAX_MASK_PTS);
    return points && { ...makeMask('', points), ...base, points, feather: num(l.feather, 0, 0, 200), invert: !!l.invert };
  }
  const points = cleanPts(l.points, 4, 4);
  if (l.type !== 'quad' || !points) return null;
  const old = l.source === undefined;                                     // a v2 layer
  let preset = D[old ? l.shaderPreset : l.preset] ? (old ? l.shaderPreset : l.preset) : 'aurora';
  let glsl = typeof (old ? l.customGlsl : l.glsl) === 'string' ? (old ? l.customGlsl : l.glsl).slice(0, 60000) : null;
  if (old && glsl) { const k = V2_CODE[hashStr(glsl.replace(/\s+/g, ''))]; if (k) { preset = k; glsl = null; } }
  const q = { ...makeQuad('', points, preset), ...base };
  const c = isHex(l.color) ? l.color : q.color;
  q.color = c; q.color2 = isHex(l.color2) ? l.color2 : old ? derive2(c) : q.color2; q.color3 = isHex(l.color3) ? l.color3 : q.color3;
  q.preset = preset; q.glsl = glsl;
  q.speed = num(l.speed, 1, 0, 4); q.scale = num(l.scale, 1, 0.2, 4); q.opacity = num(l.opacity, 1, 0, 1); q.react = num(l.react, 1, 0, 3);
  if (l.clock) q.clock = { t: wall(), p: mod(num(l.clock.p, 0) + (wall() - num(l.clock.t, wall())) * q.speed, 1000) };
  if (l.warp === 'mesh' && l.mesh) {
    const cols = Math.round(num(l.mesh.cols, 0)), rows = Math.round(num(l.mesh.rows, 0));
    const pts = cols >= 3 && cols <= 6 && rows >= 3 && rows <= 6 ? cleanPts(l.mesh.pts, cols * rows, cols * rows) : null;
    if (pts) { q.warp = 'mesh'; q.mesh = { cols, rows, smooth: l.mesh.smooth !== false, pts }; }
  }
  if (['shader', 'video', 'image', 'capture'].includes(l.source)) q.source = l.source;
  if (l.media && typeof l.media.id === 'string') q.media = { id: l.media.id.slice(0, 80), name: String(l.media.name || '').slice(0, 120) };
  if (q.source === 'capture') q.capture = typeof l.capture === 'string' ? l.capture : null;
  const v = l.video || {};
  q.video = { paused: !!v.paused, rate: num(v.rate, 1, 0.1, 4), in: num(v.in, 0, 0), out: num(v.out, 0, 0), dur: num(v.dur, 0, 0), t: num(v.t, wall()), p: num(v.p, 0, 0) };
  const r = l.crop || {};
  q.crop = { x: num(r.x, 0, 0, 0.98), y: num(r.y, 0, 0, 0.98), w: num(r.w, 1, 0.02, 1), h: num(r.h, 1, 0.02, 1) };
  q.crop.w = Math.min(q.crop.w, 1 - q.crop.x); q.crop.h = Math.min(q.crop.h, 1 - q.crop.y);
  const k = l.key || {};
  q.key = { mode: ['off', 'black', 'green', 'custom'].includes(k.mode) ? k.mode : 'off', color: isHex(k.color) ? k.color : '#00ff00', thr: num(k.thr, 0.2, 0, 1), soft: num(k.soft, 0.12, 0.005, 1) };
  const a = l.cal || {};
  q.cal = { black: num(a.black, 0, -0.3, 0.3), gamma: num(a.gamma, 1, 0.4, 2.5), bright: num(a.bright, 1, 0, 2) };
  return q;
}
function cleanLayers(list) {
  const seen = new Set();
  const out = (Array.isArray(list) ? list : []).slice(0, 64).map(cleanLayer).filter(Boolean);
  for (const l of out) { if (seen.has(l.id)) l.id = newId('x'); seen.add(l.id); }
  return out;
}

/* Four starter scenes, painted onto whatever surfaces the project already has. */
function starterScenes(layers) {
  const look = (names, react) => {
    const L = clone(layers); let i = 0;
    for (const l of L) if (l.type === 'quad') {
      const k = names[i++ % names.length], d = D[k];
      Object.assign(l, { source: 'shader', preset: k, glsl: null, color: d.colors[0], color2: d.colors[1], color3: d.colors[2], speed: d.speed, scale: d.scale, react, visible: true });
    }
    return L;
  };
  return [
    { id: newId('s'), name: 'Ambient', black: false, layers: look(['ambient', 'caustics', 'bokeh'], 0.4) },
    { id: newId('s'), name: 'Gaming Frame', black: false, layers: look(['gameframe', 'outline'], 1) },
    { id: newId('s'), name: 'Party Mode', black: false, layers: look(['beattunnel', 'equalizer', 'kaleido', 'plasma'], 1.5) },
    { id: newId('s'), name: 'Blackout', black: true, layers: [] }
  ];
}
function freshDoc() {
  nextId = 1;
  const layers = buildRoom('corner');
  return { v: 3, aspect: '4:3', black: false, layers, scenes: starterScenes(layers), fadeSec: 1.5, scene: null };
}
function readDoc(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.layers)) throw new Error('This file has no surfaces in it.');
  const ids = JSON.stringify(raw).match(/"id":"[a-z]_(\d+)"/g) || [];
  nextId = Math.max(nextId, 1 + Math.max(0, ...ids.map(s => parseInt(s.match(/\d+/)[0], 10)).filter(n => n < 1e9)));
  const layers = cleanLayers(raw.layers);
  if (!layers.length && raw.layers.length) throw new Error('None of the surfaces in this file could be read.');
  const scenes = Array.isArray(raw.scenes)
    ? raw.scenes.slice(0, 40).filter(s => s && typeof s === 'object').map(s => ({ id: typeof s.id === 'string' ? s.id.slice(0, 40) : newId('s'), name: String(s.name || 'Scene').slice(0, 40), black: !!s.black, layers: cleanLayers(s.layers) }))
    : starterScenes(layers);
  return { v: 3, aspect: ['4:3', '16:9', 'fill'].includes(raw.aspect) ? raw.aspect : '4:3', black: !!raw.black, layers, scenes, fadeSec: num(raw.fadeSec, 1.5, 0.5, 5), scene: typeof raw.scene === 'string' ? raw.scene : null };
}
let storageOk = true, storageWhy = '';
function loadDoc() {
  for (const k of [STORE_KEY, STORE_V2]) {
    let raw = null;
    try { raw = localStorage.getItem(k); } catch (e) { storageOk = false; storageWhy = e.message; }
    if (!raw) continue;
    try { return readDoc(JSON.parse(raw)); } catch { /* damaged: try the next one */ }
  }
  return freshDoc();
}
let doc = loadDoc();
/* Things that must never enter undo or a saved project. */
const live = { blackout: false, laser: false, laserPos: null, pattern: false, fade: null, show: null };
const ui = { sel: [], pins: new Set(), grid: true, snap: true, loupe: true, tab: 'design', cat: 'all', keepColors: false };

/* Video and design time are positions on the shared clock, so both windows show the same moment. */
const phaseOf = (l, t) => l.clock.p + (t - l.clock.t) * l.speed;
const rebase = (l, t = wall()) => { l.clock = { t, p: phaseOf(l, t) }; };
const videoEnd = v => (v.out > v.in ? v.out : v.dur);
function videoPos(v, t) {
  const end = videoEnd(v), len = end - v.in;
  if (!(len > 0.05)) return v.in;
  if (v.paused) return clamp(v.p, v.in, end);
  return v.in + mod(v.p + (t - v.t) * v.rate - v.in, len);
}

/* The white wall show, worked out from the clock alone, so both windows play it in step without messages.
   show: { start, paused, at, loop, on }. on is the surface it plays on, or null for the whole picture. */
const showTime = (h, t) => { const T = h.paused ? h.at : t - h.start; return h.loop ? mod(T, showSet(h).total) : T; };
const showAct = (T, acts) => { let i = acts.length - 1; while (i > 0 && T < acts[i].at) i--; return i; };
function showPicture(pic, t) {
  const h = pic.show, acts = showSet(h), T = showTime(h, t), masks = pic.layers.filter(l => l.type === 'mask' && l.visible);
  if (T < 0 || T >= acts.total) return { black: true, layers: [], fade: null };
  const i = showAct(T, acts), a = acts[i], on = h.on || {};
  const layer = (b, id) => ({ id, type: 'quad', visible: true, solo: false, points: on.points || rect(0, 0, 1, 1), warp: on.warp || 'quad', mesh: on.mesh || null, source: 'shader', preset: b.key, glsl: null, color: '#ffffff', color2: '#ffb066', color3: '#4cc3ff', speed: 1, scale: 1, opacity: 1, react: 0, clock: { t, p: T - b.at + b.from * 2.4 }, cal: on.cal || { black: 0, gamma: 1, bright: 1 } });
  const fading = i > 0 && a.fade > 0 && T - a.at < a.fade;
  return { black: false, layers: [layer(a, 'show'), ...masks], fade: fading ? { id: 'show' + i, start: t - (T - a.at), dur: a.fade, from: { black: false, layers: [layer(acts[i - 1], 'show'), ...masks] } } : null };
}
