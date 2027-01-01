// development only: still(o) renders one frame exactly as asked, with the frame loop stopped
{
  let held = false; const draw = render; render = () => { if (!held) draw(); };
  const px = (x, y, z) => { const a = UB, w = a[3] * x + a[7] * y + a[11] * z + a[15]; return w < 0.1 ? null : [(a[0] * x + a[8] * z + a[12]) / w * 0.5 + 0.5, 0.5 - (a[1] * x + a[5] * y + a[9] * z + a[13]) / w * 0.5, w]; };
  window.still = async (o = {}) => {
    held = true; dynT = -Infinity; menu = false; body.className = 'g'; det = 1; pix = 1e9; resize();
    const s = o.start || SET.start, c = SET.cam, r = o.rot || SET.shipRot; if (o.cam) SET.cam = o.cam;
    F[TIME] = o.t ?? 12; place(s); follow(0); if (o.free) { F[CX] = o.free[0]; F[CY] = o.free[1]; F[CZ] = o.free[2]; F[YAW] = o.free[3]; F[PIT] = o.free[4]; } SET.cam = c; F[SYAW] += r[0]; F[SPIT] += r[1]; F[ROLL] = r[2];
    draw(); await Q.onSubmittedWorkDone();
    return { W, H, um: SET.um, focus: UB[59], tanh: TANH, tags: Wd.tags.map((t) => [t[0], t[1], px(t[2], t[3], t[4])]), name: SET.name, sub: SET.sub, n: KN.map((k) => k.n), leaves: Wd.big.n, tri: T.start[256] * 2, sd: (F[CX] = F[SX], F[CY] = F[SY], F[CZ] = F[SZ], sd(0), CS[0]), y: F[SY] };
  };
  // runs n frames of the real loop at 30 fps, forward key held, and logs the ship's path
  window.step = async (n, yaw = F[YAW]) => {
    held = false; menu = false; body.className = 'g'; kf = 1; F[YAW] = yaw; const raf = window.requestAnimationFrame, out = []; window.requestAnimationFrame = () => 0;
    for (let i = 0; i < n; i++) { dynT = -Infinity; frame(F[LAST] + 33.3); if (i % 15 === 14) { await Q.onSubmittedWorkDone(); const c = [F[CX], F[CY], F[CZ]]; F[CX] = F[SX]; F[CY] = F[SY]; F[CZ] = F[SZ]; sd(0); F[CX] = c[0]; F[CY] = c[1]; F[CZ] = c[2]; out.push([F[SX], F[SY], F[SZ], CS[0], F[BK]].map((v) => +v.toFixed(2)).join(' ')); } }
    kf = 0; window.requestAnimationFrame = raf; return out;
  };
  window.ready = true;
}
