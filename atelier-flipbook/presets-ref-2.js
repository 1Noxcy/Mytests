/* VFX All-in-One · presets-ref-2.js (v126) — ten effects studied from gameplay clips of League of Legends listed on gamevfxdb.com, rebuilt from zero with the nodes of the tool.
 * Nothing comes from the game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Added to AF.refEffects.
 * Read from above, like the game: clear shapes on the ground, one strong moment, few colors. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit; if (!T || !K || !AF.refEffects) return;
  const { MASK, WRAP, streaks } = T, tex = T.add, mesh = K.add, { arc, sweep, move, fade, merge, cyl, RIB } = K;
  const COLOR = (ramp, more) => Object.assign({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp }, more || {});
  const remap = (n, x, i0, i1, p) => n("ax_remap", Object.assign({ i0, i1, curve: "smooth" }, p), { x }), mul = (n, a, b) => typeof b === "number" ? n("mul", { in_b: b }, { a }) : n("mul", {}, { a, b }), max = (n, a, ...r) => r.reduce((m, b) => n("max", {}, { a: m, b }), a);
  const ring = (n, size, thick, soft, uv) => n("shape", { shape: "ring", size, thick, soft }, uv ? { uv } : {}), glow = (n, x, radius, amt) => n("st_glow", { thr: 0.3, radius, amt, core: 1 }, { x });
  const radial = n => n("gradient", { kind: "radial" });   // 1 in the center, 0 on the circle that touches the frame

  /* ======== textures ======== */
  // the mark before a strike: a ring with four points, a second one far outside
  tex("sunSigil", "Sun sigil (warning on the ground)", n => {
    const r4 = n("rr_repeat", { n: 4, rad: 0.225, sc: 1 }), tip = n("shape", { shape: "star", size: 0.05, starRf: 0.3, soft: 0.002, aspect: 1.3 }, { uv: r4 });
    const sun = max(n, ring(n, 0.21, 0.008, 0.003), tip), out = max(n, ring(n, 0.455, 0.004, 0.002), mul(n, ring(n, 0.435, 0.009, 0.006), 0.45), mul(n, ring(n, 0.47, 0.002, 0.002), 0.6)), r = radial(n), fill = remap(n, r, 0, 0.5, { curve: "bump", o1: 0.04 });
    n("output", MASK({ edge: 0.01 }), { value: max(n, glow(n, max(n, sun, out), 12, 0.6), fill) });
  });
  // a disc of fire whose flames point to the center, with a hot rim
  tex("sunBurst", "Sun burst (disc with a burning rim)", n => {
    const r = radial(n), nz = n("ax_wnoise", { kind: "ridged", freq: 5, oct: 4, warp: 0.5, evolve: 0, seed: 7 }), rim = remap(n, r, 0.05, 0.11), inner = remap(n, n("add", {}, { a: r, b: mul(n, nz, 0.12) }), 0.42, 0.12, { curve: "in", pow: 1.8 }), fl = n("ax_rays", { count: 40, width: 0.8, wrand: 0.7, inner: 0, len: 0.5, lrand: 0, taper: 0, soft: 0.8, flick: 0, seed: 4 });
    const tongues = mul(n, inner, remap(n, fl, 0, 0.7, { o0: 0.35, o1: 1.1, curve: "lin", clamp: false })), line = remap(n, r, 0.05, 0.15, { curve: "bump" }), core = remap(n, r, 0.35, 1, { curve: "in", pow: 2.4 }), veins = mul(n, nz, 0.3), body = max(n, tongues, line, core, veins);
    n("output", MASK({ edge: 0.01 }), { value: mul(n, body, rim) });
  });
  // hexagons that light up around the impact, more in some directions
  tex("hexGround", "Hexagons on the ground (impact)", n => {
    const g = n("ax_grid", { type: "hex", look: "lines", count: 9, thick: 0.09, soft: 0.04 }), g2 = n("ax_grid", { type: "hex", look: "rand", count: 9, seed: 5 }), r = radial(n), nz = n("noise", { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 6 }), reach = n("add", {}, { a: r, b: mul(n, nz, 0.45) }), m = remap(n, reach, 0.42, 0.75), lines = mul(n, g, m);
    const cells = mul(n, mul(n, g2, 0.35), remap(n, reach, 0.6, 0.95)), end = remap(n, r, 0.02, 0.2); n("output", MASK({ edge: 0.02 }), { value: mul(n, glow(n, max(n, lines, cells), 10, 0.6), end) });
  });
  // spiral arms, stars, an empty eye
  tex("galaxySwirl", "Galaxy swirl (top view)", n => {
    const w = n("warp", { strength: 0.04, wscale: 3, evolve: 0, seed: 3 }), tw = n("ax_twirl", { rad: 0.55, in_amt: 0.75 }, { uv: w }), a = n("ax_streak", { dir: "out", count: 5, stretch: 1, speed: 0, wob: 0.25, thin: 0.3, seed: 8 }, { uv: tw }), b = n("ax_streak", { dir: "out", count: 13, stretch: 1, speed: 0, wob: 0.3, thin: 0.5, seed: 3 }, { uv: tw });
    const r = radial(n), arms = max(n, mul(n, a, 0.9), mul(n, b, 0.6)), end = remap(n, r, 0.08, 0.4), eye = remap(n, r, 0.8, 0.62), st = n("ax_cells", { kind: "blob", freq: 13, jit: 1, seed: 9 }), id = n("ax_cells", { kind: "flat", freq: 13, jit: 1, seed: 9 }), dot = mul(n, remap(n, st, 0.8, 0.96), remap(n, id, 0.6, 0.7));
    n("output", MASK({ edge: 0.02 }), { value: mul(n, mul(n, glow(n, max(n, arms, dot), 8, 0.4), end), eye) });
  });
  // a thin orbit with three beads, each one pulls a tail of light
  tex("orbitRing", "Orbit ring (three beads with a tail)", n => {
    const k = n("rr_repeat", { n: 3, rad: 0.42, sc: 1 }), bead = ring(n, 0.026, 0.007, 0.002, k), hole = n("shape", { shape: "circle", size: 0.021, soft: 0.002 }, { uv: k }), A = rot => n("ms_shape", { kind: "slash", size: 0.413, thick: 0.03, span: 74, taper: 1.3, soft: 0.006, rot });
    const line = ring(n, 0.42, 0.005, 0.002), veil = remap(n, radial(n), 0.1, 0.3, { curve: "bump", o1: 0.16 }), arcs = max(n, A(130), A(10), A(-110)), all = n("sub", {}, { a: max(n, line, arcs, veil), b: hole });
    n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, all, bead), 12, 0.6) });
  });
  // broken arcs turning around: the edge of a zone that pulls
  tex("windRing", "Wind ring (edge of a zone)", n => {
    const s = n("ax_streak", { dir: "around", count: 26, stretch: 2, speed: 0, wob: 0.15, thin: 0.5, seed: 11 }), r = radial(n), band = remap(n, r, 0.02, 0.16, { curve: "bump" }), veil = remap(n, r, 0.0, 0.55, { curve: "bump", o1: 0.045 }), A = (rot, size, span) => n("ms_shape", { kind: "slash", size, thick: 0.018, span, taper: 1.4, soft: 0.004, rot }), arcs = max(n, A(20, 0.455, 52), A(95, 0.44, 34), A(160, 0.46, 60), A(-50, 0.45, 44), A(-120, 0.462, 38));
    n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, mul(n, s, band), arcs, veil), 10, 0.5) });
  });
  tex("starRing", "Ring of stars (shock wave)", n => {
    const a = n("rr_repeat", { n: 22, rad: 0.43, sc: 1 }), b = n("rr_repeat", { n: 14, rad: 0.442, sc: 1 }), s = n("shape", { shape: "star", size: 0.022, starRf: 0.3, soft: 0.002 }, { uv: a }), s2 = n("shape", { shape: "circle", size: 0.007, soft: 0.004 }, { uv: b }), r = radial(n), tail = remap(n, r, 0.5, 0.12, { curve: "in", pow: 2.5, o1: 0.6 }), cut = remap(n, r, 0.1, 0.13), st = n("ax_streak", { dir: "out", count: 32, stretch: 1, speed: 0, wob: 0.3, thin: 0.3, seed: 2 }), inside = mul(n, mul(n, tail, cut), st);
    n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, s, s2, ring(n, 0.435, 0.005, 0.003), inside), 16, 0.8) });
  });
  // dark pool with burning cracks: Translucent, the dark hides the ground
  tex("cursedPool", "Cursed pool (dark, glowing cracks)", n => {
    const w = n("warp", { strength: 0.05, wscale: 4, evolve: 0, seed: 5 }), c = n("ax_cells", { kind: "crack", freq: 4, thick: 0.03, soft: 0.05, seed: 14 }, { uv: w }), nz = n("noise", { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 21 }), some = remap(n, nz, 0.5, 0.68), cr = mul(n, c, some), r = radial(n), rim = remap(n, r, 0.04, 0.12, { curve: "bump" }), cl = n("noise", { kind: "fbm", freq: 4, oct: 5, evolve: 0, seed: 9 }), haze = mul(n, remap(n, cl, 0.4, 0.75), 0.36);
    const k = n("rr_repeat", { n: 9, rad: 0.45, sc: 1 }), spike = n("shape", { shape: "star", size: 0.03, starRf: 0.35, soft: 0.004 }, { uv: k }), v = glow(n, max(n, cr, mul(n, rim, 0.75), mul(n, spike, 0.8), haze), 14, 0.7), al = remap(n, r, 0.03, 0.1), a2 = max(n, mul(n, al, 0.93), spike);
    n("output", COLOR([[0, "#07020f"], [0.3, "#200a4a"], [0.55, "#6a14b8"], [0.8, "#e02cf0"], [1, "#ffd8ff"]]), { value: v, alpha: a2 });
  });
  // a dark ball lit from above, for the heart of a black hole
  tex("darkPlanet", "Dark planet (lit rim)", n => {
    const d = n("shape", { shape: "circle", size: 0.36, soft: 0.006 }), sh = n("shape", { shape: "circle", size: 0.36, soft: 0.16, offY: -0.13 }), rim = remap(n, sh, 0.95, 0, { curve: "in", pow: 1.6 }), eye = n("shape", { shape: "circle", size: 0.2, soft: 0.12, offY: -0.06, aspect: 1.3 }), v = n("sub", {}, { a: rim, b: mul(n, eye, 0.6) });
    n("output", COLOR([[0, "#04020e"], [0.3, "#141250"], [0.65, "#3a6ae0"], [1, "#c8f0ff"]]), { value: v, alpha: d });
  });
  // a giant sword of light standing on its point, eaten by flames toward the sky
  tex("lightSword", "Sword of light (point at the bottom)", n => {
    const g = n("gradient", { kind: "linear" }), blade = n("shape", { shape: "drop", size: 0.062, tip: 6, soft: 0.004, offY: -0.13, rot: 180 }), shaft = n("shape", { shape: "line", size: 0.27, thick: 0.05, soft: 0.02, offY: 0.13, rot: 90 }), H = s => n("ms_shape", { kind: "slash", size: 0.15, thick: 0.05, span: 150, taper: 1.6, soft: 0.004, offX: s * 0.15, offY: 0.055, rot: s > 0 ? 250 : -70 });
    const body = max(n, blade, shaft, H(1), H(-1)), nz = n("ax_wnoise", { kind: "turb", freq: 5, oct: 4, warp: 0.4, evolve: 0, seed: 6 }), up = remap(n, g, 0.35, 0.95, { curve: "lin" }), torn = n("st_slope", { amount: 16, mode: "0", samples: "32" }, { x: body, slope: nz }), m = n("lerp", {}, { a: body, b: torn, alpha: up }), end = remap(n, g, 0.99, 0.6), core = n("shape", { shape: "line", size: 0.36, thick: 0.012, soft: 0.02, rot: 90, offY: 0.04 });
    n("output", MASK({ edge: 0.02 }), { value: mul(n, glow(n, max(n, mul(n, m, 0.72), core), 14, 0.6), end) });
  });
  // U along the crest, V from the ground to the top: foam at the top, veins of light below
  tex("waveWater", "Great wave (foam at the top)", n => {
    const u = n("gradient", { kind: "linear", rot: 270 }), v = n("gradient", { kind: "linear" }), hill = remap(n, u, 0, 1, { curve: "bump", o0: 0.6, o1: 0.94 }), nz = n("noise", { kind: "fbm", freq: 4, oct: 4, evolve: 0, seed: 4 }), wob = remap(n, nz, 0, 1, { o0: -0.07, o1: 0.07, curve: "lin" }), top = n("add", {}, { a: hill, b: wob }), d = n("sub", {}, { a: top, b: v });
    const body = remap(n, d, 0, 0.03), foam = remap(n, d, 0.24, 0.0, { curve: "in", pow: 2.6 }), side = remap(n, u, 0, 1, { curve: "bump" }), sides = remap(n, side, 0, 0.35), low = remap(n, v, 0, 0.55), w = n("uv", { tileX: 1, tileY: 1.6 }), veins = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.35, evolve: 0, seed: 31 }, { uv: w }), vn = remap(n, veins, 0.5, 1, { curve: "in", pow: 3, o1: 0.7 }), base = remap(n, v, 0, 1, { o0: 0.12, o1: 0.34, curve: "lin" });
    const lit = max(n, base, foam, vn); n("output", MASK({ edge: 0.01 }), { value: mul(n, mul(n, mul(n, lit, body), sides), low) });
  });
  // across V: a white core, soft sides, threads along U
  tex("laserCore", "Laser (core and threads, tiles in U)", n => {
    const v = n("gradient", { kind: "linear" }), mid = remap(n, v, 0, 1, { curve: "bump" }), core = remap(n, mid, 0.965, 0.995), side = remap(n, mid, 0.1, 1, { curve: "in", pow: 2.6, o1: 0.85 }), th = remap(n, streaks(n, 9, 21, 14), 0.1, 0.8, { o0: 0.55, o1: 1.2, curve: "lin", clamp: false }), end = remap(n, mid, 0, 0.12);
    n("output", MASK(), { value: mul(n, max(n, core, mul(n, side, th)), end) });
  }, WRAP);
  // a sprite standing on the ground: soft on the sides, wider and fainter toward the sky
  tex("lightShaft", "Light shaft (sprite, fades to the sky)", n => {
    const v = n("gradient", { kind: "linear" }), g = n("gradient", { kind: "linear", rot: 270 }), mid = remap(n, g, 0, 1, { curve: "bump" }), slope = remap(n, v, 0, 1, { o0: 0.78, o1: 0.25, curve: "lin" }), d = n("sub", {}, { a: mid, b: slope }), body = remap(n, d, 0, 0.42), a = n("ax_streak", { dir: "up", count: 14, stretch: 1, speed: 0, wob: 0.05, thin: 0.1, seed: 6 }), t = remap(n, a, 0, 0.8, { o0: 0.6, o1: 1.1, curve: "lin", clamp: false }), up = remap(n, v, 1, 0, { curve: "in", pow: 1.5 }), foot = remap(n, v, 0, 0.04);
    n("output", MASK({ edge: 0.01 }), { value: mul(n, mul(n, mul(n, body, t), up), foot) });
  });
  tex("thinRing", "Thin ring (countdown)", n => { const l = ring(n, 0.45, 0.006, 0.003), veil = remap(n, radial(n), 0.08, 0.45, { curve: "in", pow: 1.4, o0: 0.16, o1: 0 }), cut = remap(n, radial(n), 0.08, 0.11); n("output", MASK({ edge: 0.01 }), { value: max(n, glow(n, l, 10, 0.6), mul(n, veil, cut)) }); });
  // wide band behind a heavy weapon: bright at the edge (V = 0), dark and long toward the center. Head at U = 1
  tex("heavySmear", "Heavy smear (wide band, for an axe)", n => {
    const { u, e, head } = T.slashUV(n), tail = remap(n, u, 0.03, 0.75, { curve: "in", pow: 1.3 }), band = remap(n, e, 0.02, 0.95, { curve: "in", pow: 1.5 }), top = remap(n, e, 1, 0.97), det = remap(n, streaks(n, 6, 17, 41), 0.05, 0.8, { o0: 0.45, o1: 1.1, curve: "lin", clamp: false }), line = remap(n, e, 0.86, 0.97, { o1: 0.6 });
    n("output", MASK({ edge: 0.02 }), { value: mul(n, mul(n, mul(n, mul(n, n("add", {}, { a: band, b: line }), det), tail), head), top) });
  });

  /* ======== meshes ======== */
  // for a strike seen from above: almost a full turn, head at U = 1, the blade edge outside (V = 0)
  mesh("spinBlade", "Spinning blade (330°, edge outside)", n => sweep(n, arc(n, 190, 20, -310), RIB, { width: 118, segs: 160, wsegs: 6, shape: "ramp", wStart: 0.35, wEnd: 1, ease: "out", twist: 0.03 }));
  const beamCards = width => n => { const c = n("mcline", { ux0: 0, uy0: 0, uz0: 0, ux1: 900, uy1: 0, uz1: 0, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", width, segs: 24, wsegs: 2, shape: "const", roll }); return fade(n, merge(n, S(0), S(90)), 0.07, 0.35, 0); };
  mesh("laserCards", "Laser cards along X (900 cm)", beamCards(130)); mesh("laserLine", "Laser aim line along X (900 cm)", beamCards(26));
  // a crescent that climbs toward +X, then falls in front: the crest (V = 1) is the bright line of the wave
  mesh("greatWave", "Great wave (curved wall)", n => { const back = n("mtaper", { axis: "Z", s0: 0.22, s1: 1, ease: "out" }, { mesh: cyl(n, 215, 215, 170, { seg: 64, hseg: 16, sweep: 150 }) }), front = cyl(n, 200, 215, 170, { seg: 64, hseg: 12, sweep: 150 }); return move(n, merge(n, back, front), { ux: -150 }); });
  // a cut gem: profile [part of the radius, part of the height] turned around Z, then moved
  const gem = (n, pts, r, h, sides, turn, p) => { const k = 2 * Math.max(r * 2, h), m = n("mrevolve", { sides, shade: "flat", sweep: 360, turn: turn || 0 }, { curve: n("mcedit", { pts: pts.map(([x, y]) => [x * r * 2 / k, y * h * 2 / k, 1]), mode: "sharp", size: k, plane: "yz", uePlane: true, closed: false }) }); return p ? move(n, m, p) : m; };
  const all = (n, L) => { let m = null; for (let i = 0; i < L.length; i += 3) { const g = L.slice(i, i + 3); m = m ? merge(n, m, ...g) : g.length > 1 ? merge(n, ...g) : g[0]; } return m; };
  // a wide flat head, two barbs, a thin shaft, two feathers: read from above
  mesh("iceArrow", "Ice arrow (points along +X)", n => { const G = (pts, r, h, p) => gem(n, pts, r, h, 4, 0, Object.assign({ pitch: -90 }, p)), D = [[0, 0], [1, 0.3], [0, 1]];
    const barb = s => gem(n, [[0, 0], [1, 0.25], [0, 1]], 9, 62, 4, 0, { usx: 0.5, ux: 74, uy: s * 12, pitch: -90, yaw: s * 146 }), feather = s => gem(n, D, 10, 70, 4, 0, { usx: 0.4, ux: -92, uy: s * 3, pitch: -90, yaw: s * 160 });
    return all(n, [G([[0, 0], [1, 0.34], [0, 1]], 34, 118, { usx: 0.34, ux: 46 }), G([[0, 0], [1, 0.1], [0.8, 0.9], [0, 1]], 5, 220, { ux: -130 }), barb(1), barb(-1), feather(1), feather(-1)]); });
  // v136: one sheet of water, hollow in front, with a lip that falls forward
  mesh("rollingWave", "Rolling wave (hollow face, falling lip)", n => { const P = [[268, 0], [212, 14], [172, 48], [152, 92], [152, 136], [172, 172], [208, 194], [246, 192], [270, 172], [280, 146]], k = 560; return move(n, n("mrevolve", { sides: 72, shade: "smooth", sweep: 128, turn: 0 }, { curve: n("mcedit", { pts: P.map(([x, y]) => [x * 2 / k, y * 2 / k, 1]), mode: "smooth", size: k, plane: "yz", uePlane: true, closed: false }) }), { ux: -230 }); });
  // v135
  mesh("arrowCard", "Arrow card along X (370 x 78 cm)", n => sweep(n, n("mcline", { ux0: -370, uy0: 0, uz0: 0, ux1: 0, uy1: 0, uz1: 0, n: 2 }), RIB, { align: "center", width: 78, segs: 12, wsegs: 2, shape: "const", roll: 0 }));
  mesh("arrowSide", "Arrow card, side (370 x 24 cm)", n => sweep(n, n("mcline", { ux0: -370, uy0: 0, uz0: 0, ux1: 0, uy1: 0, uz1: 0, n: 2 }), RIB, { align: "center", width: 24, segs: 12, wsegs: 2, shape: "const", roll: 90 }));
  AF.refKit = { COLOR, remap, mul, max, ring, glow, radial, gem, all };   // for presets-ref-3.js

  /* ======== effects ======== */
  const G = { align: "ground" }, HOLD = { spawn: "loop", rate: 1, life: 2, fin: 0.5, fout: 0.5 };   // HOLD: two copies cross-fade, the loop has no seam
  const ROLL = { life: 1.95, px: -360, mscale: 1.55, s0: 0.4, s1: 1.05, vel: "conex", cone: 0, speed: 380, speedVar: 0, d1: 1, dfrom: 0.72, dsoft: 0.25, dtail: 0, dtu: 2, edge: 0, fin: 0.06, fout: 0.08 };   // the layers of the rolling wave move as one
  Object.assign(AF.refEffects, {
    prismlaser: { name: "Prism laser", dur: 1.8, cam: { yaw: -62, pitch: -26, dist: 980, tz: 40 }, layers: [
      { name: "Sparks 1", tex: "tex:softGlow", delay: 0.64, count: 26, life: 0.34, lifeVar: 0.4, size: 5, sizeVar: 0.5, stretch: 6, s1: 0.4, ease: "lin", px: 40, pz: 58, vel: "radial", speed: 420, speedVar: 0.6, drag: 3, align: "vel", bright: 9, c0: "#fff06a", c1: "#5affe0", fout: 0.3 },
      { name: "Sparks 2", tex: "tex:softGlow", delay: 0.68, count: 26, life: 0.34, lifeVar: 0.4, size: 5, sizeVar: 0.5, stretch: 6, s1: 0.4, ease: "lin", px: 230, pz: 58, vel: "radial", speed: 420, speedVar: 0.6, drag: 3, align: "vel", bright: 9, c0: "#fff06a", c1: "#8a9aff", fout: 0.3 },
      { name: "Hit 1", tex: "tex:prismRays", delay: 0.63, life: 0.42, size: 700, s0: 0.75, px: 40, pz: 60, rot: 24, bright: 2.4, c0: "#ffffff", c1: "#e0c8ff", fin: 0.05, fout: 0.7 },
      { name: "Hit 2", tex: "tex:prismRays", delay: 0.67, life: 0.42, size: 600, s0: 0.75, px: 230, pz: 60, rot: 47, bright: 2.4, c0: "#ffffff", c1: "#c8d0ff", fin: 0.05, fout: 0.7 },
      { name: "Charge", tex: "tex:impactFlash", life: 0.62, size: 170, s0: 0.2, s1: 1, ease: "in", px: -380, pz: 60, bright: 2, spin: 60, c0: "#c8ff9a", c1: "#ffffff", fin: 0.4, fout: 0.08 },
      { name: "Green light", tex: "tex:softGlow", life: 0.62, size: 230, s0: 0.3, s1: 1, ease: "in", px: -380, pz: 60, bright: 0.9, c0: "#3aff5a", c1: "#5aff8a", fin: 0.4, fout: 0.1 },
      { name: "Light gathering", tex: "tex:softGlow", count: 26, life: 0.6, lifeVar: 0.2, size: 9, s0: 1, s1: 0.3, px: -380, pz: 60, shape: "sphere", radius: 70, bright: 8, c0: "#6aff9a", c1: "#ffffff", fin: 0.3, fout: 0.2 },
      { name: "Aim line", mesh: "mesh:laserLine", tex: "tex:laserCore", life: 0.62, px: -380, pz: 60, tileU: 3, bright: 1.1, duo: true, c0: "#ffb08a", c1: "#ff5a3a", c2: "#e01808", cmix: 1, fin: 0.4, fout: 0.08, panX: -1.6 },
      { name: "Muzzle flash", tex: "tex:crossFlash", delay: 0.59, life: 0.2, size: 420, s0: 0.6, px: -380, pz: 60, bright: 1.3, c0: "#ffffff", c1: "#ffe06a", fout: 0.7 },
      { name: "Stars on the way", tex: "tex:starGlint", delay: 0.62, count: 22, life: 0.8, lifeVar: 0.4, size: 60, sizeVar: 0.6, s0: 0.5, s1: 0, px: -390, pz: 60, vel: "conex", cone: 7, speed: 1500, speedVar: 0.9, drag: 1.2, bright: 3, c0: "#ffffff", c1: "#c07aff", fout: 0.4 },
      { name: "Laser", mesh: "mesh:laserCards", tex: "tex:laserCore", msk: "tex:beamTips", dis: "tex:dissolveWisps", delay: 0.6, life: 0.52, mscale: 1.15, px: -390, pz: 60, tileU: 2, bright: 1.05, duo: true, c0: "#fff890", c1: "#ffe820", c2: "#e8b000", cmix: 0.7, d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.3, dtail: 0, dtu: 3, edge: 1.2, ce: "#ffc0f0", fin: 0.04, fout: 0.3, panX: -7 },
      { name: "Purple fringe", mesh: "mesh:laserCards", tex: "tex:laserCore", msk: "tex:beamTips", delay: 0.6, life: 0.62, mscale: 1.02, px: -390, py: -12, pz: 34, tileU: 2, bright: 0.45, c0: "#a03aff", c1: "#3a5aff", fin: 0.05, fout: 0.6, panX: -5 },
      { name: "Rainbow rings", tex: "tex:thinRing", delay: 0.8, count: 2, life: 0.75, size: 190, s0: 0.4, s1: 1, px: -60, pz: 3, vel: "conex", cone: 0, speed: 260, speedVar: 1, ...G, bright: 1.1, c0: "#5aff9a", c1: "#5a8aff", fin: 0.1, fout: 0.7 },
      { name: "Burnt air", tex: "smokeAtlas", delay: 0.72, count: 34, life: 0.95, lifeVar: 0.2, size: 90, sizeVar: 0.4, s0: 0.6, s1: 1.3, px: -380, pz: 56, vel: "conex", cone: 2, speed: 1300, speedVar: 1, drag: 1.6, rotRand: true, spin: 10, blend: "alpha", c0: "#8a7a5a", c1: "#2a2a30", alpha: 0.12, fin: 0.3, fout: 0.6 } ] },
    sunburst: { name: "Sunburst", dur: 2, cam: { yaw: 0, pitch: -42, dist: 900, tz: 30 }, layers: [
      { name: "Column", tex: "tex:lightShaft", delay: 0.56, life: 0.32, size: 210, stretch: 4, s0: 0.8, s1: 1, bottom: true, bright: 6, c0: "#fff6d0", c1: "#ffc83a", fin: 0.08, fout: 0.6, tex2: "tex:riseStreaks", t2m: "mul", t2s: 0.6, t2b: 2.2, t2U: 1, t2V: 0.5, t2Y: -1.6 },
      { name: "Light from the sky", tex: "tex:lightShaft", life: 0.62, size: 190, stretch: 4, bottom: true, bright: 0.8, c0: "#fff0b0", c1: "#ffe08a", fin: 0.4, fout: 0.15, tex2: "tex:riseStreaks", t2m: "mul", t2s: 0.75, t2b: 2.2, t2U: 1, t2V: 0.5, t2Y: -0.9 },
      { name: "Small sun", tex: "tex:softGlow", life: 0.6, size: 90, s0: 1.4, s1: 0.8, pz: 6, ...G, bright: 4, c0: "#fff8d8", c1: "#ffe89a", fin: 0.3, fout: 0.05 },
      { name: "Warning", tex: "tex:sunSigil", life: 0.6, size: 560, s0: 0.85, s1: 1, pz: 2, ...G, bright: 1.3, c0: "#ffc060", c1: "#ff7a10", fin: 0.25, fout: 0.12, tex2: "tex:perlin", t2m: "mul", t2s: 0.5, t2b: 2.1, t2U: 1, t2V: 1, t2X: 0.1, t2Y: 0.2 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.6, count: 60, life: 0.9, lifeVar: 0.4, size: 7, stretch: 7, s1: 0.1, ease: "lin", pz: 12, shape: "ring", radius: 170, vel: "radial", speed: 480, speedVar: 0.5, drag: 2.4, grav: -120, align: "vel", bright: 14, c0: "#fff0a0", c1: "#ff7a10" },
      { name: "Flash", tex: "tex:softGlow", delay: 0.56, life: 0.34, size: 780, s0: 0.7, pz: 5, ...G, bright: 5, c0: "#ffe07a", c1: "#ff9a1a", fout: 0.85 },
      { name: "Burning disc", tex: "tex:sunBurst", delay: 0.6, life: 0.75, size: 640, s0: 0.35, s1: 1, pz: 3, ...G, bright: 3.4, c0: "#ffe070", c1: "#ff9420", fout: 0.65, dst: "tex:perlin", dsU: 0.018, dsV: 0.018, dsX: 0.25, dsY: 0.3 },
      { name: "Ember left behind", tex: "tex:softGlow", delay: 0.7, life: 1.3, size: 80, s0: 1.3, s1: 0.3, ease: "lin", pz: 12, bright: 3.4, c0: "#ffd890", c1: "#ff2a0a", fin: 0.1, fout: 0.4 },
      { name: "Heat haze", tex: "smokeAtlas", delay: 0.72, count: 18, life: 1.2, lifeVar: 0.2, size: 170, sizeVar: 0.4, s0: 0.5, s1: 1.3, pz: 14, shape: "disc", radius: 100, vel: "cone", cone: 50, speed: 60, drag: 1.5, rotRand: true, spin: 14, blend: "alpha", c0: "#6a4a9a", c1: "#2a4a58", alpha: 0.3, fin: 0.25, fout: 0.6 } ] },
    giantsword: { name: "Giant sword", dur: 1.8, cam: { yaw: 6, pitch: -22, dist: 900, tz: 170 }, layers: [
      { name: "Lines falling", tex: "tex:softGlow", count: 14, life: 0.36, lifeVar: 0.4, size: 24, sizeVar: 0.5, stretch: 12, pz: 260, shape: "disc", radius: 110, vel: "none", grav: -2000, bright: 7, c0: "#fff0a0", c1: "#ff8a10", fin: 0.2, fout: 0.4 },
      { name: "Sword", tex: "tex:lightSword", delay: 0.32, life: 0.95, size: 330, stretch: 1.6, s0: 1.12, s1: 1, bottom: true, pz: -12, bright: 2.8, c0: "#fff6a0", c1: "#ffa81a", fin: 0.05, fout: 0.5, tex2: "tex:riseStreaks", t2m: "mul", t2s: 0.45, t2b: 2.2, t2U: 1, t2V: 0.5, t2Y: 1.2 },
      { name: "Sword light", tex: "tex:softGlow", delay: 0.16, life: 0.5, size: 190, stretch: 3.4, pz: 250, bright: 1, c0: "#ffd84a", c1: "#ff8a10", fin: 0.1, fout: 0.7 },
      { name: "Flames at the foot", mesh: "mesh:flaredRing", tex: "tex:bladesUp", dis: "tex:dissolveWisps", delay: 0.2, life: 0.6, mscale: 1.1, s0: 0.6, s1: 1.4, tileU: 1, bright: 3.4, duo: true, c0: "#fff08a", c1: "#ffc02a", c2: "#ff6a00", cmix: 1.6, d1: 1, dfrom: 0.25, dsoft: 0.2, dtail: 0, dtu: 4, edge: 1, ce: "#fff0a0", fout: 0.2, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.14, dsY: 1.2 },
      { name: "Blades of light", mesh: "mesh:lightBud", tex: "tex:bladesUp", dis: "tex:dissolveWisps", delay: 0.18, life: 0.5, mscale: 2.1, s0: 0.7, s1: 1, tileU: 1, bright: 2, duo: true, c0: "#fff8a0", c1: "#ffd030", c2: "#ff8a00", cmix: 1.4, d1: 1, dfrom: 0.3, dsoft: 0.2, dtail: 0, dtu: 3, edge: 1, ce: "#fff0a0", fin: 0.05, fout: 0.2, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.14, dsY: 1.2 },
      { name: "Sword in the flash", tex: "tex:lightSword", delay: 0.14, life: 0.28, size: 520, stretch: 1.6, bottom: true, pz: -20, bright: 2.4, c0: "#fff890", c1: "#ffd030", fin: 0.05, fout: 0.6 },
      { name: "Hexagons", tex: "tex:hexGround", delay: 0.2, life: 1.5, size: 520, s0: 0.6, s1: 1, pz: 2, ...G, bright: 1.3, c0: "#ffe070", c1: "#ff9a1a", fout: 0.6, tex2: "tex:perlin", t2m: "mul", t2s: 0.8, t2b: 2.1, t2U: 1.2, t2V: 1.2, t2X: 0.2, t2Y: 0.25 },
      { name: "Flash", tex: "tex:impactFlash", delay: 0.18, life: 0.16, size: 560, pz: 60, bright: 2, c0: "#ffffff", c1: "#ffc03a", fout: 0.7 },
      { name: "Shock ring", tex: "tex:shockwave", delay: 0.2, life: 0.45, size: 640, s0: 0.2, s1: 1, pz: 4, ...G, bright: 1, c0: "#ffe48a", c1: "#ffa02a", fout: 0.8 },
      { name: "Stones", mesh: "mesh:rockChunk", delay: 0.2, count: 18, life: 1, lifeVar: 0.3, mscale: 0.3, sizeVar: 0.6, s1: 0.4, ease: "in", pz: 8, shape: "ring", radius: 70, vel: "cone", cone: 120, speed: 480, speedVar: 0.5, grav: -1400, rotRand: true, spin: 420, blend: "lit", c0: "#6b5c40", c1: "#6b5c40", fout: 0 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.2, count: 50, life: 0.8, lifeVar: 0.4, size: 5, stretch: 10, s1: 0.1, ease: "lin", pz: 15, vel: "cone", cone: 120, speed: 800, speedVar: 0.6, drag: 2, grav: -700, align: "vel", bright: 12, c0: "#fff0a0", c1: "#ff8a10" },
      { name: "Dust", tex: "smokeAtlas", delay: 0.24, count: 22, life: 1.4, lifeVar: 0.2, size: 110, sizeVar: 0.4, s0: 0.4, s1: 1.4, pz: 14, shape: "ring", radius: 80, vel: "radial", flat: 1, speed: 240, speedVar: 0.4, drag: 2.6, rotRand: true, spin: 14, blend: "alpha", c0: "#a08a5a", c1: "#4a4238", alpha: 0.26, fin: 0.12, fout: 0.65 } ] },
    spinningaxe: { name: "Spinning axe", dur: 1.6, cam: { yaw: 0, pitch: -44, dist: 760, tz: 20 }, layers: [
      { name: "Hit", tex: "tex:impactFlash", delay: 0.72, life: 0.26, size: 260, py: 180, pz: 50, bright: 2.4, c0: "#ffd080", c1: "#ff4a10", fout: 0.7 },
      { name: "Edge", mesh: "mesh:spinBlade", tex: "tex:slashTrail", dis: "tex:dissolveWisps", delay: 0.55, life: 0.5, pz: 45, sweep: true, bright: 3, duo: true, c0: "#fff0d0", c1: "#ffa050", c2: "#ff2a5a", cmix: 1.1, d1: 0.7, dfrom: 0.55, dsoft: 0.2, dtail: 0.5, dtu: 3, edge: 0, fout: 0.2 },
      { name: "Blade", mesh: "mesh:spinBlade", tex: "tex:heavySmear", dis: "tex:dissolveWisps", delay: 0.56, life: 0.6, pz: 44, sweep: true, bright: 1.2, duo: true, c0: "#ffc8e0", c1: "#f05aa8", c2: "#5a3a9a", cmix: 1.1, d1: 0.9, dfrom: 0.45, dsoft: 0.2, dtail: 0.4, dtu: 3, edge: 1, ce: "#ff8ac8", fout: 0.2 },
      { name: "Afterglow", mesh: "mesh:spinBlade", tex: "tex:heavySmear", dis: "tex:dissolveWisps", delay: 0.68, life: 0.62, mscale: 1.01, s1: 1.03, ease: "lin", pz: 43, tileU: 0.6, bright: 0.9, duo: true, c0: "#c04a90", c1: "#7a2a8a", c2: "#2a3a80", cmix: 1.2, d0: 0.1, d1: 1, dfrom: 0, dsoft: 0.1, dtail: 0.5, dtu: 3, edge: 2, ce: "#ff7ab0", fin: 0.2, fout: 0.1 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.62, count: 60, life: 0.6, lifeVar: 0.4, size: 5, stretch: 8, s1: 0.1, ease: "lin", pz: 45, shape: "ring", radius: 185, vel: "radial", speed: 260, speedVar: 0.6, drag: 2.4, grav: -300, align: "vel", bright: 10, c0: "#ffe8d0", c1: "#ff3a4a" },
      { name: "Range of the strike", tex: "tex:windRing", life: 0.7, size: 440, s0: 0.96, s1: 1, pz: 2, ...G, spin: 90, bright: 0.6, c0: "#ff9a8a", c1: "#ff5a4a", fin: 0.4, fout: 0.2, tex2: "tex:perlin", t2m: "mul", t2s: 0.5, t2b: 2.1, t2U: 1, t2V: 1, t2X: 0.1, t2Y: 0.12 },
      { name: "Pebbles", mesh: "mesh:rockChunk", delay: 0.62, count: 20, life: 0.8, lifeVar: 0.3, mscale: 0.16, sizeVar: 0.6, s1: 0.4, ease: "in", pz: 8, shape: "ring", radius: 170, vel: "cone", cone: 110, speed: 300, speedVar: 0.5, grav: -1100, rotRand: true, spin: 420, blend: "lit", c0: "#4a4048", c1: "#4a4048", fout: 0 },
      { name: "Wind on the ground", tex: "tex:windRing", delay: 0.75, life: 0.8, size: 450, s1: 1.1, ease: "lin", pz: 3, ...G, spin: 160, bright: 0.5, c0: "#b0a0b8", c1: "#5a4a78", fin: 0.15, fout: 0.7 },
      { name: "Dust", tex: "smokeAtlas", delay: 0.62, count: 24, life: 0.9, lifeVar: 0.2, size: 80, sizeVar: 0.4, s0: 0.5, s1: 1.3, pz: 10, shape: "ring", radius: 180, vel: "radial", flat: 1, speed: 110, drag: 2, orbit: -60, rotRand: true, spin: 14, blend: "alpha", c0: "#8a7a80", c1: "#3a343c", alpha: 0.2, fin: 0.15, fout: 0.65 } ] },
    moonstrike: { name: "Moon strike", dur: 2.4, cam: { yaw: 8, pitch: -26, dist: 900, tz: 130 }, layers: [
      { name: "Flash", tex: "tex:softGlow", delay: 0.36, life: 0.4, size: 480, s0: 0.5, pz: 12, ...G, bright: 2.6, c0: "#a8c4ff", c1: "#5a5aff", fout: 0.8 },
      { name: "First light", tex: "tex:lightShaft", delay: 0.36, life: 0.4, size: 120, stretch: 6, bottom: true, rot: -6, bright: 2.6, c0: "#c0d8ff", c1: "#80a8ff", fout: 0.8, tex2: "tex:riseStreaks", t2m: "mul", t2s: 0.75, t2b: 2.2, t2U: 1, t2V: 0.5, t2Y: -0.9 },
      { name: "Moon trail", mesh: "mesh:slashBlade", tex: "tex:heavySmear", life: 0.62, mscale: 2.3, px: 290, py: -51, pz: -197, sweep: true, bright: 1.6, duo: true, c0: "#ffffff", c1: "#b8c8ff", c2: "#4a3ac8", cmix: 1.2, fout: 0.25 },
      { name: "Second streak", mesh: "mesh:slashBlade", tex: "tex:slashTrail", delay: 0.03, life: 0.66, mscale: 1.9, px: 262, py: -20, pz: -163, sweep: true, bright: 2, duo: true, c0: "#ffffff", c1: "#c8d0ff", c2: "#5a4ae0", cmix: 1.2, fout: 0.25 },
      { name: "Dust of the trail", tex: "tex:starGlint", delay: 0.1, count: 30, life: 0.9, lifeVar: 0.4, size: 26, sizeVar: 0.6, s0: 0.5, s1: 0, px: 200, py: -40, pz: 24, shape: "ring", radius: 180, vel: "radial", speed: 30, bright: 3, c0: "#ffffff", c1: "#8a8aff", fin: 0.2, fout: 0.4 },
      { name: "Shaft of moonlight", tex: "tex:lightShaft", delay: 0.38, life: 1.9, size: 210, stretch: 4, s0: 0.85, s1: 1, bottom: true, rot: -6, bright: 1.05, c0: "#a8c4ff", c1: "#7a90f0", fin: 0.06, fout: 0.45, tex2: "tex:riseStreaks", t2m: "mul", t2s: 0.75, t2b: 2.2, t2U: 1, t2V: 0.5, t2Y: -0.5 },
      { name: "Motes", tex: "tex:softGlow", delay: 0.4, count: 34, life: 1.7, lifeVar: 0.3, size: 6, sizeVar: 0.6, s1: 0.1, ease: "lin", pz: 5, shape: "disc", radius: 60, vel: "cone", cone: 12, speed: 170, speedVar: 0.6, turb: 10, bright: 8, c0: "#ffffff", c1: "#7ab0ff", fin: 0.15 },
      { name: "Moon disc", tex: "tex:sunBurst", delay: 0.37, life: 0.55, size: 520, s0: 0.5, s1: 1, pz: 3, ...G, bright: 2.4, c0: "#dce8ff", c1: "#4a6aff", fout: 0.8, dst: "tex:perlin", dsU: 0.014, dsV: 0.014, dsX: 0.2, dsY: 0.25 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.38, life: 1.9, size: 340, pz: 1, ...G, bright: 0.9, c0: "#9ac0ff", c1: "#5a7aff", fin: 0.05, fout: 0.5 },
      { name: "Shards of moon", mesh: "mesh:iceShard", delay: 0.38, count: 14, life: 0.6, lifeVar: 0.3, mscale: 0.4, sizeVar: 0.5, s1: 0, ease: "in", pz: 20, vel: "radial", speed: 420, speedVar: 0.5, drag: 2, rotRand: true, spin: 300, blend: "lit", c0: "#c8d8ff", c1: "#a8b8ff", fout: 0 } ] },
    blackhole: { name: "Black hole", dur: 2, loop: true, cam: { yaw: 0, pitch: -46, dist: 780, tz: 20 }, layers: [
      { name: "Star inside", tex: "tex:starGlint", spawn: "loop", rate: 1, life: 0.5, size: 80, s0: 0.3, s1: 1, pz: 36, bright: 2.4, c0: "#ffffff", c1: "#a8b8ff", fin: 0.4, fout: 0.5 },
      { name: "Dark heart", tex: "tex:darkPlanet", ...HOLD, fin: 0.05, fout: 0.05, size: 116, pz: 34, blend: "alpha", bright: 1.3, c0: "#ffffff", c1: "#ffffff" },
      { name: "Pulled in", tex: "tex:softGlow", spawn: "loop", rate: 40, life: 1.4, lifeVar: 0.3, size: 6, sizeVar: 0.6, s0: 1, s1: 0.3, ease: "lin", pz: 10, shape: "disc", radius: 260, orbit: 110, bright: 7, c0: "#a8a8ff", c1: "#ff9ad8", fin: 0.4, fout: 0.4 },
      { name: "Orbit", tex: "tex:orbitRing", ...HOLD, size: 310, pz: 5, ...G, spin: 120, bright: 1.5, c0: "#ffa06a", c1: "#ffa06a" },
      { name: "Hot arms", tex: "tex:galaxySwirl", ...HOLD, size: 240, pz: 4, ...G, spin: 120, rot: 40, bright: 0.28, c0: "#ff7a4a", c1: "#ff7a4a", dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.15, dsY: 0.2 },
      { name: "Galaxy", tex: "tex:galaxySwirl", ...HOLD, size: 280, pz: 3, ...G, spin: 90, bright: 0.8, c0: "#6a70ff", c1: "#6a70ff", dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.12, dsY: 0.2, tex2: "tex:perlin", t2m: "mul", t2s: 0.5, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.1, t2Y: 0.3 },
      { name: "Zone", tex: "tex:windRing", ...HOLD, size: 640, pz: 2, ...G, spin: 72, bright: 0.8, c0: "#7a80e0", c1: "#7a80e0" },
      { name: "Night mist", tex: "smokeAtlas", spawn: "loop", rate: 14, life: 1.8, lifeVar: 0.2, size: 130, sizeVar: 0.4, s0: 0.6, s1: 1.2, pz: 12, shape: "ring", radius: 190, orbit: 60, rotRand: true, spin: 14, blend: "alpha", c0: "#4a3a9a", c1: "#1a1458", alpha: 0.24, fin: 0.4, fout: 0.5 },
      { name: "Dark ground", tex: "tex:softGlow", ...HOLD, fin: 0.05, fout: 0.05, size: 480, pz: 1, ...G, blend: "alpha", c0: "#0c0630", c1: "#0c0630", alpha: 0.95 } ] },
    fallingstar: { name: "Falling star", dur: 2.8, cam: { yaw: 0, pitch: -40, dist: 1150, tz: 40 }, layers: [
      { name: "Flash", tex: "tex:starGlint", delay: 0.98, life: 0.4, size: 900, s0: 0.5, s1: 1, pz: 60, bright: 2.2, c0: "#ffffff", c1: "#c07aff", fout: 0.8 },
      { name: "Star falling", mesh: "mesh:cometCards", tex: "tex:cometTail", delay: 0.8, life: 0.32, mscale: 1.7, py: -85, pz: 88, yaw: 90, pitch: -36, sweep: true, bright: 2.2, duo: true, c0: "#ffffff", c1: "#ffb0f0", c2: "#8a2aff", cmix: 1.4, fin: 0.1, fout: 0.15 },
      { name: "Star dust", tex: "tex:starGlint", delay: 1, count: 50, life: 1.4, lifeVar: 0.4, size: 30, sizeVar: 0.6, s0: 0.7, s1: 0, ease: "lin", pz: 20, vel: "cone", cone: 150, speed: 640, speedVar: 0.6, drag: 1.6, grav: -200, bright: 4, c0: "#ffffff", c1: "#b06aff", fout: 0.4 },
      { name: "Purple flames", mesh: "mesh:flaredRing", tex: "tex:bladesUp", dis: "tex:dissolveWisps", delay: 1, life: 1, mscale: 2.6, s0: 0.3, s1: 1, tileU: 1, bright: 2.2, duo: true, c0: "#ffa0ff", c1: "#c040ff", c2: "#4a08b0", cmix: 1.4, d1: 1, dfrom: 0.25, dsoft: 0.25, dtail: 0, dtu: 4, edge: 1.5, ce: "#ff9aff", fin: 0.05, fout: 0.2, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.14, dsY: 1 },
      { name: "Tall flames", mesh: "mesh:lightBud", tex: "tex:bladesUp", dis: "tex:dissolveWisps", delay: 1, life: 1.1, mscale: 2.6, s0: 0.5, s1: 1, tileU: 1, bright: 1.8, duo: true, c0: "#ffa0ff", c1: "#b040ff", c2: "#3a0898", cmix: 1.3, d1: 1, dfrom: 0.2, dsoft: 0.25, dtail: 0, dtu: 3, edge: 1.5, ce: "#ff9aff", fin: 0.05, fout: 0.2, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.14, dsY: 1 },
      { name: "Ball of light", tex: "tex:softGlow", delay: 0.98, life: 0.5, size: 640, s0: 0.5, pz: 30, bright: 1.5, c0: "#c890ff", c1: "#6a1aff", fout: 0.85 },
      { name: "Ring of stars", tex: "tex:starRing", delay: 1, life: 1, size: 800, s0: 0.3, s1: 1.4, pz: 6, ...G, bright: 1.5, c0: "#d0c0ff", c1: "#6a4aff", spin: 20, fout: 0.7 },
      { name: "Burning cracks", tex: "tex:groundCracks", delay: 1, life: 1.7, size: 460, s0: 0.7, s1: 1, pz: 4, ...G, bright: 2.2, c0: "#ff8af0", c1: "#a02aff", fout: 0.6, tex2: "tex:perlin", t2m: "mul", t2s: 0.8, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.2, t2Y: 0.3 },
      { name: "Dark smoke", tex: "smokeAtlas", delay: 1, count: 44, life: 1.7, lifeVar: 0.2, size: 210, sizeVar: 0.4, s0: 0.4, s1: 1.4, pz: 25, shape: "disc", radius: 110, vel: "radial", flat: 0.8, speed: 420, speedVar: 0.6, drag: 2.4, rotRand: true, spin: 16, blend: "alpha", c0: "#7a3ab8", c1: "#2a1440", alpha: 0.4, fin: 0.12, fout: 0.6 },
      { name: "Warning ring", tex: "tex:orbitRing", life: 1, size: 520, s0: 0.92, s1: 1, pz: 3, ...G, spin: 60, bright: 1.3, c0: "#c890ff", c1: "#ffc890", fin: 0.3, fout: 0.08, tex2: "tex:perlin", t2m: "mul", t2s: 0.4, t2b: 2.1, t2U: 1, t2V: 1, t2X: 0.1, t2Y: 0.12 },
      { name: "Countdown", tex: "tex:thinRing", life: 1, size: 500, s0: 1, s1: 0.2, ease: "lin", pz: 2, ...G, bright: 0.7, c0: "#6aa0ff", c1: "#b89aff", fin: 0.3, fout: 0.05 },
      { name: "Crater", tex: "tex:scorchDecal", delay: 1, life: 1.8, size: 520, s0: 0.7, s1: 1, pz: 1, ...G, blend: "alpha", c0: "#b080d0", c1: "#806090", alpha: 0.9, fin: 0.05, fout: 0.4 } ] },
    greatwave: { name: "Great wave", dur: 2.2, cam: { yaw: 128, pitch: -15, dist: 1080, tz: 130 }, layers: [
      { name: "Spray of the lip", tex: "tex:softGlow", spawn: "rate", delay: 0.2, emit: 1.2, rate: 150, life: 0.6, lifeVar: 0.4, size: 8, sizeVar: 0.8, s1: 0.2, ease: "lin", px: -260, pz: 250, shape: "disc", radius: 190, vel: "conex", cone: 60, speed: 560, speedVar: 0.4, grav: -700, bright: 3, c0: "#ffffff", c1: "#7ae8e0" },
      { name: "Foam", mesh: "mesh:rollingWave", tex: "tex:rollFoam", msk: "tex:rollMask", dis: "tex:dissolveWisps", ...ROLL, blend: "alpha", bright: 0.95, c0: "#f4fffc", c1: "#d8fff8", tileU: 1, panX: 0.05, dst: "tex:perlin", dsU: 0.03, dsV: 0.05, dsX: 0.1, dsY: 0.5 },
      { name: "Threads of light", mesh: "mesh:rollingWave", tex: "tex:waveThreads", msk: "tex:rollMask", dis: "tex:dissolveWisps", ...ROLL, bright: 0.55, c0: "#a8fff0", c1: "#6ae0e0", tileU: 2, tileV: 1, panY: 0.7, dst: "tex:perlin", dsU: 0.05, dsV: 0.03, dsX: 0.1, dsY: 0.3 },
      { name: "Water", mesh: "mesh:rollingWave", tex: "tex:rollShade", msk: "tex:rollMask", dis: "tex:dissolveWisps", ...ROLL, blend: "alpha", alpha: 0.96, bright: 1.25, c0: "#ffffff", c1: "#ffffff", tex2: "tex:waveSheet", t2m: "mul", t2s: 0.7, t2b: 3, t2U: 2, t2V: 1, t2Y: 0.55, dst: "tex:perlin", dsU: 0.03, dsV: 0.02, dsX: 0.1, dsY: 0.3 },
      { name: "Foam at the foot", tex: "smokeAtlas", spawn: "rate", emit: 1.5, rate: 80, life: 0.7, lifeVar: 0.3, size: 70, sizeVar: 0.5, s0: 0.5, s1: 1.3, px: -190, pz: 14, shape: "disc", radius: 150, vel: "conex", cone: 40, speed: 380, speedVar: 0.3, rotRand: true, spin: 20, blend: "alpha", c0: "#f4ffff", c1: "#b8f0ee", alpha: 0.2, fin: 0.2, fout: 0.6 },
      { name: "Final splash", tex: "tex:softGlow", delay: 1.55, count: 70, life: 0.6, lifeVar: 0.4, size: 9, sizeVar: 0.8, s1: 0.2, ease: "lin", px: 330, pz: 90, shape: "disc", radius: 170, vel: "conex", cone: 120, speed: 420, speedVar: 0.6, grav: -800, bright: 2.4, c0: "#ffffff", c1: "#5ad8d8" },
      { name: "Wet ground", tex: "tex:softGlow", life: 1.9, size: 900, px: -330, pz: 1, vel: "conex", cone: 0, speed: 400, speedVar: 0, ...G, bright: 0.28, c0: "#2ab0b8", c1: "#1a6a80", fin: 0.15, fout: 0.4 } ] },
    icearrow: { name: "Ice arrow", dur: 1.8, cam: { yaw: -58, pitch: -26, dist: 860, tz: 60 }, layers: [
      { name: "Arrow", mesh: "mesh:iceArrow", life: 0.42, mscale: 1.6, px: -340, pz: 62, vel: "conex", cone: 0, speed: 1220, speedVar: 0, s0: 0.7, s1: 1, blend: "lit", bright: 1.5, c0: "#7ad0ff", c1: "#a0e4ff", fout: 0 },
      { name: "Light of the arrow", tex: "tex:softGlow", life: 0.42, size: 330, px: -330, pz: 62, vel: "conex", cone: 0, speed: 1220, speedVar: 0, bright: 0.7, c0: "#4aa8ff", c1: "#5ac0ff", fin: 0.1, fout: 0.05 },
      { name: "Cold trail", mesh: "mesh:cometCards", tex: "tex:cometTail", dis: "tex:dissolveWisps", life: 0.44, mscale: 1.1, px: -400, pz: 56, vel: "conex", cone: 0, speed: 1180, speedVar: 0, s0: 0.5, s1: 1, bright: 0.5, duo: true, c0: "#a8e0ff", c1: "#6ab8ff", c2: "#1040d8", cmix: 1.2, d0: 0.05, d1: 0.5, dfrom: 0, dsoft: 0.3, dtail: 0.6, edge: 0, fin: 0.1, fout: 0.1, dst: "tex:perlin", dsU: 0.12, dsV: 0.07, dsX: -1.6, dsT: 2 },
      { name: "Mist of the trail", tex: "smokeAtlas", count: 26, life: 1, lifeVar: 0.3, size: 90, sizeVar: 0.4, s0: 0.5, s1: 1.4, px: -340, pz: 36, vel: "conex", cone: 4, speed: 900, speedVar: 0.9, drag: 1.4, rotRand: true, spin: 12, blend: "alpha", c0: "#4a90e0", c1: "#1a3c80", alpha: 0.18, fin: 0.2, fout: 0.6 },
      { name: "Flash", tex: "tex:impactFlash", delay: 0.42, life: 0.18, size: 520, px: 190, pz: 62, bright: 1.7, c0: "#a8dcff", c1: "#4ab0ff", fout: 0.7 },
      { name: "Cold cloud", tex: "smokeAtlas", delay: 0.42, count: 36, life: 1.25, lifeVar: 0.25, size: 150, sizeVar: 0.4, s0: 0.4, s1: 1.4, px: 190, pz: 40, shape: "sphere", radius: 45, vel: "radial", flat: 0.5, speed: 380, speedVar: 0.5, drag: 3, rotRand: true, spin: 16, blend: "alpha", c0: "#c8ecff", c1: "#3a78c8", alpha: 0.2, fin: 0.08, fout: 0.65 },
      { name: "Light of the cloud", tex: "tex:softGlow", delay: 0.42, life: 1.1, size: 420, px: 190, pz: 50, bright: 1.0, c0: "#8adcff", c1: "#2a6cff", fout: 0.85 },
      { name: "Ice spikes", mesh: "mesh:iceSpikes", delay: 0.44, life: 1.3, mscale: 1.25, s0: 0.5, s1: 1, px: 190, blend: "lit", c0: "#86d4ff", c1: "#5ab4f0", fout: 0, bright: 1.6 },
      { name: "Light on the edges of the ice", mesh: "mesh:iceSpikes", tex: "tex:perlin", delay: 0.44, life: 1.3, mscale: 1.255, s0: 0.5, s1: 1, px: 190, bright: 1.1, c0: "#a8ecff", c1: "#3a8aff", tileU: 0.5, tileV: 0.5, panX: 0.05, panY: 0.12, rim: true, rpow: 2.2, rmin: 0.05, cr: "#d0f4ff", fout: 0.7 },
      { name: "Shards", mesh: "mesh:iceShard", delay: 0.42, count: 26, life: 0.95, lifeVar: 0.3, mscale: 0.38, sizeVar: 0.6, s1: 0.1, ease: "in", px: 190, pz: 50, vel: "cone", cone: 170, speed: 640, speedVar: 0.5, grav: -1100, rotRand: true, spin: 420, blend: "lit", c0: "#a8e0ff", c1: "#a8e0ff", fout: 0 },
      { name: "Frost dust", tex: "tex:starGlint", delay: 0.42, count: 34, life: 1.1, lifeVar: 0.4, size: 22, sizeVar: 0.6, s0: 0.6, s1: 0, ease: "lin", px: 190, pz: 50, vel: "radial", speed: 420, speedVar: 0.6, drag: 2.4, grav: -80, bright: 4, c0: "#ffffff", c1: "#6ac8ff", fout: 0.4 },
      { name: "Frost on the ground", tex: "tex:groundSlits", delay: 0.42, life: 1.3, size: 420, s0: 0.5, s1: 1, px: 190, pz: 2, ...G, bright: 1.3, c0: "#c8f0ff", c1: "#3a8aff", fout: 0.6, tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.1, t2U: 2, t2V: 2, t2X: 0.1, t2Y: 0.2 } ] },
    cursedground: { name: "Cursed ground", dur: 2, loop: true, cam: { yaw: 0, pitch: -42, dist: 760, tz: 20 }, layers: [
      { name: "Depths turning", tex: "tex:portalArms", uvm: "polar", ptw: 0.5, tileU: 1, tileV: 0.5, panX: 0.05, panY: -0.12, tex2: "tex:perlin", t2m: "mul", t2s: 0.7, t2b: 2.2, t2X: -0.1, t2Y: 0.2, msk: "tex:discMask", ...HOLD, size: 440, pz: 2.5, ...G, bright: 0.9, duo: true, c0: "#ff70c8", c1: "#ff70c8", c2: "#a8208a", cmix: 1.2, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.1, dsY: 0.15 },
      { name: "Pool", tex: "tex:cursedPool", ...HOLD, fin: 0.08, fout: 0.08, size: 480, pz: 2, ...G, blend: "alpha", bright: 1.2, c0: "#ffffff", c1: "#ffffff", dst: "tex:perlin", dsU: 0.02, dsV: 0.02, dsX: 0.1, dsY: 0.1 },
      { name: "Cracks breathing", tex: "tex:cursedPool", ...HOLD, size: 480, pz: 3, ...G, bright: 0.8, c0: "#ff8aff", c1: "#ff8aff", tex2: "tex:perlin", t2m: "mul", t2s: 0.85, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.15, t2Y: 0.2, dst: "tex:perlin", dsU: 0.003, dsV: 0.003, dsX: 0.1, dsY: 0.1 },
      { name: "Dark mist", tex: "smokeAtlas", spawn: "loop", rate: 12, life: 1.9, lifeVar: 0.2, size: 130, sizeVar: 0.4, s0: 0.6, s1: 1.3, pz: 10, shape: "disc", radius: 170, vel: "radial", flat: 1, speed: 18, rotRand: true, spin: 12, blend: "alpha", c0: "#3a1a78", c1: "#0c0420", alpha: 0.26, fin: 0.35, fout: 0.5 },
      { name: "Souls rising", tex: "tex:wispTail", spawn: "loop", rate: 7, life: 1.2, lifeVar: 0.3, size: 26, sizeVar: 0.5, stretch: 2.6, s0: 0.4, s1: 0.7, pz: 4, shape: "disc", radius: 190, vel: "cone", cone: 14, speed: 80, speedVar: 0.4, align: "vel", bright: 2, c0: "#e07aff", c1: "#5a1ac8", fin: 0.3, fout: 0.5 },
      { name: "Embers", tex: "tex:softGlow", spawn: "loop", rate: 26, life: 1.5, lifeVar: 0.3, size: 5, sizeVar: 0.6, s1: 0, ease: "lin", pz: 4, shape: "disc", radius: 205, vel: "cone", cone: 24, speed: 60, speedVar: 0.6, turb: 14, bright: 9, c0: "#ff9aff", c1: "#7a1aff", fin: 0.2 },
      { name: "Veil on the rim", mesh: "mesh:flaredRing", tex: "tex:bladesUp", dis: "tex:fireTongues", ...HOLD, mscale: 2.05, spin: 30, tileU: 3, bright: 0.6, duo: true, c0: "#d86aff", c1: "#d86aff", c2: "#3a0a9a", cmix: 1.2, d0: 0.3, d1: 0.3, dfrom: 0, dsoft: 0.5, dtail: 0, dtu: 5, edge: 0, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.12, dsY: 0.7, dpY: 0.7 } ] }
  });
})();
