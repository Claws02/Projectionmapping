
/* ============================ 8b. THE WALL SHOWS: MUSIC ============================
   Both soundtracks are played by this one function, so there is no sound file to load or lose.
   It uses nothing from outside itself, because it runs in a worker. Bars and beats match the acts. */
function* renderScore(sr, set = 0) {
  const BEAT = 0.6, BAR = 2.4, LEN = Math.ceil(sr * ((set ? 69 : 76) * BAR + 3)), TAU = Math.PI * 2;
  const L = new Float32Array(LEN), R = new Float32Array(LEN), S = new Float32Array(LEN);   // left, right, and what goes to the room
  let seed = 7; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), bar = b => b * BAR;
  const table = amps => { const n = 2048, t = new Float32Array(n + 1); let top = 0; for (let i = 0; i <= n; i++) { let v = 0; amps.forEach((a, k) => { v += a * Math.sin((TAU * (k + 1) * i) / n); }); t[i] = v; top = Math.max(top, Math.abs(v)); } return t.map(v => v / top); };
  const SINE = table([1]), WARM = table([1, .5, .28, .16, .09, .05]), SAW = table(Array.from({ length: 22 }, (_, k) => 1 / (k + 1))), REED = table([1, .05, .45, .04, .22, .03, .1]);
  /* One note. env: attack, release. bend: end pitch ratio. cut: low-pass from..to in Hz. duck: pump against the kick. */
  function note(t, dur, f, wave, g, o = {}) {
    const { pan = 0, send = .25, a = .01, r = .2, bend = 1, cut = 0, cut2 = cut, voices = 1, spread = .006, vib = 0, vibHz = 5, decay = 0, duck = 0 } = o;
    const i0 = Math.max(0, Math.floor(t * sr)), n = Math.min(LEN - i0, Math.floor((dur + r) * sr)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    for (let v = 0; v < voices; v++) {
      const off = voices > 1 ? (v / (voices - 1) - .5) * 2 : 0, side = off * .7, vl = voices > 1 ? Math.max(0, gl * (1 - side * .5)) : gl, vr = voices > 1 ? Math.max(0, gr * (1 + side * .5)) : gr;
      let ph = rnd() * (voices > 1 ? 1 : 0), lp = 0; const base = (f * (1 + off * spread)) / sr, vg = g / Math.sqrt(voices);
      /* Slow things (loudness, pitch, tone) move every 32 samples; only the wave itself runs at full rate. */
      let e0 = 0;
      for (let i = 0; i < n; i += 32) {
        const s = (i + 32) / sr, u = Math.min(1, s / dur); let e = s < a ? s / a : 1;
        if (s > dur) e *= Math.max(0, 1 - (s - dur) / r); if (decay) e *= Math.exp(-s * decay); if (duck) e *= 1 - duck * Math.exp(-(((t + s) % BEAT) / BEAT) * 5);
        const inc = base * (bend === 1 ? 1 : Math.pow(bend, u)) * (vib ? 1 + vib * Math.sin(TAU * vibHz * s) : 1), c = cut ? 1 - Math.exp((-TAU * (cut + (cut2 - cut) * u)) / sr) : 1, de = (e - e0) / 32, m = Math.min(n, i + 32);
        for (let q = i0 + i, z = i0 + m; q < z; q++) { ph += inc; if (ph >= 1) ph -= 1; const x = ph * 2048, k = x | 0; lp += (wave[k] + (wave[k + 1] - wave[k]) * (x - k) - lp) * c; e0 += de; const y = lp * e0 * vg; L[q] += y * vl; R[q] += y * vr; S[q] += y * send; }
      }
    }
  }
  /* A bell or a plucked string: one sine bending another. */
  function bell(t, m, g, o = {}) {
    const { pan = 0, send = .5, ratio = 3.5, bright = 1.6, decay = 2.6 } = o, f = hz(m), i0 = Math.floor(t * sr), n = Math.min(LEN - i0, Math.floor((5 / decay) * sr)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    const d1 = Math.exp(-decay / sr), d2 = Math.exp((-decay * 1.8) / sr), w1 = f / sr * 2048, w2 = f * ratio / sr * 2048, k2 = 2048 / TAU; let e = g, b = bright * k2, p1 = 0, p2 = 0;
    for (let q = i0, z = i0 + n, up = 0; q < z; q++) { e *= d1; b *= d2; if (up < 1) up += 400 / sr; p1 += w1; if (p1 >= 2048) p1 -= 2048; p2 += w2; if (p2 >= 2048) p2 %= 2048; const y = SINE[(p1 + b * SINE[p2 | 0]) & 2047] * e * (up < 1 ? up : 1); L[q] += y * gl; R[q] += y * gr; S[q] += y * send; }
  }
  /* Filtered noise: hats, wind, risers, splashes. lo..hi is the band at the start, lo2..hi2 at the end. */
  function air(t, dur, g, lo, hi, o = {}) {
    const { lo2 = lo, hi2 = hi, a = .002, decay = 0, pan = 0, send = .2, rise = 0, r = .02 } = o, i0 = Math.max(0, Math.floor(t * sr)), n = Math.min(LEN - i0, Math.floor((dur + r) * sr)), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    let p = 0, w = 0, e0 = 0;
    for (let i = 0; i < n; i += 32) {
      const s = (i + 16) / sr, u = Math.min(1, s / dur), c1 = 1 - Math.exp((-TAU * (hi + (hi2 - hi) * u)) / sr), c2 = 1 - Math.exp((-TAU * (lo + (lo2 - lo) * u)) / sr);
      let e = Math.min(1, s / a); if (decay) e *= Math.exp(-s * decay); if (rise) e *= Math.pow(u, rise); if (s > dur) e *= Math.max(0, 1 - (s - dur) / r);
      const de = (e - e0) / 32, m = Math.min(n, i + 32);
      for (let q = i0 + i, z = i0 + m; q < z; q++) { seed = (seed * 48271) % 2147483647; p += (seed / 1073741823.5 - 1 - p) * c1; w += (p - w) * c2; e0 += de; const y = (p - w) * e0 * g; L[q] += y * gl; R[q] += y * gr; S[q] += y * send; }
    }
  }
  function thump(t, g, f0 = 130, f1 = 44, decay = 7, send = .05) { const i0 = Math.floor(t * sr), n = Math.min(LEN - i0, Math.floor((6 / decay) * sr)); let ph = 0; for (let i = 0; i < n; i++) { const s = i / sr; ph += (f1 + (f0 - f1) * Math.exp(-s * 28)) / sr; const y = Math.tanh(Math.sin(TAU * ph) * 1.6) * Math.exp(-s * decay) * Math.min(1, s * 900) * g; L[i0 + i] += y * .7; R[i0 + i] += y * .7; S[i0 + i] += y * send; } }
  const boom = (t, g) => { thump(t, g, 95, 29, 1.5, .35); air(t, 1.6, g * .55, 40, 900, { hi2: 120, decay: 2.6, send: .7 }); };
  const glass = (t, g, n = 34, span = 1.8) => { air(t, .5, g * .8, 2500, 12000, { decay: 9, send: .6 }); for (let i = 0; i < n; i++) { const s = Math.pow(rnd(), 1.8) * span; bell(t + s, 88 + rnd() * 30, g * .16 * (1 - s / span * .6), { pan: rnd() * 1.8 - .9, ratio: 2.76 + rnd(), bright: 2, decay: 12 + rnd() * 14, send: .5 }); } };
  const pad = (b, bars, notes, g, o = {}) => notes.forEach((m, i) => note(bar(b), bars * BAR, hz(m), o.wave || SAW, g, { voices: 3, spread: .0045, a: o.a || 1.1, r: 1.6, cut: o.cut || 500, cut2: o.cut2 || o.cut || 900, pan: (i / Math.max(1, notes.length - 1) - .5) * .9, send: .55, duck: o.duck || 0 }));
  const DM = [50, 57, 60, 64, 65], BB = [46, 53, 57, 62, 65], F = [41, 53, 57, 60, 67], C = [48, 55, 60, 62, 64], GM = [43, 55, 58, 62, 65], A = [45, 52, 57, 61, 64];

  function* breaking() {
  /* 1. First light: a held breath, and single notes as the light looks around. */
  note(0, bar(8), hz(26), SINE, .20, { a: 5, r: 2, send: .1 }); note(0, bar(8), hz(38), WARM, .10, { a: 6, r: 2, voices: 3, cut: 180, cut2: 420, send: .5 });
  bell(.5 * BAR, 86, .20, { decay: 1.2, send: .9 }); bell(.5 * BAR + .08, 93, .08, { decay: 1.1, send: .9 });
  [[1, 74], [1.75, 69], [2.5, 77], [3, 76], [3.75, 69], [4.25, 72], [5, 81], [5.5, 79], [6, 77], [6.5, 74], [7, 76], [7.5, 81], [7.75, 84]].forEach(([b, m], i) => { bell(bar(b), m, .15, { pan: Math.sin(i * 2.1) * .6, decay: 1.6, send: .8, ratio: 2 }); bell(bar(b) + BEAT * .75, m, .05, { pan: -Math.sin(i * 2.1) * .7, decay: 1.8, send: .9, ratio: 2 }); });
  pad(4, 4, [50, 57, 64], .045, { cut: 200, cut2: 900, a: 4 }); air(bar(6), bar(2), .10, 300, 1200, { lo2: 1500, hi2: 8000, rise: 2.2, send: .5 });
  yield .1;

  /* 2. The wall moves: stone on stone, then a pulse under it. */
  [[8, DM], [10, BB], [12, F], [14, C], [16, GM], [18, A]].forEach(([b, c], i) => { pad(b, 2, c, .034 + i * .004, { cut: 500 + i * 160, cut2: 800 + i * 260, a: .5 }); note(bar(b), bar(2) - .1, hz(c[0] - 12), WARM, .17, { a: .03, r: .2, cut: 260, send: .08 }); });
  for (let k = 0; k < 48; k++) {
    const t = bar(8) + k * BEAT, loud = Math.min(1, .5 + k / 40);
    thump(t, .30 * loud, 170, 58, 11, .3); air(t, .12, .30 * loud, 180, 1400, { decay: 26, send: .5, pan: rnd() - .5 });         // a block lands
    for (let j = 1; j < 4; j++) if (rnd() < .35 + k * .012) { const p = rnd() * 1.6 - .8; bell(t + j * BEAT / 4, 60 + Math.floor(rnd() * 5) * 3, .09, { pan: p, ratio: 1.41, bright: 3, decay: 24, send: .35 }); }
    if (k >= 13) for (let j = 0; j < 2; j++) { const c = [DM, BB, F, C, GM, A][Math.floor(k / 8)]; note(t + j * BEAT / 2, .2, hz(c[0]), SAW, .085 * loud, { a: .004, r: .06, cut: 300 + k * 22, cut2: 200, send: .06 }); }
    if (k >= 26) { const c = [DM, BB, F, C, GM, A][Math.floor(k / 8)]; for (let j = 0; j < 4; j++) bell(t + j * BEAT / 4, c[[1, 3, 2, 4][j]] + 12, .055, { pan: j % 2 ? .5 : -.5, ratio: 1, bright: 1.4, decay: 7, send: .4 }); }
  }
  for (const b of [16.4, 17.4, 18.4]) boom(bar(b), .30);
  air(bar(17), bar(3), .24, 200, 900, { lo2: 1800, hi2: 9000, rise: 2.6, send: .4 }); note(bar(18), bar(2) - .02, hz(38), SAW, .07, { voices: 3, spread: .012, bend: 2, a: 2, r: .02, cut: 300, cut2: 3800, send: .4 });
  for (let k = 0; k < 28; k++) air(bar(19) + Math.pow(k / 28, .8) * BAR, .05, .05 + k * .004, 900, 5000, { decay: 40, pan: rnd() - .5, send: .4 });
  yield .35;

  /* 3. The wall breaks: two cracks, a breath, and it goes. */
  boom(bar(20), .75); glass(bar(20), .35, 14, .7); boom(bar(21), .75); glass(bar(21), .5, 20, .9);
  for (let k = 0; k < 40; k++) air(bar(20) + rnd() * bar(2), .03, .05 + rnd() * .10, 700, 6000, { decay: 70, pan: rnd() * 1.6 - .8, send: .3 });
  note(bar(20), bar(2) - .15, hz(33), SAW, .08, { voices: 3, a: .8, r: .05, cut: 120, cut2: 900, send: .3 }); air(bar(21), BAR - .1, .30, 300, 1500, { lo2: 2500, hi2: 11000, rise: 3, send: .3 });
  boom(bar(22), 1.05); thump(bar(22), .8, 220, 36, 3, .4); glass(bar(22), .95, 90, 3.4);
  pad(22, 2, [50, 57, 62, 66, 69, 74], .052, { cut: 3200, cut2: 900, a: .02 }); pad(24, 2, [46, 53, 58, 62, 65, 74], .045, { cut: 900, cut2: 1200 }); pad(26, 2, [48, 55, 60, 64, 67, 72], .045, { cut: 1000, cut2: 1500 });
  [[22, 38], [24, 34], [26, 36]].forEach(([b, m]) => note(bar(b), bar(2), hz(m), WARM, .17, { a: .1, r: .5, cut: 240, send: .1 }));
  yield .5;

  /* 4. The room behind: harp in a stone hall. */
  const harp = (b, bars, chords, g, up = 12, step = .5) => { for (let k = 0; k < (bars * 4) / step; k++) { const c = chords[Math.floor((k * step) / 8) % chords.length], shape = [0, 2, 3, 4, 3, 2, 4, 1]; bell(bar(b) + k * step * BEAT, c[shape[k % 8]] + up, g * (k % 4 ? .75 : 1), { pan: Math.sin(k * .8) * .55, ratio: 1, bright: .9, decay: 2.6, send: .65 }); } };
  harp(28, 10, [DM, BB, F, C, DM], .105);
  [[28, DM], [30, BB], [32, F], [34, C], [36, DM]].forEach(([b, c]) => { pad(b, 2, c, .034, { cut: 700, cut2: 1100 }); c.slice(2).forEach((m, i) => note(bar(b), bar(2), hz(m + 12), REED, .018, { voices: 3, spread: .005, a: 1.2, r: 1.4, vib: .003, cut: 1600, pan: i * .5 - .5, send: .8 })); note(bar(b), bar(2), hz(c[0] - 12), SINE, .20, { a: .2, r: .6, send: .1 }); });
  [[28, 81], [29.5, 79], [30, 77], [31.5, 76], [32, 77], [33, 72], [34, 74], [35.5, 76], [36, 81]].forEach(([b, m]) => note(bar(b), 2.0, hz(m), SINE, .085, { a: .25, r: 1.2, vib: .004, send: .8 }));
  for (let k = 0; k < 20; k++) thump(bar(28) + k * 2 * BEAT, .22, 90, 45, 6, .4);
  yield .62;

  /* 5. The flood: the same chords heard through water, and something singing far off. */
  air(bar(38), bar(4), .16, 150, 700, { lo2: 300, hi2: 2200, a: 3, r: 2, send: .6 }); air(bar(41.4), 1.4, .30, 150, 3000, { hi2: 300, decay: 2.2, a: .15, send: .8 });
  [[38, DM], [40, BB], [42, GM], [44, F], [46, C]].forEach(([b, c], i) => { pad(b, 2, c, .050, { cut: i < 2 ? 800 : 380, cut2: i < 2 ? 500 : 620, wave: WARM, a: 1.6 }); note(bar(b), bar(2), hz(c[0] - 12), SINE, .23, { a: .4, r: .8, send: .15 }); });
  harp(38, 4, [DM, BB], .08); harp(42, 6, [GM, F, C], .075, 24, 1);
  for (let k = 0; k < 90; k++) { const t = bar(38.4) + rnd() * bar(9.2), f = 300 + rnd() * 900; note(t, .05 + rnd() * .07, f, SINE, .035 + rnd() * .03, { a: .008, r: .03, bend: 1.8, pan: rnd() * 1.6 - .8, send: .6 }); }
  [[42.2, 57, 1.5, 3.4], [44, 65, .75, 3], [45.6, 53, 1.68, 3.6]].forEach(([b, m, bend, d], i) => { note(bar(b), d, hz(m), REED, .055, { a: .8, r: 1.6, bend, vib: .012, vibHz: 3.4, cut: 1300, pan: i - 1, send: 1 }); note(bar(b), d, hz(m - 12), SINE, .07, { a: .8, r: 1.6, bend, pan: 1 - i, send: 1 }); });
  yield .74;

  /* 6. The galaxy: it opens out, then something takes hold of it. */
  [[48, BB], [50, C], [52, DM], [54, F], [56, GM]].forEach(([b, c], i) => { pad(b, i === 4 ? 1.6 : 2, c.concat(c[2] + 12), .032 + i * .006, { cut: 700 + i * 500, cut2: 1100 + i * 700, a: .9 }); note(bar(b), bar(2) - .5, hz(c[0] - 12), WARM, .16, { a: .1, r: .4, cut: 280, send: .1 }); });
  for (let k = 0; k < 152; k++) { const c = [BB, C, DM, F, GM][Math.floor(k / 32)], m = c[[0, 2, 4, 3, 1, 3, 4, 2][k % 8]] + 24 + (k % 16 > 7 ? 12 : 0); bell(bar(48) + k * BEAT / 4, m, .030 + k * .00022, { pan: Math.sin(k * .37) * .8, ratio: 2, bright: .7, decay: 5, send: .7 }); }
  for (let k = 0; k < 28; k++) if (k > 7) thump(bar(50.0) + k * BEAT, .22 + k * .008, 120, 42, 7, .2);
  note(bar(54.4), bar(3.3), hz(26), SAW, .11, { voices: 3, spread: .02, a: 3, r: .05, bend: .5, cut: 160, cut2: 900, send: .4 });
  air(bar(55), bar(2.7), .34, 200, 1200, { lo2: 3000, hi2: 13000, rise: 2.8, send: .35 });
  for (let k = 0; k < 46; k++) { const u = k / 46; air(bar(56) + (1 - Math.pow(1 - u, 1.35)) * bar(1.7), .09, .05 + .20 * u, 500, 7000, { decay: 24, send: .2 }); }
  bell(bar(57.72), 98, .16, { decay: 3, send: 1 });
  yield .85;

  /* 7. Full power. */
  const drop = [DM, DM, BB, BB, F, F, C, C, BB, BB, C, C];
  boom(bar(58), .9);
  for (let k = 0; k < 48; k++) {
    const t = bar(58) + k * BEAT, c = drop[Math.floor(k / 4)], root = c[0] - 12;
    thump(t, .92, 165, 47, 8, .03);
    if (k % 2) { air(t, .16, .55, 900, 8000, { decay: 17, send: .35 }); air(t + .012, .10, .25, 1400, 9000, { decay: 26, pan: .3, send: .3 }); }
    for (let j = 0; j < 4; j++) { air(t + j * BEAT / 4, .05, j === 2 ? .20 : .085, 6500, 14000, { decay: j === 2 ? 22 : 60, pan: j % 2 ? .35 : -.25, send: .08 }); if (j) note(t + j * BEAT / 4, .11, hz(root + (j === 3 && k % 4 === 3 ? 12 : 0)), SAW, .20, { voices: 2, a: .004, r: .03, cut: 900, cut2: 260, send: .03 }); }
    const lead = [[0, 4], [.75, 3], [1.5, 2], [2.25, 3], [3, 4], [3.5, 1]]; if (k % 4 === 0) lead.forEach(([b, i], n) => { const m = c[i] + 12; note(t + b * BEAT, .24, hz(m), SAW, .080, { voices: 3, spread: .008, a: .004, r: .12, cut: 5200, cut2: 1600, pan: n % 2 ? .25 : -.25, send: .4 }); note(t + b * BEAT + BEAT * .75, .2, hz(m), SAW, .024, { voices: 2, a: .004, r: .12, cut: 3000, cut2: 900, pan: n % 2 ? -.7 : .7, send: .5 }); });
    if (k >= 24) for (let j = 0; j < 4; j++) bell(t + j * BEAT / 4, c[[4, 2, 3, 1][j]] + 24, .055, { pan: j % 2 ? .6 : -.6, ratio: 1, bright: 1.2, decay: 9, send: .35 });
  }
  for (let b = 0; b < 12; b++) pad(58 + b, 1, drop[b].slice(1), .052, { cut: 1500 + b * 180, cut2: 2600 + b * 180, a: .02, duck: .85 });
  for (const b of [60, 62, 64, 66, 68]) { air(bar(b), 1.8, .34, 3000, 13000, { decay: 2.4, send: .5 }); air(bar(b) - BEAT * 2, BEAT * 2, .16, 700, 2000, { lo2: 3000, hi2: 12000, rise: 2.4 }); }
  for (let k = 0; k < 8; k++) { boom(bar(68) + k * BEAT, k % 6 ? .20 : .38); for (let j = 0; j < 10; j++) air(bar(68) + k * BEAT + .15 + rnd() * .5, .02, .07, 2500, 12000, { decay: 90, pan: rnd() * 1.6 - .8, send: .4 }); }
  yield .93;

  /* 8. Only a wall: home. */
  boom(bar(70), .55); air(bar(70), 1.6, .16, 4000, 13000, { hi2: 3000, decay: 1.2, send: .7 });
  for (let k = 0; k < 26; k++) bell(bar(70) + .1 + (1 - Math.pow(1 - k / 26, 2)) * 2.1, 84 + rnd() * 24, .05, { pan: rnd() * 1.6 - .8, ratio: 2.76, decay: 16, send: .5 });
  thump(bar(71), .35, 140, 50, 8, .5);
  pad(70, 2, [46, 53, 58, 62, 65], .040, { cut: 1500, cut2: 700, a: .1 }); pad(72, 2, [48, 55, 60, 64], .032, { cut: 700, cut2: 500 }); pad(74, 1.5, [41, 53, 57, 60, 67], .034, { cut: 600, cut2: 300 });
  [[70, 34], [72, 36], [74, 29]].forEach(([b, m]) => note(bar(b), bar(b === 74 ? 1.5 : 2), hz(m), SINE, .18, { a: .2, r: 1.2, send: .1 }));
  [[71, 77], [71.5, 74], [72, 76], [72.5, 72], [73, 74], [73.5, 67], [74, 69], [74.5, 72], [75, 77]].forEach(([b, m], i) => bell(bar(b), m, .15, { ratio: 2, decay: 1.5, send: .85, pan: Math.sin(i * 1.7) * .4 }));
  bell(bar(75.42), 86, .16, { decay: 1.3, send: 1 }); bell(bar(75.42) + .06, 93, .07, { decay: 1.2, send: 1 });
  yield .95;
  }

  /* The living wall. Its sounds are the wall's own first, a breath, a heart, plaster under strain, and the music grows out of them. */
  function* living() {
    const D = [38, 50, 57, 62, 66, 69], G = [43, 55, 59, 62, 67, 71], BM = [47, 54, 59, 62, 66, 71], AA = [45, 57, 61, 64, 69, 73], DMI = [38, 50, 57, 62, 65, 69];
    const heart = (t, g) => { thump(t, g, 82, 38, 9, .25); thump(t + .26, g * .62, 74, 36, 11, .25); };
    const inhale = (t, d, g) => air(t, d, g, 260, 900, { lo2: 700, hi2: 3200, a: d * .7, r: .35, send: .5 }), exhale = (t, d, g) => air(t, d, g, 420, 2400, { lo2: 120, hi2: 500, a: d * .18, r: d * .5, send: .6 });
    const strain = (t, d, g, m, up = 1.25, pan = 0) => { note(t, d, hz(m), REED, g, { a: d * .4, r: .25, bend: up, vib: .02, vibHz: 7, cut: 420, cut2: 1100, pan, send: .6 }); for (let k = 0; k < d * 16; k++) air(t + rnd() * d, .018, g * (.8 + rnd()), 500, 3500, { decay: 90, pan: pan + rnd() * .5 - .25, send: .4 }); };   // skin over a drum, creaking
    const flutter = (t, d, g, hzs = 15, pan = 0) => { for (let k = 0; k < d * hzs; k++) { const u = k / (d * hzs); air(t + k / hzs, .03, g * Math.sin(Math.PI * Math.min(1, u * 1.1 + .05)), 500, 2600, { decay: 40, pan: pan + rnd() * .4 - .2, send: .3 }); } };
    const pluck = (t, m, g, pan = 0) => { bell(t, m, g, { pan, ratio: 1, bright: 1.9, decay: 9, send: .45 }); air(t, .02, g * .5, 1200, 5000, { decay: 90, pan, send: .3 }); };

    /* 1. It breathes. Nothing for a while, then air. */
    note(.6, bar(10), hz(26), SINE, .15, { a: 7, r: 2.5, send: .15 }); air(0, bar(10), .012, 200, 900, { a: 2, r: 1, send: .3 });
    for (let k = 1; k < 5; k++) { const t = bar(k * 2), g = [0, .05, .12, .17, .20][k]; inhale(t, 2.1, g); exhale(t + 2.25, 2.0, g * 1.15); if (k > 1) strain(t + .5, 1.6, .012 * k, 33 + k, 1.12); }
    for (let k = 0; k < 9; k++) heart(bar(6) + k * 1.2 - .02, .22 + k * .055);
    pad(5, 5, [38, 45, 50, 57], .030, { cut: 160, cut2: 620, a: 6 }); [[7, 74], [7.5, 77], [8.5, 72], [9.25, 69]].forEach(([b, m], i) => bell(bar(b), m, .06, { ratio: 2, decay: 1.2, send: 1, pan: i % 2 ? .4 : -.4 }));
    yield .1;

    /* 2. Something moves: it is heard going round. */
    for (let k = 0; k < 18; k++) heart(bar(10) + k * 1.2, .42 - k * .012);
    for (let k = 0; k < 150; k++) { const s = .4 + k * .155, x = Math.cos(3.5 - .86 * s), g = Math.min(1, s / 3); air(bar(10) + s, .16, .10 * g, 260, 1500, { decay: 9, pan: x * .85, send: .35 }); for (let j = 0; j < 2; j++) bell(bar(10) + s + rnd() * .15, 52 + rnd() * 26, .020 * g, { pan: x * .85, ratio: 1.41, bright: 3, decay: 34, send: .3 }); }
    [[10, DM], [12, BB], [14, GM], [16, A], [18, DM]].forEach(([b, c], i) => { pad(b, 2, c.slice(0, 4), .026 + i * .004, { cut: 240 + i * 90, cut2: 420 + i * 150, a: .9 }); for (let k = 0; k < 16; k++) if (i || k > 7) note(bar(b) + k * BEAT / 2, .16, hz(c[0] + (k % 8 === 6 ? 12 : k % 8 === 3 ? 7 : 0)), WARM, .085 + i * .012, { a: .006, r: .08, cut: 420, cut2: 200, send: .2 }); });
    note(bar(16.6), bar(3.2), hz(74), SINE, .035, { a: 4, r: 1, vib: .005, send: 1 }); note(bar(16.8), bar(3), hz(81), SINE, .022, { a: 4, r: 1, vib: .006, vibHz: 4, send: 1 });
    air(bar(18.6), bar(1.4), .16, 200, 900, { lo2: 900, hi2: 5000, rise: 2.4, send: .5 });
    yield .25;

    /* 3. It reaches out. */
    const R0 = bar(20);
    for (let k = 0; k < 5; k++) { const t = R0 + (.35 + k * .5) * BAR; thump(t, .34, 150, 60, 12, .5); strain(t, .5, .05, 45 + k * 2, 1.35, (h => (h - .5) * 1.4)([.42, .70, .55, .30, .62][k])); }
    boom(R0 + 6.45, .5); strain(R0 + 6.4, 2.4, .07, 40, 1.35, -.5); boom(R0 + 8.25, .5); strain(R0 + 8.2, 2.4, .07, 43, 1.3, .5);
    for (let k = 0; k < 60; k++) air(R0 + 10.2 + k * .056, .05, .05 + rnd() * .05, 700 + k * 10, 2600, { decay: 30, pan: -.45, send: .4 });
    pad(20, 3, [38, 45, 50], .030, { cut: 200, cut2: 420 }); pad(23, 3, [34, 46, 53, 58], .034, { cut: 300, cut2: 700, a: 2 });
    note(R0 + 13.6, 9.4, hz(26), SAW, .085, { voices: 3, spread: .015, a: 3, r: .15, cut: 120, cut2: 520, send: .4 });
    [[50, 57], [51, 58], [53, 60], [56, 63]].forEach(([a, b], i) => { for (const m of [a, b]) note(R0 + 14.2 + i * .7, 8.9 - i * .7, hz(m), REED, .026, { voices: 3, spread: .010, a: 2.6, r: .12, vib: .006, vibHz: 4.4, cut: 500, cut2: 1500, pan: i * .5 - .75, send: .9 }); });
    for (let k = 0; k < 8; k++) heart(R0 + 14.4 + k * 1.2, .40 + k * .03);
    inhale(R0 + 19.2, 1.6, .28); [62, 65, 69, 74].forEach((m, i) => note(R0 + 20.8, 2.0, hz(m), REED, .050, { voices: 4, spread: .010, a: .7, r: .5, bend: .94, vib: .012, cut: 900, cut2: 1900, pan: i * .5 - .75, send: 1 })); exhale(R0 + 20.9, 2.0, .34);
    boom(R0 + 23.3, .75); note(R0 + 23.3, .5, hz(62), REED, .10, { bend: .35, a: .004, r: .2, cut: 1800, send: .8 });
    yield .4;

    /* 4. It opens its eyes: curious, light on its feet. Then it stops, because it has seen you. */
    const E0 = bar(30), tune = [62, 65, 69, 72, 74, 77, 76, 72, 69, 74, 77, 81, 84, 86];
    pluck(E0 + 1.2, 74, .24, -.35); pluck(E0 + 1.82, 69, .16, -.35);
    for (let i = 2; i < 14; i++) { const p = [.65, -.65, .35, -.75, .75, -.25, .25, -.5, .5, 0, .85, -.85][i - 2]; pluck(E0 + 3.6 + .6 * i, tune[i], .20, p); pluck(E0 + 3.6 + .6 * i + .34, tune[i] - 5, .08, p); }
    for (let k = 0; k < 26; k++) { const t = E0 + 3.6 + k * BEAT, c = [DM, GM, A, DM, BB, F, A][Math.floor(k / 4)] || DM; if (t > E0 + 18.6) break; note(t, .10, hz(c[0] + (k % 2 ? 12 : 0)), WARM, .15, { a: .004, r: .12, cut: 520, cut2: 200, send: .25 }); if (k % 2) for (const m of c.slice(2, 5)) bell(t, m + 12, .032, { ratio: 1, bright: 1.2, decay: 14, send: .4 }); if (k > 8 && k % 4 === 2) pluck(t + BEAT / 2, c[4] + 12, .07, k % 8 === 2 ? .6 : -.6); }
    for (let k = 0; k < 30; k++) { const s = 1 + k * .58, x = Math.sin(s * .95 + .6); bell(E0 + s, 91 + Math.round(5 * Math.sin(s * 1.45 + 2)), .022, { pan: x * .8, ratio: 2, decay: 5, send: 1 }); }      // the spark
    boom(E0 + 12.0, .55); [38, 50, 57, 62, 69].forEach((m, i) => note(E0 + 12, 3.0, hz(m), SAW, .036, { voices: 3, spread: .006, a: .5, r: 1.2, cut: 300, cut2: 1700, pan: i * .4 - .8, send: .6 }));
    air(E0 + 18.75, .25, .22, 900, 7000, { decay: 12, send: .5 }); heart(E0 + 19.6, .5); heart(E0 + 20.5, .5);
    for (const t of [21.0, 21.6]) { thump(E0 + t, .30, 420, 210, 30, .5); pluck(E0 + t, 57, .16); pluck(E0 + t + .10, 62, .14); } pluck(E0 + 22.3, 81, .12, .3); [74, 69, 65, 62].forEach((m, i) => pluck(E0 + 22.9 + i * .14, m, .13, .6 - i * .4));
    yield .55;

    /* 5. It blooms: the same notes, in a major key. */
    const B0 = bar(40), rows = [D, G, BM, AA, D, G];
    air(B0, 3.4, .10, 90, 500, { lo2: 200, hi2: 1400, a: 2, send: .4 }); for (let k = 0; k < 26; k++) air(B0 + .3 + rnd() * 3, .02, .07, 400, 2500, { decay: 80, pan: rnd() * 1.4 - .7, send: .4 });
    rows.forEach((c, i) => { const b = 40 + i * 2; pad(b, 2, c.slice(1), .024 + i * .005, { cut: 380 + i * 230, cut2: 620 + i * 300, a: i ? .7 : 2.5 }); note(bar(b), bar(2), hz(c[0] - (c[0] > 40 ? 12 : 0)), WARM, .13 + i * .008, { a: .2, r: .6, cut: 300, send: .12 }); });
    for (let k = 0; k < 92; k++) { const b = 40.5 + k / 8, c = rows[Math.min(5, Math.floor((b - 40) / 2))]; bell(bar(b), c[[1, 3, 2, 4, 3, 5, 4, 3][k % 8]] + 12, .052 + k * .0003, { pan: Math.sin(k * .7) * .55, ratio: 1, bright: 1, decay: 3, send: .6 }); }
    for (let i = 0; i < 11; i++) { const t = B0 + (i < 5 ? 8.2 + i * .75 : 11.4 + (i - 5) * .7), m = [74, 78, 81, 83, 86, 88, 90, 86, 93, 90, 95][i]; bell(t + .25, m, .11, { pan: Math.sin(i * 2.4) * .7, ratio: 2, decay: 1.5, send: .9 }); bell(t + .36, m + 7, .05, { pan: -Math.sin(i * 2.4) * .7, ratio: 2, decay: 1.6, send: .9 }); }      // each flower as it opens
    [[43, 69, 1], [44, 71, .75], [44.75, 74, .25], [45, 78, 1], [46, 76, 1], [47, 73, .5], [47.5, 69, .5], [48, 78, .75], [48.75, 76, .25], [49, 74, 1], [50, 83, .75], [50.75, 81, .25], [51, 78, 1]].forEach(([b, m, d]) => { note(bar(b), bar(d) - .05, hz(m), REED, .055, { voices: 3, spread: .005, a: .16, r: .7, vib: .005, cut: 2200, send: .8 }); note(bar(b), bar(d), hz(m - 12), SINE, .05, { a: .2, r: .6, send: .6 }); });
    for (let k = 0; k < 12; k++) thump(bar(46) + k * 2 * BEAT, .24, 100, 44, 7, .3);
    yield .7;

    /* 6. It takes flight. */
    const W0 = bar(52), sky = [BM, G, D, AA, BM, G, D, AA, G, D];
    for (let k = 0; k < 9; k++) flutter(W0 + .3 + k * .72, .35, .06, 17, Math.sin(k * 2.2) * .8); flutter(W0 + 5.0, 1.3, .16, 20); flutter(W0 + 7.4, 5.2, .22, 22, -.3); flutter(W0 + 7.9, 5.4, .22, 19, .4); flutter(W0 + 13, 7, .09, 15, .1);
    air(W0 + 5.4, 2.2, .26, 300, 1600, { lo2: 2200, hi2: 10000, rise: 2.6, send: .5 }); boom(W0 + 7.6, .6); air(W0 + 7.6, 2.4, .26, 1500, 9000, { decay: 1.6, send: .7 });
    sky.forEach((c, i) => { const b = 52 + i, full = i > 2 && i < 8; pad(b, 1, c.slice(1), full ? .050 : .028, { cut: full ? 1700 : 700, cut2: full ? 2600 : 1000, a: .12, duck: full ? .35 : 0 }); note(bar(b), BAR - .05, hz(c[0] - (c[0] > 40 ? 12 : 0)), WARM, full ? .19 : .13, { a: .04, r: .2, cut: 340, send: .1 }); });
    for (let k = 0; k < 160; k++) { const b = 52 + k / 16, c = sky[Math.floor(b - 52)], up = b > 55.1 && b < 60; bell(bar(b), c[[1, 3, 5, 4, 2, 4, 3, 5][k % 8]] + (up ? 24 : 12), (up ? .070 : .042) * (b > 60 ? Math.max(.25, 1 - (b - 60) * .4) : 1), { pan: Math.sin(k * .43) * .75, ratio: up ? 2 : 1, bright: .8, decay: 5, send: .55 }); }
    for (let k = 0; k < 20; k++) { const t = W0 + 7.2 + k * BEAT; if (k % 2 === 0) thump(t, .46, 140, 46, 8, .08); else air(t, .12, .12, 2500, 9000, { decay: 20, send: .3 }); }
    [[55.17, 78, .8], [56, 81, .5], [56.5, 83, .5], [57, 86, 1], [58, 83, .5], [58.5, 81, .5], [59, 78, 1], [60, 74, .9], [61, 78, .9]].forEach(([b, m, d]) => note(bar(b), bar(d) - .05, hz(m), SAW, .046, { voices: 4, spread: .007, a: .06, r: .5, vib: .004, cut: 3400, cut2: 2000, send: .75 }));
    yield .85;

    /* 7. It sleeps: a music box, one wink, and a last breath out. */
    const Z0 = bar(62);
    [[0, D], [2, G], [4, BM.slice(0, 5)], [5.2, D]].forEach(([b, c], i) => pad(62 + b, i === 3 ? 1.2 : i === 2 ? 1.2 : 2, c.slice(1, 5), .022, { cut: 520, cut2: 320, a: .8 }));
    [[0, 78], [.25, 81], [.5, 86], [1, 85], [1.25, 81], [1.5, 78], [2, 79], [2.25, 83], [2.5, 86], [3.75, 81], [4, 78], [4.25, 74], [4.5, 76], [5, 74], [5.5, 69], [6, 74]].forEach(([b, m], i) => bell(Z0 + bar(b), m, i > 12 ? .075 : .115, { ratio: 3, bright: 1.1, decay: 2.2 - (i > 12 ? .8 : 0), send: .8, pan: Math.sin(i * 1.3) * .3 }));
    flutter(Z0 + 2.4, 2.1, .05, 19, .6); thump(Z0 + 5.3, .16, 420, 210, 30, .5); pluck(Z0 + 5.32, 62, .08);
    [74, 78, 81, 86, 90].forEach((m, i) => pluck(Z0 + 7.72 + i * .055, m, .12, i * .2 - .4)); bell(Z0 + 8.36, 93, .10, { decay: 1.6, send: 1 }); flutter(Z0 + 8.0, 1.6, .09, 21, .7);
    for (let k = 0; k < 4; k++) heart(Z0 + 9.6 + k * 1.5, .24 - k * .045); inhale(Z0 + 10.6, 1.7, .12); exhale(Z0 + 12.7, 2.9, .22); note(Z0 + 9.4, 5.8, hz(26), SINE, .12, { a: 1.5, r: 2.4, send: .15 });
    yield .95;
  }
  yield* (set ? living() : breaking());

  /* The room it all happens in, then an even finish. */
  const wet = (out, tunes, passes) => {
    const lines = tunes.map(d => ({ b: new Float32Array(Math.round((d * sr) / 44100)), i: 0, f: 0 })), ap = passes.map(d => ({ b: new Float32Array(Math.round((d * sr) / 44100)), i: 0 }));
    for (let n = 0; n < LEN; n++) { let y = 0; const x = S[n] * .055; for (const c of lines) { const v = c.b[c.i]; c.f = v * .72 + c.f * .28; c.b[c.i] = x + c.f * .885; if (++c.i >= c.b.length) c.i = 0; y += v; } for (const p of ap) { const v = p.b[p.i], z = v - y * .5; p.b[p.i] = y + v * .5; if (++p.i >= p.b.length) p.i = 0; y = z; } out[n] += y * 1.6; }
  };
  wet(L, [1557, 1617, 1491, 1422, 1277], [225, 556]); yield .97; wet(R, [1580, 1640, 1514, 1445, 1300], [248, 579]); yield .98;
  const drive = set ? 1.5 : 1.15; let dl = 0, dr = 0, xl = 0, xr = 0;
  for (let i = 0; i < LEN; i++) { const a = L[i], b = R[i]; dl = a - xl + .9985 * dl; dr = b - xr + .9985 * dr; xl = a; xr = b; const end = Math.min(1, (LEN - i) / (sr * 2)); L[i] = Math.tanh(dl * drive) * .92 * end; R[i] = Math.tanh(dr * drive) * .92 * end; }
  return { L, R, sr };
}
