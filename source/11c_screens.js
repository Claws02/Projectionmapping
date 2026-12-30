
/* ============================ 18c. ANY SCREEN: LAYOUT AND FULL VIEW ============================
   Wide windows keep three columns. Anything smaller gets the picture, one panel and a tab bar.
   The same buttons are used in both, moved to where they fit, so nothing exists twice. */
const HOME = [['aspect', 'head'], ['saveBtn', 'head'], ['loadBtn', 'head'], ['outBtn', 'head'], ['addQuad', 'tools'], ['addMask', 'tools'], ['undo', 'tools'], ['redo', 'tools'], ['tools', 'app'], ['deck', 'app']]
  .map(([id, box]) => ({ e: $(id), box, mark: null }));
for (const h of HOME) { h.mark = document.createComment(h.e.id); h.e.after(h.mark); }          // remembers the place in the wide layout
function layout(first) {
  const w = innerWidth, h = innerHeight, small = w < 1100 || h < 480, side = small && w > h * 1.05, c = document.body.classList, was = c.contains('compact');
  c.toggle('compact', small); c.toggle('beside', side);
  if (small !== was || first === true) {
    if (small) {
      const head = $('head'), full = $('presentBtn');
      head.prepend($('undo'), $('redo')); $('addRow').append($('addQuad'), $('addMask'));
      $('tools').append($('aspect'), $('saveBtn'), $('loadBtn'), $('outBtn')); $('work').append($('tools'), $('deck'));
      full.classList.add('main');
      if (!document.body.dataset.pane) { document.querySelectorAll('.pop').forEach(p => { p.hidden = true; }); togglePop('showPop', true); } else setPane(document.body.dataset.pane);
    } else { for (const x of [...HOME].reverse()) x.mark.before(x.e); $('presentBtn').classList.remove('main'); }
  }
  document.documentElement.style.setProperty('--shape', doc.aspect === '16:9' ? 1.7778 : 1.3333);
  fitStage();
}
function setPane(p) {
  document.body.dataset.pane = p;
  if (p !== 'pop') document.querySelectorAll('.pop').forEach(x => { x.hidden = true; });
  const at = p === 'pop' ? ($('showPop').hidden ? 'tools' : 'show') : p;
  document.querySelectorAll('#nav [data-nav]').forEach(b => { b.classList.toggle('on', b.dataset.nav === at); b.setAttribute('aria-current', b.dataset.nav === at); });
}
$('nav').addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (!b) return; if (b.dataset.nav === 'show') togglePop('showPop', true); else setPane(b.dataset.nav); });

/* ---- Full view: this screen becomes the picture ---- */
/* Watching one design draws only that design, edge to edge, in this window. The project and the projector are untouched. */
const watched = pic => {
  const l = ui.watch && document.body.classList.contains('present') && doc.layers.find(x => x.id === ui.watch);
  return l ? { ...pic, show: null, black: false, fade: null, layers: [{ ...l, points: rect(0, 0, 1, 1), warp: 'quad', mesh: null, visible: true, solo: false, opacity: 1 }] } : pic;
};
const canFull = () => document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
function present(on, watch = null) {
  ui.watch = on ? watch : null;
  document.body.classList.toggle('present', on);
  if (on) {
    const e = document.documentElement, go = canFull();
    if (go) { const p = go.call(e); if (p && p.catch) p.catch(() => {}); }
  } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  stayAwake(on); presentLabel(); wakeBar(on); fitStage(); setTimeout(layout, 120);
}
function leaveFull() { if (live.show && document.body.classList.contains('compact')) stopShow(); present(false); }
function presentLabel() {
  const h = live.show, T = h ? showTime(h, wall()) : 0, acts = showSet(h), over = h && T >= acts.total, l = ui.watch && doc.layers.find(x => x.id === ui.watch);
  $('presentPause').hidden = !h; $('presentPause').textContent = over ? 'Play again' : h && h.paused ? 'Resume' : 'Pause';
  $('presentInfo').textContent = h ? (over ? '' : acts[showAct(Math.max(0, T), acts)].name) : l ? srcName(l) : '';
}
/* The buttons appear with a tap or a move of the mouse, then get out of the way. */
let barTimer = 0;
function wakeBar(on) {
  const c = document.body.classList; if (!c.contains('present')) { c.remove('moved'); return; }
  c.toggle('moved', on !== false); clearTimeout(barTimer);
  barTimer = setTimeout(() => { if (!(live.show && (live.show.paused || showTime(live.show, wall()) >= showSet(live.show).total)) && !player.busy) c.remove('moved'); }, 3000);
}
addEventListener('mousemove', () => wakeBar(true)); $('presentBar').addEventListener('pointerdown', () => wakeBar(true));
$('presentBtn').onclick = () => present(true); $('exitPresent').onclick = leaveFull;
$('presentPause').onclick = () => { if (live.show && showTime(live.show, wall()) >= showSet(live.show).total) playShow(0, live.show.set); else pauseShow(); wakeBar(true); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('present')) leaveFull(); else setTimeout(layout, 80); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.classList.contains('present')) stayAwake(true); });

function phoneOutput() {
  showDialog(`<h2>A phone has one screen to give</h2>
    <p>It can't open a second, clean window for the projector. There are two good ways round that.</p>
    <ol><li><b>Plug the phone into the projector.</b> Use a USB-C or Lightning to HDMI adapter into HDMI 1. The projector copies the phone, so turn it sideways and use <b>Full view</b>, or play the show.</li>
    <li><b>Line up the wall from a computer.</b> Open this page in Chrome or Edge there, and <b>Projector Output</b> gives the wall its own window.</li></ol>
    <div class="row wrap"><button class="btn main" data-do="full">Full view here</button><button class="btn" data-do="close">Close</button></div>`, { full: () => { closeDialog(); present(true); } });
}
