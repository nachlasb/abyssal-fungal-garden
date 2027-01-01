// ============================================================================
// the mission, the species log and the on-screen guidance (everything is hands-free: fly close, look, wait)
// ============================================================================
const SPECIES = [
  ['Fly agaric', 'Amanita muscaria', 'The white flakes are scraps of the veil that wrapped it as a button. It lives in partnership with birch and pine roots, and it is poisonous.', 34],
  ['Amethyst deceiver', 'Laccaria amethystina', 'Look for thick, widely spaced gills. The violet fades to dull buff as it dries, which is how it deceives.', 26],
  ['Chanterelle', 'Cantharellus cibarius', 'It has no true gills. Blunt, forking ridges run down the stem instead, and the spores form on those.', 26],
  ['Haircap moss', 'Polytrichum', 'A plant, not a fungus. The capsules on wiry red stalks release spores of their own.', 22],
  ['Birch', 'Betula', 'Its finest roots are sheathed by fungi. They bring the tree water and minerals, and the tree pays in sugar.', 40],
  ['Scots pine needles', 'Pinus sylvestris', 'They fall in pairs. Tough and waxy, they rot slowly, and fungi do much of the work.', 14],
  ['Fungus gnat', 'Mycetophilidae', 'About 5 mm long. The larvae of many species grow up inside mushrooms, eating as they go.', 16],
  ['Red slug', 'Arion rufus', 'Slugs graze on mushrooms. Some spores survive the trip through the gut and get carried to new ground.', 26],
];
const STEPS = [
  ['Gather spores', 'Hover under the gills of a fly agaric. The pale dust sinking there is spores.'],
  ['Find a second parent', 'To fruit, a spore needs a compatible partner. Sisters from one parent often don\'t match, so visit a different fungus.'],
  ['Sow at the birch root', 'Fly agarics live in partnership with tree roots. Bring both loads down to the marked root tips.'],
];
// what happens after sowing: start time in seconds, heading, text
const TALE = [
  [0, 'The spores germinate', 'Each one puts out a fine thread, a hypha.'],
  [6, 'Two threads fuse', 'They now share one mycelium that carries the nuclei of both parents.'],
  [12, 'The root tips are sheathed', 'The fungus brings the birch water and minerals. The birch gives sugar in return.'],
  [18, 'Years later, after autumn rain', 'A button pushes up through the litter, still wrapped in its veil.'],
  [27, 'You founded a new fly agaric', 'Keep exploring: there is more in this wood to identify.'],
];
// GS: game state. step 0-2 gathering and sowing, 3 growth, 4 done. load: the two vials, 0..1. parent: genet of the first load
const GS = { step: 0, load: [0, 0], parent: 0, t: 0, grow: 0, pulse: 0, sprout: 0, hint: '', scan: -1, hold: 0, near: -1, tick: 0, card: 0 };
let found = []; try { found = (localStorage.sporeLog || '').split(',').filter((v) => v !== '').map(Number).filter((v) => v < SPECIES.length); } catch {}
const on = SC === 0; // the sketches have no mission
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const show = (id, v) => { const e = $(id); if (e.hidden === v) e.hidden = !v; };
const goal = (h, t) => { text('gh', h); text('gt', t); };
const logbook = () => { $('lg').replaceChildren(...SPECIES.map((s, i) => { const e = document.createElement('li'), k = found.includes(i); e.textContent = k ? s[0] : 'Not found yet'; if (k) e.className = 'on'; return e; })); text('ln', `Species log: ${found.length} of ${SPECIES.length}`); $('r').hidden = !GS.step && !GS.load[0]; };

function restart() {
  GS.step = GS.t = GS.grow = GS.pulse = GS.sprout = GS.parent = GS.load[0] = GS.load[1] = 0; GS.hint = '';
  if (GS.body) { BD.pop(); GS.body = null; }
  place(SET.start); F[VX] = F[VY] = F[VZ] = 0; show('gl', on); show('gb', on); logbook();
}
const setSprout = (v) => {
  GS.sprout = v; const s = max(v, 0.01) * 0.82, y = Wd.gy - 1.2 - (1 - v) * 4;
  for (let i = 0; i < 4; i++) { const k = KN[Wd.sprout[i]]; SPROUT.set([SOW[0], y, SOW[1], s, 0, 0.342, 0, 0.94, k.mat, 0.5, 1, 0], i * 12); }
  Q.writeBuffer(vbSprout, 0, SPROUT);
};
// the place to go next
const WP = new Float64Array(3);
function target() {
  if (GS.step === 2 || GS.step === 3) { WP[0] = SOW[0]; WP[1] = Wd.gy + 3; WP[2] = SOW[1]; return true; }
  if (GS.step > 2) return false;
  let b = null, bd = 1e9; for (const a of Wd.agarics) if (GS.step === 0 ? !GS.parent || a.genet === GS.parent : a.genet !== GS.parent) { const d = hypot(a.x - F[CX], a.z - F[CZ]); if (d < bd) { bd = d; b = a; } }
  WP[0] = b.x; WP[1] = b.y - 7; WP[2] = b.z; return true;
}
function play(dt) {
  if (!on || menu) return;
  GS.pulse = max(0, GS.pulse - dt * 1.5);
  if (GS.step < 2) {
    let hint = '';
    for (const a of Wd.agarics) {
      if (hypot(a.x - F[CX], a.z - F[CZ]) > a.r || F[CY] > a.y + 2 || F[CY] < a.ground - 4) continue;
      const k = GS.step;
      if (k === 0 && a.genet !== GS.parent) { GS.parent = a.genet; GS.load[0] = 0; }
      if (k === 1 && a.genet === GS.parent) { hint = 'This cap grows from the same mycelium as your first. Follow the marker to another one.'; break; }
      GS.load[k] += dt / 6; GS.pulse = max(GS.pulse, 0.35);
      if (GS.load[k] >= 1) { GS.load[k] = 1; GS.step++; GS.pulse = 1; ping(1); }
      break;
    }
    GS.hint = hint;
  } else if (GS.step === 2) {
    if (hypot(F[CX] - SOW[0], F[CY] - Wd.gy - 2, F[CZ] - SOW[1]) < 9) { GS.step = 3; GS.t = 0; GS.pulse = 1; ping(1); }
  } else if (GS.step === 3) {
    const was = GS.t; GS.t += dt; const t = GS.t;
    for (const e of TALE) if (e[0] && was < e[0] && t >= e[0]) { GS.pulse = 1; ping(e[0] > 26 ? 2 : 1); }
    GS.load[0] = GS.load[1] = max(0, 1 - t / 3); GS.grow = 22 * sstep(0, 17, t);
    if (t > 18) setSprout(sstep(18, 26, t));
    if (t > 18 && !GS.body) BD.push(GS.body = { x: SOW[0], y: Wd.gy + 5, z: SOW[1], s: 1, q: [0, 0, 0, 1], r: 9, f: (x, y, z) => 6.3 * GS.sprout - hypot(x, (y + 5 * (1 - GS.sprout)) * 0.9, z) }); // it pushes the ship aside as it grows
    if (t >= 27) GS.step = 4;
  }
  if (GS.step < 3) goal(STEPS[GS.step][0], GS.hint || STEPS[GS.step][1]);
  else { let k = 0; while (k < 4 && GS.t >= TALE[k + 1][0]) k++; goal(TALE[k][1], TALE[k][2]); }
  text('ga', GS.step < 3 ? `Step ${GS.step + 1} of 3` : GS.step === 4 ? 'Mission complete' : 'Time-lapse');
  show('gb', GS.step < 2); if (GS.step < 2) $('gf').style.transform = `scaleX(${GS.load[GS.step].toFixed(3)})`;

  // --- identify what is in the middle of the view
  if (GS.tick++ % 4 === 0) {
    const cp = cos(F[PIT]), ax = cp * sin(F[YAW]), ay = sin(F[PIT]), az = -cp * cos(F[YAW]), t = F[TIME];
    let best = -1, bs = 1;
    const look = (sp, x, y, z, r) => {
      const dx = x - F[CX], dy = y - F[CY], dz = z - F[CZ], d = sqrt(dx * dx + dy * dy + dz * dz); if (d - r > SPECIES[sp][3]) return;
      const off = Math.acos(clamp((dx * ax + dy * ay + dz * az) / d, -1, 1)) / (Math.atan(r / d) * 0.85 + 0.05); if (off < bs) { bs = off; best = sp; }
    };
    for (const s of Wd.spots) look(s[0], s[1], s[2] > 1e8 ? F[CY] : s[2], s[3], s[4]);
    if (GS.step === 4) look(0, SOW[0], Wd.gy + 6, SOW[1], 6);
    for (let i = 0; i < gnats.length; i += 8) { const R = gnats[i + 3], a = t * gnats[i + 5] + gnats[i + 4]; look(6, gnats[i] + R * cos(a), gnats[i + 1] + 2.5 * sin(2 * a + gnats[i + 7]), gnats[i + 2] + R * 0.75 * sin(a), 1.2); }
    GS.near = best;
  }
  const s = GS.near, known = s >= 0 && found.includes(s);
  if (s >= 0 && !known) {
    if (s !== GS.scan) { GS.scan = s; GS.hold = 0; }
    GS.hold += dt;
    if (GS.hold > 1.1) {
      found.push(s); keep('sporeLog', found.join()); ping(0); GS.card = 11; GS.hold = 0; GS.scan = -1;
      text('fn', SPECIES[s][0]); text('fl', SPECIES[s][1]); text('ft', SPECIES[s][2]); text('fc', `${found.length} of ${SPECIES.length} species`); show('fa', true);
    }
  } else GS.hold = max(0, GS.hold - dt * 2);
  if (GS.card > 0 && (GS.card -= dt) <= 0) show('fa', false);
  text('xn', s < 0 ? '' : known ? SPECIES[s][0] : 'Identifying');
  $('xr').style.strokeDashoffset = (100 - 100 * min(GS.hold / 1.1, 1)).toFixed(0);
}
// pins the marker to the next place to go, or to the edge of the view when that is out of sight
function mark() {
  const v = on && !menu && target(); show('mk', v); if (!v) return;
  const a = UB, x = WP[0], y = WP[1], z = WP[2], w = a[3] * x + a[7] * y + a[11] * z + a[15];
  let sx = (a[0] * x + a[8] * z + a[12]) / abs(w), sy = (a[1] * x + a[5] * y + a[9] * z + a[13]) / abs(w);
  const out = w < 0.1 || abs(sx) > 0.86 || sy > 0.74 || sy < -0.5;
  if (GS.step === 3 && !out) { show('mk', false); return; } // nothing in the way of the time-lapse
  if (out) { if (w < 0) sy = -0.3; const k = 1 / max(abs(sx) / 0.86, sy > 0 ? sy / 0.74 : -sy / 0.5, 1e-3); if (w < 0.1 || k < 1) { sx *= k; sy *= k; } }
  $('mk').style.transform = `translate(${((sx * 0.5 + 0.5) * 100).toFixed(2)}cqw,${((0.5 - sy * 0.5) * 100).toFixed(2)}cqh)`;
  $('ma').style.transform = out ? `rotate(${atan2(sx, sy).toFixed(2)}rad)` : 'rotate(3.14rad)';
  text('md', `${round(hypot(x - F[CX], y - F[CY], z - F[CZ]) * 0.4)} cm`);
}
