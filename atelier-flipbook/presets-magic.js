/* VFX All-in-One · presets-magic.js (v137) — circles, thorns, souls and stars: textures, meshes and nodes made for the effects redone in v137.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q) return;
  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { arc, sweep, cyl, torus, RIB, fade, move, merge } = K, { COLOR, remap, mul, max, ring, glow, radial, gem, all } = Q;
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c];
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };
  const RAD = Math.PI / 180, wn = (n, kind, freq, seed, p, uv) => n("ax_wnoise", Object.assign({ kind, freq, oct: 3, warp: 0.5, evolve: 0, seed }, p), uv ? { uv } : {});

  /* ======== node: a little ghost ======== */
  if (AF.registerTextureGlsl && AF.registerTextureNodes) {
    AF.registerTextureGlsl(`
/* ---- presets-magic.js ---- */
float mg_ss(float a, float b, float x){ float t=clamp((x-a)/(abs(b-a)<1e-6?1e-6:b-a),0.,1.); return t*t*(3.-2.*t); }
/* Soul: A = head, wave, curls, side tails ; B = eyes, length, seed. Returns (depth inside: 1 in the heart, 0 on the border ; eyes). The head is at the top, one wave runs down the tail in one loop */
vec2 mg_soul(vec2 uv, vec4 A, vec3 B){ float R=max(A.x,0.01), H=max(B.y,0.5); vec2 p=vec2(uv.x-0.5,(uv.y-1.)*H+R*1.3); float L=max(H-R*1.6,0.1), k=max(-p.y,0.)/L, sd=B.z*1.7;
  float cx=A.y*k*sin(A.z*k*TAU-TAU*uT+sd), d=p.y>0. ? R-length(p) : (k>1. ? -1. : R*pow(1.-k,1.15)*(1.+0.35*k*sin(k*9.-TAU*uT+sd))-abs(p.x-cx));
  for(int q=0;q<2;q++){ float s=q==0?-1.:1., l=0.55+0.13*s, j=clamp(k/l,0.,1.); if(p.y<0.&&k<l) d=max(d,A.w*R*0.42*pow(1.-j,0.9)*mg_ss(0.05,0.3,j+0.15)-abs(p.x-s*R*(0.6+0.75*j)-0.6*A.y*j*sin(A.z*j*TAU*0.8-TAU*uT+sd+s*1.3))); }
  vec2 e=vec2(abs(p.x)-R*0.4,p.y+R*0.02); e=vec2(e.x*0.94+e.y*0.34,e.y*0.94-e.x*0.34); return vec2(d/R,mg_ss(1.15,0.85,length(e/vec2(R*0.17,R*0.3)))*step(0.01,B.x)*B.x); }
`);
    AF.registerTextureNodes(H => { const { R, S } = H; return {
      mg_soul: { title: "Soul (ghost)", cat: "gen", kw: "soul ghost wisp spirit phantom eyes tail flame will o wisp âme fantôme esprit feu follet", anim: true,
        desc: "A little ghost: a round head at the top, two eyes, a tail that waves. One wave runs down the tail during the animation, so it loops. Depth goes from 1 in the heart to 0 on the border: a Remap near 0 gives the bright rim.",
        inputs: [{ n: "uv", t: "v", label: "UV", def: "vUv" }], outputs: [{ n: "out", t: "f", label: "Mask" }, { n: "depth", t: "f", label: "Depth" }, { n: "eyes", t: "f", label: "Eyes" }],
        params: [R("head", "Head size", 0.05, 0.45, 0.005, 0.27, "Radius of the head, as a part of the width of the picture."), R("wave", "Wave", 0, 0.4, 0.005, 0.16, "How far the tail goes to the sides."), R("curls", "Curls", 0, 3, 0.05, 0.9, "How many times the tail turns."), R("side", "Side tails", 0, 1.5, 0.01, 1, "Two short tails next to the long one. 0 = none."),
          R("eyes", "Eyes", 0, 1, 0.01, 1, "0 = no eyes."), R("len", "Length", 1, 6, 0.05, 2, "Use the same value as the Stretch of the sprite: the head stays round."), R("seed", "Seed", 0, 99, 1, 1, "Another start of the wave.")],
        code: c => { const v = (...a) => `vec${a.length}(${a.map(q => c.p(q)).join(",")})`, e = `mg_soul(${c.in("uv")}, ${v("head", "wave", "curls", "side")}, ${v("eyes", "len", "seed")})`; return { out: `mg_ss(0.,0.08,${e}.x)`, depth: `clamp(${e}.x,0.,1.)`, eyes: `(${e}.y)` }; } } }; });
    Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), { mg_soul: "Souls that leave the ground, a ghost that follows a character: a looping flipbook on a sprite with Facing set to Velocity, and Stretch equal to Length." });
  }

  /* ======== shading balls: for Texture follows the view (MatCap). The light comes from the top left, `rimc` = strength of the light on the border ======== */
  const cap = (key, name, ramp, rimc, p) => tex(key, name, n => {
    const l = add(n, mul(n, xy(n, "y"), 0.75), mul(n, n("oneminus", {}, { x: xy(n, "x") }), 0.35)), r = remap(n, radial(n), 0.3, 0.02, { curve: "in", pow: 1.6, o1: rimc });
    n("output", COLOR(ramp, Object.assign({ edge: 0 }, p)), { value: add(n, remap(n, l, 0.2, 0.95, { curve: "lin" }), r), alpha: k(n, 1) });
  });
  cap("thornShade", "Shading of a thorn (for MatCap)", [[0, "#080705"], [0.3, "#17150b"], [0.5, "#2c2a14"], [0.68, "#46481f"], [0.85, "#6a7434"], [1, "#9cb84e"]], 0.12);
  cap("pinkBladeShade", "Shading of a pink blade (for MatCap)", [[0, "#24043a"], [0.35, "#6a0c84"], [0.5, "#b01aa0"], [0.66, "#e028a0"], [0.84, "#ff68c0"], [1, "#ffb0de"]], 0.06);
  cap("goldSwordShade", "Shading of a golden sword (for MatCap)", [[0, "#6a2604"], [0.35, "#b85008"], [0.55, "#f0901a"], [0.72, "#ffc23c"], [0.88, "#ffe48a"], [1, "#fff8d8"]], 0.08);

  /* ======== blades of light, shards ======== */
  // on a flat gem with 4 sides: U = 0.75 is one of the two cutting edges
  tex("bladeEdge", "White edge on one side of a blade", n => {
    const u = xy(n, "x"), y = xy(n, "y"), d = n("abs", {}, { x: sub(n, u, k(n, 0.75)) }), line = remap(n, d, 0.05, 0.038), gl = remap(n, d, 0.13, 0.04, { curve: "in", pow: 2, o1: 0.16 }), vein = mul(n, remap(n, wn(n, "ridged", 3, 5, null, n("uv", { tileX: 3, tileY: 1 })), 0.7, 0.98), 0.1);
    n("output", MASK({ edge: 0 }), { value: mul(n, max(n, line, add(n, gl, vein)), remap(n, y, 0, 0.2)) });
  });
  tex("shardBreak", "Shards (dissolve map: breaks into pieces, seamless)", n => {
    const w = n("uv", { tileX: 1, tileY: 1 }), id = n("ax_cells", { kind: "flat", freq: 9, jit: 1, seed: 4 }, { uv: w }), e = n("ax_cells", { kind: "edge", freq: 9, jit: 1, seed: 4 }, { uv: w });
    n("output", MASK({ edge: 0 }), { value: add(n, mul(n, id, 0.82), mul(n, e, 0.18)) });
  }, WRAP);
  tex("fourStar", "Star with four points (thin)", n => n("output", MASK({ edge: 0.01 }), { value: max(n, remap(n, n("pt_star", { lx: 0.27, ly: 0.49, thick: 0.008, heart: 1.3 }), 0.05, 1, { curve: "lin" }), mul(n, n("ax_rays", { count: 9, width: 0.05, wrand: 0.6, inner: 0, len: 0.16, lrand: 0.7, taper: 1, soft: 0.3, flick: 0, seed: 4 }), 0.6)) }));
  tex("darkSpikes", "Dark spikes on the ground (decal)", n => {
    const a = n("ax_rays", { count: 13, width: 0.42, wrand: 0.5, inner: 0, len: 0.49, lrand: 0.45, taper: 1, soft: 0.25, flick: 0, seed: 7 }), r = radial(n), h = remap(n, r, 0.35, 0.8, { o1: 0.9 }); n("output", MASK({ edge: 0.01 }), { value: max(n, a, h) });
  });

  /* ======== constellations ======== */
  // figures run from the left to the right: drawn little by little with the dissolve map drawOrder
  const figure = (key, name, P, L) => tex(key, name, n => {
    const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), c = 0.045 / l; return n("shape", { shape: "line", size: l / 2 * (1 - 2 * c), thick: 0.0045, soft: 0.002, offX: (a[0] + b[0]) / 2, offY: (a[1] + b[1]) / 2, rot: Math.atan2(dy, dx) / RAD }); };
    const star = p => max(n, n("shape", { shape: "star", size: p[2], starRf: 0.24, soft: 0.003, offX: p[0], offY: p[1] }), n("shape", { shape: "circle", size: p[2] * 0.42, soft: 0.004, offX: p[0], offY: p[1] }));
    const lines = max(n, ...L.map(([a, b]) => seg(P[a], P[b]))), stars = max(n, ...P.map(star)); n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, mul(n, lines, 0.6), stars), 18, 0.7) });
  });
  figure("bigDipper", "Constellation: the Big Dipper", [[-0.43, 0.2, 0.05], [-0.26, 0.25, 0.04], [-0.12, 0.13, 0.045], [0.02, 0.03, 0.05], [0.09, -0.2, 0.045], [0.35, -0.22, 0.05], [0.4, 0.06, 0.06]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 6]]);
  figure("cassiopeia", "Constellation: Cassiopeia (W)", [[-0.41, 0.17, 0.05], [-0.22, -0.16, 0.055], [0.0, 0.07, 0.065], [0.21, -0.19, 0.055], [0.41, 0.14, 0.05]], [[0, 1], [1, 2], [2, 3], [3, 4]]);
  tex("drawOrder", "Draw from the left to the right (dissolve map)", n => n("output", MASK({ edge: 0 }), { value: remap(n, xy(n, "x"), 1, 0, { curve: "lin" }) }));
  tex("starMap", "Map of the sky (circle on the ground)", n => {
    const tick = n("shape", { shape: "line", size: 0.012, thick: 0.004, soft: 0.002, rot: 90 }, { uv: n("rr_repeat", { n: 32, rad: 0.45, sc: 1 }) }), mark = n("shape", { shape: "star", size: 0.036, starRf: 0.26, soft: 0.002 }, { uv: n("rr_repeat", { n: 4, rad: 0.4, sc: 1 }) }), ray = n("ax_rays", { count: 8, width: 0.16, wrand: 0, inner: 0, len: 0.33, lrand: 0, taper: 1, soft: 0.05, flick: 0, seed: 1 });
    const orb = (r, a, s) => n("shape", { shape: "circle", size: s, soft: 0.003, offX: r * Math.cos(a * RAD), offY: r * Math.sin(a * RAD) }), hole = remap(n, radial(n), 0.86, 0.8);
    const l = max(n, ring(n, 0.47, 0.005, 0.002), mul(n, ring(n, 0.34, 0.003, 0.002), 0.7), mul(n, ring(n, 0.21, 0.003, 0.002), 0.7), mul(n, tick, 0.7), mark, mul(n, mul(n, ray, hole), 0.55), orb(0.34, 25, 0.014), orb(0.34, 160, 0.01), orb(0.21, 250, 0.013), orb(0.21, 70, 0.009), orb(0.34, 290, 0.012));
    n("output", MASK({ edge: 0.01 }), { value: glow(n, l, 12, 0.55) });
  });
  tex("coneVeil", "Veil of light (for a cone: bright at the top)", n => {
    const y = xy(n, "y"), a = wn(n, "smooth", 2, 21, { warp: 0.1 }, n("uv", { tileX: 6, tileY: 1 })), v = mul(n, remap(n, y, 0, 0.9, { curve: "in", pow: 1.2 }), remap(n, y, 1, 0.85)); n("output", MASK({ edge: 0 }), { value: mul(n, v, remap(n, a, 0.3, 0.75, { o0: 0.35, o1: 1 })) });
  }, WRAP);

  /* ======== souls ======== */
  book("soulGhost", "Soul (ghost with a tail that waves, loop)", { mode: "loop", cell: 256, fps: 18 }, n => {
    const s = n("mg_soul", {}), y = xy(n, "y"), d = [s, "depth"], rim = remap(n, d, 0.42, 0.04, { curve: "in", pow: 1.4, o1: 0.62 }), top = remap(n, y, 0.35, 0.95, { o0: 0.22, o1: 0.42 }), v = mul(n, n("saturate", {}, { x: add(n, rim, top) }), n("oneminus", {}, { x: [s, "eyes"] }));
    n("output", COLOR([[0, "#02120f"], [0.2, "#0a5a50"], [0.42, "#1cb094"], [0.7, "#7af0d0"], [1, "#f0fff8"]], { edge: 0.01 }), { value: v, alpha: mul(n, s, remap(n, y, 0.0, 0.5, { o0: 0.1 })) });
  });
  tex("soulTears", "Eight tears on a ring", n => n("output", MASK({ edge: 0.01 }), { value: glow(n, n("shape", { shape: "drop", size: 0.03, tip: 3.4, soft: 0.003, rot: 180 }, { uv: n("rr_repeat", { n: 8, rad: 0.36, sc: 1 }) }), 12, 0.5) }));
  tex("soulWell", "Well of souls (dark disc, thin rings)", n => {
    const r = radial(n), edge = ring(n, 0.445, 0.006, 0.003), in2 = ring(n, 0.27, 0.004, 0.003);
    const veil = remap(n, r, 0.3, 0.12, { curve: "in", pow: 2, o1: 0.3 }), disc = remap(n, r, 0.08, 0.12), v = glow(n, max(n, mul(n, edge, 0.85), mul(n, in2, 0.5), mul(n, veil, disc)), 12, 0.5);
    n("output", COLOR([[0, "#010b0b"], [0.25, "#06362f"], [0.55, "#12a084"], [0.8, "#5af0c4"], [1, "#e8fff6"]], { edge: 0.01 }), { value: v, alpha: max(n, mul(n, disc, 0.88), v) });
  });

  /* ======== thorns ======== */
  // U = 1 at the foot of the first thorn, 0 at the tip of the last one: a dissolve from 1 to 0 makes them grow one after the other
  const thorn = (n, i, N, tip) => { const h = (i * 7 + 3) % 5 / 4, big = i % 4 === 0, s = (big ? 1.3 : 0.72 + 0.3 * h), a = i * 360 / N + (h - 0.5) * 9, at = i * 5 % N / N * 0.62;
    const c = n("mcedit", { pts: [[0, 0, 1], [0.24, 0.3, 1], [0.32, 0.62, 1], [0.12, 1, 1]].map(([x, y]) => [x * 0.9, y * 0.9, 1]), mode: "smooth", res: 10, size: 185, plane: "yz", uePlane: true, closed: false });
    const m = sweep(n, c, { profile: "tube", facing: "follow", up: "Y" }, { radius: 9.5, segs: 20, sides: 10, shape: "ramp", wStart: 1, wEnd: 0, ease: "in" });
    return move(n, n("muvxform", { ch: "0", tu: -0.36, tv: 1, ou: 1 - at, ov: 0 }, { mesh: tip ? fade(n, fade(n, m, 1, 0, 0, { curve: "sharp" }), 1, 0, 0, { curve: "sharp" }) : m }), { ux: 178 * Math.cos(a * RAD), uy: 178 * Math.sin(a * RAD), uz: -5, yaw: a + (i % 2 ? 24 : -20), roll: i % 2 ? 9 : -9, s }); };
  mesh("thornCrown", "Crown of sixteen thorns", n => all(n, Array.from({ length: 16 }, (_, i) => thorn(n, i, 16))));
  mesh("thornTips", "Tips of the sixteen thorns (light only at the tip)", n => all(n, Array.from({ length: 16 }, (_, i) => thorn(n, i, 16, true))));
  mesh("vineRing", "Ring of twisted vines", n => { const V = (ph, r, w, seed) => move(n, n("mnoise", { amount: 4, scale: 55, oct: 2, seed, mode: "normal" }, { mesh: sweep(n, n("mcedit", { pts: Array.from({ length: 24 }, (_, i) => { const a = i * 15 * RAD, q = i * 15 * RAD * 5 + ph; return [(178 + w * Math.cos(q)) * Math.cos(a) / 200, (178 + w * Math.cos(q)) * Math.sin(a) / 200, 1]; }), mode: "smooth", res: 8, size: 400, plane: "xz", uePlane: true, closed: true }), { profile: "tube", facing: "follow", up: "Z" }, { radius: r, segs: 220, sides: 10, shape: "const" }) }), { uz: r * 0.7 }); return merge(n, V(0, 7.5, 9, 3), V(3.14, 6, 10, 8), V(1.5, 3.5, 17, 5)); });
  tex("thornCracks", "Glowing cracks (seamless)", n => {
    const w = n("warp", { strength: 0.06, wscale: 4, evolve: 0, seed: 2 }), c = n("ax_cells", { kind: "crack", freq: 5, thick: 0.025, soft: 0.05, jit: 1, seed: 6 }, { uv: w }); n("output", COLOR([[0, "#000000"], [0.5, "#2a8a0c"], [1, "#a8ff4a"]], { edge: 0 }), { value: mul(n, c, remap(n, wn(n, "smooth", 3, 14), 0.5, 0.72)), alpha: k(n, 1) });
  }, WRAP);
  tex("rootGround", "Roots on the ground (dark, glowing cracks)", n => {
    const w = n("warp", { strength: 0.07, wscale: 5, evolve: 0, seed: 5 }), r = radial(n), nz = wn(n, "ridged", 4, 11, { warp: 0.8 }), roots = n("ax_rays", { count: 26, width: 0.5, wrand: 0.7, inner: 0.27, len: 0.2, lrand: 0.7, taper: 1, soft: 0.3, flick: 0, seed: 8 }, { uv: w }), band = remap(n, r, 0.02, 0.5, { curve: "bump" }), cr = mul(n, mul(n, n("ax_cells", { kind: "crack", freq: 9, thick: 0.02, soft: 0.05, jit: 1, seed: 5 }, { uv: w }), remap(n, nz, 0.45, 0.75)), mul(n, remap(n, band, 0.35, 0.95), 0.85));
    n("output", COLOR([[0, "#070a04"], [0.35, "#16280c"], [0.65, "#3aa01c"], [0.85, "#8cf040"], [1, "#f0ffc0"]], { edge: 0.01 }), { value: glow(n, cr, 10, 0.5), alpha: max(n, roots, mul(n, band, 0.8)) });
  });

  /* ======== holy verdict ======== */
  // eight big swords on a cone, every point looks at the ground in the center: scaled down, they plunge
  mesh("swordCrown", "Crown of eight swords (they look at the center)", n => {
    const blade = gem(n, [[0, 0], [1, 0.2], [0.82, 0.95], [0, 1]], 13, 150, 4, 0, { usx: 0.3 }), guard = gem(n, [[0, 0], [1, 0.5], [0, 1]], 8, 62, 4, 0, { uy: -31, uz: 150, roll: 90, usx: 0.7 }), grip = gem(n, [[0.6, 0], [0.7, 0.72], [1.7, 0.86], [0, 1]], 4, 46, 6, 0, { uz: 150 }), s = merge(n, blade, guard, grip);
    return all(n, Array.from({ length: 8 }, (_, i) => move(n, move(n, s, { uz: 210, s: 1.2 }), { pitch: -50, yaw: i * 45 + 22 }))); });
  mesh("plungeTrails", "Trails of eight swords (toward the center)", n => { const c = n("mcline", { ux0: 0, uy0: 0, uz0: 420, ux1: 0, uy1: 0, uz1: 10, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", up: "X", width: 26, segs: 8, wsegs: 2, shape: "ramp", wStart: 1, wEnd: 0.3, ease: "lin", roll }), s = merge(n, S(0), S(90)); return all(n, Array.from({ length: 8 }, (_, i) => move(n, s, { pitch: -50, yaw: i * 45 + 22 }))); });
  tex("beamSoft", "Soft line (along U, both ends fade)", n => { const x = xy(n, "x"), d = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }); n("output", MASK({ edge: 0 }), { value: mul(n, add(n, remap(n, d, 0.5, 0, { curve: "in", pow: 2.4, o1: 0.45 }), remap(n, d, 0.12, 0.04, { o1: 0.55 })), remap(n, x, 0, 1, { curve: "bump" })) }); });
  tex("holyRays", "Holy rays (white and gold, from above)", n => {
    const R = (count, width, len, seed, lr) => n("ax_rays", { count, width, wrand: 0.55, inner: 0, len, lrand: lr, taper: 1, soft: 0.25, flick: 0, seed }), r = radial(n), a = R(18, 0.62, 0.49, 3, 0.4), b = R(34, 0.45, 0.38, 9, 0.5), v = add(n, mul(n, max(n, a, mul(n, b, 0.7)), remap(n, r, 0, 0.9, { o0: 0.28, o1: 0.8 })), remap(n, r, 0.72, 1, { o1: 0.6 }));
    n("output", COLOR([[0, "#e09a30"], [0.25, "#ffcb62"], [0.5, "#ffe6a0"], [0.78, "#fff8dc"], [1, "#ffffff"]], { edge: 0.01 }), { value: v, alpha: max(n, remap(n, a, 0.02, 0.3), remap(n, b, 0.02, 0.3), remap(n, r, 0.55, 0.8)) });
  });
  tex("fromCenter", "Eaten from the center (dissolve map)", n => n("output", MASK({ edge: 0 }), { value: add(n, remap(n, radial(n), 1, 0, { curve: "lin", o1: 0.85 }), mul(n, wn(n, "smooth", 5, 4), 0.15)) }));
  tex("raysUp", "Rays that stand up (white and gold)", n => {
    const a = n("ax_rays", { count: 26, width: 0.5, wrand: 0.6, inner: 0, len: 0.9, lrand: 0.55, taper: 1, soft: 0.35, flick: 0, seed: 12, cx: 0, cy: -0.42 }), y = xy(n, "y"), g = remap(n, y, 0.03, 0.12); n("output", MASK({ edge: 0.02 }), { value: mul(n, a, g) });
  });
  tex("holyMark", "Holy mark (burning cross on dark ground)", n => {
    const r = radial(n), c = n("pt_star", { lx: 0.46, ly: 0.46, thick: 0.02, heart: 0.4 }), d = n("shape", { shape: "star", size: 0.2, starRf: 0.3, soft: 0.004, rot: 45 }), w = wn(n, "smooth", 4, 8), burn = remap(n, add(n, r, mul(n, sub(n, w, k(n, 0.5)), k(n, 0.5))), 0.08, 0.5), v = glow(n, max(n, remap(n, c, 0.08, 0.4), mul(n, sub(n, d, mul(n, n("shape", { shape: "star", size: 0.17, starRf: 0.3, soft: 0.004, rot: 45 }), 1)), 0.8), mul(n, ring(n, 0.36, 0.006, 0.003), 0.7)), 12, 0.6);
    n("output", COLOR([[0, "#140c04"], [0.3, "#5a3408"], [0.6, "#e8a020"], [0.8, "#ffe08a"], [1, "#fffce8"]], { edge: 0.01 }), { value: v, alpha: max(n, mul(n, burn, 0.8), v) });
  });
  tex("sealedOrb", "Sealed orb (dark heart, thick rim of light)", n => {
    const r = radial(n), b = wn(n, "smooth", 4, 5), disc = remap(n, r, 0.22, 0.25), rim = remap(n, add(n, r, mul(n, sub(n, b, k(n, 0.5)), k(n, 0.16))), 0.56, 0.3, { curve: "in", pow: 1.5 }), halo = remap(n, r, 0, 0.25, { curve: "in", pow: 2.4, o1: 0.5 }), hi = n("shape", { shape: "circle", size: 0.07, soft: 0.06, offX: -0.11, offY: 0.15 });
    n("output", COLOR([[0, "#000000"], [0.12, "#0a0408"], [0.45, "#808080"], [0.8, "#d8d8d8"], [1, "#ffffff"]], { edge: 0.01 }), { value: max(n, mul(n, rim, disc), mul(n, halo, n("oneminus", {}, { x: disc })), mul(n, hi, 0.55)), alpha: max(n, disc, halo) });
  });

  /* ======== void circle ======== */
  tex("voidDisc", "Void disc (clean rim, dark heart)", n => {
    const r = radial(n), tooth = n("ax_rays", { count: 36, width: 0.75, wrand: 0.3, inner: 0.425, len: 0.06, lrand: 0.6, taper: 1, soft: 0.2, flick: 0, seed: 3 }), rim = ring(n, 0.428, 0.007, 0.003), in2 = remap(n, r, 0.42, 0.145, { curve: "in", pow: 2, o1: 0.5 }), disc = remap(n, r, 0.135, 0.15), v = max(n, mul(n, in2, disc), mul(n, rim, 0.82), mul(n, tooth, 0.4));
    n("output", COLOR([[0, "#07010f"], [0.2, "#220440"], [0.45, "#6a0ea8"], [0.72, "#c23cff"], [1, "#fbe0ff"]], { edge: 0.01 }), { value: glow(n, v, 9, 0.4), alpha: max(n, mul(n, disc, 0.96), rim, tooth) });
  });
  // rolled up around the center: the top of the picture is the center, its bottom is the border
  tex("spiralArms", "Spiral arms (seamless, for Around the center)", n => {
    const x = xy(n, "x"), u = n("append", {}, { x, y: k(n, 0.5) }), a = n("pt_bars", { count: 5, width: 0.42, wrand: 0.3, soft: 0.8, seed: 6 }, { uv: u }), b = n("pt_bars", { count: 13, width: 0.3, wrand: 0.7, soft: 1, seed: 2 }, { uv: u }), nz = wn(n, "smooth", 3, 8);
    n("output", MASK({ edge: 0 }), { value: mul(n, max(n, a, mul(n, b, 0.45)), remap(n, nz, 0.25, 0.7, { o0: 0.45 })) });
  }, WRAP);
  tex("armsMask", "Disc with a dark eye (mask for spiral arms)", n => { const r = radial(n); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, r, 0.02, 0.4), remap(n, r, 0.95, 0.78)) }); });
  const T0 = { ux: -120, uz: -387 }, tether = n => arc(n, 512, 114.2, 65.8, { plane: "yz" });
  mesh("tetherCards", "Tether (curved, two crossed ribbons along X)", n => { const S = roll => sweep(n, tether(n), RIB, { align: "center", up: "Y", width: 46, segs: 48, wsegs: 2, shape: "const", roll }); return move(n, merge(n, S(0), S(90)), T0); });
  tex("tetherLight", "Light of a tether (tiles in U)", n => {
    const w = n("warp", { strength: 0.03, wscale: 3, evolve: 0, seed: 2 }), y = xy(n, "y", w), d = n("abs", {}, { x: sub(n, y, k(n, 0.5)) }), nz = wn(n, "smooth", 2, 6, null, n("uv", { tileX: 2, tileY: 1 })), wd = remap(n, nz, 0.25, 0.75, { o0: 0.05, o1: 0.13 }); n("output", MASK({ edge: 0 }), { value: add(n, remap(n, sub(n, d, wd), 0.02, -0.02, { o1: 0.62 }), remap(n, n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), 0.48, 0, { curve: "in", pow: 2.2, o1: 0.42 })) });
  }, WRAP);
  tex("tetherThread", "Dark thread around a tether (tiles in U)", n => {
    const L = (seed, off) => n("pt_strokes", { count: 3, pairs: false, len: 0.8, lrand: 0.1, thick: 0.02, bend: 0.26, waves: 9, low: 0.45, high: 0.55, glow: 0, dots: 0, seed }); n("output", MASK({ edge: 0 }), { value: remap(n, max(n, L(3), L(8)), 0.2, 0.6) });
  }, WRAP);
  /* ======== meshes and small textures ======== */
  tex("crossFlare", "Cross flare (four equal arms, wide heart)", n => n("output", MASK({ edge: 0.01 }), { value: remap(n, n("pt_star", { lx: 0.48, ly: 0.48, thick: 0.03, heart: 1.5 }), 0.05, 0.9, { curve: "lin" }) }));
  // three long blades that leave the center: the effect uses it three times, turned
  mesh("bladeBurst", "Three blades bursting out", n => all(n, [[0, 275, 30, 19], [118, 210, 56, 16], [243, 245, 44, 18]].map(([a, h, lean, r]) => gem(n, [[0, 0], [0.75, 0.1], [1, 0.3], [0.62, 0.72], [0, 1]], r, h, 4, 0, { usx: 0.42, ux: 16 * Math.cos(a * RAD), uy: 16 * Math.sin(a * RAD), uz: -6, pitch: -lean, yaw: a }))));
  mesh("bladeShard", "Shard of a blade (flat gem)", n => gem(n, [[0, 0], [1, 0.35], [0.7, 0.7], [0, 1]], 13, 52, 4, 0, { uz: -26, usx: 0.4 }));
  mesh("skyCone", "Cone of light (open, narrow at the top)", n => cyl(n, 135, 26, 400, { seg: 64, hseg: 8 }));
  tex("plainWhite", "White (plain)", n => n("output", MASK({ edge: 0 }), { value: k(n, 1) }));
  tex("softDot", "Dot (clean border)", n => n("output", MASK({ edge: 0.01 }), { value: n("shape", { shape: "circle", size: 0.42, soft: 0.05 }) }));
  tex("voidHeart", "Void heart (black ball, violet rim)", n => {
    const r = radial(n), tw = n("ax_twirl", { rad: 0.5, in_amt: 0.5 }), nz = wn(n, "ridged", 3, 6, null, tw), disc = remap(n, r, 0.3, 0.33), rim = remap(n, add(n, r, mul(n, sub(n, nz, k(n, 0.5)), k(n, 0.14))), 0.5, 0.3, { curve: "in", pow: 1.6 }), out = mul(n, remap(n, r, 0.02, 0.33, { curve: "in", pow: 1.8, o1: 0.7 }), remap(n, nz, 0.3, 0.8, { o0: 0.4 }));
    n("output", COLOR([[0, "#030006"], [0.25, "#2a0660"], [0.55, "#8a1ee8"], [0.8, "#e06aff"], [1, "#ffe8ff"]], { edge: 0.01 }), { value: max(n, mul(n, rim, disc), mul(n, out, n("oneminus", {}, { x: disc }))), alpha: max(n, disc, out) });
  });
})();
