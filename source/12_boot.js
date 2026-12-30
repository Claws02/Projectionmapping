
/* ============================ 19. BUTTONS, KEYS, FRAME LOOP ============================ */
function togglePop(id, on) {
  for (const p of ['camPop', 'audioPop', 'necPop', 'showPop']) if (p !== id) $(p).hidden = true;
  const e = $(id); e.hidden = on === undefined ? !e.hidden : !on;
  if (!e.hidden) ({ camPop: paintCam, audioPop: paintAudio, necPop: paintNec, showPop: paintShow })[id]();
}
document.querySelectorAll('[data-pop]').forEach(b => { b.onclick = () => togglePop(b.dataset.pop); });
$('work').addEventListener('click', e => { if (e.target.dataset && e.target.dataset.close !== undefined) { if (cam.align) alignCamera(false); e.target.closest('.pop').hidden = true; } });
function setBlackout(on) { live.blackout = on; sync(); paint(); toast(on ? 'Blackout on' : 'Blackout off'); }
const flip = k => { ui[k] = !ui[k]; paint(); };
$('addQuad').onclick = () => addLayer(false); $('addMask').onclick = () => addLayer(true);
$('undo').onclick = undo; $('redo').onclick = redo;
$('snapBtn').onclick = () => flip('snap'); $('gridBtn').onclick = () => flip('grid'); $('loupeBtn').onclick = () => flip('loupe');
$('blackBtn').onclick = () => setBlackout(!live.blackout);
$('laser').onchange = e => { live.laser = e.target.checked; sync(); };
$('aspect').onchange = e => { edit(() => { doc.aspect = e.target.value; }); fitStage(); };
$('outBtn').onclick = openOutput; $('checkBtn').onclick = systemCheck; $('helpBtn').onclick = help;
$('saveBtn').onclick = exportProject; $('loadBtn').onclick = () => $('loadFile').click();
$('loadFile').onchange = e => { if (e.target.files[0]) importProject(e.target.files[0]); e.target.value = ''; };
$('bannerX').onclick = () => { $('banner').hidden = true; fitStage(); };
$('layerTools').onclick = e => { const k = e.target.dataset.lt; if (k === 'up') order(1); else if (k === 'down') order(-1); else if (k === 'dup') duplicate(); else if (k === 'group') group(); };
document.querySelectorAll('[data-room]').forEach(b => { b.onclick = () => { edit(() => { doc.layers = buildRoom(b.dataset.room); doc.black = false; doc.scene = null; ui.sel = [doc.layers[0].id]; ui.pins.clear(); }); toast(b.textContent + ' loaded. Undo brings the last stage back.'); }; });
function closeSides() { $('left').classList.remove('open'); $('right').classList.remove('open'); }
$('tglLeft').onclick = () => { const o = $('left').classList.contains('open'); closeSides(); if (!o) $('left').classList.add('open'); };
$('tglRight').onclick = () => { const o = $('right').classList.contains('open'); closeSides(); if (!o) $('right').classList.add('open'); };

/* Drop a video, a picture or a saved project anywhere on the page. */
addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', e => {
  const f = e.dataTransfer && e.dataTransfer.files[0]; if (!f) return;
  e.preventDefault();
  if (/\.json$/i.test(f.name)) { importProject(f); return; }
  const l = e.target === over ? layerAt(at(e)) : null, t = l && l.type === 'quad' ? [l] : quads();
  if (!t.length) { toast('Drop it onto a surface'); return; }
  ui.sel = t.map(x => x.id); ui.tab = 'source'; loadFile(f, t);
});

function present(on) {
  document.body.classList.toggle('present', on);
  if (on) { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); }
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setTimeout(fitStage, 80);
}
$('presentBtn').onclick = () => present(true); $('exitPresent').onclick = () => present(false);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('present')) present(false); else setTimeout(fitStage, 80); });
let stillTimer = 0;
addEventListener('mousemove', () => { if (!document.body.classList.contains('present')) return; document.body.classList.add('moved'); clearTimeout(stillTimer); stillTimer = setTimeout(() => document.body.classList.remove('moved'), 1500); });

/* Keys that also work from the projector window. */
function hotkey(k) {
  if (/^[1-9]$/.test(k)) { const s = doc.scenes[+k - 1]; if (s) playScene(s.id); else toast('Scene ' + k + ' is empty'); return true; }
  if (/^b$/i.test(k)) { setBlackout(!live.blackout); return true; }
  if (/^w$/i.test(k)) { if (live.show) stopShow(); else playShow(); return true; }
  if (k === ' ' && live.show) { pauseShow(); return true; }
  return false;
}
addEventListener('keydown', e => {
  const t = e.target, tn = t.tagName, typing = tn === 'TEXTAREA' || tn === 'SELECT' || (tn === 'INPUT' && !['range', 'checkbox', 'color', 'file'].includes(t.type));
  if (!$('dialog').hidden) { if (e.key === 'Escape') { e.preventDefault(); closeDialog(); } return; }
  if (e.key === 'Escape') { if (document.body.classList.contains('present')) present(false); else if (typing) t.blur(); else if (cam.align) alignCamera(false); else if (ui.pins.size) { ui.pins.clear(); paint(); } else { ['camPop', 'audioPop', 'necPop', 'showPop'].forEach(p => { $(p).hidden = true; }); ui.sel = []; paint(); } return; }
  if (typing) return;
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  const go = fn => { e.preventDefault(); fn(); };
  if (c) {
    if (k === 'z') go(e.shiftKey ? redo : undo); else if (k === 'y') go(redo); else if (k === 'd') go(duplicate); else if (k === 'g') go(group);
    else if (k === 'a') go(() => { ui.sel = doc.layers.map(l => l.id); ui.pins.clear(); paint(); }); else if (k === 's') go(exportProject);
    return;
  }
  if (e.altKey) return;
  const n = e.shiftKey ? 10 : 1, slide = tn === 'INPUT' && t.type === 'range';
  if (!slide && k === 'arrowleft') go(() => nudge(-n, 0)); else if (!slide && k === 'arrowright') go(() => nudge(n, 0));
  else if (!slide && k === 'arrowup') go(() => nudge(0, -n)); else if (!slide && k === 'arrowdown') go(() => nudge(0, n));
  else if (!(e.key === ' ' && (tn === 'BUTTON' || t.dataset.sc)) && hotkey(e.key)) e.preventDefault();
  else if (k === 'delete' || k === 'backspace') go(() => { const l = primary(); if (l && l.type === 'mask' && ui.pins.size) removePoints(l); else removeLayers(ui.sel.filter(i => !doc.layers.find(x => x.id === i).locked)); });
  else if (k === 'tab' && primary() && (document.activeElement === document.body || t === over)) go(() => { const l = primary(), m = pinsOf(l).length, i = ui.pins.size ? [...ui.pins][0] : e.shiftKey ? 0 : -1; ui.pins = new Set([mod(i + (e.shiftKey ? -1 : 1), m)]); paint(); });
  else if (k === '[') order(-1); else if (k === ']') order(1);
  else if (k === 's') flip('snap'); else if (k === 'g') flip('grid'); else if (k === 'm') flip('loupe');
  else if (k === 'f') go(() => present(!document.body.classList.contains('present'))); else if (k === 'p') openOutput();
  else if (k === ' ' && tn !== 'BUTTON' && !t.dataset.sc) { const v = quads().filter(l => l.source === 'video'); if (v.length) go(() => ACT.play(v[0])); }
});
addEventListener('resize', fitStage);

let secondTick = 0, evenFrame = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (refit) { refit = false; fitStage(); }
  if (!pace.due(now) && !R.stale) return;
  R.stale = false;
  const t = wall();
  audioFrame();
  const pic = picture(); pic.laser = null; pic.pattern = false;
  R.draw(pic, t);
  drawOverlay();
  evenFrame = !evenFrame;
  if (evenFrame && R.gl && $('left').offsetWidth !== 0) { if (live.pattern) { pcx.fillStyle = '#000'; pcx.fillRect(0, 0, prev.width, prev.height); pcx.strokeStyle = '#fff'; pcx.lineWidth = 3; pcx.strokeRect(1, 1, prev.width - 2, prev.height - 2); } else pcx.drawImage(R.canvas, 0, 0, prev.width, prev.height); }
  if (evenFrame) drawCrop(); else stepThumbs(t);
  if (!$('audioPop').hidden && $('mB')) for (const [i, v] of [['mB', audioNow.bass], ['mM', audioNow.mid], ['mH', audioNow.high], ['mK', audioNow.beat]]) $(i).style.setProperty('--v', clamp(v, 0, 1).toFixed(3));
  const f = live.fade, bar = document.querySelector('.cue.on .bar2');
  if (bar) bar.style.transform = `scaleX(${f ? clamp((t - f.start) / f.dur, 0, 1) : 0})`;
  const v = $('vpos'), l = v && primary();
  if (l) { const p = videoPos(l.video, t); v.textContent = p.toFixed(1) + ' / ' + (l.video.dur || 0).toFixed(1) + ' s'; const s = $('vseek'); if (document.activeElement !== s) s.value = p; }
  if (now - secondTick > 1000) { secondTick = now; media.tidy(); media.warm(out.warm || []); }
  if (live.show) showTick(t);
  if (pace.count(now)) hud();
}

if (!R.gl) banner('This browser has no WebGL2, so nothing can be drawn. Turn on hardware acceleration, or open the studio in Chrome or Edge.');
if (!storageOk) banner('This browser is not letting the studio autosave. Use Save to keep your project as a file.');
ui.sel = doc.layers.length ? [doc.layers[0].id] : [];
fitStage(); paint(); sync(); save();
requestAnimationFrame(frame);
window.__um361x = { get doc() { return doc; }, live, ui, out, R, pace, audio, media, captures, mediaFiles, systemCheck, playScene, addCapture, loadFile, importProject, exportProject, offlineCopy, tessellate, meshPoint, meshFromQuad, invHFor, homography, project, Analyzer, D, videoPos, cam, undoStack, redoStack, nec, SHOW, showTime, player, playShow, pauseShow, stopShow, seekShow, renderScore };
})();
</script>
</body>
</html>
