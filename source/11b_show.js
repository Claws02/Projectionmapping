
/* ============================ 18b. THE WHITE WALL SHOW: PLAYER ============================ */
const player = { score: null, state: 'none', ctx: null, buf: null, src: null, gain: null, sound: true, vol: 0.8, loop: false, act: -1, waiting: null };
const SCORE_RATE = 32000;
/* The music is made once, in the background. If this page may not start a worker, it is made here in small steps. */
function makeScore() {
  if (player.state !== 'none') return player.waiting;
  player.state = 'making';
  const here = async () => { const g = renderScore(SCORE_RATE); for (;;) { const r = g.next(); if (r.done) return r.value; await new Promise(f => setTimeout(f, 0)); } };
  const away = () => new Promise((ok, no) => {
    const url = URL.createObjectURL(new Blob([`onmessage=e=>{const g=(${renderScore})(e.data);let r;do r=g.next();while(!r.done);postMessage(r.value,[r.value.L.buffer,r.value.R.buffer])}`], { type: 'text/javascript' }));
    const w = new Worker(url), end = f => v => { w.terminate(); URL.revokeObjectURL(url); clearTimeout(late); f(v); }, late = setTimeout(end(no), 60000);
    w.onmessage = e => end(ok)(e.data); w.onerror = e => { e.preventDefault(); end(no)(e); }; w.postMessage(SCORE_RATE);
  });
  player.waiting = Promise.resolve().then(away).catch(here).then(s => { player.score = s; player.state = 'ready'; paintShow(); }).catch(() => { player.state = 'failed'; paintShow(); });
  return player.waiting;
}
function hush() { if (player.src) { try { player.src.stop(); } catch { /* not started */ } player.src.disconnect(); player.src = null; } }
/* Start the music at the point the picture has reached. */
function soundShow() {
  hush();
  const h = live.show, c = player.ctx;
  if (!h || h.paused || !player.sound || !player.score || !c) return;
  if (!player.buf) { const s = player.score; player.buf = c.createBuffer(2, s.L.length, s.sr); player.buf.copyToChannel(s.L, 0); player.buf.copyToChannel(s.R, 1); }
  const n = player.src = c.createBufferSource(), T = showTime(h, wall()) + (c.outputLatency || c.baseLatency || 0);
  if (!player.loop && T >= SHOW.total) return;
  n.buffer = player.buf; n.loop = player.loop; n.loopStart = 0; n.loopEnd = SHOW.total; n.connect(player.gain);
  if (T >= 0) n.start(c.currentTime, T); else n.start(c.currentTime - T, 0);
}
async function playShow(from = 0) {
  if (player.busy) return;
  player.busy = true; paintShow();
  /* On a small screen with no projector window, the show is watched right here. Asked for now, while the tap still counts. */
  const here = document.body.classList.contains('compact') && !linked();
  if (here) { ui.watch = null; present(true); $('presentInfo').textContent = 'Getting ready…'; wakeBar(true); }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iPhones: the silent switch also silences the show */ }
  try {
    /* Sound may only start from a press, so wake it before anything else. */
    if (player.sound && !player.ctx) try { player.ctx = new (window.AudioContext || window.webkitAudioContext)(); player.gain = player.ctx.createGain(); player.gain.gain.value = player.vol; player.gain.connect(player.ctx.destination); } catch { player.ctx = null; }
    if (player.ctx) player.ctx.resume().catch(() => {});
    if (player.sound) await makeScore();
    if (R.gl) for (const a of SHOW) R.program(D[a.key].code);
    for (let i = 0; R.gl && i < 100 && SHOW.some(a => !R.ready(R.program(D[a.key].code))); i++) await new Promise(f => setTimeout(f, 50));
  } finally { player.busy = false; }
  if (here && !document.body.classList.contains('present')) { paintShow(); return; }      // Exit was pressed while it got ready
  const s = $('showOn'), surface = s && s.value ? s.value : null;
  live.blackout = false; live.fade = null;
  live.show = { start: wall() + 0.6 - from, paused: false, at: 0, loop: player.loop, surface };
  player.act = -1; soundShow(); sync(); paint(); paintShow(); fitStage(); if (document.body.classList.contains('present')) wakeBar();
  if (player.sound && player.state === 'failed') toast('The music could not be made here, so the show is silent');
}
function pauseShow() {
  const h = live.show; if (!h) return;
  const T = showTime(h, wall());
  if (h.paused) { h.start = wall() - h.at; h.paused = false; } else { h.at = T; h.paused = true; }
  soundShow(); sync(); paintShow(); presentLabel();
}
function seekShow(T) {
  const h = live.show; if (!h) { playShow(T); return; }
  if (h.paused) h.at = T; else h.start = wall() - T;
  soundShow(); sync(); showTick(wall(), true);
}
function stopShow() { hush(); live.show = null; player.act = -1; sync(); paint(); paintShow(); presentLabel(); fitStage(); }
/* A phone stops the sound when you look away. Pick it up again at the right place. */
document.addEventListener('visibilitychange', () => { if (!document.hidden && live.show && !live.show.paused && player.ctx) player.ctx.resume().then(soundShow).catch(() => {}); });
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function showTick(t, force) {
  const T = clamp(showTime(live.show, t), 0, SHOW.total), i = T >= SHOW.total ? SHOW.length : showAct(T);
  if (i !== player.act) { player.act = i; paintShow(); presentLabel(); if (i === SHOW.length) wakeBar(true); }
  if ($('showPop').hidden || !$('showSeek')) return;
  const k = Math.floor(T * 4); if (k === player.tick && !force) return; player.tick = k;
  if (document.activeElement !== $('showSeek') || force) $('showSeek').value = T;
  $('showClock').textContent = clock(T) + ' of ' + clock(SHOW.total);
}
function paintShow() {
  $('showBtn').textContent = live.show ? 'Show is playing' : 'White wall show'; $('showBtn').classList.toggle('go', !!live.show);
  const box = $('showPop'); if (box.hidden) return;
  if (player.state === 'none' && player.sound) makeScore();
  const h = live.show, T = h ? clamp(showTime(h, wall()), 0, SHOW.total) : 0, over = h && T >= SHOW.total, now = h && !over ? showAct(T) : -1, was = $('showOn') ? $('showOn').value : '';
  box.innerHTML = `<div class="head">White wall show <button class="btn s" data-close>Close</button></div>
    <p class="note">Three minutes for one bare wall, with its own music. ${document.body.classList.contains('compact') && !linked() ? 'Turn the phone or tablet sideways for the biggest picture. Tap the picture for controls.' + (isPhone() && !canFull() && !FRAMED && !navigator.standalone ? ' To lose the address bar too: Share, then Add to Home Screen, and open it from there.' : '') : 'Dim the room and let the picture fill the wall.'}</p>
    <div class="row">${!h || over ? `<button class="btn go grow" data-show="play"${player.busy ? ' disabled' : ''}>${player.busy ? 'Getting ready…' : over ? 'Play again' : 'Play the show'}</button>` : `<button class="btn main grow" data-show="pause">${h.paused ? 'Resume' : 'Pause'}</button>`}${h ? '<button class="btn" data-show="stop">Stop</button>' : ''}</div>
    ${linked() || document.body.classList.contains('compact') ? '' : '<button class="btn" data-show="open">Open the projector window</button>'}
    <label class="f"><span>Time <output id="showClock">${clock(T)} of ${clock(SHOW.total)}</output></span><input type="range" id="showSeek" min="0" max="${SHOW.total}" step="0.1" value="${T}" aria-label="Place in the show"></label>
    <div class="acts">${SHOW.map((a, i) => `<button data-act="${i}" class="${i === now ? 'on' : ''}">${a.name}<small>${clock(a.at)}</small></button>`).join('')}</div>
    <label class="tick">Music<input type="checkbox" id="showSound"${player.sound ? ' checked' : ''}></label>
    ${player.sound ? `<label class="f"><span>Volume <output id="showVolOut">${Math.round(player.vol * 100)}%</output></span><input type="range" id="showVol" min="0" max="1" step="0.01" value="${player.vol}"></label>` : ''}
    <label class="tick">Start over at the end<input type="checkbox" id="showLoop"${player.loop ? ' checked' : ''}></label>
    <label class="f">Play it on<select id="showOn"><option value="">The whole picture</option>${doc.layers.filter(l => l.type === 'quad').map(l => `<option value="${esc(l.id)}"${(h ? h.surface : was) === l.id ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>`;
}
$('showPop').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act !== undefined) { seekShow(SHOW[+b.dataset.act].at); return; }
  const k = b.dataset.show; if (k === 'play') playShow(); else if (k === 'pause') pauseShow(); else if (k === 'stop') stopShow(); else if (k === 'open') openOutput();
});
$('showPop').addEventListener('input', e => {
  if (e.target.id === 'showSeek') { if (live.show) seekShow(+e.target.value); $('showClock').textContent = clock(+e.target.value) + ' of ' + clock(SHOW.total); }
  else if (e.target.id === 'showVol') { player.vol = +e.target.value; if (player.gain) player.gain.gain.value = player.vol; $('showVolOut').textContent = Math.round(player.vol * 100) + '%'; }
});
$('showPop').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'showSound') { player.sound = t.checked; if (!t.checked) hush(); else if (live.show && !player.ctx) { const T = showTime(live.show, wall()); playShow(T); return; } else soundShow(); paintShow(); }
  else if (t.id === 'showLoop') { player.loop = t.checked; if (live.show) { const T = showTime(live.show, wall()); live.show.loop = player.loop; if (!live.show.paused) live.show.start = wall() - Math.min(T, SHOW.total); soundShow(); sync(); } }
  else if (t.id === 'showOn' && live.show) { live.show.surface = t.value || null; sync(); fitStage(); }
  else if (t.id === 'showSeek') t.blur();
});
