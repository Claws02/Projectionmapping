// 3D environments: the contract, every pixel finite and in range, every control does something, both windows agree.
// Needs a display: xvfb-run -a node t8.js   Add a key (node t8.js vault) to check one environment.
const H = require('./harness'), fs = require('fs'), vm = require('vm'), { createCanvas } = require('gl');
const dir = __dirname + '/../source/';
const src = fs.readdirSync(dir).filter(f => /^03_.*\.js$/.test(f)).sort().map(f => fs.readFileSync(dir + f, 'utf8')).join('\n');
const { PRELUDE, D } = vm.runInNewContext(src + '\n;({ PRELUDE, D })');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) { pass++; if (process.env.V) console.log('ok  ', m, x); } else { fail++; console.log('FAIL', m, x); } };
const keys = process.argv[2] ? [process.argv[2]] : Object.keys(D).filter(k => D[k].cat === 'env');

const W = 256, Ht = 192, gl = createCanvas(W, Ht).getContext('webgl2');
const VERT = '#version 300 es\nin vec2 a_pos; out vec2 v_canvasPos; out vec2 v_uv; void main(){ v_canvasPos=a_pos; v_uv=a_pos; gl_Position=vec4(a_pos.x*2.-1.,1.-a_pos.y*2.,0.,1.); }';
function build(code, main) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, PRELUDE + code + main]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.bindAttribLocation(p, 0, 'a_pos'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function draw(p, d, o = {}) {
  const u = { u_isMesh: 1, u_opacity: 1, u_cal: [0, 1, 1], u_aspect: 4 / 3, u_time: 7.3, u_speed: 1, u_scale: d.scale, u_bass: 0, u_mid: 0, u_high: 0, u_beat: 0, u_level: 0, u_spectrum: new Array(32).fill(0), u_color: hex(d.colors[0]), u_color2: hex(d.colors[1]), u_color3: hex(d.colors[2]), ...o };
  gl.useProgram(p); gl.viewport(0, 0, W, Ht);
  for (const [k, v] of Object.entries(u)) { const l = gl.getUniformLocation(p, k === 'u_spectrum' ? 'u_spectrum[0]' : k); if (!l) continue; if (k === 'u_spectrum') gl.uniform1fv(l, new Float32Array(v)); else if (Array.isArray(v)) gl.uniform3fv(l, v); else gl.uniform1f(l, v); }
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const px = new Uint8Array(W * Ht * 4); gl.readPixels(0, 0, W, Ht, gl.RGBA, gl.UNSIGNED_BYTE, px); return px;
}
const SHOW = 'void main(){ fragColor=vec4(design(v_uv),1.); }';
// red: not a number or infinite. green: outside 0..1.
const FAULT = 'void main(){ vec3 c=design(v_uv); bool bad=any(isnan(c))||any(isinf(c)); fragColor=vec4(bad?1.:0.,!bad&&(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.))))?1.:0.,0.,1.); }';
const loud = v => ({ u_bass: v, u_mid: v, u_high: v, u_beat: v, u_level: v, u_spectrum: new Array(32).fill(Math.min(v, 1.2)) });
const moved = (a, b, by = 6) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > by || Math.abs(a[i + 1] - b[i + 1]) > by || Math.abs(a[i + 2] - b[i + 2]) > by) n++; return n * 400 / a.length; };

(async () => {
  for (const k of keys) {
    const d = D[k], bare = d.code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    ok(/\bvec3\s+design\s*\(\s*vec2\s+\w+\s*\)/.test(bare), k + ' has vec3 design(vec2 uv)');
    for (const [re, what] of [[/#version/, '#version'], [/\bvoid\s+main\s*\(/, 'its own main()'], [/\buniform\b/, 'a uniform of its own'], [/\btexture\w*\s*\(/, 'a texture read'], [/\bprecision\b/, 'a precision line'], [/\b(in|out)\s+vec\d\s+v_/, 'an in or out']]) ok(!re.test(bare), `${k} has no ${what}`);
    ok(d.code.length < 60000, k + ' fits the 60,000 characters a project can store', d.code.length);
    const steps = +(/STEPS\s*=\s*(\d+)/.exec(bare) || [])[1]; ok(!steps || steps <= 64, k + ' takes 64 steps or fewer', steps);
    let show, fault; try { show = build(d.code, SHOW); fault = build(d.code, FAULT); ok(true, k + ' compiles'); } catch (e) { ok(false, k + ' compiles', e.message.slice(0, 600)); continue; }

    let nan = 0, over = 0, frames = 0;
    const cases = [];
    for (const t of [0, 0.013, 7.3, 61.7, 999.9, 7200.4]) for (const v of [0, 1, 4.5]) cases.push({ u_time: t, ...loud(v) });
    for (const a of [0.05, 0.5, 1, 1.78, 4, 20]) cases.push({ u_aspect: a, ...loud(0.6) });
    for (const s of [0.2, 0.5, 2, 4]) cases.push({ u_scale: s }, { u_scale: s, u_aspect: 2.2, u_time: 33 });
    cases.push({ u_color: [0, 0, 0], u_color2: [0, 0, 0], u_color3: [0, 0, 0] }, { u_color: [1, 1, 1], u_color2: [1, 1, 1], u_color3: [1, 1, 1], ...loud(4.5) });
    for (const c of cases) { const p = draw(fault, d, c); frames++; for (let i = 0; i < p.length; i += 4) { if (p[i]) nan++; if (p[i + 1]) over++; } }
    ok(!nan, `${k}: every pixel is a real number in ${frames} frames`, nan); ok(!over, `${k}: colour stays within 0 to 1`, over);

    const base = draw(show, d), report = [];
    const lift = { u_time: 9.1, u_scale: d.scale * 1.4, u_aspect: 1.9, u_color: [1, 0.2, 0.2], u_color2: [0.2, 1, 0.3], u_color3: [0.6, 0.1, 0.5], u_bass: 1, u_mid: 1, u_high: 1, u_beat: 1, u_level: 1, u_spectrum: new Array(32).fill(1) };
    for (const [u, v] of Object.entries(lift)) { const m = moved(base, draw(show, d, { [u]: v })); report.push(`${u} ${m.toFixed(1)}%`); ok(m > (u === 'u_high' ? 0.02 : 0.5), `${k} answers ${u}`, m); }
    console.log(k + ', share of the picture each control changes: ' + report.join(', '));
    const full = draw(show, d, loud(1)); let dark = 0, white = 0, rim = 0;
    for (let i = 0; i < full.length; i += 4) { const x = (i / 4) % W, y = Math.floor(i / 4 / W), m = Math.max(base[i], base[i + 1], base[i + 2]); if (m < 8) dark++; if (Math.min(full[i], full[i + 1], full[i + 2]) > 250) white++; if (!x || !y || x === W - 1 || y === Ht - 1) rim = Math.max(rim, full[i], full[i + 1], full[i + 2]); }
    ok(dark / (W * Ht) < 0.25, k + ': less than a quarter is crushed to black when quiet', dark / (W * Ht)); ok(white / (W * Ht) < 0.02, k + ': under 2% burns out to white at full volume', white / (W * Ht));
    ok(rim < 24, k + ': fades to nothing at the edge of the surface, so no box shows on the wall', rim);
  }

  /* The real studio: the warp, the second window and the sound path. */
  const store = {}, errs = [], ed = H.open({ storage: store, errors: errs }), S = ed.__um361x, out = H.open({ hash: '#output', w: 1024, h: 768, storage: store, errors: errs });
  S.out.win = H.link(ed, out).outRef;
  const both = async n => { for (let i = 0; i < n; i++) { await H.sleep(2); H.frame(ed); H.frame(out); } };
  await H.sleep(1200); await both(4); await H.sleep(1100); await both(2);
  const ogl = out.document.getElementById('outCanvas').__gl, key = keys[0], d = S.D[key], full = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  ok(keys.every(k => S.R.test(S.D[k].code) === null), "the studio's own compiler accepts every environment");
  S.doc.layers.splice(1); const L = S.doc.layers[0];
  const push = async () => { ed.document.getElementById('laser').click(); ed.document.getElementById('laser').click(); await both(2); };
  Object.assign(L, { source: 'shader', preset: key, glsl: null, color: d.colors[0], color2: d.colors[1], color3: d.colors[2], scale: d.scale, speed: 0, react: 0, points: full, warp: 'quad' }); L.clock = { t: 0, p: 7.3 };
  await push(); const flat = H.pixels(ogl); if (process.env.SHOT) H.save(ogl, process.env.SHOT);
  let lit = 0; for (let i = 0; i < flat.length; i += 4) if (flat[i] + flat[i + 1] + flat[i + 2] > 40) lit++; ok(lit > flat.length / 4 * 0.5, 'the projector window shows it at 1024x768', lit);
  L.warp = 'mesh'; L.mesh = S.meshFromQuad(full, 4, 4); await push(); const viaMesh = H.pixels(ogl); ok(moved(flat, viaMesh, 24) < 3, 'corner warp and curved mesh draw the same scene', moved(flat, viaMesh, 24));
  L.warp = 'quad'; L.mesh = null; L.points = [{ x: 0.2, y: 0.25 }, { x: 0.8, y: 0.15 }, { x: 0.75, y: 0.9 }, { x: 0.25, y: 0.8 }]; await push();
  ok([[0.1, 0.5], [0.9, 0.5], [0.5, 0.05], [0.5, 0.97]].every(([x, y]) => H.at(ogl, x, y).every(v => v === 0)) && H.at(ogl, 0.5, 0.5).some(v => v > 60), 'a warped surface keeps it inside its four corners');
  L.points = full; L.react = 1; S.audio.test(); await push(); let most = 0; for (let i = 0; i < 30; i++) { await H.sleep(12); await both(1); most = Math.max(most, moved(flat, H.pixels(ogl))); } ok(most > 5, 'the built-in 120 BPM test sound moves the projector picture', most);
  ok(!errs.length, 'no script errors in either window', errs.slice(0, 3));
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
