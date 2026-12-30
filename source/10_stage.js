
/* ============================ 14. STAGE: DRAW, PICK, DRAG ============================ */
const glCanvas = $('gl'), over = $('overlay'), cx = over.getContext('2d'), prev = $('preview'), pcx = prev.getContext('2d');
const R = new Renderer(glCanvas), pace = new Pace();
const stage = { w: 1, h: 1, dpr: 1 };
let guide = null, drag = null, hover = null;
const native = () => (doc.aspect === '4:3' ? { w: 1024, h: 768 } : doc.aspect === '16:9' ? { w: 1024, h: 576 } : out.stat ? { w: out.stat.w, h: out.stat.h } : { w: Math.round(stage.w), h: Math.round(stage.h) });

/* The show on the whole picture, or one design being watched, may take the shape of this screen. Never while a projector window is open. */
const filling = () => document.body.classList.contains('present') && !linked() && !!(ui.watch || (live.show && !live.show.surface));
function fitStage() {
  const full = document.body.classList.contains('present'), box = $('stageWrap').getBoundingClientRect(), pad = full ? 0 : document.body.classList.contains('compact') ? 16 : 26;
  const W = Math.max(160, box.width - pad), H = Math.max(120, box.height - pad);
  /* Watching one thing on this screen: use all of it, but never thinner than 3 to 4, or the sides would be lost. */
  const f = filling() ? fitSize('fill', W, H, clamp(W / H, 0.75, 3)) : fitSize(doc.aspect, W, H, out.stat ? out.stat.ratio : 0);
  stage.w = f.w; stage.h = f.h; stage.dpr = Math.min(window.devicePixelRatio || 1, 2);
  /* Sharp enough, and no more: a phone or a 4K screen has far more pixels than the projector's 1024 by 768. */
  const most = touchy() ? 1.0e6 : 2.4e6, fine = pace.q * Math.min(1, Math.sqrt(most / (f.w * f.h * stage.dpr * stage.dpr)));
  $('stage').style.width = f.w + 'px'; $('stage').style.height = f.h + 'px';
  R.resize(Math.max(2, Math.round(f.w * stage.dpr * fine)), Math.max(2, Math.round(f.h * stage.dpr * fine)));
  over.width = Math.round(f.w * stage.dpr); over.height = Math.round(f.h * stage.dpr);
  prev.width = 320; prev.height = Math.round((320 * f.h) / f.w);
  placeCamera(); hud();
}
let refit = false;
pace.onQuality = () => { refit = true; };
function hud() {
  const n = native();
  $('hudRes').innerHTML = `<b>${n.w}×${n.h}</b> ${doc.aspect === '4:3' ? 'native' : doc.aspect === '16:9' ? '16:9' : 'fill'}`;
  $('hudFps').innerHTML = `Studio <b>${Math.round(pace.fps) || '–'}</b> FPS${pace.q < 1 ? ` · ${pace.q * 100}% detail` : ''}`;
  $('hudFps').className = pace.fps && pace.fps < 50 ? 'bad' : '';
  const s = selected();
  let t = 'Nothing selected';
  if (cam.align) t = 'Drag the 4 pins onto the picture corners the camera sees';
  else if (s.length) {
    const l = s[0], pins = ui.pins.size;
    t = `<b>${esc(s.length > 1 ? s.length + ' layers' : l.name)}</b> · ${touchy() ? 'drag moves' : 'arrow keys move'} ${pins ? (pins > 1 ? pins + ' pins' : 'pin ' + pinName(l, [...ui.pins][0])) : 'the whole ' + (s.length > 1 ? 'selection' : l.type === 'mask' ? 'mask' : 'surface')}`;
    if (l.type === 'quad' && l.warp === 'quad' && !isConvex(l.points)) t += ' · corners are crossed';
  }
  $('hudSel').innerHTML = t;
}
const pinName = (l, i) => (l.type === 'quad' && l.warp === 'quad' ? ['TL', 'TR', 'BR', 'BL'][i] : String(i + 1));
const selected = () => ui.sel.map(id => doc.layers.find(l => l.id === id)).filter(Boolean);
const primary = () => selected()[0] || null;
const editable = () => selected().filter(l => !l.locked);

/* ---- Overlay: lives on its own canvas in this window only. The projector never receives any of it. ---- */
function drawOverlay() {
  const W = over.width, H = over.height, d = stage.dpr;
  cx.clearRect(0, 0, W, H);
  if (document.body.classList.contains('present') || (live.show && !live.show.surface)) return;
  const line = (a, b, c, e) => { cx.beginPath(); cx.moveTo(a, b); cx.lineTo(c, e); cx.stroke(); };
  if (ui.grid) {
    cx.lineWidth = d; cx.strokeStyle = 'rgba(255,255,255,.09)';
    for (let i = 1; i < 12; i++) if (i !== 6) line((W * i) / 12, 0, (W * i) / 12, H);
    for (let i = 1; i < 9; i++) line(0, (H * i) / 9, W, (H * i) / 9);
    cx.strokeStyle = 'rgba(96,165,250,.35)'; line(W / 2, 0, W / 2, H); line(0, H / 2, W, H / 2);
  }
  if (cam.align) { drawCamPins(W, H, d); return; }
  const path = pts => { cx.beginPath(); pts.forEach((p, i) => (i ? cx.lineTo(p.x * W, p.y * H) : cx.moveTo(p.x * W, p.y * H))); cx.closePath(); };
  for (const l of doc.layers) {
    if (!l.visible && !ui.sel.includes(l.id)) continue;
    const on = ui.sel.includes(l.id), mask = l.type === 'mask', o = outlineOf(l);
    path(o);
    if (mask) { cx.fillStyle = on ? 'rgba(251,113,133,.14)' : 'rgba(251,113,133,.05)'; if (!l.invert) cx.fill(); cx.setLineDash([6 * d, 4 * d]); }
    cx.lineWidth = 3.5 * d; cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.stroke();
    cx.lineWidth = (on ? 2 : 1.2) * d;
    cx.strokeStyle = mask ? (on ? '#fb7185' : 'rgba(251,113,133,.75)') : on ? (l.warp === 'quad' && !isConvex(l.points) ? '#fbbf24' : '#60a5fa') : 'rgba(255,255,255,.45)';
    cx.stroke(); cx.setLineDash([]);
    if (mask && on && l.feather > 0) {                       // how far the soft edge reaches
      cx.lineWidth = (l.feather / 768) * H; cx.strokeStyle = 'rgba(251,113,133,.13)'; cx.lineJoin = 'round'; path(o); cx.stroke(); cx.lineJoin = 'miter';
    }
    if (!mask && l.warp === 'mesh' && on) {
      const m = l.mesh; cx.lineWidth = d; cx.strokeStyle = 'rgba(147,197,253,.55)';
      const curve = f => { cx.beginPath(); for (let i = 0; i <= 24; i++) { const p = f(i / 24); if (i) cx.lineTo(p.x * W, p.y * H); else cx.moveTo(p.x * W, p.y * H); } cx.stroke(); };
      for (let r = 1; r < m.rows - 1; r++) curve(t => meshPoint(m, t, r / (m.rows - 1)));
      for (let c = 1; c < m.cols - 1; c++) curve(t => meshPoint(m, c / (m.cols - 1), t));
    }
    const mid = o.reduce((a, p) => ({ x: a.x + p.x / o.length, y: a.y + p.y / o.length }), { x: 0, y: 0 });
    if (!drag) tag(l.name + (l.locked ? ' (locked)' : '') + (l.visible ? '' : ' (hidden)'), mid.x * W, mid.y * H, on ? '#fff' : '#cbd5e1', d);
  }
  for (const l of selected()) if (!l.locked) {
    const pts = pinsOf(l), mask = l.type === 'mask', lead = l === primary();
    pts.forEach((p, i) => {
      const hot = lead && ui.pins.has(i), x = p.x * W, y = p.y * H, r = (hot ? 8 : l.warp === 'mesh' ? 5.5 : 6.5) * d;
      cx.beginPath(); cx.arc(x, y, r + 1.5 * d, 0, 7); cx.fillStyle = 'rgba(0,0,0,.75)'; cx.fill();
      cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = hot ? '#fff' : mask ? '#fb7185' : '#3b82f6'; cx.fill();
      if (hot) { cx.beginPath(); cx.arc(x, y, r * 0.38, 0, 7); cx.fillStyle = mask ? '#e11d48' : '#1d4ed8'; cx.fill(); }
      if (lead && l.warp !== 'mesh' && !drag) { cx.font = `600 ${12 * d}px sans-serif`; cx.textAlign = 'center'; cx.lineWidth = 3 * d; cx.strokeStyle = 'rgba(0,0,0,.8)'; const ty = y - r - 8 * d < 12 * d ? y + r + 13 * d : y - r - 8 * d; cx.strokeText(pinName(l, i), x, ty); cx.fillStyle = '#fff'; cx.fillText(pinName(l, i), x, ty); }
    });
  }
  if (hover && !drag) {                                       // a click here adds a mask point
    cx.beginPath(); cx.arc(hover.x * W, hover.y * H, 6 * d, 0, 7); cx.fillStyle = '#0a0b0e'; cx.fill(); cx.lineWidth = 2 * d; cx.strokeStyle = '#fb7185'; cx.stroke();
    cx.beginPath(); cx.moveTo(hover.x * W - 3 * d, hover.y * H); cx.lineTo(hover.x * W + 3 * d, hover.y * H); cx.moveTo(hover.x * W, hover.y * H - 3 * d); cx.lineTo(hover.x * W, hover.y * H + 3 * d); cx.stroke();
  }
  if (guide) {
    cx.strokeStyle = '#34d399'; cx.lineWidth = 1.4 * d; cx.setLineDash([5 * d, 4 * d]);
    if (guide.x !== null) line(guide.x * W, 0, guide.x * W, H);
    if (guide.y !== null) line(0, guide.y * H, W, guide.y * H);
    cx.setLineDash([]);
    if (guide.hit) { cx.beginPath(); cx.arc(guide.hit.x * W, guide.hit.y * H, 13 * d, 0, 7); cx.lineWidth = 2.5 * d; cx.stroke(); }
  }
  if (drag && drag.kind === 'box') { cx.fillStyle = 'rgba(96,165,250,.14)'; cx.strokeStyle = '#60a5fa'; cx.lineWidth = d; const a = drag.from, b = drag.at; cx.fillRect(a.x * W, a.y * H, (b.x - a.x) * W, (b.y - a.y) * H); cx.strokeRect(a.x * W, a.y * H, (b.x - a.x) * W, (b.y - a.y) * H); }
  if (ui.loupe && drag && drag.kind === 'pin' && drag.at) loupe(drag.at, W, H, d);
}
function tag(text, x, y, color, d) {
  cx.font = `600 ${12 * d}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const w = cx.measureText(text).width;
  cx.fillStyle = 'rgba(10,11,14,.78)'; cx.fillRect(x - w / 2 - 7 * d, y - 10 * d, w + 14 * d, 20 * d);
  cx.fillStyle = color; cx.fillText(text, x, y);
}
function loupe(p, W, H, d) {
  const r = Math.min(74 * d, W * 0.22), zoom = 6, x = p.x * W, y = p.y * H;
  const lx = x + (x > W / 2 ? -1 : 1) * (r + 30 * d), ly = clamp(y - r - 22 * d, r + 6 * d, H - r - 30 * d);
  const s = R.canvas.width / W, sw = (2 * r) / zoom;
  cx.save(); cx.beginPath(); cx.arc(lx, ly, r, 0, 7); cx.fillStyle = '#000'; cx.fill(); cx.clip();
  cx.imageSmoothingEnabled = false;
  if (R.gl) cx.drawImage(R.canvas, (x - sw / 2) * s, (y - sw / 2) * s, sw * s, sw * s, lx - r, ly - r, 2 * r, 2 * r);
  cx.translate(lx - x * zoom, ly - y * zoom); cx.scale(zoom, zoom);
  for (const l of doc.layers) if (l.visible || ui.sel.includes(l.id)) { cx.beginPath(); outlineOf(l).forEach((q, i) => (i ? cx.lineTo(q.x * W, q.y * H) : cx.moveTo(q.x * W, q.y * H))); cx.closePath(); cx.lineWidth = (1.4 * d) / zoom; cx.strokeStyle = l.type === 'mask' ? '#fb7185' : '#93c5fd'; cx.stroke(); }
  cx.restore();
  cx.lineWidth = 1.2 * d; cx.strokeStyle = '#fff';
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cx.beginPath(); cx.moveTo(lx + a * 5 * d, ly + b * 5 * d); cx.lineTo(lx + a * 16 * d, ly + b * 16 * d); cx.stroke(); }
  cx.beginPath(); cx.arc(lx, ly, r, 0, 7); cx.lineWidth = 3 * d; cx.strokeStyle = '#0a0b0e'; cx.stroke(); cx.lineWidth = 1.5 * d; cx.strokeStyle = '#93c5fd'; cx.stroke();
  const n = native(); tag(`${(p.x * n.w).toFixed(1)}, ${(p.y * n.h).toFixed(1)} px`, lx, ly + r + 14 * d, '#fff', d);
}

/* ---- Snapping: a corner wins over an edge line, and an edge line over the grid ---- */
function snap(p, skip, off) {
  guide = null;
  if (!ui.snap || off) return p;
  const near = 11, dx = near / stage.w, dy = near / stage.h;
  let best = null, bd = near, gx = null, gy = null, mx = dx * 0.7, my = dy * 0.7;
  for (const l of doc.layers) {
    if (!l.visible) continue;
    pinsOf(l).forEach((q, i) => {
      if (skip(l, i)) return;
      const d = Math.hypot((q.x - p.x) * stage.w, (q.y - p.y) * stage.h);
      if (d < bd) { bd = d; best = q; }
      if (Math.abs(q.x - p.x) < mx) { mx = Math.abs(q.x - p.x); gx = q.x; }
      if (Math.abs(q.y - p.y) < my) { my = Math.abs(q.y - p.y); gy = q.y; }
    });
  }
  if (best) { guide = { x: best.x, y: best.y, hit: best }; return { x: best.x, y: best.y }; }
  const kx = Math.round(p.x * 12) / 12, ky = Math.round(p.y * 9) / 9;
  if (gx === null && kx >= 0 && kx <= 1 && Math.abs(kx - p.x) < dx * 0.6) gx = kx;
  if (gy === null && Math.abs(p.y - 0.5) < dy * 0.6) gy = 0.5;
  if (gy === null && ky >= 0 && ky <= 1 && Math.abs(ky - p.y) < dy * 0.6) gy = ky;
  if (gx !== null || gy !== null) guide = { x: gx, y: gy, hit: null };
  return { x: gx === null ? p.x : gx, y: gy === null ? p.y : gy };
}

const at = e => { const r = over.getBoundingClientRect(); return { x: (e.clientX - r.left) / (r.width || stage.w), y: (e.clientY - r.top) / (r.height || stage.h) }; };
const px = (a, b) => Math.hypot((a.x - b.x) * stage.w, (a.y - b.y) * stage.h);
function pinAt(p, reach) {
  let best = null, bd = reach;
  for (const l of selected()) if (!l.locked) pinsOf(l).forEach((q, i) => { const d = px(p, q); if (d < bd) { bd = d; best = { l, i }; } });
  return best;
}
function edgeAt(p, reach) {
  for (const l of selected()) if (l.type === 'mask' && !l.locked && l.points.length < MAX_MASK_PTS) {
    let best = null, bd = reach;
    l.points.forEach((a, i) => { const q = nearestOnSegment({ x: p.x * stage.w, y: p.y * stage.h }, { x: a.x * stage.w, y: a.y * stage.h }, { x: l.points[(i + 1) % l.points.length].x * stage.w, y: l.points[(i + 1) % l.points.length].y * stage.h }); const d = Math.hypot(q.x - p.x * stage.w, q.y - p.y * stage.h); if (d < bd) { bd = d; best = { l, i, x: q.x / stage.w, y: q.y / stage.h }; } });
    if (best) return best;
  }
  return null;
}
const layerAt = p => { for (let i = doc.layers.length - 1; i >= 0; i--) { const l = doc.layers[i]; if (l.visible && inPoly(p.x, p.y, outlineOf(l))) return l; } return null; };
const mates = l => (l.group ? doc.layers.filter(x => x.group === l.group).map(x => x.id) : [l.id]);
function choose(l, add, alone) {
  const ids = alone ? [l.id] : mates(l);
  if (add) ui.sel = ui.sel.includes(l.id) ? ui.sel.filter(i => !ids.includes(i)) : [...ids, ...ui.sel.filter(i => !ids.includes(i))];
  else ui.sel = [l.id, ...ids.filter(i => i !== l.id)];
  ui.pins.clear();
}

over.addEventListener('pointerdown', e => {
  if (document.body.classList.contains('present')) { wakeBar(true); return; }
  if (e.button > 0) return;
  if (document.activeElement && document.activeElement.blur && document.activeElement !== document.body) document.activeElement.blur();
  const p = at(e), touch = e.pointerType === 'touch', reach = touch ? 26 : 15;
  try { over.setPointerCapture(e.pointerId); } catch { /* fine without */ }
  if (cam.align) { let b = -1, bd = 60; cam.pins.forEach((q, i) => { const d = px(p, q); if (d < bd) { bd = d; b = i; } }); if (b >= 0) drag = { kind: 'cam', i: b }; return; }
  hover = null;
  const hit = pinAt(p, reach);
  if (hit) {
    if (ui.sel[0] !== hit.l.id) { ui.sel = [hit.l.id, ...ui.sel.filter(i => i !== hit.l.id)]; ui.pins.clear(); }
    if (e.shiftKey) { if (ui.pins.has(hit.i)) ui.pins.delete(hit.i); else ui.pins.add(hit.i); if (!ui.pins.has(hit.i)) { paint(); return; } }
    else if (!ui.pins.has(hit.i)) ui.pins = new Set([hit.i]);
    const q = pinsOf(hit.l)[hit.i];
    drag = { kind: 'pin', id: hit.l.id, i: hit.i, grab: { x: q.x - p.x, y: q.y - p.y }, start: clone(pinsOf(hit.l)), at: { ...q }, was: JSON.stringify(doc) };
    live.laserPos = { ...q }; sync(); paint(); return;
  }
  const edge = !e.shiftKey && edgeAt(p, touch ? 14 : 8);
  if (edge) {
    const was = JSON.stringify(doc);
    edge.l.points.splice(edge.i + 1, 0, { x: edge.x, y: edge.y });
    ui.pins = new Set([edge.i + 1]); ui.sel = [edge.l.id, ...ui.sel.filter(i => i !== edge.l.id)];
    drag = { kind: 'pin', id: edge.l.id, i: edge.i + 1, grab: { x: 0, y: 0 }, start: clone(edge.l.points), at: { x: edge.x, y: edge.y }, was, moved: true };
    pushUndo(was); changed(); return;
  }
  const l = layerAt(p), add = e.shiftKey || e.ctrlKey || e.metaKey || ui.multi;
  if (l) {
    if (add || !ui.sel.includes(l.id)) choose(l, add, e.altKey);
    else { ui.sel = [l.id, ...ui.sel.filter(i => i !== l.id)]; ui.pins.clear(); }
    const move = editable();
    if (ui.sel.includes(l.id) && move.length && !l.locked) drag = { kind: 'move', from: p, was: JSON.stringify(doc), start: move.map(m => ({ id: m.id, pts: clone(m.points), mesh: m.mesh ? clone(m.mesh.pts) : null })) };
    paint(); return;
  }
  drag = { kind: 'box', from: p, at: p, add };
});
over.addEventListener('pointermove', e => {
  const p = at(e);
  if (!drag) {
    const h = !cam.align && !pinAt(p, 15) && edgeAt(p, 8);
    hover = h || null; over.style.cursor = cam.align ? 'grab' : pinAt(p, 15) ? 'grab' : h ? 'copy' : layerAt(p) ? 'move' : 'crosshair';
    return;
  }
  if (drag.kind === 'cam') { cam.pins[drag.i] = { x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) }; return; }
  if (drag.kind === 'box') { drag.at = p; return; }
  const begin = () => { if (!drag.moved) { drag.moved = true; pushUndo(drag.was); } };
  if (drag.kind === 'pin') {
    const l = doc.layers.find(x => x.id === drag.id); if (!l) { drag = null; return; }
    const set = ui.pins, raw = { x: clamp(p.x + drag.grab.x, -0.25, 1.25), y: clamp(p.y + drag.grab.y, -0.25, 1.25) };
    if (!drag.moved && px(raw, drag.start[drag.i]) < 1) return;
    begin();
    const q = snap(raw, (m, i) => m.id === l.id && (set.has(i) || i === drag.i), e.altKey);
    const dx = q.x - drag.start[drag.i].x, dy = q.y - drag.start[drag.i].y, pts = pinsOf(l);
    set.forEach(i => { if (pts[i] && drag.start[i]) { pts[i].x = drag.start[i].x + dx; pts[i].y = drag.start[i].y + dy; } });
    if (l.warp === 'mesh') cornersFromMesh(l);
    drag.at = q; live.laserPos = q;
  } else {
    if (!drag.moved && px(p, drag.from) < 3) return;
    begin();
    let dx = p.x - drag.from.x, dy = p.y - drag.from.y; guide = null;
    const ids = new Set(drag.start.map(s => s.id)); let pull = null;
    for (const s of drag.start) for (const c of s.pts) {        // whichever corner lands on something first pulls the rest
      const q = { x: c.x + dx, y: c.y + dy }, r = snap(q, m => ids.has(m.id), e.altKey);
      if (guide && (!pull || (guide.hit && !pull.g.hit))) pull = { dx: r.x - q.x, dy: r.y - q.y, g: guide };
    }
    guide = pull && pull.g; if (pull) { dx += pull.dx; dy += pull.dy; }
    for (const s of drag.start) { const l = doc.layers.find(x => x.id === s.id); if (l) shift(l, s, dx, dy); }
    live.laserPos = { x: p.x, y: p.y };
  }
  sync(); paintLight();
});
function shift(l, s, dx, dy) {
  l.points = s.pts.map(q => ({ x: q.x + dx, y: q.y + dy }));
  if (l.mesh && s.mesh) l.mesh.pts = s.mesh.map(q => ({ x: q.x + dx, y: q.y + dy }));
}
const cornersFromMesh = l => { l.points = meshCorners(l.mesh).map(i => ({ ...l.mesh.pts[i] })); };
function endDrag(e) {
  if (!drag) return;
  const d = drag; drag = null; guide = null;
  if (d.kind === 'box') {
    const x0 = Math.min(d.from.x, d.at.x), x1 = Math.max(d.from.x, d.at.x), y0 = Math.min(d.from.y, d.at.y), y1 = Math.max(d.from.y, d.at.y);
    const big = px(d.from, d.at) > 5, l = primary(), inside = q => q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1;
    if (!big) { if (ui.pins.size) ui.pins.clear(); else if (!d.add) ui.sel = []; }
    else {
      const pins = l && !l.locked ? pinsOf(l).map((q, i) => (inside(q) ? i : -1)).filter(i => i >= 0) : [];
      if (pins.length) ui.pins = new Set(d.add ? [...ui.pins, ...pins] : pins);
      else { const ls = doc.layers.filter(m => m.visible && m.points.every(inside)).map(m => m.id); if (ls.length) { ui.sel = ls; ui.pins.clear(); } }
    }
    paint(); return;
  }
  if (d.kind === 'cam') return;
  live.laserPos = null; sync();
  if (d.moved) save();
  paint();
}
over.addEventListener('pointerup', endDrag); over.addEventListener('pointercancel', endDrag);
over.addEventListener('dblclick', e => { const l = layerAt(at(e)); if (l) { choose(l, false, true); paint(); } });

/* ---- Moving by whole projector pixels ---- */
function nudge(dx, dy) {
  const ls = editable(); if (!ls.length) return;
  const n = native(), l = primary(), x = dx / n.w, y = dy / n.h;
  mark('nudge');
  if (ui.pins.size && l && !l.locked) { const pts = pinsOf(l); ui.pins.forEach(i => { if (pts[i]) { pts[i].x += x; pts[i].y += y; } }); if (l.warp === 'mesh') cornersFromMesh(l); }
  else for (const m of ls) shift(m, { pts: m.points, mesh: m.mesh && m.mesh.pts }, x, y);
  changed(false);
}

/* ============================ 15. CAMERA TRACE (this window only) ============================ */
const cam = { stream: null, alpha: 0.5, align: false, pins: null, H: null, mirror: false, why: '', list: [], dev: '' };
async function startCamera() {
  cam.why = '';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { cam.why = 'This browser gives pages no camera.'; paintCam(); return; }
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(cam.dev ? { deviceId: { exact: cam.dev } } : { facingMode: 'environment' }) }, audio: false });
    stopCamera(); cam.stream = s; const v = $('cam'); v.srcObject = s; v.hidden = false; const p = v.play(); if (p && p.catch) p.catch(() => {});
    s.getVideoTracks()[0].addEventListener('ended', () => { stopCamera(); paintCam(); });
    try { cam.list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch { cam.list = []; }
  } catch (e) { cam.why = e.name === 'NotAllowedError' ? (FRAMED ? 'The camera is not available in this preview. Use the offline copy.' : 'The camera was not allowed. Allow it in the address bar and try again.') : e.name === 'NotFoundError' ? 'No camera was found.' : 'The camera did not start: ' + e.message; }
  placeCamera(); paintCam();
}
function stopCamera() { if (cam.stream) cam.stream.getTracks().forEach(t => t.stop()); cam.stream = null; cam.align = false; $('cam').hidden = true; $('cam').srcObject = null; if (live.pattern) { live.pattern = false; sync(); } }
/* Flatten the camera view so its picture of the projector's frame lands exactly on the stage. */
function placeCamera() {
  const v = $('cam'), w = stage.w, h = stage.h; v.style.opacity = cam.align ? 1 : cam.alpha;
  const m = cam.align || !cam.H ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : cam.H, f = cam.mirror ? -1 : 1;
  const S = [m[0], (m[1] * w) / h, m[2] * w, (m[3] * h) / w, m[4], m[5] * h, m[6] / w, m[7] / h, m[8]];
  v.style.transform = `matrix3d(${S[0]},${S[3]},0,${S[6]},${S[1]},${S[4]},0,${S[7]},0,0,1,0,${S[2]},${S[5]},0,${S[8]})${f < 0 ? ` translateX(${w}px) scaleX(-1)` : ''}`;
}
function alignCamera(on) {
  if (on) { cam.align = true; cam.pins = cam.pins || rect(0.15, 0.15, 0.85, 0.85); live.pattern = true; }
  else { const H = homography(cam.pins, UNIT); if (H) cam.H = H; cam.align = false; live.pattern = false; }
  sync(); placeCamera(); paintCam(); hud();
}
function drawCamPins(W, H, d) {
  cx.beginPath(); cam.pins.forEach((p, i) => (i ? cx.lineTo(p.x * W, p.y * H) : cx.moveTo(p.x * W, p.y * H))); cx.closePath(); cx.lineWidth = 2 * d; cx.strokeStyle = '#fbbf24'; cx.stroke();
  cam.pins.forEach((p, i) => { cx.beginPath(); cx.arc(p.x * W, p.y * H, 9 * d, 0, 7); cx.lineWidth = 2.5 * d; cx.strokeStyle = '#000'; cx.stroke(); cx.fillStyle = '#fbbf24'; cx.fill(); tag(['Top left', 'Top right', 'Bottom right', 'Bottom left'][i], p.x * W, p.y * H + (i < 2 ? 24 : -24) * d, '#fff', d); });
}
