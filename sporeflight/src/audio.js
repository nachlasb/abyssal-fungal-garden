// ============================================================================
// sound: wind in the canopy, the ship's hum, birds and chimes, all synthesized
// ============================================================================
let AC, OUT, muted = false, chime, bird;
function sound() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new AudioContext(); } catch { return; }
  const ac = AC, N = (C, o, ...to) => { const n = new C(ac, o); for (const d of to) n.connect(d); if (n.start) n.start(); return n; };
  const G = (gain, ...to) => N(GainNode, { gain }, ...to), BQ = (type, frequency, Q, ...to) => N(BiquadFilterNode, { type, frequency, Q }, ...to);
  const noise = (secs, f) => { const n = ac.sampleRate * secs | 0, b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: ac.sampleRate }); for (const c of [0, 1]) f(b.getChannelData(c), n); return b; };
  const lim = N(DynamicsCompressorNode, { threshold: -8, ratio: 12 }, ac.destination);
  OUT = G(0, lim); OUT.gain.setTargetAtTime(muted ? 0 : 0.7, ac.currentTime, 0.8);
  const wet = N(ConvolverNode, { buffer: noise(2.6, (d, n) => { for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * exp(-i / n * 6); }) }, G(0.5, OUT));
  // pink-ish noise whose end fades into its start
  const nb = noise(9, (d, n) => { let b = 0; const e = 8192, h = new Float32Array(n + e); for (let i = 0; i < n + e; i++) h[i] = b = b * 0.96 + (Math.random() * 2 - 1) * 0.16; for (let i = 0; i < n; i++) d[i] = i < e ? h[i] * i / e + h[n + i] * (1 - i / e) : h[i]; });
  const src = (playbackRate, ...to) => N(AudioBufferSourceNode, { buffer: nb, loop: true, playbackRate }, ...to);
  const leaves = G(0.16, OUT), gust = G(0.1, OUT); src(1, BQ('bandpass', 2600, 0.4, leaves)); src(0.5, BQ('lowpass', 420, 0.5, gust));
  for (const [f, d, g] of [[0.07, 0.07, leaves], [0.113, 0.05, leaves], [0.05, 0.05, gust]]) N(OscillatorNode, { frequency: f }, G(d, g.gain));
  // ship: two soft tones and a rush of air that follow the speed
  const hum = G(0.03, OUT), rush = G(0, OUT), o1 = N(OscillatorNode, { type: 'triangle', frequency: 74 }, hum), o2 = N(OscillatorNode, { type: 'sine', frequency: 111.6 }, hum); src(1.7, BQ('bandpass', 700, 0.7, rush));
  const tone = (f, t, len, vol, to, type = 'sine') => { const g = new GainNode(ac, { gain: 0 }), o = new OscillatorNode(ac, { type, frequency: f }); o.connect(g); for (const d of to) g.connect(d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(1e-4, t + len); o.start(t); o.stop(t + len); return o; };
  chime = (k) => { const t = ac.currentTime + 0.02; [[587, 880], [440, 587, 880], [440, 587, 740, 880, 1175]][k].forEach((f, i) => { tone(f, t + i * 0.13, 1.8, 0.09, [OUT, wet]); tone(f * 2.76, t + i * 0.13, 0.5, 0.018, [wet]); }); };
  // a thin, falling run of notes somewhere in the trees
  bird = () => { const t = ac.currentTime + 0.05, p = N(StereoPannerNode, { pan: Math.random() * 1.6 - 0.8 }, wet), v = 0.012 + Math.random() * 0.02; let f = 5200 + Math.random() * 1500, u = t; for (let i = 0, n = 5 + Math.random() * 9 | 0; i < n; i++) { const o = tone(f, u, 0.12, v, [p]); o.frequency.linearRampToValueAtTime(f * (0.82 + Math.random() * 0.3), u + 0.1); u += 0.07 + Math.random() * 0.08; f *= 0.9 + Math.random() * 0.12; } setTimeout(() => p.disconnect(), 6000); };
  let next = 4;
  setInterval(() => {
    if (ac.state !== 'running') return; const t = ac.currentTime, v = min(hypot(F[VX], F[VY], F[VZ]) / SET.speed[1], 1);
    hum.gain.setTargetAtTime(menu ? 0 : 0.025 + 0.05 * v, t, 0.2); rush.gain.setTargetAtTime(menu ? 0 : 0.3 * v * v, t, 0.2); o1.frequency.setTargetAtTime(74 + 46 * v, t, 0.25); o2.frequency.setTargetAtTime(111.6 + 70 * v, t, 0.25);
    if (!SC && (next -= 0.1) < 0) { next = 5 + Math.random() * 11; bird(); }
  }, 100);
}
const ping = (k) => { if (AC && chime) chime(k); };
const mute = () => { muted = !muted; if (AC) OUT.gain.setTargetAtTime(muted ? 0 : 0.7, AC.currentTime, 0.1); };
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });
