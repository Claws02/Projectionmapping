/* ============================ 3. SOMETHING IN THE WALL: SOUND ============================
   Made from numbers, with the tools in 03_sounds.js. The big screen plays all of this.
   The heartbeat is played by the hunter's phone alone. */
const wallSounds = sr => brkSounds(sr, ({ make, tone, dust, rubble, bell, rnd }) => {
  const nails = (b, t, n, g) => { for (let k = 0; k < n; k++) { const at = t + k * (0.026 + 0.012 * rnd()); dust(b, at, g * (0.6 + 0.4 * rnd()), 190, 1400, 7500); tone(b, at, 380 + 260 * rnd(), 210, g * 0.45, 95); } };
  const chuckle = (b, t, n, f, g) => { for (let k = 0; k < n; k++) { const at = t + k * 0.105; tone(b, at, f * (1.25 - k * 0.05), f * (0.80 - k * 0.04), g * (1 - k * 0.13), 17, { fall: 16, fm: 1.9, ratio: 0.51 }); dust(b, at, g * 0.35, 40, 500, 2600); } };
  return {
    scuttle1: make(0.22, b => nails(b, 0, 4, 0.8)), scuttle2: make(0.24, b => nails(b, 0, 5, 0.8)), scuttle3: make(0.20, b => nails(b, 0, 3, 0.9)),
    strain: make(0.95, b => { for (let k = 0; k < 15; k++) { const t = 0.8 * Math.pow(k / 15, 0.8); dust(b, t, 0.25 + 0.05 * k, 120, 500 + 60 * k, 4200); tone(b, t, 210 + k * 14, 150 + k * 10, 0.18 + 0.02 * k, 60); } tone(b, 0, 62, 118, 0.55, 1.6, { fall: 2.2, fm: 2.2, ratio: 1.02, a: 4 }); }),
    burst: make(0.95, b => { tone(b, 0, 170, 52, 0.8, 13, { fall: 34 }); dust(b, 0, 1.5, 26, 260, 6500); rubble(b, 0.03, 0.7, 30, 0.45); chuckle(b, 0.05, 2, 170, 0.45); }),
    snatch: make(1.3, b => { dust(b, 0, 1.0, 30, 300, 4200); tone(b, 0, 300, 90, 0.8, 9, { fall: 12, fm: 1.6, ratio: 1.5 }); chuckle(b, 0.30, 6, 250, 0.7); }),
    steal: make(1.25, b => { bell(b, 0, 81, 0.45, 5); bell(b, 0.08, 76, 0.45, 5); bell(b, 0.16, 69, 0.5, 4); tone(b, 0.05, 420, 90, 0.5, 7, { fall: 8 }); chuckle(b, 0.40, 4, 205, 0.55); }),
    hurt: make(1.1, b => { tone(b, 0, 760, 250, 0.9, 5.5, { fall: 7, fm: 1.7, ratio: 1.49 }); tone(b, 0.04, 1130, 330, 0.35, 7, { fall: 8, fm: 1.1, ratio: 2.02 }); nails(b, 0.30, 16, 0.55); }),
    miss: make(0.7, b => { for (let k = 0; k < 6; k++) tone(b, 0.10 + k * 0.075, 150 + 25 * (k % 2), 120, 0.5 - 0.05 * k, 34, { fm: 1.4, ratio: 2.3 }); }),
    caught: make(2.6, b => { tone(b, 0, 900, 120, 0.7, 2.4, { fall: 2.6, fm: 2.0, ratio: 1.49 }); nails(b, 0.2, 26, 0.35); [[0.75, 62], [0.90, 69], [1.05, 74], [1.05, 81]].forEach(([t, m]) => bell(b, t, m, 0.55, 2)); }),
    ready: make(1.6, b => { tone(b, 0, 55, 82, 0.8, 1.7, { fall: 1.5, fm: 1.2, ratio: 1.01, a: 5 }); chuckle(b, 0.55, 4, 140, 0.5); }),
    go: make(1.0, b => { bell(b, 0, 57, 0.7, 3); bell(b, 0, 64, 0.5, 3); dust(b, 0, 0.8, 16, 100, 2400); }),
    back: make(0.5, b => { tone(b, 0, 130, 70, 0.9, 14); dust(b, 0, 0.7, 40, 200, 2500); })
  };
});
/* Which sound an event plays: name, loudness, speed. */
const wallCue = e => { const n = 1 + Math.floor(Math.abs(e.x) * 97) % 3; return ({ scuttle: ['scuttle' + n, 0.10 + 0.45 * e.v, 0.92 + 0.05 * n], strain: ['strain', 0.75, 1], burst: ['burst', 0.9, 1], steal: ['steal', 0.8, e.v > 1 ? 0.84 : 1], hurt: ['hurt', 0.85, 0.96 + 0.03 * n], miss: ['miss', 0.45, 1], caught: ['caught', 0.8, 1], ready: ['ready', 0.7, 1], go: ['go', 0.6, 1], back: ['back', 0.6, 1], snatch: ['snatch', 0.9, 1] })[e.name] || brkCue(e); };
/* One beat of a heart, for a phone's small speaker: 0 is far, 1 is right here. */
function heartBeat(ctx, near) {
  for (const [at, f, v] of [[0, 92, 1], [0.13, 74, 0.7]]) { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 2.4, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.10 + 0.80 * near * v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.18); }
}
