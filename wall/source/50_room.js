/* ============================ 5. SOMETHING IN THE WALL: WHO IS PLAYING ============================
   Sits between the phones and the rules: gives out the two seats, takes presses, tells each phone only what its player may
   know, and holds a seat for a phone that drops. No page and no network of its own, so tests run it as it is.
   way: 'two'  two phones.
        'swap' this screen has the hammer and one phone is the Thing; the two people trade places between rounds.
        'solo' one phone against the computer.   'here' this screen hunts, the computer hides. */
class WallRoom {
  constructor(G, { send = () => {}, skill = 0.45 } = {}) { this.G = G; this.send = send; this.skill = skill; this.seats = [null, null]; this.ready = [false, false]; this.way = 'two'; this.bots = []; this.sent = 0; this.why = ''; }
  seatOf(peer) { return this.seats.findIndex(s => s && s.peer === peer && s.on); }
  get phones() { return this.seats.filter(s => s && s.on).length; }
  /* Which seat a phone plays for: its own, except when phones and screen trade places. */
  plays(i) { return this.way === 'swap' ? this.G.thing : i; }
  get need() { return this.way === 'two' ? [0, 1] : this.way === 'here' ? [] : [this.seats[0] && this.seats[0].on ? 0 : 1]; }

  hello(peer, id) {
    id = String(id || peer).slice(0, 40); let i = this.seats.findIndex(s => s && s.id === id);
    if (i < 0) i = this.seats.findIndex(s => !s); if (i < 0) i = this.seats.findIndex(s => !s.on);
    if (i < 0) { this.send({ t: 'full' }, peer); return; }
    this.seats[i] = { id, peer, on: true }; if (this.G.paused && this.why && this.need.every(k => this.seats[k] && this.seats[k].on)) { this.G.paused = false; this.why = ''; }
    if (this.way === 'solo' && this.G.mode === 'lobby' && this.phones === 2) this.way = 'two'; this.tell(i);
  }
  gone(peer) {
    const i = this.seats.findIndex(s => s && s.peer === peer); if (i < 0) return; this.seats[i].on = false; this.ready[i] = false;
    if (this.G.mode === 'lobby') { this.seats[i] = null; if (this.way === 'solo') this.way = 'two'; } else if (this.need.includes(i) || this.way === 'two') { this.G.paused = true; this.why = `${SEAT[i]}'s phone dropped. Open the page on it again.`; }
  }
  /* A press from a phone. Anything odd is ignored. */
  hear(m, peer) {
    if (m.t === 'hi') return this.hello(peer, m.id); const i = this.seatOf(peer); if (i < 0) return this.send({ t: 'who' }, peer); const G = this.G, thing = this.plays(i) === G.thing, n = v => (typeof v === 'number' && isFinite(v) ? Math.max(-2, Math.min(2, v)) : 0);
    if (m.t === 'in') { if (G.paused) return; if (thing) { G.crawl(n(m.x), n(m.y)); G.grab(!!m.g); } else if (this.way !== 'swap') { if (m.x || m.y) G.slide(n(m.x), n(m.y)); if (!!m.l !== G.ham.listen) G.listen(!!m.l); if (!!m.g !== G.ham.held) G.swing(!!m.g); } }
    else if (m.t === 'knock') { if (thing && !G.paused) G.knock(n(m.x), n(m.y)); }
    else if (m.t === 'ready') this.press(i); else if (m.t === 'swap') { if (G.mode === 'lobby') { G.swapSeats(); this.ready = [false, false]; } }
    else if (m.t === 'solo') { if (G.mode === 'lobby' && this.phones === 1) { this.way = 'solo'; this.press(i); } }
    else if (m.t === 'pause') { if (G.mode === 'play') { G.paused = !G.paused; this.why = ''; if (G.paused) G.pauseBy = i; } } else if (m.t === 'home') { if (G.mode !== 'lobby') this.home(); }
  }
  home() { this.G.paused = false; this.why = ''; this.G.home(); this.ready = [false, false]; this.bots = []; this.way = 'two'; this.seats = this.seats.map(s => (s && s.on ? s : null)); }
  press(i) {
    const G = this.G; if (G.paused) { if (!this.why) G.paused = false; return; } if (G.mode === 'count' || G.mode === 'play' || (G.mode !== 'lobby' && G.mt < 1.2)) return;
    this.ready[i] = true; if (this.need.every(k => this.ready[k])) this.start();
  }
  /* This screen takes the hammer. With a phone in the room that phone hides; with none, the computer does. */
  huntHere() { const G = this.G; if (G.mode !== 'lobby') return; this.way = this.phones ? 'swap' : 'here'; this.start(); }
  start() {
    const G = this.G, solo = this.way === 'solo' || this.way === 'here'; this.ready = [false, false]; this.why = ''; if (this.way === 'here') { G.thing = 1; if (G.mode === 'over' || G.mode === 'won') G.thing = 0; }          // the computer always hides, and next() is about to swap
    G.next(); this.bots = solo ? [new ThingBot(G, this.skill, 5 + G.round), new HunterBot(G, this.skill, 9 + G.round)] : [];
  }
  /* Only the computer's own side presses anything. */
  think(dt) { if (!this.bots.length || this.G.paused) return; const me = this.way === 'here' ? 0 : this.need[0]; if (this.G.thing !== me) this.bots[0].step(dt); else this.bots[1].step(dt); }
  step(dt) { const G = this.G; if (G.paused) return; let left = Math.min(dt, 0.25) + (this.rest || 0); while (left >= WG.STEP) { left -= WG.STEP; this.think(WG.STEP); G.step(WG.STEP); } this.rest = left; }
  tell(i) {
    const s = this.seats[i]; if (!s || !s.on) return; const G = this.G, v = G.viewFor(this.plays(i)); v.t = 'v'; v.seat = i; v.way = this.way; v.ready = this.ready[i]; v.other = !!(this.seats[1 - i] && this.seats[1 - i].on); v.names = SEAT; v.for = this.plays(i); v.next = G.mode === 'lobby' ? v.role : this.way === 'swap' ? 'swap' : v.role === 'thing' ? 'hunter' : 'thing'; v.why2 = this.why; v.room = G.N.name; v.note = G.N.note; v.winner = G.winner; v.rounds = WG.ROUNDS; this.send(v, s.peer);
  }
  /* Twenty times a second in play, five when nothing moves. */
  news(dt) { this.sent += dt; if (this.sent < (this.G.mode === 'play' && !this.G.paused ? 0.05 : 0.2)) return; this.sent = 0; this.tell(0); this.tell(1); }
  view(more = {}) { const won = this.G.mode === 'won'; return wallView(this.G, { go: this.way === 'here' ? 'Tap the wall or press Space to go on' : this.way === 'swap' ? (won ? 'Press Again on the phone for the next room' : 'Trade places, then press Next on the phone') : this.way === 'solo' ? `Press ${won ? 'Again' : 'Next'} on your phone` : '', seats: this.seats.map(s => !!(s && s.on)), ready: this.ready, why: this.why, ...more }); }
}
