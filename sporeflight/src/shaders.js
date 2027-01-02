// ============================================================================
// WGSL sources
// ============================================================================

const W_NOISE = /*wgsl*/`
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn h31(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn h33(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
fn vn(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3f(1., 0., 0.)), u.x), mix(h31(i + vec3f(0., 1., 0.)), h31(i + vec3f(1., 1., 0.)), u.x), u.y),
             mix(mix(h31(i + vec3f(0., 0., 1.)), h31(i + vec3f(1., 0., 1.)), u.x), mix(h31(i + vec3f(0., 1., 1.)), h31(i + vec3f(1., 1., 1.)), u.x), u.y), u.z);
}
fn fbm(p: vec3f, n: i32) -> f32 {
  var a = .5; var s = 0.; var q = p;
  for (var i = 0; i < n; i++) { s += a * vn(q); q = q * 2.03 + vec3f(17.1, 31.7, 5.3); a *= .5; }
  return s / (1. - 2. * a);
}
fn wor(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); var d = 9.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { for (var z = -1; z <= 1; z++) {
    let o = vec3f(f32(x), f32(y), f32(z)); let r = o + h33(i + o) - f; d = min(d, dot(r, r));
  } } }
  return sqrt(d);
}
`;

// ---------------------------------------------------------------- terrain density (compute)
const W_DENS = W_NOISE + /*wgsl*/`
struct U { n: vec4u, o: vec4f };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read_write> D: array<f32>;
fn smax(a: f32, b: f32, k: f32) -> f32 { let h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }
fn smin(a: f32, b: f32, k: f32) -> f32 { return -smax(-a, -b, k); }
fn seg2(p: vec2f, a: vec2f, b: vec2f) -> f32 { let pa = p - a; let ba = b - a; let h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.); return length(pa - ba * h); }
fn seg3(p: vec3f, a: vec3f, b: vec3f) -> f32 { let pa = p - a; let ba = b - a; let h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.); return length(pa - ba * h); }
${[`
// forest floor: hummocks and hollows, a flight lane down the middle, birch roots breaking the surface
fn dens(p: vec3f) -> f32 {
  let n = fbm(vec3f(p.xz * .021, 3.), 4) - .5;
  var g = -46. + 21. * n + 3.4 * (fbm(vec3f(p.xz * .1, 9.), 3) - .5) - 5. * exp(-pow((p.x + 2.) / 20., 2.)) + 9. * ss(95., 165., length(p.xz));
  var d = g - p.y;
  let w = (vec3f(fbm(p * .05 + 11., 3), fbm(p * .05 + 47., 3), fbm(p * .05 + 83., 3)) - .5) * vec3f(16., 5., 16.);
  let q = p + w;
  d = smax(d, 5.2 - seg3(q, vec3f(-66., -44., -94.), vec3f(-31., -45., -47.)), 4.);
  d = smax(d, 3.6 - seg3(q, vec3f(-31., -45., -47.), vec3f(6., -50., -30.)), 4.);
  d = smax(d, 4.4 - seg3(q, vec3f(70., -45., -112.), vec3f(44., -45., -40.)), 4.);
  d = smax(d, 3. - seg3(q, vec3f(44., -45., -40.), vec3f(50., -47., 20.)), 4.);
  return d + (fbm(p * .5, 3) - .5) * 1.3;
}`, `
// a stack of gills: walls 30 units (0.12 mm) thick, 44 units (0.18 mm) apart, rounded at the lower edge
fn dens(p: vec3f) -> f32 {
  let w = p.x + 7. * sin(p.z * .019 + .6) + 2.5 * sin(p.y * .035 + p.z * .011) + 9. * (fbm(vec3f(p.yz * .017, 2.), 3) - .5);
  var d = abs(w - 74. * round(w / 74.)) - 22.;
  d += (fbm(p * .13, 3) - .5) * 3.2;
  return smin(d, (p.y + 54. + 3. * sin(p.z * .05)) * .9, 14.);
}`, `
// a hollow log lying along z: fibrous walls drawn out along the grain, cracks overhead, a floor of crumbled wood
fn dens(p: vec3f) -> f32 {
  let c = vec2f(9. * sin(p.z * .021), -26. + 3. * sin(p.z * .033 + 1.));
  let q = p.xy - c;
  let a = atan2(q.y, q.x);
  let e = length(q / vec2f(55., 23. + 4. * sin(p.z * .027 + 2.)));
  var d = (e - 1.) * 27.;
  d += 11. * (fbm(vec3f(p.xy * .085, p.z * .013), 4) - .5);
  d += 5. * (fbm(vec3f(p.xy * .30, p.z * .022 + 9.), 3) - .5);
  d += 1.5 * (1. - abs(2. * fbm(vec3f(p.xy * .75, p.z * .04), 3) - 1.)) - .9;
  // ribs of sounder wood left standing
  let w = (vec3f(fbm(p * .05 + 11., 3), fbm(p * .05 + 47., 3), fbm(p * .05 + 83., 3)) - .5) * 14.;
  let b = p + w;
  d = smax(d, 4.6 - seg3(b, vec3f(-52., -44., -58.), vec3f(-22., 0., -96.)) + 1.5 * fbm(vec3f(p.xy * .5, p.z * .08), 2), 5.);
  d = smax(d, 4. - seg3(b, vec3f(58., -42., -84.), vec3f(20., 2., -60.)) + 1.5 * fbm(vec3f(p.xy * .5, p.z * .08), 2), 5.);
  d = smax(d, -43. + 7. * (fbm(vec3f(p.xz * .05, 4.), 4) - .5) + 2. * fbm(vec3f(p.xz * .3, 1.), 2) - p.y, 5.);
  for (var i = 0; i < 4; i++) {
    let k = array<vec4f, 4>(vec4f(-10., -34., 2.6, 30.), vec4f(18., -118., 3.4, 26.), vec4f(-26., 40., 1.8, 16.), vec4f(4., 96., 3., 24.))[i];
    d = smin(d, max(max(abs(p.x - k.x - 7. * (fbm(vec3f(p.z * .07, p.y * .05, k.x), 3) - .5)) - k.z, abs(p.z - k.y) - k.w), -22. - p.y), 1.5);
  }
  return min(d, 3.4 - p.y);
}`, `
// dunes: long soft ridges across the wind, and rock walls far out
fn dens(p: vec3f) -> f32 {
  let r = length(p.xz); let u = p.x * .8 + p.z * .6 + 26. * fbm(vec3f(p.xz * .012, 5.), 3);
  let k = 1. - abs(sin(u * .035)); var g = -45. + 8. * k * k * fbm(vec3f(p.xz * .009, 2.), 3) + 9. * (fbm(vec3f(p.xz * .013, 8.), 4) - .5);
  let m = fbm(vec3f(p.xz * .02, 21.), 4); g += 46. * ss(.50, .62, m + .20 * ss(150., 190., r)) * ss(138., 172., r);
  return g - p.y;
}`][SC]}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= u.n.xyz)) { return; }
  var d = dens(u.o.xyz + vec3f(id) * u.o.w);
  if (id.x == 0u || id.z == 0u || id.x == u.n.x - 1u || id.z == u.n.z - 1u || id.y == u.n.y - 1u) { d = -1.; }
  D[id.x + u.n.x * (id.y + u.n.y * id.z)] = d;
}
`;

// ---------------------------------------------------------------- fullscreen helpers
const W_FS = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0., 1.); }
`;

// rock detail texture (tileable): rg = slope, b = height, a = mottling
const W_DETAIL = W_NOISE + W_FS + /*wgsl*/`
fn hp(p: vec2f, per: f32) -> f32 { return h31(vec3f(p - per * floor(p / per), per)); }
fn tn(p: vec2f, per: f32) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(hp(i, per), hp(i + vec2f(1., 0.), per), u.x), mix(hp(i + vec2f(0., 1.), per), hp(i + vec2f(1., 1.), per), u.x), u.y);
}
fn tf(uv: vec2f, per: f32, n: i32) -> f32 { var a = .5; var s = 0.; var pr = per; for (var i = 0; i < n; i++) { s += a * tn(uv * pr + f32(i) * 7.3, pr); pr *= 2.; a *= .5; } return s / (1. - 2. * a); }
fn tw(p: vec2f, per: f32) -> vec3f {
  let i = floor(p); let f = fract(p); var d = vec2f(9.); var id = 0.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) {
    let o = vec2f(f32(x), f32(y)); let c = i + o; let cw = c - per * floor(c / per);
    let hh = h33(vec3f(cw, per)); let r = o + hh.xy - f; let l = dot(r, r);
    if (l < d.x) { d.y = d.x; d.x = l; id = hh.z; } else if (l < d.y) { d.y = l; }
  } }
  return vec3f(sqrt(d), id);
}
fn H(uv: vec2f) -> f32 {
  let wq = uv + .11 * (vec2f(tf(uv, 3., 4), tf(uv + .5, 3., 4)) - .5);
  let f = tf(wq, 3., 8);
  let r1 = 1. - abs(tf(wq + 1.7, 5., 6) * 2. - 1.);
  let cr = min(abs(tf(wq + 4.1, 4., 5) * 2. - 1.) * 7., 1.);
  let cr2 = min(abs(tf(wq.yx + 2.3, 9., 4) * 2. - 1.) * 9., 1.);
  let pt = tw(wq * 29., 29.);
  let pit = (1. - ss(.0, .34, pt.x)) * step(.62, pt.z);
  return f * .50 + r1 * r1 * .24 + cr * cr2 * .26 - pit * .07;
}
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = fc.xy / 1024.; let e = 1. / 1024.;
  let h = H(uv);
  let gx = H(uv + vec2f(e, 0.)) - H(uv - vec2f(e, 0.)); let gy = H(uv + vec2f(0., e)) - H(uv - vec2f(0., e));
  let s = clamp(vec2f(gx, gy) * 1024. * .5 * .075, vec2f(-1.), vec2f(1.));
  return vec4f(-s * .5 + .5, h, tf(uv + 3.7, 3., 5));
}
`;

// blit / mip / bloom chain
const W_BLIT = W_FS + /*wgsl*/`
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var s: sampler;
fn uvOf(fc: vec4f, k: f32) -> vec2f { return fc.xy * k / vec2f(textureDimensions(t)); }
@fragment fn fsMip(@builtin(position) fc: vec4f) -> @location(0) vec4f { return textureSampleLevel(t, s, uvOf(fc, 2.), 0.); }
fn kar(c: vec3f) -> vec4f { let w = 1. / (1. + max(c.r, max(c.g, c.b))); return vec4f(c * w, w); }
@fragment fn fsDown0(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, 2.); let e = 1. / vec2f(textureDimensions(t));
  let a = kar(min(textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.).rgb, vec3f(24.)));
  let b = kar(min(textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.).rgb, vec3f(24.)));
  let c = kar(min(textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.).rgb, vec3f(24.)));
  let d = kar(min(textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.).rgb, vec3f(24.)));
  let m = a + b + c + d;
  return vec4f(m.rgb / m.a, 1.);
}
@fragment fn fsDown(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, 2.); let e = 1. / vec2f(textureDimensions(t));
  return (textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.)
        + textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.)) * .25;
}
@fragment fn fsUp(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, .5); let e = .75 / vec2f(textureDimensions(t));
  return (textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.)
        + textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.)) * .25;
}
`;

// animated water texture: r = caustic, ba = surface slope
const W_WATER = W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> tm: vec4f;
fn hp(p: vec2f) -> f32 { let q = p - 8. * floor(p / 8.); return fract(sin(dot(q, vec2f(12.9898, 78.233))) * 43758.5453); }
// sunlight through the canopy: overlapping soft round images of the sun
fn caus(uv: vec2f, t: f32) -> f32 {
  var s = 0.;
  for (var k = 0; k < 2; k++) {
    let p = uv * 8. + f32(k) * 3.5 + .12 * vec2f(sin(t * .31 + f32(k)), cos(t * .23)); let i = floor(p);
    for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) {
      let c = i + vec2f(f32(x), f32(y)); let h = hp(c + f32(k) * 3.);
      let o = vec2f(hp(c + 1.7), hp(c + 4.1)); let r = .25 + .55 * hp(c + 2.3);
      let d = length(c + o - p); s += step(.4, h) * (1. - smoothstep(r * .55, r, d)) * .6;
    } }
  }
  return min(s, 1.);
}
const WK = array<vec3f, 10>(vec3f(1., 2., 1.), vec3f(-2., 1., .9), vec3f(3., 1., .6), vec3f(1., -4., .5), vec3f(4., 3., .4),
  vec3f(-3., 5., .32), vec3f(6., -2., .28), vec3f(5., 7., .2), vec3f(-8., 3., .18), vec3f(2., 11., .14));
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = fc.xy / ${WATER}.; let t = tm.x;
  let c = caus(uv, t * .45 + 23.);
  let wu = uv + .02 * vec2f(sin(6.2831853 * (uv.y * 2. + .1 * t)), cos(6.2831853 * (uv.x * 3. - .07 * t)));
  var s = vec2f(0.);
  for (var i = 0; i < 10; i++) {
    let k = WK[i];
    s += k.xy * k.z * cos(dot(k.xy, wu) * 6.2831853 + t * (.5 + .35 * sqrt(length(k.xy))) * select(-1., 1., (i & 1) == 0) + f32(i) * 1.7);
  }
  return vec4f(c, c, s * .06);
}
`;

// ---------------------------------------------------------------- shared scene code
const S_G = /*wgsl*/`
struct G { vp: mat4x4f, sm: mat4x4f, cam: vec4f, right: vec4f, up: vec4f, fwd: vec4f, sun: vec4f, res: vec4f, mis: vec4f, lamp: vec4f, grow: vec4f, cargo: vec4f };
${[`
const SIG = vec3f(.0036, .0033, .0042); const FOGC = vec3f(.17, .20, .085); const FPH = 2.4;
const SUNC = vec3f(5., 3.9, 2.3); const AMBU = vec3f(.17, .24, .24); const AMBD = vec3f(.10, .085, .035);
const GLOW = vec3f(0.); const LAMP = vec3f(1., .72, .38);`, `
const SIG = vec3f(.0070, .0110, .0125); const FOGC = vec3f(.27, .075, .050); const FPH = .9;
const SUNC = vec3f(3.3, 2.45, 1.85); const AMBU = vec3f(.085, .035, .035); const AMBD = vec3f(.24, .13, .10);
const GLOW = vec3f(0.); const LAMP = vec3f(1., .80, .55);`, `
const SIG = vec3f(.0105, .0092, .0088); const FOGC = vec3f(.007, .015, .026); const FPH = .6;
const SUNC = vec3f(.50, .68, .98); const AMBU = vec3f(.012, .019, .030); const AMBD = vec3f(.005, .009, .012);
const GLOW = vec3f(.055, .56, .19); const LAMP = vec3f(1., .66, .34);`, `
const SIG = vec3f(.0011, .0013, .0017); const FOGC = vec3f(.62, .52, .43); const FPH = .8;
const SUNC = vec3f(2.75, 2.0, 1.28); const AMBU = vec3f(.27, .36, .50); const AMBD = vec3f(.25, .18, .12);
const GLOW = vec3f(9.5, 7.2, 4.9); const LAMP = vec3f(1., .82, .58);
// power of the pod that p is in (the main dome always has some); pad: how far its windows stand out
const PD = array<vec4f, 5>(${SC === 3 ? [1,2,3,4,5].map((i) => { const p = PODS[i], o = wpos(p, 0, 0, 0); return `vec4f(${o[0]}.0, ${o[2]}.0, ${max(...p.prof.map((q) => q[1])) * K + 2}.0, ${o[1] + p.prof[0][0] * K - 3}.0)`.replace(/(\.\d+)\.0/g, '$1'); }).join(', ') : ''});
fn pwr(p: vec3f) -> f32 {
  for (var i = 0; i < 5; i++) { let c = PD[i]; if (distance(p.xz, c.xy) < c.z && p.y > c.w) { return select(g.cargo.w, g.grow[min(i, 3)], i < 4); } }
  return 1.;
}`][SC]}
${SC === 3 ? '' : 'fn pwr(p: vec3f) -> f32 { return 1.; }'}
const SC = ${SC};
const TAU = 6.2831853;
const LOW = ${LV > 1};
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(.06711056, .00583715)))); }
fn hs(x: f32) -> f32 { return fract(sin(x * 127.1) * 43758.5453); }
fn sg(z: f32) -> vec3f { return SIG; }
fn fin(c: vec3f) -> vec4f { return vec4f(min(max(c, vec3f(0.)), vec3f(40.)), 1.); }
fn hs2(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
// what lies beyond the world, far out of focus
fn skyC(rd: vec3f, sun: vec3f) -> vec3f {
  let mu = max(dot(rd, sun), 0.);
  if (SC == 1) { return mix(vec3f(1.15, .80, .62), vec3f(.34, .11, .08), ss(-.5, .6, rd.y)); }
  if (SC == 2) { 
    // night beyond the log: moonlit haze low down, black crowns, a few stars
    let tr = ss(-.10, .10, rd.y - .10 * hs2(floor(vec2f(rd.x / max(-rd.z, .1) * 40., 1.))) - .07 * sin(rd.x * 30.));
    let st = vec2f(atan2(rd.x, rd.z), rd.y) * 70.; let si = floor(st); let sd = length(fract(st) - .5) ;
    return mix(vec3f(.020, .040, .062), vec3f(.010, .022, .046), ss(.0, .9, rd.y)) * mix(.45, 1., tr) + vec3f(.5, .6, .8) * step(.95, hs2(si)) * ss(.09, .02, sd) * ss(.3, .5, rd.y); }
  if (SC == 3) { // pale dusty sky, a ringed moon, and mesas on the horizon
    var s = mix(vec3f(1.0, .82, .62), vec3f(.30, .46, .66), ss(-.02, .55, rd.y)); s = mix(s, vec3f(.62, .50, .38), ss(.0, -.25, rd.y));
    s += vec3f(1., .72, .40) * (pow(mu, 8.) * .35 + pow(mu, 90.) * .9) + vec3f(14., 10., 6.) * ss(.99955, .9998, mu);
    let m = normalize(vec3f(.42, .34, -.84)); let a = normalize(cross(vec3f(0., 1., 0.), m)); let b = cross(m, a); let q = vec2f(dot(rd, a), dot(rd, b)); 
    if (dot(rd, m) > 0.) {
      let r = length(q) / .105; let n = vec3f(q / .105, sqrt(max(0., 1. - r * r))); let lit = sat(dot(n, normalize(vec3f(-.75, .35, .3)))); let band = .9 + .1 * sin(q.y * 190. + 3. * sin(q.x * 30.));
      s = mix(s, s * .72 + vec3f(.62, .55, .50) * lit * band, ss(1., .985, r) * .8);
      let e = length(vec2f(q.x * .94 + q.y * .34, (q.y * .94 - q.x * .34) * 4.6)) / .105; let front = step(0., -(q.y * .94 - q.x * .34));
      s += vec3f(.34, .29, .24) * ss(1.35, 1.4, e) * ss(2.1, 2.05, e) * (.55 + .45 * sin(e * 46.)) * max(front, step(1., r)) * .6;
    }
    let w = atan2(rd.x, -rd.z); let h = .035 + .03 * step(.35, hs(floor(w * 5.))) * ss(.0, .12, fract(w * 5.)) * ss(1., .86, fract(w * 5.)) + .012 * sin(w * 9.) + .006 * sin(w * 31.);
    let f = .5 + .5 * sin(w * 160. + 4. * sin(w * 23.)); s = mix(s, mix(vec3f(.72, .52, .40), vec3f(.86, .66, .50), f * .4) * (.85 + .5 * mu), ss(h, h - .004, rd.y) * ss(-.3, .0, rd.y) * .75);
    return s;
  }
  let az = atan2(rd.x, -rd.z);
  var c = mix(vec3f(.17, .21, .08), vec3f(.36, .46, .24), ss(-.02, .5, rd.y)) * (.55 + .5 * rd.y);
  c += vec3f(1., .85, .5) * (pow(mu, 5.) * .55 + pow(mu, 60.) * 1.5);
  // foliage: soft discs of light and dark
  for (var k = 0; k < 3; k++) {
    let f = 7. + 5. * f32(k); let p = vec2f(az, rd.y * 1.1) * f + f32(k) * 5.3; let i = floor(p);
    for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) {
      let g = i + vec2f(f32(x), f32(y)); let h = hs2(g + f32(k) * 17.);
      let r = .35 + .4 * hs2(g + 9.1); let d = length(g + vec2f(hs2(g + 2.2), hs2(g + 5.7)) - p);
      let m = 1. - ss(r * .78, r, d);
      c += m * step(.45, h) * mix(vec3f(-.10, -.08, -.06), mix(vec3f(.30, .34, .07), vec3f(.46, .30, .07), hs2(g + 3.3)), step(.66, h)) * (.35 + 1.4 * mu) * ss(-.15, .25, rd.y);
    } }
  }
  // distant trunks
  for (var k = 0; k < 2; k++) {
    let f = 5. + 4. * f32(k); let p = az * f + f32(k) * 2.4; let i = floor(p); let h = hs(i + f32(k) * 31.);
    let w = (.06 + .1 * hs(i + 7.)); let e = ss(w + .07, w, abs(fract(p) - .3 - .4 * h + rd.y * .1 * (h - .5)));
    c = mix(c, vec3f(.17, .18, .11) * (.8 + .8 * mu), e * step(.35, h) * (.75 - .25 * f32(k)));
  }
  return max(c, vec3f(.02));
}
fn fogIn(ro: vec3f, rd: vec3f, d: f32, z: f32, sun: vec3f) -> vec3f {
  let mu = max(dot(rd, sun), 0.); var c = FOGC * (1. + FPH * mu * mu * mu * mu);
  if (SC == 1) { c = mix(c * vec3f(1.25, 1.35, 1.4), c * vec3f(.62, .5, .48), ss(-.7, .8, rd.y)); }
  return c * (1. - exp(-SIG * d));
}
`;

const S_B = S_G + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var sR: sampler;
@group(0) @binding(2) var sC: sampler;
@group(0) @binding(3) var sS: sampler_comparison;
@group(0) @binding(4) var tSh: texture_depth_2d;
@group(0) @binding(5) var tW: texture_2d<f32>;
@group(0) @binding(6) var tD: texture_2d<f32>;
@group(0) @binding(7) var tV: texture_3d<f32>;
@group(0) @binding(8) var tM: texture_2d<f32>;
fn shUV(p: vec3f) -> vec3f { let s = g.sm * vec4f(p, 1.); return vec3f(s.x * .5 + .5, .5 - s.y * .5, s.z - .0007); }
fn shadow1(p: vec3f) -> f32 { let s = shUV(p); return textureSampleCompareLevel(tSh, sS, s.xy, s.z); }
fn shadow4(p: vec3f) -> f32 {
  let s = shUV(p); let e = 1.8 / ${SHADOW}.;
  return (textureSampleCompareLevel(tSh, sS, s.xy + vec2f(-e, -e), s.z) + textureSampleCompareLevel(tSh, sS, s.xy + vec2f(e, -e), s.z)
        + textureSampleCompareLevel(tSh, sS, s.xy + vec2f(-e, e), s.z) + textureSampleCompareLevel(tSh, sS, s.xy + vec2f(e, e), s.z)) * .25;
}
fn shadow9(p: vec3f) -> f32 {
  if (LOW) { return shadow1(p); }
  let s = shUV(p); let e = 2.1 / ${SHADOW}.; var a = 0.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { a += textureSampleCompareLevel(tSh, sS, s.xy + vec2f(f32(x), f32(y)) * e, s.z); } }
  return a / 9.;
}
fn cuv(p: vec3f) -> vec2f { return p.xz - g.sun.xz * (p.y / g.sun.y); }
fn caus(p: vec3f, d: f32) -> vec3f { let q = textureSample(tW, sR, cuv(p) / 150.).r; return vec3f(select(.4, .05 + .62 * q, SC == 0)); }
fn caus2(p: vec3f, d: f32) -> f32 { return caus(p, d).g * 1.5; }
fn sunE(y: f32, z: f32) -> vec3f { return SUNC; }
fn vol(p: vec3f) -> vec4f { return textureSampleLevel(tV, sC, (p - vec3f(${OX}., ${OY}., ${OZ}.)) / vec3f(${NX * VS}., ${NY * VS}., ${NZ * VS}.), 0.) * vec4f(1., 1., pwr(p), 1.); }
fn amb(p: vec3f, n: vec3f, sky: f32, z: f32) -> vec3f {
  let up = n.y * .5 + .5; let k = select(select(.25 + .75 * sky, .55 + .45 * sky, SC == 1), .05 + .95 * sky, SC == 3);
  return mix(AMBD, AMBU, up * up) * k + GLOW * vol(p + n * 2.).b * .17 * select(1., .78 + .3 * n.y, SC == 3);
}
fn zone(p: vec3f) -> f32 { return 0.; }
fn side(p: vec3f, n: vec3f, open: f32, z: f32) -> vec3f { return FOGC * open * (1. - abs(n.y)) * .45; }
// the ship's lights
fn lampE(p: vec3f, n: vec3f, wrap: f32) -> vec3f { let v = g.lamp.xyz - p; let d2 = dot(v, v); return LAMP * g.lamp.w * max(dot(n, v) / sqrt(d2) + wrap, 0.) / (1. + wrap) * 9. / (5. + d2); }
// skylight at most 150 m along the ray: past that, terrain and the background behind it (vsB) get the same haze
fn fog(c: vec3f, wp: vec3f, z: f32) -> vec3f {
  let v = wp - g.cam.xyz; let d = length(v); let rd = v / d;
  return c * exp(-SIG * d) + fogIn(g.cam.xyz, rd, d, z, g.sun.xyz) * select(.58 + .42 * vol(g.cam.xyz + rd * min(d, 150.)).g, .04 + .96 * vol(g.cam.xyz + rd * d * .7).g, SC == 3);
}
fn qrot(q: vec4f, v: vec3f) -> vec3f { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;

// ---------------------------------------------------------------- solid meshes (terrain, rocks, set pieces, sponges, coral)
const W_SOLID = S_B + /*wgsl*/`
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) a: vec4f, @location(3) b: vec4f, @location(4) c: vec4f };
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) on: vec3f,
  @location(4) @interpolate(flat) m: vec4f, @location(5) @interpolate(flat) q: vec4f, @location(6) ao: f32 };
@vertex fn vs(i: VI) -> VO {
  var o: VO;
  var sc = i.a.w;
  var w = i.a.xyz + qrot(i.b, i.p * sc);
  w.y += sin(g.cam.w * .3 + i.c.y * 40.) * i.c.w;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = qrot(i.b, i.n.xyz); o.op = i.p * i.a.w + i.c.y * 37.; o.on = i.n.xyz;
  o.m = i.c; o.q = i.b; o.ao = i.n.w;
  return o;
}
struct TP { h: f32, c: f32, n: vec3f };
fn tri(p: vec3f, n: vec3f, s: f32) -> TP {
  var w = pow(abs(n), vec3f(4.)); w /= (w.x + w.y + w.z);
  let x = textureSample(tD, sR, p.zy * s); let y = textureSample(tD, sR, p.xz * s); let z = textureSample(tD, sR, p.xy * s);
  var o: TP;
  o.h = x.b * w.x + y.b * w.y + z.b * w.z;
  o.c = x.a * w.x + y.a * w.y + z.a * w.z;
  let a = x.rg * 2. - 1.; let b = y.rg * 2. - 1.; let c = z.rg * 2. - 1.;
  o.n = vec3f(0., a.y, a.x) * w.x + vec3f(b.x, 0., b.y) * w.y + vec3f(c.x, c.y, 0.) * w.z;
  return o;
}
@fragment fn fs(i: VO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let mat = i32(i.m.x + .5); let sd = i.m.y; let fl_ = select(-1., 1., ff);
  let on = normalize(i.on) * fl_; let n0 = normalize(i.n) * fl_;
  let dist = length(i.wp - g.cam.xyz);
  let ts = select(1., i.m.z, mat >= 2);
  let A = tri(i.op, on, .1 * ts); let B = tri(i.op, on, .43 * ts); let C = tri(i.op, on, 1.9 * ts); let F = tri(i.op, on, 6.7 * ts); let fk = ss(10., 1.5, dist) * f32(mat <= 1);
  let lp = i.op - sd * 37.; // position in the mesh, at world scale
  let stz = textureSample(tD, sR, vec2f(i.wp.z * .0045 + .3, (i.wp.x * .8 + i.wp.y) * .17));
  let stz2 = textureSample(tD, sR, vec2f(i.wp.z * .014, (i.wp.x - i.wp.y * .7) * .55));
  let big2 = textureSample(tD, sR, i.op.zx * .031 + i.op.y * .043 + .37).a;
  let an = atan2(lp.z, lp.x);
  let bark = textureSampleLevel(tD, sR, vec2f(an * .8, lp.y * .05), 0.); let bark2 = textureSampleLevel(tD, sR, vec2f(an * .32, lp.y * .012), 0.);
  let fib = textureSampleLevel(tD, sR, vec2f(an * 2.5, lp.y * .02), 1.);
  let gm = textureSample(tM, sC, i.wp.xz / 384. + .5);
  let ca = caus(i.wp, dist);
  let hgt = A.h * .5 + B.h * .35 + C.h * .15;
  let L = g.sun.xyz; let V = normalize(g.cam.xyz - i.wp);
  // alb colour, thr light let through from behind, flu scattered glow, emi own light
  var bump = 1.; var gloss = .1; var alb = vec3f(.3); var emi = vec3f(0.); var vao = 1.; var thr = vec3f(0.); var sss = 0.; var grain = vec3f(0.);
  let sp = .9 + .2 * hs(sd * 91.); var hg2 = ss(.12, .5, hgt);
  if (SC == 0 && mat <= 1) { // humus, rotting litter, moss carpet; twigs
    alb = mix(vec3f(.055, .034, .018), vec3f(.20, .125, .06), sat(hgt * 1.3 - .15)) * mix(.7, 1.25, B.c);
    alb = mix(alb, vec3f(.30, .17, .06) * (.5 + .7 * C.h), ss(.56, .68, C.c * .6 + B.h * .45) * .7);
    if (mat == 0) { alb = mix(alb, vec3f(.055, .10, .018) * (.4 + 1.2 * C.h), ss(.2, .7, gm.r) * .9); } else { alb = mix(vec3f(.10, .07, .05), vec3f(.26, .21, .16), B.h) * (.6 + .6 * C.h); }
    bump = 1.8; gloss = .12;
    if (mat == 0) { // new mycelium: white threads fanning out from the sown spores
      let to = i.wp.xz - g.grow.xy; let gd = length(to) + (A.c - .5) * 9.; let m = ss(g.grow.z, g.grow.z - 5., gd) * step(.01, g.grow.z);
      let fan = textureSampleLevel(tD, sR, vec2f(atan2(to.y, to.x) * .8, length(to) * .018), 0.).b;
      let v = pow(sat(1. - abs(B.c * 2. - 1. + (C.h - .5) * .8)), 5.) + pow(sat(1. - abs(fan * 2. - 1.)), 5.) * .8;
      alb = mix(alb, vec3f(.92, .88, .78) * (.55 + .6 * C.h), sat(v * 1.1) * m); emi = vec3f(1., .85, .6) * sat(v) * ss(4., 0., abs(gd - g.grow.z + 4.)) * .25 * g.grow.w;
    }
  } else if (SC == 1 && mat == 0) { // hymenium: a palisade of rounded cell tips
    let p = i.wp.zy / 2.05; let ip = floor(p); let f = p - ip; var d = vec2f(9.); var o = vec2f(0.); var id = 0.;
    for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { let c = vec2f(f32(x), f32(y)); let r = c + .5 + .33 * (vec2f(hs2(ip + c), hs2(ip + c + 7.7)) * 2. - 1.) - f; let l = dot(r, r); if (l < d.x) { d.y = d.x; d.x = l; o = r; id = hs2(ip + c + 3.1); } else if (l < d.y) { d.y = l; } } }
    let e = ss(.0, .32, sqrt(d.y) - sqrt(d.x)); let fd = ss(120., 40., dist);
    alb = mix(vec3f(.42, .15, .12), vec3f(.66, .33, .26), id) * mix(1., .35 + .65 * e, fd) * (.8 + .4 * B.c);
    grain = vec3f(0., -o.y, -o.x) * 1.5 * fd; bump = .25; gloss = .55; sss = .55; vao = mix(.8, .45 + .55 * e, fd);
  } else if (mat <= 1) { // white-rotted oak: bleached, stringy along the grain
    let h = stz.b * .45 + stz2.b * .55;
    alb = mix(vec3f(.05, .030, .018), vec3f(.50, .375, .24), sat(h * 2.6 - .8)) * (.8 + .3 * C.h);
    alb = mix(alb, vec3f(.58, .50, .38) * sat(h * 2. - .3), ss(.52, .7, stz.a) * .5);
    alb = mix(alb, vec3f(.045, .030, .022), ss(.55, .68, big2 * .6 + stz2.a * .4) * .6);
    if (mat == 0) { grain = vec3f((stz.g - .5) * .5, stz.g - .5, 0.) * 4. + vec3f(0., stz2.g - .5, 0.) * 4.; }
    bump = .35; gloss = .22;
    // luminous mycelium: branching strands where the fungus has colonised the wood
    let gv = vol(i.wp + n0 * 1.5).b;
    hg2 = mix(.45, 1., h);
    let vn1 = 1. - abs(A.c * 2. - 1. + (B.h - .5) * .7); let vn2 = 1. - abs(B.c * 2. - 1. + (C.h - .5) * .6);
    let vein = pow(sat(vn1), 9.) * .9 + pow(sat(vn2), 7.) * .5;
    emi = GLOW * (vein * .55 + .006) * ss(.06, .5, gv) * (.25 + .9 * C.h) * f32(mat == 0);
  } else if (mat == 10) { // fly agaric cap: scarlet, paler to orange at the faintly grooved margin; white flesh below
    let r = i.ao;
    if (r < -.5) { alb = vec3f(.78, .72, .58); sss = .6; }
    else {
      alb = mix(vec3f(.66, .006, .004), vec3f(.78, .050, .006), ss(.55, 1., r + (A.c - .5) * .35)) * (.82 + .3 * B.c);
      alb = mix(alb, vec3f(.85, .24, .03), ss(.9, 1., r) * .5); gloss = .6; bump = .16; sss = .15; thr = vec3f(.6, .03, .006) * ss(.6, 1., r) * .7;
      grain = vec3f(-sin(an), 0., cos(an)) * sin(an * 95.) * .16 * ss(.9, .97, r);
    }
  } else if (mat == 11) { alb = vec3f(.90, .83, .66) * (.28 + .72 * i.ao); thr = vec3f(.95, .70, .36) * (.35 + .65 * i.ao); sss = .2; bump = .1; vao = .25 + .75 * i.ao; gloss = .05;
  } else if (mat == 12) { alb = mix(vec3f(.74, .66, .50), vec3f(.92, .88, .76), fib.b) * (.72 + .4 * B.h); alb = mix(alb, vec3f(.38, .26, .13), ss(.10, .0, i.ao + (B.c - .5) * .15) * .75); sss = .35; bump = .55; grain = vec3f(-sin(an), 0., cos(an)) * (fib.r - .5) * .9;
  } else if (mat == 13) { // amethyst deceiver: violet throughout
    alb = mix(vec3f(.10, .035, .15), vec3f(.33, .17, .40), fib.b * .7 + C.h * .5) * (.45 + .6 * abs(i.ao)) * sp; thr = vec3f(.34, .11, .46) * .32; sss = .1; bump = .5; gloss = .15;
  } else if (mat == 14) { alb = mix(vec3f(.85, .40, .03), vec3f(.95, .58, .09), B.c) * (.6 + .5 * i.ao); alb *= .55 + .6 * ss(.3, .7, hgt); thr = vec3f(.95, .40, .03) * .3; sss = .12; bump = .6; gloss = .15;
  } else if (mat == 15) { // birch leaf: straight side veins running to the teeth
    let h = hs(sd * 53.); let vq = abs(fract((lp.x - abs(lp.z) * .75) * .62) - .5) * 2.;
    alb = mix(vec3f(.62, .38, .035), vec3f(.55, .24, .03), ss(.3, .6, h)); alb = mix(alb, vec3f(.20, .105, .045), step(.56, h)); alb = mix(alb, vec3f(.30, .36, .06), step(.93, h));
    alb *= .7 + .5 * B.c; alb = mix(alb, vec3f(.16, .08, .03), ss(.60, .70, C.c * .5 + B.h * .5) * .8);
    let vn = max(ss(.84, .97, vq), ss(.07, .02, i.ao)); alb = mix(alb, alb * 1.5 + .02, vn * .5);
    thr = alb * vec3f(1.6, 1.35, .7) * (1. - vn * .5); bump = .35; gloss = .35; grain = vec3f(0., 0., 0.); vao = 1.;
  } else if (mat == 16) { alb = mix(vec3f(.30, .15, .05), vec3f(.42, .27, .10), hs(sd * 77.)) * (.7 + .5 * C.h); gloss = .4;
  } else if (mat == 17) { // birch bark: white, horizontal lenticels, black and cracked at the foot
    let y = lp.y; let len = ss(.60, .68, textureSampleLevel(tD, sR, vec2f(an * .42, y * .085), 1.).b) ;
    alb = mix(vec3f(.62, .60, .54), vec3f(.80, .78, .72), bark2.b) * (.8 + .3 * bark.b); alb = mix(alb, vec3f(.09, .08, .07), len * .85);
    alb = mix(alb, vec3f(.07, .06, .05) * (.5 + bark.b), ss(70., 8., y + bark2.a * 60. - 20.)); bump = 1.2;
  } else if (mat == 18) { alb = vec3f(.44, .20, .06) * (.7 + .5 * B.h); gloss = .4; sss = .2;
  } else if (mat == 20) { // basidium: thin-walled, full of droplets
    alb = mix(vec3f(.50, .20, .15), vec3f(.95, .70, .58), i.ao) * (.78 + .4 * B.c) * sp; sss = .35; gloss = .7; bump = .12; thr = vec3f(.9, .5, .4) * .45; vao = .3 + .7 * i.ao;
  } else if (mat == 21) { alb = mix(vec3f(.58, .17, .15), vec3f(.76, .31, .26), sd); sss = .25; gloss = .85; bump = .05; thr = vec3f(.8, .22, .14) * .3;
  } else if (mat == 22) { // cystidium: clear, thick wall around a paler lumen
    let nv = sat(dot(n0, V)); let wall = ss(.62, .30, nv); let inner = ss(.50, .56, nv) * ss(.66, .58, nv);
    alb = mix(vec3f(.46, .38, .36), vec3f(1., .98, .94), wall) * (1. - .45 * inner); sss = .6; gloss = 1.; bump = .04; thr = vec3f(1., .88, .74) * .6; vao = .55 + .45 * i.ao;
    emi = vec3f(1., .92, .84) * .12 * wall;
  } else if (mat == 30) { // oysterling cap: tan, scurfy, breaking into small scales; the inrolled margin glows
    if (i.ao < -.5) { alb = vec3f(.42, .31, .18); emi = GLOW * .10; } else { alb = mix(vec3f(.30, .19, .09), vec3f(.60, .44, .25), C.h * .6 + B.h * .5) * (.75 + .4 * A.c); emi = GLOW * .4 * ss(.93, 1., i.ao) + GLOW * .006; bump = 1.2; sss = .2; }
  } else if (mat == 31) { // gills: strongest light at the edges and near the stem
    let r = length(lp.xz) / 9.; alb = vec3f(.50, .40, .24); emi = GLOW * (.05 + .95 * i.ao * i.ao * i.ao) * mix(2.3, 1., sat(r)) * (.85 + .3 * hs(sd * 31.)); bump = .2;
  } else if (mat == 32) { alb = mix(vec3f(.030, .016, .011), vec3f(.13, .055, .028), ss(.6, 1., i.ao)) * (.7 + .6 * C.h); gloss = .8; bump = .5;
  } else if (mat == 33) { alb = mix(vec3f(.30, .28, .34), vec3f(.62, .58, .62), i.ao) * (.7 + .5 * C.h); gloss = .75; sss = .3; bump = .3; if (i.ao < -.5) { alb = vec3f(.01); gloss = 1.; }
  } else if (mat == 19) { // red slug: wet, furrowed skin, smooth mantle
    let fu = ss(.35, .6, C.h * .6 + F.h * .5); alb = mix(vec3f(.20, .050, .016), vec3f(.52, .17, .05), fu * .8 + .2 * B.c); alb = mix(alb, vec3f(.42, .13, .04), ss(.60, .64, i.ao) * ss(.9, .86, i.ao)); if (i.ao < -.5) { alb = vec3f(.02); }
    gloss = .95; bump = .9; sss = .25;
  } else if (mat == 23) { // root: brown, its blunt tips pale; sheathed in white once the fungus has reached them
    let m = ss(0., 6., g.grow.z); alb = mix(vec3f(.23, .12, .06), vec3f(.58, .42, .26), i.ao) * (.7 + .5 * C.h); alb = mix(alb, vec3f(.90, .84, .70), m * (.35 + .65 * i.ao)); sss = .3; bump = .5;
  } else if (mat == 41) { alb = vec3f(.20, .13, .075); gloss = 1.; bump = .03;
  } else if (mat == 42) { let nv = sat(dot(n0, V)); alb = vec3f(.02, .07, .08); gloss = 1.; bump = 0.; emi = vec3f(.05, .42, .46) * (.35 + .9 * pow(1. - nv, 1.5)) + vec3f(1., .6, .25) * .5 * pow(nv, 6.);
  } else if (mat == 43) { let nv = sat(dot(n0, V)); alb = vec3f(.5); emi = mix(vec3f(1., .36, .08) * .5, vec3f(1., .62, .28) * 1.1, nv * nv); bump = 0.;
  } else if (mat == 44) { alb = mix(vec3f(.115, .066, .040), vec3f(.20, .125, .075), C.h) * (.8 + .3 * F.h); bump = .25; gloss = .3; alb *= 1. - .6 * ss(.0015, .0, abs(abs(lp.x) - .165)); emi = vec3f(1., .55, .22) * .018 * ss(.35, .0, i.ao);
  } else if (mat == 45) { // vial: fills with spore powder
    let f = select(g.cargo.x, g.cargo.y, sd > .5); let nv = sat(dot(n0, V)); let full = ss(.02, -.02, i.ao - .14 - .74 * f) * step(.02, f);
    alb = mix(vec3f(.03, .035, .03), vec3f(.92, .86, .70) * (.75 + .35 * F.h), full); gloss = 1.; bump = .1 * full; emi = mix(vec3f(.20, .17, .12) * pow(1. - nv, 2.), vec3f(1., .78, .46) * (.22 + .5 * g.cargo.z), full); }
  if (SC == 3 && (mat == 0 || mat == 53)) { // sand with wind ripples; boulders
    let rp = sin((i.wp.x * .8 + i.wp.z * .6) * 2.6 + 5. * A.c + 2. * sin(i.wp.z * .13)) * ss(70., 12., dist) * sat(n0.y * 2. - 1.);
    alb = mix(vec3f(.60, .43, .27), vec3f(.80, .63, .44), sat(.5 + .9 * (A.c - .5) + .35 * (C.h - .5))) * (1. + .07 * rp); let st = .5 + .5 * sin(i.wp.y * 1.1 + 3. * B.c);
    alb = mix(alb, mix(vec3f(.44, .27, .18), vec3f(.66, .46, .31), st * .6 + .4 * B.h), select(ss(.86, .62, n0.y), 1., mat == 53)); bump = .55; gloss = .05;
  }
  if (mat == 50) { // painted parts: the colour's number is in the vertex
    let t = textureLoad(tM, vec2i(i32(round(i.ao * 127.) + 127.), 0), 0); let k = pow(t.rgb, vec3f(2.2)); let P = pwr(i.wp);
    alb = k * (.84 + .32 * B.h); bump = .12; gloss = .22; emi = k * t.a * mix(.05, 3.1, P); alb *= 1. - t.a * .8;
  }
  if (mat == 51) { // weathered hull plates, laid out around the pod's axis
    let N0 = round(sd * 100.); let a = atan2(lp.x, lp.z) / TAU + .5; let r = length(lp.xz); let y = lp.y / 4.4 + sd * 7.; let rw = floor(y);
    let n = N0 * select(1., .5, hs(rw * 3.1) > .6) * select(1., 2., hs(rw * 1.7) > .8); let u = a * n + hs(rw) ; let cl = floor(u); let id = vec2f(cl - n * floor(cl / n), rw); let wd = max(TAU * r / n, .5);
    let e = min(min(fract(u), 1. - fract(u)) * wd, min(fract(y), 1. - fract(y)) * 4.4); let aa = .05 + dist * .0012; let seam = ss(.045 + aa, .045, e) * ss(330., 60., dist);
    let t = hs2(id + 3.); alb = mix(vec3f(.60, .56, .49), vec3f(.77, .74, .68), t) * (.9 + .2 * B.h);
    let q = vec2f(fract(u) * wd, fract(y) * 4.4) - vec2f(wd * (.25 + .3 * hs2(id + 9.)), 1.3); let bx = max(abs(q.x - wd * .12) - wd * .12, abs(q.y - .7) - .7); let inr = ss(.03 + aa, .03, abs(bx)) * step(.6, hs2(id + 17.)) * ss(160., 40., dist);
    let run = textureSampleLevel(tD, sR, vec2f(a * 9., lp.y * .012), 0.); let run2 = textureSampleLevel(tD, sR, vec2f(a * 31., lp.y * .03), 0.);
    let wl = ss(.9, .6, abs(n0.y)); alb *= 1. - .34 * wl * ss(.48, .78, run.b * .6 + run2.b * .5) ; alb = mix(alb, vec3f(.40, .27, .17), ss(.60, .80, run2.a * .55 + A.h * .5) * .45 * wl);
    alb *= .80 * (1. - .62 * seam - .4 * inr); bump = .22; gloss = .16;
    if (!ff) { alb = mix(vec3f(.50, .44, .36), vec3f(.62, .56, .47), t) * (1. - .5 * seam); gloss = .08; }
  }
  let ship = mat >= 40 && mat < 50;
  let N = normalize(qrot(i.q, normalize(on + (A.n * .85 + B.n * .65 + C.n * .45 * ss(60., 12., dist) + F.n * .5 * fk) * bump + grain)));
  let v1 = vol(i.wp + n0 * 1.5); let v2 = vol(i.wp + n0 * 4.5);
  let tv = (sat((v1.r - .5) * 8.) * .55 + sat((v2.r - .5) * 2.7) * .45);
  let ao = select(mix(.55, 1., sat(vol(i.wp).r * 1.6 - .3)), tv * hg2, mat <= 1 && SC != 1) * vao * select(1., tv * .6 + .4, SC == 1 && mat == 0);
  let z = 0.;
  let sh = shadow9(i.wp + n0 * select(.35, .2, mat > 1));
  let E = SUNC * sh;
  let nl = dot(N, L); let ndl = mix(sat(nl), sat(nl * .6 + .4), sss);
  let am = (amb(i.wp, N, v1.g, z) + side(i.wp, N, sat((v2.r - .5) * 2.7), z)) * ao;
  let dl = E * ndl * (.10 + ca * 2.5);
  var c = alb * (dl + am) + emi;
  // light from behind: full where the sun reaches the far side, a soft remainder through flesh that shades itself
  let bs = shadow4(i.wp - n0 * .5 + L * 1.2);
  c += thr * SUNC * ca * 2. * (sat(-dot(n0, L)) * .55 * bs + .085 * ao) + alb * sss * SUNC * .07 * (.3 + .7 * v1.g) * ao;
  let H = normalize(V + L); let ndv = sat(dot(N, V));
  c += E * (.25 + ca) * pow(sat(dot(N, H)), mix(10., 90., gloss)) * gloss * sat(nl * 4.) * 1.5;
  let R = reflect(-V, N);
  c += (amb(i.wp, R, v1.g, z) + side(i.wp, R, sat((v2.r - .5) * 2.7), z)) * ao * (.05 + gloss * .8) * (.06 + .94 * pow(1. - ndv, 4.));
  if (ship) { c += alb * (LAMP * .10 + GLOW * .03) * (.4 + .6 * sat(N.y * .5 + .5)) + select(vec3f(.3, .36, .42) * .10, AMBU * .5, SC != 2) * pow(1. - ndv, 3.); c += SUNC * pow(sat(dot(N, H)), 140.) * 1.2 * gloss * sh; }
  else { c += alb * lampE(i.wp, N, sss * .6) * (1. + gloss * 2. * pow(ndv, 24.)); }
  if (SC == 3 && mat == 50) { c = mix(c, emi, step(.3, emi.r + emi.g + emi.b) * .85); }
  return fin(fog(c, i.wp, z));
}
`;

// ---------------------------------------------------------------- leaves (kelp, grasses, ground cover)
const W_LEAF = S_B + /*wgsl*/`
override ROWS: f32 = 7.;
override FAR: f32 = 150.;
struct LI { @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f };
struct LO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f,
  @location(3) @interpolate(flat) col: vec3f, @location(4) @interpolate(flat) pr: vec4f,
  @location(5) @interpolate(flat) sd: vec2f, @location(6) @interpolate(flat) spc: vec3f };
fn sway(p: vec2f, h: f32, t: f32) -> vec2f {
  let ph = dot(p, vec2f(.031, .017));
  let a = ${SC === 2 ? 0 : .0035} * pow(max(h, 0.), 1.25);
  return a * (vec2f(sin(t * .5 + ph + h * .09), cos(t * .37 + ph * 1.3 + h * .07)) + .35 * vec2f(sin(t * 1.3 + ph * 3. + h * .3), cos(t * 1.1 + ph * 2. + h * .23)));
}
fn shape2(v: f32) -> f32 { return sin(3.14159 * sat(v)); }
fn pal(h: f32) -> vec3f {
  if (h < .3) { return vec3f(1., .62, .08); }
  if (h < .6) { return vec3f(.12, 1., .22); }
  if (h < .8) { return vec3f(.2, .85, 1.); }
  return vec3f(1., .3, .8);
}
@vertex fn vs(@builtin(vertex_index) vi: u32, i: LI) -> LO {
  var o: LO;
  let u = f32(vi & 1u) * 2. - 1.; let v = sin(f32(vi >> 1u) / (ROWS - 1.) * 1.5708);
  let ty = i32(i.c.x * 255. + .5); let s1 = i.c.y; let s2 = i.c.z;
  let t = g.cam.w;
  let len = i.a.w; let hA = i.b.w;
  let cy = cos(i.b.x); let sy = sin(i.b.x); let ct = cos(i.b.y); let st = sin(i.b.y);
  let d = vec3f(st * cy, ct, st * sy); let pe = vec3f(ct * cy, -st, ct * sy); let sd = vec3f(-sy, 0., cy);
  // per type: x sparkle prob, y translucency, z iridescence, w emissive
  var col = vec3f(0.); var pr = vec4f(0.); var spc = vec3f(0.); var shp = vec2f(.75, .7); var wav = 1.; var fls = 1.;
  let hsel = hs(s1 * 13.7 + s2 * 71.3);
  switch ty {
    case 1 { col = mix(vec3f(.12, .14, .035), vec3f(.42, .13, .05), step(.5, s2)); pr = vec4f(0., .2, 0., 0.); shp = vec2f(.05, .1); wav = .12; fls = .3; }
    case 3 { col = vec3f(.50, .62, .46); pr = vec4f(0., .8, 0., 1.); shp = vec2f(.2, .2); wav = 2.; fls = 0.; }
    default { col = mix(vec3f(.07, .17, .022), vec3f(.17, .27, .035), s1); col = mix(col, vec3f(.30, .36, .07), ss(.82, 1., s2) * .7); pr = vec4f(0., .95, 0., 0.); shp = vec2f(.35, .6); wav = .25; fls = .2; }
  }
  pr.x = step(hs(s1 * 91.7 + s2 * 37.1 + i.b.x), pr.x);
  let k = (i.c.w - .3) * 2.0 + sin(t * (.8 + s1) * fls + s2 * 40. + hA * .25) * .10 * fls;
  let wph = v * (3. + 5. * s2) + s1 * 30. + t * 1.1;
  let wv = sin(wph) * .12 * wav;
  let kq = k * 1.7; let ka = select(kq, .06, abs(kq) < .06);
  let sK = sin(ka * v); let cK = cos(ka * v);
  let c = i.a.xyz + len * (d * (sK / ka) + pe * ((1. - cK) / ka + wv * v));
  let sl = sK + wv + cos(wph) * .10 * wav * v * (3. + 5. * s2);
  let N = normalize(pe * cK - d * sl); let T0 = normalize(d * cK + pe * sl);
  let tw = (s1 - .5) * 2.4 * v + sin(t * .9 + s2 * 20.) * .25 * v;
  let S = sd * cos(tw) + N * sin(tw); let N2 = N * cos(tw) - sd * sin(tw);
  let shape = pow(max(sin(3.14159 * pow(v, shp.x)), 0.), shp.y);
  let shp_ = g.res.x == 0.;
  let cd = distance(i.a.xyz, g.cam.xyz); let far = FAR * g.mis.z;
  let nearK = select(1. - ss(26., 40., cd), 0., shp_);
  let farK = select((1. - ss(far * .8, far, cd)) * ss(.6, 2.2, distance(c, g.cam.xyz)) * max(ss(len * 1.1 + .5, len * 2.2 + 1.2, distance(i.a.xyz + d * (len * .5), g.cam.xyz)), f32(ty == 1)), 1., shp_);
  let ruf = sin(v * 10. + s2 * 30. + t * .6) * i.b.z * .36 * u * shape2(v) * nearK;
  var p = c + S * (u * farK * select(i.b.z * .5 * shape, select(max(i.b.z * .5, .09) * shape, 0., ty == 1), shp_));
  p += N2 * ruf;
  let sw = sway(i.a.xz, hA + (p.y - i.a.y), t);
  p.x += sw.x; p.z += sw.y;
  o.cp = g.vp * vec4f(p, 1.); o.wp = p; o.n = normalize(N2 + S * u * .55 - T0 * cos(v * 10. + s2 * 30. + t * .6) * u * .7 * nearK); o.uv = vec2f(u, v);
  o.col = col; o.pr = pr; o.sd = vec2f(s1, s2); o.spc = spc;
  return o;
}
struct GO { @builtin(position) cp: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) col: vec3f };
@vertex fn vsGl(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> GO {
  var o: GO; let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2. - 1.; let t = g.cam.w;
  var p = a.xyz; let sw = sway(a.xz, a.w, t); p.x += sw.x; p.z += sw.y;
  p += .1 * vec3f(sin(t * .7 + b.x * 50.), sin(t * .9 + b.x * 70.), cos(t * .8 + b.x * 90.));
  let d = length(p - g.cam.xyz);
  if (d > 120. || dot(p - g.cam.xyz, g.fwd.xyz) < -1.) { o.cp = vec4f(0., 0., 2., 1.); return o; }
  let tw = pow(.5 + .5 * sin(t * (.35 + .9 * hs(b.x)) + b.x * 100.), 4.);
  let sz = min(max(b.z, d * .0026), d * .0045);
  let w = p + (g.right.xyz * q.x + g.up.xyz * q.y) * sz;
  o.cp = g.vp * vec4f(w, 1.); o.uv = q;
  let z = zone(p);
  let lit = .3 + 1.8 * shadow1(p) * sunE(p.y, z).g;
  let e = b.z / sz;
  o.col = pal(b.y) * (.12 + tw * 1.7) * lit * e * e * exp(-SIG.g * d) * ss(.4, 1.5, d) * 17.;
  return o;
}
@fragment fn fsGl(i: GO) -> @location(0) vec4f {
  let r = dot(i.uv, i.uv);
  return vec4f(min(i.col * exp(-r * 7.) * (1. - ss(.7, 1., r)), vec3f(10.)), 0.);
}
@fragment fn fs(i: LO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let dist = length(i.wp - g.cam.xyz);
  let ca = caus2(i.wp, dist);
  var n = normalize(i.n); if (!ff) { n = -n; }
  let V = normalize(g.cam.xyz - i.wp); let L = g.sun.xyz;
  let z = zone(i.wp);
  let lt = textureSample(tD, sR, vec2f(i.uv.x * .13 + i.sd.x * 3.7, i.uv.y * .8 + i.sd.y * 5.3));
  let vv = vol(i.wp + vec3f(0., .8, 0.));
  let E = sunE(i.wp.y, z) * shadow1(i.wp + L * .3);
  let ndl = dot(n, L);
  var alb = i.col * (.72 + .28 * ss(0., .25, abs(i.uv.x))) * mix(.5, 1.12, i.uv.y) * (1. - .45 * ss(30., 8., dist) * ss(.6, 1., sin(i.uv.y * 40. - abs(i.uv.x) * 7. + i.sd.x * 40.))) * (.58 + .42 * ss(0., .13, abs(i.uv.x))) * (.5 + 1.0 * lt.b) * (.65 + .7 * lt.a);
  let ndv = sat(dot(n, V));
  let ir = .5 + .5 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.1 + i.sd.x * .22 + i.uv.y * .5 + .55));
  alb = mix(alb, alb * .5 + ir * vec3f(.15, .13, .30), i.pr.z * (1. - ndv) * .8);
  let tr = (max(-ndl, 0.) * .85 + .15) * i.pr.y;
  let trc = alb * mix(vec3f(1.), vec3f(1.5, 1.4, .75), sat(i.pr.y) * (1. - i.pr.z));
  let aov = sat((vv.r - .5) * 6.) * mix(.4, 1., i.uv.y);
  let am = (amb(i.wp, n, vv.g, z) + amb(i.wp, -n, vv.g, z) * i.pr.y * .55 * vec3f(1.1, 1.15, .7) + side(i.wp, n, sat((vv.r - .5) * 4.), z) * .6) * (.3 + .7 * aov);
  var c = E * (.06 + ca * 1.5) * (alb * max(ndl, 0.) + trc * tr) + alb * am;
  let H = normalize(V + L);
  c += E * (pow(sat(dot(n, H)), 40.) * (.45 + ir * i.pr.z * 2.) + pow(sat(dot(n, H)), 9.) * .07) + am * ir * i.pr.z * pow(1. - ndv, 3.) * 1.5;
  c += E * trc * i.pr.y * pow(sat(dot(-V, L)), 3.) * 1.2;
  c += alb * lampE(i.wp, n, .5);
  c += GLOW * i.pr.w * (.03 + .22 * vv.b) * (.6 + .4 * i.sd.x);
  let tw = 0.; let m = 0.;
  let lit = .35 + E.g * 1.2;
  c += i.spc * i.pr.x * (.1 + tw) * m * lit * .6;
  return fin(fog(c, i.wp, z));
}
`;

// ---------------------------------------------------------------- fish + mantas
const W_ANIM = S_B + /*wgsl*/`
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) a: vec4f, @location(3) b: vec4f };
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) @interpolate(flat) sd: f32, @location(4) lt: f32 };
@vertex fn vsFish(i: VI) -> VO {
  var o: VO;
  let t = g.cam.w; let B = vec3f(70., 110., 90.);
  // terminal velocity: a few spore lengths per frame in reality, slowed down here
  var p = i.a.xyz * B + vec3f(.6 * sin(t * .4 + i.b.x * 40.), -t * (3. + 2. * i.a.w), .6 * cos(t * .3 + i.b.y * 50.));
  p = g.cam.xyz + (fract((p - g.cam.xyz) / B + .5) - .5) * B;
  let a1 = i.b.x * 40. + t * (.5 + i.b.z); let a2 = i.b.y * 40. + t * .7;
  let T = vec3f(cos(a1) * cos(a2), sin(a2), sin(a1) * cos(a2)); let S = normalize(cross(vec3f(.01, 1., .02), T)); let Up = cross(T, S);
  let d = distance(p, g.cam.xyz); let sc = ss(5., 9., d) * (1. - step(.5, vol(p).r * -1. + .95)) * ss(4., 7., distance(p, g.lamp.xyz));
  let w = p + (T * i.p.x + Up * i.p.y + S * i.p.z) * sc;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = T * i.n.x + Up * i.n.y + S * i.n.z; o.op = i.p; o.sd = i.b.x; o.lt = shadow1(w);
  return o;
}
@fragment fn fsFish(i: VO) -> @location(0) vec4f {
  let n = normalize(i.n); let L = g.sun.xyz; let V = normalize(g.cam.xyz - i.wp); let ndv = sat(dot(n, V));
  let alb = vec3f(.72, .28, .23);
  var c = alb * (SUNC * i.lt * (.25 + .75 * sat(dot(n, L))) + amb(i.wp, n, 1., 0.) * 1.3 + lampE(i.wp, n, .3));
  c += SUNC * pow(sat(dot(n, normalize(V + L))), 40.) * .7 + vec3f(1., .7, .6) * pow(1. - ndv, 3.) * .5;
  return fin(fog(c, i.wp, 0.));
}
@vertex fn vsGnat(i: VI) -> VO {
  var o: VO;
  let t = g.cam.w; let R = i.a.w; let ta = t * i.b.y + i.b.x;
  let P = i.a.xyz + vec3f(R * cos(ta), 2.5 * sin(2. * ta + i.b.w), R * .75 * sin(ta));
  let T = normalize(vec3f(-R * sin(ta), 5. * cos(2. * ta + i.b.w), R * .75 * cos(ta))) * sign(i.b.y);
  let S = normalize(cross(vec3f(0., 1., 0.), T)); let Up = cross(T, S);
  let w1 = i.n.w; let aw = abs(w1); let fl = .35 + .95 * sin(t * 62. + i.b.w * 9.);
  var l = i.p; if (aw > .02) { let x = abs(l.x) - .05; l.x = sign(w1) * (.05 + x * cos(fl)); l.y += x * sin(fl); }
  let w = P + (S * l.x + Up * l.y + T * l.z) * i.b.z;
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = S * i.n.x + Up * i.n.y + T * i.n.z; o.op = i.p; o.sd = aw; o.lt = shadow1(w);
  return o;
}
@fragment fn fsGnat(i: VO) -> @location(0) vec4f {
  var n = normalize(i.n); let L = g.sun.xyz; let V = normalize(g.cam.xyz - i.wp); if (dot(n, V) < 0.) { n = -n; }
  let wing = step(.02, i.sd) * step(.19, i.op.y) * step(i.op.y, .21);
  if (wing > .5 && ign(i.cp.xy) > .42) { discard; }
  let alb = mix(mix(vec3f(.10, .065, .035), vec3f(.28, .17, .08), ss(-.1, .15, i.op.y)), vec3f(.55, .5, .42), wing);
  let E = SUNC * i.lt;
  let c = alb * (E * (.2 + .8 * abs(dot(n, L))) + amb(i.wp, n, 1., 0.)) + E * pow(sat(dot(n, normalize(V + L))), 30.) * .5 + AMBU * pow(1. - sat(dot(n, V)), 3.) * .4;
  return fin(fog(c, i.wp, 0.));
}
// the station's crew: some pace up and down, some stand and work. Part numbers come with the mesh
fn ink(k: f32) -> vec3f { return pow(textureLoad(tM, vec2i(i32(k + .5), 0), 0).rgb, vec3f(2.2)); }
@vertex fn vsCrew(i: VI) -> VO {
  var o: VO; let k = i32(round(i.n.w * 127.)); let still = i.b.y < 0.; let t = g.cam.w; let ph = select(t * i.b.y + i.b.x, i.b.x, still); let v = sin(ph) * select(1.5, .9, still);
  let walk = !still && abs(v) < 1.; let sw = select(0., sin(t * 7. + i.b.x) * .5, walk); var l = i.p; var n = i.n.xyz;
  var an = 0.; var pv = vec3f(0.);
  if (k == 4 || k == 5) { an = sw * select(-1., 1., k == 4); pv.y = .27; } if (k == 6 || k == 7) { pv.y = .56; if (!still) { an = sw * select(1., -1., k == 6); } }
  let c = cos(an); let s = sin(an); l -= pv; l = vec3f(l.x * c - l.y * s, l.x * s + l.y * c, l.z); 
  if (still && k >= 6) { let e = -1.15 + .25 * sin(t * 3. + i.b.x + f32(k) * 2.); l = vec3f(l.x, l.y * cos(e) - l.z * sin(e), l.y * sin(e) + l.z * cos(e)); }
  l += pv; if (k < 4 || k > 5) { l.y += abs(sw) * .03; }
  // walkers face the way they go, workers face the room
  let f = select(vec2f(0., 1.), vec2f(1., 0.), walk); if (walk) { let d = sign(cos(ph)); l = vec3f((l.z + l.x * .0) * -d + l.x * step(3.5, f32(k)) , l.y, l.x * -d * step(f32(k), 3.5) + select(0., l.x * 0., k > 3)); if (k == 4 || k == 6) { l.z += -.05 * f32(k - 2) * .6; } if (k == 5 || k == 7) { l.z += .05 * f32(k - 3) * .6; } }
  let w = i.a.xyz + l * ${SC === 3 ? 2.5 : 1} + vec3f(clamp(v, -1., 1.) * i.a.w, 0., 0.);
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = n; o.op = select(select(vec3f(.02, .022, .03), ink(i.b.z), k == 1 || k > 5), select(ink(i.b.w), vec3f(.05, .03, .02) + .12 * fract(i.b.x * 7.3) * vec3f(1., .7, .4), k == 3), k == 2 || k == 3); o.sd = 0.; o.lt = shadow1(w + n * .2);
  return o;
}
// shuttles on wide loops around the station. a: centre, radius; b: phase, speed, tilt
@vertex fn vsShut(i: VI) -> VO {
  var o: VO; let t = g.cam.w * i.b.y + i.b.x; let R = i.a.w; let P = i.a.xyz + vec3f(R * cos(t), R * i.b.z * sin(2. * t + 1.), R * .82 * sin(t));
  let T = normalize(vec3f(-sin(t), 2. * i.b.z * cos(2. * t + 1.), .82 * cos(t)) * sign(i.b.y)); let bank = .35 * sign(i.b.y); let S0 = normalize(cross(vec3f(0., 1., 0.), T)); let U0 = cross(T, S0); let S = S0 * cos(bank) + U0 * sin(bank); let U = cross(T, S);
  let w = P + (S * i.p.x + U * i.p.y + T * i.p.z) * 2.5; let c = textureLoad(tM, vec2i(i32(round(i.n.w * 127.) + 127.), 0), 0);
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = S * i.n.x + U * i.n.y + T * i.n.z; o.op = pow(c.rgb, vec3f(2.2)); o.sd = c.a; o.lt = 1.; return o;
}
@fragment fn fsCrew(i: VO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let n = normalize(i.n) * select(-1., 1., ff); let c = i.op * (SUNC * i.lt * sat(dot(n, g.sun.xyz)) * 1.1 + amb(i.wp, n, vol(i.wp).g, 0.) + lampE(i.wp, n, .2));
  return fin(fog(mix(c, i.op * 3., i.sd), i.wp, 0.));
}
`;

// ---------------------------------------------------------------- water surface seen from below
const W_SURF = S_B + /*wgsl*/`
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f };
// behind everything: where no terrain is drawn (it stops at ~240 m) the water looks as it does at that distance
@vertex fn vsB(@builtin(vertex_index) i: u32) -> VO {
  var o: VO;
  let p = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.;
  o.wp = g.cam.xyz + g.fwd.xyz + g.right.xyz * (p.x * g.right.w) + g.up.xyz * (p.y * g.up.w);
  o.cp = vec4f(p, 1e-7, 1.);
  return o;
}
@fragment fn fsB(i: VO) -> @location(0) vec4f {
  return fin(skyC(normalize(i.wp - g.cam.xyz), g.sun.xyz));
}
`;

// ---------------------------------------------------------------- sprites: bubbles (alpha) and drifting particles (additive)
const W_SPR = S_B + /*wgsl*/`
struct VO { @builtin(position) cp: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) pr: vec4f, @location(2) wp: vec3f };
fn quad(i: u32) -> vec2f { return vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; }
@vertex fn vsSnow(@builtin(vertex_index) vi: u32, @location(0) a: vec4f) -> VO {
  var o: VO; let q = quad(vi); let t = g.cam.w;
  let B = 44.;
  var p = a.xyz * B + vec3f(t * .22, t * .05, t * .13) + .5 * vec3f(sin(t * .3 + a.x * 60.), sin(t * .23 + a.y * 50.), cos(t * .27 + a.z * 70.));
  p = g.cam.xyz + (fract((p - g.cam.xyz) / B + .5) - .5) * B;
  let d = length(p - g.cam.xyz);
  let sz = (.012 + .045 * a.w * a.w * a.w);
  let w = p + (g.right.xyz * q.x + g.up.xyz * q.y) * max(sz, d * .0028);
  o.cp = g.vp * vec4f(w, 1.); o.uv = q; o.wp = p;
  let fade = ss(B * .5, B * .32, d) * ss(.6, 2.5, d) * pow(min(1., sz / (d * .0028)), 2.) ;
  let tw = .6 + .4 * sin(t * (1. + a.w * 2.) + a.x * 100.);
  o.pr = vec4f(fade * tw, shadow1(p), a.w, d);
  return o;
}
@fragment fn fsSnow(i: VO) -> @location(0) vec4f {
  let r = length(i.uv);
  let m = ss(1., .2, r);
  let z = zone(i.wp);
  let c = (SUNC * i.pr.y * .7 + amb(i.wp, vec3f(0., 1., 0.), 1., z) * .8) * select(1., .5, SC == 1);
  return vec4f(min(max(c * m * m * i.pr.x * exp(-SIG.g * i.pr.w), vec3f(0.)), vec3f(8.)), 0.);
}
// Spores leaving a cap. One spore is far too small to see at this scale, so each dot stands for a wisp of them.
@vertex fn vsFall(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> VO {
  var o: VO; let q = quad(vi); let t = g.cam.w;
  let life = fract(t * (.045 + .03 * b.w) + b.z); let an = b.x * TAU; let r = a.w * (.22 + .72 * sqrt(b.y));
  let drift = life * life * 9.;
  var p = a.xyz + vec3f(cos(an) * r + drift * .8, .5 - life * 34., sin(an) * r + drift * .5);
  p += (.3 + 1.6 * life) * vec3f(sin(t * .5 + b.x * 40. + life * 7.), .3 * sin(t * .7 + b.y * 30.), cos(t * .43 + b.z * 50. + life * 6.));
  let puff = step(.86, b.w); let d = distance(p, g.cam.xyz);
  let sz = max(mix(.045 + .05 * b.w, 2.2, puff), d * .0016);
  let w = p + (g.right.xyz * q.x + g.up.xyz * q.y) * sz;
  o.cp = g.vp * vec4f(w, 1.); o.uv = q; o.wp = p;
  o.pr = vec4f(mix(.75, .016, puff) * ss(0., .06, life) * ss(1., .6, life) * ss(.8, mix(2., 6., puff), d) * ss(150., 90., d), shadow1(p), 0., d);
  return o;
}
`;

// ---------------------------------------------------------------- volumetric light shafts (half res)
const W_RAYS = S_G + W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var sR: sampler;
@group(0) @binding(2) var sS: sampler_comparison;
@group(0) @binding(3) var tSh: texture_depth_2d;
@group(0) @binding(4) var tW: texture_2d<f32>;
@group(0) @binding(5) var tDp: texture_depth${AA > 1 ? '_multisampled' : ''}_2d;
@group(0) @binding(6) var tV: texture_3d<f32>;
@group(0) @binding(7) var sC: sampler;
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let dp = textureLoad(tDp, vec2i(fc.xy) * 2, 0);
  let uv = fc.xy * 2. * g.res.zw;
  let nd = vec2f(uv.x * 2. - 1., 1. - uv.y * 2.);
  let rv = g.fwd.xyz + g.right.xyz * (nd.x * g.right.w) + g.up.xyz * (nd.y * g.up.w);
  let rl = length(rv); let rd = rv / rl;
  let zl = min(g.fwd.w / max(dp, 1e-6), 6e4);
  var tm = min(zl * rl, 120.);
  let ro = g.cam.xyz; let sx = g.sun.xyz; let sgz = sg(g.sun.w);
  let dt = tm / ${RAYN}.;
  let j = ign(fc.xy);
  var acc = vec3f(0.); var gl = vec3f(0.);
  for (var n = 0; n < ${RAYN}; n++) {
    let t = (f32(n) + j) * dt;
    let p = ro + rd * t;
    let s = g.sm * vec4f(p, 1.);
    let vis = textureSampleCompareLevel(tSh, sS, vec2f(s.x * .5 + .5, .5 - s.y * .5), s.z - .0006);
    let q = p.xz - sx.xz * (p.y / sx.y);
    let pat = select(select(.16, .012 + .2 * (1. - textureSampleLevel(tV, sC, (p - vec3f(${OX}., ${OY}., ${OZ}.)) / vec3f(${NX * VS}., ${NY * VS}., ${NZ * VS}.), 0.).g), SC == 3), .5 * ss(.1, .8, textureSampleLevel(tW, sR, q / 150., 1.).r), SC == 0);
    let o = textureSampleLevel(tV, sC, (p - vec3f(${OX}., ${OY}., ${OZ}.)) / vec3f(${NX * VS}., ${NY * VS}., ${NZ * VS}.), 0.);
    gl += exp(-sgz * t) * o.b * o.r * select(1., pwr(p) * .16, SC == 3);
    acc += exp(-sgz * t) * vis * pat * 6.;
  }
  let mu = max(dot(rd, sx), 0.);
  let ph = .25 + 1.6 * mu * mu * mu;
  return vec4f(min(acc * dt * sgz * SUNC * ph * g.mis.y + GLOW * gl * dt * .0045, vec3f(20.)), zl);
}
`;
// depth-aware 3x3 blur of the half-res shafts (hides the sampling dither)
const W_RBLUR = W_FS + /*wgsl*/`
@group(0) @binding(0) var tR: texture_2d<f32>;
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let p = vec2i(fc.xy); let mx = vec2i(textureDimensions(tR)) - 1;
  let c = textureLoad(tR, p, 0);
  var acc = vec3f(0.); var ws = 0.;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let r = textureLoad(tR, clamp(p + vec2i(x, y) , vec2i(0), mx), 0);
    let w = 1. / (.03 + abs(r.a - c.a) / c.a);
    acc += r.rgb * w; ws += w;
  } }
  return vec4f(acc / ws, c.a);
}
`;

// ---------------------------------------------------------------- final composite
const W_POST = S_G + W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var sC: sampler;
@group(0) @binding(2) var tS: texture_2d<f32>;
@group(0) @binding(3) var tR: texture_2d<f32>;
@group(0) @binding(4) var tB: texture_2d<f32>;
@group(0) @binding(5) var tDp: texture_depth${AA > 1 ? '_multisampled' : ''}_2d;
fn tmap(x: vec3f) -> vec3f { return sat3((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)); }
fn sat3(x: vec3f) -> vec3f { return clamp(x, vec3f(0.), vec3f(1.)); }
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let px = vec2i(fc.xy);
  let uv = fc.xy * g.res.zw;
  let zf = min(g.fwd.w / max(textureLoad(tDp, px, 0), 1e-6), 6e4);
  // depth-aware upsample of the half-res shafts
  let h = fc.xy * .5 - .5; let b = floor(h); let f = h - b; let bi = vec2i(b);
  let mx = vec2i(textureDimensions(tR)) - 1;
  var acc = vec3f(0.); var ws = 0.;
  for (var k = 0; k < 4; k++) {
    let o = vec2i(k & 1, k >> 1);
    let r = textureLoad(tR, clamp(bi + o, vec2i(0), mx), 0);
    let bw = mix(1. - f.x, f.x, f32(o.x)) * mix(1. - f.y, f.y, f32(o.y));
    let w = (bw + .02) / (.02 + abs(r.a - zf) / zf);
    acc += r.rgb * w; ws += w;
  }
  var c = textureLoad(tS, px, 0).rgb;
  // a macro lens: sharp where the pilot looks, soft in front of and behind it; the cockpit itself stays sharp
  if (!LOW && zf >= 1.1) {
    let A = ${SET.coc} * g.res.y; let fz = g.mis.w; let c0 = min(abs(zf - fz) / zf, 1.3) * A;
    var sm = c; var w = 1.; let j0 = ign(fc.xy) * 6.283;
    for (var k = 1; k <= 40; k++) {
      let r = sqrt(f32(k) / 40.) * A * 1.3; let a = f32(k) * 2.39996 + j0;
      let q = clamp(px + vec2i(round(vec2f(cos(a), sin(a)) * r)), vec2i(0), vec2i(g.res.xy) - 1);
      let z = g.fwd.w / max(textureLoad(tDp, q, 0), 1e-6);
      var cs = select(min(abs(z - fz) / z, 1.3) * A, 0., z < 1.1); if (z > zf) { cs = min(cs, c0 * 1.5); }
      let m = ss(r - 1., r + .5, cs); sm += min(textureLoad(tS, q, 0).rgb, vec3f(1.5)) * m; w += m;
    }
    c = sm / w;
  }
  c += acc / ws;
  let bl = textureSampleLevel(tB, sC, uv, 0.).rgb;
  c = mix(c, bl, .06) + bl * .03;
  c *= g.mis.x;
  let q = uv - .5;
  c *= 1. - dot(q, q) * .55;
  c = tmap(c);
  let l0 = dot(c, vec3f(.2126, .7152, .0722));
  let l = mix(l0, l0 * l0 * (3. - 2. * l0), .55);
  c *= l / max(l0, 1e-4);
  c = mix(c, vec3f(l), ss(.55, 1., l) * .1);
  c = mix(vec3f(l), c, .93) + vec3f(.008, .002, 0.);
  c = pow(max(c, vec3f(0.)), vec3f(1. / 2.2));
  let n = ign(fc.xy) + ign(fc.xy + 37.) - 1.;
  return vec4f(c + n / 255., 1.);
}
`;
