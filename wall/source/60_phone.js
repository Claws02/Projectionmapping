/* ============================ 6. SOMETHING IN THE WALL: THE PHONE ============================
   A phone draws what the big screen tells it and sends presses back. The Thing gets the secret map. The hunter gets a pad,
   a hammer and an ear. */
const $ = id => document.getElementById(id);
const awake = () => { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch { /* older phones just dim */ } };
const phone = { link: new Link(), host: null, v: null, code: '', id: '', key: '', ctx: null, beat: 0, last: 0, out: { x: 0, y: 0, dx: 0, dy: 0, g: false, l: false }, was: '', heard: 0, asked: 0 };
function phoneId() { try { let s = sessionStorage.getItem('wall_id'); if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('wall_id', s); } return s; } catch { return phone.id || Math.random().toString(36).slice(2); } }
const toHost = m => { if (phone.host) phone.link.send(m, phone.host); };
function talk(html, acts = {}) { const key = html; if (phone.key === key) return; phone.key = key; $('talk').innerHTML = html; for (const b of $('talk').querySelectorAll('[data-do]')) b.onclick = () => { wakePhone(); acts[b.dataset.do](b); }; }
const safe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function wakePhone() { awake(); if (!phone.ctx) try { phone.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { phone.ctx = null; } if (phone.ctx && phone.ctx.state !== 'running') phone.ctx.resume().catch(() => {}); }

function askCode(note = '') {
  $('play').hidden = true; $('talk').hidden = false; $('who').textContent = 'Something in the Wall'; $('info').textContent = '';
  talk(`<h1>Type the code on the wall</h1><p>${safe(note) || 'Four letters and numbers. Or point your camera at the square on the wall.'}</p><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"><button class="main" data-do="go">Join</button><button data-do="wall">Use this device as the wall</button>`, { go: () => { const c = cleanCode($('code').value); if (goodCode(c)) joinRoom(c); else $('code').focus(); }, wall: () => { $('phone').hidden = true; startWall(); } });
  const i = $('code'); if (i) i.oninput = () => { i.value = cleanCode(i.value); if (goodCode(i.value)) joinRoom(i.value); };
}
async function joinRoom(code) {
  phone.code = code; phone.id = phoneId(); phone.host = null; phone.v = null; phone.began = performance.now(); $('phone').hidden = false; waiting();
  const L = phone.link; L.on = { join: p => L.send({ t: 'hi', id: phone.id }, p), leave: p => { if (p === phone.host) { phone.host = null; phone.v = null; $('play').hidden = true; $('talk').hidden = false; phone.began = performance.now(); waiting(); } }, msg: fromHost, trouble() {} };
  try { L.close(); await L.open(code, isLocal()); } catch { askCode("This phone couldn't reach the internet. Check its connection, then join again."); }
}
function waiting() {
  $('who').textContent = 'Something in the Wall'; $('info').textContent = '';
  const slow = performance.now() - (phone.began || 0) > 15000;
  talk(slow ? `<h1>Still looking for the wall</h1><p>Check that the wall shows the code ${safe(phone.code)}. Putting both on the same Wi-Fi helps.</p><button class="main" data-do="again">Try again</button><button data-do="other">Type another code</button>` : `<h1>Finding the wall</h1><p>Room ${safe(phone.code)}. Keep this page open.</p>`, { again: () => { phone.key = ''; joinRoom(phone.code); }, other: () => { phone.link.close(); askCode(); } });
}
function fromHost(m, p) {
  if (m.t === 'full') { phone.link.close(); askCode('Two phones are already playing in that room.'); return; }
  if (m.t === 'who') { phone.link.send({ t: 'hi', id: phone.id }, p); return; }
  if (m.t !== 'v' || (m.role !== 'thing' && m.role !== 'hunter')) return; phone.host = p; phone.v = m; phone.heard = performance.now(); showPhone();
}
const HOW = {
  thing: '<li><b>Crawl gently</b> and nobody sees you. Hurry, and the plaster bulges.</li><li><b>Hold Grab</b> near a treasure until your arm breaks through. Let go early and it was only a scare.</li><li><b>Tap the map</b> to fake a knock somewhere else.</li>',
  hunter: '<li><b>Watch the wall.</b> Bulges, cracks and scratching give it away. Some are fake.</li><li><b>Smash it.</b> Miss, and the hammer sticks while the hole gives it a way out.</li><li><b>Hold Listen.</b> Your phone beats faster when the Thing is close.</li>'
};
function showPhone() {
  const v = phone.v, playing = v.mode === 'play' && !v.paused, me = $('phone'); me.className = v.for ? 'blue' : 'red'; $('who').textContent = v.names[v.for]; $('pPause').hidden = v.mode !== 'play';
  $('info').textContent = v.mode === 'lobby' ? '' : `${v.names[0]} ${v.score[0]}, ${v.names[1]} ${v.score[1]}` + (playing ? `  ·  ${v.secs} s` : ''); $('pPause').textContent = v.paused ? 'Carry on' : 'Pause';
  if (phone.was !== v.role + playing) { phone.was = v.role + playing; letGoAll(); } $('play').hidden = !playing; $('talk').hidden = playing;
  if (playing) { phone.key = ''; const P = $('play'); if (P.className !== v.role) { P.className = v.role; for (const [id, r] of [['map', 'thing'], ['stick', 'thing'], ['grab', 'thing'], ['pad', 'hunter'], ['ear', 'hunter'], ['hit', 'hunter']]) $(id).hidden = r !== v.role; } v.role === 'thing' ? showThing(v) : showHunter(v); return; }
  const go = { ready: () => toHost({ t: 'ready' }), swap: () => toHost({ t: 'swap' }), solo: () => toHost({ t: 'solo' }), home: () => toHost({ t: 'home' }) }, role = v.role, wait = v.ready ? '<button class="main" disabled style="opacity:.6">Waiting for the other phone</button>' : null;
  if (v.paused) return talk(`<h1>Paused</h1><p>${safe(v.why2 || 'The wall is holding its breath.')}</p>${v.why2 ? '' : '<button class="main" data-do="ready">Carry on</button>'}<button data-do="home">Stop this match</button>`, go);
  if (v.mode === 'lobby') return talk(`<h1>${role === 'thing' ? 'You hide in the wall first' : 'You hunt it first'}</h1><ul>${HOW[role]}</ul>${v.other ? (wait || '<button class="main" data-do="ready">Ready</button>') + '<button data-do="swap">Swap who hides first</button>' : '<p>Waiting for a second phone to scan the square.</p><button class="main" data-do="solo">Play the computer instead</button><button data-do="swap">Swap who hides first</button>'}`, go);
  if (v.mode === 'count') return talk(`<h1>${role === 'thing' ? 'You are the Thing' : 'You have the hammer'}</h1><ul>${HOW[role]}</ul>${v.note ? `<p><b>${safe(v.note)}</b></p>` : ''}<p>${v.way === 'swap' ? 'Keep this phone hidden from the hunter.' : role === 'thing' ? "Don't let them see your map." : 'Eyes on the wall.'}</p>`);
  const me1 = v.for, won = v.mode === 'won', got = v.gain[me1], next = v.next === 'swap' ? 'Hand this phone to the hunter, and trade places' : v.next === 'thing' ? 'You hide in the wall next' : 'You have the hammer next';
  talk(`<h1>${won ? (v.winner < 0 ? 'Dead even' : v.way === 'solo' ? (v.winner === v.seat ? 'You win' : 'The computer wins') : v.names[v.winner] + ' wins') : got ? `+${got} for ${v.names[me1]}` : 'Nothing this time'}</h1><p>${v.names[0]} ${v.score[0]}, ${v.names[1]} ${v.score[1]}. ${won ? '' : `Round ${v.round + 1} of ${v.rounds} is over.`}</p><p>${won ? 'The next match is in a new room.' : next + '.'}</p>${wait || `<button class="main" data-do="ready">${won ? 'Again' : 'Next'}</button>`}${won ? '<button data-do="home">Back to the start</button>' : ''}`, go);
}

/* ---- the Thing's phone ---- */
function showThing(v) {
  const c = $('map'), [bx, by, hx, hy] = v.box, ratio = hx / hy; let w = 0, h = 0; const P = $('play'), land = innerWidth > innerHeight; if (land) { h = P.clientHeight || 300; w = Math.min(h * ratio, (P.clientWidth || 700) * 0.62); h = w / ratio; } else { w = P.clientWidth || 360; h = w / ratio; }
  const k = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); c.style.width = w + 'px'; c.style.height = h + 'px'; }
  const x = c.getContext('2d'); if (!x) return; const S = c.height / (2 * hy), X = a => c.width / 2 + a * S, Y = b => c.height / 2 - b * S, dot = (a, b, r, f) => { x.beginPath(); x.arc(X(a), Y(b), r * S, 0, 7); if (f) { x.fillStyle = f; x.fill(); } else x.stroke(); };
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#10192b'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#26365a'; x.lineWidth = 1.5 * k; for (let i = -6; i <= 6; i++) { x.beginPath(); x.moveTo(X(i * 0.2), Y(-by)); x.lineTo(X(i * 0.2), Y(by)); x.stroke(); }
  for (const [a, b, r] of v.holes) { x.fillStyle = 'rgba(255,226,150,.30)'; dot(a, b, r, x.fillStyle); x.strokeStyle = '#ffe296'; x.lineWidth = 2 * k; dot(a, b, r); }
  for (const [a, b, kind, worth] of v.items) { x.fillStyle = '#ffd25e'; x.save(); x.translate(X(a), Y(b)); const r = (worth > 1 ? 0.050 : 0.034) * S; x.rotate(0.785); x.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); x.restore(); if (worth > 1) { x.strokeStyle = '#fff'; x.lineWidth = 2 * k; dot(a, b, 0.070); } }
  const [mx, my, s, u, sp] = v.me, [ax, ay, hs, ear] = v.mark, t = performance.now() / 1000;
  if (hs !== 'gone') { x.strokeStyle = hs === 'stuck' ? '#8f98ad' : '#ff6b5c'; x.lineWidth = 3.5 * k; dot(ax, ay, 0.080); x.lineWidth = 2 * k; x.beginPath(); x.moveTo(X(ax - 0.03), Y(ay)); x.lineTo(X(ax + 0.03), Y(ay)); x.moveTo(X(ax), Y(ay - 0.03)); x.lineTo(X(ax), Y(ay + 0.03)); x.stroke(); if (ear > 0.3) { x.setLineDash([5 * k, 6 * k]); dot(ax, ay, 0.42 * (0.75 + 0.25 * ((t * 1.2) % 1))); x.setLineDash([]); } }
  if (v.can && v.to) { x.strokeStyle = '#9dffb0'; x.lineWidth = 3 * k; x.beginPath(); x.moveTo(X(mx), Y(my)); x.lineTo(X(v.to[0]), Y(v.to[1])); x.stroke(); dot(v.to[0], v.to[1], 0.055); }
  const loud = Math.max(0, Math.min(1, (sp - WG.creep) / (WG.run - WG.creep))); if (loud > 0.05) { x.strokeStyle = `rgba(255,170,90,${0.25 + 0.6 * loud})`; x.lineWidth = 3 * k; dot(mx, my, 0.05 + 0.05 * loud * (0.6 + 0.4 * Math.sin(t * 20))); }
  dot(mx, my, 0.036, s === 'hurt' ? '#ff6b5c' : '#e9e4ff'); x.fillStyle = '#10192b'; for (const e of [-1, 1]) dot(mx + e * 0.013, my + 0.006, 0.0075, '#10192b'); if (s === 'strain') { x.strokeStyle = '#9dffb0'; x.lineWidth = 5 * k; x.beginPath(); x.arc(X(mx), Y(my), 0.055 * S, -1.571, -1.571 + 6.283 * u); x.stroke(); }
  x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 ${16 * k}px "Avenir Next","Trebuchet MS","Segoe UI",sans-serif`; x.fillStyle = v.fakes ? '#fff' : '#9aa4bd'; x.fillText(v.fakes ? `Tap the map to fake a knock (${v.fakes})` : 'Next fake knock ' + '▪'.repeat(1 + Math.floor(v.fakeT * 5)), 10 * k, c.height - 15 * k); x.textAlign = 'right'; x.fillStyle = '#fff'; x.fillText(`Hits left ${WG.HITS - v.hits}`, c.width - 10 * k, 16 * k);
  const g = $('grab'); g.classList.toggle('off', !v.can && s === 'free'); g.firstElementChild.innerHTML = s === 'hurt' ? 'Run!<small>it can\'t hit you yet</small>' : v.can === 2 ? 'Take the hammer<small>hold it</small>' : v.can || s === 'strain' ? 'Grab<small>hold it</small>' : 'Grab<small>get closer</small>'; g.lastElementChild.style.height = s === 'strain' ? u * 100 + '%' : 0;
}
/* ---- the hunter's phone ---- */
function showHunter(v) {
  const h = $('hit'), wait = v.ham === 'stuck' || v.ham === 'gone'; h.classList.toggle('off', wait); $('hitSay').textContent = v.ham === 'gone' ? 'It took your hammer' : v.ham === 'stuck' ? 'Stuck!' : 'Smash'; h.lastElementChild.style.height = (v.ham === 'wind' ? v.c : wait ? v.wait : 0) * 100 + '%';
  const on = phone.out.l; $('padSay').textContent = on ? (v.heart > 0.02 ? '' : 'Nothing near') : v.hits >= WG.HITS - 1 ? 'One more hit' : 'Drag here to move the hammer'; $('heart').hidden = !on || v.heart <= 0.02;
  if (on && v.heart > 0.02) { const now = performance.now(), gap = 1150 - 870 * v.heart; if (now - phone.beat > gap) { phone.beat = now; if (phone.ctx) heartBeat(phone.ctx, v.heart); } const u = Math.min(1, (now - phone.beat) / gap); $('heart').style.transform = `scale(${0.35 + 0.95 * v.heart + 0.22 * Math.exp(-u * 6)})`; }
}
/* ---- fingers ---- */
function letGoAll() { Object.assign(phone.out, { x: 0, y: 0, dx: 0, dy: 0, g: false, l: false }); phone.dirty = true; $('knob').hidden = $('ring').hidden = true; for (const z of document.querySelectorAll('.zone')) z.classList.remove('down'); }
function hold(el, on) { const ids = new Set(); const set = () => { const d = ids.size > 0; el.classList.toggle('down', d); on(d); phone.dirty = true; flush(true); }; el.addEventListener('pointerdown', e => { e.preventDefault(); wakePhone(); ids.add(e.pointerId); try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } set(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (ids.delete(e.pointerId)) set(); }); }
function flush(now) {
  const t = performance.now(), o = phone.out, v = phone.v; if (!v || v.mode !== 'play' || v.paused || !phone.dirty || (!now && t - phone.last < 33)) return; phone.last = t; phone.dirty = false;
  if (v.role === 'thing') toHost({ t: 'in', x: +o.x.toFixed(3), y: +o.y.toFixed(3), g: o.g }); else { toHost({ t: 'in', x: +o.dx.toFixed(4), y: +o.dy.toFixed(4), g: o.g, l: o.l }); o.dx = o.dy = 0; }
}
function wirePhone() {
  const st = $('stick'), kn = $('knob'), rg = $('ring'); let id = null, x0 = 0, y0 = 0; const put = (e, el) => { const b = st.getBoundingClientRect(); el.style.left = e.x - b.left + 'px'; el.style.top = e.y - b.top + 'px'; };
  st.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; wakePhone(); id = e.pointerId; x0 = e.clientX; y0 = e.clientY; try { st.setPointerCapture(id); } catch { /* fine */ } kn.hidden = rg.hidden = false; put({ x: x0, y: y0 }, rg); put({ x: x0, y: y0 }, kn); });
  st.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = e.clientX - x0, dy = e.clientY - y0; const m = Math.hypot(dx, dy), R = 62; if (m > R) { dx *= R / m; dy *= R / m; } put({ x: x0 + dx, y: y0 + dy }, kn); const q = Math.min(1, m / R), g = q < 0.12 ? 0 : (q - 0.12) / 0.88; phone.out.x = m ? dx / Math.min(m, R) * g : 0; phone.out.y = m ? -dy / Math.min(m, R) * g : 0; phone.dirty = true; flush(); });
  for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; kn.hidden = rg.hidden = true; phone.out.x = phone.out.y = 0; phone.dirty = true; flush(true); });
  hold($('grab'), d => { phone.out.g = d; }); hold($('hit'), d => { phone.out.g = d; }); hold($('ear'), d => { phone.out.l = d; });
  $('map').addEventListener('pointerdown', e => { e.preventDefault(); wakePhone(); const v = phone.v; if (!v || !v.box) return; const b = $('map').getBoundingClientRect(); toHost({ t: 'knock', x: ((e.clientX - b.left) / b.width * 2 - 1) * v.box[2], y: (1 - (e.clientY - b.top) / b.height * 2) * v.box[3] }); });
  const pd = $('pad'), at = new Map(); pd.addEventListener('pointerdown', e => { e.preventDefault(); wakePhone(); at.set(e.pointerId, [e.clientX, e.clientY]); try { pd.setPointerCapture(e.pointerId); } catch { /* fine */ } }); pd.addEventListener('pointermove', e => { const p = at.get(e.pointerId); if (!p) return; const k = 1.7 / Math.min(innerWidth, innerHeight); phone.out.dx += (e.clientX - p[0]) * k; phone.out.dy -= (e.clientY - p[1]) * k; at.set(e.pointerId, [e.clientX, e.clientY]); phone.dirty = true; flush(); }); for (const n of ['pointerup', 'pointercancel']) pd.addEventListener(n, e => at.delete(e.pointerId));
  $('pPause').onclick = () => toHost({ t: 'pause' }); addEventListener('gesturestart', e => e.preventDefault()); addEventListener('contextmenu', e => { if (!$('phone').hidden) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGoAll(); flush(true); if (phone.v && phone.v.mode === 'play' && !phone.v.paused) toHost({ t: 'pause' }); } else if (phone.v) awake(); });
  setInterval(() => { flush(); if (!phone.host && phone.code && !$('phone').hidden && $('code') === null) waiting(); }, 40);
}
