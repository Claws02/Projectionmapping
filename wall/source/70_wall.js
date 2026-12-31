/* ============================ 7. SOMETHING IN THE WALL: THE BIG SCREEN ============================
   Runs the rules, draws the wall, plays the sound, and keeps the room open for the phones. */
const isLocal = () => new URLSearchParams(location.search).get('net') === 'local';
const wall = { G: null, room: null, link: null, gl: null, progs: {}, scale: 1, slow: 0, fast: 0, last: 0, ink: null, inkKey: '', ctx: null, bufs: {}, S: null, song: null, code: '', qr: null, net: 'open', hint: 'One of you hides in the wall. The other has the hammer.', keys: new Set() };
function trouble(s) { const e = $('say'); e.textContent = s; e.hidden = !s; }

/* ---- picture ---- */
const WALL_VERT = `#version 300 es
in vec2 a; out vec2 v_canvasPos; out vec2 v_uv; void main(){ v_uv=vec2(a.x,1.-a.y); v_canvasPos=v_uv; gl_Position=vec4(a*2.-1.,0.,1.); }`;
function wallGL() {
  const c = $('wall'), gl = c.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) { trouble("This browser can't draw the wall. Try Chrome, Edge or Safari on a newer device."); return false; }
  wall.gl = gl; wall.progs = {}; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  wall.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, wall.tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); wall.inkKey = ''; return true;
}
function wallProg(room) {
  if (wall.progs[room]) return wall.progs[room]; const gl = wall.gl, mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram(); const vs = mk(gl.VERTEX_SHADER, WALL_VERT), fs = mk(gl.FRAGMENT_SHADER, PRELUDE + WALL_CODE(room) + DESIGN_MAIN); gl.attachShader(p, vs); gl.attachShader(p, fs); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { console.error('wall shader', gl.getShaderInfoLog(fs), gl.getProgramInfoLog(p)); trouble("This device's graphics couldn't draw the room."); }
  const u = {}; for (const n of ['u_isMesh', 'u_aspect', 'u_cal', 'u_opacity', 'u_scale', 'u_time', 'u_g[0]', 'u_ink']) u[n] = gl.getUniformLocation(p, n); return wall.progs[room] = { p, u };
}
/* As sharp as the device can keep smooth: it steps down when frames run late, and back up when there is room. */
function wallSize() { const c = $('wall'), k = Math.min(1.5, devicePixelRatio || 1), w = innerWidth * k, h = innerHeight * k, most = Math.min(1, 1440 / Math.max(w, h)) * wall.scale, W = Math.max(2, Math.round(w * most)), H = Math.max(2, Math.round(h * most)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } wall.G.shape(innerWidth / Math.max(1, innerHeight)); }
function pace(ms) { if (ms > 200) return; if (ms > 24) { wall.slow++; wall.fast = 0; } else if (ms < 17.8) { wall.fast++; wall.slow = Math.max(0, wall.slow - 0.5); } if (wall.slow > 24 && wall.scale > 0.45) { wall.scale = Math.max(0.45, wall.scale * 0.85); wall.slow = 0; wall.held = performance.now(); } if (wall.fast > 900 && wall.scale < 1 && performance.now() - (wall.held || 0) > 30000) { wall.scale = Math.min(1, wall.scale * 1.12); wall.fast = 0; } }
function drawWall() {
  const gl = wall.gl, G = wall.G, c = $('wall'); if (!gl || gl.isContextLost()) return; const v = wall.room.view({ qr: wall.qr, code: wall.code, link: wall.net === 'open' ? 'Getting a room ready' : wall.net === 'alone' ? 'Press Hunt from this screen' : wall.net === 'bad' ? 'No internet, so no phones' : '', hint: wall.hint }), key = JSON.stringify(v, (k, x) => (k === 'qr' ? !!x : x)) + innerWidth + 'x' + innerHeight;
  if (key !== wall.inkKey) { wall.inkKey = key; const k = wall.ink || (wall.ink = document.createElement('canvas')), W = Math.min(1600, Math.max(900, Math.round(innerWidth * Math.min(2, devicePixelRatio || 1)))), H = Math.round(W * innerHeight / innerWidth); if (k.width !== W || k.height !== H) { k.width = W; k.height = H; } const x = k.getContext('2d', { willReadFrequently: false }); wallInk(x, W, H, v); gl.bindTexture(gl.TEXTURE_2D, wall.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k); }
  const { p, u } = wallProg(G.N.room), g = wallPack(G); gl.useProgram(p); gl.viewport(0, 0, c.width, c.height); gl.uniform1f(u.u_isMesh, 1); gl.uniform1f(u.u_aspect, innerWidth / Math.max(1, innerHeight)); gl.uniform3f(u.u_cal, 0, 1, 1); gl.uniform1f(u.u_opacity, 1); if (u.u_scale) gl.uniform1f(u.u_scale, 1); if (u.u_time) gl.uniform1f(u.u_time, g[0]); gl.uniform4fv(u['u_g[0]'], g); gl.uniform1i(u.u_ink, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

/* ---- sound ---- */
const WALL_RATE = 32000;
function wallSound() {
  if (!wall.ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older */ } try { const c = wall.ctx = new (window.AudioContext || window.webkitAudioContext)(); wall.out = c.createGain(); wall.out.gain.value = 0.9; const lim = c.createDynamicsCompressor ? c.createDynamicsCompressor() : null; if (lim) { wall.out.connect(lim); lim.connect(c.destination); } else wall.out.connect(c.destination); wall.mu = c.createGain(); wall.mu.gain.value = 0; wall.low = c.createBiquadFilter(); wall.low.type = 'lowpass'; wall.low.frequency.value = 400; wall.mu.connect(wall.low); wall.low.connect(wall.out); } catch { wall.ctx = null; return; } }
  wall.ctx.resume().catch(() => {}); if (!wall.S) setTimeout(() => { wall.S = wallSounds(WALL_RATE); }, 30);
}
const wallLane = chans => { const b = wall.ctx.createBuffer(chans.length, chans[0].length, WALL_RATE); chans.forEach((d, i) => b.copyToChannel(d, i)); return b; };
function wallPlay(e) { const c = wall.ctx; if (!c || !wall.S || c.state !== 'running') return; const [n, vol, rate] = wallCue(e), d = wall.S[n]; if (!d) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = wall.bufs[n] || (wall.bufs[n] = wallLane([d])); s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, e.x * 1.25)); g.connect(p); p.connect(wall.out); } else g.connect(wall.out); s.start(); }
/* Each room's music is made once, off to the side. The wall muffles it, and holes let it out. */
function wallTune(room) {
  if (!wall.ctx || wall.song === room) return; wall.song = room; if (wall.src) { try { wall.src.stop(); } catch { /* not started */ } wall.src = null; }
  const put = m => { if (wall.song !== room || !m) return; const s = wall.src = wall.ctx.createBufferSource(); s.buffer = wallLane([m.L, m.R]); s.loop = true; s.connect(wall.mu); s.start(); };
  try { const url = URL.createObjectURL(new Blob([`onmessage=e=>{const m=(${brkMusic})(e.data[0],e.data[1]);postMessage(m,[m.L.buffer,m.R.buffer])}`], { type: 'text/javascript' })), w = new Worker(url); w.onmessage = e => { put(e.data); w.terminate(); URL.revokeObjectURL(url); }; w.onerror = e => { e.preventDefault(); w.terminate(); setTimeout(() => { if (wall.song === room) put(brkMusic(WALL_RATE, room)); }, 50); }; w.postMessage([WALL_RATE, room]); } catch { /* no music on this device */ }
}
function wallMix() { if (!wall.ctx || !wall.mu) return; const G = wall.G; let open = 0; for (const h of G.holes) open += h.r * h.r * 14; open = Math.min(1, open + (G.mode === 'over' || G.mode === 'won' ? 0.5 : 0)); const t = wall.ctx.currentTime, on = G.paused ? 0.15 : 1; wall.mu.gain.setTargetAtTime(0.55 * (0.22 + 0.16 * open) * on, t, 0.12); wall.low.frequency.setTargetAtTime(420 * Math.pow(26, open), t, 0.12); }

/* ---- one frame ---- */
function wallFrame(now) {
  requestAnimationFrame(wallFrame); const ms = now - (wall.last || now); wall.last = now; const dt = Math.min(0.1, ms / 1000), R = wall.room, G = wall.G; pace(ms); wallKeys(dt); R.step(dt); R.news(dt); for (const e of G.events.splice(0)) wallPlay(e); wallTune(G.N.room); wallMix(); wallSize(); drawWall();
  if (mineHere() && wall.ctx) { const near = G.heart(); if (near > 0.02 && now - (wall.beat || 0) > 1150 - 870 * near) { wall.beat = now; heartBeat(wall.ctx, near); } }          // the ear is this screen's when the hammer is
  const on = G.mode !== 'lobby'; if ($('bPause').hidden === (G.mode === 'play')) $('bPause').hidden = G.mode !== 'play'; $('bPause').textContent = G.paused ? 'Carry on' : 'Pause'; $('bHome').hidden = !on; $('bHere').hidden = on;
}
/* The hammer from this screen: drag or arrow keys to move it, tap or Space to smash, two fingers, the right button or L to listen. */
const mineHere = () => wall.room.way === 'swap' || wall.room.way === 'here';
function wallKeys(dt) { if (!mineHere() || wall.G.paused) return; const K = wall.keys, x = (K.has('ArrowRight') || K.has('KeyD') ? 1 : 0) - (K.has('ArrowLeft') || K.has('KeyA') ? 1 : 0), y = (K.has('ArrowUp') || K.has('KeyW') ? 1 : 0) - (K.has('ArrowDown') || K.has('KeyS') ? 1 : 0); if (x || y) wall.G.slide(x * 1.1 * dt, y * 1.1 * dt); }
function pressHere() { const R = wall.room, G = wall.G; if (!mineHere() || G.mode === 'count' || G.mode === 'play' || G.mode === 'lobby' || G.mt < 1.2) return; if (R.way === 'here') R.start(); }
function wireWall() {
  const c = $('wall'), at = new Map(); let moved = 0, t0 = 0, idle = 0; const peek = () => { $('bar').classList.remove('away'); document.body.classList.remove('quiet'); clearTimeout(idle); idle = setTimeout(() => { $('bar').classList.add('away'); document.body.classList.add('quiet'); }, 3500); }; peek();
  c.addEventListener('pointerdown', e => { e.preventDefault(); wallSound(); at.set(e.pointerId, [e.clientX, e.clientY]); if (mineHere() && wall.G.mode === 'play') { moved = 0; t0 = performance.now(); if (at.size > 1 || e.button === 2) wall.G.listen(true); return; } if (mineHere()) pressHere(); peek(); });
  addEventListener('pointermove', e => { const p = at.get(e.pointerId); if (mineHere() && wall.G.mode === 'play') { if (!p) return; const k = 2 * wall.G.hy / innerHeight * 1.15, dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.hypot(dx, dy); if (at.size < 2) wall.G.slide(dx * k, -dy * k); at.set(e.pointerId, [e.clientX, e.clientY]); return; } if (e.pointerType === 'mouse') peek(); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (!at.delete(e.pointerId)) return; if (at.size < 2) wall.G.listen(false); if (n === 'pointerup' && mineHere() && wall.G.mode === 'play' && !wall.G.paused && moved < 14 && performance.now() - t0 < 350 && e.button !== 2) { wall.G.swing(true); wall.G.swing(false); } });
  c.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.repeat || !wall.G) return; wallSound(); if (/^(Arrow|Space)/.test(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); wall.keys.add(e.code); if (e.code === 'KeyP' || e.code === 'Escape') wallPause(); if (e.code === 'KeyF') wallFull(); if (e.code === 'Space' && mineHere()) { if (wall.G.mode === 'play') wall.G.swing(true); else pressHere(); } if (e.code === 'KeyL' && mineHere()) wall.G.listen(true); });
  addEventListener('keyup', e => { wall.keys.delete(e.code); if (!wall.G || !mineHere()) return; if (e.code === 'Space') wall.G.swing(false); if (e.code === 'KeyL') wall.G.listen(false); }); addEventListener('blur', () => { wall.keys.clear(); if (mineHere()) { wall.G.swing(false); wall.G.listen(false); } });
  $('bFull').onclick = () => { wallSound(); wallFull(); }; $('bHere').onclick = () => { wallSound(); wall.room.huntHere(); $('bar').classList.add('away'); }; $('bPause').onclick = wallPause; $('bHome').onclick = () => { const back = new URLSearchParams(location.search).get('back'); if (wall.G.mode === 'lobby' && back) return; wall.room.home(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (wall.G.mode === 'play' && !wall.G.paused) wallPause(); } else { awake(); if (wall.ctx) wall.ctx.resume().catch(() => {}); } });
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); }); c.addEventListener('webglcontextrestored', () => wallGL());
}
function wallPause() { const G = wall.G; if (G.mode !== 'play' || wall.room.why) return; G.paused = !G.paused; }
function wallFull() { const d = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(() => {}); } catch { /* iPhones have no full screen for pages: Add to Home Screen does it */ } }

/* ---- opening the room ---- */
/* A private preview on claude.ai can't reach other devices, so there it is one screen against the computer. */
const ALONE = /claude/.test(location.hostname);
function wallQR(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c))); }
const phoneURL = code => { const here = /^https:$/.test(location.protocol) && !/claude/.test(location.hostname) ? location.origin + location.pathname : isLocal() ? location.origin + location.pathname : PAGE_URL; return here + '?join=' + code + (isLocal() ? '&net=local' : ''); };
async function openRoom() {
  wall.code = (() => { try { const c = sessionStorage.getItem('wall_code'); if (c && goodCode(c)) return c; } catch { /* fresh code */ } return makeCode(); })(); try { sessionStorage.setItem('wall_code', wall.code); } catch { /* a reload gets a new code */ }
  const L = wall.link = new Link(); L.on = { join() {}, leave: p => wall.room.gone(p), msg: (m, p) => wall.room.hear(m, p), trouble() {} };
  try { await L.open(wall.code, isLocal()); wall.net = 'on'; wall.qr = wallQR(phoneURL(wall.code)); } catch (e) { console.warn('[wall] no room:', e && e.message); wall.net = 'bad'; setTimeout(openRoom, 8000); }
}
function startWall() {
  $('screen').hidden = false; const q = new URLSearchParams(location.search), calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); const G = wall.G = new WallGame({ aspect: innerWidth / Math.max(1, innerHeight), seed: Math.floor(Math.random() * 2e9), calm }); wall.room = new WallRoom(G, { send: (m, p) => wall.link && wall.link.send(m, p) }); const sk = parseFloat(q.get('computer')); if (sk >= 0 && sk <= 1) wall.room.skill = sk;
  wireWall(); awake(); if (!wallGL()) return; if (ALONE) { wall.net = 'alone'; wall.hint = 'Drag to move the hammer. Tap to smash. Two fingers to listen.'; } else openRoom(); requestAnimationFrame(wallFrame);
}
function begin() {
  wirePhone(); const q = new URLSearchParams(location.search), code = cleanCode(q.get('join')); if (goodCode(code)) return joinRoom(code);
  if (ALONE) return startWall(); const small = Math.min(innerWidth, innerHeight) < 600 && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); if (small && !q.has('wall')) { $('phone').hidden = false; askCode(); } else startWall();
}
addEventListener('error', e => { if (!phone.v && $('say') && !$('screen').hidden && !wall.last) trouble("Something went wrong opening the game. Reload the page to try again."); });
begin();
