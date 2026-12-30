
/* ============================ 11. STUDIO: EDITS, UNDO, LINK ============================ */
const SID = Math.random().toString(36).slice(2) + Date.now().toString(36);
const out = { win: null, seen: 0, stat: null, seq: 0, open: false };
const undoStack = [], redoStack = [];
let lastEdit = { key: null, t: 0 };

function toast(msg) { const e = $('toast'); e.textContent = msg; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); }
function banner(msg) { $('bannerText').textContent = msg; $('banner').hidden = false; fitStage(); }

function post(m, transfer) {
  m.sid = SID;
  const direct = out.win && !out.win.closed;
  if (direct) try { out.win.postMessage(m, '*', transfer || []); } catch { /* closing */ }
  if (channel && !(direct && transfer)) try { channel.postMessage(m); } catch { /* closing */ }
}
/* Called inside the event that made the change, so the projector has it before the next frame. */
function sync() {
  const warm = [];
  for (const s of doc.scenes) for (const l of s.layers) if (l.media && (l.source === 'video' || l.source === 'image')) warm.push({ l: l.id, m: l.media.id });
  out.warm = warm;
  post({ type: 'LIVE', seq: ++out.seq, t: wall(), pic: picture(), warm });
}
let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 350);
}
function saveNow() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(doc)); storageOk = true; }
  catch (e) { if (storageOk) { storageOk = false; storageWhy = e.message; banner('This browser is not letting the studio autosave. Use Save to keep your project as a file.'); } }
}
/* Remember the project as it is now. Same key within a moment = one undo step (a slider drag). */
function mark(key = null) {
  const now = performance.now();
  if (key && key === lastEdit.key && now - lastEdit.t < 900) { lastEdit.t = now; return; }
  lastEdit = { key, t: now };
  pushUndo(JSON.stringify(doc));
}
function pushUndo(json) { undoStack.push(json); if (undoStack.length > 200) undoStack.shift(); redoStack.length = 0; }
function edit(fn, key = null, redraw = true) { mark(key); fn(); changed(redraw); }
function changed(redraw = true) { sync(); save(); if (redraw) paint(); else paintLight(); }
function travel(from, to, word) {
  if (!from.length) { toast('Nothing to ' + word); return; }
  to.push(JSON.stringify(doc));
  const was = doc.aspect;
  doc = JSON.parse(from.pop()); live.fade = null; lastEdit.key = null;
  ui.sel = ui.sel.filter(id => doc.layers.some(l => l.id === id)); ui.pins.clear();
  if (was !== doc.aspect) fitStage();
  changed();
}
const undo = () => travel(undoStack, redoStack, 'undo'), redo = () => travel(redoStack, undoStack, 'redo');

/* ---- What the projector window tells us ---- */
function fromOutput(m) {
  if (!m || typeof m !== 'object' || (m.to && m.to !== SID)) return;
  if (m.type === 'OUT_READY') { out.seen = performance.now(); linkState(); sync(); sendAudio(); }
  else if (m.type === 'OUT') {
    out.seen = performance.now(); const had = out.stat && out.stat.ratio; out.stat = m;
    if (!m.to) sync();
    if (doc.aspect === 'fill' && had !== m.ratio) fitStage();
    linkState();
  } else if (m.type === 'OUT_CLOSED') { out.seen = 0; out.stat = null; pumps.forEach(p => p.stop()); linkState(); }
  else if (m.type === 'WANT') { const f = mediaFiles.get(m.id); if (f) post({ type: 'FILE', id: m.id, f }); }
  else if (m.type === 'WANT_CAPTURE') startPump(m.id);
  else if (m.type === 'SHOT_OK') { const p = pumps.get(m.id); if (p) p.wait = Math.max(0, p.wait - 1); }
  else if (m.type === 'KEY' && typeof m.key === 'string') hotkey(m.key);
}
if (channel) channel.onmessage = e => { if (e.data && !e.data.sid) fromOutput(e.data); };
addEventListener('message', e => { if (out.win && e.source === out.win) fromOutput(e.data); });
const linked = () => performance.now() - out.seen < 3000 && out.seen > 0;
function linkState() {
  const on = linked(), p = $('linkPill'), s = out.stat;
  const slow = on && s && s.fps && s.fps < 50;
  p.className = 'pill' + (on ? (slow || (s && !s.gl) ? ' bad' : ' on') : '');
  p.textContent = !on ? 'Projector window closed' : s && !s.gl ? 'Projector window has no WebGL2' : s && s.full ? 'Projector live, full screen' : 'Projector live';
  $('hudOut').hidden = !on || !s;
  if (on && s) {
    $('hudOut').innerHTML = `Projector <b>${s.w}×${s.h}</b> · <b>${Math.round(s.fps)}</b> FPS${s.q < 1 ? ` · ${s.q * 100}% detail` : ''}`;
    $('hudOut').className = slow ? 'bad' : '';
    $('outStat').textContent = Math.round(s.fps) + ' FPS';
  } else $('outStat').textContent = '';
  if (on !== out.open) { out.open = on; if (!on) out.stat = null; }
}
setInterval(() => { linkState(); post({ type: 'PING', t: wall() }); }, 1000);

async function openOutput() {
  if (isPhone()) { phoneOutput(); return; }
  if (linked() && out.win && !out.win.closed) { out.win.focus(); toast('The projector window is already open'); return; }
  let w = null;
  try { w = window.open(location.href.split('#')[0] + '#output', 'um361x_projector_output', 'popup,width=1024,height=768'); } catch { /* blocked */ }
  if (!w) { cannotOpen(); return; }
  out.win = w;
  /* If the browser will say where the projector is, put the window there. */
  if (window.getScreenDetails) {
    try {
      const d = await window.getScreenDetails(), s = d.screens.find(x => x !== d.currentScreen && !x.isInternal) || d.screens.find(x => x !== d.currentScreen);
      if (s) { setTimeout(() => post({ type: 'PLACE', x: s.availLeft, y: s.availTop, w: s.availWidth, h: s.availHeight }), 700); toast('Sent to the second screen. Double-click it for full screen.'); return; }
    } catch { /* not allowed: drag it */ }
  }
  toast('Drag the new window to the projector, then double-click it for full screen');
}
function cannotOpen() {
  showDialog(`<h2>${FRAMED ? 'The projector window needs your own browser tab' : 'Your browser blocked the projector window'}</h2>
    ${FRAMED ? `<p>This preview is not allowed to open a second window or capture a screen. The offline copy can do both.</p>
    <ol><li>Download the offline copy and open it in Chrome or Edge on the computer that drives the projector.</li><li>Press <b>Projector Output</b> there.</li></ol>`
    : '<p>Allow pop-ups for this page in the address bar, then press <b>Projector Output</b> again.</p>'}
    <div class="row">${FRAMED ? '<button class="btn main" data-do="offline">Download offline copy</button>' : ''}<button class="btn" data-do="close">Close</button></div>`);
}
/* This file, exactly as it was before the page started. */
function offlineCopy() {
  const s = '</' + 'script>';
  return `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<title>UM361X Projection Studio</title>\n<style id="studio-css">${PRISTINE.css}</style>\n</head>\n<body>\n${PRISTINE.root}\n<script id="studio-js">${PRISTINE.js}${s}\n</body>\n</html>\n`;
}
async function saveFile(name, text, type) {
  const blob = new Blob([text], { type });
  if (window.claude && window.claude.use) {
    try { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data: blob }); return true; } } catch { toast('The download was not saved'); return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  return true;
}

/* ---- A clock that keeps going when this window is covered, for sound and captures ---- */
const ticker = { w: null, need: () => document.hidden && (audio.mode !== 'off' || pumps.size) };
try {
  ticker.w = new Worker(URL.createObjectURL(new Blob(['let h=0;onmessage=e=>{clearInterval(h);if(e.data)h=setInterval(()=>postMessage(0),16)}'], { type: 'text/javascript' })));
  ticker.w.onmessage = () => { audioFrame(); pumps.forEach(p => p.tick()); };
} catch { /* only matters while covered */ }
const tickerCheck = () => { if (ticker.w) ticker.w.postMessage(ticker.need() ? 1 : 0); };
document.addEventListener('visibilitychange', () => { tickerCheck(); if (document.hidden) saveNow(); });
addEventListener('pagehide', saveNow);
let audioSent = false;
function sendAudio() { post({ type: 'AUDIO', a: audioNow }); }
function audioFrame() {
  audio.update(wall());
  if (audio.mode !== 'off') { if (linked()) sendAudio(); audioSent = true; }
  else if (audioSent) { audioSent = false; sendAudio(); }
}

/* ---- Captures ---- */
const pumps = new Map();
function startPump(id) {
  const c = captures.get(id);
  if (!c || pumps.has(id)) return;
  const p = { wait: 0, busy: false, at: 0, track: null, live: true };
  const shoot = async src => {
    if (p.busy || p.wait > 1 || !linked()) { if (p.wait > 1 && performance.now() - p.at > 1000) p.wait = 0; return; }
    p.busy = true;
    try {
      const w = src.displayWidth || src.videoWidth, h = src.displayHeight || src.videoHeight, k = Math.min(1, 1600 / w);
      const bmp = await createImageBitmap(src, k < 1 ? { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'medium' } : {});
      p.wait++; p.at = performance.now(); post({ type: 'SHOT', id, bmp }, [bmp]);
    } catch { /* a dropped frame */ }
    p.busy = false;
  };
  p.stop = () => { p.live = false; if (p.track) p.track.stop(); pumps.delete(id); tickerCheck(); };
  p.tick = () => {};
  if (window.MediaStreamTrackProcessor) {
    p.track = c.stream.getVideoTracks()[0].clone();
    const reader = new MediaStreamTrackProcessor({ track: p.track, maxBufferSize: 1 }).readable.getReader();
    (async () => { while (p.live) { const { value, done } = await reader.read(); if (done) break; await shoot(value); value.close(); } })().catch(() => {});
  } else p.tick = () => { if (c.video.readyState >= 2) shoot(c.video); };
  pumps.set(id, p); tickerCheck();
}
async function startCapture(targets) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { cannotCapture(); return; }
  let s;
  try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 60 }, cursor: 'motion' }, audio: true }); }
  catch (e) { if (FRAMED) cannotCapture(); else toast(e.name === 'NotAllowedError' ? 'Nothing was shared' : 'Capture failed: ' + e.message); return; }
  addCapture(s, targets);
}
function addCapture(s, targets) {
  const track = s.getVideoTracks()[0], id = 'cap_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.srcObject = s;
  const p = video.play(); if (p && p.catch) p.catch(() => {});
  captures.set(id, { stream: s, name: track.label || 'Screen', video, audio: s.getAudioTracks().length > 0 }); streams.set(id, s);
  track.addEventListener('ended', () => { endCapture(id); toast('Screen capture ended'); });
  edit(() => { for (const l of targets) { const q = doc.layers.find(x => x.id === l.id); if (q) { q.source = 'capture'; q.capture = id; } } });
  if (captures.get(id).audio) toast('Capturing with sound. Choose it in Audio to drive the lights.');
  return id;
}
function endCapture(id) {
  const c = captures.get(id); if (!c) return;
  if (audio.stream === c.stream) audio.stop();
  c.stream.getTracks().forEach(t => t.stop()); captures.delete(id); streams.delete(id);
  if (pumps.has(id)) pumps.get(id).stop();
  post({ type: 'CAPTURE_NEW', id }); paint();
}
const cannotCapture = () => showDialog(`<h2>Screen capture is not available here</h2><p>${FRAMED ? 'This preview cannot see your screen. Open the offline copy in Chrome or Edge to capture a tab, a game or a window.' : 'This browser cannot share a screen with a page. Chrome or Edge on a computer can.'}</p>
  <div class="row">${FRAMED ? '<button class="btn main" data-do="offline">Download offline copy</button>' : ''}<button class="btn" data-do="close">Close</button></div>`);

/* ---- Files ---- */
async function loadFile(file, targets) {
  const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name) ? 'video' : /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.name) ? 'image' : null;
  if (!kind) { toast('Choose a video or a picture'); return; }
  const id = 'file_' + hashStr(file.name + file.size + file.lastModified).toString(36) + file.size.toString(36), f = { blob: file, name: file.name, kind };
  mediaFiles.set(id, f); media.missing.delete(id);
  store.put(id, f).then(ok => { if (!ok) toast('Loaded, but this browser will not remember the file after a restart'); });
  edit(() => {
    for (const l of targets) {
      const q = doc.layers.find(x => x.id === l.id); if (!q) continue;
      q.source = kind; q.media = { id, name: file.name }; q.crop = { x: 0, y: 0, w: 1, h: 1 };
      q.video = { paused: false, rate: 1, in: 0, out: 0, dur: 0, t: wall(), p: 0 };
    }
  });
  toast('Loaded ' + file.name);
}
/* The clip's length arrives once the browser has read it. */
media.onReady = (id, v) => {
  if (!v) { toast('This browser cannot play that file'); return; }
  if (v.duration && isFinite(v.duration)) {
    let hit = false;
    for (const l of [...doc.layers, ...doc.scenes.flatMap(s => s.layers)]) if (l.media && l.media.id === id && !l.video.dur) { l.video.dur = v.duration; if (!l.video.out) l.video.out = v.duration; hit = true; }
    if (hit) changed();
  } else paint();
};
/* The other window has it when this one does not (the studio was reloaded). */
media.onAsk = () => paint();

/* ============================ 12. SCENES ============================ */
const SCENE_KEYS = 9;
function playScene(id) {
  const s = doc.scenes.find(x => x.id === id);
  if (!s) return;
  if (live.show) stopShow();
  const from = { black: doc.black, layers: clone(doc.layers) }, before = { ...picture() };
  before.layers = from.layers;
  mark();
  doc.scene = s.id; doc.black = s.black;
  if (!s.black) {
    /* Moving pictures carry on from where they are, not from when the scene was saved. */
    const t = wall(), now = new Map(from.layers.map(l => [l.id, l]));
    doc.layers = clone(s.layers);
    for (const l of doc.layers) if (l.type === 'quad') {
      const a = now.get(l.id);
      if (a && a.type === 'quad' && a.source === l.source && a.preset === l.preset) l.clock = { t, p: phaseOf(a, t) };
      if (a && a.media && l.media && a.media.id === l.media.id && !l.video.paused) { l.video.p = videoPos(a.video, t); l.video.t = t; }
    }
  }
  live.fade = { id: newId('f'), start: wall(), dur: doc.fadeSec, from };
  R.adopt(before, picture(), wall());
  ui.sel = ui.sel.filter(i => doc.layers.some(l => l.id === i)); ui.pins.clear();
  changed();
  clearTimeout(playScene.t);
  playScene.t = setTimeout(() => { live.fade = null; sync(); }, doc.fadeSec * 1000 + 250);
}
function snapScene(s) { s.layers = clone(doc.layers); s.black = false; }
function addScene() {
  if (doc.scenes.length >= 40) { toast('40 scenes is the limit'); return; }
  edit(() => { const s = { id: newId('s'), name: 'Scene ' + (doc.scenes.length + 1), black: false, layers: [] }; snapScene(s); doc.scenes.push(s); doc.scene = s.id; doc.black = false; });
  sceneMenu(doc.scene, true);
}
const bare = l => { const c = clone(l); delete c.clock; if (c.video) { delete c.video.t; delete c.video.p; delete c.video.dur; } return c; };
const sceneTouched = s => !s.black && JSON.stringify(s.layers.map(bare)) !== JSON.stringify(doc.layers.map(bare));
/* Copy today's corner positions into every scene, after nudging the projector. */
function alignScenes() {
  const m = new Map(doc.layers.map(l => [l.id, l])); let n = 0;
  edit(() => {
    for (const s of doc.scenes) for (const l of s.layers) {
      const a = m.get(l.id); if (!a || a.type !== l.type) continue;
      l.points = clone(a.points); if (l.type === 'quad') { l.warp = a.warp; l.mesh = clone(a.mesh); l.cal = clone(a.cal); }
      n++;
    }
  });
  toast(n ? 'Every scene now uses this alignment' : 'No scene shares these surfaces yet');
}
function sceneMenu(id, fresh) {
  const s = doc.scenes.find(x => x.id === id); if (!s) return;
  const i = doc.scenes.indexOf(s);
  showDialog(`<h2>${fresh ? 'Name this scene' : 'Scene options'}</h2>
    <input type="text" id="scName" maxlength="40" value="${esc(s.name)}" aria-label="Scene name">
    ${i < SCENE_KEYS ? `<p>Press <kbd>${i + 1}</kbd> to fade to it.</p>` : '<p>Keys 1 to 9 play the first nine scenes. Move this one left to give it a key.</p>'}
    <div class="row wrap">
      <button class="btn main" data-do="scSave">${fresh ? 'Done' : 'Save name'}</button>
      ${fresh ? '' : `${s.black ? '' : '<button class="btn" data-do="scUpdate">Replace with the stage</button>'}
      <button class="btn" data-do="scLeft"${i ? '' : ' disabled'}>Move left</button><button class="btn" data-do="scRight"${i < doc.scenes.length - 1 ? '' : ' disabled'}>Move right</button>
      <button class="btn bad" data-do="scDel">Delete scene</button>`}
    </div>`, {
    scSave: () => { const n = $('scName').value.trim(); if (n && n !== s.name) edit(() => { sc(id).name = n; }); closeDialog(); },
    scUpdate: () => { edit(() => { snapScene(sc(id)); doc.scene = id; }); closeDialog(); toast('Scene updated'); },
    scLeft: () => { edit(() => doc.scenes.splice(i - 1, 0, doc.scenes.splice(i, 1)[0])); closeDialog(); },
    scRight: () => { edit(() => doc.scenes.splice(i + 1, 0, doc.scenes.splice(i, 1)[0])); closeDialog(); },
    scDel: () => { edit(() => { doc.scenes.splice(i, 1); if (doc.scene === id) doc.scene = null; }); closeDialog(); toast('Scene deleted. Undo brings it back.'); }
  });
  $('scName').focus(); $('scName').select();
}
const sc = id => doc.scenes.find(x => x.id === id);

/* ============================ 13. SAVE AND LOAD ============================ */
const EMBED_LIMIT = 24e6;
const toDataUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
async function exportProject() {
  const used = new Set([...doc.layers, ...doc.scenes.flatMap(s => s.layers)].filter(l => l.media).map(l => l.media.id));
  const files = []; let room = EMBED_LIMIT, left = 0;
  for (const id of used) {
    const f = mediaFiles.get(id) || await store.get(id);
    if (!f || f.blob.size > room) { left++; continue; }
    room -= f.blob.size;
    try { files.push({ id, name: f.name, kind: f.kind, type: f.blob.type, data: await toDataUrl(f.blob) }); } catch { left++; }
  }
  const ok = await saveFile('um361x-project.json', JSON.stringify({ app: 'um361x-studio', ...doc, files }, null, files.length ? 0 : 2), 'application/json');
  if (ok) toast(left ? `Project saved. ${left} large or missing file${left > 1 ? 's are' : ' is'} not inside it, so keep the original${left > 1 ? 's' : ''}.` : 'Project saved');
}
async function importProject(file) {
  let next, raw;
  try { raw = JSON.parse(await file.text()); next = readDoc(raw); }
  catch (e) { toast(e instanceof SyntaxError ? 'That file is not a project (it is not valid JSON)' : e.message); return; }
  for (const f of Array.isArray(raw.files) ? raw.files : []) {
    const m = /^data:([^;,]*);base64,(.*)$/s.exec(f && f.data);
    if (!m || typeof f.id !== 'string') continue;
    try {
      const bin = atob(m[2]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const g = { blob: new Blob([u], { type: m[1] }), name: String(f.name || 'file').slice(0, 120), kind: f.kind === 'image' ? 'image' : 'video' };
      mediaFiles.set(f.id, g); store.put(f.id, g);
    } catch { /* leave it missing */ }
  }
  mark(); doc = next; live.fade = null; ui.sel = doc.layers.length ? [doc.layers[0].id] : []; ui.pins.clear();
  fitStage(); changed(); toast('Loaded ' + file.name);
}
