
/* ============================ 7. MEDIA: FILES AND LIVE CAPTURE ============================
   Files: both windows get the same file and decode it themselves, held in step by the shared clock.
   Captures: the projector window reads the stream directly when the browser lets it, and is sent
   frames when it does not (a page opened from disk). */
const mediaFiles = new Map();       // id → { blob, name, kind }
const captures = new Map();         // id → { stream, name, video, audio }
const streams = new Map();          // id → MediaStream, read by the projector window
window.__um361xStreams = streams;

const store = {                     // IndexedDB keeps files between visits; without it the studio still runs
  db: null,
  open() {
    return this.db || (this.db = new Promise((ok, no) => {
      const q = indexedDB.open('um361x_media', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('files');
      q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked'));
    }));
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((ok, no) => { const t = db.transaction('files', mode), r = fn(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
  },
  async put(id, f) { try { await this.run('readwrite', s => s.put(f, id)); return true; } catch { return false; } },
  async get(id) { try { return await this.run('readonly', s => s.get(id)); } catch { return null; } }
};

const media = {
  els: new Map(), asked: new Map(), direct: new Map(), missing: new Set(),
  onAsk: null, onCapture: null, onReady: null,
  key: l => l.id + '|' + l.media.id,
  /* The element that plays a layer's file in this window. */
  el(l) {
    const key = this.key(l);
    let e = this.els.get(key);
    if (e) { e.seen = performance.now(); return e; }
    const f = mediaFiles.get(l.media.id);
    if (!f) { this.want(l.media.id); return null; }
    e = { kind: f.kind, url: URL.createObjectURL(f.blob), ok: false, seen: performance.now(), seek: 0, failed: false };
    if (f.kind === 'video') {
      const v = e.v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = e.url;
      v.addEventListener('loadeddata', () => { e.ok = true; if (this.onReady) this.onReady(l.media.id, v); });
      v.addEventListener('error', () => { e.failed = true; if (this.onReady) this.onReady(l.media.id, null); });
      if (v.requestVideoFrameCallback) { const tick = () => { e.fresh = (e.fresh || 0) + 1; v.requestVideoFrameCallback(tick); }; v.requestVideoFrameCallback(tick); }
    } else {
      const i = e.v = new Image();
      i.onload = () => { e.ok = true; e.fresh = 1; if (this.onReady) this.onReady(l.media.id, i); };
      i.onerror = () => { e.failed = true; if (this.onReady) this.onReady(l.media.id, null); };
      i.src = e.url;
    }
    this.els.set(key, e);
    return e;
  },
  /* A file this window does not hold: ask the saved files, then the other window. */
  want(id) {
    const now = performance.now();
    if (now - (this.asked.get(id) || -1e9) < 3000) return;
    this.asked.set(id, now);
    store.get(id).then(f => {
      if (f && f.blob) { mediaFiles.set(id, f); this.missing.delete(id); }
      else { this.missing.add(id); if (this.onAsk) this.onAsk(id); }
    });
  },
  frame(r, l, t) {
    if (l.source === 'capture') return this.captureFrame(r, l);
    if (!l.media) return null;
    const e = this.el(l);
    if (!e || !e.ok) return null;
    if (e.kind === 'video') this.follow(e, l.video, t);
    const x = r.texture('f' + this.key(l));
    const stamp = e.kind === 'video' ? (e.v.requestVideoFrameCallback ? e.fresh || 'first' : e.v.currentTime) : 1;
    if (x.stamp !== stamp && (e.kind === 'image' || e.v.readyState >= 2)) { if (r.upload(x, e.v)) x.stamp = stamp; }
    return x.stamp === null ? null : x;
  },
  /* Hold the element on the shared clock: nudge the rate for small drift, seek for large. */
  follow(e, v, t) {
    const el = e.v, end = videoEnd(v) || el.duration || 0, len = end - v.in, now = performance.now();
    const vv = v.dur ? v : { ...v, dur: el.duration || 0 }, want = videoPos(vv, t);
    if (v.paused) {
      e.tried = 0; if (!el.paused) el.pause();
      if (Math.abs(el.currentTime - want) > 0.04 && !el.seeking) el.currentTime = want;
      return;
    }
    const whole = v.in < 0.02 && end >= (el.duration || end) - 0.06;
    if (el.loop !== whole) el.loop = whole;
    if (el.paused && now - (e.tried || 0) > 500) { e.tried = now; const p = el.play(); if (p && p.catch) p.catch(() => {}); }
    let d = want - el.currentTime;
    if (whole && len > 0) d = mod(d + len / 2, len) - len / 2;
    let rate = v.rate;
    if (Math.abs(d) > 0.35) { if (!el.seeking && now - e.seek > 400) { e.seek = now; el.currentTime = clamp(want + 0.03, v.in, Math.max(v.in, end - 0.02)); } }
    else if (Math.abs(d) > 0.025) rate = v.rate * clamp(1 + d * 0.5, 0.9, 1.1);
    if (Math.abs(el.playbackRate - rate) > 0.004) el.playbackRate = clamp(rate, 0.0625, 16);
  },
  captureFrame(r, l) {
    if (!l.capture) return null;
    const own = captures.get(l.capture), x = r.texture('c' + l.capture);
    let v = own && own.video;
    if (!v && IS_OUTPUT) {
      let d = this.direct.get(l.capture);
      if (!d || (d === 'sent' && performance.now() - (this.asked.get(l.capture) || 0) > 2000)) {
        this.asked.set(l.capture, performance.now());
        let s = null;
        try { s = window.opener && window.opener.__um361xStreams && window.opener.__um361xStreams.get(l.capture); } catch { /* another origin: ask for frames */ }
        if (s) { d = document.createElement('video'); d.muted = true; d.playsInline = true; try { d.srcObject = s; const p = d.play(); if (p && p.catch) p.catch(() => {}); } catch { d = 'sent'; } } else d = 'sent';
        if (d === 'sent' && this.onCapture) this.onCapture(l.capture);
        this.direct.set(l.capture, d);
      }
      if (d !== 'sent') v = d;
    }
    if (v) { if (v.readyState >= 2 && v.videoWidth && r.upload(x, v)) x.stamp = 1; }
    return x.stamp === null ? null : x;
  },
  forgetCapture(id) { this.direct.delete(id); this.asked.delete(id); },
  /* Load files that a saved scene needs before its cue is pressed. */
  warm(list) { for (const w of list) this.el({ id: w.l, media: { id: w.m } }); },
  tidy() {
    const now = performance.now();
    for (const [k, e] of this.els) if (now - e.seen > 20000) { if (e.kind === 'video') { e.v.pause(); e.v.removeAttribute('src'); e.v.load(); } URL.revokeObjectURL(e.url); this.els.delete(k); }
  }
};
