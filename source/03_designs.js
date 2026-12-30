
/* ============================ 4. DESIGN LIBRARY ============================
   Each design is one function: vec3 design(vec2 uv), with uv from 0,0 (top left)
   to 1,1 (bottom right) of the surface. The host adds the warp, edges, opacity
   and black level, so every design works on quads and meshes alike. */
const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
in vec2 v_canvasPos; in vec2 v_uv;
out vec4 fragColor;
uniform mat3 u_invH;
uniform float u_time, u_speed, u_scale, u_opacity, u_aspect;
uniform float u_bass, u_mid, u_high, u_beat, u_level;
uniform float u_spectrum[32];
uniform vec3 u_color, u_color2, u_color3;
uniform vec3 u_cal;
uniform float u_isMesh;
float sq(float x){ return x*x; }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ return vec2(hash(p),hash(p+19.19)); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec2 centered(vec2 uv){ return (uv-.5)*vec2(u_aspect,1.); }
vec3 pal(float t){ t=clamp(t,0.,1.); return t<.5?mix(u_color,u_color2,t*2.):mix(u_color2,u_color3,t*2.-1.); }
float band(int i){ return u_spectrum[clamp(i,0,31)]; }
vec2 surfaceUV(out bool inside){
  if(u_isMesh>.5){ inside=true; return clamp(v_uv,0.,1.); }
  vec3 h=u_invH*vec3(v_canvasPos,1.);
  if(h.z<=1e-6){ inside=false; return vec2(0.); }
  vec2 uv=h.xy/h.z, tol=min(fwidth(uv)*1.5,vec2(.25));
  inside=uv.x>=-tol.x&&uv.x<=1.+tol.x&&uv.y>=-tol.y&&uv.y<=1.+tol.y;
  return clamp(uv,0.,1.);
}
vec3 calibrate(vec3 c){
  c=pow(max(c,0.),vec3(1./u_cal.y))*u_cal.z;
  c=u_cal.x>=0.?u_cal.x+c*(1.-u_cal.x):max(vec3(0.),(c+u_cal.x)/(1.+u_cal.x));
  float d=hash(gl_FragCoord.xy*.731)-.5;
  return clamp(c+step(.004,max(c.r,max(c.g,c.b)))*d/255.,0.,1.);
}
#line 1
`;
const DESIGN_MAIN = `
void main(){
  bool inside; vec2 uv=surfaceUV(inside);
  if(!inside) discard;
  fragColor=vec4(calibrate(design(uv)),u_opacity);
}`;

const D = {};
const CATS = [['arch', 'Architectural & minimal'], ['depth', 'Illusion & depth'], ['party', 'Kinetic & party'], ['util', 'Utility']];
const design = (key, cat, name, colors, code, extra = {}) => { D[key] = { cat, name, colors, speed: 1, scale: 1, ...extra, code: code.trim() + '\n' }; };

/* ---- Architectural & minimal ---- */
design('outline', 'arch', 'Neon Edge Trace', ['#38bdf8', '#a855f7', '#ffffff'], `
vec3 design(vec2 uv) {
  vec2 p = vec2(uv.x * u_aspect, uv.y);
  float d = min(min(p.x, u_aspect - p.x), min(p.y, 1.0 - p.y));
  float edge = smoothstep(0.035 / u_scale, 0.0, d);
  float inner = smoothstep(0.012, 0.0, abs(d - 0.08));
  float a = atan(uv.y - 0.5, uv.x - 0.5) / 6.2832;
  float chase = 0.45 + 0.55 * sin(a * 25.1327 - u_time * 3.2);
  vec3 neon = mix(u_color, u_color2, 0.5 + 0.5 * sin(a * 12.5664 + u_time));
  vec3 col = neon * (edge * (0.65 + 0.55 * chase) + inner * (0.3 + u_mid));
  col += neon * exp(-d * 14.0) * (0.22 + 0.9 * u_beat);
  return col + u_color3 * smoothstep(0.012 / u_scale, 0.0, d) * chase * 0.65;
}`);
design('rings', 'arch', 'Breathing Rings', ['#38bdf8', '#6366f1', '#0b1020'], `
vec3 design(vec2 uv) {
  float r = length(centered(uv));
  float wave = sin(r * 22.0 * u_scale - u_time * 2.8 - u_bass * 2.5);
  float ring = smoothstep(0.72 - 0.35 * u_bass, 0.98, wave) * smoothstep(0.85, 0.08, r);
  return u_color3 * 0.25 + mix(u_color, u_color2, clamp(r * 1.6, 0.0, 1.0)) * ring * (1.1 + 0.6 * u_beat);
}`);
design('breathgrid', 'arch', 'Minimal Wireframe Grid', ['#e2e8f0', '#38bdf8', '#05070c'], `
vec3 design(vec2 uv) {
  vec2 p = vec2(uv.x * u_aspect, uv.y) * floor(8.0 * u_scale);
  vec2 g = abs(fract(p - 0.5) - 0.5), w = fwidth(p) * 1.4;
  float line = max(smoothstep(w.x, 0.0, g.x), smoothstep(w.y, 0.0, g.y));
  float glow = exp(-min(g.x, g.y) * 14.0) * 0.25;
  float wave = 0.45 + 0.55 * sin(uv.x * 5.0 + uv.y * 3.0 - u_time * 2.2);
  return u_color3 * 0.4 + mix(u_color, u_color2, wave) * (line + glow) * (wave + 0.15 + u_mid);
}`);
design('sweep', 'arch', 'Diagonal Light Sweep', ['#94a3b8', '#ffffff', '#1e293b'], `
vec3 design(vec2 uv) {
  float pos = fract((uv.x * 0.75 + uv.y * 0.45) * u_scale - u_time * 0.38);
  float beam = exp(-sq((pos - 0.5) * (9.0 - 4.0 * u_bass)));
  return u_color3 * 0.35 + u_color * beam * 0.9 + u_color2 * pow(beam, 4.0) * (0.45 + 0.6 * u_beat);
}`);
design('ambient', 'arch', 'Warm Ambient Smart-Lamp', ['#fbbf24', '#f97316', '#7c2d12'], `
vec3 design(vec2 uv) {
  float d = length(centered(uv) * vec2(0.8, 1.0)) / max(u_scale, 0.1);
  float glow = smoothstep(0.95, 0.0, d);
  float breathe = 0.92 + 0.08 * sin(u_time * 1.2) + 0.35 * u_bass;
  float drift = noise(uv * 2.0 + u_time * 0.15) * 0.25;
  return mix(u_color3, mix(u_color2, u_color, glow), glow + drift) * (0.35 + 0.75 * glow) * breathe;
}`);
design('curtain', 'arch', 'Split Gradient Curtain', ['#6366f1', '#ec4899', '#fef3c7'], `
vec3 design(vec2 uv) {
  float open = 0.05 + 0.10 * (0.5 + 0.5 * sin(u_time * 0.6)) + 0.16 * u_bass;
  float d = abs(uv.x - 0.5);
  float folds = 0.72 + 0.28 * sin(d * 60.0 * u_scale + sin(uv.y * 3.0 + u_time * 0.7) * 1.2);
  vec3 cloth = mix(u_color, u_color2, uv.y + 0.15 * sin(u_time * 0.4)) * folds;
  float gap = smoothstep(open, open - 0.02, d);
  float rim = exp(-abs(d - open) * 26.0);
  return mix(cloth * (0.4 + 0.6 * smoothstep(0.5, 0.1, d)), u_color3 * 0.9, gap) + u_color3 * rim * (0.45 + u_beat);
}`);
design('gameframe', 'arch', 'Gaming Frame', ['#22d3ee', '#7c3aed', '#f472b6'], `
// A bright frame with a dark centre: lay it around a TV or game window.
vec3 design(vec2 uv) {
  vec2 p = vec2(uv.x * u_aspect, uv.y);
  float d = min(min(p.x, u_aspect - p.x), min(p.y, 1.0 - p.y));
  float width = 0.11 * u_scale;
  float frame = smoothstep(width, width - 0.012, d);
  float seg = floor((p.x + p.y) * 14.0);
  float chase = 0.35 + 0.65 * smoothstep(0.2, 1.0, sin(seg * 0.55 - u_time * 4.0));
  vec3 col = pal(0.5 + 0.5 * sin((p.x - p.y) * 2.5 + u_time)) * frame * (chase + u_beat);
  col += u_color * smoothstep(0.012, 0.0, abs(d - width)) * (0.9 + u_mid);
  vec2 c = min(p, vec2(u_aspect, 1.0) - p);
  return col + u_color3 * smoothstep(width * 1.9, width * 1.7, c.x + c.y) * frame * 0.8;
}`);

/* ---- Illusion & depth ---- */
design('tunnel', 'depth', '3D Frame Tunnel', ['#0ea5e9', '#6366f1', '#020617'], `
vec3 design(vec2 uv) {
  vec2 p = (uv - 0.5) * 2.0;
  float d = max(abs(p.x), abs(p.y));
  float depth = 0.35 / (d + 0.04);
  float z = depth * 5.0 * u_scale - u_time * 4.5;
  float rings = smoothstep(0.55, 0.95, sin(z));
  float side = abs(p.x) > abs(p.y) ? 1.0 : 0.72;
  vec3 frame = mix(u_color, u_color2, 0.5 + 0.5 * sin(floor(z / 6.2832) * 1.7)) * side;
  return mix(u_color3, frame * (1.25 + u_beat), rings) * smoothstep(0.02, 0.3 - 0.15 * u_bass, d);
}`);
design('rainwindow', 'depth', 'Fake Window (Rain on Glass)', ['#1e3a5f', '#f59e0b', '#93c5fd'], `
vec3 city(vec2 p) {
  vec3 c = mix(u_color * 0.35, u_color * 1.1, smoothstep(1.0, 0.1, p.y));
  for (int i = 0; i < 9; i++) {
    float f = float(i); vec2 h = hash2(vec2(f, 3.7));
    float r = 0.05 + 0.05 * hash(vec2(f, 9.1));
    float d = length((p - vec2(h.x, 0.45 + h.y * 0.45)) * vec2(u_aspect, 1.0));
    c += mix(u_color2, u_color3, step(0.6, hash(vec2(f, 5.0)))) * smoothstep(r, r * 0.6, d) * (0.32 + 0.3 * u_beat);
  }
  return c;
}
vec3 design(vec2 uv) {
  vec2 off = vec2(0.0); float wet = 0.0, shine = 0.0;
  for (int L = 0; L < 2; L++) {
    float s = (L == 0 ? 5.0 : 9.0) * u_scale;
    vec2 g = vec2(uv.x * u_aspect, uv.y) * vec2(s, s * 0.45);
    float col = floor(g.x), t = u_time * (0.35 + 0.3 * hash(vec2(col, float(L))));
    g.y -= t + hash(vec2(col, 7.0)) * 9.0;
    vec2 id = floor(g), f = fract(g) - 0.5; f.y = -f.y;
    vec2 h = hash2(id + float(L) * 31.0);
    if (h.x < 0.25) continue;
    float wob = (h.x - 0.6) * 0.5 + sin(uv.y * 20.0 + h.y * 6.0) * 0.04;
    vec2 q = vec2(f.x - wob, (f.y + 0.28 - 0.3 * h.y) * 2.2);
    float drop = smoothstep(0.21, 0.08, length(q));
    float trail = smoothstep(0.07, 0.0, abs(f.x - wob)) * smoothstep(-0.25, 0.3, f.y) * 0.5;
    off += q * drop * 0.9; wet = max(wet, max(drop, trail)); shine += smoothstep(0.07, 0.02, length(q - vec2(-0.06, -0.07))) * 0.7;
  }
  vec3 c = mix(city(uv), city(clamp(vec2(uv.x, 1.0 - uv.y) + off, 0.0, 1.0)) * 1.35 + 0.04, wet);
  c += u_color3 * shine;
  vec2 bar = abs(uv - 0.5) * vec2(u_aspect, 1.0);
  float frame = max(step(bar.x, 0.012), step(bar.y, 0.012));
  float e = min(min(uv.x, 1.0 - uv.x) * u_aspect, min(uv.y, 1.0 - uv.y));
  return mix(c, u_color * 0.12, max(frame, step(e, 0.03)));
}`);
design('stars', 'depth', 'Starfield Drift', ['#93c5fd', '#fef9c3', '#050711'], `
vec3 design(vec2 uv) {
  vec3 col = u_color3 * 0.8;
  for (int i = 0; i < 4; i++) {
    float z = fract(float(i) * 0.25 + u_time * 0.045);
    vec2 p = centered(uv) * mix(16.0, 1.5, z) * u_scale + float(i) * 23.7;
    vec2 id = floor(p), gv = fract(p) - 0.5;
    float rnd = hash(id + float(i) * 17.0);
    if (rnd < 0.55) continue;
    vec2 o = (hash2(id + 3.1) - 0.5) * 0.7;
    float tw = 0.6 + 0.4 * sin(u_time * 3.0 + rnd * 40.0) + u_high;
    float d = length(gv - o);
    float star = smoothstep(0.09, 0.0, d) + 0.35 * smoothstep(0.28, 0.0, d);
    col += mix(u_color, u_color2, hash(id + 8.7)) * star * tw * smoothstep(0.0, 0.25, z) * smoothstep(1.0, 0.75, z);
  }
  return col;
}`);
design('bokeh', 'depth', 'Floating Bokeh', ['#fbbf24', '#f472b6', '#0d0b14'], `
vec3 design(vec2 uv) {
  vec2 p = centered(uv);
  vec3 col = u_color3;
  float t = u_time * 0.5;
  for (int i = 0; i < 12; i++) {
    float f = float(i);
    vec2 c = vec2(0.48 * u_aspect * sin(t * (0.31 + f * 0.043) + f * 1.9), 0.46 * cos(t * (0.27 + f * 0.037) + f * 2.4));
    float r = (0.09 + 0.10 * hash(vec2(f, 2.0))) * (1.0 + 0.5 * u_bass) * u_scale;
    float d = length(p - c);
    float disc = smoothstep(r, r * 0.86, d) * (0.24 + 0.22 * smoothstep(r * 0.6, r, d));
    col += mix(u_color, u_color2, hash(vec2(f, 7.0))) * (disc + 0.10 * exp(-d * 9.0)) * (1.0 + u_beat);
  }
  return col;
}`);
design('caustics', 'depth', 'Water Caustics', ['#0284c7', '#d6f6ff', '#04263f'], `
float cells(vec2 p, float t) {
  vec2 id = floor(p), f = fract(p); float m = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 n = vec2(float(x), float(y));
    vec2 pt = 0.5 + 0.45 * sin(t + 6.2831 * hash2(id + n));
    m = min(m, length(n + pt - f));
  }
  return m;
}
vec3 design(vec2 uv) {
  float t = u_time * 0.9;
  vec2 p = vec2(uv.x * u_aspect, uv.y) * 4.5 * u_scale;
  p += 0.22 * vec2(sin(p.y * 1.7 + t * 0.6), cos(p.x * 1.5 - t * 0.5));
  float a = pow(cells(p, t), 2.4), b = pow(cells(p * 1.37 + 5.2, t * 1.2), 2.4);
  float web = a * 0.9 + b * 0.55 + a * b * 3.0;
  return mix(u_color3, u_color, clamp(web * 1.3 + 0.12, 0.0, 1.0)) + u_color2 * pow(clamp(web, 0.0, 1.4), 2.6) * (0.75 + 0.9 * u_bass);
}`);
design('fireplace', 'depth', 'Cozy Fireplace Glow', ['#f97316', '#fde047', '#7f1d1d'], `
vec3 design(vec2 uv) {
  float y = 1.0 - uv.y, x = (uv.x - 0.5) * u_aspect;
  float t = u_time * 1.4;
  float n = fbm(vec2(x * 4.0 * u_scale, y * 2.6 * u_scale - t)) + 0.5 * fbm(vec2(x * 9.0 * u_scale + 5.0, y * 5.0 - t * 1.7));
  float hearth = smoothstep(0.62 * u_aspect, 0.1, abs(x));
  float flame = clamp((n * 1.25 + 0.15 + 0.35 * u_bass) * hearth - y * 1.35, 0.0, 1.0);
  vec3 col = mix(u_color3 * 1.2, u_color, smoothstep(0.0, 0.35, flame)) * smoothstep(0.0, 0.18, flame);
  col = mix(col, u_color2, smoothstep(0.35, 0.85, flame));
  float flick = 0.75 + 0.25 * noise(vec2(t * 2.0, 1.0));
  col += u_color * 0.22 * flick * exp(-length(vec2(x, y - 0.1)) * 1.6);
  vec2 g = vec2(x * 16.0, y * 10.0 - t * 1.5); vec2 id = floor(g);
  float s = step(0.93, hash(id)) * smoothstep(0.16, 0.0, length(fract(g) - 0.5));
  return col + u_color2 * s * hearth * smoothstep(1.0, 0.2, y) * (0.8 + u_high);
}`);
design('aquarium', 'depth', 'Deep-Sea Aquarium', ['#0369a1', '#5eead4', '#fb923c'], `
float fish(vec2 p, float wag) {
  p.y += sin(p.x * 9.0 - wag) * 0.05 * smoothstep(0.1, -0.5, p.x);
  float body = length(p * vec2(1.0, 2.3)) - 0.3;
  vec2 q = p + vec2(0.36, 0.0);
  float tail = max(abs(q.y) - (0.02 - q.x) * 0.75, max(q.x - 0.06, -q.x - 0.2));
  return min(body, tail);
}
vec3 design(vec2 uv) {
  vec2 p = vec2(uv.x * u_aspect, uv.y);
  vec3 col = mix(u_color * 0.95, u_color * 0.12, uv.y);
  float ray = 0.0;
  for (int i = 0; i < 3; i++) ray += smoothstep(0.55, 1.0, sin((p.x + uv.y * 0.35) * (5.0 + float(i) * 3.1) + u_time * (0.25 + 0.1 * float(i))));
  col += u_color2 * ray * 0.10 * (1.0 - uv.y) * (1.0 + u_bass);
  for (int i = 0; i < 7; i++) {
    float f = float(i), dir = mod(f, 2.0) < 0.5 ? 1.0 : -1.0;
    float size = (0.20 + 0.17 * hash(vec2(f, 1.0))) * u_scale;
    float span = u_aspect + 0.8;
    float x = mod(u_time * (0.05 + 0.06 * hash(vec2(f, 2.0))) + hash(vec2(f, 3.0)) * span, span) - 0.4;
    if (dir < 0.0) x = u_aspect - x;
    vec2 q = (p - vec2(x, 0.14 + 0.68 * hash(vec2(f, 4.0)) + 0.02 * sin(u_time + f))) / size;
    q.x *= dir;
    float d = fish(q, u_time * 6.0 + f), e = fwidth(d);
    vec3 c = mix(u_color3, u_color2, hash(vec2(f, 6.0)));
    c *= 0.65 + 0.45 * smoothstep(0.1, -0.12, q.y) + 0.5 * u_beat;
    c = mix(c, vec3(0.02), smoothstep(0.035, 0.02, length(q - vec2(0.17, -0.03))));
    col = mix(col, mix(col, c, 0.85), smoothstep(e, -e, d));
  }
  for (int i = 0; i < 10; i++) {
    float f = float(i), k = hash(vec2(f, 11.0));
    vec2 b = vec2((k + 0.02 * sin(u_time * 2.0 + f)) * u_aspect, 1.05 - fract(u_time * (0.08 + 0.08 * k) + k * 7.0) * 1.15);
    float r = 0.006 + 0.010 * hash(vec2(f, 12.0)), d = length(p - b);
    col += u_color2 * smoothstep(0.004, 0.0, abs(d - r)) * (0.5 + u_high);
  }
  float weed = 0.0;
  for (int i = 0; i < 6; i++) {
    float f = float(i), h = 0.16 + 0.2 * hash(vec2(f, 21.0)), up = 1.0 - uv.y;
    float cx = (0.08 + 0.17 * f + 0.03 * hash(vec2(f, 22.0))) * u_aspect + sin(up * 9.0 + u_time * 1.2 + f) * 0.03 * up / h;
    weed = max(weed, smoothstep(0.018, 0.010, abs(p.x - cx) + max(0.0, up - h) * 2.0));
  }
  return mix(col, u_color2 * 0.16, weed);
}`);
design('snow', 'depth', 'Soft Snowfall', ['#e0f2fe', '#93c5fd', '#0b1226'], `
vec3 design(vec2 uv) {
  vec3 col = mix(u_color3, u_color3 * 0.35 + u_color2 * 0.10, uv.y);
  for (int i = 0; i < 5; i++) {
    float f = float(i), s = (5.0 + f * 4.0) * u_scale;
    vec2 p = vec2(uv.x * u_aspect, uv.y) * s;
    p += vec2(sin(u_time * 0.4 + f * 2.0) * 0.6, -u_time * (1.5 - f * 0.18));
    vec2 id = floor(p), o = (hash2(id + f * 13.0) - 0.5) * 0.6;
    float d = length(fract(p) - 0.5 - o);
    col += mix(u_color, u_color2, f * 0.2) * smoothstep(0.17, 0.02, d) * step(0.45, hash(id + f)) * (0.9 - f * 0.13 + u_high);
  }
  return col;
}`);

/* ---- Kinetic & party ---- */
design('aurora', 'party', 'Aurora Silk', ['#38bdf8', '#f874c4', '#050812'], `
vec3 design(vec2 uv) {
  float t = u_time * 0.65;
  float wave1 = sin(uv.x * 3.5 * u_scale + t) * (0.18 + 0.10 * u_bass) + 0.52;
  float wave2 = cos(uv.x * 2.2 * u_scale - t * 0.8) * 0.22 + 0.45;
  float silk = 0.8 + 0.2 * sin(uv.x * 34.0 * u_scale + 7.0 * noise(vec2(uv.x * 4.0, uv.y * 2.0 + t)));
  float band1 = exp(-sq((uv.y - wave1) * 4.5)) * silk;
  float band2 = exp(-sq((uv.y - wave2) * 3.8));
  return u_color3 + u_color * band1 * (0.95 + 0.7 * u_beat) + u_color2 * band2 * (0.75 + 0.6 * u_mid);
}`);
design('sunset', 'party', 'Synth Sunset', ['#ec4899', '#facc15', '#1e1b4b'], `
vec3 design(vec2 uv) {
  float horiz = 0.56;
  if (uv.y < horiz) {
    vec3 col = mix(u_color3 * 0.8, u_color * 0.85 + vec3(0.12, 0.03, 0.08), uv.y / horiz);
    vec2 s = (uv - vec2(0.5, horiz - 0.14)) * vec2(u_aspect, 1.0);
    float sun = smoothstep(0.204, 0.198, length(s) / (1.0 + 0.12 * u_bass));
    float cut = uv.y > horiz - 0.16 ? step(0.2, fract(uv.y * 24.0 - u_time * 0.35)) : 1.0;
    return mix(col, mix(u_color2, u_color, clamp((uv.y - 0.22) * 3.0, 0.0, 1.0)) * 1.1, sun * cut);
  }
  float z = uv.y - horiz + 0.03;
  vec2 g = vec2((uv.x - 0.5) * u_aspect / z * 0.5 * u_scale, 0.35 / z + u_time * 0.7);
  vec2 l = abs(fract(g) - 0.5), w = max(fwidth(g), 0.001);
  float grid = max(smoothstep(0.5 - w.x * 1.6, 0.5, l.x), smoothstep(0.5 - w.y * 1.6, 0.5, l.y));
  vec3 floorCol = u_color3 * 0.3;
  return floorCol + u_color * grid * smoothstep(0.0, 0.14, z) * (1.2 + u_beat) + u_color * exp(-z * 22.0) * 0.5;
}`);
design('lava', 'party', 'Lava Blobs', ['#f97316', '#fde047', '#3b0a05'], `
vec3 design(vec2 uv) {
  vec2 p = centered(uv);
  float t = u_time * 0.7, field = 0.0;
  for (int i = 0; i < 7; i++) {
    float f = float(i);
    vec2 c = vec2(0.36 * u_aspect * sin(t * (0.35 + 0.06 * f) + f * 1.4), 0.42 * cos(t * (0.42 + 0.05 * f) + f * 2.1));
    field += (0.028 + 0.016 * u_bass) * u_scale / (dot(p - c, p - c) + 0.006);
  }
  float blob = smoothstep(1.25, 1.75, field);
  float hot = smoothstep(1.7, 5.0, field);
  return mix(u_color3 * (0.6 + 0.4 * uv.y), mix(u_color, u_color2, hot), blob) + u_color * smoothstep(0.7, 1.4, field) * (1.0 - blob) * 0.35;
}`);
design('scanlines', 'party', 'Laser Scan', ['#22d3ee', '#a3e635', '#03141a'], `
vec3 design(vec2 uv) {
  float w = 0.008 + 0.02 * u_beat;
  float dy = abs(uv.y - (0.5 + 0.5 * sin(u_time * 1.1))), dx = abs(uv.x - (0.5 + 0.5 * sin(u_time * 0.8 + 1.0))) * u_aspect;
  float beamY = smoothstep(w, 0.0, dy) + 0.35 * exp(-dy * 18.0), beamX = smoothstep(w, 0.0, dx) + 0.35 * exp(-dx * 18.0);
  vec2 g = abs(fract(vec2(uv.x * u_aspect, uv.y) * 14.0 * u_scale) - 0.5);
  float dots = smoothstep(0.46, 0.5, max(g.x, g.y)) * 0.5;
  float scan = 0.85 + 0.15 * sin(uv.y * 420.0);
  return (u_color3 + u_color * beamY + u_color2 * beamX + mix(u_color, u_color2, uv.x) * dots * (beamX + beamY + 0.12 + u_mid)) * scan;
}`);
design('equalizer', 'party', 'Audio Equalizer Bars', ['#22c55e', '#facc15', '#ef4444'], `
// Uses u_spectrum. With no audio running it idles on a gentle wave.
vec3 design(vec2 uv) {
  float n = floor(clamp(20.0 * u_scale, 6.0, 32.0));
  float i = floor(uv.x * n), fx = fract(uv.x * n), y = 1.0 - uv.y;
  float idle = 0.16 + 0.10 * sin(i * 0.7 + u_time * 2.0) + 0.06 * sin(i * 1.9 - u_time * 1.3);
  float h = max(idle, band(int(i * 32.0 / n)) * 0.95);
  float seg = 22.0, cell = floor(y * seg) / seg;
  float gap = smoothstep(0.06, 0.12, fx) * smoothstep(0.94, 0.88, fx) * smoothstep(0.0, 0.16, fract(y * seg)) * smoothstep(1.0, 0.84, fract(y * seg));
  float on = step(cell, h);
  vec3 c = pal(cell * 1.1);
  return c * gap * (on * (0.85 + 0.5 * u_beat) + 0.05) + c * exp(-abs(y - h) * 30.0) * 0.25;
}`);
design('beattunnel', 'party', 'Beat-Pulse Tunnel', ['#f43f5e', '#8b5cf6', '#22d3ee'], `
vec3 design(vec2 uv) {
  vec2 p = centered(uv) * rot(u_time * 0.12);
  float r = length(p) + 0.001, a = atan(p.y, p.x) / 6.2832;
  float z = 0.32 / r * u_scale + u_time * 1.1;
  float spokes = abs(fract(a * 12.0 + sin(z * 0.6) * 0.2) - 0.5);
  float ring = smoothstep(0.30, 0.48, abs(fract(z) - 0.5));
  float lines = smoothstep(0.42, 0.5, spokes);
  float fog = smoothstep(0.0, 0.5, r);
  float idle = 0.60 + 0.55 * pow(0.5 + 0.5 * sin(u_time * 4.0), 6.0);
  vec3 c = pal(0.5 + 0.5 * sin(floor(z) * 2.1));
  return (c * ring * (idle + 1.4 * u_beat) + u_color2 * lines * (0.65 + u_mid)) * fog + u_color * 0.05 / r * (0.25 + u_bass + 0.5 * u_beat);
}`);
design('kaleido', 'party', 'Geometric Kaleidoscope', ['#f59e0b', '#ec4899', '#3b82f6'], `
vec3 design(vec2 uv) {
  vec2 p = centered(uv) * 2.2 * u_scale;
  float r = length(p), a = atan(p.y, p.x) + u_time * 0.12, k = 6.2832 / 8.0;
  a = abs(mod(a, k) - k * 0.5);
  p = r * vec2(cos(a), sin(a));
  float s = 0.0, e = 0.0;
  for (int i = 0; i < 4; i++) {
    p = abs(p) - vec2(0.42 + 0.08 * sin(u_time * 0.5) + 0.12 * u_bass, 0.22);
    p *= rot(0.65 + 0.18 * sin(u_time * 0.23));
    p *= 1.25;
    float d = min(abs(p.x), abs(p.y));
    e += smoothstep(0.05, 0.0, d) * 0.4; s += p.x * 0.35;
  }
  vec3 c = pal(0.5 + 0.5 * sin(s * 2.2 + u_time * 0.6));
  return c * (0.35 + 0.35 * sin(p.y * 3.0 + u_time)) + pal(fract(r * 0.5)) * e * (0.8 + u_beat);
}`);
design('plasma', 'party', 'Neon Plasma', ['#a855f7', '#3b82f6', '#22c55e'], `
vec3 design(vec2 uv) {
  vec2 p = centered(uv) * 4.0 * u_scale;
  float t = u_time;
  float v = sin(p.x + t) + sin(p.y * 1.4 - t * 0.8) + sin((p.x + p.y) * 0.9 + t * 1.1) + sin(length(p) * 2.2 - t * 1.4 - u_bass * 3.0);
  float glow = 0.55 + 0.45 * cos(v * 3.0);
  return pal(0.5 + 0.5 * sin(v * 1.2)) * (glow + 0.25 + 0.5 * u_beat);
}`);
design('digitalrain', 'party', 'Digital Rain', ['#22c55e', '#bbf7d0', '#021208'], `
vec3 design(vec2 uv) {
  vec2 g = vec2(uv.x * u_aspect * 30.0, uv.y * 24.0) * u_scale, id = floor(g), f = fract(g);
  float sp = 4.0 + 7.0 * hash(vec2(id.x, 1.0)), len = 10.0 + 12.0 * hash(vec2(id.x, 2.0));
  float head = mod(u_time * sp + hash(vec2(id.x, 3.0)) * 60.0, 24.0 * u_scale + len);
  float k = head - id.y;
  float on = k > 0.0 ? max(0.0, 1.0 - k / len) : 0.0;
  float tick = floor(u_time * 6.0 + hash(id) * 6.0);
  vec2 c = floor(f * vec2(4.0, 5.0));
  float px = step(0.45, hash(id * 7.0 + c + tick)) * step(0.5, c.x) * step(c.y, 3.5);
  vec3 col = mix(u_color, u_color2, smoothstep(1.6, 0.0, k) * step(0.0, k));
  return u_color3 + col * px * on * (1.0 + u_high + u_beat);
}`);

/* ---- Utility ---- */
design('grid', 'util', 'NEC UM361X Calibration Card', ['#38bdf8', '#ffffff', '#0d121c'], `
// 16 px and 64 px of the native 1024x768 picture, circles for squareness, grey steps and colour bars.
vec3 design(vec2 uv) {
  vec2 px = uv * vec2(768.0 * u_aspect, 768.0);
  vec2 w = max(fwidth(px), 0.5);
  vec2 g = abs(fract(px / 64.0 / u_scale - 0.5) - 0.5) * 64.0 * u_scale;
  float line = max(step(g.x, w.x), step(g.y, w.y));
  vec2 p = centered(uv);
  float ring = smoothstep(0.008, 0.002, abs(length(p) - 0.42)) + smoothstep(0.008, 0.002, abs(length(p) - 0.2));
  float diag = smoothstep(0.004, 0.001, min(abs(uv.x - uv.y), abs(uv.x + uv.y - 1.0)));
  float cross = max(smoothstep(0.004, 0.001, abs(p.x)), smoothstep(0.004, 0.001, abs(p.y)));
  vec3 col = mix(u_color3, u_color, clamp(line * 0.5 + diag * 0.4 + ring + cross * 0.6, 0.0, 1.0));
  vec2 b = (uv - vec2(0.5, 0.74)) * vec2(1.0, 1.0) / vec2(0.36, 0.05) + 0.5;
  if (b.x > 0.0 && b.x < 1.0 && b.y > 0.0 && b.y < 1.0) col = vec3(floor(b.x * 11.0) / 10.0);
  vec2 c = (uv - vec2(0.5, 0.81)) / vec2(0.36, 0.05) + 0.5;
  if (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0) { float k = 7.0 - floor(c.x * 7.0); col = vec3(mod(floor(k / 2.0), 2.0), mod(floor(k / 4.0), 2.0), mod(k, 2.0)); }
  vec2 e = min(px, vec2(768.0 * u_aspect, 768.0) - px);
  return min(e.x, e.y) < 4.0 ? u_color2 : col;
}`);
design('edgeblend', 'util', 'Edge-Blend Test Gradient', ['#ffffff', '#38bdf8', '#000000'], `
// Scale sets the width of the blend zone at the left and right edges.
vec3 design(vec2 uv) {
  float zone = clamp(0.25 * u_scale, 0.02, 0.5);
  float x = min(uv.x, 1.0 - uv.x) / zone;
  float k = clamp(x, 0.0, 1.0);
  float s = k < 0.5 ? 2.0 * k * k : 1.0 - 2.0 * (1.0 - k) * (1.0 - k);
  float lum = uv.y < 0.5 ? pow(s, 1.0 / 2.2) : (uv.y < 0.75 ? k : floor(k * 10.0) / 10.0);
  vec3 col = mix(u_color3, u_color, lum);
  float mark = step(abs(x - 1.0) * zone, 0.0015) + step(abs(uv.y - 0.5), 0.0015) + step(abs(uv.y - 0.75), 0.0015);
  return mix(col, u_color2, min(mark, 1.0));
}`);
design('matte', 'util', 'Solid Alignment Matte', ['#ffffff', '#ffffff', '#000000'], `
vec3 design(vec2 uv) {
  return u_color;
}`);
/* One-tap palettes for every design. */
const PALETTES = [
  ['#38bdf8', '#a855f7', '#0b1020'], ['#f97316', '#fde047', '#3b0a05'], ['#22c55e', '#5eead4', '#052e2b'], ['#ec4899', '#facc15', '#1e1b4b'],
  ['#ffffff', '#93c5fd', '#0b1226'], ['#fbbf24', '#f97316', '#3b1408'], ['#f43f5e', '#8b5cf6', '#22d3ee'], ['#e2e8f0', '#64748b', '#0f172a']
];
