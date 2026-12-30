// How heavy is each design against the others? Draws every one at 1024x768 with the studio's own renderer.
// Here it runs on the processor, so read the "times the middle design" column. Frame rates only mean something on the real graphics card.
// xvfb-run -a node bench.js [key ...]     FRAMES=12 for steadier numbers
const H = require('./harness'), N = +process.env.FRAMES || 6;
const w = H.open({ storage: {} }), S = w.__um361x, gl = S.R.gl, only = process.argv.slice(2), rows = [];
S.R.canvas.width = 1024; S.R.canvas.height = 768;

const L = S.doc.layers[0], one = new Uint8Array(4);
Object.assign(L, { points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], source: 'shader', glsl: null, speed: 0 });
const pic = () => ({ aspect: '4:3', black: false, layers: [L], fade: null, blackout: false, pattern: false, laser: null });
const frame = t => { L.clock = { t: 0, p: t }; const a = performance.now(); S.R.draw(pic(), 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return performance.now() - a; };
for (const k of Object.keys(S.D)) {
  if (only.length && !only.includes(k)) continue;
  const d = S.D[k]; Object.assign(L, { preset: k, color: d.colors[0], color2: d.colors[1], color3: d.colors[2], scale: d.scale });
  S.R.test(d.code); frame(1); const ms = []; for (let i = 0; i < N; i++) ms.push(frame(3 + i * 1.7)); ms.sort((a, b) => a - b);
  rows.push([k, ms[N >> 1], ms[0], ms[N - 1]]);
}
rows.sort((a, b) => a[1] - b[1]); const mid = rows[rows.length >> 1][1];
console.log('design'.padEnd(14), 'ms'.padStart(8), 'fastest'.padStart(8), 'slowest'.padStart(8), 'x middle'.padStart(9));
for (const [k, m, a, b] of rows) console.log(k.padEnd(14), m.toFixed(1).padStart(8), a.toFixed(1).padStart(8), b.toFixed(1).padStart(8), (m / mid).toFixed(1).padStart(9));
process.exit(0);
