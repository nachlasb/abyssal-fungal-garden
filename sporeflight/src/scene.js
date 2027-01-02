// ============================================================================
// the three settings: biology, layout and meshes (load-time only)
// ============================================================================
// um: real size of one world unit in micrometres. Every organism below is built to that scale.
// start: ship position, yaw, pitch. lim: lowest and highest flight level, distance from the centre
const SET = [
  { um: 4000, name: 'The Forest Floor', sub: 'Birch and pine wood, October, mid-afternoon', sun: [-0.42, 0.72, -0.62], expo: 0.74, rays: 0.16,
    start: [-8, -31, 47, 0.3, 0.1], speed: [12, 34], coc: 0.0055, lamp: 0.5, lim: [-56, 16, 128] },
  { um: 4, name: 'Between the Gills', sub: 'Under the cap of a deer mushroom, Pluteus cervinus', sun: [0.1, 0.8, -0.58], expo: 0.78, rays: 0.1,
    start: [-8, 4, 44, -0.05, -0.08], speed: [9, 28], coc: 0.005, lamp: 0.55, lim: [-62, 62, 150] },
  { um: 1000, name: 'The Foxfire Log', sub: 'Inside a fallen oak, eastern North America, moonlit night', sun: [0.2, 1, -0.3], expo: 1.15, rays: .5,
    start: [-3, -24.5, 46, -0.14, -0.09], speed: [10, 32], coc: 0.0032, lamp: 7, lim: [-50, -2, 150] },
  { um: 1.1e6, name: 'Dome Station', sub: 'Late afternoon', sun: [-0.55, 0.5, 0.62], expo: 0.66, rays: 0.16,
    start: [-62, 9, 118, 0.42, 0.0], speed: [16, 46], coc: 0.0016, lamp: 3, lim: [-46, 108, 165] },
][SC];

const SOW = [-40, -34], SLUG = [22, -47, 0.5];

// ---------------------------------------------------------------- terrain mesh from the density grid
function buildTerrain(D) {
  const sn = surfaceNets(D, NX, NY, NZ), nv = sn.nv, gp = sn.pos;
  const smp = sampler3(D, NX, NY, NZ);
  const vb = new ArrayBuffer(nv * 16), vf = new Float32Array(vb), v8 = new Int8Array(vb);
  const wp = new Float32Array(nv * 3), wn = new Float32Array(nv * 3);
  for (let k = 0; k < nv; k++) {
    const x = gp[k * 3], y = gp[k * 3 + 1], z = gp[k * 3 + 2], e = 0.8;
    let nx = smp(x - e, y, z) - smp(x + e, y, z), ny = smp(x, y - e, z) - smp(x, y + e, z), nz = smp(x, y, z - e) - smp(x, y, z + e);
    const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    wp[k * 3] = vf[k * 4] = OX + x * VS; wp[k * 3 + 1] = vf[k * 4 + 1] = OY + y * VS; wp[k * 3 + 2] = vf[k * 4 + 2] = OZ + z * VS;
    wn[k * 3] = nx; wn[k * 3 + 1] = ny; wn[k * 3 + 2] = nz;
    v8[k * 16 + 12] = round(nx * 127); v8[k * 16 + 13] = round(ny * 127); v8[k * 16 + 14] = round(nz * 127); v8[k * 16 + 15] = 127;
  }
  const nq = sn.ni / 6, key = new Uint8Array(nq), cnt = new Uint32Array(CELLS * CELLS + 1);
  const lo = new Float32Array(CELLS * CELLS).fill(1e9), hi = new Float32Array(CELLS * CELLS).fill(-1e9);
  for (let q = 0; q < nq; q++) {
    const a = sn.idx[q * 6] * 3;
    const c = clamp(floor((wp[a] - OX) / CELLW), 0, CELLS - 1) + CELLS * clamp(floor((wp[a + 2] - OZ) / CELLW), 0, CELLS - 1);
    key[q] = c; cnt[c + 1]++;
    for (let j = 0; j < 6; j++) { const y = wp[sn.idx[q * 6 + j] * 3 + 1]; if (y < lo[c]) lo[c] = y; if (y > hi[c]) hi[c] = y; }
  }
  for (let c = 0; c < CELLS * CELLS; c++) cnt[c + 1] += cnt[c];
  const ib = new Uint32Array(sn.ni), fill = cnt.slice();
  for (let q = 0; q < nq; q++) { const o = fill[key[q]]++ * 6; for (let j = 0; j < 6; j++) ib[o + j] = sn.idx[q * 6 + j]; }
  return { vb, ib, nv, wp, wn, smp, start: cnt, lo, hi };
}

// ---------------------------------------------------------------- the world
function makeWorld(D, T) {
  const gi = (x, y, z) => x + NX * (y + NY * z), smp = T.smp;
  const Dw = (x, y, z) => smp((x - OX) / VS, (y - OY) / VS, (z - OZ) / VS);
  const nCells = CELLS * CELLS;
  const cellOf = (x, z) => clamp(floor((x - OX) / CELLW), 0, CELLS - 1) + CELLS * clamp(floor((z - OZ) / CELLW), 0, CELLS - 1);
  const cells = () => Array.from({ length: nCells }, () => []);
  const big = cells(), small = cells();
  let nth = 0;
  const leaf = (L, x, y, z, len, yaw, tilt, wid, hA, type, s1, s2, bend) => { if (type === 1 || !(nth++ % THIN)) L[cellOf(x, z)].push(x, y, z, len, yaw, tilt, type === 1 ? wid : wid * (1 + LV / 2), hA, type, s1, s2, bend); };
  // a kind: one mesh + material, drawn instanced and culled by cell. near/far: draw range; r: how far it reaches from its origin
  const kinds = [];
  const kind = (mesh, mat, r, o = {}) => { kinds.push({ mesh: mesh.build ? mesh.build() : mesh, mat, r, near: 0, far: 400, shadow: true, L: cells(), ...o }); return kinds.length - 1; };
  const put = (k, x, y, z, sc, q, seed = rnd(), ts = 1, bob = 0) => { for (const i of [].concat(k)) kinds[i].L[cellOf(x, z)].push(x, y, z, sc, q[0], q[1], q[2], q[3], kinds[i].mat, seed, ts, bob); };
  const absorb = new Float32Array((NX / 2) * (NY / 2) * (NZ / 2)), glow = new Float32Array((NX / 2) * (NY / 2) * (NZ / 2));
  const hx = NX / 2, hy = NY / 2, hz = NZ / 2, H2 = VS * 2;
  const blob = (A, x, y, z, rx, ry, v) => { // soft ellipsoid into a half-res volume
    const X = (x - OX) / H2, Y = (y - OY) / H2, Z = (z - OZ) / H2, a = rx / H2, b = ry / H2;
    for (let k = max(0, floor(Z - a)); k <= min(hz - 1, Z + a); k++) for (let j = max(0, floor(Y - b)); j <= min(hy - 1, Y + b); j++) for (let i = max(0, floor(X - a)); i <= min(hx - 1, X + a); i++) {
      const d = ((i - X) ** 2 + (k - Z) ** 2) / (a * a) + ((j - Y) / b) ** 2; if (d < 1) A[i + hx * (j + hy * k)] += v * (1 - d) * (1 - d);
    }
  };
  const gy = (x, z) => { // topmost ground at x, z
    const ix = clamp(round((x - OX) / VS), 1, NX - 2), iz = clamp(round((z - OZ) / VS), 1, NZ - 2);
    for (let y = NY - 2; y >= 0; y--) { const d = D[gi(ix, y, iz)], a = D[gi(ix, y + 1, iz)]; if (a <= 0 && d > 0) return OY + (y + d / (d - a)) * VS; }
    return -50;
  };
  const floorY = (x, y, z) => { for (let i = 0; i < 200; i++, y -= 0.25) if (Dw(x, y, z) > 0) return y; return y; }; // ground below a point
  const grad = (x, y, z) => { const e = 0.6, nx = Dw(x - e, y, z) - Dw(x + e, y, z), ny = Dw(x, y - e, z) - Dw(x, y + e, z), nz = Dw(x, y, z - e) - Dw(x, y, z + e), l = hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
  const snap = (x, y, z, n, reach = 3) => { // nearest surface along n
    let s = -reach, prev = Dw(x + n[0] * reach, y + n[1] * reach, z + n[2] * reach); if (prev > 0) return null;
    for (let t = reach - 0.2; t > -reach; t -= 0.2) { const d = Dw(x + n[0] * t, y + n[1] * t, z + n[2] * t); if (d > 0) { const u = t + 0.2 * (1 - prev / (prev - d)); return [x + n[0] * u, y + n[1] * u, z + n[2] * u]; } prev = d; }
    return null;
  };
  const pickV = () => ((rnd() * T.nv) | 0) * 3;
  const spin = (a = rnd() * TAU) => qAxis(0, 1, 0, a);
  const moss = (x, z) => (SC ? 0 : sstep(0.47, 0.58, fbm(x * 0.028 + 3, 7, z * 0.028, 3)));
  let gmA = null, sprout = null, out3 = null;
  // solid organisms, for flying into: f(x, y, z) in mesh space is the depth inside (> 0) or minus the distance outside
  const bodies = [], spots = []; // spots: things to identify: species, x, y, z, radius
  const body = (x, y, z, s, q, r, f) => { const o = { x, y, z, s, q: [-q[0], -q[1], -q[2], q[3]], r: r * s, f }; bodies.push(o); return o; };
  const agarics = [];

  if (SC === 0) {
    // ------------------------------------------------------------ 1 unit = 4 mm
    const AM = [
      // Amanita muscaria: cap 14-17 cm, stipe 14-16 cm with skirt-like ring and a bulb ringed with veil remains
      shroom({ seed: 1, H: 37, R: 19, cap: (r) => 7.5 * (1 - pow(r, 2.3)), flesh: (r) => 1.5 * (1 - r * 0.8), gill: (r) => 2.7 * pow(sin(PI * clamp(r * 0.93, 0, 1)), 0.6), ng: 150, r0: 0.17, stipe: (t) => 2.5 - 0.7 * t + 2.3 * exp(-pow((t - 0.05) / 0.09, 2)) + 0.32 * exp(-pow(t / 0.17, 2)) * sin(t * 130), bend: [3, 1.5], tilt: 0.1, ring: 0.74, warts: 120 }),
      shroom({ seed: 2, H: 27, R: 14, cap: (r) => 9 * (1 - pow(r, 2.1)), flesh: (r) => 1.6 * (1 - r * 0.8), gill: (r) => 2.2 * pow(sin(PI * clamp(r * 0.93, 0, 1)), 0.6), ng: 120, r0: 0.2, stipe: (t) => 2.3 - 0.5 * t + 2.3 * exp(-pow((t - 0.05) / 0.1, 2)) + 0.3 * exp(-pow(t / 0.17, 2)) * sin(t * 100), bend: [-3, 2], tilt: 0.14, ring: 0.7, warts: 130 }),
      shroom({ seed: 3, H: 12, R: 7.5, cap: (r) => 9.5 * (1 - pow(r, 2.6)), flesh: () => 1, gill: (r) => 0.6 * sin(PI * r), ng: 40, r0: 0.4, stipe: (t) => 4.6 - 1.4 * t + 0.4 * sin(t * 42) * (1 - t), bend: [0.4, 0], tilt: 0.02, warts: 150 }),
    ].map((m) => Object.assign([kind(m.cap, 10, 42), kind(m.gills, 11, 42), kind(m.stipe, 12, 42), kind(m.warts, 12, 42)], { m }));
    sprout = AM[2]; // the young one that grows at the end
    // kept clear of moss and litter, so that the new mycelium shows
    const bare = (x, z) => hypot(x - SOW[0], z - SOW[1]) < 20 || hypot(x - SLUG[0], z - SLUG[1]) < 15;
    // Laccaria amethystina: cap 2.5-4 cm, slender stipe 6-8 cm, thick, widely spaced gills
    const LA = [0, 1].map((v) => shroom({ seed: 7 + v, H: 17 + v * 4, R: 4.4 + v, cap: (r) => 1.9 * (1 - pow(r, 2.2)) - 0.9 * exp(-pow(r / 0.3, 2)) * v, flesh: () => 0.25, gill: (r) => 1.25 * pow(sin(PI * clamp(r * 0.9 + 0.08, 0, 1)), 0.6), ng: 30, r0: 0.13, stipe: (t) => 0.72 - 0.14 * t, bend: [2.2 - 4 * v, 1.2], tilt: 0.16, wave: 0.3 }))
      .map((m) => [kind(m.cap, 13, 25), kind(m.gills, 13, 25), kind(m.stipe, 13, 25)].concat([m]));
    // Cantharellus cibarius: one funnel, blunt ridges running down it instead of gills
    const CH = kind(meshChanterelle(), 14, 16);
    const am = (v, x, z, sc, a, genet) => {
      const y = gy(x, z) - 1, q = spin(a), m = AM[v].m; put(AM[v], x, y, z, sc, q); body(x, y, z, sc, q, 48, m.f);
      const t = qRot(q, m.top), cx = x + t[0] * sc, cy = y + t[1] * sc, cz = z + t[2] * sc; spots.push([0, cx, cy + 3, cz, m.R * sc]);
      if (v < 2) agarics.push({ x: cx, y: cy, z: cz, r: m.R * sc, ground: y, genet }); const H = [44, 35, 20][v] * sc, R = [19, 14, 7.5][v] * sc; blob(absorb, x, y + H * 0.84, z, R * 1.05, 4, 0.5); return [x, y + H, z]; };
    rseed(1);
    // genet: caps with the same number grow from one mycelium, so their spores come from the same parent
    am(0, 13, -14, 1, 0.5, 1); am(1, -17, -33, 1, 2.2, 1); am(2, 33, 6, 1, 0, 1); am(0, 52, -62, 1.05, 3, 2); am(1, -66, -52, 1.1, 1, 3); am(2, -2, -44, 0.9, 2, 1); am(1, 84, -22, 1, 4, 2); am(0, -88, -4, 0.9, 5, 3); am(2, -36, 12, 0.85, 1, 3); am(1, 74, -74, 0.8, 1, 2);
    for (const [x, z, n, r] of [[-25, 3, 7, 7], [34, -30, 6, 7], [2, -70, 8, 9], [-60, 18, 6, 8], [62, 26, 6, 8], [-82, -70, 7, 9]]) for (let i = 0; i < n; i++) { const X = x + rr(-r, r), Z = z + rr(-r, r), s = rr(0.55, 1.1); const q = qMul(spin(), qAxis(1, 0, 0, rr(-0.12, 0.12))), L = LA[i & 1], y = gy(X, Z) - 0.5; put(L.slice(0, 3), X, y, Z, s, q); body(X, y, Z, s, q, 26, L[3].f); spots.push([1, X, y + L[3].top[1] * s, Z, 5]); }
    for (const [x, z, n, r] of [[26, 24, 6, 6], [-64, -14, 5, 7], [70, -40, 6, 8], [10, -92, 6, 8]]) for (let i = 0; i < n; i++) { const X = x + rr(-r, r), Z = z + rr(-r, r); const s = rr(0.7, 1.25), q = qMul(spin(), qAxis(1, 0, 0, rr(-0.25, 0.25))), y = gy(X, Z) - 0.6; put(CH, X, y, Z, s, q); body(X, y, Z, s, q, 15, CHF); spots.push([2, X, y + 9 * s, Z, 6]); }
    // birch trunks, 18-26 cm across
    const BT = kind(meshTrunk(), 17, 300);
    for (const [x, z, s] of [[-74, -104, 1], [92, -128, 0.9], [-138, -30, 1.05], [134, 20, 0.9], [-4, -176, 0.62], [30, 140, 1], [-100, 90, 0.9], [168, -90, 1]]) { const q = qMul(spin(), qAxis(1, 0, 0, rr(-0.04, 0.04))); put(BT, x, -52, z, s, q); body(x, -52, z, s, q, 400, (X, Y, Z) => 25 * (1 + 0.45 * exp(-max(Y, 0) / 11)) * (1 - Y * 0.0006) - hypot(X, Z)); spots.push([4, x, 1e9, z, 24 * s]); }
    // fallen birch leaves (4-6 cm) and Scots pine needles, which drop in pairs (5-6 cm)
    const BL = [0, 1, 2].map((v) => kind(meshBirchLeaf(v), 15, 9, { far: 190 })), PN = kind(meshNeedles(), 16, 9, { far: 90, shadow: false }), TW = kind(meshTwig(), 1, 18, { far: 160 });
    rseed(3);
    const lie = (x, z, lift, tilt) => { const y = gy(x, z), n = grad(x, y, z); return [y + lift, qMul(qFromY(n[0], n[1], n[2]), qMul(spin(), qAxis(rr(-1, 1), 0, rr(-1, 1), rr(-tilt, tilt))))]; };
    for (let i = 0; i < 4200; i++) { const a = rnd() * TAU, r = sqrt(rnd()) * 170, x = cos(a) * r, z = sin(a) * r; if (rnd() < moss(x, z) * 0.82 || bare(x, z)) continue; const [y, q] = lie(x, z, rr(0.3, 1.3), 0.5); put(BL[i % 3], x, y, z, rr(0.75, 1.2), q); }
    for (let i = 0; i < 16000 / THIN; i++) { const a = rnd() * TAU, r = sqrt(rnd()) * 120, x = cos(a) * r, z = sin(a) * r; if (rnd() < moss(x, z) * 0.9 || bare(x, z)) continue; const [y, q] = lie(x, z, rr(0.2, 1.1), 0.25); put(PN, x, y, z, rr(0.8, 1.1), q); if (i % 24 === 0) spots.push([5, x, y, z, 5]); }
    for (let i = 0; i < 130; i++) { const a = rnd() * TAU, r = sqrt(rnd()) * 150, x = cos(a) * r, z = sin(a) * r; const [y, q] = lie(x, z, 0.6, 0.15); put(TW, x, y, z, rr(0.5, 1.1), q); }
    // Polytrichum moss: unbranched shoots 3-6 cm, narrow spreading leaves, wiry red setae with a capsule
    const CP = kind(meshLathe([[0, -0.9, 1], [0.3, -0.85, 1], [0.34, -0.6, 1], [0.5, -0.45, 1], [0.55, 0.3, 1], [0.42, 0.8, 1], [0.2, 1, 1], [0, 1.5, 1]], 8, 0, 4), 18, 2, { far: 110 });
    rseed(4);
    for (let i = 0; i < 30000; i++) {
      const a = rnd() * TAU, r = sqrt(rnd()) * 150, x = cos(a) * r, z = sin(a) * r, m = moss(x, z); if (rnd() > m || bare(x, z)) continue; if (i % 40 === 0) spots.push([3, x, gy(x, z) + 8, z, 7]);
      const near = r < 75, y = gy(x, z) - 0.3, h = rr(5, 12) * (0.5 + 0.5 * m), la = rnd() * TAU, ln = rr(0, 0.2), n = h * (near ? 6.5 : 3) | 0, s1 = rnd();
      leaf(big, x, y, z, h, la, ln, 0.22, 0, 1, s1, 0.2, 0.35);
      for (let j = 0; j < n; j++) { const t = 0.12 + 0.88 * j / n, hh = t * h * 0.97; leaf(big, x + cos(la) * sin(ln) * hh, y + cos(ln) * hh, z + sin(la) * sin(ln) * hh, rr(1.4, 2.2) * (1 - 0.35 * t), j * 2.39996 + s1 * 6, mix(1.25, 0.25, t * t * t), near ? 0.24 : 0.42, hh, 0, rnd(), t, rr(0.25, 0.5)); }
      if (rnd() < 0.085) { const H = h + rr(7, 13); leaf(big, x, y + h * 0.8, z, H - h * 0.8, la, 0.06, 0.3, 0, 1, rnd(), 0.9, 0.34); put(CP, x + cos(la) * 0.06 * H * 0.5, y + H, z + sin(la) * 0.06 * H * 0.5, 0.5, qMul(spin(), qAxis(1, 0, 0, rr(0.4, 1)))); }
    }
    for (let i = 0; i < 170000; i++) { const a = rnd() * TAU, r = sqrt(rnd()) * 130, x = cos(a) * r, z = sin(a) * r; if (rnd() > moss(x, z) * 1.1 + 0.03 || bare(x, z)) continue; const y = gy(x, z) - 0.1; for (let j = 0; j < 3; j++) leaf(small, x, y, z, rr(0.5, 1.5), rnd() * TAU, rr(0.1, 1), rr(0.16, 0.3), 0, 0, rnd(), rnd(), rr(0.3, 0.7)); }
    // a red slug (8 cm) on its way to the amethyst deceivers
    { const m = meshSlug(SLUG[0], SLUG[1], SLUG[2], gy); put(kind(m, 19, 1000), 0, 0, 0, 1, [0, 0, 0, 1], 0.3); for (const c of m.spine) body(c[0], c[1], c[2], 1, [0, 0, 0, 1], 5, (x, y, z) => 2.1 - hypot(x, y, z)); spots.push([7, SLUG[0], gy(SLUG[0], SLUG[1]) + 2, SLUG[1], 9]); }
    // birch root tips at the sowing place: short, blunt and branching
    put(kind(meshRootTips(gy), 23, 1000), 0, 0, 0, 1, [0, 0, 0, 1], 0.5);
    gmA = (x, z) => [moss(x, z), 0, 0, fbm(x * 0.05, 3, z * 0.05, 3)];
  } else if (SC === 1) {
    // ------------------------------------------------------------ 1 unit = 4 µm
    const B = [0, 1].map((v) => meshBasidium(v)), yng = meshBasidium(2), low = meshBasidium(3);
    const KB = kind(B[0].body, 20, 8, { far: 62 }), KS = kind(B[0].spores, 21, 8, { far: 62 }), KE = kind(B[1].body, 20, 8, { far: 62 }), KY = kind(yng.body, 20, 6, { far: 62, shadow: false });
    const KL = kind(low.body, 20, 8, { near: 62, far: 190, shadow: false }), KLS = kind(low.spores, 21, 8, { near: 62, far: 190, shadow: false });
    const KC = [0, 1, 2].map((v) => kind(meshCystidium(v), 22, 24));
    rseed(1);
    const occ = new Set(), wall = (k) => T.wn[k] * T.wn[k] > 0.45 && T.wp[k + 1] < 66 && abs(T.wp[k]) < 62 && T.wp[k + 2] > -165 && T.wp[k + 2] < 90;
    const out = (k, j) => { const n = [T.wn[k] + rr(-j, j), T.wn[k + 1] + rr(-j, j), T.wn[k + 2] + rr(-j, j)], l = hypot(...n); return n.map((v) => v / l); };
    for (let i = 0; i < 420000; i++) {
      const k = pickV(); if (!wall(k)) continue;
      const x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], key = (x > 0 ? 1e8 : 0) + (abs(x) > 37 ? 2e8 : 0) + floor((y + 90) / 2.5) * 1000 + floor((z + 200) / 2.5); if (occ.has(key)) continue; occ.add(key);
      const n = out(k, 0.13), q = qMul(qFromY(n[0], n[1], n[2]), spin()), u = rnd(), sc = rr(0.85, 1.12), rise = rr(-2.2, 0.2), s = rnd();
      const X = x + n[0] * rise, Y = y + n[1] * rise, Z = z + n[2] * rise, ripe = u < 0.4;
      put(ripe ? [KB, KS] : u < 0.6 ? KE : KY, X, Y, Z, sc, q, s); put(ripe ? [KL, KLS] : KL, X, Y, Z, sc, q, s);
    }
    // pleurocystidia: thick-walled, 50-90 µm, crowned with 2-5 hooks
    rseed(2); const taken = [];
    for (let i = 0; i < 9000 && taken.length < 620; i++) {
      const k = pickV(), x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2]; if (!wall(k) || (abs(z - 46) < 13 && abs(y - 6) < 12) || taken.some((p) => hypot(p[0] - x, p[1] - y, p[2] - z) < 9)) continue;
      taken.push([x, y, z]); const n = out(k, 0.16); put(KC[taken.length % 3], x - n[0] * 2.5, y - n[1] * 2.5, z - n[2] * 2.5, rr(0.72, 1.15), qMul(qFromY(...n), spin()));
    }
  } else if (SC === 3) {
    // ------------------------------------------------------------ 1 unit = 1.1 m
    const S = makeStation(), Q0 = [0, 0, 0, 1], big_ = { far: 1000 };
    out3 = S;
    PODS.forEach((P, i) => {
      const o = wpos(P, 0, 0, 0), n = max(18, round(P.seg * 0.45));
      put(kind(S.paint[i], 50, 130, big_), o[0], o[1], o[2], K, Q0, 0); put(kind(S.hull[i], 51, 130, big_), o[0], o[1], o[2], K, Q0, n / 100);
      const f = S.solid[i]; body(o[0], o[1], o[2], K, Q0, 46, f); // near() measures from here
    });
    put(kind(S.bridges, 50, 130, big_), ...ST0, K, Q0, 0);
    for (const b of S.bodies) { const F_ = b.f, c = b.c, h = b.b, i = b.i; body(...ST0, K, Q0, 90, (x, y, z) => {
      const X = x - F_.o[0], Y = y - F_.o[1], Z = z - F_.o[2], u = [F_.x, F_.y, F_.z].map((a, j) => a[0] * X + a[1] * Y + a[2] * Z - c[j]), e = u.map((v, j) => abs(v) - h[j]), m_ = max(...e), d = b.ball ? h[0] - hypot(...u) : m_ > 0 ? -hypot(...e.map((v) => max(v, 0))) : -m_;
      return i ? min(d, max(abs(u[0]) - i[0], abs(u[1] - 0.2) - i[1])) : d; }); }
    const LC = kind(S.cage, 50, 4, { far: 320 }); for (const l of S.lifts) put(LC, l[0], l[1], l[2], K * 0.8, Q0, rnd(), 1, l[3]);
    for (const l of S.lights) blob(glow, ...l);
    for (const s_ of S.spots) spots.push(s_);
    // boulders, half sunk into the sand
    const RK = [0, 1, 2].map((v) => kind(icosphere(3, (x, y, z) => { const r = 0.7 + 0.6 * fbm(x * 1.4 + v * 9, y * 1.4, z * 1.4, 4); return [x * r * 1.3, y * r * 0.8, z * r]; }), 53, 16, { far: 1000 }));
    rseed(9); for (let i = 0; i < 260; i++) { const a = rnd() * TAU, r = 30 + sqrt(rnd()) * 150, x = cos(a) * r, z = sin(a) * r; put(RK[i % 3], x, gy(x, z), z, 0.5 + 9 * pow(rnd(), 5), spin()); }
  } else {
    // ------------------------------------------------------------ 1 unit = 1 mm
    const PA = [0, 1, 2].map((v) => { const m = meshPanellus(v); return [kind(m.cap, 30, 15), kind(m.gills, 31, 15)]; });
    const isIn = (k) => abs(T.wp[k]) < 75 && T.wp[k + 1] < -3 && Dw(T.wp[k] + T.wn[k] * 3, T.wp[k + 1] + T.wn[k + 1] * 3, T.wp[k + 2] + T.wn[k + 2] * 3) < 0;
    rseed(1);
    const caps = [], shelf = (k, sc) => {
      const x = T.wp[k], y = T.wp[k + 1], z = T.wp[k + 2], a = atan2(-T.wn[k + 2], T.wn[k]) + rr(-0.3, 0.3);
      if (caps.some((c) => hypot(c[0] - x, (c[1] - y) * 1.9, c[2] - z) < (c[3] + sc) * 0.72)) return;
      const v = caps.length % 3; caps.push([x, y, z, sc]);
      put(PA[v], x - T.wn[k] * sc * 0.12, y, z - T.wn[k + 2] * sc * 0.12, sc, qMul(spin(a), qAxis(0, 0, 1, rr(-0.06, 0.2))));
      const ox = x + cos(a) * sc * 0.6, oz = z - sin(a) * sc * 0.6; blob(glow, ox, y - sc * 0.35, oz, sc * 2.5, sc * 2.1, 0.34); blob(absorb, ox, y, oz, sc, 2, 0.4);
    };
    // clusters of overlapping shelves (caps 10-28 mm wide) on the walls
    const C = [[-46, -24, 22, 15, 26], [47, -19, 8, 15, 26], [-44, -16, -26, 15, 22], [48, -27, -42, 18, 26], [-50, -24, -76, 18, 24], [46, -18, -100, 18, 22], [-46, -22, -130, 20, 20], [48, -22, 62, 12, 12], [-48, -26, 78, 14, 14], [44, -22, 110, 20, 16], [-46, -22, 130, 20, 16]];
    for (const c of C) { let n = 0; for (let i = 0; i < 160000 && n < c[4]; i++) { const k = pickV(); if (hypot(T.wp[k] - c[0], T.wp[k + 1] - c[1], T.wp[k + 2] - c[2]) > c[3] || abs(T.wn[k + 1]) > 0.62 || !isIn(k)) continue; const b = caps.length; shelf(k, rr(5, 13)); n += caps.length > b ? 1 : 0.05; } }
    // luminous mycelium spreading through the wood: patches of glow, with loose hyphae standing off the surface
    rseed(2); const pat = [];
    for (let i = 0; i < 9000 && pat.length < 46; i++) { const k = pickV(); if (isIn(k) && !pat.some((p) => hypot(p[0] - T.wp[k], p[1] - T.wp[k + 1], p[2] - T.wp[k + 2]) < 24)) { pat.push([T.wp[k], T.wp[k + 1], T.wp[k + 2]]); blob(glow, T.wp[k], T.wp[k + 1], T.wp[k + 2], rr(13, 24), rr(10, 16), 0.3); } }
    for (let i = 0; i < 420000; i++) { const k = pickV(); if (!isIn(k)) continue; const g = glow[(round((T.wp[k] - OX) / H2)) + hx * (round((T.wp[k + 1] - OY) / H2) + hy * round((T.wp[k + 2] - OZ) / H2))]; if (rnd() > g * 1.6) continue; const ny = T.wn[k + 1]; leaf(big, T.wp[k], T.wp[k + 1], T.wp[k + 2], rr(0.6, 2.6), atan2(T.wn[k + 2], T.wn[k]) + rr(-0.8, 0.8), Math.acos(clamp(ny + rr(-0.4, 0.4), -1, 1)), rr(0.04, 0.09), 0, 3, rnd(), rnd(), rr(0.1, 0.9)); }
    // Armillaria rhizomorphs: dark branching bootlaces, 1-2 mm thick, running along the grain
    rseed(5); const RZ_ = new Mesh();
    const cord = (k, dir, r, n, depth) => {
      let p = [T.wp[k], T.wp[k + 1], T.wp[k + 2]], h = rr(-0.5, 0.5); const pts = [];
      for (let i = 0; i < n; i++) {
        const g = grad(...p), nn = [g[0], g[1], g[2]]; h += rr(-0.28, 0.28); h *= 0.95;
        let t = [-nn[1] * sin(h), nn[0] * sin(h), dir * cos(h)]; const d = t[0] * nn[0] + t[1] * nn[1] + t[2] * nn[2]; t = t.map((v, j) => v - nn[j] * d);
        const s = snap(p[0] + t[0] * 1.6, p[1] + t[1] * 1.6, p[2] + t[2] * 1.6, nn, 4); if (!s) break;
        p = s; pts.push([p[0] + nn[0] * r * 0.5, p[1] + nn[1] * r * 0.5, p[2] + nn[2] * r * 0.5]);
        if (depth && rnd() < 0.05) { let b = 0, bd = 9; for (let j = 0; j < 4000; j++) { const q = pickV(), e = hypot(T.wp[q] - p[0], T.wp[q + 1] - p[1], T.wp[q + 2] - p[2]); if (e < bd) { bd = e; b = q; } } if (bd < 2) cord(b, dir, r * 0.7, n * 0.5 | 0, depth - 1); }
      }
      if (pts.length > 5) RZ_.tube(pts, (i) => r * (1 - 0.5 * i / pts.length) * (0.9 + 0.2 * vnoise(i * 0.7, r * 9, 1)), 7, true, (i) => i / pts.length);
    };
    for (let i = 0, n = 0; i < 3000 && n < 34; i++) { const k = pickV(); if (!isIn(k) || abs(T.wp[k + 2]) > 130) continue; cord(k, rnd() < 0.5 ? 1 : -1, rr(0.5, 0.95), 40 + rnd() * 50 | 0, 2); n++; }
    put(kind(RZ_, 32, 1000), 0, 0, 0, 1, [0, 0, 0, 1], 0.4);
    // splinters and crumbs of rotten wood
    const SP = [0, 1, 2].map((v) => kind(icosphere(2, (x, y, z) => { const r = 1 + (fbm(x * 2 + v * 9, y * 2, z * 2, 2) - 0.5) * 0.9; return [x * r * 0.55, y * r * 0.38, z * r * (2.6 + v)]; }), 1, 12, { far: 170 }));
    rseed(6);
    for (let i = 0, n = 0; i < 90000 && n < 2600; i++) { const k = pickV(); if (T.wn[k + 1] < 0.6 || !isIn(k)) continue; n++; put(SP[n % 3], T.wp[k], T.wp[k + 1] + 0.15, T.wp[k + 2], 0.25 + 1.5 * pow(rnd(), 3), qMul(spin(rr(-0.7, 0.7)), qAxis(1, 0, 0, rr(-0.25, 0.25))), rnd(), 2); }
    // springtails (Collembola, 2-3 mm), which graze on the fungus
    const ST = kind(meshSpringtail(), 33, 4);
    rseed(8);
    for (const [x, z, a] of [[-17, 16, 0.6], [-13.5, 19, 2.9], [-20, 13, 4.4], [14, 12, 2.4], [-16, 2, 4], [20, 30, 5.2], [4, -14, 1], [-22, 34, 3], [8, -40, 2]]) { const y = floorY(x, -24, z), n = grad(x, y, z); put(ST, x, y, z, rr(0.9, 1.25), qMul(qFromY(n[0] * 0.6, n[1], n[2] * 0.6), spin(a))); }
    const near = (x, z) => { let b = caps[0], bd = 1e9; for (const c of caps) { const d = hypot(c[0] - x, c[2] - z); if (d < bd && c[3] > 8) { bd = d; b = c; } } return b; };
    const c1 = near(-40, 14), sy = floorY(-17, -24, 16);
  }

  // --- pack leaves (36 bytes: 8 floats + 4 unorm8), sorted by culling cell
  const pack = (L, step = 1, wm = 1) => {
    let n = 0; const start = new Uint32Array(nCells + 1);
    for (let c = 0; c < nCells; c++) { start[c] = n; n += Math.ceil(L[c].length / 12 / step); }
    start[nCells] = n;
    const buf = new ArrayBuffer(max(n, 1) * 36), f = new Float32Array(buf), u8 = new Uint8Array(buf), lo = new Float32Array(nCells).fill(1e9), hi = new Float32Array(nCells).fill(-1e9);
    let k = 0;
    for (let c = 0; c < nCells; c++) { const a = L[c]; for (let i = 0; i < a.length; i += 12 * step, k++) {
      for (let j = 0; j < 8; j++) f[k * 9 + j] = a[i + j];
      f[k * 9 + 6] *= wm;
      u8[k * 36 + 32] = a[i + 8]; u8[k * 36 + 33] = a[i + 9] * 255; u8[k * 36 + 34] = a[i + 10] * 255; u8[k * 36 + 35] = a[i + 11] * 255;
      const y = a[i + 1], l = a[i + 3]; if (y - l < lo[c]) lo[c] = y - l; if (y + l > hi[c]) hi[c] = y + l;
    } }
    return { buf, n, start, lo, hi };
  };
  for (const o of kinds) {
    let n = 0; const start = new Uint32Array(nCells + 1);
    for (let c = 0; c < nCells; c++) { start[c] = n; n += o.L[c].length / 12; }
    start[nCells] = n;
    const data = new Float32Array(max(n, 1) * 12), lo = new Float32Array(nCells).fill(1e9), hi = new Float32Array(nCells).fill(-1e9);
    let k = 0;
    for (let c = 0; c < nCells; c++) { const a = o.L[c]; for (let i = 0; i < a.length; i += 12) { for (let j = 0; j < 12; j++) data[k++] = a[i + j]; lo[c] = min(lo[c], a[i + 1] - o.r); hi[c] = max(hi[c], a[i + 1] + o.r); } }
    Object.assign(o, { data, n, start, lo, hi, L: 0 });
  }

  // --- half-res volume: r = openness, g = skylight, b = light given off by luminous fungus
  const volD = new Uint8Array(hx * hy * hz * 4);
  let Lp = new Float32Array(hx * hz).fill(1), Ln = new Float32Array(hx * hz), tmp = new Float32Array(hx * hz);
  for (let y = hy - 1; y >= 0; y--) {
    for (let z = 0; z < hz; z++) for (let x = 0; x < hx; x++) { const i = x + hx * z; tmp[i] = (Lp[x > 0 ? i - 1 : i] + 2 * Lp[i] + Lp[x < hx - 1 ? i + 1 : i]) * 0.25; }
    for (let z = 0; z < hz; z++) for (let x = 0; x < hx; x++) {
      const i = x + hx * z, b = (tmp[z > 0 ? i - hx : i] + 2 * tmp[i] + tmp[z < hz - 1 ? i + hx : i]) * 0.25;
      const g0 = gi(x * 2, y * 2, z * 2);
      const d = (D[g0] + D[g0 + 1] + D[g0 + NX] + D[g0 + NX + 1] + D[g0 + NX * NY] + D[g0 + NX * NY + 1] + D[g0 + NX * NY + NX] + D[g0 + NX * NY + NX + 1]) * 0.125;
      const o = x + hx * (y + hy * z);
      Ln[i] = b * clamp(0.5 - d / 1.5, 0, 1) * (1 - min(absorb[o], 0.5));
      volD[o * 4] = clamp(0.5 - d / 12, 0, 1) * 255; volD[o * 4 + 1] = min(1, b) * 255; volD[o * 4 + 2] = (1 - exp(-glow[o])) * 255;
    }
    const t = Lp; Lp = Ln; Ln = t;
  }
  if (out3) for (let z = 0; z < hz; z++) for (let y = 0; y < hy; y++) for (let x = 0; x < hx; x++) { // indoors: no skylight, lamplight only
    const o = (x + hx * (y + hy * z)) * 4, a = podAt(OX + (x * 2 + 0.5) * VS, OY + (y * 2 + 0.5) * VS, OZ + (z * 2 + 0.5) * VS, 0.35);
    if (a < 0) volD[o + 2] = 0; else { volD[o] = 255; volD[o + 1] = 18; }
  }
  const gm = new Uint8Array(512 * 512 * 4); if (out3) writePalette(gm);
  if (gmA) for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const v = gmA((i + 0.5) / 512 * 384 - 192, (j + 0.5) / 512 * 384 - 192), o = (i + 512 * j) * 4; for (let k = 0; k < 4; k++) gm[o + k] = v[k] * 255; }
  // drifting motes, and (between the gills) discharged spores falling straight down
  const snow = new Float32Array(9000 * 4); for (let i = 0; i < snow.length; i++) snow[i] = rnd();
  const fall = new Float32Array((SC === 1 ? 420 : 0) * 8); for (let i = 0; i < fall.length; i++) fall[i] = rnd();
  return { gy: gy(SOW[0], SOW[1]), bodies, spots, agarics, sprout, kinds, big: pack(big), bigF: pack(big, 2, 1.5), small: pack(small), volD, gm, snow, fall, st: out3 };
}
const fract = (x) => x - floor(x);

// ---------------------------------------------------------------- meshes
const qRot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
// stitches rings of equal length into a surface
const skin = (m, R, closed = true) => { for (let k = 0; k < R.length - 1; k++) for (let s = 0, n = R[k].length; s < n - !closed; s++) { const t = (s + 1) % n; m.quad(R[k][s], R[k + 1][s], R[k + 1][t], R[k][t]); } };
function meshLathe(prof, seg, lump, ribs = 0) {
  const m = new Mesh(), rings = [];
  for (const [r, h, ao] of prof) { const ring = []; for (let s = 0; s < seg; s++) { const a = s / seg * TAU, rl = r * (1 + lump * (fbm(cos(a) * 1.5 + h * 2, h * 3, sin(a) * 1.5, 2) - 0.5) + 0.07 * (ribs ? cos(ribs * a) : 0)); ring.push(m.v(cos(a) * rl, h, sin(a) * rl, ao)); } rings.push(ring); }
  skin(m, rings); return m;
}
// Agaric: cap with real gill plates (every second / fourth one is a short lamellula), curved stipe, ring, warts.
// cap(r): height over the margin plane, r = 0..1 from centre to margin. aux: cap r, gills 0 root .. 1 edge, stipe height.
function shroom(o) {
  rseed(300 + o.seed);
  const { H, R, cap, flesh, gill, ng, r0 } = o, SEG = 96, out = {};
  const ax = (t) => [o.bend[0] * t * t, H * t, o.bend[1] * t * t];
  const q = qFromY(o.bend[0] * 2 / H * 0.6 + o.tilt, 1, o.bend[1] * 2 / H * 0.6), top = ax(1), pw = rnd() * TAU, wv = o.wave || 0.45;
  const wave = (a, r) => wv * pow(r, 4) * (sin(3 * a + pw) + 0.6 * sin(5 * a + pw * 2)) * R * 0.06;
  const X = (a, r, y) => { const p = qRot(q, [cos(a) * r * R, y + wave(a, r), sin(a) * r * R]); return [p[0] + top[0], p[1] + top[1], p[2] + top[2]]; };
  let m = out.cap = new Mesh(); const rings = [];
  for (let k = 0; k <= 26; k++) { const r = sin(k / 26 * PI / 2), ring = []; for (let s = 0; s < SEG; s++) ring.push(m.v(...X(s / SEG * TAU, max(r, 0.002), cap(r)), r)); rings.push(ring); }
  { const ring = []; for (let s = 0; s < SEG; s++) ring.push(m.v(...X(s / SEG * TAU, 1.005, cap(1) - flesh(1) * 0.6), 1)); rings.push(ring); }
  for (let k = 0; k <= 10; k++) { const r = mix(0.985, 0.03, k / 10), ring = []; for (let s = 0; s < SEG; s++) ring.push(m.v(...X(s / SEG * TAU, r, cap(r) - flesh(r)), -1)); rings.push(ring); }
  skin(m, rings);
  m = out.gills = new Mesh();
  for (let g = 0; g < ng; g++) {
    const a0 = (g + rr(-0.18, 0.18)) / ng * TAU, short = g % 2 ? (g % 4 === 1 ? 0.62 : 0.78) + rr(-0.05, 0.05) : 0, rs = max(r0, short), N = 12, R2 = [], w1 = rnd() * 9;
    for (let k = 0; k <= N; k++) {
      const r = mix(rs, 0.985, k / N), a = a0 + 0.006 * sin(r * 14 + w1), yt = cap(r) - flesh(r) + 0.02, e = short ? sstep(0, 0.35, k / N) : o.ring ? sstep(0, 0.12, k / N) : 1, d = gill(r) * e, ring = [];
      for (let j = 0; j < 3; j++) ring.push(m.v(...X(a + 0.002 * j * sin(w1), r, yt - d * j / 2), j / 2));
      R2.push(ring);
    }
    skin(m, R2, false);
  }
  m = out.stipe = new Mesh(); const SR = [];
  for (let k = 0; k <= 60; k++) { const t = k / 60, p = ax(t * (1 + (cap(0.05) - flesh(0) + 0.4) / H)), rad = o.stipe(t), ring = []; for (let s = 0; s < 28; s++) { const a = s / 28 * TAU, l = 1 + 0.03 * sin(a * 9 + t * 5) + 0.05 * (vnoise(cos(a) * 2 + 5, t * 9, sin(a) * 2) - 0.5); ring.push(m.v(p[0] + cos(a) * rad * l, p[1], p[2] + sin(a) * rad * l, t)); } SR.push(ring); }
  skin(m, SR);
  if (o.ring) { // hanging skirt left by the partial veil
    const S2 = [], rs = o.stipe(o.ring);
    for (let k = 0; k <= 9; k++) { const u = k / 9, t = o.ring - 0.11 * pow(u, 1.5), p = ax(t), ring = []; for (let s = 0; s < 72; s++) { const a = s / 72 * TAU, rad = rs * (1 + 1.25 * pow(u, 0.75)) + 0.28 * u * sin(a * 13 + 2 * sin(a * 2)) + 0.3 * u * sin(a * 3); ring.push(m.v(p[0] + cos(a) * rad, p[1] - 0.35 * u * sin(a * 5 + 1), p[2] + sin(a) * rad, 0.9)); } S2.push(ring); }
    skin(m, S2);
  }
  if (o.warts) { // pyramidal flakes of the universal veil
    m = out.warts = new Mesh();
    for (let i = 0; i < o.warts; i++) {
      const r = sqrt((i + 0.5) / o.warts) * 0.97, a = i * 2.39996 + rr(-0.2, 0.2), p = X(a, r, cap(r)), e = 0.02, p1 = X(a, r + e, cap(min(r + e, 1))), p2 = X(a + e, r, cap(r));
      const u = [p1[0] - p[0], p1[1] - p[1], p1[2] - p[2]], v = [p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]]; let n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]; const l = hypot(...n); n = n.map((c) => c / l);
      const qq = qMul(qFromY(...n), qAxis(0, 1, 0, rnd() * TAU)), s = R * rr(0.028, 0.068) * (1.15 - 0.55 * r), sides = 5 + (rnd() * 3 | 0), rg = [];
      for (const [rad, h] of [[1.05, -0.3], [1, 0.25], [0.6, 0.6], [0.2, 0.85]]) { const ring = []; for (let j = 0; j < sides; j++) { const b = j / sides * TAU, k = rad * s * rr(0.82, 1.18), c = qRot(qq, [cos(b) * k, h * s * rr(0.8, 1.1), sin(b) * k]); ring.push(m.v(p[0] + c[0], p[1] + c[1], p[2] + c[2], 0.95)); } rg.push(ring); }
      const c = qRot(qq, [0, s * 0.9, 0]), t = m.v(p[0] + c[0], p[1] + c[1], p[2] + c[2], 0.95); skin(m, rg); for (let j = 0; j < sides; j++) m.tri(rg[3][j], t, rg[3][(j + 1) % sides]);
    }
  }
  const qi = [-q[0], -q[1], -q[2], q[3]], [tx0, ty0_, tz0] = top, [bx, bz] = o.bend, qx = qi[0], qy = qi[1], qz = qi[2], qw = qi[3];
  out.R = R; out.top = top;
  out.f = (x, y, z) => { // depth inside stipe or cap
    const t = clamp(y / H, 0, 1.15), st = min(o.stipe(min(t, 1)) - hypot(x - bx * t * t, z - bz * t * t), H * 1.15 - y);
    const px = x - tx0, py = y - ty0_, pz = z - tz0, ux = 2 * (qy * pz - qz * py), uy = 2 * (qz * px - qx * pz), uz = 2 * (qx * py - qy * px);
    const lx = px + qw * ux + qy * uz - qz * uy, ly = py + qw * uy + qz * ux - qx * uz, lz = pz + qw * uz + qx * uy - qy * ux, rh = hypot(lx, lz) / R, r = min(rh, 1), c = cap(r);
    return max(st, min(c - ly, ly - (c - flesh(r) - gill(r) * 0.9), (1.01 - rh) * R));
  };
  return out;
}
const CHF = (x, y, z) => { const u = pow(clamp(y / 12, 0, 1), 1.11), r = hypot(x, z), e = 1.3 + 5.6 * pow(u, 2.6); return min(e - r, 12.35 - 3.4 * pow(1 - min(r / 6.95, 1), 1.6) - y); };
function meshChanterelle() {
  rseed(330); const m = new Mesh(), SEG = 110, R = [], ph = rnd() * 6;
  const lob = (a, u) => 1 + u * u * (0.1 * sin(3 * a + ph) + 0.07 * sin(5 * a) + 0.04 * sin(9 * a));
  for (let k = 0; k <= 30; k++) { // outside, base to margin: forked ridges
    const u = k / 30, rad = 1.1 + 0.25 * (1 - u) + 5.6 * pow(u, 2.6), ring = [];
    for (let s = 0; s < SEG; s++) { const a = s / SEG * TAU, rid = sstep(0.28, 0.45, u) * (0.16 * cos(a * 22 + 2 * sin(u * 3)) + 0.1 * sstep(0.6, 0.8, u) * cos(a * 44)); ring.push(m.v(cos(a) * (rad * lob(a, u) + rid), 12 * pow(u, 0.9) + rid * 0.5 + 0.5 * u * u * sin(3 * a), sin(a) * (rad * lob(a, u) + rid), 0.2 + 0.5 * u)); }
    R.push(ring);
  }
  for (let k = 0; k <= 12; k++) { const u = 1 - k / 12 * 0.98, rad = 6.95 * u, ring = []; for (let s = 0; s < SEG; s++) { const a = s / SEG * TAU; ring.push(m.v(cos(a) * rad * lob(a, u), 12.35 - 3.4 * pow(1 - u, 1.6) + 0.5 * u * u * sin(3 * a), sin(a) * rad * lob(a, u), 1)); } R.push(ring); }
  skin(m, R); return m;
}
function meshTrunk() {
  const m = new Mesh(), R = [];
  for (let k = 0; k <= 50; k++) { const y = k * k * 0.12, ring = []; for (let s = 0; s < 64; s++) { const a = s / 64 * TAU, fl = exp(-y / 11), r = 25 * (1 + fl * (0.4 + 0.45 * sin(a * 5 + 1)) + 0.09 * (fbm(cos(a) * 2, y * 0.04, sin(a) * 2, 3) - 0.5)) * (1 - y * 0.0006); ring.push(m.v(cos(a) * r, y, sin(a) * r, 1)); } R.push(ring); }
  skin(m, R); return m;
}
// ovate, doubly toothed birch leaf with a petiole; lies in xz, tip towards +x
function meshBirchLeaf(v) {
  rseed(340 + v); const m = new Mesh(), R = [], cu = rr(0.03, 0.13) * (v === 1 ? -1 : 1), be = rr(-0.05, 0.04), NU = 52;
  for (let i = 0; i <= NU; i++) { const u = i / NU, w = 4.6 * pow(sin(PI * pow(u, 0.62)), 0.85) * (1 - 0.25 * u) * (1 + 0.07 * (fract(u * 13) - 0.5) + 0.05 * (fract(u * 39) - 0.5)) + 0.02, r = []; for (let j = -5; j <= 5; j++) { const s = j / 5, z = s * w; r.push(m.v(u * 13 - 6.5, cu * z * z * 0.9 + be * (u * 13 - 6.5) ** 2 + 0.35 * (fbm(u * 5 + v, s * 2, 1, 2) - 0.5) + 0.1 * abs(s) * sin(u * 44), z, abs(s))); } R.push(r); }
  skin(m, R, false); m.tube([[-6.4, be * 41, 0], [-8, be * 41 + 0.2, 0.2], [-10.5, be * 41 + 0.5, 0.9]], 0.16, 5, true, () => 0); return m;
}
function meshNeedles() { const m = new Mesh(); for (const s of [-1, 1]) m.tube([0, 1, 2, 3, 4, 5].map((k) => [k * 2.7 - 7, 0.25 * sin(k), s * (0.12 + 0.035 * k * k) + 0.3 * sin(k * 0.6)]), (k) => 0.17 * (1 - k / 7), 4, true, () => 1); return m; }
function meshTwig() { rseed(345); const m = new Mesh(), pts = []; for (let k = 0; k <= 8; k++) pts.push([k * 4 - 16, rr(-0.5, 0.5), rr(-1, 1)]); m.tube(pts, (k) => 0.95 - 0.07 * k, 8); m.tube([pts[4], [5, 1.5, 4], [9, 2, 7]], (k) => 0.45 - 0.13 * k, 6); return m; }
// Basidium, 1 unit = 4 µm: club 22-28 µm long, 7 µm wide, four sterigmata each carrying a 7 x 5 µm spore.
// v: 0 ripe, 1 spores already shot off, 2 young (no sterigmata), 3 distant version
function meshBasidium(v) {
  rseed(360 + v); const lo = v === 3, seg = lo ? 6 : v === 2 ? 9 : 14, L = v === 2 ? 5 : 6, prof = [];
  for (let k = 0, n = lo ? 3 : 7; k <= n; k++) { const t = k / n; prof.push([0.5 + 0.55 * sstep(0.15, 0.8, t), t * (L - 0.9), 0.3 + 0.55 * t]); }
  for (let k = 1, n = lo ? 2 : 5; k <= n; k++) { const a = k / n * PI / 2; prof.push([1.05 * cos(a) + 0.001, L - 0.9 + 0.9 * sin(a), 0.85 + 0.15 * k / n]); }
  const body = meshLathe(prof, seg, lo ? 0 : 0.1), spores = new Mesh();
  if (v !== 2) for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + 0.3, c = cos(a), s = sin(a), tip = [c * 1.2, L + 1.15, s * 1.2];
    if (!lo) body.tube([[c * 0.55, L - 0.25, s * 0.55], [c * 0.95, L + 0.35, s * 0.95], [c * 1.15, L + 0.8, s * 1.15], tip], (k) => 0.2 - 0.05 * k, 6, true, () => 1);
    if (v !== 1) { const q = qFromY(c * 0.35, 1, s * 0.35), e = icosphere(lo ? 1 : 2, (x, y, z) => { const p = qRot(q, [x * 0.62, y * 0.86 + 0.84, z * 0.62]); return [p[0] + tip[0] + c * 0.1, p[1] + tip[1], p[2] + tip[2] + s * 0.1]; }), o = spores.p.length / 3; for (let k = 0; k < e.p.length; k += 3) spores.v(e.p[k], e.p[k + 1], e.p[k + 2]); for (const k of e.i) spores.i.push(k + o); }
  }
  return { body, spores };
}
// Pleurocystidium of Pluteus cervinus: spindle 60-85 µm long with a crown of hooks
function meshCystidium(v) {
  rseed(370 + v); const L = 17 + v * 1.5, prof = [], n = 3 + v % 3, bow = rr(-1.2, 1.2);
  for (let k = 0; k <= 24; k++) { const t = k / 24; prof.push([0.75 + 1.75 * pow(sin(PI * clamp(t * 0.93 + 0.03, 0, 1)), 1.5) * (1 - 0.2 * t), t * L, t]); }
  const m = meshLathe(prof, 20, 0.07), r = prof[24][0], c = m.v(0, L + 0.5, 0, 1), b = m.p.length / 3 - 21; for (let s = 0; s < 20; s++) m.tri(b + s, c, b + (s + 1) % 20);
  for (let i = 0; i < n; i++) { const a = i / n * TAU + rr(-0.3, 0.3), x = cos(a), z = sin(a), s = rr(0.8, 1.2); m.tube([[x * r * 0.45, L - 0.3, z * r * 0.45], [x * r * 0.95, L + 0.9 * s, z * r * 0.95], [x * (r + 0.75 * s), L + 1.5 * s, z * (r + 0.75 * s)], [x * (r + 1.45 * s), L + 1.35 * s, z * (r + 1.45 * s)], [x * (r + 1.85 * s), L + 0.8 * s, z * (r + 1.85 * s)]], (k) => [0.52, 0.46, 0.36, 0.24, 0.07][k], 9, true, () => 1); }
  for (let k = 0; k < m.p.length; k += 3) m.p[k] += bow * pow(m.p[k + 1] / L, 2);
  return m;
}
// Panellus stipticus: kidney-shaped cap on a stub at the wall (x = 0), gills fanning from the attachment. Radius 1.
function meshPanellus(v) {
  rseed(380 + v); const A = 2.25, NA = 64, ph = rnd() * 9, cap = new Mesh(), gills = new Mesh();
  const rim = (a) => (0.78 + 0.22 * cos(a * 0.7)) * (1 + 0.05 * sin(a * 4 + ph) + 0.03 * sin(a * 11 + ph));
  const P = (a, r, y) => { const R = rim(a) * r; return [0.18 + R * cos(a), y + 0.03 * r * r * sin(a * 3 + ph), R * sin(a)]; };
  const yt = (r) => 0.17 + 0.13 * r * (1 - r) * 2 - 0.2 * pow(r, 5), yb = (r) => 0.02 + 0.05 * r * (1 - r) - 0.1 * pow(r, 6);
  const R = [];
  for (let k = 0; k <= 18; k++) { const r = pow(k / 18, 0.8), g = []; for (let s = 0; s <= NA; s++) g.push(cap.v(...P((s / NA * 2 - 1) * A, max(r, 0.01), yt(r)), r)); R.push(g); }
  for (let k = 0; k <= 10; k++) { const r = 1 - k / 10 * 0.96, g = []; for (let s = 0; s <= NA; s++) g.push(cap.v(...P((s / NA * 2 - 1) * A, k ? r : 1.01, k ? yb(r) : -0.06), -1)); R.push(g); }
  skin(cap, R, false);
  const NG = 84;
  for (let g = 0; g <= NG; g++) { const a = (g / NG * 2 - 1) * A * 0.985, r0 = g % 2 ? rr(0.35, 0.5) : g % 4 ? 0.2 : 0.07, Q = []; for (let k = 0; k <= 9; k++) { const r = mix(r0, 0.96, k / 9), d = 0.095 * pow(sin(PI * clamp(0.12 + r * 0.86, 0, 1)), 0.6) * (r0 > 0.1 ? sstep(-0.05, 0.25, k / 9) : 1); Q.push([0, 1, 2].map((j) => gills.v(...P(a + 0.006 * sin(r * 17 + g), r, yb(r) + 0.005 - d * j / 2), j / 2))); } skin(gills, Q, false); }
  gills.tube([[-0.35, -0.16, 0], [-0.05, -0.12, 0], [0.16, 0, 0], [0.24, 0.06, 0]], (k) => [0.13, 0.13, 0.17, 0.2][k], 12, true, () => 0.55);
  return { cap, gills };
}
function meshSpringtail() { // head towards +x, 2.5 units long
  const m = new Mesh(), R = [];
  for (let k = 0; k <= 40; k++) { const t = k / 40, r = 0.42 * pow(sin(PI * clamp(t * 0.96 + 0.02, 0, 1)), 0.55) * (1 - 0.1 * pow(abs(sin(t * 21)), 6)) * (t > 0.78 ? 0.9 : 1), ring = []; for (let s = 0; s < 16; s++) { const a = s / 16 * TAU; ring.push(m.v(t * 2.4 - 1.3, 0.62 + sin(a) * r + 0.1 * sin(t * 3), cos(a) * r, 0.5 + 0.5 * sin(a))); } R.push(ring); }
  skin(m, R);
  for (const s of [-1, 1]) {
    m.tube([[1, 0.85, s * 0.16], [1.45, 1.2, s * 0.35], [1.95, 1.25, s * 0.6], [2.35, 1, s * 0.8]], (k) => 0.07 - 0.012 * k, 6, true, () => 0.7);
    for (const x of [0.55, 0.2, -0.15]) m.tube([[x, 0.45, s * 0.25], [x + 0.08, 0.5, s * 0.62], [x + 0.1, 0.02, s * 0.85]], (k) => 0.07 - 0.018 * k, 5, true, () => 0.4);
    m.tube([[-0.95, 0.35, s * 0.08], [-0.5, 0.18, s * 0.1], [0, 0.14, s * 0.14]], (k) => 0.07 - 0.02 * k, 5, true, () => 0.4); // furca: the spring
    const e = icosphere(1, (x, y, z) => [0.98 + x * 0.08, 0.86 + y * 0.08, s * 0.26 + z * 0.07]), o = m.p.length / 3; for (let k = 0; k < e.p.length; k += 3) m.v(e.p[k], e.p[k + 1], e.p[k + 2], -1); for (const k of e.i) m.i.push(k + o);
  }
  return m;
}
// Arion rufus, crawling along +x rotated by yaw, body following the ground
function meshSlug(cx, cz, yaw, gy) {
  rseed(410); const m = new Mesh(), R = [], c = cos(yaw), s = sin(yaw), W = (x, z) => [cx + x * c + z * s, cz - x * s + z * c]; m.spine = [];
  const bend = (x) => 1.6 * sin(x * 0.16);
  for (let k = 0; k <= 60; k++) {
    const t = k / 60, x = t * 21 - 10.5, r = 2.35 * pow(sin(PI * clamp(pow(t, 0.72) * 0.94 + 0.03, 0, 1)), 0.55), [X0, Z0] = W(x, bend(x)), g = (gy(X0, Z0) + gy(...W(x - 2, bend(x - 2))) + gy(...W(x + 2, bend(x + 2)))) / 3 + 0.35, ring = [];
    if (k % 6 === 3) m.spine.push([X0, g + 1.4, Z0]);
    for (let a = 0; a < 28; a++) { const b = a / 28 * TAU, up = sin(b), keel = t < 0.45 && up > 0.97 ? 0.25 : 0, mant = sstep(0.60, 0.66, t) * sstep(0.93, 0.86, t) * (up > 0.1 ? 0.22 : 0), [X, Z] = W(x, bend(x) + cos(b) * r * 1.02 * (1 + mant * 0.4)); ring.push(m.v(X, g + (up > 0 ? up * r * 1.05 + keel + mant : up * 0.45), Z, t)); }
    R.push(ring);
  }
  skin(m, R);
  const top = (x, z, h) => { const [X, Z] = W(x, bend(x) + z); return [X, gy(X, Z) + h, Z]; };
  for (const q of [-1, 1]) { m.tube([top(9, q * 0.7, 2), top(10.4, q * 1.2, 3.8), top(11.4, q * 1.6, 5)], (k) => 0.3 - 0.06 * k, 8, true, () => 0.99); m.tube([top(10, q * 0.7, 1.1), top(11.3, q * 0.9, 0.9)], () => 0.17, 6, true, () => 0.99); const e = icosphere(1), b = m.p.length / 3, p = top(11.45, q * 1.62, 5.1); for (let k = 0; k < e.p.length; k += 3) m.v(p[0] + e.p[k] * 0.27, p[1] + e.p[k + 1] * 0.27, p[2] + e.p[k + 2] * 0.27, -1); for (const k of e.i) m.i.push(k + b); }
  return m;
}
function meshRootTips(gy) {
  rseed(420); const m = new Mesh();
  const br = (x, z, a, len, r, d) => { const pts = []; for (let k = 0; k <= 7; k++) { a += rr(-0.25, 0.25); x += cos(a) * len / 7; z += sin(a) * len / 7; pts.push([x, gy(x, z) + 0.25 + 0.5 * sin(k * 0.45), z]); if (d && k > 1 && rnd() < 0.75) br(x, z, a + (rnd() < 0.5 ? 1 : -1) * rr(0.7, 1.4), d > 1 ? len * 0.5 : rr(0.9, 1.7), d > 1 ? r * 0.6 : 0.2, d - 1); } m.tube(pts, (k) => d ? r * (1 - 0.06 * k) : r * (1 - 0.3 * pow(k / 7, 6)), 8, true, (k) => d ? 0 : k / 7); };
  for (let i = 0; i < 7; i++) br(SOW[0] + rr(-1, 1), SOW[1] - 4 + rr(-1, 1), rr(0.1, 3), rr(7, 11), 0.34, 2);
  return m;
}
// Fungus gnat (Mycetophilidae), 1 unit long: nose +z, span x. aux: wing vertices carry their side and distance from the body
function meshGnat() {
  const m = new Mesh(), blob = (x, y, z, a, b, c) => { const e = icosphere(2), o = m.p.length / 3; for (let k = 0; k < e.p.length; k += 3) m.v(x + e.p[k] * a, y + e.p[k + 1] * b, z + e.p[k + 2] * c, 0); for (const k of e.i) m.i.push(k + o); };
  blob(0, 0.1, 0.18, 0.13, 0.16, 0.17); blob(0, -0.02, 0.37, 0.08, 0.08, 0.07); blob(0, -0.02, -0.2, 0.075, 0.085, 0.33);
  for (const s of [-1, 1]) {
    m.tube([[s * 0.03, 0.03, 0.42], [s * 0.1, 0.1, 0.6], [s * 0.2, 0.06, 0.74]], (k) => 0.014 - 0.004 * k, 4, true, () => 0);
    for (const [z, l] of [[0.24, 0.3], [0.14, 0.05], [0.04, -0.3]]) m.tube([[s * 0.07, -0.02, z], [s * 0.3, 0.03, z + l * 0.5], [s * 0.36, -0.34, z + l], [s * 0.4, -0.55, z + l * 1.5]], (k) => 0.024 - 0.005 * k, 4, true, () => 0);
    const R = []; for (let i = 0; i <= 12; i++) { const u = i / 12, w = 0.17 * pow(sin(PI * clamp(pow(u, 0.7) * 0.97 + 0.02, 0, 1)), 0.7), r = []; for (let j = 0; j <= 4; j++) r.push(m.v(s * (0.06 + u * 0.72), 0.2, 0.16 - u * 0.1 + (j / 2 - 1) * w, s * (0.05 + 0.95 * u))); R.push(r); } skin(m, R, false);
  }
  return m;
}
// Cockpit, seen from the pilot's seat: eye at the origin, +y ahead, +z up. A round window, like the germ pore of a
// spore, over a dash with two glass vials for the spores on board.
function meshCockpit() {
  const dash = new Mesh(), trim = new Mesh(), lit = new Mesh(), va = new Mesh(), vb = new Mesh(), R = [];
  const lip = (u) => [u * 0.92, 0.66 - 0.20 * u * u, -0.262 + 0.045 * u * u];
  for (let i = 0; i <= 48; i++) { const u = i / 24 - 1, [x, y, z] = lip(u), r = []; for (let j = 0; j <= 14; j++) { const v = j / 14, a = v * 1.35; r.push(dash.v(x * (1 - 0.18 * v), y - 0.05 * sin(a) - 0.24 * v, z - 0.05 * (1 - cos(a)) * 2 - 0.13 * v * v, v)); } R.push(r); }
  skin(dash, R, false);
  const line = (n, f) => { const p = []; for (let i = 0; i <= n; i++) p.push(f(i / n * 2 - 1)); return p; };
  trim.tube(line(48, (u) => { const p = lip(u); return [p[0], p[1] + 0.004, p[2] + 0.006]; }), 0.013, 8, false, () => 1);
  // window frame: one hoop, mostly out of sight, showing at the sides and top corners
  trim.tube(line(60, (u) => { const a = PI / 2 + u * 2.75; return [cos(a) * 0.70, 0.60 - 0.10 * sin(a), 0.06 + sin(a) * 0.43]; }), 0.021, 10, false, () => 1);
  for (const s of [-1, 1]) {
    const M = s < 0 ? va : vb, x = s * 0.088, prof = [[0.001, 0], [0.018, 0.004], [0.023, 0.018]]; for (let k = 1; k <= 12; k++) prof.push([0.023, 0.018 + k * 0.0065]); prof.push([0.016, 0.108], [0.001, 0.112]);
    const v = meshLathe(prof.map(([r, h]) => [r, h, h / 0.112]), 18, 0), lean = 0.35; for (let k = 0; k < v.p.length; k += 3) M.v(x + v.p[k], 0.575 + v.p[k + 2] - v.p[k + 1] * lean, -0.315 + v.p[k + 1], v.aux[k / 3]); M.i = v.i;
    for (const h of [0.006, 0.108]) trim.tube(line(16, (u) => [x + cos(u * PI) * 0.026, 0.575 + sin(u * PI) * 0.026 - h * lean, -0.315 + h]), 0.006, 6, false, () => 1);
    for (let i = 0; i < 4; i++) { const e = icosphere(1), o = lit.p.length / 3, X = s * (0.2 + i * 0.045); for (let k = 0; k < e.p.length; k += 3) lit.v(X + e.p[k] * 0.0075, 0.588 - 0.1 * X * X + e.p[k + 1] * 0.0075, -0.292 + 0.05 * X * X + e.p[k + 2] * 0.0075, 1); for (const k of e.i) lit.i.push(k + o); }
  }
  return [[dash, 44, 0], [trim, 41, 0], [lit, 43, 0], [va, 45, 0], [vb, 45, 1]];
}
const meshSpore = () => icosphere(2, (x, y, z) => [x * 0.86, y * 0.62 * (1 + 0.1 * x), z * 0.62]);
