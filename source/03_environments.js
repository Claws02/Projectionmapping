/* ============================ 4b. 3D ENVIRONMENTS ============================
   Raymarched rooms that seem to sit behind the wall. Rules and recipe: docs/3D_STANDARD.md.
   Every environment is TOOLKIT_3D + its own scene, joined here into one complete text, so the
   Code tab shows a design that stands alone and nothing is added to the host's own header. */
CATS.unshift(['env', '3D environments']);

const TOOLKIT_3D = `
/* ---------- 3D toolkit (shared by every environment) ----------
   Space: x right, y up, z into the wall. z = 0 is the real wall surface, 1.0 is its height.
   The scene supplies  vec2 map(vec3 p): x = distance, y = material number,
   and may write gGlow = distance to the nearest light of colour 1 (x) and colour 2 (y). */
const bool LIGHT = false;        // true: no cast shadows, no soft edges. For a slow graphics chip
const int STEPS = 64;            // most steps one ray may take
const float VIEW = 1.2;          // where the viewer stands, in wall heights, at Scale 1
const float TAU = 6.2831853;
vec2 gGlow; float gPix;
vec2 map(vec3 p);

/* Colour: pickers and the projector are gamma-encoded, light adds up in linear. Encode once, in film(). */
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 film(vec3 x) {
  x = max(x, 0.0);
  x = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  return pow(x, vec3(1.0 / 2.2));
}

/* Shapes. Each returns a distance that is never too long, so rays cannot jump through. */
float box2(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float box3(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float cut2(vec2 p, vec2 b, float c) { vec2 q = abs(p) - b; return max(box2(p, b), (q.x + q.y + c) * 0.7071); }  // corners cut off
float rod(vec3 p, float r, float h) { return box2(vec2(length(p.xy), p.z), vec2(r, h)); }                      // cylinder along z
float hoop(vec3 p, float R, vec2 b) { return box2(vec2(length(p.xy) - R, p.z), b); }                            // flat ring around z
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
vec2 near(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
float every(float x, float s) { return x - s * floor(x / s + 0.5); }                                            // repeat along a line
vec2 spokes(vec2 p, float n, float a, out float id) {                                                           // repeat around a circle
  float s = TAU / n, k = atan(p.y, p.x) - a; id = floor(k / s + 0.5); k -= id * s;
  return length(p) * vec2(cos(k), sin(k));
}
/* A real spur gear: r pitch radius, n teeth, a angle, h half thickness. Two gears mesh when r/n is equal. */
float gear(vec3 p, float r, float n, float a, float h, float arms) {
  float m = 2.0 * r / n, l = length(p.xy), far = box2(vec2(l, p.z), vec2(r + m, h * 1.7));
  if (far > 0.12) return far;                                    // cheap stand-in until the ray is close
  float an = atan(p.y, p.x) - a, s = TAU / n, k = an - s * floor(an / s + 0.5);
  vec2 q = l * vec2(cos(k), sin(k));
  float tooth = max(q.x - r - m * 0.9, (abs(q.y) - m * 0.72 + (q.x - r) * 0.38) * 0.93);
  float rim = max(min(l - r + m * 1.1, tooth), r * 0.94 - m * 3.0 - l);
  float s2 = TAU / arms; k = an - s2 * floor(an / s2 + 0.5); q = l * vec2(cos(k), sin(k));
  float web = max(abs(q.y) - r * (0.13 - 0.05 * l / r), l - r + m * 2.0);
  float hub = l - r * 0.24, z = abs(p.z);
  return min(max(rim, z - h), min(max(web, z - h * 0.45), max(hub, z - h * 1.7)));
}
/* Angle that puts a gear of nb teeth in mesh with one of na teeth at angle a. dir points from a to b. */
float mesh(float a, float na, float nb, float dir) { return dir + 0.5 * TAU + (na * (dir - a) - 0.5 * TAU) / nb; }

/* Wall position of this pixel, y up. Narrow surfaces zoom out so the scene still fits across. */
float fit() { return max(1.0, 1.3333 / u_aspect); }
vec2 wallPoint(vec2 uv) { vec2 p = centered(uv) * fit(); return vec2(p.x, -p.y); }
vec2 wallHalf() { return 0.5 * vec2(u_aspect, 1.0) * fit(); }
/* The wall is the window: a ray runs from the viewer's eye through this very point of the wall. */
vec3 eyeRay(vec2 w, vec2 eye) { return normalize(vec3(w - eye, VIEW / clamp(u_scale, 0.3, 4.0))); }

/* One pass: finds the surface, gathers glow, and remembers the first edge the ray brushed past.
   hit = distance, material (0 = nothing hit). edge = distance, material, cover 0..1 of this pixel. */
void march(vec3 ro, vec3 rd, float far, out vec2 hit, out vec3 edge, out vec2 glow) {
  float t = 0.001, last = 9.0; glow = vec2(0.0); edge = vec3(0.0); hit = vec2(0.0);
  for (int i = 0; i < STEPS; i++) {
    gGlow = vec2(9.0);
    vec2 h = map(ro + rd * t);
    float cone = gPix * (1.0 + t / VIEW), dt = max(h.x * 0.96, cone * 0.7);   // cone: size of one pixel at this depth
    glow += min(dt, 0.25) / (1.0 + gGlow * gGlow * 900.0);
    hit = vec2(t, h.y);
    if (h.x < cone * 0.2) return;
    if (h.x < cone && last < h.x && edge.z == 0.0) edge = vec3(t, h.y, 1.0 - last / cone);   // leaving an edge again
    last = h.x < cone * 1.5 ? h.x : 9.0;
    t += dt;
    if (t > far) { hit = vec2(far, 0.0); return; }
  }
  hit.y = 0.0;                                                   // out of steps: leave haze here rather than a false surface
}
/* The loop start is 0, but the compiler cannot know it: this stops it copying map() four times over. */
int zero() { return int(u_opacity < -1.0); }
vec3 normalAt(vec3 p, float e) {
  vec3 n = vec3(0.0);
  for (int i = zero(); i < 4; i++) {
    vec3 k = vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) * 2.0 - 1.0;
    n += k * map(p + k * e).x;
  }
  return n / max(length(n), 1e-6);
}
float occlusion(vec3 p, vec3 n, float size) {
  float o = 0.0, w = 1.0;
  for (int i = zero(); i < 3; i++) { float h = size * (0.15 + 0.42 * float(i)); o += max(h - map(p + n * h).x, 0.0) * w; w *= 0.65; }
  return clamp(1.0 - 1.1 * o / size, 0.0, 1.0);
}
float shadow(vec3 p, vec3 l, float far) {
  float s = 1.0, t = 0.03;
  for (int i = zero(); i < 18; i++) {
    float h = map(p + l * t).x; s = min(s, 9.0 * h / t); t += clamp(h, 0.025, 0.25);
    if (s < 0.02 || t > far) break;
  }
  return smoothstep(0.0, 1.0, s);
}
/* Light scattered towards the eye by haze around a lamp, along the first t of the ray. No extra steps. */
float haze(vec3 ro, vec3 rd, vec3 lamp, float t) {
  vec3 q = ro - lamp; float b = dot(rd, q), s = 1.0 / sqrt(max(dot(q, q) - b * b, 1e-4));
  return s * (atan((t + b) * s) - atan(b * s));
}
/* ---------- end of the 3D toolkit ---------- */
`.trim();

/* ---- Cybernetic Clockwork Vault ---- */
design('vault', 'env', 'Cybernetic Clockwork Vault', ['#22d3ee', '#f59e0b', '#33475f'], TOOLKIT_3D + `

/* Gear train, all of module 0.04 so every pair truly meshes: ring 40 teeth, pinion 14, front gear 21, idler 10.
   Pinion and front gear share one shaft. The whole train is repeated half a turn round the centre. */
const float RING_Z = 2.5, FRONT_Z = 1.55, DIR1 = 0.52, DIR2 = -1.75;
vec2 gHole, gRoom; vec4 gTurn; mat2 gSpinA, gSpinB, gTilt; float gKick, gFan;

void setup() {
  float bass = min(u_bass, 1.5), mid = min(u_mid, 1.5), beat = min(u_beat, 1.5);
  gHole = wallHalf() - 0.05; gRoom = max(vec2(1.95, 1.4), gHole + vec2(1.0, 0.7));
  /* Clockwork: half steady turning, half ticking. Sound only adds a bounded push, so nothing races or runs wild. */
  float t = u_time * 0.8, clock = 0.45 * t + 0.55 * (floor(t) + smoothstep(0.0, 0.3, fract(t)));
  float a = 0.09 * clock + 0.05 * mid + 0.03 * beat, b = mesh(a, 40.0, 14.0, DIR1);
  gTurn = vec4(a, b, mesh(b, 21.0, 10.0, DIR2), u_time * 0.35 + 0.25 * mid);
  gSpinA = rot(u_time * 0.5 + 0.5 * mid); gSpinB = rot(-u_time * 0.37 - 0.4 * bass); gTilt = rot(0.62);
  gKick = 0.06 * bass + 0.05 * beat; gFan = u_time * 0.4 + 0.3 * mid;
}

/* How far each of the twelve locking bolts slides in: one slice of the spectrum each, and a slow wave when it is quiet. */
float boltReach(int k) { return 0.035 * sin(u_time * 0.9 + float(k) * 1.571) + 0.13 * min(band(k * 2 + 1), 1.0) + 0.04 * min(u_beat, 1.5); }

/* The opening: plaster edge, concrete, then two steel collars with a light strip in the gap. */
vec2 frame(vec3 p) {
  if (p.z > 0.6) return vec2(p.z - 0.18, 3.0);
  float h = -cut2(p.xy, gHole, 0.09);                            // how far inside the opening
  vec2 r = vec2(box2(vec2(h + 1.0, p.z - 0.006), vec2(1.0, 0.008)), 1.0);
  r = near(r, vec2(box2(vec2(h + 1.010, p.z - 0.045), vec2(1.0, 0.035)), 2.0));
  r = near(r, vec2(box2(vec2(h + 0.984, p.z - 0.092), vec2(1.0, 0.012)) - 0.003, 3.0));
  float strip = box2(vec2(h + 1.000, p.z - 0.118), vec2(1.0, 0.012)); gGlow.x = min(gGlow.x, strip);
  r = near(r, vec2(strip, 5.0));
  return near(r, vec2(box2(vec2(h + 0.976, p.z - 0.150), vec2(1.0, 0.018)) - 0.003, 3.0));
}
/* The chamber: ribbed walls, four runs of conduit, three catwalks, and a slow fan turning in front of a furnace light. */
vec2 chamber(vec3 p) {
  float wall = -cut2(p.xy, gRoom, 0.7), z = every(p.z - 0.5, 1.1);
  float clear = min(wall - 0.76, 3.1 - p.z);                     // nothing of the chamber reaches in here
  if (clear > 0.1) return vec2(clear, 3.0);
  vec2 r = vec2(min(wall, max(wall - 0.17, abs(z) - 0.1)), 2.0);
  vec3 q = vec3(abs(p.xy) - gRoom + vec2(0.62, 0.30), p.z);
  float pipe = length(q.xy) - 0.075 - 0.03 * step(abs(every(p.z, 0.55)), 0.05);
  r = near(r, vec2(pipe * 0.8, 7.0));
  float tube = length(q.xy - vec2(-0.03, -0.15)) - 0.022; gGlow.x = min(gGlow.x, tube);
  r = near(r, vec2(tube, 5.0));
  /* Walkways with hand rails. The rail is waist height, and that alone says how big the rest is. */
  vec3 w = p.y > -0.1 ? p - vec3(0.0, 0.74, 4.6) : p.z < 4.6 ? p - vec3(0.0, -1.02, 3.35) : p - vec3(0.0, -0.76, 5.9);
  float walk = box2(w.yz, vec2(0.016, 0.14));
  walk = min(walk, box2(vec2(abs(w.y - 0.085) - 0.025, w.z + 0.13), vec2(0.006)));
  walk = min(walk, box3(vec3(every(w.x, 0.15), w.y - 0.055, w.z + 0.13), vec3(0.005, 0.055, 0.005)));
  r = near(r, vec2(walk, 3.6));
  r = near(r, vec2(hoop(vec3(p.xy, p.z - 3.9 - 1.4 * clamp(floor((p.z - 3.2) / 1.4), 0.0, 2.0)), 0.92, vec2(0.05, 0.10)), 3.5));
  if (p.z > 7.0) {
    float id; vec3 f = p - vec3(0.0, 0.0, 8.6);
    r = near(r, vec2(hoop(f, 0.80, vec2(0.07, 0.16)), 3.0));
    vec2 b = spokes(f.xy, 5.0, gFan, id);
    r = near(r, vec2(box3(vec3(b, f.z), vec3(0.76, 0.05 + 0.20 * clamp(b.x, 0.0, 1.0), 0.03)) * 0.8, 3.0));
    r = near(r, vec2(9.3 - p.z, 6.0));                           // the furnace itself
  }
  return r;
}
/* The machine: ring gear, bolts, the gear train on both sides, two flywheels, and the core in its gimbal. */
vec2 machine(vec3 p) {
  float slab = max(0.75 - p.z, p.z - 3.02);
  if (slab > 0.25) return vec2(slab, 3.0);                       // far away: one plane stands in for all of it
  float id; vec3 q = p - vec3(0.0, 0.0, RING_Z);
  vec2 r = vec2(abs(q.z - 0.14) - 0.50, 3.0);                    // the ring and all it carries lie in one thick plate
  if (r.x < 0.1) {
    r = vec2(gear(q, 0.80, 40.0, gTurn.x, 0.085, 40.0), 9.1);
    r.x = max(r.x, 0.66 - length(p.xy));
    float l = length(p.xy);
    r = near(r, vec2(hoop(q - vec3(0.0, 0.0, 0.16), 0.63, vec2(0.022, 0.30)), 3.0));
    vec2 b = spokes(p.xy, 12.0, 0.2618, id);
    int k = int(mod(id + 12.0, 12.0));
    float reach = boltReach(k);
    r = near(r, vec2(box3(vec3(b.x - 0.56 + reach, b.y, q.z + 0.03), vec3(0.09, 0.030, 0.035)) * 0.9, 7.0));
    float tip = box3(vec3(b.x - 0.455 + reach, b.y, q.z + 0.03), vec3(0.014, 0.022, 0.026)); gGlow.x = min(gGlow.x, tip);
    r = near(r, vec2(tip * 0.9, 5.0));
    r = near(r, vec2(hoop(vec3(p.xy, abs(q.z - 0.16) - 0.27), 0.605, vec2(0.022, 0.022)), 7.0));
    vec2 beam = abs(p.xy); beam = vec2(beam.x * 0.788 + beam.y * 0.616, beam.y * 0.788 - beam.x * 0.616);
    r = near(r, vec2(max(box2(vec2(beam.y, q.z - 0.34), vec2(0.07, 0.06)), 0.64 - l), 3.0));
  }

  /* Half-turn symmetry: one copy is evaluated, and it is always the nearer one. */
  vec3 g = p; vec2 c1 = 1.08 * vec2(cos(DIR1), sin(DIR1)); if (dot(g.xy, c1) < 0.0) g.xy = -g.xy;
  g.xy -= c1;
  r = near(r, vec2(gear(g - vec3(0.0, 0.0, RING_Z), 0.28, 14.0, gTurn.y, 0.10, 5.0), 7.2));
  r = near(r, vec2(gear(g - vec3(0.0, 0.0, FRONT_Z), 0.42, 21.0, gTurn.y, 0.075, 5.0), 4.2));
  r = near(r, vec2(rod(g - vec3(0.0, 0.0, 2.1), 0.055, 0.75), 7.0));
  g.xy -= 0.62 * vec2(cos(DIR2), sin(DIR2));
  r = near(r, vec2(gear(g - vec3(0.0, 0.0, FRONT_Z), 0.20, 10.0, gTurn.z, 0.085, 4.0), 7.3));

  /* Flywheels stand edge-on in the other two corners, so you look along their rims. */
  g = p; if (g.x - g.y < 0.0) g.xy = -g.xy;
  g -= vec3(0.98, -0.72, 1.45); g.xz = g.xz * rot(1.22);
  r = near(r, vec2(gear(g, 0.50, 25.0, gTurn.w, 0.13, 6.0), 4.4));
  r = near(r, vec2(rod(g, 0.05, 0.42), 7.0));

  /* Core: a cage of three hoops round a ball of light. Bass drives it forward and swells it. */
  g = p - vec3(0.0, 0.0, 2.25 - gKick * 2.0);
  if (length(g) > 0.68) return near(r, vec2(length(g) - 0.56, 7.0));
  float ball = length(g) - 0.10 - gKick * 0.5; gGlow.x = min(gGlow.x, ball);
  r = near(r, vec2(ball, 8.0));
  g.yz = g.yz * gTilt; g.xz = g.xz * gSpinA;
  r = near(r, vec2(hoop(g, 0.36 + gKick, vec2(0.014, 0.035)), 7.0));
  g.yz = g.yz * gSpinB;
  r = near(r, vec2(hoop(g, 0.28 + gKick, vec2(0.012, 0.030)), 7.0));
  g.xz = g.xz * gSpinA;
  return near(r, vec2(hoop(g, 0.20 + gKick, vec2(0.010, 0.024)), 7.0));
}
/* A point in the turning part's own axes, so its machining marks turn with it. grain = which way the lathe cut. */
vec3 onPart(vec3 p, float part, out vec3 grain) {
  grain = vec3(0.0);
  if (part < 0.5 || part > 4.5) return vec3(p.x + p.y, p.z + 0.7 * (p.y - p.x), 0.0);
  float a = part < 1.5 ? gTurn.x : part < 2.5 ? gTurn.y : part < 3.5 ? gTurn.z : gTurn.w, flip = 1.0;
  if (part > 3.5) {
    if (p.x - p.y < 0.0) { p.xy = -p.xy; flip = -1.0; }
    p -= vec3(0.98, -0.72, 1.45); p.xz = p.xz * rot(1.22);
  } else if (part > 1.5) {
    vec2 c = 1.08 * vec2(cos(DIR1), sin(DIR1)); if (dot(p.xy, c) < 0.0) { p.xy = -p.xy; flip = -1.0; }
    p.xy -= c; if (part > 2.5) p.xy -= 0.62 * vec2(cos(DIR2), sin(DIR2));
  }
  grain = vec3(-p.y, p.x, 0.0) / max(length(p.xy), 1e-4);
  if (part > 3.5) grain.xz = rot(1.22) * grain.xz;
  grain.xy *= flip;
  return vec3(p.xy * rot(a), p.z);
}
/* A dark line every s units, never thinner than the pixels can show. */
float seam(float x, float s, float wide) { return smoothstep(wide, wide * 0.4, abs(every(x, s))); }
vec2 map(vec3 p) { return near(frame(p), near(chamber(p), machine(p))); }

/* Reflections come from this made-up surrounding: a long softbox above the opening, the core, the furnace. */
vec3 around(vec3 r, vec3 c1, vec3 c2) {
  return vec3(0.75, 0.88, 1.0) * smoothstep(0.45, 0.95, r.y - 0.4 * r.z) * 0.8 + c1 * 0.05 * smoothstep(-0.2, 0.9, -abs(r.y) + 0.6)
       + c2 * 0.35 * smoothstep(0.3, 1.0, r.z) + 0.015;
}
/* Colour of the surface at p, in linear light. */
vec3 surface(vec3 p, vec3 rd, float t, float id, vec3 core, float power) {
  float level = min(u_level, 1.5), high = min(u_high, 1.5), glint = 1.0 + 1.5 * high * sq(sin(u_time * 7.0 + p.x * 9.0 + p.z * 5.0)); vec3 c1 = lin(u_color), c2 = lin(u_color2), c3 = lin(u_color3), col = vec3(0.0);
  if (id > 4.5 && id < 6.5 || id > 7.5 && id < 8.5) {                        // lamps
    float run = id < 5.5 && p.z > 0.4 ? 0.35 + 1.5 * pow(0.5 + 0.5 * sin(p.z * 2.4 - u_time * 3.0), 6.0) + band(int(p.z * 2.5)) : 1.0;
    col = id > 7.5 ? mix(c1, vec3(1.0), 0.75 * sq(max(dot(normalize(p - core), -rd), 0.0))) * (0.8 + 1.6 * noise(p.xy * 28.0 + u_time * 1.5)) * (1.0 + 1.2 * power) : id > 5.5 ? c2 * 2.2 * exp(-3.0 * dot(p.xy, p.xy)) * (0.8 + 0.5 * level) : mix(c1, vec3(1.0), 0.25) * 1.6 * run * power;
  } else if (id > 0.5) {
    vec3 n = normalAt(p, max(0.0012, gPix * t * 0.7)), v = -rd;
    n = normalize(n + v * max(0.0, 0.08 - dot(n, v)));            // at a silhouette, turn the normal back towards the eye
    float ao = occlusion(p, n, 0.14 + 0.04 * t);
    /* material: base colour, how metallic, how sharp the highlight */
    float part = floor(fract(id + 0.001) * 10.0), kind = floor(id + 0.001), fine = gPix * (1.0 + t);
    vec3 cut, q = onPart(p, part, cut); float l0 = length(q.xy);
    float dirt = noise(q.xy * 9.0 + q.z * 5.0) * 0.5 + noise(q.xy * 37.0 + q.z * 23.0) * 0.5;
    float lathe = part > 0.5 && part < 4.5 ? noise(vec2(l0 * 190.0, 0.5)) : noise(q.xy * vec2(150.0, 11.0));
    vec3 base = c3 * 0.55; float metal = 0.85, sharp = 36.0, line = 0.0;
    if (kind < 1.5) { base = vec3(0.75, 0.72, 0.68); metal = 0.0; sharp = 4.0; }
    else if (kind < 2.5) {
      vec2 a = abs(p.xy) - gRoom; float along = a.x > a.y ? p.y : p.x;
      line = p.z > 0.3 ? max(seam(p.z, 0.55, max(0.012, fine)), seam(along, 0.42, max(0.012, fine))) : 0.0;
      base = (p.z < 0.3 ? vec3(0.42, 0.42, 0.40) : mix(vec3(0.10), c3 * 1.3, 0.6)) * (0.45 + 0.8 * dirt); metal = 0.0; sharp = 8.0;
    }
    else if (kind < 3.5) { line = p.z < 0.3 ? max(seam(p.x, 0.31, max(0.004, fine)), seam(p.y, 0.29, max(0.004, fine))) : 0.0; }
    else if (kind < 4.5) base = mix(c2, vec3(0.62, 0.40, 0.17), 0.7) * 0.62;
    else if (kind < 7.5) { base = vec3(0.26, 0.31, 0.36); sharp = 80.0; }
    else base = mix(c3, vec3(0.20, 0.24, 0.30), 0.4) * 0.75;
    if (part > 0.5 && part < 4.5) line = max(line, seam(l0 - 0.02, 0.083, max(0.0035, fine)) * 0.7);
    /* bolt heads round the rims: colour and a bent normal, no extra geometry */
    float at = part > 0.5 && part < 1.5 ? 0.695 : part > 1.5 && part < 2.5 ? 0.345 : part > 3.5 && part < 4.5 ? 0.425 : 0.0;
    if (at > 0.0 && abs(l0 - at) < 0.02) {
      float n1; vec2 b = spokes(q.xy, part < 1.5 ? 40.0 : part < 2.5 ? 21.0 : 25.0, 0.0, n1) - vec2(at, 0.0); float d1 = length(b);
      line = max(line, smoothstep(0.004, 0.0, abs(d1 - 0.013)) * 0.9);
      if (d1 < 0.012) n = normalize(n + vec3(b, 0.0) * 45.0 * smoothstep(0.006, 0.012, d1));
    }
    base *= (1.0 - 0.75 * line) * (0.84 + 0.16 * lathe) * (kind > 2.5 ? 0.75 + 0.35 * dirt : 1.0);
    sharp *= 0.4 + 1.2 * dirt;
    /* lamp 1: a cool work light above, just behind the opening. It casts the moving shadows. */
    vec3 l = vec3(-0.65, 1.05, 0.95) - p; float d = length(l); l /= d;
    float key = max(dot(n, l), 0.0); if (key > 0.01 && !LIGHT) key *= shadow(p + n * 0.012, l, d);
    vec3 h = normalize(l + v); float fr = 0.6 * pow(1.0 - max(dot(n, v), 0.0), 5.0), att = 4.2 / (0.3 + d * d * (0.7 + 0.3 * d));
    vec3 cool = vec3(0.80, 0.92, 1.0) * (1.0 + 0.25 * level);
    col = base * cool * key * att * (1.0 - 0.6 * metal) + mix(vec3(0.04), base, metal) * cool * key * att * pow(max(dot(n, h), 0.0), sharp) * sharp * 0.06;
    /* turned metal: the highlight spreads into two fans across the lathe marks */
    float turned = 1.0 - sq(dot(cut, h)); if (part > 0.5 && part < 4.5) col += base * cool * key * att * pow(max(turned, 0.0), 26.0) * (0.5 + 0.7 * lathe) * (1.1 + 0.7 * high * lathe);
    /* lamp 2: the core */
    l = core - p; d = length(l); l /= d;
    float cd = max(dot(n, l), 0.0) / (0.12 + d * d) * power;
    col += mix(base, vec3(dot(base, vec3(0.35))), 0.6) * c1 * cd * 0.8 + mix(vec3(0.04), base, metal) * c1 * cd * pow(max(dot(n, normalize(l + v)), 0.0), sharp) * 3.0;
    /* lamp 3: the furnace, lighting backs and edges from deep inside */
    l = normalize(vec3(0.0, 0.2, 9.0) - p);
    col += base * c2 * (0.06 + 0.94 * max(dot(n, l), 0.0)) * 0.55 * smoothstep(0.5, 6.0, p.z) * (part > 4.5 ? 0.25 : 1.0);
    /* room light falling in through the opening: its edge is cut by the opening itself */
    vec2 in_ = p.xy + vec2(-0.55, 0.80) * p.z; float open = smoothstep(0.0, 0.03 + 0.12 * p.z, -cut2(in_, gHole, 0.09));
    col += base * vec3(1.0, 0.95, 0.88) * max(dot(n, normalize(vec3(-0.55, 0.80, -1.0))), 0.0) * open * 1.5;
    /* reflection, rim light, fill */
    vec3 env = around(reflect(rd, n), c1, c2);
    col += env * mix(vec3(0.03 + 0.5 * fr), base + fr, metal) * (0.35 + 0.65 * ao);
    col += c1 * fr * 0.22 * (0.6 + power);
    col += base * (c3 * 0.4 + 0.02) * (0.6 + 0.5 * n.y);
    col *= mix(0.25, 1.0, ao);
    /* runway lights on the far hoops: the spectrum runs down the hall */
    if (part > 4.5 && part < 5.5) { float id2; vec2 b = spokes(p.xy, 10.0, 0.314, id2); col += c2 * smoothstep(0.035, 0.015, length(vec2(b.x - 0.89, b.y))) * step(n.z, -0.5) * (1.2 + 5.0 * band(int(p.z * 3.0))) * glint; }
    if (part > 5.5) col += c2 * step(n.z, -0.5) * smoothstep(0.022, 0.010, abs(every(p.x, 0.30))) * smoothstep(0.02, 0.0, abs(p.y + (p.z < 4.6 ? 1.02 : 0.76))) * (1.5 + 3.0 * band(9)) * glint;
    /* lamps on the ribs, each with its pool of light */
    if (kind > 1.5 && kind < 2.5 && p.z > 0.3) {
      vec2 a = abs(p.xy) - gRoom; float along = every((a.x > a.y ? p.y : p.x) - 0.21, 0.42), deep = max(a.x, a.y) + 0.10, z = every(p.z - 0.5, 1.1);
      vec3 warm = mix(c2, vec3(1.0, 0.8, 0.6), 0.4) * (0.5 + 1.2 * band(int(p.z * 3.0)));
      col += warm * (base * 3.6 * exp(-60.0 * along * along - 16.0 * z * z) + 1.8 * glint * step(n.z, -0.6) * smoothstep(0.024, 0.012, length(vec2(along, deep))));
    }
  }
  return col;
}
vec3 design(vec2 uv) {
  setup();
  float bass = min(u_bass, 1.5), high = min(u_high, 1.5), beat = min(u_beat, 1.5), level = min(u_level, 1.5);
  vec3 c1 = lin(u_color), c2 = lin(u_color2), c3 = lin(u_color3);
  vec2 w = wallPoint(uv); gPix = clamp(length(fwidth(w)) * 0.7, 0.0004, 0.02);
  float inside = -cut2(w, gHole, 0.09), power = 0.75 + 0.5 * bass + 0.9 * beat;

  /* Outside the opening the real wall shows. Only the light that leaks onto it is drawn, fading to nothing. */
  vec2 e = wallHalf() - abs(w);
  float off = min(inside, 0.0);
  vec3 leak = (c1 * 0.16 * power * exp(off * 48.0) + vec3(0.10) * exp(off * 200.0)) * smoothstep(0.0, 0.05, min(e.x, e.y));
  if (inside < -gPix) return film(leak);

  /* The eye drifts a few centimetres: near and far slide against each other while the opening stays put. */
  vec2 eye = vec2(0.10 * sin(u_time * 0.31), 0.05 + 0.03 * sin(u_time * 0.23 + 1.0));
  vec3 ro = vec3(w, 0.0), rd = eyeRay(w, eye), core = vec3(0.0, 0.0, 2.25 - gKick * 2.0);
  vec2 hit, glow; vec3 edge; march(ro, rd, 11.0, hit, edge, glow);
  /* Layer 0 is what the ray hit. Layer 1, only where the ray brushed an edge, softens that edge. */
  vec3 col = vec3(0.0); float t = hit.x;
  for (int k = 0; k < 2; k++) {
    float at = k == 0 ? hit.x : edge.x, id = k == 0 ? hit.y : edge.y; vec3 p = ro + rd * at;
    vec3 c = surface(p, rd, at, id, core, power);
    /* air: far things sink into blue haze, warmer towards the furnace */
    vec3 air = c3 * 0.10 + c2 * 0.07 * exp(-2.2 * dot(p.xy, p.xy) / (1.0 + 0.1 * at)) * smoothstep(2.0, 9.0, at);
    c = mix(air, c, exp(-0.010 * at * at - 0.015 * at));
    col = k == 0 ? c : mix(col, c, edge.z);
    if (LIGHT || edge.z < 0.02) break;
  }
  col += c1 * haze(ro, rd, core, t) * 0.010 * power + c1 * glow.x * 0.55 * power + c2 * haze(ro, rd, vec3(0.0, 0.0, 8.2), t) * 0.012 * (0.8 + level);

  /* sparks where the ring meets its pinions */
  for (int i = 0; i < 10; i++) {
    float f = float(i), life = fract(u_time * (1.1 + 0.13 * f) + f * 0.37), n0 = floor(u_time * (1.1 + 0.13 * f) + f * 0.37), s = mod(f, 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 k = hash2(vec2(f, n0)) - 0.5;
    vec3 a = vec3(s * 0.80 * vec2(cos(DIR1), sin(DIR1)), RING_Z - 0.1) + vec3(k.x * 0.8, 0.25 + k.y, -0.6 - k.x) * life * 0.7 - vec3(0.0, 0.9, 0.0) * life * life;
    float b = dot(a - ro, rd); if (b > t || b < 0.0) continue;
    float q = length(ro + rd * b - a);
    col += mix(c2, vec3(1.0), 0.5) * smoothstep(0.012 + 0.008 * high, 0.0, q) * (1.0 - life) * step(0.55 - 0.6 * high, hash(vec2(n0, f + 5.0))) * (0.8 + 4.0 * high);
  }
  /* blend the last pixel of the cut edge into the wall */
  return clamp(film(mix(leak, col, smoothstep(-gPix, gPix, inside))), 0.0, 1.0);
}`);
