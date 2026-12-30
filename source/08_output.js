
/* ============================ 9. LINK BETWEEN THE TWO WINDOWS ============================ */
const CHANNEL = 'um361x_live_sync_v3';
let channel = null;
try { channel = new BroadcastChannel(CHANNEL); } catch { /* postMessage alone still works */ }

/* Everything the projector needs to draw, and nothing about the designer. */
const picture = () => ({
  aspect: doc.aspect, black: doc.black, layers: doc.layers, fade: live.fade,
  blackout: live.blackout, pattern: live.pattern, laser: live.laser ? live.laserPos : null, show: live.show && { ...live.show, on: showSurface() }
});
/* Where the show plays: the whole picture, or one surface, which can still be dragged while it runs. */
const showSurface = () => { const l = live.show && live.show.surface && doc.layers.find(x => x.id === live.show.surface && x.type === 'quad'); return l ? { points: l.points, warp: l.warp, mesh: l.mesh, cal: l.cal } : null; };

/* ============================ 10. PROJECTOR WINDOW ============================ */
if (IS_OUTPUT) {
  document.body.classList.add('is-output');
  document.title = 'UM361X projector';
  const canvas = $('outCanvas'), r = new Renderer(canvas), pace = new Pace();
  let pic = picture(), boss = null, known = null, bossSeen = 0, seq = -1, stampSent = 0, lag = 0, warmList = [], warmed = 0;
  live.fade = null;
  /* The studio's clock as seen from here: the fastest of the last few messages sets the offset. */
  const gaps = [];
  let shiftBy = 0;
  const heard = t => { gaps.push(wall() - t); if (gaps.length > 24) gaps.shift(); shiftBy = Math.min(...gaps); };
  const bossTime = () => wall() - shiftBy;

  const send = m => {
    m.to = boss;
    if (channel) try { channel.postMessage(m); } catch { /* closed */ }
    if (window.opener) try { window.opener.postMessage(m, '*'); } catch { /* closed */ }
  };
  const size = () => {
    const f = fitSize(pic.aspect, innerWidth, innerHeight), d = (window.devicePixelRatio || 1) * pace.q;
    canvas.style.width = f.w + 'px'; canvas.style.height = f.h + 'px';
    r.resize(Math.max(2, Math.round(f.w * d)), Math.max(2, Math.round(f.h * d)));
  };
  let refit = false;
  pace.onQuality = () => { refit = true; };   // resize just before the next draw, never after one: that would flash black on the wall
  const got = m => {
    if (!m || typeof m !== 'object' || !m.sid) return;
    /* Follow one studio. Take a new one only if ours has gone quiet. */
    if (m.sid !== boss) {
      if (m.type !== 'LIVE' || (boss && performance.now() - bossSeen < 3000)) return;
      boss = m.sid;
      if (known !== m.sid) { known = m.sid; seq = -1; gaps.length = 0; }   // the same studio after a pause: late copies stay ignored
    }
    bossSeen = performance.now();
    if (typeof m.t === 'number') heard(m.t);
    if (m.type === 'LIVE') {
      if (m.seq <= seq) return;                               // the same update arrives by both routes
      seq = m.seq; stampSent = m.t;
      const next = m.pic, was = pic.aspect;
      r.adopt(pic, next, bossTime());
      pic = next; warmList = m.warm || [];
      if (was !== pic.aspect) size();
    } else if (m.type === 'AUDIO') { if (m.a && Array.isArray(m.a.spec)) audioNow = m.a; }
    else if (m.type === 'FILE') { if (m.f && m.f.blob && !mediaFiles.has(m.id)) mediaFiles.set(m.id, m.f); }
    else if (m.type === 'SHOT') {
      if (m.bmp && r.gl && !r.lost) { const x = r.texture('c' + m.id); if (r.upload(x, m.bmp)) x.stamp = 1; }
      if (m.bmp && m.bmp.close) m.bmp.close();
      send({ type: 'SHOT_OK', id: m.id });
    } else if (m.type === 'CAPTURE_NEW') media.forgetCapture(m.id);
    else if (m.type === 'PLACE') { try { window.moveTo(m.x, m.y); window.resizeTo(m.w, m.h); } catch { /* the person drags it instead */ } }
    else if (m.type === 'CLOSE') window.close();
  };
  if (channel) channel.onmessage = e => got(e.data);
  addEventListener('message', e => { if (window.opener && e.source === window.opener) got(e.data); });
  media.onAsk = id => send({ type: 'WANT', id });
  media.onCapture = id => send({ type: 'WANT_CAPTURE', id });

  const report = () => send({ type: 'OUT', fps: pace.fps, w: canvas.width, h: canvas.height, ratio: innerWidth / innerHeight, q: pace.q, lag, full: !!document.fullscreenElement, gl: !!r.gl, err: jsErrors.length ? jsErrors[jsErrors.length - 1] : null });
  setInterval(() => { if (performance.now() - bossSeen > 3000) boss = null; report(); media.tidy(); }, 1000);
  const names = Object.keys(D);
  const frame = now => {
    requestAnimationFrame(frame);
    if (refit) { refit = false; size(); }
    if (!pace.due(now) && !r.stale) return;
    r.stale = false;
    const t = bossTime();
    r.draw(pic, t);
    if (stampSent) { lag = Math.max(0, (t - stampSent) * 1000); stampSent = 0; }
    if (names.length && r.gl) r.program(D[names.shift()].code);   // compile ahead, so a cue never stalls
    if (now - warmed > 1000) { warmed = now; media.warm(warmList); }
    pace.count(now);
  };
  const full = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); };
  let still = 0;
  const wake = () => { document.body.classList.remove('idle'); clearTimeout(still); still = setTimeout(() => document.body.classList.add('idle'), 900); };
  addEventListener('mousemove', wake); wake();
  addEventListener('dblclick', full);
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^f$/i.test(e.key)) full(); else if (/^[1-9bw ]$/i.test(e.key)) send({ type: 'KEY', key: e.key });
  });
  addEventListener('resize', () => { size(); report(); });
  addEventListener('pagehide', () => send({ type: 'OUT_CLOSED' }));
  stayAwake(true); document.addEventListener('visibilitychange', () => stayAwake(true));
  size(); send({ type: 'OUT_READY' });
  requestAnimationFrame(frame);
  return;
}
