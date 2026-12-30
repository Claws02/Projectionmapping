
/* ============================ 16. PANELS ============================ */
const I = {
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10 5.300A9 9 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.700M6.500 6.800A17 17 0 0 0 2 12s4 7 10 7a9 9 0 0 0 4-1"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  open: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.500-2"/></svg>',
  bin: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  dots: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/></svg>'
};
const srcName = l => (l.type === 'mask' ? `Mask, ${l.points.length} points${l.invert ? ', inverted' : ''}` : l.source === 'shader' ? (l.glsl ? 'Custom code' : D[l.preset].name) : l.source === 'capture' ? (captures.has(l.capture) ? 'Live: ' + captures.get(l.capture).name : 'Capture ended') : (l.media ? l.media.name : 'No file'));

/* paint() redraws the panels; paintLight() only touches numbers, so a slider keeps its grip while it moves. */
function paint() {
  if (IS_OUTPUT) return;
  for (const [id, on] of [['snapBtn', ui.snap], ['gridBtn', ui.grid], ['loupeBtn', ui.loupe], ['blackBtn', live.blackout], ['audioBtn', audio.mode !== 'off'], ['camBtn', !!cam.stream]]) $(id).classList.toggle('on', on);
  $('blackBtn').textContent = live.blackout ? 'Blackout is on' : 'Blackout';
  $('aspect').value = doc.aspect; $('laser').checked = live.laser;
  $('undo').disabled = !undoStack.length; $('redo').disabled = !redoStack.length;
  paintLayers(); paintInspector(); paintCues(); hud();
}
function paintLight() { hud(); pinFields(); }

function paintLayers() {
  const s = selected(), box = $('layers');
  $('layerCount').textContent = doc.layers.length || '';
  box.innerHTML = [...doc.layers].reverse().map(l => `<div class="lay${l.type === 'mask' ? ' mask' : ''}${ui.sel.includes(l.id) ? ' on' : ''}" data-id="${esc(l.id)}"${touchy() ? '' : ' draggable="true"'}>
    <span class="sw" style="background:${l.type === 'mask' ? '#fb7185' : `linear-gradient(${l.color},${l.color2})`}"></span>
    <span class="nm"><b>${esc(l.name)}</b><i>${l.group ? 'Grouped · ' : ''}${esc(srcName(l))}</i></span>
    ${l.type === 'quad' ? `<button class="ic${l.solo ? ' hot' : ' dim'}" data-a="solo" title="Solo: project only this surface" aria-pressed="${l.solo}">S</button>` : ''}
    <button class="ic${l.locked ? ' hot' : ' dim'}" data-a="lock" title="${l.locked ? 'Unlock' : 'Lock'}" aria-pressed="${l.locked}">${l.locked ? I.lock : I.open}</button>
    <button class="ic${l.visible ? '' : ' dim'}" data-a="vis" title="${l.visible ? 'Hide' : 'Show'}" aria-pressed="${l.visible}">${l.visible ? I.eye : I.off}</button>
    <button class="ic" data-a="del" title="Delete">${I.bin}</button></div>`).join('') || '<p class="note">Nothing on the stage. Press <b>+ Surface</b> to start.</p>';
  const g = $('layerTools').querySelector('[data-lt=group]'), grouped = s.length && s.every(l => l.group && l.group === s[0].group);
  g.textContent = grouped ? 'Ungroup' : 'Group'; g.disabled = !(grouped || s.length > 1);
  for (const k of ['up', 'down', 'dup']) $('layerTools').querySelector(`[data-lt=${k}]`).disabled = !s.length;
}
$('layers').addEventListener('click', e => {
  const row = e.target.closest('.lay'); if (!row) return;
  const l = doc.layers.find(x => x.id === row.dataset.id), b = e.target.closest('[data-a]'); if (!l) return;
  if (b) {
    const a = b.dataset.a;
    if (a === 'del') { removeLayers([l.id]); return; }
    edit(() => { if (a === 'vis') l.visible = !l.visible; else if (a === 'lock') l.locked = !l.locked; else l.solo = !l.solo; });
    return;
  }
  choose(l, e.shiftKey || e.ctrlKey || e.metaKey || ui.multi, e.altKey); paint();
});
let dragRow = null;
$('layers').addEventListener('dragstart', e => { const r = e.target.closest('.lay'); if (r) { dragRow = r.dataset.id; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', r.dataset.id); } catch { /* old browsers */ } } });
$('layers').addEventListener('dragover', e => { const r = e.target.closest('.lay'); if (!dragRow || !r) return; e.preventDefault(); document.querySelectorAll('.lay.drop').forEach(x => x.classList.remove('drop')); r.classList.add('drop'); });
$('layers').addEventListener('drop', e => {
  const r = e.target.closest('.lay'); if (!dragRow || !r) return; e.preventDefault();
  const from = doc.layers.findIndex(l => l.id === dragRow), to = doc.layers.findIndex(l => l.id === r.dataset.id); dragRow = null;
  if (from >= 0 && to >= 0 && from !== to) edit(() => doc.layers.splice(to, 0, doc.layers.splice(from, 1)[0])); else paintLayers();
});
$('layers').addEventListener('dragend', () => { dragRow = null; document.querySelectorAll('.lay.drop').forEach(x => x.classList.remove('drop')); });

function removeLayers(ids) {
  if (!ids.length) return;
  edit(() => { doc.layers = doc.layers.filter(l => !ids.includes(l.id)); ui.sel = ui.sel.filter(i => !ids.includes(i)); ui.pins.clear(); });
  toast(ids.length > 1 ? ids.length + ' layers deleted' : 'Deleted. Undo brings it back.');
}
function addLayer(mask) {
  if (doc.layers.length >= 64) { toast('64 layers is the limit'); return; }
  const o = (doc.layers.length % 5) * 0.035, n = doc.layers.filter(l => l.type === (mask ? 'mask' : 'quad')).length + 1;
  edit(() => {
    const l = mask ? makeMask('Mask ' + n, rect(0.35 + o, 0.32 + o, 0.65 + o, 0.62 + o)) : makeQuad('Surface ' + n, rect(0.22 + o, 0.2 + o, 0.62 + o, 0.65 + o), 'outline');
    const m = doc.layers.findIndex(x => x.type === 'mask');       // new surfaces go under the masks
    if (!mask && m >= 0) doc.layers.splice(m, 0, l); else doc.layers.push(l);
    ui.sel = [l.id]; ui.pins.clear();
  });
}
function order(dir) {
  const ids = new Set(ui.sel), L = doc.layers, idx = L.map((l, i) => (ids.has(l.id) ? i : -1)).filter(i => i >= 0);
  if (!idx.length || (dir > 0 ? idx[idx.length - 1] === L.length - 1 : idx[0] === 0)) return;
  edit(() => { for (const i of dir > 0 ? idx.reverse() : idx) [L[i], L[i + dir]] = [L[i + dir], L[i]]; });
}
function duplicate() {
  const s = selected(); if (!s.length || doc.layers.length + s.length > 64) return;
  edit(() => {
    const made = [], groups = new Map();
    for (const l of doc.layers.filter(x => ui.sel.includes(x.id))) {
      const c = clone(l); c.id = newId(l.type === 'mask' ? 'm' : 'q'); c.name = l.name + ' copy'; c.locked = false;
      if (c.group) { if (!groups.has(c.group)) groups.set(c.group, newId('g')); c.group = groups.get(c.group); }
      shift(c, { pts: c.points, mesh: c.mesh && c.mesh.pts }, 0.03, 0.03);
      doc.layers.splice(doc.layers.indexOf(l) + 1, 0, c); made.push(c.id);
    }
    ui.sel = made; ui.pins.clear();
  });
}
function group() {
  const s = selected(); if (!s.length) return;
  const all = s[0].group && s.every(l => l.group === s[0].group);
  if (!all && s.length < 2) return;
  edit(() => { const g = all ? null : newId('g'); for (const l of s) l.group = g; });
  toast(all ? 'Ungrouped' : 'Grouped. Alt-click picks one member.');
}

/* ---- Inspector controls: each one names a field; one handler reads and writes them all ---- */
const F = {
  speed: ['Speed', 0, 3, 0.05, v => v.toFixed(2) + '×'], scale: ['Scale', 0.4, 3, 0.05, v => v.toFixed(2) + '×'],
  react: ['Audio reactivity', 0, 3, 0.05, v => Math.round(v * 100) + '%'], opacity: ['Opacity', 0, 1, 0.01, v => Math.round(v * 100) + '%'],
  'cal.black': ['Black level', -0.3, 0.3, 0.005, v => (v > 0 ? '+' : '') + Math.round(v * 100) + '%'], 'cal.gamma': ['Gamma', 0.4, 2.5, 0.02, v => v.toFixed(2)], 'cal.bright': ['Brightness', 0, 2, 0.01, v => Math.round(v * 100) + '%'],
  'key.thr': ['Remove', 0, 1, 0.005, v => Math.round(v * 100) + '%'], 'key.soft': ['Softness', 0.005, 0.5, 0.005, v => Math.round(v * 200) + '%'],
  'video.rate': ['Playback rate', 0.1, 3, 0.05, v => v.toFixed(2) + '×'], feather: ['Edge feather', 0, 200, 1, v => Math.round(v) + ' px']
};
const getF = (l, k) => k.split('.').reduce((o, p) => o[p], l);
const setF = (l, k, v) => { const p = k.split('.'), q = p.pop(); p.reduce((o, x) => o[x], l)[q] = v; };
const rng = (l, k) => { const [n, a, b, s, f] = F[k], v = getF(l, k); return `<label class="f"><span>${n} <output>${f(v)}</output></span><input type="range" data-f="${k}" min="${a}" max="${b}" step="${s}" value="${v}" title="Double-click to reset"></label>`; };
const RESET = { speed: 1, scale: 1, react: 1, opacity: 1, 'cal.black': 0, 'cal.gamma': 1, 'cal.bright': 1, 'key.thr': 0.2, 'key.soft': 0.12, 'video.rate': 1, feather: 0 };

const insp = $('insp');
function paintInspector() {
  const l = primary(), s = selected(), n = s.filter(x => x.type === (l && l.type)).length;
  const keep = insp.scrollTop, keepGal = insp.querySelector('.gal') ? insp.querySelector('.gal').scrollTop : 0;
  const tabs = !l ? [] : l.type === 'mask' ? [['mask', 'Mask']] : [['design', 'Design'], ['source', 'Source'], ['shape', 'Shape & light'], ['code', 'Code']];
  const tab = l && l.type === 'mask' ? 'mask' : ui.tab;
  $('tabs').innerHTML = tabs.map(([k, t]) => `<button role="tab" data-tab="${k}" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}">${t}</button>`).join('') || '<button disabled>Nothing selected</button>';
  if (!l) { insp.innerHTML = '<p class="note">Click a surface or mask on the stage to change it.<br><br><b>+ Surface</b> adds four corners to pin to a wall. <b>+ Mask</b> keeps light off a TV, a door or a frame.</p>'; codeFor = null; return; }
  if (tab === 'code' && codeFor === l.id && insp.querySelector('.code')) return;        // never disturb typing
  if (tab !== 'code') codeFor = null;
  insp.innerHTML = (n > 1 ? `<p class="note"><b>${n} ${l.type === 'mask' ? 'masks' : 'surfaces'}</b> change together.</p>` : '') + { mask: maskTab, design: designTab, source: sourceTab, shape: shapeTab, code: codeTab }[tab](l);
  if (tab === 'design') { fillThumbs(); insp.querySelector('.gal').scrollTop = keepGal; }
  if (tab === 'code') wireCode(l);
  if (tab === 'source') wireCrop(l);
  pinFields(); insp.scrollTop = keep;
}
const nameRow = l => `<div class="row"><input type="text" id="lname" value="${esc(l.name)}" maxlength="60" aria-label="Name" style="flex:1"></div>`;
/* Arrow buttons for fingers: the selected point, or the whole layer, by one projector pixel. */
const padHtml = `<div class="pad phone">${[['←', -1, 0, 'left'], ['↑', 0, -1, 'up'], ['↓', 0, 1, 'down'], ['→', 1, 0, 'right']].map(([t, x, y, n]) => `<button class="btn s" data-nudge="${x},${y}" aria-label="Move ${n} one pixel">${t}</button>`).join('')}</div>`;
function maskTab(l) {
  return `<div class="card">${nameRow(l)}
      <label class="tick">Invert: project only inside<input type="checkbox" data-c="invert"${l.invert ? ' checked' : ''}></label>
      ${rng(l, 'feather')}</div>
    <div class="card"><div class="head">Points <small>${l.points.length} of ${MAX_MASK_PTS}</small></div>
      <p class="note">Click an edge on the stage to add a point there. Select a point and press Delete to remove it.</p>
      <div class="row"><button class="btn s grow" data-do="addPt">Add point</button><button class="btn s grow" data-do="delPt">Remove point</button></div>${padHtml}
      <div class="pins" id="pins"></div></div>`;
}
function designTab(l) {
  const list = Object.entries(D).filter(([, d]) => ui.cat === 'all' || d.cat === ui.cat), groups = CATS.filter(([c]) => list.some(([, d]) => d.cat === c));
  return `<button class="btn phone" data-do="watch">See this design full screen</button><div class="card">
      <div class="chips">${[['all', 'All ' + Object.keys(D).length], ['env', '3D'], ['arch', 'Minimal'], ['depth', 'Depth'], ['party', 'Party'], ['show', 'Wall show'], ['util', 'Utility']].map(([k, t]) => `<button class="btn s${ui.cat === k ? ' on' : ''}" data-cat="${k}">${t}</button>`).join('')}</div>
      <div class="gal">${groups.map(([c, t]) => (groups.length > 1 ? `<h4>${t}</h4>` : '') + list.filter(([, d]) => d.cat === c).map(([k, d]) => `<button data-design="${k}" class="${l.source === 'shader' && l.preset === k && !l.glsl ? 'on' : ''}" title="${esc(d.name)}"><canvas width="96" height="64" data-th="${k}"></canvas><span>${esc(d.name)}</span></button>`).join('')).join('')}</div>
      <label class="tick">Keep my colors when I switch<input type="checkbox" id="keepCol"${ui.keepColors ? ' checked' : ''}></label></div>
    <div class="card"><div class="head">Colors <span class="row">${['color', 'color2', 'color3'].map((k, i) => `<input type="color" data-col="${k}" value="${l[k]}" aria-label="Color ${i + 1}">`).join('')}</span></div>
      <div class="pal">${PALETTES.map((p, i) => `<button data-pal="${i}" aria-label="Palette ${i + 1}" style="background:linear-gradient(90deg,${p[0]} 33%,${p[1]} 33% 66%,${p[2]} 66%)"></button>`).join('')}</div></div>
    <div class="card">${rng(l, 'speed')}${rng(l, 'scale')}${rng(l, 'react')}${rng(l, 'opacity')}
      ${audio.mode === 'off' ? '<button class="btn s" data-do="audio">Turn on audio</button>' : ''}</div>`;
}
const srcReady = l => (l.source === 'capture' ? captures.has(l.capture) : l.media && mediaFiles.has(l.media.id));
function sourceTab(l) {
  const v = l.source === 'video', img = l.source === 'image', c = l.source === 'capture', live1 = [...captures.entries()];
  let s = `<div class="card"><div class="head">What this surface shows</div>
    <div class="two"><button class="btn s${l.source === 'shader' ? ' on' : ''}" data-do="useDesign">Design</button><button class="btn s${v || img ? ' on' : ''}" data-do="pickFile">Video or image</button></div>
    <button class="btn s${c ? ' on' : ''}" data-do="capture">Capture a tab, window or screen</button>
    ${live1.length ? `<div class="chips">${live1.map(([id, k]) => `<button class="btn s${l.capture === id && c ? ' on' : ''}" data-cap="${id}">${esc(k.name.slice(0, 28))}</button>`).join('')}</div>` : ''}
    <input type="file" id="mediaFile" accept="video/*,image/*" hidden></div>`;
  if (l.source === 'shader') return s + '<p class="note">Drop a video or picture onto the stage, or pick one here. To map YouTube or a game, capture its tab or window.</p>';
  if (!srcReady(l)) return s + `<div class="card"><p class="note"><b>${c ? 'This capture has ended.' : esc((l.media && l.media.name) || 'File') + ' is not in this browser.'}</b> The surface stays dark on the projector until you bring it back.</p><button class="btn main" data-do="${c ? 'capture' : 'pickFile'}">${c ? 'Capture again' : 'Find the file'}</button></div>`;
  if (v) {
    const d = l.video.dur || 0, o = l.video.out || d;
    s += `<div class="card"><div class="head">${esc(l.media.name)}</div>
      <div class="row"><button class="btn s grow" data-do="play">${l.video.paused ? 'Play' : 'Pause'}</button><button class="btn s grow" data-do="restart">Restart</button></div>
      <label class="f"><span>Position <output id="vpos"></output></span><input type="range" id="vseek" min="0" max="${d || 1}" step="0.01"></label>
      ${rng(l, 'video.rate')}
      <label class="f"><span>Loop starts <output>${l.video.in.toFixed(2)} s</output></span><input type="range" data-trim="in" min="0" max="${d || 1}" step="0.05" value="${l.video.in}"></label>
      <label class="f"><span>Loop ends <output>${o.toFixed(2)} s</output></span><input type="range" data-trim="out" min="0" max="${d || 1}" step="0.05" value="${o}"></label></div>`;
  }
  s += `<div class="card"><div class="head">Crop <button class="btn s" data-do="uncrop">Use it all</button></div><div id="cropBox"><canvas width="288" height="162"></canvas></div><p class="note">Drag a box around the part to project.</p></div>
    <div class="card"><div class="head">Remove a background color</div>
      <div class="chips">${[['off', 'Off'], ['black', 'Black'], ['green', 'Green'], ['custom', 'Pick']].map(([k, t]) => `<button class="btn s${l.key.mode === k ? ' on' : ''}" data-key="${k}">${t}</button>`).join('')}${l.key.mode === 'custom' ? `<input type="color" data-keycol value="${l.key.color}" aria-label="Color to remove">` : ''}</div>
      ${l.key.mode === 'off' ? '' : rng(l, 'key.thr') + rng(l, 'key.soft')}</div>
    <div class="card">${rng(l, 'opacity')}</div>`;
  if (c) s += `<button class="btn bad" data-do="endCap">Stop this capture</button>`;
  return s;
}
function shapeTab(l) {
  const m = l.warp === 'mesh';
  return `<div class="card">${nameRow(l)}
      <div class="two"><button class="btn s${m ? '' : ' on'}" data-do="flat">Flat, 4 corners</button><button class="btn s${m ? ' on' : ''}" data-do="mesh">Mesh, curved</button></div>
      ${m ? `<div class="two"><label class="f">Across<select data-mesh="cols">${[3, 4, 5, 6].map(n => `<option${n === l.mesh.cols ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Down<select data-mesh="rows">${[3, 4, 5, 6].map(n => `<option${n === l.mesh.rows ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <label class="tick">Smooth curves<input type="checkbox" id="meshSmooth"${l.mesh.smooth ? ' checked' : ''}></label>
      <p class="note">Drag points on the stage to bend the picture around a pillar or prop. Drag a box to take several.</p>` : '<p class="note">Flat surfaces keep exact perspective. Switch to mesh for a pillar, a curve or a prop.</p>'}
      <div class="row"><button class="btn s grow" data-do="resetShape">Reset shape</button><button class="btn s grow" data-do="fillStage">Fill the picture</button></div></div>
    <div class="card"><div class="head">Light on this surface <button class="btn s" data-do="resetCal">Reset</button></div>
      ${rng(l, 'cal.bright')}${rng(l, 'cal.gamma')}${rng(l, 'cal.black')}
      <p class="note">In a lit room, raise gamma until shadow detail shows. Lower black level to deepen the darks.</p></div>
    <div class="card"><div class="head">${m ? 'Selected point' : 'Corners'} <small>projector px</small></div>${padHtml}<div class="pins" id="pins"></div></div>
    <button class="btn s" data-do="alignScenes">Use this alignment in every scene</button>`;
}

/* ---- Pin coordinates, typed or read ---- */
function pinFields() {
  const box = $('pins'), l = primary(); if (!box || !l) return;
  const n = native(), pts = pinsOf(l), show = l.type === 'quad' && l.warp === 'mesh' ? [...ui.pins].slice(0, 8) : pts.map((_, i) => i), sig = l.id + show.join();
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.innerHTML = show.length ? '<span></span><span>X</span><span>Y</span>' + show.map(i => `<span>${pinName(l, i)}</span><input type="number" step="0.5" data-pin="${i}" data-ax="x" aria-label="${pinName(l, i)} X"><input type="number" step="0.5" data-pin="${i}" data-ax="y" aria-label="${pinName(l, i)} Y">`).join('') : '<span style="grid-column:1/-1">Click a point on the stage.</span>';
  }
  box.querySelectorAll('input').forEach(e => { if (document.activeElement !== e && pts[e.dataset.pin]) e.value = (pts[e.dataset.pin][e.dataset.ax] * (e.dataset.ax === 'x' ? n.w : n.h)).toFixed(1); });
}

/* ---- One set of listeners for the whole inspector ---- */
insp.addEventListener('click', e => { const n = e.target.dataset && e.target.dataset.nudge; if (n) nudge(...n.split(',').map(Number)); });
const kin = () => { const l = primary(); return l ? selected().filter(x => x.type === l.type) : []; };
const quads = () => selected().filter(l => l.type === 'quad');
insp.addEventListener('input', e => {
  const t = e.target, l = primary(); if (!l) return;
  if (t.dataset.f) {
    const k = t.dataset.f, v = parseFloat(t.value), now = wall();
    edit(() => { for (const x of kin()) { if (k === 'speed') rebase(x, now); if (k === 'video.rate') { x.video.p = videoPos(x.video, now); x.video.t = now; } setF(x, k, v); } }, 'f' + k, false);
    t.previousElementSibling.querySelector('output').textContent = F[k][4](v);
  } else if (t.dataset.col) { edit(() => { for (const x of quads()) x[t.dataset.col] = t.value; }, t.dataset.col, false); paintLayers(); }
  else if (t.dataset.keycol !== undefined) edit(() => { for (const x of quads()) x.key.color = t.value; }, 'keycol', false);
  else if (t.id === 'lname') { edit(() => { l.name = t.value; }, 'name' + l.id, false); paintLayers(); }
  else if (t.id === 'vseek') edit(() => { for (const x of quads()) if (x.video.dur) { x.video.p = parseFloat(t.value); x.video.t = wall(); } }, 'vseek', false);
  else if (t.dataset.trim) {
    const v = parseFloat(t.value), k = t.dataset.trim;
    edit(() => { for (const x of quads()) if (x.source === 'video') { const w = x.video, d = w.dur || 1e9, pos = videoPos(w, wall()); if (k === 'in') w.in = clamp(v, 0, videoEnd(w) - 0.3); else w.out = clamp(v, w.in + 0.3, d); w.p = clamp(pos, w.in, videoEnd(w)); w.t = wall(); } }, 'trim' + k, false);
    t.value = k === 'in' ? l.video.in : l.video.out; t.previousElementSibling.querySelector('output').textContent = parseFloat(t.value).toFixed(2) + ' s';
  } else if (t.dataset.pin) {
    const v = parseFloat(t.value), n = native(), i = +t.dataset.pin; if (!isFinite(v) || l.locked) return;
    edit(() => { pinsOf(l)[i][t.dataset.ax] = clamp(v / (t.dataset.ax === 'x' ? n.w : n.h), -1, 2); if (l.warp === 'mesh') cornersFromMesh(l); }, 'pin' + i, false);
  }
});
insp.addEventListener('change', e => {
  const t = e.target, l = primary(); if (!l) return;
  lastEdit.key = null;
  if (t.dataset.c) edit(() => { for (const x of kin()) x[t.dataset.c] = t.checked; });
  else if (t.id === 'keepCol') ui.keepColors = t.checked;
  else if (t.id === 'mediaFile' && t.files[0]) loadFile(t.files[0], quads());
  else if (t.dataset.mesh) edit(() => { for (const x of quads()) if (x.warp === 'mesh') x.mesh = resizeMesh(x.mesh, t.dataset.mesh === 'cols' ? +t.value : x.mesh.cols, t.dataset.mesh === 'rows' ? +t.value : x.mesh.rows); ui.pins.clear(); });
  else if (t.id === 'meshSmooth') edit(() => { for (const x of quads()) if (x.mesh) x.mesh.smooth = t.checked; });
  else if (t.dataset.pin) pinFields();
});
insp.addEventListener('dblclick', e => { const k = e.target.dataset && e.target.dataset.f; if (k) edit(() => { for (const x of kin()) { if (k === 'speed') rebase(x); setF(x, k, RESET[k]); } }); });
function useDesign(k) {
  edit(() => { for (const x of quads()) {
    const d = D[k]; x.source = 'shader'; x.preset = k; x.glsl = null;
    if (!ui.keepColors) { x.color = d.colors[0]; x.color2 = d.colors[1]; x.color3 = d.colors[2]; }
  } });
}
insp.addEventListener('click', e => {
  const b = e.target.closest('button'), l = primary(); if (!b || !l) return;
  const s = b.dataset;
  if (s.cat) { ui.cat = s.cat; paintInspector(); }
  else if (s.design) useDesign(s.design);
  else if (s.pal) edit(() => { const p = PALETTES[s.pal]; for (const x of quads()) { x.color = p[0]; x.color2 = p[1]; x.color3 = p[2]; } });
  else if (s.key) edit(() => { for (const x of quads()) { x.key.mode = s.key; if (s.key === 'black') { x.key.thr = 0.06; x.key.soft = 0.12; } else if (s.key !== 'off') { x.key.thr = 0.2; x.key.soft = 0.12; } } });
  else if (s.cap) edit(() => { for (const x of quads()) { x.source = 'capture'; x.capture = s.cap; } });
  else if (s.do && ACT[s.do]) ACT[s.do](l);
});
const ACT = {
  watch: l => present(true, l.id),
  audio: () => togglePop('audioPop', true),
  useDesign: () => edit(() => { for (const x of quads()) x.source = 'shader'; }),
  pickFile: () => $('mediaFile').click(),
  capture: () => startCapture(quads()),
  endCap: l => endCapture(l.capture),
  uncrop: () => edit(() => { for (const x of quads()) x.crop = { x: 0, y: 0, w: 1, h: 1 }; }),
  play: l => edit(() => { const p = !l.video.paused, t = wall(); for (const x of quads()) { x.video.p = videoPos(x.video, t); x.video.t = t; x.video.paused = p; } }),
  restart: () => edit(() => { for (const x of quads()) { x.video.p = x.video.in; x.video.t = wall(); } }),
  flat: () => edit(() => { for (const x of quads()) if (x.warp === 'mesh') { cornersFromMesh(x); x.warp = 'quad'; x.mesh = null; } ui.pins.clear(); }),
  mesh: () => edit(() => { for (const x of quads()) if (x.warp !== 'mesh') { x.mesh = meshFromQuad(x.points, 4, 4); x.warp = 'mesh'; } ui.pins.clear(); }),
  resetShape: () => edit(() => { for (const x of quads()) if (!x.locked) { if (x.warp === 'mesh') x.mesh = meshFromQuad(meshCorners(x.mesh).map(i => x.mesh.pts[i]), x.mesh.cols, x.mesh.rows, x.mesh.smooth); else x.points = rect(0.15, 0.15, 0.85, 0.85); } }),
  fillStage: () => edit(() => { for (const x of quads()) if (!x.locked) { x.points = rect(0, 0, 1, 1); if (x.warp === 'mesh') x.mesh = meshFromQuad(x.points, x.mesh.cols, x.mesh.rows, x.mesh.smooth); } }),
  resetCal: () => edit(() => { for (const x of quads()) x.cal = { black: 0, gamma: 1, bright: 1 }; }),
  alignScenes,
  addPt: l => { if (l.points.length >= MAX_MASK_PTS) { toast(MAX_MASK_PTS + ' points is the limit'); return; } edit(() => { const i = ui.pins.size ? [...ui.pins][0] : l.points.length - 1, a = l.points[i], b = l.points[(i + 1) % l.points.length]; l.points.splice(i + 1, 0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); ui.pins = new Set([i + 1]); }); },
  delPt: l => removePoints(l)
};
function removePoints(l) {
  const n = ui.pins.size;
  if (!n) { toast('Select a point first'); return; }
  if (l.points.length - n < 3) { toast('A mask needs at least 3 points'); return; }
  edit(() => { l.points = l.points.filter((_, i) => !ui.pins.has(i)); ui.pins.clear(); });
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && b.dataset.tab !== 'mask') { ui.tab = b.dataset.tab; codeFor = null; paintInspector(); } });

/* ---- Gallery pictures: drawn by the real shaders, one a frame ---- */
const thumbs = new Map(); let thumbQueue = [], thumbHover = null;
function putThumb(c, px, w, h) {
  const g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  g.putImageData(im, 0, 0); return im;
}
function fillThumbs() {
  thumbQueue = [];
  insp.querySelectorAll('canvas[data-th]').forEach(c => { const im = thumbs.get(c.dataset.th); if (im) c.getContext('2d').putImageData(im, 0, 0); else thumbQueue.push(c); });
}
function stepThumbs(t) {
  const c = thumbQueue.shift();
  if (c && c.isConnected) { const p = R.thumb(c.dataset.th, 96, 64, 7.3); if (p) thumbs.set(c.dataset.th, putThumb(c, p, 96, 64)); else if (!R.ready(R.program(D[c.dataset.th].code))) thumbQueue.push(c); }
  if (thumbHover && thumbHover.isConnected) { const p = R.thumb(thumbHover.dataset.th, 96, 64, t % 1000); if (p) putThumb(thumbHover, p, 96, 64); }
}
insp.addEventListener('pointerover', e => { const b = e.target.closest('[data-design]'); thumbHover = b ? b.querySelector('canvas') : null; });
insp.addEventListener('pointerleave', () => { thumbHover = null; });

/* ---- Crop box ---- */
let cropDrag = null;
function wireCrop(l) {
  const box = $('cropBox'); if (!box) return;
  const pos = e => { const r = box.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / (r.width || 1), 0, 1), y: clamp((e.clientY - r.top) / (r.height || 1), 0, 1) }; };
  box.onpointerdown = e => { cropDrag = pos(e); try { box.setPointerCapture(e.pointerId); } catch { /* fine */ } mark(); };
  box.onpointermove = e => { if (!cropDrag) return; const p = pos(e), w = Math.abs(p.x - cropDrag.x), h = Math.abs(p.y - cropDrag.y); if (w < 0.03 || h < 0.03) return; const c = { x: Math.min(p.x, cropDrag.x), y: Math.min(p.y, cropDrag.y), w, h }; for (const x of quads()) x.crop = { ...c }; changed(false); };
  box.onpointerup = box.onpointercancel = () => { cropDrag = null; };
}
function drawCrop() {
  const box = $('cropBox'), l = primary(); if (!box || !l) return;
  const c = box.firstElementChild, g = c.getContext('2d'); let v = null;
  if (l.source === 'capture') { const k = captures.get(l.capture); v = k && k.video; } else if (l.media) { const e = media.els.get(media.key(l)); v = e && e.ok ? e.v : null; }
  const w = v && (v.videoWidth || v.naturalWidth), h = v && (v.videoHeight || v.naturalHeight); if (!w || !h) return;
  const H = Math.round((288 * h) / w); if (c.height !== H) c.height = H;
  try { g.drawImage(v, 0, 0, 288, H); } catch { return; }
  const r = l.crop; g.fillStyle = 'rgba(0,0,0,.62)';
  g.fillRect(0, 0, 288, r.y * H); g.fillRect(0, (r.y + r.h) * H, 288, H); g.fillRect(0, r.y * H, r.x * 288, r.h * H); g.fillRect((r.x + r.w) * 288, r.y * H, 288, r.h * H);
  g.strokeStyle = '#60a5fa'; g.lineWidth = 2; g.strokeRect(r.x * 288, r.y * H, r.w * 288, r.h * H);
}

/* ---- GLSL editor: compiles as you type, and the projector keeps the last version that worked ---- */
let codeFor = null, codeTimer = 0;
function codeTab(l) {
  return `<div class="card"><div class="head">${l.glsl ? 'Custom code' : esc(D[l.preset].name)} <button class="btn s" data-do2="revert"${l.glsl ? '' : ' disabled'}>Back to the design</button></div>
    <div class="code"><pre id="codeNo"></pre><textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Fragment shader code"></textarea></div>
    <div class="stat ok" id="codeStat">Running</div></div>
    <p class="note">Write <b>vec3 design(vec2 uv)</b> and return a color. <b>uv</b> runs from the top left of the surface.<br><b>u_time u_scale u_aspect</b><br><b>u_color u_color2 u_color3</b><br><b>u_bass u_mid u_high u_beat u_level u_spectrum[32]</b><br>Helpers: <b>noise fbm hash rot pal centered sq</b><br>Shaders from the older studio, with their own <b>main()</b>, still run.</p>`;
}
const numberLines = () => { const t = $('code'), n = t.value.split('\n').length; $('codeNo').textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); $('codeNo').scrollTop = t.scrollTop; };
function wireCode(l) {
  const t = $('code'); codeFor = l.id;
  t.value = l.glsl || D[l.preset].code; numberLines();
  t.addEventListener('input', () => { numberLines(); $('codeStat').className = 'stat'; $('codeStat').textContent = 'Checking…'; clearTimeout(codeTimer); codeTimer = setTimeout(() => compile(l.id), 300); });
  t.addEventListener('scroll', () => { $('codeNo').scrollTop = t.scrollTop; });
  t.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); const a = t.selectionStart; t.setRangeText('  ', a, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { clearTimeout(codeTimer); compile(l.id); }
  });
}
/* "ERROR: 0:12: 'x' : undeclared identifier" → line 12 */
function readErrors(log) {
  return log.split('\n').map(s => { const m = /^(ERROR|WARNING):\s*\d+:(\d+):\s*(.*)$/.exec(s.trim()); return m ? { line: +m[2], text: m[3] } : s.trim() ? { line: 0, text: s.trim() } : null; }).filter(Boolean);
}
function compile(id) {
  const t = $('code'), l = doc.layers.find(x => x.id === id); if (!t || !l || codeFor !== id) return false;
  const src = t.value, err = R.test(src), st = $('codeStat');
  if (err) {
    st.className = 'stat err';
    st.innerHTML = readErrors(err).slice(0, 8).map(e => (e.line ? `<button data-line="${e.line}">Line ${e.line}</button> ` : '') + esc(e.text)).join('\n') + '\nThe projector is still showing the last version that worked.';
    return false;
  }
  if (src !== (l.glsl || D[l.preset].code)) edit(() => { for (const x of quads()) { x.source = 'shader'; x.glsl = src === D[x.preset].code ? null : src; } }, 'code' + id, false);
  st.className = 'stat ok'; st.textContent = 'Compiled. Live on the projector.'; paintLayers();
  const b = insp.querySelector('[data-do2=revert]'); if (b) b.disabled = !l.glsl;
  return true;
}
insp.addEventListener('click', e => {
  const n = e.target.dataset && e.target.dataset.line;
  if (n) { const t = $('code'), L = t.value.split('\n'), a = L.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0); t.focus(); t.setSelectionRange(a, a + (L[n - 1] || '').length); t.scrollTop = Math.max(0, (n - 6) * 18); }
  if (e.target.dataset && e.target.dataset.do2 === 'revert') { codeFor = null; edit(() => { for (const x of quads()) x.glsl = null; }); }
});

/* ---- Cue deck ---- */
function paintCues() {
  $('cues').innerHTML = doc.scenes.map((s, i) => `<div class="cue${doc.scene === s.id ? ' on' : ''}" data-sc="${esc(s.id)}" role="button" tabindex="0" title="Fade to ${esc(s.name)}">${i < SCENE_KEYS ? `<kbd>${i + 1}</kbd>` : ''}<b>${esc(s.name)}</b>${doc.scene === s.id && sceneTouched(s) ? '<em>edited</em>' : ''}<button class="ic" data-more="${esc(s.id)}" title="Rename, replace, move or delete" aria-label="Options for ${esc(s.name)}">${I.dots}</button><i class="bar2"></i></div>`).join('') || '<p class="note">No scenes yet. Press + Scene to keep what is on the stage.</p>';
  $('fade').value = doc.fadeSec; $('fadeOut').textContent = doc.fadeSec.toFixed(1) + ' s';
}
$('cues').addEventListener('click', e => { const m = e.target.closest('[data-more]'); if (m) { sceneMenu(m.dataset.more); return; } const c = e.target.closest('[data-sc]'); if (c) playScene(c.dataset.sc); });
$('cues').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.sc) { e.preventDefault(); playScene(e.target.dataset.sc); } });
$('fade').addEventListener('input', e => { doc.fadeSec = parseFloat(e.target.value); $('fadeOut').textContent = doc.fadeSec.toFixed(1) + ' s'; save(); });
$('addScene').onclick = addScene;

/* ---- Audio and camera panels ---- */
function paintAudio() {
  const m = audio.mode, caps = [...captures.entries()].filter(([, c]) => c.audio);
  $('audioPop').innerHTML = `<div class="head">Audio drives the lights <button class="btn s" data-close>Close</button></div>
    <div class="two"><button class="btn s${m === 'mic' ? ' on' : ''}" data-au="mic">Microphone</button><button class="btn s${m === 'tab' ? ' on' : ''}" data-au="tab">Tab or system sound</button>
      ${caps.map(([id, c]) => `<button class="btn s${m === id ? ' on' : ''}" data-au="${id}">${esc(c.name.slice(0, 20))}</button>`).join('')}
      <button class="btn s${m === 'test' ? ' on' : ''}" data-au="test">Test beat</button><button class="btn s" data-au="off"${m === 'off' ? ' disabled' : ''}>Off</button></div>
    ${audio.why ? `<p class="note" style="color:var(--warn)">${esc(audio.why)}</p>` : ''}
    <div class="meter"><span>Bass</span><i id="mB" style="--c:#f43f5e"></i><span>Mid</span><i id="mM" style="--c:#facc15"></i><span>High</span><i id="mH" style="--c:#22d3ee"></i><span>Beat</span><i id="mK" style="--c:#fff"></i></div>
    <label class="f"><span>Sensitivity <output>${Math.round(audio.sens * 100)}%</output></span><input type="range" data-as="sens" min="0.1" max="3" step="0.05" value="${audio.sens}"></label>
    <label class="f"><span>Smoothing <output>${Math.round(audio.smooth * 100)}%</output></span><input type="range" data-as="smooth" min="0" max="1" step="0.02" value="${audio.smooth}"></label>
    <p class="note">Each surface has its own <b>Audio reactivity</b> under Design. Sound is only measured on this computer. It is not recorded or played back.</p>`;
}
$('audioPop').addEventListener('input', e => { const k = e.target.dataset.as; if (k) { audio[k] = parseFloat(e.target.value); e.target.previousElementSibling.querySelector('output').textContent = Math.round(audio[k] * 100) + '%'; } });
$('audioPop').addEventListener('click', async e => {
  const b = e.target.closest('[data-au]'); if (!b) return;
  const m = b.dataset.au; audio.why = '';
  try {
    if (m === 'off') audio.stop();
    else if (m === 'test') audio.test();
    else if (m === 'mic') { if (!navigator.mediaDevices) throw new Error('This browser gives pages no microphone.'); await audio.listen(await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), 'mic', true); }
    else if (m === 'tab') { if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error('This browser cannot share sound from a tab.'); const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); await audio.listen(s, 'tab', true); }
    else await audio.listen(captures.get(m).stream, m, false);
  } catch (x) { audio.why = x.name === 'NotAllowedError' ? (FRAMED ? 'Not available in this preview. Use the offline copy, or try Test beat here.' : 'Not allowed. Press it again and choose Allow or Share.') : x.name === 'NotFoundError' ? 'No microphone was found.' : x.message; }
  tickerCheck(); paintAudio(); paint();
});
audio.onEnd = () => { toast('The sound source ended'); paintAudio(); paint(); };
function paintCam() {
  const on = !!cam.stream;
  $('camPop').innerHTML = `<div class="head">Camera trace <button class="btn s" data-close>Close</button></div>
    ${cam.align ? `<p class="note"><b>The projector is showing a white frame.</b> Put the four pins on the corners of that frame as the camera sees them, then press Done.</p><button class="btn main" data-cam="done">Done</button>`
    : `<p class="note">See the wall behind your surfaces, in this window only. Put a webcam or phone camera where you stand.</p>
    ${on ? `<label class="f"><span>Camera strength <output>${Math.round(cam.alpha * 100)}%</output></span><input type="range" data-camalpha min="0" max="1" step="0.02" value="${cam.alpha}"></label>
      <button class="btn main" data-cam="align">${cam.H ? 'Line up again' : 'Line up with the projector'}</button>
      <label class="tick">Mirror<input type="checkbox" data-cammirror${cam.mirror ? ' checked' : ''}></label>
      ${cam.list.length > 1 ? `<select data-camdev aria-label="Camera">${cam.list.map((d, i) => `<option value="${esc(d.deviceId)}"${d.deviceId === cam.dev ? ' selected' : ''}>${esc(d.label || 'Camera ' + (i + 1))}</option>`).join('')}</select>` : ''}
      <button class="btn bad" data-cam="stop">Turn camera off</button>` : '<button class="btn main" data-cam="start">Turn camera on</button>'}`}
    ${cam.why ? `<p class="note" style="color:var(--warn)">${esc(cam.why)}</p>` : ''}`;
  $('camBtn').classList.toggle('on', on);
}
$('camPop').addEventListener('click', e => { const k = e.target.dataset.cam; if (k === 'start') startCamera(); else if (k === 'stop') { stopCamera(); paintCam(); } else if (k === 'align') alignCamera(true); else if (k === 'done') alignCamera(false); });
$('camPop').addEventListener('input', e => { const t = e.target; if (t.dataset.camalpha !== undefined) { cam.alpha = parseFloat(t.value); t.previousElementSibling.querySelector('output').textContent = Math.round(cam.alpha * 100) + '%'; placeCamera(); } });
$('camPop').addEventListener('change', e => { const t = e.target; if (t.dataset.cammirror !== undefined) { cam.mirror = t.checked; placeCamera(); } else if (t.dataset.camdev !== undefined) { cam.dev = t.value; startCamera(); } });

/* ============================ 17. NEC CONTROL (optional; talks to um361x_bridge.py on this computer) ============================ */
const nec = { ws: null, state: 'off', st: null, why: '', code: '', busy: '', port: 8742 };
try { nec.code = localStorage.getItem('um361x_bridge_code') || ''; } catch { /* ask again */ }
function necConnect() {
  if (nec.ws) { nec.ws.onclose = null; nec.ws.close(); }
  nec.state = 'connecting'; nec.why = ''; nec.st = null; paintNec();
  let ws;
  try { ws = nec.ws = new WebSocket('ws://127.0.0.1:' + nec.port); } catch (e) { nec.state = 'off'; nec.why = FRAMED ? 'This preview cannot reach your computer. Use the offline copy.' : e.message; paintNec(); return; }
  ws.onopen = () => ws.send(JSON.stringify({ cmd: 'hello', code: nec.code }));
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === 'hello') { nec.state = 'on'; try { localStorage.setItem('um361x_bridge_code', nec.code); } catch { /* fine */ } }
    else if (m.type === 'refused') { nec.why = m.error; nec.state = 'off'; ws.close(); }
    else if (m.type === 'status') nec.st = m;
    else if (m.type === 'done') { nec.busy = ''; if (!m.ok) { nec.why = m.error; toast(m.error); } else nec.why = ''; }
    paintNec();
  };
  ws.onclose = () => { if (!nec.why) nec.why = nec.state === 'on' ? 'The bridge stopped.' : isPhone() ? 'No bridge on this phone. It runs on a computer, so open the studio there.' : 'No answer from the bridge. Check that it is running' + (location.protocol === 'https:' ? ', and if the browser asks to reach your local network, choose Allow.' : ' on this computer.'); nec.state = 'off'; nec.busy = ''; nec.ws = null; paintNec(); };
}
function necSend(m) { if (nec.state !== 'on') return; nec.busy = m.cmd; nec.why = ''; nec.ws.send(JSON.stringify(m)); paintNec(); }
const ECO = [['off', 'Off, 100%'], ['auto', 'Auto'], ['normal', 'Normal, about 80%'], ['eco', 'Eco, about 60%']];
function paintNec() {
  const s = nec.st || {}, on = nec.state === 'on', ready = on && s.online, lit = ready && s.power === 'on';
  $('necBtn').classList.toggle('on', on);
  const dis = c => (c ? '' : ' disabled');
  $('necPop').innerHTML = `<div class="head">NEC UM361X control <button class="btn s" data-close>Close</button></div>
    ${!on ? `<p class="note">Optional. Runs the projector itself over your network: power, inputs, mute, eco and lamp hours. Start <b>um361x_bridge.py</b> on this computer, then type the pairing code it prints.</p>
      <div class="row"><input type="text" id="necCode" inputmode="numeric" maxlength="12" placeholder="Pairing code" value="${esc(nec.code)}" aria-label="Pairing code" style="flex:1"><button class="btn main" data-nec="connect"${dis(nec.state !== 'connecting')}>${nec.state === 'connecting' ? 'Connecting' : 'Connect'}</button></div>`
    : `<p class="note"><b>${s.online ? esc(s.model || 'Projector') + ': ' + esc(s.label || s.power || 'connected') : s.online === false ? 'The bridge is running, but the projector is not answering.' : 'Reading the projector…'}</b>${s.sim ? ' (practice mode, no real projector)' : ''}</p>
      <div class="two"><button class="btn s go" data-nec="on"${dis(ready && s.power === 'standby')}>Power on</button><button class="btn s bad" data-nec="off"${dis(lit)}>Power off</button>
      <button class="btn s${s.input === 'hdmi1' ? ' on' : ''}" data-nec="hdmi1"${dis(lit)}>HDMI 1</button><button class="btn s${s.input === 'hdmi2' ? ' on' : ''}" data-nec="hdmi2"${dis(lit)}>HDMI 2</button></div>
      <button class="btn s${s.mute ? ' on' : ''}" data-nec="mute"${dis(lit)}>${s.mute ? 'AV mute is on' : 'AV mute'}</button>
      <label class="f">Eco mode<select data-nececo${dis(lit)}>${s.eco ? '' : '<option selected disabled>Not read yet</option>'}${ECO.map(([k, t]) => `<option value="${k}"${s.eco === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="note">Lamp: <b>${s.lampHours === undefined || s.lampHours === null ? 'not read yet' : s.lampHours.toLocaleString() + ' hours'}</b>${s.lampLife === undefined || s.lampLife === null ? '' : `, <b>${s.lampLife}%</b> life left`}${nec.busy ? '<br>Sending…' : ''}</p>
      <button class="btn s" data-nec="bye">Disconnect</button>`}
    ${nec.why ? `<p class="note" style="color:var(--warn)">${esc(nec.why)}</p>` : ''}`;
}
$('necPop').addEventListener('click', e => {
  const k = e.target.dataset.nec; if (!k) return;
  if (k === 'connect') { nec.code = $('necCode').value.trim(); necConnect(); }
  else if (k === 'bye') { nec.why = 'Disconnected.'; nec.ws.close(); }
  else if (k === 'on') necSend({ cmd: 'power', on: true });
  else if (k === 'off') showDialog('<h2>Turn the projector off?</h2><p>The lamp cools down first, and the projector ignores commands until it has finished.</p><div class="row"><button class="btn bad" data-do="offNow">Turn off</button><button class="btn" data-do="close">Keep it on</button></div>', { offNow: () => { necSend({ cmd: 'power', on: false }); closeDialog(); } });
  else if (k === 'mute') necSend({ cmd: 'mute', on: !(nec.st && nec.st.mute) });
  else necSend({ cmd: 'input', value: k });
});
$('necPop').addEventListener('change', e => { if (e.target.dataset.nececo !== undefined) necSend({ cmd: 'eco', value: e.target.value }); });
$('necPop').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'necCode') { nec.code = e.target.value.trim(); necConnect(); } });

/* ============================ 18. HELP, SYSTEM CHECK, DIALOG ============================ */
let dlg = null;
function showDialog(html, acts = {}) { dlg = { close: closeDialog, offline: async () => { if (await saveFile('um361x-studio.html', offlineCopy(), 'text/html')) toast('Offline copy saved. Open it in Chrome or Edge.'); }, ...acts }; $('dialogBody').innerHTML = html; $('dialog').hidden = false; const b = $('dialogBody').querySelector('button'); if (b) b.focus(); }
function closeDialog() { $('dialog').hidden = true; dlg = null; }
$('dialog').addEventListener('click', e => { if (e.target === $('dialog')) closeDialog(); else { const k = e.target.dataset && e.target.dataset.do; if (k && dlg && dlg[k]) dlg[k](); } });
$('dialog').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'scName' && dlg && dlg.scSave) dlg.scSave(); });
const help = () => showDialog(`<h2>Set up in five steps</h2>
  <ol><li>Connect the computer to <b>HDMI 1</b> and set the projector as an extended display, not a mirror.</li>
  <li>Press <b>Projector Output</b>, drag that window to the projector and double-click it.</li>
  <li>Give a surface the <b>Calibration Card</b> and drag its corners onto the wall. Hold <b>Alt</b> to skip snapping.</li>
  <li>Add a <b>mask</b> over anything that should stay dark. Click its edge to add points.</li>
  <li>Choose designs, then press <b>+ Scene</b>. Keys 1 to 9 fade between scenes.</li></ol>
  <table><tr><td>Move by one projector pixel</td><td><kbd>Arrows</kbd>, <kbd>Shift</kbd> for 10</td></tr>
  <tr><td>Next pin</td><td><kbd>Tab</kbd></td></tr><tr><td>Select several</td><td><kbd>Shift</kbd> click, or drag a box</td></tr>
  <tr><td>Undo, redo</td><td><kbd>Ctrl Z</kbd> <kbd>Ctrl Y</kbd></td></tr><tr><td>Copy, group</td><td><kbd>Ctrl D</kbd> <kbd>Ctrl G</kbd></td></tr>
  <tr><td>Order, delete</td><td><kbd>[</kbd> <kbd>]</kbd> <kbd>Delete</kbd></td></tr><tr><td>Snap, grid, magnifier</td><td><kbd>S</kbd> <kbd>G</kbd> <kbd>M</kbd></td></tr>
  <tr><td>Blackout, video play or pause</td><td><kbd>B</kbd> <kbd>Space</kbd></td></tr><tr><td>Projector window, present here</td><td><kbd>P</kbd> <kbd>F</kbd></td></tr>
  <tr><td>White wall show, pause it</td><td><kbd>W</kbd> <kbd>Space</kbd></td></tr></table>
  <div class="row wrap"><button class="btn main" data-do="close">Got it</button><button class="btn" data-do="offline">Download offline copy</button></div>`);
async function systemCheck() {
  const rows = []; const add = (lvl, t, d) => rows.push([lvl, t, d]);
  showDialog('<h2>Checking…</h2><p>Measuring for about three seconds.</p>');
  const gl = R.gl;
  if (!gl) add('r', 'WebGL2 is missing', 'Turn on hardware acceleration, or use Chrome or Edge.');
  else { const x = gl.getExtension('WEBGL_debug_renderer_info'), n = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'graphics ready', soft = /swiftshader|llvmpipe|basic render/i.test(n); add(soft ? 'w' : 'g', soft ? 'Drawing without your graphics card' : 'WebGL2 on your graphics card', soft ? 'Turn on hardware acceleration in the browser settings.' : n); }
  const bad = Object.entries(D).filter(([, d]) => R.test(d.code)).map(([, d]) => d.name);
  add(bad.length ? 'r' : 'g', bad.length ? 'Some designs did not compile' : `All ${Object.keys(D).length} designs compile`, bad.join(', '));
  await new Promise(r => setTimeout(r, 3000));
  add(pace.fps >= 55 ? 'g' : 'w', `Studio window: ${Math.round(pace.fps)} FPS`, pace.q < 1 ? 'The stage is drawn at lower detail to protect the frame rate. The projector is not affected.' : '');
  const s = out.stat;
  if (!linked() || !s) add('w', 'Projector window is closed', 'Press Projector Output, then check again.');
  else {
    add(s.fps >= 55 ? 'g' : 'w', `Projector window: ${Math.round(s.fps)} FPS at ${s.w}×${s.h}`, s.fps < 55 ? 'Set the projector display to 60 Hz and close heavy programs.' : s.q < 1 ? 'Drawn at lower detail to hold the frame rate.' : '');
    sync(); await new Promise(r => setTimeout(r, 1300));
    add(out.stat && out.stat.lag < 40 ? 'g' : 'w', `Change to projector picture: ${out.stat ? out.stat.lag.toFixed(1) : '?'} ms`, '');
    if (s.err) add('r', 'The projector window reported an error', s.err);
  }
  let ok = false; try { localStorage.setItem('um361x_t', '1'); ok = localStorage.getItem('um361x_t') === '1'; localStorage.removeItem('um361x_t'); } catch { /* off */ }
  add(ok ? 'g' : 'w', ok ? 'Autosave works' : 'Autosave is blocked here', ok ? '' : 'Use Save to keep your project as a file.');
  const md = navigator.mediaDevices || {};
  add(md.getDisplayMedia && !FRAMED ? 'g' : 'w', md.getDisplayMedia && !FRAMED ? 'Screen capture is available' : 'Screen capture is not available here', FRAMED ? 'It works in the offline copy.' : '');
  add(md.getUserMedia ? 'g' : 'w', md.getUserMedia ? 'Camera and microphone can be asked for' : 'No camera or microphone here', '');
  add(jsErrors.length ? 'r' : 'g', jsErrors.length ? `${jsErrors.length} script error${jsErrors.length > 1 ? 's' : ''}` : 'No script errors', jsErrors.slice(-3).join(' | '));
  if ($('dialog').hidden) return rows;
  showDialog(`<h2>System check</h2><div class="chk">${rows.map(([l, t, d]) => `<span class="${l}">${l === 'g' ? '✓' : l === 'w' ? '!' : '✕'}</span><span>${esc(t)}</span>${d ? `<small>${esc(d)}</small>` : ''}`).join('')}</div><div class="row"><button class="btn main" data-do="close">Close</button><button class="btn" data-do="again">Check again</button></div>`, { again: systemCheck });
  return rows;
}
