/* ============================ 4. SOMETHING IN THE WALL: THE LINK ============================
   Joins the phones to the big screen. The two meet through public matchmaking relays, then talk straight to each other
   (WebRTC, by Trystero, the same way CLAWGames does). Phones that can't reach the screen directly go through CLAW's own
   Cloudflare relay. Everything here is small messages; the rules only ever run on the big screen. */
const LINK_APP = 'claw-something-in-the-wall', CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';                       // no 0 O 1 I L: they get read out wrong
const LINK_RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://purplerelay.com', 'wss://nostr.data.haus', 'wss://relay.binaryrobot.com', 'wss://nostr-01.yakihonne.com', 'wss://nostr.sathoarder.com'];
const LINK_TURN = 'https://claw-turn.calebtlawson.workers.dev/ice?game=claw-games';                               // an address, not a key: it hands out passes for a few hours
const PAGE_URL = 'https://claws02.github.io/Projectionmapping/wall/';
const makeCode = () => { const b = new Uint32Array(4); crypto.getRandomValues(b); return [...b].map(n => CODE_ABC[n % CODE_ABC.length]).join(''); };
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
const goodCode = s => s.length === 4 && [...s].every(c => CODE_ABC.includes(c));
async function iceServers() {
  const plain = [{ urls: ['stun:stun.l.google.com:19302', 'stun:global.stun.twilio.com:3478'] }];
  try { const c = new AbortController(), late = setTimeout(() => c.abort(), 4000), r = await (await fetch(LINK_TURN, { signal: c.signal, cache: 'no-store' })).json(); clearTimeout(late); const more = r && r.relay === 'on' && Array.isArray(r.iceServers) ? r.iceServers.map(s => ({ ...s, urls: [].concat(s.urls || []).filter(u => /^(stun|turns?):/.test(u) && !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length) : []; return plain.concat(more); } catch { return plain; }
}
/* Tabs of one browser, no network: for tests, and ?net=local. */
function tabRoom(id) {
  const me = 'tab-' + Math.random().toString(36).slice(2, 10), ch = new BroadcastChannel('wall:' + id), seen = new Set(), room = { onPeerJoin: null, onPeerLeave: null, get: null }, post = (k, d, to) => ch.postMessage({ from: me, k, d, to });
  ch.onmessage = e => { const m = e.data; if (!m || m.from === me || (m.to && m.to !== me)) return; if (m.k === 'bye') { if (seen.delete(m.from) && room.onPeerLeave) room.onPeerLeave(m.from); return; } if (!seen.has(m.from)) { seen.add(m.from); post('hey', 0, m.from); if (room.onPeerJoin) room.onPeerJoin(m.from); } if (m.k === 'msg' && room.get) room.get(m.d, m.from); };
  setTimeout(() => post('hey'), 0); return { selfId: me, room, send: (d, to) => post('msg', d, to), leave: () => { post('bye'); ch.close(); } };
}
class Link {
  constructor() { this.on = { join() {}, leave() {}, msg() {}, trouble() {} }; this.peers = new Set(); this.net = null; }
  async open(code, local = false) {
    this.code = code; const id = LINK_APP + '-' + code; let net;
    if (local) net = tabRoom(id); else {
      const url = URL.createObjectURL(new Blob([document.getElementById('lib-link').textContent], { type: 'text/javascript' })), lib = await import(url), rtc = await iceServers();
      const room = lib.joinRoom({ appId: LINK_APP, password: 'wall-' + code, rtcConfig: { iceServers: rtc }, relayConfig: { urls: LINK_RELAYS } }, id, { onJoinError: e => this.on.trouble(e) }), act = room.makeAction('w'), box = { onPeerJoin: null, onPeerLeave: null, get: null };
      act.onMessage = (d, c) => box.get && box.get(d, c && c.peerId); room.onPeerJoin = p => box.onPeerJoin && box.onPeerJoin(p); room.onPeerLeave = p => box.onPeerLeave && box.onPeerLeave(p);
      net = { selfId: lib.selfId, room: box, send: (d, to) => { try { const r = act.send(d, to ? { target: to } : undefined); if (r && r.catch) r.catch(() => {}); } catch { /* that phone has gone, and leave() will say so */ } }, leave: () => room.leave(), open: () => { try { return Object.values(lib.getRelaySockets() || {}).filter(s => s && s.readyState === 1).length; } catch { return -1; } } };
    }
    net.room.onPeerJoin = p => { this.peers.add(p); this.on.join(p); }; net.room.onPeerLeave = p => { this.peers.delete(p); this.on.leave(p); }; net.room.get = (d, p) => { if (d && typeof d === 'object' && typeof d.t === 'string') this.on.msg(d, p); }; this.net = net; return this;
  }
  send(d, to) { if (this.net) this.net.send(d, to); }
  /* How many matchmaking relays answer. -1 when it can't be told. */
  relays() { return this.net && this.net.open ? this.net.open() : -1; }
  close() { if (this.net) { try { this.net.leave(); } catch { /* already gone */ } this.net = null; } }
}
