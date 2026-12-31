/* ============================ 1. SOMETHING IN THE WALL: THE RULES ============================
   One player is the Thing, loose inside the wall, stealing what hangs on it. The other holds the hammer.
   Rules only: no page, no drawing, no sound, no network. Same seed and same presses, same game, so computer players can
   test it. Space: the wall is 1 high, x right, y up, 0,0 in the middle.
   bumps() is everything the wall gives away. It never says which bump is the Thing, and the hunter must never be told. */
const WG = {
  STEP: 1 / 60, SECS: 75, COUNT: 5.4, SHOW: 3.4, ROUNDS: 4, HITS: 4, HOLES: 8, THINGS: 7,
  creep: 0.20, run: 0.60, reach: 0.20,                     // the Thing: silent below creep, at full tilt it shows. How far its arm goes
  strain: 0.75, quick: 0.30, out: 0.20, pull: 0.40,         // pushing through plaster, through an open hole, arm out, arm back
  flee: 2.4, fakes: 2, fakeWait: 5, fakeFor: 0.95,         // SHOW: seconds the words stay up before a round, of COUNT. flee: seconds safe after a blow, false knocks held, seconds for a new one, how long one lasts
  aim: 1.15, wind: 0.16, charge: 0.75, fall: 0.085,         // the hammer: how fast it travels, shortest and longest swing
  rest: 0.32, stuck: 1.2, gone: 3.5,                      // after a hit, after a miss, after the Thing takes it
  small: 0.078, big: 0.118, hear: 0.42,                    // blow sizes, and how far listening carries
  open: 5.5, heal: 0.020                                   // a hole stays open this long, then closes this fast
};
/* Every match is in a new room, and every room after the first bends one rule. A match is four rounds in one room, and the two swap sides after each. */
const WALL_NIGHTS = [
  { room: 0, name: 'The Long Hall', note: '' },
  { room: 1, name: 'The Endless Library', note: 'Rats. Not every bump is the Thing.', rats: 2 },
  { room: 4, name: 'Above the City', note: 'The lamp keeps failing.', dark: true },
  { room: 2, name: 'The Clockworks', note: 'False knocks come back twice as fast.', fakeWait: 2.5 },
  { room: 5, name: 'Nothing But Sky', note: 'One treasure is worth three.', prize: true },
  { room: 3, name: 'The Crystal Deep', note: 'Rats, and the lamp keeps failing.', rats: 1, dark: true }
];
const WALL_KINDS = [1, 2, 3, 4, 5, 6];                     // goblet, key, cog, crystal, heart, star
class WallGame {
  constructor({ aspect = 4 / 3, seed = 1, night = 0, calm = false } = {}) {
    this.seed = seed % 2147483646 + 1; this.calm = calm; this.events = []; this.t = 0; this.left = 0; this.night = night; this.score = [0, 0]; this.round = 0; this.thing = 1; this.paused = false;
    this.shape(aspect); this.lay(); this.mode = 'lobby'; this.mt = 0;
  }
  /* The first player hunts first. thing is the seat that hides. */
  get hunter() { return 1 - this.thing; }
  get N() { return WALL_NIGHTS[this.night % WALL_NIGHTS.length]; }
  shape(aspect) { const k = Math.max(1, 1.2 / aspect); this.aspect = aspect; this.hx = 0.5 * aspect * k; this.hy = 0.5 * k; this.bx = Math.min(1.05, this.hx - 0.135); this.by = this.hy * 0.60; }
  rnd() { this.seed = (this.seed * 48271 + 11) % 2147483647; return this.seed / 2147483647; }
  say(name, x = 0, v = 1) { this.events.push({ name, x, v }); }
  clampX(x, m = 0) { return Math.max(-this.bx + m, Math.min(this.bx - m, x)); }
  clampY(y, m = 0) { return Math.max(-this.by + m, Math.min(this.by - m, y)); }

  /* ---- setting up ---- */
  lay() {
    this.secs = WG.SECS; this.hits = 0; this.taken = 0; this.why = ''; this.shake = 0; this.dim = 1; this.flick = 0; this.fakes = WG.fakes; this.fakeT = 0; this.gain = [0, 0]; this.lastSec = 99;
    this.holes = Array.from({ length: WG.HOLES }, () => ({ x: 0, y: 0, r: 0, old: 0, t: 9, hold: 0, k: 0 })); this.chip = { x: 0, y: 0, t: 9, w: 0 };
    this.me = { x: this.clampX((this.rnd() - 0.5) * 1.2), y: this.clampY((this.rnd() < 0.5 ? -1 : 1) * 0.24), vx: 0, vy: 0, s: 'free', t: 0, show: 0, step: 0, face: 1, to: null };
    this.pad = { x: 0, y: 0, grab: false }; this.ham = { x: 0, y: 0, tx: 0, ty: 0, s: 'idle', t: 0, c: 0, lift: 0.35, a: 0, ear: 0, listen: false, held: false };
    this.ghosts = [];                                      // false knocks, and what scatters after a blow
    this.rats = Array.from({ length: this.N.rats || 0 }, () => ({ x: (this.rnd() - 0.5) * 2 * this.bx, y: (this.rnd() - 0.5) * 2 * this.by, tx: 0, ty: 0, t: 0, v: 0 }));
    this.items = []; const n = WG.THINGS + (this.hx > 0.8 ? 1 : 0), cols = Math.ceil(n / 2);                 // two loose rows, so nothing hangs on anything else
    for (let i = 0; i < n; i++) { const row = i < cols ? 0 : 1, c = row ? i - cols : i, m = row ? n - cols : cols, w = 2 * this.bx / m; this.items.push({ id: i, kind: WALL_KINDS[i % 6], x: -this.bx + w * (c + 0.5) + (this.rnd() - 0.5) * (w - 0.24) * 0.8, y: (row ? -1 : 1) * (0.135 + 0.055 * (this.rnd() - 0.2)), s: 'hang', worth: 1, sway: 0, sv: 0, near: 0 }); }
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.items[i].kind, this.items[j].kind] = [this.items[j].kind, this.items[i].kind]; }
    if (this.N.prize) this.items[Math.floor(this.rnd() * n)].worth = 3;
  }
  begin() { this.lay(); this.mode = 'count'; this.mt = 0; this.say('ready'); }
  /* Both are ready: the next round, or the next match. */
  next() {
    if (this.mode === 'lobby') { this.score = [0, 0]; this.round = 0; return this.begin(); }
    if (this.mode === 'over') { this.round++; this.thing = 1 - this.thing; return this.begin(); }
    if (this.mode === 'won') { this.night = (this.night + 1) % WALL_NIGHTS.length; this.score = [0, 0]; this.round = 0; this.thing = 1 - this.thing; return this.begin(); }
  }
  home() { this.mode = 'lobby'; this.score = [0, 0]; this.round = 0; this.lay(); this.mt = 0; }
  swapSeats() { if (this.mode === 'lobby') this.thing = 1 - this.thing; }

  /* ---- what the Thing can do ---- */
  crawl(x, y) { const m = Math.hypot(x, y); this.pad.x = m > 1 ? x / m : x || 0; this.pad.y = m > 1 ? y / m : y || 0; }
  grab(on) { this.pad.grab = !!on; }
  knock(x, y) {
    if (this.mode !== 'play' || this.fakes < 1 || !isFinite(x) || !isFinite(y)) return false;
    this.fakes--; this.ghosts.push({ kind: 'knock', x: this.clampX(x), y: this.clampY(y), t: 0, life: WG.fakeFor, ph: this.rnd() * 9 }); this.say('strain', x, 0.9); return true;
  }
  /* ---- what the hunter can do ---- */
  slide(dx, dy) { if (isFinite(dx) && isFinite(dy)) { this.ham.tx = this.clampX(this.ham.tx + dx); this.ham.ty = this.clampY(this.ham.ty + dy); } }
  swing(on) { const h = this.ham; h.held = !!on; if (this.mode !== 'play') return; if (on) { if (h.s === 'idle' && !h.listen) { h.s = 'wind'; h.t = 0; h.c = 0; } } }
  listen(on) { this.ham.listen = !!on; }

  /* ---- time ---- */
  tick(dt) { if (this.paused) { this.left = 0; return; } this.left = Math.min(this.left + dt, 0.25); while (this.left >= WG.STEP) { this.left -= WG.STEP; this.step(WG.STEP); } }
  step(dt) {
    this.t += dt; this.mt += dt; this.chip.t += dt; this.shake = Math.max(0, this.shake - dt * 3.4);
    for (const o of this.holes) if (o.r > 0) { o.t += dt; o.hold -= dt; if (o.hold <= 0) { const was = o.r; o.r -= WG.heal * dt * (this.mode === 'play' ? 1 : 14); if (was > 0.05 && o.r <= 0.05) this.say('close', o.x, 0.6); if (o.old > o.r) o.old = o.r; } if (o.r < 0.012) o.r = o.old = 0; }
    for (const i of this.items) { i.sv += (-i.sway * 60 - i.sv * 2.2) * dt; i.sway += i.sv * dt; if (i.s === 'back') { i.t += dt; if (i.t > 0.35) { i.s = 'hang'; i.sv += 5; } } }
    if (this.mode === 'count') { if (this.mt >= WG.COUNT) { this.mode = 'play'; this.mt = 0; this.say('go'); } const s = Math.ceil(WG.COUNT - this.mt); if (s < this.lastSec && s > 0 && s < 3) { this.lastSec = s; this.say('tick', 0, 0.8); } }
    if (this.mode === 'lobby') this.idle(dt);
    this.creature(dt); this.hammer(dt); this.others(dt);
    if (this.mode === 'play') this.clock(dt);
    let want = 1; if (this.mode === 'play') { if (this.secs < 10) want = 0.66 + 0.16 * Math.cos(this.secs * 6.283); if (this.N.dark) { const c = (this.t * 0.0833) % 1; if (c > 0.62) want = 0.10; } }
    this.dim += (want - this.dim) * (1 - Math.exp(-dt * 6));
  }
  clock(dt) {
    this.secs -= dt; const s = Math.ceil(this.secs); if (s < this.lastSec) { this.lastSec = s; if (s <= 10 && s > 0) this.say('tick', 0, 1 - s / 14); }
    this.fakeT += dt; if (this.fakes >= WG.fakes) this.fakeT = 0; else if (this.fakeT >= (this.N.fakeWait || WG.fakeWait)) { this.fakes++; this.fakeT = 0; }
    if (this.secs <= 0) this.finish('time');
  }
  /* Nobody is playing: something still moves in there. */
  idle(dt) { const a = this.t * 0.5; this.pad.x = Math.sin(a) * (Math.sin(this.t * 0.23) > 0 ? 0.9 : 0); this.pad.y = 0.5 * Math.cos(a * 1.7) * (Math.sin(this.t * 0.23) > 0 ? 1 : 0); }
  point(seat, n) { this.score[seat] += n; this.gain[seat] += n; }
  finish(why) {
    if (this.mode !== 'play') return; this.why = why; if (why === 'caught') this.point(this.hunter, 1); if (why === 'empty') this.point(this.thing, 1);
    this.mode = this.round >= WG.ROUNDS - 1 ? 'won' : 'over'; this.mt = 0; this.pad = { x: 0, y: 0, grab: false }; this.ham.s = 'idle'; this.ham.listen = this.ham.held = false; this.ghosts = []; for (const h of this.holes) h.hold = Math.min(h.hold, 0.5); this.say(this.mode === 'won' ? 'won' : why === 'caught' ? 'caught' : 'over');
  }
  get winner() { return this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1; }

  /* ---- the Thing ---- */
  holeAt(x, y, slack = 0) { let best = null, d0 = 9; for (const h of this.holes) { const d = Math.hypot(x - h.x, y - h.y); if (h.r > 0.045 && d < h.r + slack && d < d0) { d0 = d; best = h; } } return best; }
  /* What the arm would close on from here: the hammer if it is very near, else the nearest treasure. */
  inReach() {
    const m = this.me, h = this.ham; if (h.s !== 'gone' && Math.hypot(h.x - m.x, h.y - m.y) < 0.095) return { hammer: true, x: h.x, y: h.y };
    let best = null, d0 = WG.reach; for (const i of this.items) { const d = Math.hypot(i.x - m.x, i.y - m.y); if (i.s === 'hang' && d < d0) { d0 = d; best = i; } } return best;
  }
  smash(x, y, r, hold) {
    let h = this.holeAt(x, y, 0.03); if (h) { h.old = h.r; h.r = Math.min(0.17, Math.max(r, h.r + 0.012)); h.x += (x - h.x) * 0.5; h.y += (y - h.y) * 0.5; } else { h = this.holes.find(o => o.r <= 0) || this.holes.reduce((a, b) => (b.r < a.r ? b : a)); Object.assign(h, { x, y, r, old: 0, k: this.rnd() * 9 }); }
    h.t = 0; h.hold = hold; return h;
  }
  creature(dt) {
    const m = this.me, P = this.pad, on = this.mode === 'play', free = m.s === 'free' || m.s === 'hurt', top = WG.run * (m.s === 'hurt' ? 1.45 : 1) * (this.mode === 'lobby' ? 0.55 : 1), go = (on || this.mode === 'lobby') && free ? 1 : 0, ease = 1 - Math.exp(-dt * 11); m.t += dt;
    m.vx += (P.x * top * go - m.vx) * ease; m.vy += (P.y * top * go - m.vy) * ease; const x0 = m.x, y0 = m.y; m.x = this.clampX(m.x + m.vx * dt); m.y = this.clampY(m.y + m.vy * dt);
    const v = Math.hypot(m.x - x0, m.y - y0) / dt, loud = Math.max(0, Math.min(1, (v - WG.creep) / (WG.run - WG.creep))); m.v = v; if (Math.abs(m.vx) > 0.03) m.face = Math.sign(m.vx);
    let show = v > 0.03 ? 0.05 + 0.80 * loud : 0; if (m.s === 'strain') show = 0.30 + 0.70 * Math.min(1, m.t / m.need); if (m.s === 'out' || m.s === 'pull') show = 0.55; if (m.s === 'hurt') show = Math.max(show, 0.6);
    m.show += (show - m.show) * (1 - Math.exp(-dt * (show > m.show ? 12 : 5)));
    const was = Math.floor(m.step); m.step += v * dt * 9; if (Math.floor(m.step) > was && loud > 0.06 && on) this.say('scuttle', m.x, 0.25 + 0.75 * loud);
    if (m.s === 'hurt' && m.t > WG.flee) { m.s = 'free'; m.t = 0; } if (m.s === 'tired' && m.t > 0.22) { m.s = 'free'; m.t = 0; }
    if (!on) return;
    for (const i of this.items) i.near = 0;
    if (m.s === 'free') { if (P.grab && !m.spent) { const h = this.holeAt(m.x, m.y, 0.02); m.s = 'strain'; m.t = 0; m.need = (h ? WG.quick : WG.strain) * (this.secs < 15 ? 0.85 : 1); m.through = !!h; if (!h) this.say('strain', m.x, 0.9); } else if (!P.grab) m.spent = false; }
    else if (m.s === 'strain') {
      const to = this.inReach(); if (to && !to.hammer) to.near = Math.min(1, m.t / m.need);
      if (!P.grab) { m.s = 'tired'; m.t = 0; }                 // it let go: that was only a feint
      else if (m.t >= m.need) { const a = 0; m.to = to ? { x: to.x, y: to.y, hammer: !!to.hammer, item: to.hammer ? null : to } : { x: this.clampX(m.x + 0.10 * m.face), y: m.y + 0.03 + a, item: null }; this.smash(m.x, m.y, 0.088, 3.2); this.chip = { x: m.x, y: m.y, t: 0, w: 0.55 }; m.s = 'out'; m.t = 0; m.spent = true; this.say('burst', m.x); }
    } else if (m.s === 'out' && m.t >= WG.out) {
      const to = m.to; m.s = 'pull'; m.t = 0;
      if (to.hammer) { if (Math.hypot(this.ham.x - to.x, this.ham.y - to.y) < 0.12 && this.ham.s !== 'fall') { this.ham.s = 'gone'; this.ham.t = 0; to.has = true; this.say('snatch', m.x); } }
      else if (to.item && to.item.s === 'hang') { to.item.s = 'held'; to.has = true; this.say('grab', m.x); } else this.say('empty', m.x);
    } else if (m.s === 'pull' && m.t >= WG.pull) {
      const to = m.to; m.s = 'free'; m.t = 0; m.to = null; if (to.item && to.has) { to.item.s = 'gone'; this.taken++; this.point(this.thing, to.item.worth); this.say('steal', m.x, to.item.worth); if (!this.items.some(i => i.s !== 'gone')) this.finish('empty'); }
    }
  }
  /* Where the arm is: how far out, 0 to 1, and how closed the fingers are. */
  arm() {
    const m = this.me; if (m.s !== 'out' && m.s !== 'pull') return null; const u = m.s === 'out' ? Math.min(1, m.t / WG.out) : 1 - Math.max(0, m.t / WG.pull - 0.12) / 0.88, e = u * u * (3 - 2 * u);
    return { x: m.x, y: m.y, tx: m.to.x, ty: m.to.y, out: e, curl: m.s === 'out' ? 0.1 + 0.15 * u : 0.95, has: m.to.has ? (m.to.hammer ? 8 : m.to.item.kind) : 0 };
  }

  /* ---- the hammer ---- */
  hammer(dt) {
    const h = this.ham, on = this.mode === 'play'; h.t += dt; const slow = h.s === 'wind' ? 0.45 : h.ear > 0.3 ? 0.35 : h.s === 'rest' || h.s === 'stuck' ? 0.0 : 1, far = Math.hypot(h.tx - h.x, h.ty - h.y), go = Math.min(far, WG.aim * slow * dt * Math.min(1, 0.25 + far * 9));
    if (far > 1e-5) { h.x += (h.tx - h.x) / far * go; h.y += (h.ty - h.y) / far * go; }
    const ear = on && h.listen && h.s === 'idle' ? 1 : 0; h.ear += (ear - h.ear) * (1 - Math.exp(-dt * (ear ? 5 : 14)));
    if (h.s === 'wind') { h.c = Math.min(1, Math.max(0, (h.t - WG.wind) / (WG.charge - WG.wind))); h.lift = 0.35 + 0.60 * Math.min(1, h.t / 0.4); h.a = 0.5 * Math.min(1, h.t / 0.4); if (!h.held && h.t >= WG.wind) { h.s = 'fall'; h.t = 0; h.from = h.lift; h.tx = h.x; h.ty = h.y; } }
    else if (h.s === 'fall') { const u = Math.min(1, h.t / WG.fall); h.lift = h.from * (1 - u * u); h.a *= 1 - u; if (u >= 1) this.land(); }
    else if (h.s === 'rest' || h.s === 'stuck') { h.lift = h.s === 'stuck' && h.t < WG.stuck * 0.75 ? 0.02 : h.lift + (0.3 - h.lift) * dt * 6; h.a = h.s === 'stuck' ? 0.12 * Math.sin(h.t * 34) * (h.t > 0.25 && h.t < WG.stuck * 0.75 ? 1 : 0) : 0; if (h.t > (h.s === 'rest' ? WG.rest : WG.stuck + 0.3 * h.c)) { h.s = 'idle'; h.t = 0; h.tx = h.x; h.ty = h.y; } }
    else if (h.s === 'gone') { if (h.t > WG.gone) { h.s = 'idle'; h.t = 0; h.x = h.tx = 0; h.y = h.ty = -this.by; this.say('back', 0); } }
    else { h.lift += (0.35 - h.lift) * (1 - Math.exp(-dt * 9)); h.a += -h.a * (1 - Math.exp(-dt * 9)); h.c = 0; }
  }
  land() {
    const h = this.ham, m = this.me, r = WG.small + (WG.big - WG.small) * h.c, seg = this.arm(); let near = Math.hypot(m.x - h.x, m.y - h.y) - 0.030;
    if (seg) for (let k = 1; k <= 4; k++) near = Math.min(near, Math.hypot(m.x + (seg.tx - m.x) * seg.out * k / 4 - h.x, m.y + (seg.ty - m.y) * seg.out * k / 4 - h.y) - 0.015);
    this.smash(h.x, h.y, r, WG.open); this.chip = { x: h.x, y: h.y, t: 0, w: 0.75 + 0.55 * h.c }; if (!this.calm) this.shake = 0.5 + 0.5 * h.c; this.say('hit', h.x, 0.6 + 0.4 * h.c);
    for (const i of this.items) if (i.s === 'hang') { const d = Math.hypot(i.x - h.x, i.y - h.y); if (d < 0.35) i.sv += (i.x > h.x ? 1 : -1) * 4 * (0.35 - d) / 0.35; }
    h.t = 0; if (near < r && m.s !== 'hurt') { h.s = 'rest'; this.wound(); } else { h.s = 'stuck'; this.say('miss', h.x, 0.5); }
    this.ghosts = this.ghosts.filter(g => !(g.kind === 'knock' && Math.hypot(g.x - h.x, g.y - h.y) < r + 0.03));
  }
  wound() {
    const m = this.me, i = m.to && m.to.item; if (i && i.s === 'held') { i.s = 'back'; i.t = 0; } if (m.to && m.to.hammer && m.to.has) this.ham.s = 'rest';
    this.hits++; this.point(this.hunter, 1); m.s = 'hurt'; m.t = 0; m.to = null; m.spent = true; this.say('hurt', m.x);
    const a0 = this.rnd() * 6.283; for (let k = 0; k < 3; k++) { const a = a0 + k * 2.09 + this.rnd() * 0.8; this.ghosts.push({ kind: 'run', x: m.x, y: m.y, vx: Math.cos(a) * 0.72, vy: Math.sin(a) * 0.55, t: 0, life: 0.9 + this.rnd() * 0.5, ph: this.rnd() * 9 }); }
    if (this.hits >= WG.HITS) this.finish('caught');
  }
  /* False knocks, things that scatter, and rats. */
  others(dt) {
    for (const g of this.ghosts) { g.t += dt; if (g.kind === 'run') { g.x += g.vx * dt; g.y += g.vy * dt; if (Math.abs(g.x) > this.bx) g.vx *= -1; if (Math.abs(g.y) > this.by) g.vy *= -1; } } this.ghosts = this.ghosts.filter(g => g.t < g.life);
    if (this.mode === 'play' || this.mode === 'lobby') for (const r of this.rats) { r.t -= dt; if (r.t <= 0) { r.t = 1.2 + this.rnd() * 3.4; const run = this.rnd() < 0.6; r.tx = run ? (this.rnd() - 0.5) * 2 * this.bx : r.x; r.ty = run ? (this.rnd() - 0.5) * 2 * this.by : r.y; } const d = Math.hypot(r.tx - r.x, r.ty - r.y), v = Math.min(0.5, d * 4); if (d > 0.01) { r.x += (r.tx - r.x) / d * v * dt; r.y += (r.ty - r.y) / d * v * dt; } r.v = v; const w = Math.floor(r.step || 0); r.step = (r.step || 0) + v * dt * 11; if (Math.floor(r.step) > w && v > 0.15 && this.mode === 'play') this.say('scuttle', r.x, 0.45); }
  }

  /* ---- what the wall gives away: x, y, how high 0 to 1, how wide, how cracked 0 to 1 ---- */
  bumps() {
    const out = [], m = this.me; if (m.show > 0.03) out.push({ x: m.x, y: m.y, a: m.show, r: 0.062, c: m.s === 'strain' && !m.through ? Math.min(1, m.t / m.need) : 0, ph: m.step });
    for (const g of this.ghosts) { const u = g.t / g.life; out.push(g.kind === 'knock' ? { x: g.x, y: g.y, a: Math.min(1, u * 9) * (0.30 + 0.70 * u) * Math.min(1, (1 - u) * 9), r: 0.062, c: u * Math.min(1, (1 - u) * 9), ph: g.ph } : { x: g.x, y: g.y, a: 0.8 * (1 - u), r: 0.058, c: 0, ph: g.t * 6 }); }
    for (const r of this.rats) if (r.v > 0.04) out.push({ x: r.x, y: r.y, a: 0.10 + 0.55 * Math.min(1, r.v / 0.5), r: 0.050, c: 0, ph: (r.step || 0) });
    return out.slice(0, 8);
  }
  /* How strongly the heart is heard where the hammer rests. Only while listening, and only the hunter's phone is told. */
  heart() { const h = this.ham; if (h.ear < 0.4 || this.mode !== 'play') return 0; return Math.max(0, 1 - Math.hypot(this.me.x - h.x, this.me.y - h.y) / WG.hear) * h.ear; }

  /* ---- what each phone may know ---- */
  viewFor(seat) {
    const r = v => Math.round(v * 1000) / 1000, h = this.ham, m = this.me, v = { mode: this.mode, role: seat === this.thing ? 'thing' : 'hunter', round: this.round, score: this.score, gain: this.gain, secs: Math.max(0, Math.ceil(this.secs)), hits: this.hits, left: this.items.filter(i => i.s !== 'gone').length, paused: this.paused, why: this.why, night: this.night, count: this.mode === 'count' ? Math.max(0, Math.ceil(WG.COUNT - this.mt)) : 0 };
    if (v.role === 'hunter') { v.ham = h.s; v.wait = h.s === 'stuck' ? r(1 - h.t / (WG.stuck + 0.3 * h.c)) : h.s === 'gone' ? r(1 - h.t / WG.gone) : 0; v.heart = r(this.heart()); v.c = r(h.c); return v; }
    v.box = [r(this.bx), r(this.by), r(this.hx), r(this.hy)]; v.me = [r(m.x), r(m.y), m.s, r(m.s === 'strain' ? m.t / m.need : m.s === 'hurt' ? 1 - m.t / WG.flee : 0), r(m.v || 0)]; v.mark = [r(h.x), r(h.y), h.s, r(h.ear)]; v.fakes = this.fakes; v.fakeT = r(this.fakeT / (this.N.fakeWait || WG.fakeWait));
    v.items = this.items.filter(i => i.s === 'hang' || i.s === 'back').map(i => [r(i.x), r(i.y), i.kind, i.worth]); v.holes = this.holes.filter(o => o.r > 0.03).map(o => [r(o.x), r(o.y), r(o.r)]); const to = m.s === 'free' ? this.inReach() : null; v.can = to ? (to.hammer ? 2 : 1) : 0; if (to) v.to = [r(to.x), r(to.y)];
    return v;
  }
}

/* ---- computer players: they press the same things people do. skill runs 0 to 1 ---- */
class ThingBot {
  constructor(G, skill = 0.5, seed = 5) { this.G = G; this.k = skill; this.seed = seed; this.wait = 0.5; this.goal = null; }
  rnd() { this.seed = (this.seed * 48271 + 11) % 2147483647; return this.seed / 2147483647; }
  step(dt) {
    const G = this.G, m = G.me, h = G.ham, k = this.k; if (G.mode !== 'play') { G.crawl(0, 0); G.grab(false); this.goal = null; return; }
    if (m.s === 'out' || m.s === 'pull') { this.goal = null; this.wait = 0.2 + 0.7 * this.rnd() * (1.2 - k); this.scare = 0.35 + 0.5 * k; G.grab(false); return; }
    const near = Math.hypot(h.x - m.x, h.y - m.y), busy = h.s === 'stuck' || h.s === 'gone';
    if (m.s === 'strain') { if (near < 0.17 && !busy && this.rnd() < dt * (3 + 9 * k) * (m.t / m.need < 0.75 ? 1 : 0.2)) { G.grab(false); this.goal = null; this.scare = 0.7; this.wait = 0.3; } return; }
    if (near < 0.15 && h.ear > 0.5 && this.rnd() < dt * (1 + 6 * k)) { this.goal = null; this.scare = 0.6; }      // it is being listened to
    if (m.s === 'hurt') { const a = Math.atan2(m.y - h.y, m.x - h.x) + 0.6 * Math.sin(G.t * 3); G.crawl(Math.cos(a), Math.sin(a) * 0.8); G.grab(false); this.goal = null; return; }
    this.wait -= dt; if (this.scare > 0) { this.scare -= dt; const a = Math.atan2(m.y - h.y, m.x - h.x) + (this.turn || 0), s = this.scare > 0.25 || k < 0.4 ? 1 : 0.32; let cx = Math.cos(a), cy = Math.sin(a); if (Math.abs(m.x) > G.bx * 0.9 && cx * m.x > 0) cx = -cx; if (Math.abs(m.y) > G.by * 0.85 && cy * m.y > 0) cy = -cy; G.crawl(cx * s, cy * s); return; } this.turn = (this.rnd() - 0.5) * 2; if (this.wait > 0 && !busy) { G.crawl(0, 0); return; }
    if (!this.goal || this.goal.s !== 'hang') { let best = null, w0 = -9; for (const i of G.items) { if (i.s !== 'hang') continue; const w = 0.9 * k * Math.min(0.8, Math.hypot(i.x - h.x, i.y - h.y)) - 0.5 * Math.hypot(i.x - m.x, i.y - m.y) + 0.35 * this.rnd() + (G.holeAt(i.x, i.y, 0.1) ? 0.3 * k : 0) + 0.2 * (i.worth - 1); if (w > w0) { w0 = w; best = i; } } this.goal = best; if (!best) return; const a = this.rnd() * 6.283; this.spot = { x: G.clampX(best.x + Math.cos(a) * 0.10), y: G.clampY(best.y + Math.sin(a) * 0.10) }; for (const o of G.holes) if (o.r > 0.06 && Math.hypot(o.x - best.x, o.y - best.y) < WG.reach - 0.02) this.spot = { x: o.x, y: o.y }; this.late = 0; }
    const dx = this.spot.x - m.x, dy = this.spot.y - m.y, d = Math.hypot(dx, dy); this.late += dt;
    if (d > 0.03) { const fast = busy || (Math.hypot(h.x - m.x, h.y - m.y) > 0.55 && this.rnd() > k * 0.4) || G.secs < 12 || k < 0.25, s = Math.min(1, d * 9) * (fast ? 1 : 0.32); G.crawl(dx / d * s, dy / d * s); return; }
    G.crawl(0, 0); const safe = busy || Math.hypot(h.x - this.goal.x, h.y - this.goal.y) > 0.24 + 0.16 * k; if (!safe && this.late < 5) { if (G.fakes > 0 && this.rnd() < dt * (0.4 + 1.6 * k)) this.trick(); return; } if (!safe) { this.goal = null; return; }
    if (G.fakes > 0 && !busy && this.rnd() < 0.10 + 0.75 * k) this.trick(); G.grab(true);
  }
  trick() { const G = this.G; let best = null, w0 = -9; for (const i of G.items) { if (i.s !== 'hang' || i === this.goal) continue; const w = Math.hypot(i.x - G.me.x, i.y - G.me.y) + 0.3 * this.rnd(); if (w > w0) { w0 = w; best = i; } } if (best) G.knock(best.x + 0.08 * (this.rnd() - 0.5), best.y - 0.08 * this.rnd()); }
}
class HunterBot {
  constructor(G, skill = 0.5, seed = 9) { this.G = G; this.k = skill; this.seed = seed; this.seen = []; this.mind = null; this.t = 0; this.calmT = 0; }
  rnd() { this.seed = (this.seed * 48271 + 11) % 2147483647; return this.seed / 2147483647; }
  go(x, y) { const h = this.G.ham; this.G.slide(x - h.tx, y - h.ty); }
  step(dt) {
    const G = this.G, h = G.ham; this.t += dt; if (G.mode !== 'play') { G.swing(false); G.listen(false); this.mind = null; this.seen = []; return; }
    /* It sees what the wall shows, late, and not the faint things. */
    const late = 0.60 - 0.22 * this.k; this.seen.push([this.t, G.dim < 0.3 ? G.bumps().filter(b => Math.hypot(b.x - h.x, b.y - h.y) < 0.25) : G.bumps()]); while (this.seen.length > 1 && this.seen[1][0] <= this.t - late) this.seen.shift(); const now = this.t - this.seen[0][0] >= late - 0.02 ? this.seen[0][1] : [];
    let best = null, w0 = 0.22 - 0.10 * this.k; for (const b of now) { if (b.a + b.c < 0.16 - 0.04 * this.k) continue; const w = b.a * 0.55 + b.c * 0.75 - 0.30 * Math.hypot(b.x - h.x, b.y - h.y) + (this.mind && Math.hypot(b.x - this.mind.x, b.y - this.mind.y) < 0.11 ? 0.18 : 0); if (w > w0) { w0 = w; best = b; } }
    const arm = G.arm(); if (arm && arm.out > 0.5) best = { x: arm.x, y: arm.y, a: 1, c: 1 };                  // an arm out of the wall is plain to see
    if (best) { const off = 0.045 * (1.1 - this.k), w = this.t * 1.7; this.mind = { x: best.x + off * Math.sin(w * 2.1), y: best.y + off * Math.cos(w * 1.3), c: best.c, t: this.t, a: best.a }; this.calmT = 0; G.listen(false); } else this.calmT += dt;
    if (h.s === 'wind') { if (h.t > 0.17) G.swing(false); return; } if (h.s !== 'idle') { G.swing(false); return; }
    if (this.mind && this.t - this.mind.t < 0.35) { this.go(this.mind.x, this.mind.y); const d = Math.hypot(h.x - this.mind.x, h.y - this.mind.y); if (d < 0.055 && (this.mind.c > 0.12 || (this.mind.a > 0.45 && this.rnd() < dt * 5))) G.swing(true); return; }
    if (this.calmT > 1.0) {                                                                                    // nothing to see: go and listen near what is left
      if (!this.post || this.t > this.post.till) { const L = G.items.filter(i => i.s === 'hang'); const i = L[Math.floor(this.rnd() * L.length)] || { x: 0, y: 0 }; this.post = { x: i.x * 0.85, y: i.y * 0.7, till: this.t + 2.2 }; } this.go(this.post.x, this.post.y); const at = Math.hypot(h.x - this.post.x, h.y - this.post.y) < 0.03; G.listen(at && this.k > 0.3); if (at && G.heart() > 0.80 && this.rnd() < dt * 2.2 * this.k) { G.listen(false); G.swing(true); }
    } else G.listen(false);
  }
}
