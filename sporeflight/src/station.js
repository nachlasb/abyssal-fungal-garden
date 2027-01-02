// ============================================================================
// Dome Station: the level's geometry, collision shapes and places (load-time only)
// Station coordinates: 1 unit is about 2.8 m, x right, y up, z to the front. Each pod is a turned hull; its front half
// is a hollow hall, its back half is a wall of rooms that open onto it.
// ============================================================================
const K = 2.5, ST0 = [-12.5, -8, -5]; // world = station * K + ST0
const pick = (a) => a[Math.floor(rnd() * a.length)];
// name, wall colour, crew colour, furniture: p(x, y, z, w, h, d, colour, lit, shape), y from the floor, z back from the opening
const ROOMS = {
 command:['Command post','#5b7fa6','#d9b24a',(p,w,h,d)=>{p(0,h*.55,d-.06,w*.8,h*.5,.06,'#7fe0ff',1);for(let x=-w/2+.5;x<w/2-.3;x+=.75){p(x,.2,d*.6,.5,.4,.3,'#2c3644');p(x,.43,d*.6,.42,.05,.22,'#ffb15c',1);p(x,.14,d*.38,.22,.28,.2,'#8a3b32')}}],
 bunks:['Bunk room','#b08a62','#6f87a8',(p,w,h,d)=>{for(let x=-w/2+.55;x<w/2-.4;x+=1.05)for(const y of[.2,.85]){p(x,y,d-.45,.95,.08,.8,'#4b4038');p(x,y+.08,d-.45,.9,.1,.75,pick(['#a94f3d','#44688a','#c9a56a']));p(x-.33,y+.17,d-.45,.18,.09,.5,'#f2ebdc')}p(w/2-.15,.5,.9,.25,1,.5,'#5c6470')}],
 mess:['Mess hall','#c79a58','#d8d0c0',(p,w,h,d)=>{p(0,.3,d-.25,w*.85,.6,.4,'#8b5a34');p(0,h*.7,d-.06,w*.5,.3,.05,'#ffd894',1);for(let x=-w/2+.7;x<w/2-.4;x+=1.2){p(x,.38,d*.5,.75,.06,.5,'#e6dac0');p(x,.18,d*.5,.1,.36,.1,'#555');for(const s of[-.5,.5])p(x+s,.13,d*.5,.18,.26,.18,'#a94f3d');p(x+.1,.45,d*.5,.1,.08,.1,'#fff')}}],
 medbay:['Infirmary','#a9c9c6','#ffffff',(p,w,h,d)=>{for(let x=-w/2+.55;x<w/2-.3;x+=1){p(x,.25,d-.7,.5,.12,1,'#f4f7f6');p(x,.1,d-.7,.3,.2,.5,'#7b8b8d');p(x,.95,d-.06,.45,.3,.05,'#58ffb8',1)}p(w/2-.2,.45,.8,.25,.9,.4,'#d8e4e2')}],
 garden:['Hydroponic garden','#9b6a95','#7aa34e',(p,w,h,d)=>{for(const y of[.1,.6,1.1]){p(0,y,d-.4,w*.88,.06,.6,'#58606b');p(0,y+.44,d-.4,w*.86,.03,.5,'#ff9ae0',1);for(let x=-w/2+.3;x<w/2-.2;x+=.24)p(x,y+.14,d-.4+rr(-.15,.15),.15,rr(.14,.3),.3,pick(['#5fae3f','#87c94f','#3f8a45']))}}],
 armoury:['Armoury','#86685a','#8c3f35',(p,w,h,d)=>{for(let x=-w/2+.3;x<w/2-.2;x+=.3){p(x,.75,d-.15,.06,.9,.08,'#1f242b');p(x,.5,d-.15,.12,.2,.12,'#a87f3c')}p(0,.3,d*.55,w*.6,.08,.5,'#555d68');p(0,.14,d*.55,w*.5,.28,.3,'#3a414b');p(-w*.15,.38,d*.55,.3,.08,.2,'#ffb15c',1)}],
 machine:['Machine room','#9a6a3c','#e08a2e',(p,w,h,d)=>{p(0,.18,d-.7,w*.8,.36,.9,'#454d57');p(-w*.38,h*.5,d-.2,.16,h*.9,.16,'#b5713a');p(w*.38,h*.5,d-.2,.16,h*.9,.16,'#b5713a');p(0,h-.18,d-.3,w*.9,.12,.12,'#c98a4b');p(w*.3,.42,d-.4,.3,.14,.1,'#ff5f3c',1)}],
 data:['Data vault','#4b6c86','#a5c4d8',(p,w,h,d)=>{for(let x=-w/2+.35;x<w/2-.2;x+=.55){p(x,h*.42,d-.35,.42,h*.8,.55,'#1b222c');for(let y=.3;y<h*.75;y+=.22)p(x+rr(-.1,.1),y,d-.65,.2,.05,.02,pick(['#4fe3ff','#4fe3ff','#ffb15c','#7dff9a']),1)}}],
 stores:['Cargo store','#8a7a5c','#c9a24a',(p,w,h,d)=>{for(let x=-w/2+.4;x<w/2-.3;x+=.62)for(let n=0,k=1+Math.floor(rnd()*3);n<k;n++)p(x,.23+n*.44,d-.5+rr(-.1,.1),.52,.42,.6,pick(['#b8863f','#6c7a5d','#8a4a38','#5a7183']))}],
 lounge:['Crew lounge','#a8674e','#7c5f9c',(p,w,h,d)=>{p(-w*.2,.16,d-.4,w*.45,.32,.45,'#3f6a6e');p(-w*.2,.42,d-.2,w*.45,.3,.12,'#4d8085');p(-w*.15,.14,d*.5,.5,.06,.35,'#d2a56a');p(w*.3,.3,d-.4,.5,.6,.35,'#6b4028');p(w*.3,.85,d-.3,.35,.4,.05,'#ffcf7a',1);p(-w*.2,1.1,d-.05,w*.35,.4,.04,'#e9b6a0')}],
 gym:['Training hall','#7d8b97','#d06a3a',(p,w,h,d)=>{p(0,.03,d*.55,w*.8,.06,d*.6,'#a8442f');p(-w*.3,.7,d-.3,.25,.7,.25,'#2e2a2a');p(w*.25,.55,d-.3,.9,.05,.05,'#ddd');for(const s of[-.4,.4])p(w*.25+s,.55,d-.3,.1,.34,.34,'#22262c')}],
 brig:['Brig','#6a7270','#59605a',(p,w,h,d)=>{for(let x=-w/2+.15;x<w/2;x+=.17)p(x,h/2,d*.55,.035,h*.96,.035,'#cfd5d2');p(0,.22,d-.3,w*.5,.1,.45,'#8c8f86');p(w/2-.15,h*.6,d*.5,.1,.16,.05,'#ff4b3c',1)}],
 lab:['Laboratory','#8fb3b8','#f4f4f0',(p,w,h,d)=>{p(0,.3,d-.35,w*.85,.6,.5,'#dfe6e4');for(let x=-w/2+.5;x<w/2-.3;x+=.38)p(x,.72,d-.4,.13,rr(.12,.3),.13,pick(['#58d0c0','#e0a33c','#c65b8a','#7fb4ff']),1,'cyl');p(0,1.2,d-.15,w*.7,.06,.25,'#55666b');p(-w*.25,.35,d*.45,.5,.06,.4,'#dfe6e4');p(-w*.25,.48,d*.45,.16,.2,.16,'#3a444a',0,'cyl')}],
 galley:['Galley','#c2a27a','#ffffff',(p,w,h,d)=>{p(0,.3,d-.3,w*.88,.6,.5,'#a9b0b3');for(let x=-w/2+.5;x<w/2-.4;x+=.7){p(x,.63,d-.3,.28,.05,.28,'#ff7a3c',1,'cyl');p(x,.75,d-.3,.26,.2,.26,'#5c656b',0,'cyl')}p(0,1.35,d-.25,w*.7,.3,.4,'#7f888c');p(0,.32,d*.5,w*.4,.08,.4,'#d5b98a');for(let i=0;i<5;i++)p(rr(-.18,.18)*w,.41,d*.5+rr(-.1,.1),.11,.11,.11,pick(['#d4472f','#e3a02b','#6c9c3a']),0,'ball')}],
 library:['Library','#8b5f45','#6d5a83',(p,w,h,d)=>{for(const y of[.1,.5,.9,1.3]){p(0,y,d-.2,w*.9,.05,.3,'#4a2f20');for(let x=-w/2+.2;x<w/2-.15;x+=.1)if(rnd()<.85)p(x,y+.17,d-.2,.07,rr(.2,.3),.2,pick(['#a23b2e','#2f5f7c','#c9a24a','#3f6b4a','#e2d6bd']))}p(0,.34,d*.5,.9,.06,.5,'#6b4028');p(0,.16,d*.5,.1,.32,.1,'#4a2f20');p(.25,.45,d*.5,.14,.14,.14,'#ffd894',1,'ball')}],
 workshop:['Workshop','#95764f','#d08a35',(p,w,h,d)=>{p(0,.34,d-.35,w*.8,.1,.5,'#8a6238');for(const s of[-.35,.35])p(w*s,.15,d-.35,.1,.3,.4,'#555');for(let x=-w*.35;x<w*.35;x+=.2)p(x,rr(.9,1.1),d-.05,.05,rr(.2,.36),.04,pick(['#c9cdd0','#a8352a','#333']));p(-w*.2,.5,d-.35,.3,.22,.26,'#4f8096');p(w*.2,.47,d-.35,.2,.2,.2,'#c4742c',0,'cyl');p(w*.22,.2,d*.45,.5,.4,.4,'#6d757b')}],
 market:['Market stall','#c48a55','#4e8a86',(p,w,h,d)=>{for(let x=-w/2+.65;x<w/2-.4;x+=1.25){const c=pick(['#c8442f','#2f7f8a','#dfa62f']);p(x,1.15,d*.6,1.05,.05,.7,c);for(const s of[-.48,.48])p(x+s,.57,d*.45,.04,1.14,.04,'#5b4330');p(x,.28,d*.6,1,.36,.5,'#9a6b3f');for(let i=0;i<9;i++)p(x+rr(-.42,.42),.51,d*.6+rr(-.18,.18),.12,.12,.12,pick(['#e0662c','#87b043','#d8b13c','#9c3350']),0,'ball')}}],
 comms:['Signals room','#4e6e7c','#a9c6d0',(p,w,h,d)=>{for(let x=-w/2+.4;x<w/2-.2;x+=.55)for(const y of[.75,1.15])p(x,y,d-.06,.46,.32,.05,pick(['#8fe6ff','#8fe6ff','#ffc46b','#8affb0']),1);p(0,.34,d-.45,w*.85,.08,.45,'#2c3a42');for(let x=-w/2+.6;x<w/2-.3;x+=.8){p(x,.2,d*.45,.24,.08,.24,'#a84c38',0,'cyl');p(x,.1,d*.45,.05,.2,.05,'#333',0,'cyl')}}],
 cabin:['Officer cabin','#b99a7e','#35506e',(p,w,h,d)=>{p(-w*.24,.22,d-.45,w*.42,.16,.75,'#33506b');p(-w*.24,.1,d-.45,w*.42,.12,.75,'#5d4330');p(-w*.4,.34,d-.45,.18,.1,.5,'#fff');p(w*.25,.38,d-.3,w*.35,.05,.4,'#6b4a30');p(w*.25,.5,d-.3,.1,.18,.1,'#ffd894',1,'cyl');p(w*.25,1.05,d-.04,.45,.45,.04,'#8fc4e6',1,'cylz');p(0,.02,d*.45,w*.5,.02,d*.4,'#a0483a')}],
 school:['Schoolroom','#a8b27c','#c86d4b',(p,w,h,d)=>{p(0,1,d-.05,w*.6,.6,.04,'#2f5a4a');p(-w*.1,1.05,d-.08,w*.25,.04,.02,'#eee',1);for(let x=-w/2+.55;x<w/2-.3;x+=.62)for(const z of[.4,.68]){p(x,.3,d*z,.4,.05,.24,'#d9b376');p(x,.15,d*z,.06,.3,.06,'#555');p(x,.12,d*z-.24,.18,.24,.14,'#3e7c8c')}}],
 wash:['Washroom','#9fc1c9','#e8e4d8',(p,w,h,d)=>{for(let x=-w/2+.45;x<w/2-.2;x+=.6){p(x,.5,d-.25,.34,.1,.3,'#fff',0,'cyl');p(x,1,d-.05,.34,.4,.03,'#dff5ff',1);p(x,.25,d-.2,.07,.45,.07,'#aab')}p(0,h-.12,d-.3,w*.9,.07,.07,'#b9c3c6')}],
 theatre:['Cinema','#5a3540','#8a7a9a',(p,w,h,d)=>{p(-w/2+.08,.9,d*.5,.05,1,d*.7,'#cfe6ff',1);for(let x=-w/2+.9;x<w/2-.2;x+=.42)for(const z of[.35,.6,.85]){p(x,.18,d*z,.26,.1,.3,'#a62f35');p(x+.14,.34,d*z,.06,.32,.3,'#8a242b')}}],
 water:['Water plant','#5f8c94','#d9a13c',(p,w,h,d)=>{for(let x=-w/2+.5;x<w/2-.3;x+=.85){p(x,.65,d-.55,.66,1.15,.66,'#4f9fb0',0,'cyl');p(x,1.25,d-.55,.5,.08,.5,'#d8dcd8',0,'cyl');p(x,.7,d-.2-.7,.1,.5,.04,'#9ff0ff',1)}p(0,h-.15,d-.5,w*.9,.1,.1,'#c9803c')}],
 star:['Star chart room','#39466e','#c0a860',(p,w,h,d)=>{p(0,.3,d*.55,.9,.1,.9,'#22283e',0,'cyl');p(0,.14,d*.55,.3,.28,.3,'#22283e',0,'cyl');p(0,.78,d*.55,.5,.5,.5,'#7fc8ff',1,'ball');for(let i=0;i<26;i++)p(rr(-.45,.45)*w,rr(.3,.95)*h,d-.03,.04,.04,.02,'#fff2c8',1)}]
};
const dome = [[-9, 3], [-8.7, 9.5], [-6.4, 16], [-3.2, 20.5], [-2.6, 22.3], [-0.2, 23.3], [0, 24.3], [1.9, 24.3], [2.1, 23.8]];
for (let i = 1; i <= 18; i++) { const a = i / 18 * 1.27; dome.push([2.1 + 19 * sin(a), 23.8 * cos(a)]); }
dome.push([20.5, 8.4], [21.9, 8.1], [22, 6.8], [23.1, 4.6], [23.8, 2], [24, 0.05]);
// doors: angle from the front, height, radius. core: where the pod takes its charge
const PODS = [
  { name: 'Main dome', at: [0, 0, 0], seg: 120, core: [2.8, 1, 0.6], doors: [[-0.58, 3.4, 4.6, 1], [0.62, 12.5, 2.3]], prof: dome },
  { name: 'Works pod', at: [22, -2, 28.5], seg: 84, core: [3.4, 3, 2.4], doors: [[-0.15, 5, 1.9]], prof: [[-5.8, 2], [-5.5, 7], [-3.2, 11], [-2.7, 11.8], [-1.1, 12.6], [0, 12.7], [0.1, 12], [1.5, 12], [1.6, 12.6], [3.6, 11.9], [5.8, 10.1], [7.8, 7.2], [9, 4.3], [9.7, 0.05]] },
  { name: 'Habitat pod', at: [-35, 0, -4], seg: 72, core: [0, 2, 3.6], doors: [[-0.25, 2.9, 1.8]], prof: [[-6, 2.4], [-5.5, 6.6], [-3, 9.6], [-1.4, 10.4], [-1.2, 9.8], [0.3, 9.8], [0.5, 10.4], [3, 9.7], [5.4, 7.5], [6.6, 5.8], [6.8, 4.6], [9.3, 4.6], [9.5, 5.3], [10.2, 5.3], [10.3, 2.7], [11.6, 2.3], [12.6, 1.3], [13, 0.05]] },
  { name: 'Observatory', at: [40, -2, 2], seg: 84, core: [0, 10, 2.4], doors: [[0.15, 10.4, 1.9]], prof: [[-7.2, 3], [-6.8, 7], [-3.7, 11], [-2.1, 13], [-0.5, 13.3], [-0.3, 12.5], [0.7, 12.5], [0.9, 13], [3, 11.2], [4.6, 8], [4.8, 7], [6.4, 7], [6.5, 7.7], [7.2, 7.7], [9.8, 8], [12.2, 7.4], [14.6, 5.9], [16.4, 3.7], [17, 2], [17.2, 0.05]] },
  { name: 'Signal tower', at: [17, 0, -28], seg: 64, core: [0, 22.6, 2.2], doors: [[-0.2, 23, 1.7]], prof: [[0, 5.4], [13, 5.2], [15.6, 4.3], [17, 4.3], [17.1, 5.8], [18.7, 5.8], [18.8, 5.2], [20.6, 6.3], [23, 6.8], [25.4, 6.3], [27.6, 4.9], [29.2, 2.7], [29.8, 0.05]] },
  { name: 'Spire', at: [38, 0, -21], seg: 48, core: [0, 13, 1.9], doors: [[-0.1, 13.2, 1.5]], prof: [[-5, 6.3], [0, 5.5], [3, 5], [30, 2.9], [36, 2.2], [38.6, 1.3], [40.6, 0.05]] },
];
const half = (pr, y) => { if (y < pr[0][0]) return 0; for (let i = 1; i < pr.length; i++) if (y <= pr[i][0]) { const [a, b] = pr[i - 1], [c, d] = pr[i]; return b + (d - b) * (y - a) / (c - a || 1); } return 0; };
const wpos = (p, x, y, z) => [(p.at[0] + x) * K + ST0[0], (p.at[1] + y) * K + ST0[1], (p.at[2] + z) * K + ST0[2]];
// which pod holds this world position, or -1
function podAt(x, y, z, pad = 0) {
  const X = (x - ST0[0]) / K, Y = (y - ST0[1]) / K, Z = (z - ST0[2]) / K;
  for (let i = 0; i < PODS.length; i++) { const p = PODS[i]; if (hypot(X - p.at[0], Z - p.at[2]) < half(p.prof, Y - p.at[1]) + pad) return i; }
  return -1;
}
// a point on a pod's hull at angle a and height y, and its outward normal
const onHull = (p, a, y) => { const e = 0.08, r = half(p.prof, y), s = (half(p.prof, y + e) - half(p.prof, y - e)) / (2 * e), l = hypot(1, s); return { o: [sin(a) * r, y, cos(a) * r], n: [sin(a) / l, -s / l, cos(a) / l] }; };

// painted meshes carry their colour's number in the spare vertex channel; PALETTE goes to the map texture
const PALETTE = new Map();
const ink = (c, lit) => {
  if (c.length < 7) c = '#' + [...c.slice(1)].map((v) => v + v).join('');
  const k = c + (lit ? '!' : ''); if (PALETTE.has(k)) return PALETTE.get(k);
  const ch = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = ch(c); // near matches share a number: there is room for 254
  for (const lim of new Set(PALETTE.values()).size > 253 ? [999] : [9]) { let b = -1, bd = lim + 0.1; for (const [h, n] of PALETTE) if (h.length === k.length) { const q = ch(h), d = max(abs(q[0] - a[0]), abs(q[1] - a[1]), abs(q[2] - a[2])); if (d < bd) { bd = d; b = n; } } if (b >= 0) { PALETTE.set(k, b); return b; } }
  const n = new Set(PALETTE.values()).size; PALETTE.set(k, n); return n;
};
const writePalette = (gm) => { for (const [k, i] of PALETTE) { const v = parseInt(k.slice(1, 7), 16); gm[i * 4] = v >> 16; gm[i * 4 + 1] = v >> 8 & 255; gm[i * 4 + 2] = v & 255; gm[i * 4 + 3] = k.length > 7 ? 255 : 0; } };

const uBox = (() => { const m = new Mesh(); for (const s of [-0.5, 0.5]) for (let a = 0; a < 3; a++) { const q = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => { const p = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = u; p[(a + 2) % 3] = v; return m.v(...p); }); if (s > 0) m.quad(...q); else m.quad(q[3], q[2], q[1], q[0]); } return m; })();
const uCyl = (() => { const m = new Mesh(), n = 14, at = (k, y) => m.v(cos(k / n * TAU) * 0.5, y, sin(k / n * TAU) * 0.5); const a = [], b = []; for (let k = 0; k < n; k++) { a.push(at(k, -0.5)); b.push(at(k, 0.5)); } for (let k = 0; k < n; k++) m.quad(a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]);
  for (const y of [-0.5, 0.5]) { const c = m.v(0, y, 0), r = []; for (let k = 0; k < n; k++) r.push(at(k, y)); for (let k = 0; k < n; k++) y > 0 ? m.tri(c, r[(k + 1) % n], r[k]) : m.tri(c, r[k], r[(k + 1) % n]); } return m; })();
const uBall = icosphere(1, (x, y, z) => [x / 2, y / 2, z / 2]), uOrb = icosphere(2, (x, y, z) => [x / 2, y / 2, z / 2]);
const SHAPES = { box: uBox, cyl: uCyl, ball: uBall, orb: uOrb };
// a frame: origin and three axes. put() stamps a unit shape into mesh m
const FR = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const frameN = (o, n) => { const l = hypot(n[2], n[0]) || 1, x = [n[2] / l, 0, -n[0] / l]; return { o, x, y: [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]], z: n }; };
const turn = (o, a) => ({ o, x: [cos(a), 0, -sin(a)], y: [0, 1, 0], z: [sin(a), 0, cos(a)] });
const inF = (f, x, y, z) => [0, 1, 2].map((i) => f.o[i] + f.x[i] * x + f.y[i] * y + f.z[i] * z);
function stamp(m, f, u, x, y, z, w, h, d, aux, flat) { // flat: the cylinder's axis points along z
  const o = m.p.length / 3;
  for (let i = 0; i < u.p.length; i += 3) { const a = u.p[i] * w, b = flat ? -u.p[i + 2] * h : u.p[i + 1] * h, c = flat ? u.p[i + 1] * d : u.p[i + 2] * d, q = inF(f, x + a, y + b, z + c); m.v(q[0], q[1], q[2], aux); }
  for (const i of u.i) m.i.push(i + o);
}
const tag = (c, lit) => (ink(c, lit) - 127) / 127;
const put3 = (m, f, x, y, z, w, h, d, c, lit, s = 'box') => stamp(m, f, s === 'cylz' ? uCyl : SHAPES[s], x, y, z, w, h, d, tag(c, lit), s === 'cylz');

// turned hull with its doors left open. Corners sharper than ~30 degrees keep a hard edge
function turned(m, prof, seg, doors = [], aux = 1, f = FR) {
  const rows = []; // [y, r] pairs, split where the outline bends
  for (let i = 0; i + 1 < prof.length; i++) {
    const [y0, r0] = prof[i], [y1, r1] = prof[i + 1], L = hypot(y1 - y0, r1 - r0), n = max(1, Math.ceil(L / 0.55));
    const prev = rows.length ? rows[rows.length - 1] : null, dir = [(y1 - y0) / L, (r1 - r0) / L];
    if (!prev || prev.dir[0] * dir[0] + prev.dir[1] * dir[1] < 0.87) rows.push({ pts: [[y0, r0]], dir });
    const q = rows[rows.length - 1]; q.dir = dir; for (let k = 1; k <= n; k++) q.pts.push([mix(y0, y1, k / n), mix(r0, r1, k / n)]);
  }
  for (const q of rows) {
    const R = q.pts.map(([y, r]) => { const a = []; for (let s = 0; s < seg; s++) { const t = s / seg * TAU, v = inF(f, sin(t) * r, y, cos(t) * r); a.push(m.v(v[0], v[1], v[2], aux)); } return a; });
    for (let k = 0; k + 1 < R.length; k++) for (let s = 0; s < seg; s++) {
      const y = (q.pts[k][0] + q.pts[k + 1][0]) / 2, r = (q.pts[k][1] + q.pts[k + 1][1]) / 2; let a = (s + 0.5) / seg * TAU;
      if (doors.some((d) => { let u = a - d[0]; u -= TAU * round(u / TAU); return abs(u) < 1.2 && (d[3] ? abs(u * r) < 5 && y > -1.3 && y < 8 : hypot(u * r, (y - d[1]) * (hypot(q.dir[1], q.dir[0]) / max(abs(q.dir[0]), 0.3))) < d[2]); })) continue;
      const t = (s + 1) % seg; m.quad(R[k][s], R[k][t], R[k + 1][t], R[k + 1][s]);
    }
  }
}
function torus(m, f, R, r, aux, a0 = 0, a1 = TAU, n = 48, k = 8) { // ring in the frame's x-y plane
  const G = []; for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n), g = []; for (let j = 0; j < k; j++) { const b = j / k * TAU, q = R + r * cos(b), v = inF(f, cos(a) * q, sin(a) * q, r * sin(b)); g.push(m.v(v[0], v[1], v[2], aux)); } G.push(g); }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const t = (j + 1) % k; m.quad(G[i][j], G[i + 1][j], G[i + 1][t], G[i][t]); }
}
function prism(m, f, pts, z0, z1, aux, inner) { // straight extrusion of an outline; inner: a hole with as many corners
  const n = pts.length, at = (p, z) => { const v = inF(f, p[0], p[1], z); return m.v(v[0], v[1], v[2], aux); };
  for (const [P, s] of inner ? [[pts, 1], [inner, -1]] : [[pts, 1]]) for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; s > 0 ? m.quad(at(a, z0), at(b, z0), at(b, z1), at(a, z1)) : m.quad(at(a, z1), at(b, z1), at(b, z0), at(a, z0)); }
  for (const z of [z0, z1]) if (inner) for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.quad(at(pts[i], z), at(pts[j], z), at(inner[j], z), at(inner[i], z)); } else for (let i = 1; i < n - 1; i++) m.tri(at(pts[0], z), at(pts[i], z), at(pts[i + 1], z));
}
// shuttle, nose towards +z, about 6 units long
function shuttle(m, f, k, c) {
  const g = { o: f.o, x: f.x.map((v) => v * k), y: f.y.map((v) => v * k), z: f.z.map((v) => v * k) }, b = (...a) => put3(m, g, ...a), pr = [[0, 0.02], [0.18, 0.35], [0.5, 1.2], [0.78, 2.6], [0.85, 4.2], [0.72, 5.6], [0.5, 6.2], [0.02, 6.25]], G = [];
  for (const [r, z] of pr) { const a = []; for (let s = 0; s < 18; s++) { const t = s / 18 * TAU, v = inF(g, cos(t) * r * 1.25, sin(t) * r * 0.72, 3.1 - z); a.push(m.v(v[0], v[1], v[2], tag(c))); } G.push(a); }
  for (let i = 0; i + 1 < G.length; i++) for (let s = 0; s < 18; s++) { const t = (s + 1) % 18; m.quad(G[i][s], G[i + 1][s], G[i + 1][t], G[i][t]); }
  b(0, 0.36, 0.9, 0.85, 0.5, 2, '#1b2530', 0, 'orb'); b(0, 0.5, -1.2, 0.5, 0.3, 2.4, '#3b4046'); b(0, 0.62, -0.4, 0.55, 0.06, 1.2, '#b5482f');
  for (const s of [-1, 1]) { b(s * 1.25, -0.1, -1.5, 1.3, 0.1, 2, c); b(s * 1.7, -0.05, -1.7, 0.55, 0.55, 2.7, '#3b4046', 0, 'cylz'); b(s * 1.7, -0.05, -3.07, 0.4, 0.4, 0.06, '#7fd0ff', 1, 'cylz'); b(s * 0.55, 0.75, -2.4, 0.08, 0.8, 0.9, c); b(s * 0.7, -0.72, 0.2, 0.1, 0.4, 0.3, '#3b4046'); }
}

// ---------------------------------------------------------------- the whole station
function makeStation() {
  rseed(77);
  const out = { paint: [], hull: [], lifts: [], crew: [], bodies: [], spots: [], lights: [] }; // lights: x, y, z, rx, ry, strength
  const H = 1.72;
  PODS.forEach((P, pi) => {
    const { prof } = P, m = new Mesh(), h = new Mesh(), rooms = [], caves = [], hw = (y) => half(prof, y);
    const put = (x, y, z, w, hh, d, c, lit, s) => put3(m, FR, x, y, z, w, hh, d, c, lit, s);
    const on = (a, y, f) => { const q = onHull(P, a, y), F_ = frameN(q.o, q.n); f((x, yy, z, w, hh, d, c, lit, s) => put3(m, F_, x, yy, z, w, hh, d, c, lit, s === 'cyl' ? 'cylz' : s), F_); };
    const near = (a, y, r) => P.doors.some((d) => { let u = a - d[0]; u -= TAU * round(u / TAU); return abs(u * hw(y)) < (d[3] ? 7 : d[2] + 0.8 + r) && abs(y - d[1]) < (d[3] ? 7.4 : d[2] + 0.8 + r); });
    const deco = (a, y, r, f) => { if (!near(a, y, r)) on(a, y, f); };
    const port = (a, y, s = 1) => deco(a, y, s, (p) => { p(0, 0, 0, s * 1.3, s * 1.3, 0.24, '#a79d8d', 0, 'cyl'); p(0, 0, 0.05, s, s, 0.24, '#ffdca0', 1, 'cyl'); });
    const win = (a, y, w, hh) => deco(a, y, w / 2, (p) => { p(0, 0, 0, w + 0.35, hh + 0.35, 0.34, '#8f8678'); p(0, 0, 0.06, w, hh, 0.34, '#ffcf86', 1); for (let x = -w / 2 + 0.35; x < w / 2; x += 0.45) p(x, 0, 0.1, 0.08, hh, 0.34, '#4d4842'); });
    const vent = (a, y, w = 1.6) => deco(a, y, w / 2, (p) => { p(0, 0, 0, w, 0.8, 0.16, '#39393a'); for (let x = -w / 2 + 0.15; x < w / 2; x += 0.24) p(x, 0, 0.06, 0.08, 0.7, 0.16, '#8b8375'); });
    const led = (a, y, w = 0.3) => deco(a, y, w / 2, (p) => p(0, 0, 0.05, w, 0.16, 0.14, '#39a9ff', 1));
    const slots = (y, n, w, hh, lit = 0.5) => { for (let i = 0; i < n; i++) deco((i + 0.5) / n * TAU, y, w / 2, (p) => rnd() < lit ? p(0, 0, 0.28, w, hh, 0.14, '#ffd28c', 1) : p(0, 0, 0.28, w, hh, 0.14, '#1f2226')); };
    const band = (y, r, t, c) => turned(m, [[y - t / 2, r - 0.3], [y - t / 2 + 0.01, r], [y + t / 2 - 0.01, r], [y + t / 2, r - 0.3]], 64, P.doors, tag(c));
    const greeble = (y0, y1, n) => { for (let i = 0; i < n; i++) deco(rnd() * TAU, rr(y0, y1), 1, (p) => p(0, 0, 0, rr(0.4, 1.8), rr(0.25, 0.9), rr(0.2, 0.6), pick(['#6a655e', '#4d4c4b', '#8d8476', '#a89d8b']))); };
    const mast = (x, y, z, L, r = 0.5) => { const c = '#57534e'; for (const [i, j] of [[-1, -1], [1, -1], [0, 1]]) put(x + i * r * 0.4, y + L * 0.3, z + j * r * 0.4, 0.1, L * 0.6, 0.1, c, 0, 'cyl'); for (let k = 0.6; k < L * 0.6; k += 0.8) put(x, y + k, z, r, 0.07, r, c); put(x, y + L * 0.75, z, 0.09, L * 0.5, 0.09, c, 0, 'cyl'); for (const k of [0.55, 0.62]) put(x + 0.2, y + L * k, z, 1.5, 0.1, 0.1, c); put(x, y + L, z, 0.3, 0.3, 0.3, '#ff5f4a', 1, 'ball'); };
    const cell = (x, y, w, hh, d, c, open = 0) => { const B = new Mesh(); // four walls and a back, seen from inside
      const X = [x - w / 2, x + w / 2], Y = [y - hh / 2, y + hh / 2], t = tag(c), q = (...v) => m.quad(...v.map((p) => m.v(p[0], p[1], p[2], t)));
      q([X[0], Y[0], -d], [X[1], Y[0], -d], [X[1], Y[1], -d], [X[0], Y[1], -d]); q([X[0], Y[0], 0], [X[0], Y[0], -d], [X[0], Y[1], -d], [X[0], Y[1], 0]); q([X[1], Y[0], -d], [X[1], Y[0], 0], [X[1], Y[1], 0], [X[1], Y[1], -d]); q([X[0], Y[0], 0], [X[1], Y[0], 0], [X[1], Y[0], -d], [X[0], Y[0], -d]); q([X[0], Y[1], -d], [X[1], Y[1], -d], [X[1], Y[1], 0], [X[0], Y[1], 0]); };
    const person = (x, y, z, span, c, still = rnd() < 0.35) => { const q = wpos(P, x, y, z); out.crew.push(q[0], q[1], q[2], span * K, rnd() * 99, still ? -rr(0.5, 1) : rr(0.12, 0.28), ink(c), ink(pick(['#f0c8a0', '#c68d5f', '#8a5a3a', '#5d3a26', '#e2ae82']))); };
    const spot = (n, x, y, z, r) => { const q = wpos(P, x, y, z); out.spots.push([n, q[0], q[1], q[2], r * K, pi]); };
    const light = (x, y, z, rx, ry, v) => { const q = wpos(P, x, y, z); out.lights.push([q[0], q[1], q[2], rx * K, ry * K, v]); };
    const cave = (n, x, y, w, hh, d, c, f, crew = 0, cz = '#c9a24a') => { caves.push({ x, y, w, h: hh, d }); cell(x, y, w, hh, d, c); f?.(x, y - hh / 2, w, hh, d); light(x, y, -d / 2, w * 0.6, hh * 0.75, 0.9); if (n >= 0) spot(n, x, y, -d * 0.4, min(w, hh) * 0.5); for (let i = 0; i < crew; i++) person(x, y - hh / 2, -rr(0.3, 1.4), w / 2 - 0.3, cz); };
    const lift = (x, y0, y1) => { cave(-1, x, (y0 + y1) / 2, 1.5, y1 - y0, 1.7, '#8a8378'); for (let y = y0 + 1; y < y1; y += 2) put(x, y, -1.64, 1.1, 0.07, 0.05, '#ffd894', 1); out.lifts.push([...wpos(P, x, (y0 + y1) / 2, -0.95), (y1 - y0 - 1.6) / 2 * K]); };
    const PLACE = { library: 9, market: 10, theatre: 11, school: 12, star: 13, water: 14, garden: 15 };
    const fill = (list, y0, y1) => { const mix_ = list.map((v) => [rnd(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]); let nth = 0; // in turn, so that every kind is built
       for (let y = y1; y >= y0; y -= 2.08) { const W_ = min(hw(y - H / 2), hw(y + H / 2)) - 0.45;
      for (let x = -W_; x < W_ - 1.3;) { let w = rr(2.5, 4.2); if (W_ - x - w < 1.7) w = W_ - x; w = min(w, 5); let ok = false; for (; w >= 1.7; w -= 0.3) if (caves.every((c) => abs(x + w / 2 - c.x) >= (w + c.w) / 2 + 0.28 || abs(y - c.y) >= (H + c.h) / 2 + 0.25)) { ok = true; break; }
        if (!ok) { x += 0.3; continue; }
        const far = max(abs(x), abs(x + w)), d = max(1, min(2.7, sqrt(max(0, W_ * W_ - far * far)) * 0.95)), t = mix_[nth++ % mix_.length], R = ROOMS[t], cx = x + w / 2;
        const B = (bx, by, bz, bw, bh, bd, c, l, s) => put(cx + bx, y - H / 2 + by, -bz, bw, bh, bd, c, l, s);
        cell(cx, y, w, H, d, R[1]); R[3](B, w, H, d); B(0, H - 0.03, d * 0.5, w * 0.6, 0.03, 0.1, '#fff3d8', 1); B(0, H - 0.05, d - 0.03, w, 0.07, 0.05, '#3a3632');
        const s = rnd() < 0.5 ? -1 : 1; B(s * (w / 2 - 0.02), 0.5, d * 0.45, 0.04, 1, 0.5, '#3d4247'); B(s * (w / 2 - 0.05), 0.85, d * 0.45 + 0.34, 0.03, 0.1, 0.08, pick(['#5dff9c', '#ffb15c']), 1);
        rooms.push({ x: cx, y, w, h: H, d }); light(cx, y, -d / 2, w * 0.62, 1.3, 0.8); if (t in PLACE) spot(PLACE[t], cx, y, -d * 0.5, 0.9);
        for (let i = 0, n = ['stores', 'data', 'water'].includes(t) ? rnd() * 2 | 0 : 1 + (rnd() * min(3, w) | 0); i < n; i++) person(cx, y - H / 2, -rr(0.3, max(0.35, min(0.75, d * 0.35))), w / 2 - 0.25, R[2]);
        x += w + 0.3; } } };

    turned(h, prof, P.seg, P.doors);
    // door rings with lights around them, and ribs on the inside of the hull
    for (const d of P.doors) if (!d[3]) { const q = onHull(P, d[0], d[1]), F_ = frameN(q.o, q.n); torus(m, F_, d[2] + 0.12, 0.42, tag('#b9ae9c'), 0, TAU, 40, 8); torus(m, F_, d[2] - 0.18, 0.16, tag('#4b4b4c'), 0, TAU, 40, 6); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put3(m, F_, cos(a) * (d[2] + 0.12), sin(a) * (d[2] + 0.12), 0.42, 0.3, 0.3, 0.2, '#ffe0a0', 1, 'ball'); } }
    const y9 = prof[prof.length - 1][0]; for (let a = -1.5; a <= 1.5; a += pi ? 0.43 : 0.25) for (let y = prof[0][0] + 1; y < y9 - 1.2; y += 0.7) deco(a, y, 0.3, (p) => p(0, 0, -0.28, 0.28, 0.8, 0.3, '#8f8371'));

    if (pi === 0) {
      band(1, 24.45, 1.5, '#55534f'); slots(21.2, 26, 1.1, 0.6, 0.6); band(20.55, 8.6, 0.35, '#4b4b4c'); band(22, 8.3, 0.3, '#4b4b4c'); band(-2.9, 22.2, 0.6, '#4b4b4c'); slots(1, 60, 1.1, 0.5, 0.5);
      for (let a = -0.95; a < 0.85; a += 0.05) deco(a, 9 + 0.5 * cos(a * 2), 0.5, (p) => { p(0, 0, 0.03, 1.15, 0.8, 0.3, '#55524d'); p(0, 0.5, 0.03, 1.15, 0.14, 0.42, '#b5aa98'); });
      for (const a of [-1.15, -0.1, 0.2, 1, 1.5, 2.3, 3.1, 3.9, 4.6]) for (let y = 3; y < 20; y += 0.75) deco(a + (y - 3) * 0.006, y, 0.3, (p) => p(0, 0, 0, 0.34, 0.95, 0.2, '#c8bdaa'));
      for (const q of [[-0.5, 16.2, 2], [0.22, 13.6, 1], [0.08, 12.6, 0.6], [0.9, 16.7, 0.8], [-0.1, 18.8, 0.8], [1.1, 14, 1.1], [2.2, 12, 1.3], [3.3, 14, 1.6], [4.3, 11, 1.2], [5.2, 15, 1]]) port(...q);
      vent(0.3, 11, 2); vent(-0.18, 10.9, 1.3); win(1.02, 9.6, 3.2, 1.5); win(1.35, 11.5, 3.6, 1.6); win(-1.15, 7.5, 2.2, 2.4); win(2.7, 8, 4, 1.4); win(3.7, 8, 4, 1.4); win(4.7, 7, 3, 1.4); win(0.25, 5, 3.4, 1.5);
      for (const q of [[-0.3, 14.6, 1.6], [0.14, 15.2, 1.9], [0.9, 5, 0.4], [-1, 4, 0.4], [2, 6, 0.4], [4, 6, 0.4]]) led(...q); greeble(-8.3, -3.4, 170);
      // hangar gate and landing piers
      const G = turn([0, 1.1, 0], -0.58), arch = (w, h_) => { const k = w / 2, c = 0.55; return [[-k, -h_ * 0.35], [k, -h_ * 0.35], [k, h_ * 0.3], [k * c, h_ * 0.72], [k * 0.3, h_], [-k * 0.3, h_], [-k * c, h_ * 0.72], [-k, h_ * 0.3]]; };
      prism(h, G, arch(13.9, 9.9), 22.3, 29.8, 1, arch(10.5, 8.2)); prism(m, G, arch(11, 8.4), 29.7, 30.15, tag('#4b4b4c'), arch(10, 7.9));
      for (const z of [24, 26.2, 28.4]) { put3(m, G, 0, 7.8, z, 3, 0.12, 0.25, '#fff0cf', 1); for (const s of [-1, 1]) put3(m, G, s * 5.15, 2.2, z, 0.14, 2.6, 0.2, '#ffc46b', 1); }
      const pier = (x, w, z0, z1, y) => { prism(h, { ...G, o: inF(G, x, y, 0) }, [[-w / 2 + 0.9, -2], [w / 2 - 0.9, -2], [w / 2, -0.7], [w / 2, 0], [-w / 2, 0], [-w / 2, -0.7]], z0, z1, 1); put3(m, G, x, y + 0.08, (z0 + z1) / 2, w * 0.62, 0.14, z1 - z0 - 1, '#55524e'); for (let z = z0 + 2; z < z1; z += 2) for (const s of [-1, 1]) put3(m, G, x + s * w * 0.38, y + 0.16, z, 0.22, 0.16, 0.22, '#ffb15c', 1); out.bodies.push({ f: G, c: [x, y - 1, (z0 + z1) / 2], b: [w / 2, 1, (z1 - z0) / 2] }); };
      pier(-3.6, 3.9, 21, 47, -2.4); pier(2.7, 6.4, 21, 42.5, -2.4); shuttle(m, { ...G, o: inF(G, 2.7, -0.75, 33) }, 1.75, '#e4dfd4');
      out.gate = G; spot(16, ...inF(G, 0, 0, 36), 5); out.spots[out.spots.length - 1][5] = -1;
      // the great hall: a garden terrace, rings of light
      const flo = []; for (let i = 0; i <= 24; i++) { const a = -PI / 2 + i / 24 * PI; flo.push([sin(a) * 17.2, cos(a) * 17.2]); }
      { const c = tag('#8d8069'), t = -4.6, v = flo.map(([x, z]) => [m.v(x, t, max(z, 4.5), c), m.v(x, t - 0.4, max(z, 4.5), c)]); for (let i = 1; i < 24; i++) m.tri(v[0][0], v[i][0], v[i + 1][0]); for (let i = 1; i < 24; i++) m.tri(v[0][1], v[i + 1][1], v[i][1]); for (let i = 0; i < 24; i++) m.quad(v[i][1], v[i + 1][1], v[i + 1][0], v[i][0]); }
      out.bodies.push({ f: FR, c: [0, -4.8, 10.8], b: [13, 0.2, 6.2] });
      for (let i = 0; i < 26; i++) { const a = rr(-1.25, 1.25), r = rr(8, 15.5), x = sin(a) * r, z = cos(a) * r; if (z < 6 || (x < -2 && x > -11 && z > 6 && abs(x + z * 0.655) < 5)) continue; const k = rr(1.2, 2.6); put(x, -4.6 + k * 0.5, z, 0.2, k, 0.2, '#6b4a30', 0, 'cyl'); put(x, -4.5, z, 1.5, 0.3, 1.5, '#6f8d3f', 0, 'cyl'); for (let j = 0; j < 5; j++) put(x + rr(-0.6, 0.6), -4.5 + k + rr(0, 0.9), z + rr(-0.6, 0.6), rr(1, 1.5), rr(0.8, 1.2), rr(1, 1.5), pick(['#4d8f3a', '#6fae45', '#3c7735', '#8abb4e']), 0, 'orb'); }
      for (let i = 0; i < 16; i++) person(rr(-8, 8), -4.6, rr(5, 12), rr(1, 3), pick(['#4e8a86', '#c9a24a', '#7c5f9c', '#a94f3d']), false);
      for (const [R, y] of [[9, 15.5], [14, 11]]) { const F_ = { o: [0, y, 0], x: [1, 0, 0], y: [0, 0, 1], z: [0, 1, 0] }; torus(m, F_, R, 0.2, tag('#fff0cf', 1), 0.02, PI - 0.02, 48, 6); torus(m, { ...F_, o: [0, y + 0.3, 0] }, R, 0.3, tag('#8d7f66'), 0.02, PI - 0.02, 48, 6); for (let i = 1; i < 8; i++) { const a = i / 8 * PI; put(cos(a) * R, y + 1.8, sin(a) * R, 0.06, 3, 0.06, '#5d5548', 0, 'cyl'); } }
      light(0, 5, 9, 23, 17, 0.55); spot(4, 0, -3.5, 10, 2.5);
      // rooms too big to be rooms
      cave(0, -12.6, 1.2, 15, 6, 8, '#8b8272', (x, y, w, hh, d) => { for (let i = 0; i < 4; i++) { put(x, y + hh - 0.1, -1 - i * 2, w * 0.85, 0.08, 0.2, '#fff0cf', 1); put(x, y + 0.03, -1.2 - i * 1.9, w * 0.9, 0.03, 0.12, '#ffb15c', 1); } for (let i = 0; i < 22; i++) put(x + rr(-0.46, 0.46) * w, y + rr(0.3, 0.5), -rr(6.7, 7.7), 0.8, rr(0.6, 1.6), 0.8, pick(['#b8863f', '#6c7a5d', '#8a4a38', '#5a7183'])); put(x, y + 3.6, -d + 0.9, w * 0.96, 0.12, 1.5, '#555d64'); put(x, y + 4.1, -d + 1.7, w * 0.96, 0.05, 0.05, '#d9b24a'); ['#d9d2c3', '#b4553c', '#7d93a3'].forEach((c, i) => shuttle(m, turn([x - 4.6 + i * 4.8, y + 0.95, -4], 0.25 - i * 0.2), 0.95, c)); }, 9);
      cave(1, 2.8, 1, 7, 11, 6, '#4f7f92', (x, y, w, hh) => { put(x, y + hh / 2, -3.6, 1.1, hh, 1.1, '#c9f4ff', 1, 'cyl'); for (let i = 0; i < 5; i++) torus(m, { o: [x, y + 1.3 + i * 2.1, -3.6], x: [1, 0, 0], y: [0, 0, 1], z: [0, 1, 0] }, 1.5, 0.24, tag('#aeb4b6'), 0, TAU, 28, 8); for (let i = 1; i < 5; i++) for (const s of [-1, 1]) { put(x + s * 2.95, y + i * 2.15, -3, 1.1, 0.1, 5.6, '#4e555b'); put(x + s * 2.42, y + i * 2.15 + 0.45, -3, 0.04, 0.04, 5.6, '#e2b33e'); put(x + s * 3.2, y + i * 2.15 + 0.6, -5.7, 0.4, 0.5, 0.1, '#ffb15c', 1); } for (const s of [-1, 1]) put(x + s * 2.4, y + 0.5, -4.6, 1.2, 1, 1.2, '#6d7478', 0, 'cyl'); }, 3);
      cave(2, 2.8, 11, 11, 5.6, 5, '#a7c3c9', (x, y, w, hh) => { put(x, y + 0.14, -2.5, w * 0.98, 0.28, 4.9, '#6f8d3f'); put(x, y + 0.3, -1.7, w * 0.95, 0.04, 0.9, '#d9c9a2'); put(x - 3.4, y + 0.3, -3.4, 1.8, 0.1, 1.5, '#58b5cf', 1, 'cyl'); for (let i = 0; i < 9; i++) { const a = x + rr(-0.43, 0.43) * w, z = -rr(2.9, 4.2), k = rr(1, 2.1); put(a, y + k * 0.6, z, 0.18, k * 1.1, 0.18, '#6b4a30', 0, 'cyl'); for (let j = 0; j < 5; j++) put(a + rr(-0.5, 0.5), y + k * 1.15 + rr(0, 0.8), z + rr(-0.4, 0.2), rr(0.8, 1.3), rr(0.7, 1.1), rr(0.8, 1.2), pick(['#4d8f3a', '#6fae45', '#3c7735', '#8abb4e']), 0, 'orb'); } for (let i = 0; i < 50; i++) put(x + rr(-0.47, 0.47) * w, y + 0.36, rnd() < 0.5 ? -rr(0.2, 1.1) : -rr(2.3, 2.8), 0.16, 0.2, 0.16, pick(['#e4577a', '#f0c23c', '#ffffff', '#8f62c0', '#5b9e41']), 0, 'ball'); put(x, y + hh - 0.08, -2.5, w * 0.9, 0.06, 3.6, '#eefaff', 1); }, 0);
      for (let i = 0; i < 7; i++) person(2.8, 11 - 2.8 + 0.3, -rr(1.4, 2), 4.6, '#7aa34e');
      cave(3, 0, -6.9, 18, 2.6, 4, '#4a7a86', (x, y, w) => { put(x, y + 0.5, -2, w * 0.99, 0.9, 3.9, '#2fa3bd'); for (let i = 0; i < 8; i++) { put(x - w / 2 + 1.2 + i * 2.2, y + 1.3, -3.1, 0.45, 2.6, 0.45, '#8f8a80', 0, 'cyl'); put(x - w / 2 + 1.2 + i * 2.2, y + 2.4, -2.3, 0.5, 0.06, 0.1, '#d6fbff', 1); } });
      cave(5, 2.8, 17.6, 11, 2.9, 4.5, '#4d6c86', (x, y, w, hh, d) => { put(x, y + 1.9, -d + 0.1, w * 0.9, 1.5, 0.08, '#9fe2ff', 1); for (let i = 0; i < 7; i++) { const X = x - w * 0.4 + i * w * 0.133; put(X, y + 0.4, -3.2, 1, 0.7, 0.5, '#2d3742'); put(X, y + 0.78, -3.2, 0.85, 0.05, 0.4, pick(['#ffb15c', '#7fe0ff', '#8affb0']), 1); put(X, y + 0.25, -2.4, 0.4, 0.5, 0.35, '#8a3b32'); } put(x, y + 0.15, -1.6, 2.6, 0.3, 1.4, '#39434e'); put(x, y + 0.6, -1.6, 0.6, 0.7, 0.5, '#a8452f'); put(x, y + 1.05, -1.85, 0.6, 0.7, 0.12, '#a8452f'); }, 7, '#d9b24a');
      lift(-4.3, -4.8, 16); lift(9.9, -4.8, 13.4);
      fill(['bunks', 'cabin', 'mess', 'galley', 'medbay', 'lab', 'library', 'data', 'lounge', 'school', 'armoury', 'stores', 'comms', 'gym', 'command', 'market', 'wash', 'brig'], -4.6, 20);
    } else if (pi === 1) {
      band(0.8, 12.3, 1.2, '#57534e'); slots(0.8, 34, 1.1, 0.6, 0.5); band(-3, 11.9, 0.5, '#4b4b4c'); vent(-0.65, 4.3, 2.2); win(0.55, 3, 4, 1.3); win(1.2, 3.2, 3, 1.2); win(2.6, 3.2, 3, 1.2); port(0.7, 7.3, 0.9); port(1.5, 6, 1); led(-0.9, 2, 0.5); greeble(-5.3, -3.3, 80);
      for (const a of [-0.7, 0.95, 1.8]) for (let y = 2; y < 8.6; y += 0.6) deco(a, y, 0.3, (p) => p(0, 0, 0, 0.3, 0.8, 0.16, '#c4b9a6'));
      for (const [y, r, t, c] of [[1, 4, 1.5, '#cfc6b6'], [1.9, 4.3, 0.4, '#b9ae9c'], [-0.1, 3.1, 0.8, '#4b4b4c'], [2.15, 3.4, 0.1, '#4b4b4c']]) put(15, y, 5, r * 2, t, r * 2, c, 0, 'cyl'); for (let i = 0; i < 8; i++) put(15 + cos(i * TAU / 8) * 2.9, 2.3, 5 + sin(i * TAU / 8) * 2.9, 0.28, 0.28, 0.28, '#ff9a3c', 1, 'ball'); out.bodies.push({ f: { ...FR, o: P.at }, c: [15, 1, 5], b: [3.6, 1.1, 3.6] });
      cave(6, 4.2, 2, 10, 4, 5, '#8c5a3c', (x, y, w, hh) => { for (const s of [-3, 0, 3]) { put(x + s, y + 1.1, -3.4, 2, 2.2, 2, '#5b5d60', 0, 'cyl'); put(x + s, y + 2.24, -3.4, 1.6, 0.08, 1.6, '#ff8a2c', 1, 'cyl'); put(x + s, y + 0.7, -2.38, 0.6, 0.6, 0.1, '#ffb04a', 1); } put(x, y + 0.35, -1.3, w * 0.85, 0.12, 0.7, '#3c3f43'); for (let i = 0; i < 7; i++) put(x - 3.9 + i * 1.25, y + 0.52, -1.3, 0.6, 0.2, 0.4, '#ff9a3c', 1); put(x, y + hh - 0.3, -3, w * 0.95, 0.3, 0.3, '#c2803a'); }, 5, '#d08a35');
      lift(-3, -4.6, 6); fill(['workshop', 'machine', 'machine', 'stores', 'armoury', 'water', 'data', 'wash', 'workshop'], -4.5, 8.3);
    } else if (pi === 2) {
      band(-0.45, 10.05, 1.3, '#4b4b4c'); slots(-0.45, 26, 1.2, 0.55, 0.5); slots(8, 12, 1.2, 1.1, 0.7); band(6.8, 5, 0.35, '#5d5850'); win(-0.85, 3.4, 3, 1.1); port(0.5, 4.6, 1); port(1.1, 4, 1); port(2.4, 4, 1); port(4, 4, 1); led(0.2, 1.4, 0.5); greeble(-5.3, -3, 60); mast(0, 12.6, -0.9, 20, 0.9); mast(3.4, 10.2, -1.2, 6, 0.4);
      lift(2.6, -4.6, 4); fill(['bunks', 'bunks', 'cabin', 'mess', 'lounge', 'wash', 'school', 'theatre', 'garden', 'market', 'library'], -4.8, 9);
    } else if (pi === 3) {
      band(0.2, 12.8, 0.9, '#4b4b4c'); slots(0.2, 38, 1, 0.45, 0.5); slots(5.6, 22, 1.2, 0.8, 0.6); band(6.8, 7.95, 0.4, '#a79d8d'); band(4.9, 7.4, 0.3, '#5d5850'); for (const q of [[-0.45, 10, 1.2], [0.6, 14.2, 1], [-0.1, 15, 0.7], [-0.7, 13.9, 0.7], [1, 10, 1.2], [2.5, 11, 1.2], [4.4, 11, 1.2]]) port(...q); vent(-0.5, 2.3, 1.8); vent(0.3, 2.4, 1.4); win(-0.1, -1.4, 2.6, 0.5); greeble(-6.7, -3.8, 80); put(0, 17.3, 0, 3, 0.9, 3, '#4b4b4c', 0, 'cyl');
      for (const [y, r, t, c] of [[-0.2, 4, 2.4, '#cfc6b6'], [1.3, 3.4, 0.8, '#d8cfc0'], [-1.7, 3, 1, '#4b4b4c'], [2, 1.3, 1, '#4b4b4c'], [3.2, 0.3, 2.4, '#4b4b4c']]) put(15, y, 1, r * 2, t, r * 2, c, 0, 'cyl');
      { const F_ = frameN([15, 4.6, 1], [0.45, 0.5, 0.74]), pr = []; for (let i = 0; i <= 10; i++) pr.push([(i / 10) ** 2, 0.05 + i / 10 * 3.2]); turned(m, pr, 40, [], tag('#d8d0c2'), { o: F_.o, x: F_.x, y: F_.z, z: F_.y }); put3(m, F_, 0, 0, 1.3, 0.1, 0.1, 2.6, '#4b4b4c'); put3(m, F_, 0, 0, 2.6, 0.4, 0.4, 0.4, '#ffb15c', 1, 'ball'); } out.bodies.push({ f: { ...FR, o: P.at }, c: [15, 0, 1], b: [3.6, 2.4, 3.6] }); spot(17, 15, 4, 1, 3); out.spots[out.spots.length - 1][5] = -1;
      cave(7, 0, 10.5, 9.5, 7.4, 3.8, '#4a5478', (x, y, w, hh) => { const a = 0.45, F_ = { o: [x, y + 3.1, -1.9], x: [cos(a), sin(a), 0], y: [-sin(a), cos(a), 0], z: [0, 0, 1] }, t = (r, L, k, c) => put3(m, F_, 0, k, 0, r, L, r, c, 0, 'cyl'); t(1.5, 3.6, 0.8, '#e6dfd0'); t(1.7, 0.3, 2.5, '#c2803a'); t(1.2, 1, -1.3, '#4b5158'); t(0.5, 0.8, -2.1, '#c2803a'); put(x, y + 0.5, -1.9, 2.6, 1, 2.6, '#565d66', 0, 'cyl'); for (let i = 0; i < 60; i++) put(x + rr(-0.48, 0.48) * w, y + rr(0.3, 0.97) * hh, -3.76, 0.06, 0.06, 0.03, '#fff2c8', 1); for (const s of [-1, 1]) { put(x + s * 3.5, y + 0.4, -2, 1.3, 0.7, 0.6, '#2d3742'); put(x + s * 3.5, y + 0.8, -2, 1.1, 0.05, 0.45, '#7fe0ff', 1); } }, 5, '#c0a860');
      lift(3, -5.5, 3); fill(['lab', 'star', 'data', 'garden', 'star', 'comms', 'lab', 'cabin', 'library'], -5.9, 15);
    } else if (pi === 4) {
      band(16.3, 4.7, 1.2, '#4b4b4c'); slots(17.9, 18, 1.2, 0.8, 0.6); band(18.75, 6, 0.3, '#a79d8d'); for (const q of [[0.6, 21.5, 1.1], [1.4, 23, 1.1], [-1, 22, 1.1], [2.6, 23, 1.1], [4, 23, 1.1], [0.2, 27, 0.8]]) port(...q); mast(0, 29.5, -0.3, 15, 0.8); greeble(2, 14, 40);
      const mi = [[-4, 3], [0, 2.6], [16, 2.2], [24, 1.9], [24.2, 2.3], [25, 2.3], [25.1, 1.9], [29, 1.8], [29.1, 2.2], [30, 2.2], [30.1, 1.9], [31.5, 1.7], [32.4, 1], [32.8, 0.05]], F_ = { ...FR, o: [-9, 0, -3] }; turned(h, mi, 32, [], 1, F_); turned(m, [[27, 1.95], [28.6, 1.95]], 32, [], tag('#4b4b4c'), F_); put(-9, 35, -3, 0.12, 5, 0.12, '#57534e', 0, 'cyl'); out.bodies.push({ f: { ...FR, o: P.at }, c: [-9, 14, -3], b: [1.8, 18, 1.8] }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put(-9 + sin(a) * 1.92, 26.4, -3 + cos(a) * 1.92, 0.5, 0.5, 0.5, '#ffd28c', 1); }
      cave(8, 0, 22.6, 9, 5, 4.5, '#46697a', (x, y) => { for (let i = 0; i < 4; i++) { const a = i * 0.8, F2 = { o: [x, y + 2.7, -2.3], x: [cos(a), 0, sin(a)], y: [sin(a) * 0.5, 0.86, -cos(a) * 0.5], z: [0, 0, 1] }; torus(m, F2, 1.5 - i * 0.3, 0.09, tag(i % 2 ? '#ffb15c' : '#7fe0ff', 1), 0, TAU, 40, 6); } put(x, y + 0.5, -2.3, 1.8, 1, 1.8, '#4d555c', 0, 'cyl'); put(x, y + 1.1, -2.3, 0.5, 0.5, 0.5, '#aee8ff', 1, 'ball'); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) put(x + s * 3.6, y + 0.6 + i * 0.75, -3.8, 1.2, 0.5, 0.3, i % 2 ? '#8affb0' : '#7fe0ff', 1); }, 3, '#a9c6d0');
      lift(0, 1, 16.6); fill(['comms', 'data', 'comms', 'machine', 'stores', 'cabin'], 1.2, 19);
    } else {
      win(0.5, 24, 1, 3.4); for (const y of [22.8, 23.6, 24.4, 25.2]) led(-0.3, y, 0.8); port(0.8, 9, 1); port(-0.8, 16, 0.8); port(2.4, 12, 1); port(4, 18, 1); vent(0.3, 6, 2); mast(0, 40.3, 0, 5, 0.2); greeble(-4.5, 3, 40); for (const y of [4.5, 20, 31]) band(y, hw(y) + 0.14, 0.28, '#8d8476');
      lift(0, -4, 31); fill(['cabin', 'lounge', 'star', 'library', 'data', 'water', 'lab', 'garden'], -3.8, 31);
    }
    // the lantern that shows whether a pod has power
    out.bodies.push(pi ? { f: { ...FR, o: P.at }, c: P.core, b: [0.55, 0.55, 0.55], ball: 1 } : { f: FR, c: [2.8, 1, -3.6], b: [0.5, 5.5, 0.5] });
    if (pi) { const c = P.core; put(c[0], c[1], c[2], 1.1, 1.1, 1.1, '#fff2cc', 1, 'orb'); torus(m, { ...FR, o: c }, 0.95, 0.08, tag('#c2803a'), 0, TAU, 32, 6); torus(m, { o: c, x: [1, 0, 0], y: [0, 0, 1], z: [0, 1, 0] }, 0.95, 0.08, tag('#c2803a'), 0, TAU, 32, 6); const b = prof[0][0], t = prof[prof.length - 1][0]; for (let y = b + 2; y < t - 1; y += 3) light(0, y, hw(y) * 0.5, hw(y) * 1.05, 4, 0.4); }

    // the wall of rooms: strips between all the heights where something starts or ends
    { const Rs = [...rooms, ...caves], ys = [...new Set([...prof.map((p) => p[0]), ...Rs.flatMap((r) => [r.y - r.h / 2, r.y + r.h / 2])].map((v) => round(v * 1e4) / 1e4))].sort((a, b) => a - b), c = tag('#6a5f52'), v = (x, y) => m.v(x, y, 0, c);
      for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i], b = ys[i + 1], y = (a + b) / 2; if (b - a < 1e-3) continue; const ra = hw(a + 1e-4), rb = hw(b - 1e-4), cut = Rs.filter((r) => abs(y - r.y) < r.h / 2).sort((p, q) => p.x - q.x); let xa = -ra, xb = -rb;
        for (const r of cut) { m.quad(v(xa, a), v(r.x - r.w / 2, a), v(r.x - r.w / 2, b), v(xb, b)); xa = xb = r.x + r.w / 2; } m.quad(v(xa, a), v(ra, a), v(rb, b), v(xb, b)); } }
    out.paint.push(m); out.hull.push(h);
    // flying into it: a shell with doors, filled behind the room fronts except for the rooms
    const RB = [...rooms, ...caves].map((r) => [r.x, r.y, r.w / 2, r.h / 2, r.d]), D_ = P.doors.map((d) => (d[3] ? null : onHull(P, d[0], d[1])));
    out.solid = out.solid || []; out.solid.push((x, y, z) => {
      const r = hypot(x, z), R = half(prof, y), e = 0.1, s = (half(prof, y + e) - half(prof, y - e)) / (2 * e); let inn;
      if (y < prof[0][0]) inn = y - prof[0][0]; else if (R) inn = (R - r) / sqrt(1 + min(s * s, 9)); else inn = -hypot(r, y - y9);
      if (y < prof[0][0] && r > prof[0][1]) inn = -hypot(r - prof[0][1], y - prof[0][0]);
      if (R) inn = min(inn, y - prof[0][0]);
      let shell_ = 0.16 - abs(inn);
      for (let i = 0; i < D_.length; i++) { let o;
        if (!D_[i]) { const c = cos(-0.58), k = sin(-0.58), u = x * c - z * k, w = x * k + z * c; if (w < 15) continue; o = max(abs(u) - 5, -1.4 - y, y - 8.2); } else { const q = D_[i], dx = x - q.o[0], dy = y - q.o[1], dz = z - q.o[2], t = dx * q.n[0] + dy * q.n[1] + dz * q.n[2], l = sqrt(max(0, dx * dx + dy * dy + dz * dz - t * t)); if (abs(t) > 2.5) continue; o = l - P.doors[i][2] + 0.1; }
        if (o < shell_) shell_ = o; }
      let w = min(-z, inn); if (w > -0.6) for (const b of RB) { const ax = abs(x - b[0]) - b[2], ay = abs(y - b[1]) - b[3], az = -z - b[4], q = max(ax, ay, az), o = q > 0 ? hypot(max(ax, 0), max(ay, 0), max(az, 0)) : q; if (o < w) w = o; }
      return max(shell_, w); });
  });
  // bridges, and the gate's walls
  const br = new Mesh(); const link = (A, a, B, b, r) => { const p = a.map((v, i) => v + PODS[A].at[i]), q = b.map((v, i) => v + PODS[B].at[i]), d = q.map((v, i) => v - p[i]), L = hypot(...d), n = d.map((v) => v / L), F_ = frameN(p, n), s = (k0, k1, R, c) => put3(br, F_, 0, 0, (k0 + k1) / 2 * L, R * 2, R * 2, (k1 - k0) * L, c, 0, 'cylz'); s(0, 1, r * 0.72, '#4b4b4c'); s(0, 0.38, r, '#d3cabb'); s(0.62, 1, r, '#d3cabb'); for (const k of [0.38, 0.46, 0.54, 0.62]) s(k - 0.25 / L, k + 0.25 / L, r * 1.16, '#8d8476'); out.bodies.push({ f: F_, c: [0, 0, L / 2], b: [r * 0.8, r * 0.8, L / 2] }); };
  link(0, [20.5, 9.5, 2], 3, [-7.3, 11, 0], 1.3); link(4, [4.2, 16.4, 1], 5, [-3.6, 17.5, 0], 1.35); link(0, [13, 0, 20], 1, [-7, 2, -9.5], 1.5); link(0, [-23.5, 1, -2], 2, [9.5, 1, 0], 1.5); link(3, [1, 2.5, -11], 5, [1, 6, 4], 1.2); link(0, [9, 12.5, -16], 4, [-2, 13, 4.5], 1.2);
  out.bridges = br;
  const arch = { f: out.gate, c: [0, 2.3, 26], b: [6.9, 5.4, 3.7], i: [5.1, 4.6] }; out.bodies.push(arch);
  const sh = new Mesh(); shuttle(sh, FR, 1.3, '#d8d0be'); const sh2 = new Mesh(); shuttle(sh2, FR, 1.15, '#b0553c'); out.shut = [sh, sh2];
  const lc = new Mesh(); put3(lc, FR, 0, 0, 0, 1.2, 1.5, 1.2, '#fff0cf', 1); for (const s of [-0.8, 0.8]) put3(lc, FR, 0, s, 0, 1.35, 0.12, 1.35, '#4b4b4c'); out.cage = lc;
  return out;
}
// one crew member, feet at the origin. The spare channel tells the shader which part moves how
function meshCrew() {
  const m = new Mesh(), a = (u, x, y, z, w, h, d, k) => stamp(m, FR, u, x, y, z, w, h, d, k / 127);
  const s = icosphere(1, (x, y, z) => [x / 2, y / 2, z / 2]), c = uCyl;
  a(c, 0, 0.42, 0, 0.21, 0.34, 0.17, 1); a(s, 0, 0.67, 0, 0.17, 0.18, 0.17, 2); a(s, 0, 0.7, -0.018, 0.185, 0.16, 0.175, 3);
  a(uBox, -0.05, 0.13, 0, 0.08, 0.27, 0.09, 4); a(uBox, 0.05, 0.13, 0, 0.08, 0.27, 0.09, 5); a(uBox, -0.13, 0.43, 0, 0.055, 0.28, 0.06, 6); a(uBox, 0.13, 0.43, 0, 0.055, 0.28, 0.06, 7); return m;
}
