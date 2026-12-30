
/* ============================ 8. AUDIO ============================ */
/* What the shaders read this frame. The projector window receives it from the editor. */
let audioNow = { bass: 0, mid: 0, high: 0, beat: 0, level: 0, spec: new Array(32).fill(0) };
const quiet = () => ({ bass: 0, mid: 0, high: 0, beat: 0, level: 0, spec: new Array(32).fill(0) });

/* Turns one FFT frame into smooth 0..1 bands. No Web Audio in here, so it can be tested on its own. */
class Analyzer {
  constructor() { this.reset(); }
  reset() { this.out = quiet(); this.peak = [0.15, 0.12, 0.08]; this.speak = 0.2; this.hist = []; this.lastBeat = -1; this.t = null; this.prev = 0; }
  /* bins: 0..1 magnitudes; hz: width of one bin; t: seconds */
  step(bins, hz, t, sens, smooth) {
    const dt = this.t === null ? 1 / 60 : clamp(t - this.t, 0.001, 0.1); this.t = t;
    const avg = (a, b) => { const i = Math.max(1, Math.floor(a / hz)), j = Math.min(bins.length - 1, Math.max(i, Math.ceil(b / hz))); let s = 0; for (let k = i; k <= j; k++) s += bins[k]; return s / (j - i + 1); };
    const raw = [avg(25, 150), avg(150, 2000), avg(2000, 9000)], o = this.out;
    const up = 1 - Math.exp(-dt / (0.008 + 0.05 * smooth)), down = 1 - Math.exp(-dt / (0.05 + 0.6 * smooth));
    ['bass', 'mid', 'high'].forEach((k, i) => {
      this.peak[i] = Math.max(raw[i], 0.06, this.peak[i] * Math.exp(-dt / 6));   // level itself to quiet and loud rooms
      const v = clamp((raw[i] / this.peak[i] - 0.25) / 0.75, 0, 1) * (raw[i] > 0.02 ? 1 : 0) * sens;
      o[k] += (Math.min(v, 1.5) - o[k]) * (v > o[k] ? up : down);
    });
    let top = 0;
    for (let i = 0; i < 32; i++) {
      const lo = 40 * Math.pow(250, i / 32), v = avg(lo, lo * Math.pow(250, 1 / 32)); top = Math.max(top, v);
      const n = Math.min(1.1, (v / Math.max(this.speak, 0.08)) * sens);
      o.spec[i] += (n - o.spec[i]) * (n > o.spec[i] ? up : down);
    }
    this.speak = Math.max(top, this.speak * Math.exp(-dt / 5));
    o.level = (o.bass + o.mid + o.high) / 3;
    /* A beat is a jump in bass well above the last second. */
    this.hist.push(raw[0]); if (this.hist.length > 60) this.hist.shift();
    const mean = this.hist.reduce((a, b) => a + b, 0) / this.hist.length;
    if (raw[0] > 0.05 && raw[0] > mean * 1.25 && raw[0] > this.prev * 1.02 && t - this.lastBeat > 0.22) { this.lastBeat = t; o.beat = Math.min(1.5, sens); }
    else o.beat *= Math.exp(-dt / (0.09 + 0.2 * smooth));
    this.prev = raw[0];
    return o;
  }
}
const audio = {
  mode: 'off', sens: 1, smooth: 0.4, an: new Analyzer(), ctx: null, node: null, src: null, stream: null, bytes: null, bins: null, why: '',
  stop() {
    if (this.src) try { this.src.disconnect(); } catch { /* already gone */ }
    if (this.stream && this.owns) this.stream.getTracks().forEach(t => t.stop());
    this.src = this.stream = null; this.mode = 'off'; this.an.reset(); audioNow = quiet();
  },
  async listen(stream, mode, owns) {
    this.stop();
    if (!stream.getAudioTracks().length) { if (owns) stream.getTracks().forEach(t => t.stop()); throw new Error('No sound was shared. Share a browser tab and switch on "Also share tab audio".'); }
    this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
    await this.ctx.resume();
    if (!this.node) { this.node = this.ctx.createAnalyser(); this.node.fftSize = 2048; this.node.smoothingTimeConstant = 0; this.node.minDecibels = -85; this.node.maxDecibels = -18; this.bytes = new Uint8Array(this.node.frequencyBinCount); this.bins = new Float32Array(this.node.frequencyBinCount); }
    this.src = this.ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    this.src.connect(this.node);                              // never to the speakers, so no feedback
    this.stream = stream; this.owns = owns; this.mode = mode;
    stream.getAudioTracks()[0].addEventListener('ended', () => { if (this.stream === stream) { this.stop(); if (this.onEnd) this.onEnd(); } });
  },
  test() { this.stop(); this.mode = 'test'; },
  /* A steady 120 BPM pattern, for setting up without music. */
  fake(t) {
    if (!this.fb) this.fb = new Float32Array(1024);
    const b = mod(t * 2, 1), h = mod(t * 4, 1), kick = Math.exp(-b * 9), hat = Math.exp(-h * 14);
    for (let i = 0; i < 1024; i++) { const f = i * 23.4; this.fb[i] = f < 160 ? 0.12 + 0.75 * kick : f < 2000 ? 0.18 + 0.2 * Math.abs(Math.sin(t * 1.7 + i * 0.09)) : f < 9000 ? 0.05 + 0.4 * hat * (0.6 + 0.4 * Math.sin(i)) : 0; }
    return this.fb;
  },
  update(t) {
    if (this.mode === 'off') return;
    let bins, hz;
    if (this.mode === 'test') { bins = this.fake(t); hz = 23.4; }
    else {
      this.node.getByteFrequencyData(this.bytes);
      for (let i = 0; i < this.bytes.length; i++) this.bins[i] = this.bytes[i] / 255;
      bins = this.bins; hz = this.ctx.sampleRate / this.node.fftSize;
    }
    audioNow = this.an.step(bins, hz, t, this.sens, this.smooth);
  }
};
