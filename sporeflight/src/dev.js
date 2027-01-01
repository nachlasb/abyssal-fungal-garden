// development only, in dev.html: renders or simulates without the live frame loop
{
  let held = true; const draw = render; render = () => { if (!held) draw(); };
  // one frame exactly as asked: o.at = [x, y, z, yaw, pitch], o.t = time, o.gs = game state to merge
  window.still = async (o = {}) => {
    dynT = -Infinity; det = 1; pix = 1e9; resize(); if (o.at) place(o.at); if (o.t) F[TIME] = o.t; Object.assign(GS, o.gs); if (GS.sprout) setSprout(GS.sprout);
    F[ROLL] = o.roll || 0; near(70); focus(100); menu = false; body.className = 'g'; play(o.dt || 0); held = false; draw(); held = true; mark(); await Q.onSubmittedWorkDone();
    near(70); sd(0); return { at: [F[CX], F[CY], F[CZ], F[YAW], F[PIT]], clear: -CS[0], focus: F[FOC], goal: $('gh').textContent };
  };
  // plays without drawing. pilot(state) is called every 30th of a second and returns the keys held
  window.sim = (secs, pilot) => {
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; menu = false; body.className = 'g'; let worst = -9;
    for (let i = 0; i < secs * 30; i++) {
      dynT = -Infinity; const t = target();
      const k = pilot({ x: F[CX], y: F[CY], z: F[CZ], yaw: F[YAW], pit: F[PIT], wp: t ? [WP[0], WP[1], WP[2]] : null, step: GS.step, i, v: hypot(F[VX], F[VY], F[VZ]) }); if (!k) break;
      kf = k.f || 0; kb = k.b || 0; kl = k.l || 0; kr = k.r || 0; ku = k.u || 0; kd = k.d || 0; ks = k.s || 0; if (k.yaw != null) F[YAW] = k.yaw; if (k.pit != null) F[PIT] = k.pit;
      frame(F[LAST] + 33.3); near(70); sd(0); if (CS[0] > worst) worst = CS[0];
    }
    release(); window.requestAnimationFrame = raf; return { worst, step: GS.step, parent: GS.parent, load: [...GS.load], found: [...found], at: [F[CX], F[CY], F[CZ]], time: F[TIME], hint: GS.hint };
  };
  window.world = () => ({ agarics: Wd.agarics, sow: [SOW[0], Wd.gy, SOW[1]], bodies: BD.length, spots: Wd.spots.length, kinds: KN.map((k) => k.n), leaves: Wd.big.n + Wd.small.n });
  window.keysNow = () => ({ kf, kb, menu, muted, audio: AC ? AC.state : 'none', cls: body.className, pilot: [F[CX], F[CY], F[CZ]], log: $('ln').textContent, restart: !$('r').hidden });
  window.setSprout = setSprout; window.ready = true;
}
