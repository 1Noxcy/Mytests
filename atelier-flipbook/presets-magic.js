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
  /* ======== second batch: healing, giant sword, ink dash, spirit orb, cursed ground, frozen tomb ======== */
  if (AF.registerTextureGlsl && AF.registerTextureNodes) {
    AF.registerTextureGlsl(`
/* Leaf: A = length, width, belly, bend ; B = veins, vein thickness. The foot is at the bottom, the tip at the top. Returns (depth: 1 on the middle line, 0 on the border ; veins) */
vec2 mg_leaf(vec2 uv, vec4 A, vec2 B){ float L=max(A.x,0.01), y=(uv.y-0.5)/L+0.5, c=clamp(y,0.,1.), k=log(0.5)/log(clamp(A.z,0.05,0.95)), w=max(A.y*0.5*pow(max(sin(3.14159265*pow(c,k)),0.),0.85),1e-4);
  float x=uv.x-0.5-A.w*L*(c-0.5)*(c-0.5)*2.+A.w*L*0.25, ax=abs(x), q=ax/w, th=max(B.y,1e-4); float d=(y<0.||y>1.)?-1.:1.-q;
  float s=abs(fract((c-0.32*q*A.y/L)*B.x)-0.5)*2., rib=mg_ss(th*(1.15-c),th*(1.15-c)*0.4,ax), v=B.x<0.5?0.:mg_ss(1.-th*B.x*2.6/L*(1.-0.6*q),1.,s)*mg_ss(0.95,0.6,q)*mg_ss(0.03,0.12,c)*mg_ss(0.97,0.85,c); return vec2(d,max(rib,0.7*v)*step(0.,d)); }
`);
    AF.registerTextureNodes(H => { const { R } = H; return {
      mg_leaf: { title: "Leaf (petal, feather)", cat: "gen", kw: "leaf petal flower feather nature heal plant veins feuille pétale plume nature soin fleur",
        desc: "A leaf that points up: a thin foot, a round belly, a sharp tip, one line in the middle and side veins. Put a Radial Repeat before it for a flower or a crown of leaves. Depth goes from 1 in the middle to 0 on the border.",
        inputs: [{ n: "uv", t: "v", label: "UV", def: "vUv" }], outputs: [{ n: "out", t: "f", label: "Mask" }, { n: "depth", t: "f", label: "Depth" }, { n: "veins", t: "f", label: "Veins" }],
        params: [R("len", "Length", 0.02, 1, 0.005, 0.8, "Length of the leaf, as a part of the picture."), R("wid", "Width", 0.01, 0.9, 0.005, 0.34, "Width at the belly."), R("belly", "Belly", 0.1, 0.9, 0.01, 0.4, "Where the leaf is the widest: 0.2 = near the foot, 0.8 = near the tip."), R("bend", "Bend", -1, 1, 0.01, 0, "Curves the leaf to one side."),
          R("veins", "Side veins", 0, 20, 1, 7, "How many pairs of veins. 0 = only the middle line."), R("vth", "Vein thickness", 0.001, 0.05, 0.001, 0.01, "Thickness of the lines.")],
        code: c => { const v = (...a) => `vec${a.length}(${a.map(q => c.p(q)).join(",")})`, e = `mg_leaf(${c.in("uv")}, ${v("len", "wid", "belly", "bend")}, ${v("veins", "vth")})`; return { out: `mg_ss(0.,0.06,${e}.x)`, depth: `clamp(${e}.x,0.,1.)`, veins: `(${e}.y)` }; } } }; });
    Object.assign(AF.nodeGuide, { mg_leaf: "A flower on the ground for a heal: Radial Repeat (8 copies) → Leaf → Output. A single leaf is a good particle for wind, nature or poison. With Side veins 0 and a small width, it is a feather or a blade of grass." });
  }
  const one = (n, x) => n("oneminus", {}, { x }), off = (n, x, c) => n("abs", {}, { x: sub(n, x, k(n, c)) }), rep = (n, c, rad, rot, sc) => n("rr_repeat", { n: c, rad, sc: sc || 1 }, rot ? { uv: n("rotator", { turns: 0, angle: rot }) } : {});
  // for "Dissolve at birth 1, at death 0": what is bright here appears first
  tex("growOut", "Grow from the center (dissolve map)", n => n("output", MASK({ edge: 0 }), { value: add(n, remap(n, radial(n), 0, 1, { curve: "lin", o1: 0.78 }), mul(n, wn(n, "smooth", 6, 9), 0.22)) }));

  /* ---- healing ---- */
  const LEAF = [[0, "#03180e"], [0.25, "#0a4a26"], [0.5, "#22a84a"], [0.7, "#8ee25a"], [0.86, "#ffe07a"], [1, "#fff6cc"]];
  const leafLook = (n, l) => max(n, remap(n, [l, "depth"], 0.02, 0.2, { curve: "bump", o1: 0.85 }), mul(n, [l, "veins"], 0.62), mul(n, remap(n, [l, "depth"], 0, 0.9, { o0: 0.46, o1: 0.2 }), l));
  tex("healFlower", "Flower of leaves (healing circle)", n => {
    const L1 = n("mg_leaf", { len: 0.27, wid: 0.115, belly: 0.55, veins: 7, vth: 0.003 }, { uv: rep(n, 8, 0.205) }), L2 = n("mg_leaf", { len: 0.2, wid: 0.09, belly: 0.6, veins: 0, vth: 0.003 }, { uv: rep(n, 8, 0.24, 22.5) }), L3 = n("mg_leaf", { len: 0.085, wid: 0.034, belly: 0.42, bend: 0.5, veins: 0, vth: 0.0025 }, { uv: n("rotator", { turns: 0, angle: 62 }, { uv: rep(n, 28, 0.44) }) }), L4 = n("mg_leaf", { len: 0.085, wid: 0.05, belly: 0.5, veins: 0, vth: 0.002 }, { uv: rep(n, 8, 0.06, 22.5) });
    const back = mul(n, mul(n, leafLook(n, L2), 0.72), one(n, L1)), vine = ring(n, 0.425, 0.004, 0.002), line = mul(n, ring(n, 0.36, 0.0025, 0.002), 0.55), dots = n("shape", { shape: "circle", size: 0.008, soft: 0.002 }, { uv: rep(n, 8, 0.375, 22.5) }), r = radial(n);
    const v = max(n, leafLook(n, L1), back, leafLook(n, L3), leafLook(n, L4), mul(n, vine, 0.75), line, dots), a = max(n, max(n, L1, L2, L3, L4), vine, line, dots, mul(n, remap(n, r, 0.12, 0.4), 0.45));
    n("output", COLOR(LEAF, { edge: 0.01 }), { value: glow(n, v, 8, 0.35), alpha: a });
  });
  tex("leafCard", "Leaf (points to the right, for a ribbon)", n => {
    const l = n("mg_leaf", { len: 0.97, wid: 0.92, belly: 0.5, veins: 8, vth: 0.016 }, { uv: n("rotator", { turns: 0, angle: 90 }) }); n("output", COLOR(LEAF, { edge: 0 }), { value: add(n, leafLook(n, l), remap(n, xy(n, "x"), 0.3, 1, { o1: 0.46 })), alpha: mul(n, l, remap(n, xy(n, "x"), 0, 0.3, { o0: 0.1 })) });
  });
  tex("leafBit", "Small leaf (one particle)", n => { const l = n("mg_leaf", { len: 0.9, wid: 0.36, belly: 0.42, bend: 0.35, veins: 0, vth: 0.02 }); n("output", COLOR(LEAF, { edge: 0.01 }), { value: add(n, k(n, 0.25), mul(n, leafLook(n, l), 0.7)), alpha: l }); });
  tex("boldPlus", "Healing cross (thick, drawn border)", n => {
    const S = (size, thick) => n("ms_shape", { kind: "cross", size, thick, round: 0.35, soft: 0.006 }), o = S(0.4, 0.145), i = S(0.34, 0.085), h = remap(n, radial(n), 0, 0.9, { curve: "in", pow: 2.5, o1: 0.35 });
    n("output", COLOR([[0, "#04301a"], [0.3, "#0c8a44"], [0.55, "#36e07c"], [0.78, "#e4ffa0"], [1, "#fffff0"]], { edge: 0.01 }), { value: max(n, mul(n, o, 0.42), mul(n, i, remap(n, xy(n, "y"), 0.15, 0.8, { o0: 0.7, o1: 1 })), h), alpha: max(n, o, h) });
  });
  tex("ribbonHead", "Ribbon of light (pointed tail, head on the right)", n => {
    const x = xy(n, "x"), y = off(n, xy(n, "y"), 0.5), w = mul(n, remap(n, x, 0.02, 0.9, { curve: "in", pow: 0.8 }), remap(n, x, 1, 0.9)), q = n("div", {}, { a: y, b: add(n, mul(n, w, 0.48), k(n, 0.002)) }), body = remap(n, q, 1, 0.1, { curve: "in", pow: 1.3 }), core = remap(n, q, 0.4, 0.12), z = wn(n, "smooth", 2, 5, { warp: 0.2 }, n("uv", { tileX: 1, tileY: 5 }));
    n("output", MASK({ edge: 0 }), { value: mul(n, add(n, mul(n, mul(n, body, 0.55), remap(n, z, 0.25, 0.7, { o0: 0.45 })), mul(n, core, 0.5)), remap(n, x, 0, 0.55)) });
  });
  tex("pulseBand", "Band of a pulse (line at the top, threads under it, tiles in U)", n => {
    const y = xy(n, "y"), s = n("pt_bars", { count: 22, width: 0.5, wrand: 0.8, soft: 1, seed: 4 }), line = remap(n, off(n, y, 0.86), 0.13, 0, { curve: "in", pow: 1.8 }), veil = mul(n, remap(n, y, 0, 0.9, { curve: "in", pow: 1.8 }), remap(n, y, 0.97, 0.88)); n("output", MASK({ edge: 0 }), { value: max(n, line, mul(n, veil, add(n, k(n, 0.22), mul(n, s, 0.4)))) });
  }, WRAP);
  const upCurve = (n, P, size) => n("mcedit", { pts: P.map(([x, y]) => [x * 2 / size, y * 2 / size, 1]), mode: "smooth", res: 10, size, plane: "yz", uePlane: true, closed: false });
  mesh("leafCrown", "Crown of leaves (two rows that open)", n => all(n, Array.from({ length: 14 }, (_, i) => { const big = i % 2 === 0; return move(n, sweep(n, upCurve(n, big ? [[62, 0], [88, 18], [108, 48], [116, 84], [110, 112]] : [[56, 0], [72, 22], [80, 48], [78, 74]], 300), RIB, { align: "center", up: "Y", roll: 90, width: big ? 46 : 32, segs: 16, wsegs: 4, shape: "const" }), { yaw: i * 360 / 14 }); })));
  mesh("healSpiral", "Two ribbons that rise around a body", n => { const S = (ua0, r0, r1, w) => sweep(n, n("mcspiral", { turns: 1.55, r0, r1, h: 225, res: 64, dir: "ccw", ua0 }), RIB, { align: "center", width: w, segs: 160, wsegs: 2, shape: "taper", wStart: 0.2, wEnd: 0, taperLen: 0.22, ease: "out", roll: 90 }); return merge(n, S(0, 84, 46, 34), S(180, 84, 46, 34)); });
  mesh("pulseRing", "Short open cylinder (pulse)", n => cyl(n, 64, 66, 58, { seg: 96, hseg: 4 }));

  /* ---- giant sword: the blade is a flat gem with 4 sides, U = 0.5 is the ridge in front, U = 0.25 and 0.75 the edges ---- */
  tex("steelShade", "Shading of steel (light side, dark side, for MatCap)", n => {
    const l = add(n, remap(n, xy(n, "x"), 0.68, 0.32, { curve: "lin", o1: 0.72 }), remap(n, xy(n, "y"), 0.3, 1, { curve: "lin", o1: 0.32 })); n("output", COLOR([[0, "#16162a"], [0.22, "#34385a"], [0.42, "#70748e"], [0.6, "#c0b8a8"], [0.8, "#f4e8cc"], [1, "#fffdf6"]], { edge: 0 }), { value: l, alpha: k(n, 1) });
  });
  tex("royalGold", "Shading of dark gold (for MatCap)", n => {
    const l = add(n, remap(n, xy(n, "x"), 0.9, 0.1, { curve: "lin", o1: 0.5 }), remap(n, xy(n, "y"), 0.1, 0.95, { curve: "lin", o1: 0.5 })), s = n("shape", { shape: "circle", size: 0.1, soft: 0.1, offX: -0.14, offY: 0.18 }); n("output", COLOR([[0, "#2a0c02"], [0.3, "#6a2c06"], [0.5, "#b8660c"], [0.68, "#f0a820"], [0.85, "#ffdc70"], [1, "#fffbe0"]], { edge: 0 }), { value: add(n, l, mul(n, s, 0.4)), alpha: k(n, 1) });
  });
  tex("swordRune", "Light inside a blade (groove, runes, edges)", n => {
    const u = xy(n, "x"), y = xy(n, "y"), f = off(n, n("frac", {}, { x: mul(n, u, k(n, 2)) }), 0.0), a = n("min", {}, { a: f, b: sub(n, k(n, 1), f) }), e = off(n, n("frac", {}, { x: mul(n, u, k(n, 2)) }), 0.5), groove = remap(n, a, 0.075, 0.05), in1 = remap(n, a, 0.045, 0.03), id = n("ax_cells", { kind: "flat", freq: 12, jit: 0, seed: 7 }, { uv: n("uv", { tileX: 4, tileY: 1 }) }), runes = mul(n, in1, remap(n, id, 0.42, 0.46)), lineG = mul(n, sub(n, groove, in1), 0.75), edge = remap(n, e, 0.07, 0.02, { o1: 0.8 }), len = mul(n, remap(n, y, 0.06, 0.2), remap(n, y, 0.97, 0.9));
    n("output", COLOR([[0, "#000000"], [0.4, "#b84a04"], [0.75, "#ffc040"], [1, "#fff6c8"]], { edge: 0 }), { value: max(n, mul(n, max(n, runes, lineG), len), edge, mul(n, remap(n, a, 0.22, 0.03, { curve: "in", pow: 2, o1: 0.32 }), len)), alpha: k(n, 1) });
  });
  tex("topDown", "Eaten from one end (dissolve map: V, with flakes)", n => n("output", MASK({ edge: 0 }), { value: add(n, remap(n, xy(n, "y"), 1, 0, { curve: "lin", o1: 0.72 }), mul(n, wn(n, "ridged", 5, 3, null, n("uv", { tileX: 1, tileY: 2 })), 0.28)) }));
  tex("fallStreaks", "Streaks of a fall (still, sharp at the foot)", n => {
    const y = xy(n, "y"), s = n("pt_bars", { count: 15, width: 0.4, wrand: 0.9, soft: 1, seed: 9 }), side = remap(n, off(n, xy(n, "x"), 0.5), 0.48, 0.05, { curve: "in", pow: 1.3 }); n("output", MASK({ edge: 0 }), { value: mul(n, mul(n, s, side), mul(n, remap(n, y, 1, 0.1, { curve: "in", pow: 1.6 }), remap(n, y, 0, 0.05))) });
  });
  mesh("royalBlade", "Giant sword, blade (point on the ground)", n => gem(n, [[0, 0], [0.62, 0.13], [0.86, 0.3], [0.78, 0.86], [1, 0.93], [0.7, 1]], 33, 345, 4, 0, { usx: 0.34, uz: -34 }));
  mesh("royalHilt", "Giant sword, golden guard and grip", n => {
    const horn = s => move(n, sweep(n, n("mcedit", { pts: [[0, 0], [34, 6], [66, 2], [90, -18], [98, -46]].map(([x, y]) => [x * s / 100, y / 100, 1]), mode: "smooth", res: 12, size: 200, plane: "xy", uePlane: true, closed: false }), { profile: "tube", facing: "follow", up: "X" }, { radius: 15, segs: 28, sides: 10, shape: "ramp", wStart: 1, wEnd: 0, ease: "in" }), { usx: 0.62, uz: 312 });
    const heart = gem(n, [[0, 0], [1, 0.5], [0, 1]], 27, 66, 6, 0, { uz: 280, usx: 0.62 }), grip = n("mrevolve", { sides: 12, shade: "smooth", sweep: 360, turn: 0 }, { curve: upCurve(n, [[8, 330], [10, 345], [7.5, 358], [10, 371], [7.5, 384], [10, 397], [8, 410]], 1000) }), pommel = gem(n, [[0.4, 0], [1, 0.45], [0, 1]], 17, 40, 6, 0, { uz: 404 });
    return merge(n, merge(n, horn(1), horn(-1)), heart, grip, pommel);
  });

  /* ---- ink dash: the color comes from the layer (Color at birth), white strokes here ---- */
  const WHITE = [[0, "#ffffff"], [1, "#ffffff"]], ink = (n, a) => n("output", COLOR(WHITE, { edge: 0 }), { value: k(n, 1), alpha: a });
  tex("dashStroke", "Brush stroke of a dash (loaded head on the right, dry tail)", n => ink(n, n("ik_brush", { len: 0.95, wid: 0.6, angle: 180, hairs: 44, dry: 0.86, edge: 0.75, spat: 0.18, t0: 0.85, t1: 0.7, wob: 0.6, seed: 14 })));
  tex("dashThin", "Thin brush stroke (dry, both ends pointed)", n => ink(n, n("ik_brush", { len: 0.95, wid: 0.36, angle: 180, hairs: 12, dry: 0.5, edge: 0.4, spat: 0, t0: 0.6, t1: 0.7, wob: 0.8, seed: 5 })));
  tex("dashWash", "Wet wash behind a stroke (pale ink)", n => {
    const b = n("ik_brush", { len: 0.9, wid: 0.6, angle: 180, hairs: 9, dry: 0.3, edge: 0.6, spat: 0, t0: 0.5, t1: 0.5, wob: 0.8, seed: 21 }), z = wn(n, "smooth", 3, 6, null, n("uv", { tileX: 1, tileY: 2 })); ink(n, mul(n, n("ik_bleed", { radius: 26, amt: 0.8, fib: 0.7, wash: 0.5, rim: 0.4, seed: 2 }, { x: b }), remap(n, z, 0.2, 0.75, { o0: 0.35 })));
  });
  tex("dashDraw", "Draw a stroke (dissolve map: the front is made of hairs)", n => n("output", MASK({ edge: 0 }), { value: add(n, remap(n, xy(n, "x"), 1, 0, { curve: "lin", o1: 0.76 }), mul(n, wn(n, "smooth", 3, 27, { warp: 0.2 }, n("uv", { tileX: 1, tileY: 8 })), 0.24)) }));
  tex("inkEaten", "Ink that dries (dissolve map: long hairs)", n => n("output", MASK({ edge: 0 }), { value: add(n, mul(n, remap(n, wn(n, "smooth", 3, 12, { warp: 0.3 }, n("uv", { tileX: 1, tileY: 9 })), 0.2, 0.8), 0.7), mul(n, wn(n, "ridged", 5, 3), 0.3)) }), WRAP);
  tex("inkCrown", "Burst of ink (needles and drops)", n => ink(n, n("ik_splat", { size: 0.13, wob: 0.9, lobes: 7, needles: 34, nlen: 1.7, nwid: 1.3, drops: 0.5, dsize: 0.8, reach: 0.47, el: 1.6, bleed: 0, wash: 0, rough: 0.4, seed: 9 })));
  book("inkSpots", "Ink spots atlas 2×2 (each one different)", { cols: 2, rows: 2, cell: 512, fps: 8, vary: true, stillT: 0.5 }, n => ink(n, n("ik_splat", { size: 0.15, wob: 0.7, needles: 14, nlen: 0.9, drops: 0.45, reach: 0.42, el: 0.8, bleed: 0, wash: 0, seed: 3 })));
  tex("inkDrop", "Ink drop (stretched, head at the top)", n => ink(n, n("shape", { shape: "drop", size: 0.17, tip: 3.8, soft: 0.02, offY: 0.27, rot: 180 })));
  const dashCurve = (n, L, z) => upCurve(n, [[-L, -z], [-L * 0.45, z * 0.4], [L * 0.2, z * 0.7], [L, -z * 0.6]], 1000);
  mesh("dashFold", "Folded strip along X (never seen from its edge)", n => { const S = roll => sweep(n, dashCurve(n, 290, 14), RIB, { align: "center", up: "Z", width: 185, segs: 40, wsegs: 2, shape: "const", roll }); return merge(n, S(68), S(112)); });
  mesh("dashLine", "Thin strip along X (crosses a stroke)", n => { const c = upCurve(n, [[-300, -34], [-120, 22], [60, 30], [215, -8], [330, -20]], 1000), S = roll => sweep(n, c, RIB, { align: "center", up: "Z", width: 34, segs: 48, wsegs: 2, shape: "const", roll }); return merge(n, S(68), S(112)); });
  mesh("dashNeedles", "Seven speed lines along X (pointed)", n => all(n, [[-20, 72, 250, 4.6, 0], [40, -62, 210, 4, 30], [-70, -34, 180, 3, -40], [70, 44, 200, 2.6, 50], [-60, 104, 140, 1.8, -20], [120, -92, 120, 2, 10], [-130, 56, 130, 2.2, 25]].map(([x, z, L, r, y]) => move(n, sweep(n, dashCurve(n, L, 5), { profile: "tube", facing: "follow", up: "Z" }, { radius: r, segs: 32, sides: 8, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out" }), { ux: x, uy: y, uz: z }))));

  /* ---- spirit orb ---- */
  tex("soulBall", "Soul ball (bright heart, dark swirl, clear rim)", n => {
    const r = radial(n), tw = n("ax_twirl", { rad: 0.36, in_amt: 0.9 }), z = wn(n, "ridged", 3, 6, { warp: 0.3 }, tw), disc = remap(n, r, 0.24, 0.265), rim = remap(n, r, 0.5, 0.26, { curve: "in", pow: 2.2, o1: 0.78 }), sw = mul(n, remap(n, z, 0.45, 0.95), 0.55), core = remap(n, add(n, r, mul(n, sub(n, z, k(n, 0.5)), k(n, 0.12))), 0.66, 0.9), halo = remap(n, r, 0, 0.26, { curve: "in", pow: 2.6, o1: 0.42 });
    n("output", COLOR([[0, "#030a30"], [0.22, "#0b2596"], [0.45, "#1a6ae8"], [0.68, "#58d2ff"], [0.86, "#c8f8ff"], [1, "#ffffff"]], { edge: 0.01 }), { value: max(n, mul(n, max(n, rim, sw, core), disc), mul(n, halo, one(n, disc))), alpha: max(n, mul(n, disc, 0.96), halo) });
  });
  tex("silkTail", "Silk of a tail (threads along U, soft borders, tiles in U)", n => {
    const a = wn(n, "smooth", 2, 14, { warp: 0.25 }, n("uv", { tileX: 1, tileY: 6 })), y = off(n, xy(n, "y"), 0.5), b = wn(n, "smooth", 3, 4), s = remap(n, add(n, y, mul(n, sub(n, b, k(n, 0.5)), k(n, 0.2))), 0.46, 0.12), line = remap(n, y, 0.09, 0.02, { o1: 0.45 }); n("output", MASK({ edge: 0 }), { value: mul(n, s, add(n, remap(n, a, 0.3, 0.7, { o0: 0.2, o1: 0.85 }), line)) });
  }, WRAP);
  tex("tailFade", "Fade along U (mask: full at U = 0, thin at U = 1)", n => n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, xy(n, "x"), 1, 0.15, { curve: "in", pow: 1.4 }), remap(n, xy(n, "x"), 0, 0.05)) }));
  // every tail leaves the orb, opens, then closes on the way: one S curve, turned around X
  mesh("foxTails", "Five curved tails along −X (thin tips)", n => all(n, [[0, 1, 66, 400], [74, 0.8, 50, 330], [140, 1.15, 60, 440], [214, 0.8, 46, 300], [290, 1, 58, 380]].map(([a, h, w, L]) => move(n, sweep(n, upCurve(n, [[12, 0], [-L * 0.14, 25 * h], [-L * 0.36, 40 * h], [-L * 0.6, 16 * h], [-L * 0.82, 20 * h], [-L, 44 * h]], 1000), RIB, { align: "center", up: "Y", width: w, segs: 64, wsegs: 3, shape: "taper", wStart: 0.3, wEnd: 0, taperLen: 0.5, ease: "out", roll: 52, twist: 0.12 }), { roll: a }))));
  tex("soulSpikes", "Spikes of a soul (long, thin, curved ring)", n => { const w = n("ax_twirl", { rad: 0.5, in_amt: 0.12 }), a = n("ax_rays", { count: 15, width: 0.24, wrand: 0.6, inner: 0.1, len: 0.38, lrand: 0.6, taper: 1, soft: 0.35, flick: 0, seed: 5 }, { uv: w }); n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, a, mul(n, ring(n, 0.2, 0.006, 0.004), 0.7)), 10, 0.4) }); });

  /* ---- cursed ground ---- */
  const curseUV = n => n("warp", { strength: 0.035, wscale: 5, evolve: 0, seed: 3 }), curseCells = (n, kind, p) => n("ax_cells", Object.assign({ kind, freq: 7, jit: 1, seed: 23 }, p), { uv: curseUV(n) });
  tex("cursedPlates", "Cursed ground (broken plates, light from below)", n => {
    const r = radial(n), id = curseCells(n, "flat"), c = curseCells(n, "crack", { thick: 0.045, soft: 0.03 }), wide = curseCells(n, "crack", { thick: 0.12, soft: 0.2 }), z = wn(n, "ridged", 5, 8), zone = remap(n, add(n, r, mul(n, id, 0.24)), 0.27, 0.3), hot = remap(n, add(n, r, mul(n, wn(n, "smooth", 3, 4), 0.35)), 0.28, 0.85), pit = remap(n, add(n, r, mul(n, id, 0.12)), 0.7, 0.74), live = remap(n, wn(n, "smooth", 4, 31), 0.35, 0.62, { o0: 0.16 });
    const stone = add(n, remap(n, id, 0, 1, { o0: 0.05, o1: 0.2, curve: "lin" }), mul(n, remap(n, z, 0.45, 0.95), 0.12)), v = max(n, stone, mul(n, mul(n, wide, live), remap(n, hot, 0, 1, { o0: 0.1, o1: 0.46 })), mul(n, mul(n, c, live), remap(n, hot, 0, 1, { o0: 0.3, o1: 0.95 })));
    n("output", COLOR([[0, "#050309"], [0.12, "#120c20"], [0.24, "#241842"], [0.42, "#4a1296"], [0.64, "#a21cf0"], [0.84, "#ff6af0"], [1, "#ffe4ff"]], { edge: 0.01 }), { value: mul(n, v, one(n, pit)), alpha: mul(n, zone, 0.97) });
  });
  tex("cursedLight", "Light in the cracks (same drawing as Cursed ground)", n => { const r = radial(n), id = curseCells(n, "flat"), zone = remap(n, add(n, r, mul(n, id, 0.24)), 0.27, 0.3); n("output", MASK({ edge: 0 }), { value: mul(n, mul(n, glow(n, curseCells(n, "crack", { thick: 0.03, soft: 0.05 }), 14, 0.7), remap(n, wn(n, "smooth", 4, 31), 0.35, 0.62, { o0: 0.12 })), mul(n, zone, mul(n, remap(n, r, 0.1, 0.7, { o0: 0.2 }), remap(n, r, 0.72, 0.62)))) }); });
  tex("cursedRim", "Border that breathes (torn line, claws outside, for Around the center)", n => {
    const y = xy(n, "y"), z = wn(n, "smooth", 4, 6), e = add(n, y, mul(n, sub(n, z, k(n, 0.5)), k(n, 0.09))), line = remap(n, off(n, e, 0.24), 0.013, 0.004, { o1: 0.95 }), soft = mul(n, remap(n, e, 0.5, 0.24, { curve: "in", pow: 2.2, o1: 0.38 }), remap(n, e, 0.225, 0.245)), t = n("pt_tongues", { count: 30, height: 0.17, hrand: 0.85, width: 0.5, lean: 0.9, wave: 0.7, sharp: 1.2, seed: 6 }, { uv: n("append", {}, { x: xy(n, "x"), y: sub(n, k(n, 0.245), y) }) });
    n("output", MASK({ edge: 0 }), { value: max(n, line, soft, mul(n, mul(n, remap(n, t, 0, 0.35), remap(n, y, 0.25, 0.235)), 0.5)) });
  });
  cap("curseShade", "Shading of cursed stone (violet light from below, for MatCap)", [[0, "#d04aff"], [0.12, "#7a1ad8"], [0.27, "#2a0c5c"], [0.42, "#0e081a"], [0.6, "#1a1228"], [0.8, "#30254a"], [1, "#5c4a88"]], 0.0);
  cap("ghoulShade", "Shading of a cursed hand (for MatCap)", [[0, "#5a14b0"], [0.2, "#2a0a5c"], [0.42, "#0e0718"], [0.6, "#26124a"], [0.78, "#6428b8"], [1, "#d48aff"]], 0.95);
  // a claw that comes out of the ground. U = 0 at the wrist in the ground, 1 at the tips: a dissolve makes it grow
  const claw = (n, x, y, yaw, s, bend) => {
    const part = (m, a, b) => n("muvxform", { ch: "0", tu: b - a, tv: 1, ou: a, ov: 0 }, { mesh: m }), TB = { profile: "tube", facing: "follow", up: "Y" };
    const arm = part(sweep(n, upCurve(n, [[-14, -10], [-10, 22], [2, 52], [6, 76]], 300), TB, { radius: 8.5, segs: 18, sides: 10, shape: "ramp", wStart: 1.25, wEnd: 0.8, ease: "out" }), 0, 0.5);
    const palm = part(sweep(n, upCurve(n, [[4, 68], [9, 84], [14, 100]], 300), TB, { radius: 9, segs: 10, sides: 10, shape: "taper", wStart: 0.75, wEnd: 0.9, taperLen: 0.5, ease: "out" }), 0.42, 0.62), P = move(n, palm, { usy: 1.75 });
    const F = (dy, roll, L, up) => part(move(n, sweep(n, upCurve(n, [[0, 0], [L * 0.16, L * 0.38], [L * 0.42 * bend, L * 0.66], [L * 0.85 * bend, L * 0.72], [L * 1.1 * bend, L * 0.48]], 200), TB, { radius: 4.6, segs: 18, sides: 8, shape: "ramp", wStart: 1, wEnd: 0, ease: "in" }), { ux: 13, uy: dy, uz: up, roll }), 0.55, 1);
    return move(n, merge(n, merge(n, arm, P), merge(n, F(-12, -20, 44, 95), F(-4, -6, 54, 99)), merge(n, F(5, 7, 52, 99), F(13, 22, 42, 94)), F(17, 62, 34, 80)), { ux: x, uy: y, yaw, s });
  };
  mesh("cursedHandsA", "Three hands out of the ground (first group)", n => merge(n, claw(n, 135, 60, 205, 1.3, 1), claw(n, -110, -112, 45, 1.35, 0.9), claw(n, -50, 160, -75, 1.2, 1.1)));
  mesh("cursedHandsB", "Three hands out of the ground (second group)", n => merge(n, claw(n, 95, -130, 125, 1.3, 1), claw(n, -140, 40, -15, 1.45, 1), claw(n, 60, 165, -110, 1.1, 1.1)));
  mesh("curseSlabs", "Broken slabs around a pit (tilted outside)", n => all(n, [[84, 10, 30, 46], [92, 58, 24, 38], [82, 104, 33, 50], [94, 152, 23, 36], [84, 200, 31, 48], [92, 248, 24, 40], [82, 298, 32, 46], [92, 338, 20, 34], [150, 32, 15, 22], [156, 128, 17, 24], [150, 226, 14, 20], [158, 318, 16, 22]].map(([d, a, r, lean], i) => move(n, move(n, gem(n, [[0, 0], [0.88, 0.02], [1, 0.6], [0.84, 0.97], [0, 1]], r, r * 0.62, 5 + i % 2, i * 31, { usy: 1.35 }), { ux: 0 }), { ux: d * Math.cos(a * RAD), uy: d * Math.sin(a * RAD), uz: r * 0.12, pitch: lean, roll: (i * 7) % 5 * 5 - 10, yaw: a }))));

  /* ---- frozen tomb ---- */
  const SPIKE = [[0, 0], [0.86, 0.01], [1, 0.4], [0.8, 0.74], [0, 1]], ices = (n, L, sides) => all(n, L.map(([d, a, h, r, lean], i) => move(n, gem(n, SPIKE, r, h, sides || 6, i * 23, { usx: 0.82 }), { ux: d * Math.cos(a * RAD), uy: d * Math.sin(a * RAD), uz: -10, pitch: -lean, yaw: a })));
  mesh("tombHeart", "Tomb of ice (tall block, big facets)", n => ices(n, [[0, 0, 290, 56, 0], [52, 25, 215, 42, 9], [56, 88, 176, 36, 14], [52, 150, 226, 42, 8], [56, 208, 160, 36, 15], [52, 262, 204, 40, 10], [58, 318, 150, 34, 17]], 6));
  mesh("tombRingA", "Ring of ice spikes, far (low, leaning outside)", n => ices(n, Array.from({ length: 11 }, (_, i) => [188 + (i * 5) % 3 * 12, i * 360 / 11 + (i % 2) * 6 + 9, 84 + (i * 7) % 5 * 12, 16 + (i * 3) % 4 * 2, 34 + (i * 5) % 4 * 4]), 5));
  mesh("tombRingB", "Ring of ice spikes, near", n => ices(n, Array.from({ length: 9 }, (_, i) => [122 + (i * 5) % 3 * 8, i * 40 + 14 + (i % 2) * 7, 124 + (i * 7) % 5 * 14, 22 + (i * 3) % 4 * 2, 22 + (i * 5) % 4 * 4]), 5));
  tex("frostGround", "Frozen ground (plates of ice, white cracks, torn border)", n => {
    const w = n("warp", { strength: 0.04, wscale: 6, evolve: 0, seed: 8 }), C = (kind, p) => n("ax_cells", Object.assign({ kind, freq: 8, jit: 1, seed: 12 }, p), { uv: w }), r = radial(n), hz = wn(n, "smooth", 4, 9), id = C("flat"), c = C("crack", { thick: 0.028, soft: 0.03 }), f = n("sm_fern", { count: 17, len: 0.49, lrand: 0.3, barbs: 9, angle: 48, thick: 0.009, fine: 0.8, seed: 6 }), reach = add(n, r, mul(n, id, 0.3)), zone = remap(n, reach, 0.44, 0.47), deep = remap(n, r, 0.3, 0.85), lit = remap(n, hz, 0.35, 0.65);
    const v = max(n, add(n, remap(n, id, 0, 1, { o0: 0.02, o1: 0.2, curve: "lin" }), add(n, mul(n, lit, 0.12), mul(n, deep, 0.2))), mul(n, C("crack", { thick: 0.1, soft: 0.16 }), mul(n, lit, 0.45)), mul(n, c, remap(n, lit, 0, 1, { o0: 0.5, o1: 0.95 }))), fe = mul(n, remap(n, f, 0.2, 0.7), one(n, zone));
    n("output", COLOR([[0, "#030a1e"], [0.2, "#071c44"], [0.4, "#124480"], [0.62, "#4aa4dc"], [0.82, "#c0f0ff"], [1, "#ffffff"]], { edge: 0.01 }), { value: max(n, mul(n, v, zone), mul(n, fe, 0.8)), alpha: max(n, mul(n, zone, 0.94), fe) });
  });
  tex("coldHeart", "Light of a cold heart (from the foot, facet edges, tiles in U)", n => {
    const y = xy(n, "y"), u = n("frac", {}, { x: mul(n, xy(n, "x"), k(n, 6)) }), e = remap(n, off(n, u, 0.5), 0.455, 0.49, { o1: 0.85 }), z = wn(n, "smooth", 3, 17), cr = mul(n, n("ax_cells", { kind: "crack", freq: 3, jit: 1, thick: 0.02, soft: 0.02, seed: 9 }), remap(n, wn(n, "smooth", 2, 5), 0.45, 0.6)); n("output", MASK({ edge: 0 }), { value: max(n, mul(n, e, remap(n, z, 0.3, 0.6, { o0: 0.25 })), remap(n, y, 0.62, 0.02, { curve: "in", pow: 1.5, o1: 0.8 }), mul(n, cr, 0.6)) });
  }, WRAP);
})();
