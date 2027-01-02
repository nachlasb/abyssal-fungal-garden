// ============================================================================
// Dome Station (used in place of game.js): the mission, the log of places and the on-screen guidance (everything is hands-free: fly close, look, wait)
// ============================================================================
const SPECIES = [ // name, where, text, how close you have to be
  ['Hangar', 'Main dome', 'Three shuttles and a winch that never stops moving crates. The gate has no door: the dome is held warm by sheer volume.', 46],
  ['Reactor', 'Main dome', 'Five rings keep the column centred. Everything that glows on this station is fed from here.', 40],
  ['Garden atrium', 'Main dome', 'Nine trees, one pond and the longest waiting list for a bench anywhere on the station.', 40],
  ['Cistern', 'Main dome', 'All the water there is, kept at the lowest point so that every leak comes home.', 36],
  ['Hall terrace', 'Main dome', 'Hundreds of rooms look down on these trees. Lowering the blinds is considered rude.', 40],
  ['Command bridge', 'Main dome', 'Seven desks, one chair in the middle, and the best view of the hall.', 40],
  ['Foundry', 'Works pod', 'Three crucibles turn worn parts into new ones. The belt runs day and night.', 40],
  ['Telescope hall', 'Observatory', 'It sees furthest in the two hours after the dust settles.', 40],
  ['Signal array', 'Signal tower', 'Four hoops turn inside each other, listening in every direction at once.', 36],
  ['Library', 'Living quarters', 'Paper books, because screens get borrowed for parts.', 22],
  ['Market stall', 'Living quarters', 'Fruit from the racks, traded for favours and night shifts.', 22],
  ['Cinema', 'Habitat pod', 'One projector, red seats, and the same forty films.', 22],
  ['Schoolroom', 'Living quarters', 'The older children teach the younger ones how to read a pressure gauge.', 22],
  ['Star chart room', 'Observatory and spire', 'Routes are still drawn by hand here, around a lit globe.', 22],
  ['Water plant', 'Works pod and spire', 'Every drop passes through these tanks about once a week.', 22],
  ['Grow racks', 'Habitat pod, observatory, spire', 'Pink light, no soil, and dinner in thirty days.', 22],
  ['Landing piers', 'Outside', 'The left one carries the scanner, the right one the heavy shuttle.', 60],
  ['Dish antenna', 'Outside', 'It points at the same patch of sky every evening. Nobody will say why.', 50],
];
const N_POD = PODS.length, CAP = 2; // the ship holds two charges: one for each vial
// GS: game state. pw: power of each pod, 0..1. load: the two vials, 0..1. step: 0 charge, 1 deliver, 4 done
const GS = { step: 0, load: [0, 0], pw: [1, 0, 0, 0, 0, 0], on: [1, 0, 0, 0, 0, 0], pulse: 0, sprout: 0, grow: 0, parent: 0, t: 0, scan: -1, hold: 0, near: -1, tick: 0, card: 0, wake: 0, to: 0, dock: 0, hint: '', back: 0 };
let found = []; try { found = (localStorage.domeLog || '').split(',').filter((v) => v !== '').map(Number).filter((v) => v < SPECIES.length); } catch {}
const on = true;
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const show = (id, v) => { const e = $(id); if (e.hidden === v) e.hidden = !v; };
const goal = (h, t) => { text('gh', h); text('gt', t); };
const lit = () => GS.on.reduce((a, b) => a + b, 0) - 1;
const logbook = () => { $('lg').replaceChildren(...SPECIES.map((s, i) => { const e = document.createElement('li'), k = found.includes(i); e.textContent = k ? s[0] : 'Not found yet'; if (k) e.className = 'on'; return e; })); text('ln', `Places found: ${found.length} of ${SPECIES.length}`); $('r').hidden = !lit() && !GS.load[0]; };

function restart() {
  Object.assign(GS, { step: 0, load: [0, 0], pw: [1, 0, 0, 0, 0, 0], on: [1, 0, 0, 0, 0, 0], pulse: 0, hold: 0, wake: 0, back: 0, to: 0, dock: 0 });
  place(SET.start); F[VX] = F[VY] = F[VZ] = 0; show('gl', on); show('gb', on); logbook();
}
const setSprout = () => {};
const CORE = PODS.map((p) => wpos(p, ...p.core));
// just outside and just inside every door
const DOORS = PODS.map((p) => p.doors.map((d) => { const q = onHull(p, d[0], d[1]), at = (k) => wpos(p, q.o[0] + q.n[0] * k, q.o[1] + q.n[1] * k, q.o[2] + q.n[2] * k); return d[3] ? [wpos(p, sin(d[0]) * 33, 4.6, cos(d[0]) * 33), wpos(p, sin(d[0]) * 21, 3.6, cos(d[0]) * 21)] : [at(2.6), at(-2)]; }));
const WP = new Float64Array(3), dist3 = (p) => hypot(p[0] - F[CX], p[1] - F[CY], p[2] - F[CZ]);
const here = () => podAt(F[CX], F[CY], F[CZ]);
// the pod to go to next: the nearest dark one with a charge on board, else the reactor
function aim() {
  if (lit() === N_POD - 1) return -1;
  if (GS.step === 0) return 0;
  const at = here(); if (at > 0 && !GS.on[at]) GS.to = at; // flew into another dark pod: that one, then
  if (GS.to > 0 && !GS.on[GS.to]) return GS.to; // no changing minds halfway
  let b = -1, bd = 1e9; for (let i = 1; i < N_POD; i++) if (!GS.on[i]) { const d = dist3(CORE[i]); if (d < bd) { bd = d; b = i; } } return GS.to = b;
}
// in the hangar's entrance tunnel, which sticks out of the dome
const inGate = () => { const X = (F[CX] - ST0[0]) / K, Y = (F[CY] - ST0[1]) / K, Z = (F[CZ] - ST0[2]) / K, d = PODS[0].doors[0][0], w = X * sin(d) + Z * cos(d), u = X * cos(d) - Z * sin(d); return w > 21 && w < 31 && abs(u) < 5.6 && Y > -2 && Y < 9.5; };
// the next place to fly to: out of this pod, in through that door, then the core
function target() {
  const to = aim(); if (to < 0) return false; const gate = inGate(), at = gate ? 0 : here(); let p;
  if (at === to) p = gate ? DOORS[0][0][1] : CORE[to];
  else {
    const from = at >= 0, D_ = DOORS[from ? at : to]; let b = D_[0], bd = 1e9;
    for (const d of D_) { const e = dist3(d[from ? 1 : 0]) + (from ? hypot(d[0][0] - CORE[to][0], d[0][1] - CORE[to][1], d[0][2] - CORE[to][2]) : 0); if (e < bd) { bd = e; b = d; } }
    p = from ? (dist3(b[1]) < 7 || GS.back === 1 ? b[0] : b[1]) : dist3(b[0]) < 7 || GS.back === 2 ? b[1] : b[0]; GS.back = p === b[0] && from ? 1 : p === b[1] && !from ? 2 : 0;
    if (GS.back && dist3(p) > 40) GS.back = 0;
  }
  WP[0] = p[0]; WP[1] = p[1]; WP[2] = p[2]; return true;
}
function play(dt) {
  if (menu) return;
  const at = here(); GS.pulse = max(0, GS.pulse - dt * 1.5);
  for (let i = 1; i < N_POD; i++) if (GS.on[i] && GS.pw[i] < 1) GS.pw[i] = min(1, GS.pw[i] + dt * 0.45);
  if (GS.step < 4) {
    const near0 = at === 0 && dist3(CORE[0]) < 11, give = GS.step === 1 && at > 0 && !GS.on[at] && dist3(CORE[at]) < 8.5;
    if (near0 && GS.load[1] < 1) { // the vials fill one after the other
      const k = GS.load[0] < 1 ? 0 : 1; GS.load[k] = min(1, GS.load[k] + dt / 2.5); GS.pulse = max(GS.pulse, 0.35); GS.dock = 1;
      if (GS.load[k] >= 1) { GS.pulse = 1; ping(0); if (k) GS.step = 1; }
    } else if (!near0 && GS.dock) { GS.dock = 0; for (let k = 0; k < 2; k++) if (GS.load[k] < 1) GS.load[k] = 0; if (GS.load[0]) GS.step = 1; } // left early: a part-filled vial runs dry
    if (give) {
      const k = GS.load[1] > 0 ? 1 : 0; GS.load[k] = max(0, GS.load[k] - dt / 1.6); GS.pulse = max(GS.pulse, 0.5);
      if (!GS.load[k]) { GS.on[at] = 1; GS.pulse = 1; ping(lit() === N_POD - 1 ? 2 : 1); GS.wake = 7; GS.hint = PODS[at].name; if (lit() === N_POD - 1) GS.step = 4; else if (!k) GS.step = 0; }
    } else if (!GS.dock) for (let k = 0; k < 2; k++) if (GS.load[k] > 0) GS.load[k] = 1; // backed off before it caught: nothing lost
    if (GS.step === 1 && !GS.load[0] && !GS.load[1]) GS.step = 0;
  }
  GS.wake = max(0, GS.wake - dt);
  const to = aim(), n = lit(), name = to > 0 ? PODS[to].name : '', low = name.toLowerCase();
  if (GS.step === 4) goal('The station is awake', 'Every pod has light again. Keep exploring: there are more places to find.');
  else if (GS.wake > 2) goal(`${GS.hint} is lit`, `${N_POD - 1 - n} ${N_POD - 1 - n === 1 ? 'pod is' : 'pods are'} still dark.`);
  else if (GS.step === 0) goal('Charge at the reactor', at === 0 ? 'Hover in front of the glowing column until both vials are full.' : at > 0 ? 'Leave through the ring of lights and fly to the main dome.' : 'Five pods have lost power. Fly in through the hangar gate, or the ring of lights high on the dome.');
  else goal(`Light up the ${low}`, at === to ? 'Hover beside the dark lantern until it catches.' : at >= 0 ? 'Leave through the nearest gate or ring of lights.' : 'Fly in through its ring of lights.');
  text('ga', GS.step === 4 ? 'Mission complete' : `${n} of ${N_POD - 1} pods lit`);
  show('gb', GS.step < 4); if (GS.step < 4) $('gf').style.transform = `scaleX(${((GS.load[0] + GS.load[1]) / CAP).toFixed(3)})`;

  // --- identify what is in the middle of the view; places indoors only from the same pod
  if (GS.tick++ % 4 === 0) {
    const cp = cos(F[PIT]), ax = cp * sin(F[YAW]), ay = sin(F[PIT]), az = -cp * cos(F[YAW]); let best = -1, bs = 1;
    for (const s of Wd.spots) {
      if (s[5] !== at) continue;
      const dx = s[1] - F[CX], dy = s[2] - F[CY], dz = s[3] - F[CZ], d = sqrt(dx * dx + dy * dy + dz * dz); if (d - s[4] > SPECIES[s[0]][3]) continue;
      const off = Math.acos(clamp((dx * ax + dy * ay + dz * az) / d, -1, 1)) / (Math.atan(s[4] / d) * 0.85 + 0.05); if (off < bs) { bs = off; best = s[0]; }
    }
    GS.near = best;
  }
  const s = GS.near, known = s >= 0 && found.includes(s);
  if (s >= 0 && !known) {
    if (s !== GS.scan) { GS.scan = s; GS.hold = 0; }
    GS.hold += dt;
    if (GS.hold > 1.1) {
      found.push(s); keep('domeLog', found.join()); ping(0); GS.card = 9; GS.hold = 0; GS.scan = -1;
      text('fn', SPECIES[s][0]); text('fl', SPECIES[s][1]); text('ft', SPECIES[s][2]); text('fc', `${found.length} of ${SPECIES.length} places`); show('fa', true);
    }
  } else GS.hold = max(0, GS.hold - dt * 2);
  if (GS.card > 0 && (GS.card -= dt) <= 0) show('fa', false);
  text('xn', s < 0 ? '' : known ? SPECIES[s][0] : 'Looking');
  $('xr').style.strokeDashoffset = (100 - 100 * min(GS.hold / 1.1, 1)).toFixed(0);
}
// pins the marker to the next place to go, or to the edge of the view when that is out of sight
function mark() {
  const v = !menu && target(); show('mk', v); if (!v) return;
  const a = UB, x = WP[0], y = WP[1], z = WP[2], w = a[3] * x + a[7] * y + a[11] * z + a[15];
  let sx = (a[0] * x + a[8] * z + a[12]) / abs(w), sy = (a[1] * x + a[5] * y + a[9] * z + a[13]) / abs(w);
  const out = w < 0.1 || abs(sx) > 0.86 || sy > 0.74 || sy < -0.5;
  if (out) { if (w < 0) sy = -0.3; const k = 1 / max(abs(sx) / 0.86, sy > 0 ? sy / 0.74 : -sy / 0.5, 1e-3); if (w < 0.1 || k < 1) { sx *= k; sy *= k; } }
  $('mk').style.transform = `translate(${((sx * 0.5 + 0.5) * 100).toFixed(2)}cqw,${((0.5 - sy * 0.5) * 100).toFixed(2)}cqh)`;
  $('ma').style.transform = out ? `rotate(${atan2(sx, sy).toFixed(2)}rad)` : 'rotate(3.14rad)';
  text('md', `${round(dist3(WP) * 1.1)} m`);
}
