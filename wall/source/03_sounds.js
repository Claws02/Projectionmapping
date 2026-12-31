/* ============================ 0b. SOUND TOOLS ============================
   Every sound is made here from numbers, so there is no file to load. These two functions use nothing outside themselves
   and need no browser: tests and the film tool run them too. One lane each, except the music, which has two. */
function brkSounds(sr, more) {                              // more: the game's own sounds, made with the same tools
  const TAU = Math.PI * 2; let seed = 5; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const make = (secs, fn) => { const b = new Float32Array(Math.ceil(secs * sr)); fn(b); let top = 0; for (const v of b) top = Math.max(top, Math.abs(v)); const k = top > 0 ? 0.89 / top : 1, end = Math.min(b.length, Math.floor(sr * 0.02)); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k * 1.15) * 0.92 * Math.min(1, (b.length - i) / end); return b; };
  const tone = (b, t, f0, f1, g, d, o = {}) => { let p = o.ph || 0; const n = Math.min(b.length, Math.floor((t + 7 / d) * sr)); for (let i = Math.floor(t * sr); i < n; i++) { const s = i / sr - t; p += (f1 + (f0 - f1) * Math.exp(-s * (o.fall || 26))) / sr; b[i] += Math.sin(TAU * p + (o.fm || 0) * Math.sin(TAU * p * (o.ratio || 2.76)) * Math.exp(-s * d * 1.7)) * Math.exp(-s * d) * Math.min(1, s * (o.a || 1500)) * g; } };
  const dust = (b, t, g, d, lo, hi, o = {}) => { let p = 0, w = 0; const c1 = 1 - Math.exp(-TAU * hi / sr), c2 = 1 - Math.exp(-TAU * lo / sr), n = Math.min(b.length, Math.floor((t + 7 / d) * sr)); for (let i = Math.floor(t * sr); i < n; i++) { const s = i / sr - t; p += (rnd() * 2 - 1 - p) * c1; w += (p - w) * c2; b[i] += (p - w) * Math.exp(-s * d) * Math.min(1, s * (o.a || 3000)) * g; } };
  const rubble = (b, t, secs, n, g, o = {}) => { for (let k = 0; k < n; k++) { const u = Math.pow(rnd(), o.bend || 1.7), at = t + u * secs, v = g * (0.25 + 0.75 * rnd()) * (1 - u * 0.7); dust(b, at, v, 60 + 160 * rnd(), 300 + 900 * rnd(), 1800 + 5200 * rnd()); if (rnd() < 0.5) tone(b, at, 500 + 1500 * rnd(), 300 + 500 * rnd(), v * 0.35, 70 + 60 * rnd()); } };
  const bell = (b, t, m, g, d = 3.2) => tone(b, t, 440 * Math.pow(2, (m - 69) / 12), 440 * Math.pow(2, (m - 69) / 12), g, d, { fm: 1.3, ratio: 3.01 });
  const blow = k => make(1.15, b => { tone(b, 0, 190 - k * 12, 46 + k * 3, 1.0, 11, { fall: 38 }); dust(b, 0, 1.5, 34, 180, 5200); dust(b, 0.012, 0.8, 13, 90, 1400); rubble(b, 0.05, 0.85, 34, 0.42); });
  const S = {
    hit1: blow(0), hit2: blow(1), hit3: blow(2),
    cast: make(0.75, b => { for (let k = 0; k < 15; k++) { const t = 0.02 + k * 0.045; dust(b, t, 0.7, 120, 1400, 6000); tone(b, t, 900 + k * 22, 820 + k * 22, 0.25, 90); } tone(b, 0, 150, 240, 0.35, 3.5, { fall: 4, fm: 1.6, ratio: 2 }); }),
    grab: make(0.9, b => { dust(b, 0, 0.8, 70, 900, 7000); for (const [f, g] of [[1180, 0.5], [1873, 0.32], [2710, 0.2], [622, 0.4]]) tone(b, 0, f, f, g, 9); bell(b, 0.06, 86, 0.5, 5); }),
    empty: make(0.3, b => { dust(b, 0, 0.6, 60, 500, 3000); tone(b, 0, 420, 300, 0.5, 26); }),
    bank: make(1.5, b => { bell(b, 0, 74, 0.7, 4); bell(b, 0.09, 81, 0.7, 3.6); bell(b, 0.18, 86, 0.8, 3); bell(b, 0.18, 93, 0.25, 3.5); }),
    nope: make(0.3, b => { tone(b, 0, 210, 150, 0.8, 24); tone(b, 0.10, 170, 120, 0.7, 22); }),
    snap: make(0.9, b => { for (const t of [0, 0.13]) { dust(b, t, 1.3, 40, 350, 5200); tone(b, t, 320, 90, 0.9, 20); } tone(b, 0.2, 520, 120, 0.6, 7, { fall: 9, fm: 2.4, ratio: 1.41 }); }),
    bite: make(1.6, b => { tone(b, 0, 120, 36, 1.2, 5, { fall: 20 }); dust(b, 0, 1.3, 18, 80, 1800); tone(b, 0.05, 640, 95, 0.7, 5, { fall: 12, fm: 2.2, ratio: 1.5 }); rubble(b, 0.08, 0.9, 26, 0.34); }),
    close: make(0.35, b => { dust(b, 0, 0.7, 42, 200, 1500); tone(b, 0.01, 260, 170, 0.5, 30); dust(b, 0.09, 0.4, 60, 300, 2500); }),
    tick: make(0.16, b => { tone(b, 0, 1150, 960, 0.8, 42); tone(b, 0, 2300, 1900, 0.3, 60); }),
    fall: make(3.6, b => { tone(b, 0, 130, 27, 1.5, 1.9, { fall: 16 }); dust(b, 0, 1.6, 4.5, 50, 2600); dust(b, 0.02, 1.0, 12, 700, 9000); rubble(b, 0.04, 2.6, 190, 0.50, { bend: 1.4 }); for (let k = 0; k < 5; k++) tone(b, 0.15 + k * 0.19 + rnd() * 0.1, 120, 44, 0.45, 9); }),
    over: make(3.2, b => { [[0, 50], [0.55, 48], [1.1, 45], [1.1, 38]].forEach(([t, m]) => bell(b, t, m, 0.7, 1.7)); tone(b, 1.1, 80, 30, 0.9, 1.6); dust(b, 1.1, 0.6, 5, 60, 900); }),
    won: make(4.2, b => { [[0, 62], [0.16, 69], [0.32, 74], [0.48, 78], [0.64, 81], [0.96, 86], [0.96, 74], [0.96, 62], [1.28, 90], [1.6, 93]].forEach(([t, m]) => bell(b, t, m, 0.55, 1.5)); }),
    start: make(1.4, b => { bell(b, 0, 62, 0.6, 2.4); bell(b, 0.10, 69, 0.6, 2.4); bell(b, 0.20, 74, 0.7, 2.2); }),
    pause: make(0.35, b => { tone(b, 0, 620, 600, 0.6, 16); tone(b, 0.09, 470, 460, 0.6, 16); }),
    resume: make(0.35, b => { tone(b, 0, 470, 460, 0.6, 16); tone(b, 0.09, 620, 600, 0.6, 16); })
  };
  S.mend = Float32Array.from(S.fall.subarray(0, Math.floor(1.5 * sr))).reverse(); for (let i = 0; i < 400; i++) S.mend[S.mend.length - 1 - i] *= i / 400;
  if (more) Object.assign(S, more({ make, tone, dust, rubble, bell, rnd }));
  return S;
}
/* One loop of music for a room: eight bars at 100 beats a minute, and every note that runs past the end carries on at the start. */
function brkMusic(sr, room) {
  const TAU = Math.PI * 2, BEAT = 0.6, BAR = 2.4, N = Math.round(8 * BAR * sr), L = new Float32Array(N), R = new Float32Array(N); let seed = 11 + room; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const note = (t, dur, m, g, o = {}) => {                    // a: attack, r: release, d: decay, k: how bright, w: 0 sine 1 organ 2 saw
    const { a = 0.01, r = 0.2, d = 0, k = 1, w = 0, pan = 0, det = 0 } = o, i0 = Math.floor(t * sr), n = Math.floor((dur + r) * sr), gl = g * Math.cos((pan + 1) * Math.PI / 4), gr = g * Math.sin((pan + 1) * Math.PI / 4); let p = rnd(), q = rnd(); const f = hz(m) / sr;
    for (let i = 0; i < n; i++) { const s = i / sr; p += f; q += f * (1 + det); let e = Math.min(1, s / a) * (d ? Math.exp(-s * d) : 1); if (s > dur) e *= Math.max(0, 1 - (s - dur) / r); const v = x => w === 2 ? (Math.sin(TAU * x) + 0.5 * k * Math.sin(2 * TAU * x) + 0.33 * k * Math.sin(3 * TAU * x) + 0.22 * k * k * Math.sin(5 * TAU * x)) * 0.6 : w === 1 ? Math.sin(TAU * x) + 0.35 * k * Math.sin(TAU * 2 * x) + 0.12 * k * Math.sin(TAU * 3 * x) : Math.sin(TAU * x + k * Math.exp(-s * (d + 1) * 1.5) * Math.sin(TAU * x * 3.01)); const j = (i0 + i) % N; L[j] += v(p) * e * gl; R[j] += (det ? v(q) : v(p)) * e * gr; }
  };
  const puff = (t, g, d, lo, hi, pan = 0) => { let p = 0, w = 0; const c1 = 1 - Math.exp(-TAU * hi / sr), c2 = 1 - Math.exp(-TAU * lo / sr), i0 = Math.floor(t * sr), n = Math.floor(sr * 6 / d); for (let i = 0; i < n; i++) { p += (rnd() * 2 - 1 - p) * c1; w += (p - w) * c2; const v = (p - w) * Math.exp(-i / sr * d) * g, j = (i0 + i) % N; L[j] += v * (1 - pan) * 0.7; R[j] += v * (1 + pan) * 0.7; } };
  const thud = (t, g) => { let p = 0; const i0 = Math.floor(t * sr); for (let i = 0; i < sr * 0.4; i++) { const s = i / sr; p += (44 + 90 * Math.exp(-s * 30)) / sr; const v = Math.sin(TAU * p) * Math.exp(-s * 11) * g, j = (i0 + i) % N; L[j] += v; R[j] += v; } };
  const CH = [
    [[38, 53, 57, 62], [38, 53, 57, 62], [34, 53, 58, 62], [34, 53, 58, 65], [41, 53, 57, 60], [41, 55, 57, 60], [33, 52, 57, 61], [33, 52, 55, 61]],
    [[41, 57, 60, 64], [41, 57, 60, 64], [43, 55, 59, 62], [43, 57, 59, 62], [40, 55, 59, 64], [45, 55, 60, 64], [38, 53, 57, 60], [36, 52, 55, 62]],
    [[33, 52, 57, 60], [33, 52, 57, 60], [33, 53, 57, 60], [33, 53, 57, 62], [31, 50, 55, 59], [31, 50, 55, 59], [28, 52, 56, 59], [28, 52, 56, 62]],
    [[37, 56, 59, 64], [37, 56, 59, 64], [33, 56, 61, 64], [33, 56, 59, 64], [40, 56, 59, 63], [40, 56, 59, 66], [35, 54, 59, 63], [35, 54, 57, 63]],
    [[36, 55, 58, 63], [36, 55, 58, 63], [32, 55, 60, 63], [32, 55, 60, 63], [34, 53, 58, 62], [34, 53, 58, 65], [31, 50, 58, 62], [31, 53, 59, 62]],
    [[31, 54, 59, 62], [31, 54, 57, 62], [33, 55, 59, 61], [33, 57, 61, 64], [38, 54, 57, 61], [38, 54, 57, 64], [35, 54, 57, 62], [35, 54, 57, 66]]
  ][room];
  CH.forEach((c, b) => {
    const t = b * BAR; note(t, BAR - 0.1, c[0], room === 4 ? 0.10 : 0.16, { a: 0.08, r: 0.4, w: 1, k: 0.6 }); c.slice(1).forEach((m, i) => note(t, BAR, m, [0.030, 0.026, 0.020, 0.032, 0.026, 0.040][room], { a: 0.7, r: 1.0, w: 2, k: 0.7, pan: i * 0.6 - 0.6, det: 0.004 }));
    if (room === 0) for (let k = 0; k < 8; k++) note(t + k * BEAT / 2, 0.1, c[[1, 2, 3, 2, 1, 3, 2, 3][k]] + 12, 0.060, { d: 3.2, r: 1, k: 0.8, pan: Math.sin(k * 1.7) * 0.5 });
    if (room === 1) { for (let k = 0; k < 6; k++) note(t + k * BAR / 6, 0.1, c[[1, 3, 2, 3, 2, 3][k]] + 24, 0.045, { d: 3, r: 1, k: 1.4, pan: k % 2 ? 0.4 : -0.4 }); for (let k = 0; k < 4; k++) puff(t + k * BEAT, 0.10, 130, k % 2 ? 2200 : 3200, 8000, k % 2 ? 0.3 : -0.3); }
    if (room === 2) { for (let k = 0; k < 16; k++) puff(t + k * BEAT / 4, k % 4 ? 0.10 : 0.22, 90, 1800 + (k % 3) * 900, 9000, Math.sin(k) * 0.5); for (let k = 0; k < 8; k++) note(t + k * BEAT / 2, 0.12, c[0] + 12 * (k % 2), 0.11, { r: 0.08, w: 2, k: 0.9 }); thud(t, 0.32); thud(t + 2 * BEAT, 0.32); note(t + 1.5 * BEAT, 0.05, 88, 0.05, { d: 9, r: 0.4, k: 3 }); note(t + 3.5 * BEAT, 0.05, 83, 0.05, { d: 9, r: 0.4, k: 3, pan: 0.4 }); }
    if (room === 3) for (let k = 0; k < 7; k++) note(t + (k * 0.75 % 4) * BEAT, 0.1, c[1 + (k * 2 + b) % 3] + 24 + (k % 3 === 2 ? 12 : 0), 0.050, { d: 1.7, r: 2.4, k: 1.1, pan: Math.sin(k * 2.3 + b) * 0.8 });
    if (room === 4) { for (let k = 0; k < 8; k++) note(t + k * BEAT / 2, 0.16, c[0] + (k % 4 === 3 ? 12 : 0), 0.13, { r: 0.06, w: 2, k: 1.1 }); for (let k = 0; k < 4; k++) { thud(t + k * BEAT, 0.36); puff(t + (k + 0.5) * BEAT, 0.16, 45, 4000, 10000, 0.2); } for (let k = 0; k < 16; k++) note(t + k * BEAT / 4, 0.05, c[1 + (k * 3) % 3 + 0 * k] + (k % 8 > 4 ? 24 : 12) + [0, 0, 0, 0][k % 4], 0.030, { d: 7, r: 0.3, w: 2, k: 1.2, pan: Math.sin(k * 0.9) * 0.7 }); }
    if (room === 5) for (let k = 0; k < 8; k++) note(t + k * BEAT / 2, 0.1, c[1 + (k + (b % 2)) % 3] + (k > 3 ? 24 : 12), 0.050, { d: 1.5, r: 2.2, k: 0.9, pan: Math.sin(k * 0.8 + b) * 0.8 });
  });
  let top = 0; for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); for (let i = 0; i < N; i++) { L[i] *= 0.8 / top; R[i] *= 0.8 / top; }
  return { L, R, sr };
}
/* Which sound an event plays: name, loudness, and speed. */
const brkCue = e => ({ hit: ['hit' + (1 + Math.floor(Math.abs(e.x) * 97) % 3), 0.95 * e.v, 1.08 - 0.12 * e.v], bank: ['bank', 0.6, [1, 1.1225, 1.2599, 1.3348, 1.4983][Math.max(0, Math.min(4, e.v - 1))]], tick: ['tick', 0.25 + 0.4 * e.v, 1], close: ['close', 0.35, 1], cast: ['cast', 0.4, 1], grab: ['grab', 0.55, 1], nope: ['nope', 0.5, 1], empty: ['empty', 0.45, 1], mend: ['mend', 0.6, 1], pause: ['pause', 0.4, 1], resume: ['resume', 0.4, 1], start: ['start', 0.5, 1], won: ['won', 0.7, 1] })[e.name] || [e.name, 0.9, 1];
