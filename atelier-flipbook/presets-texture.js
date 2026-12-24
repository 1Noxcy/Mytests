/* VFX All-in-One · presets-texture.js (v112) — every ready-made texture of the Texture tab, redrawn.
 * Same writing as presets-flipbook.js: AF.presetGraph(key, settings, n => { … }), n(type, parameters, inputs) ; nodes placed by presets-layout.js.
 * Masks stay gray (R = the mask, colored in the Unreal material), tileable textures stay tileable, each output keeps its name (N, H, R, BaseColor). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  const OUT = (alphaMode, ramp, more) => Object.assign({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode, acut: 0, ramp: ramp || GRAY }, more || {});
  const MASK = more => OUT("gray", GRAY, more), NRM = (nstr, more) => OUT("normal", GRAY, Object.assign({ nstr, ngreen: "dx", ntile: true }, more || {}));
  const WRAP = { seam: "wrap" };
  const add = (key, name, fn, more) => { TP[key] = AF.presetGraph("tex:" + key, Object.assign({ name, cell: 1024, output: "image" }, more || {}), fn); };
  const FIRE = [[0, "#100302"], [0.2, "#6b1204"], [0.42, "#e0440a"], [0.65, "#ff9a24"], [0.84, "#ffd970"], [1, "#fffbe8"]];
  const ICE = [[0, "#04162c"], [0.25, "#0c3f6e"], [0.5, "#2f86b8"], [0.75, "#9bdcf2"], [1, "#f8feff"]];
  const NEON = [[0, "#02041c"], [0.25, "#1230b0"], [0.5, "#2b83ff"], [0.76, "#a3e2ff"], [1, "#ffffff"]];
  const GOLD = [[0, "#120802"], [0.3, "#7a3f0a"], [0.58, "#d9a044"], [0.82, "#ffe7a8"], [1, "#fffdf4"]];
  const STONE = [[0, "#14110f"], [0.25, "#3f3831"], [0.5, "#7a6d5e"], [0.75, "#b5a48c"], [1, "#efe4cf"]];
  const mulN = (n, x, lo, hi, p) => { const z = n("noise", Object.assign({ kind: "fbm", freq: 5, oct: 5, evolve: 0, seed: 3 }, p || {})), r = n("ax_remap", { i0: 0.25, i1: 0.75, o0: lo, o1: hi, clamp: false }, { x: z }); return n("mul", {}, { a: x, b: r }); };

  /* ======== soft sprites and flashes (masks) ======== */
  add("softGlow", "Soft Glow", n => {
    const g = n("gradient", { kind: "radial" }), halo = n("ax_remap", { curve: "in", pow: 2.8, o1: 0.55 }, { x: g }), mid = n("ax_remap", { i0: 0.35, i1: 1, curve: "in", pow: 2.2, o1: 0.25 }, { x: g }), core = n("ax_remap", { i0: 0.78, i1: 0.97, curve: "smooth", o1: 0.3 }, { x: g });
    const a = n("add", {}, { a: halo, b: mid }), s = n("add", {}, { a, b: core });
    n("output", MASK(), { value: s });
  });
  add("starGlint", "Star Glint", n => {
    const uvH = n("uv", { tileX: 1, tileY: 8 }), uvV = n("uv", { tileX: 8, tileY: 1 });
    const a = n("shape", { shape: "circle", size: 0.48, soft: 0.01, inner: 1, offY: 3.5 }, { uv: uvH }), b = n("shape", { shape: "circle", size: 0.48, soft: 0.01, inner: 1, offX: 3.5 }, { uv: uvV });
    const pa = n("power", { in_b: 2.6 }, { a }), pb = n("power", { in_b: 2.6 }, { a: b }), cross = n("max", {}, { a: pa, b: pb });
    const g = n("gradient", { kind: "radial" }), glow = n("ax_remap", { curve: "in", pow: 5, o1: 0.7 }, { x: g }), core = n("ax_remap", { i0: 0.86, i1: 0.98, curve: "smooth" }, { x: g });
    const s = n("add", {}, { a: cross, b: glow }), t = n("max", {}, { a: s, b: core });
    n("output", MASK({ edge: 0.01 }), { value: t });
  });
  add("impactFlash", "Impact Flash (Rays)", n => {
    const r1 = n("ax_rays", { count: 26, width: 0.4, wrand: 0.7, inner: 0, len: 0.47, lrand: 0.7, taper: 1, soft: 0.6, flick: 0, seed: 11 }), r2 = n("ax_rays", { count: 48, width: 0.35, wrand: 0.8, inner: 0, len: 0.3, lrand: 0.8, taper: 1, soft: 0.8, flick: 0, seed: 5 });
    const z = n("zblur", { strength: 0.35, fade: 0.2 }, { x: r2 }), zl = n("mul", { in_b: 0.7 }, { a: z }), rays = n("max", {}, { a: r1, b: zl });
    const g = n("gradient", { kind: "radial" }), fall = n("ax_remap", { i0: 0.02, i1: 0.75, curve: "out", pow: 1.5 }, { x: g }), rf = n("mul", {}, { a: rays, b: fall });
    const core = n("ax_remap", { i0: 0.55, i1: 0.95, curve: "in", pow: 1.6 }, { x: g }), halo = n("ax_remap", { curve: "in", pow: 4, o1: 0.4 }, { x: g });
    const a = n("add", {}, { a: rf, b: core }), b = n("add", {}, { a, b: halo });
    n("output", MASK({ edge: 0.02 }), { value: b });
  });
  add("muzzleFront", "Muzzle Flash (Front)", n => {
    const w = n("warp", { strength: 0.05, wscale: 5, evolve: 0 }), star = n("shape", { shape: "star", size: 0.45, starRf: 0.3, soft: 0.02, inner: 0.9, rot: 8 }, { uv: w });
    const rays = n("ax_rays", { count: 22, width: 0.3, wrand: 0.7, inner: 0, len: 0.46, lrand: 0.7, taper: 1, soft: 0.7, flick: 0, seed: 3 }), rl = n("mul", { in_b: 0.75 }, { a: rays }), m = n("max", {}, { a: star, b: rl });
    const nz = n("ax_wnoise", { kind: "turb", freq: 4, oct: 5, warp: 0.6, evolve: 0, seed: 4 }), torn = n("st_slope", { amount: 20, mode: "0", samples: "32" }, { x: m, slope: nz });
    const z = n("zblur", { strength: 0.3, fade: 0.2 }, { x: torn }), lit = mulN(n, z, 0.65, 1.2, { freq: 7, seed: 8 });
    const g = n("gradient", { kind: "radial" }), core = n("ax_remap", { i0: 0.6, i1: 0.98, curve: "in", pow: 1.5, o1: 0.9 }, { x: g }), halo = n("ax_remap", { curve: "in", pow: 4, o1: 0.35 }, { x: g });
    const a = n("add", {}, { a: lit, b: core }), b = n("add", {}, { a, b: halo });
    n("output", OUT("black", FIRE, { edge: 0.02, lo: 0.02 }), { value: b });
  });
  add("muzzleSide", "Muzzle Flash (Side)", n => {
    const w = n("warp", { strength: 0.035, wscale: 5, evolve: 0 }), J = (rot, size, tip, offY) => n("shape", { shape: "drop", size, tip, soft: 0.02, inner: 0.8, aspect: 1.6, offX: -0.3, offY, rot }, { uv: w });
    const a = J(-90, 0.085, 4.6, 0), b = J(-72, 0.05, 4, 0.03), c = J(-108, 0.05, 4, -0.03), m1 = n("max", {}, { a, b }), m = n("max", {}, { a: m1, b: c });
    const nz = n("ax_wnoise", { kind: "turb", freq: 5, oct: 5, warp: 0.6, evolve: 0, seed: 6 }), torn = n("st_slope", { amount: 18, mode: "0", samples: "32" }, { x: m, slope: nz }), bl = n("dblur", { len: 70, angle: 0, oneSide: true, fade: 0.6 }, { x: torn }), mx = n("max", {}, { a: torn, b: bl }), lit = mulN(n, mx, 0.8, 1.6, { freq: 8, seed: 2 });
    const g = n("gradient", { kind: "radial", offX: -0.31, scale: 0.5 }), core = n("ax_remap", { curve: "in", pow: 2.2, o1: 0.95 }, { x: g }), s = n("add", {}, { a: lit, b: core });
    n("output", OUT("black", FIRE, { edge: 0.04, lo: 0.02 }), { value: s });
  });
  add("shockwave", "Shockwave Ring", n => {
    const nz = n("noise", { kind: "fbm", freq: 6, oct: 5, evolve: 0, seed: 3 }), wob = n("ax_remap", { o0: -0.03, o1: 0.03 }, { x: nz }), g0 = n("gradient", { kind: "radial" }), g = n("add", {}, { a: g0, b: wob });
    const front = n("ax_remap", { i0: 0.07, i1: 0.13, curve: "bump", pow: 2 }, { x: g }), nb = n("ax_remap", { i0: 0.3, i1: 0.7, o0: 0.25, o1: 1 }, { x: nz }), fr = n("mul", {}, { a: front, b: nb });
    const tail = n("ax_remap", { i0: 0.6, i1: 0.1, curve: "in", pow: 2.4 }, { x: g }), cut = n("ax_remap", { i0: 0.07, i1: 0.12, curve: "smooth" }, { x: g }), st = n("ax_streak", { dir: "out", count: 46, stretch: 4, speed: 0, wob: 0.2, thin: 0.2, seed: 5 });
    const t1 = n("mul", {}, { a: tail, b: st }), t2 = n("mul", {}, { a: t1, b: cut }), m = n("max", {}, { a: fr, b: t2 }), gl = n("st_glow", { thr: 0.3, radius: 16, amt: 0.3, core: 1 }, { x: m });
    n("output", MASK({ edge: 0.02 }), { value: gl });
  });
  add("ripples", "Water Ripple Rings", n => {
    const w = n("warp", { strength: 0.018, wscale: 3, evolve: 0 }), wave = n("ax_wave", { dir: "rings", form: "sine", count: 8, speed: 0, wob: 0 }, { uv: w }), sharp = n("power", { in_b: 2.6 }, { a: wave });
    const g = n("gradient", { kind: "radial" }), fade = n("ax_remap", { i0: 0.02, i1: 0.8, curve: "smooth" }, { x: g }), m = n("mul", {}, { a: sharp, b: fade }), brk = mulN(n, m, 0.5, 1.15, { freq: 3, oct: 3, seed: 7 });
    n("output", MASK({ edge: 0.01 }), { value: brk });
  });
  add("sparkStreak", "Spark Streak", n => {
    const uvA = n("uv", { tileX: 8, tileY: 1 });
    const body = n("shape", { shape: "drop", size: 0.14, tip: 4, soft: 0.05, inner: 1, offX: 3.5, offY: 0.14, rot: 180 }, { uv: uvA });
    const g = n("gradient", { kind: "radial", offX: 3.5, offY: 0.12, scale: 0.7 }, { uv: uvA }), head = n("ax_remap", { curve: "in", pow: 1.6 }, { x: g });
    const soft = n("dblur", { len: 60, angle: -90, oneSide: true, fade: 0.9 }, { x: body }), m = n("max", {}, { a: body, b: soft }), s = n("add", {}, { a: m, b: head }), gl = n("st_glow", { thr: 0.3, radius: 9, amt: 0.4, core: 1 }, { x: s });
    n("output", MASK({ edge: 0.02 }), { value: gl });
  });
  // v125: the head is on the left (U = 0), the blade edge at the top (V = 1). Everything thins out toward the tail and toward the inside: a mesh covered with it is never one flat color
  // U = 1 is the head of the blade, U = 0 its tail ; the sharp edge is at V = 0. Head cut in a point, so the sweep never shows a square end
  const slashUV = n => { const u = n("gradient", { kind: "linear", rot: 270 }), e = n("gradient", { kind: "linear", rot: 180 }), lean = n("mul", { in_b: 0.32 }, { a: e }), x = n("sub", {}, { a: u, b: lean }), head = n("ax_remap", { i0: 0.67, i1: 0.58, curve: "smooth" }, { x }); return { u, e, head }; };
  const streaks = (n, c1, c2, seed) => { const a = n("ax_streak", { dir: "right", count: c1, stretch: 1, speed: 0, wob: 0.22, thin: 0.35, seed }), b = n("ax_streak", { dir: "right", count: c2, stretch: 1, speed: 0, wob: 0.12, thin: 0.5, seed: seed + 5 }); return n("lerp", { in_alpha: 0.4 }, { a, b }); };
  add("slashTrail", "Slash Trail (sharp edge, torn inside)", n => {
    const { u, e, head } = slashUV(n), tail = n("ax_remap", { i0: 0.05, i1: 0.9, curve: "in", pow: 1.4 }, { x: u }), inside = n("ax_remap", { i0: 0.25, i1: 0.95, curve: "in", pow: 2 }, { x: e }), top = n("ax_remap", { i0: 1, i1: 0.96, curve: "smooth" }, { x: e });
    const det = n("ax_remap", { o0: 0.05, o1: 1.3, clamp: false }, { x: streaks(n, 18, 44, 4) }), body = n("mul", {}, { a: inside, b: det }), blade = n("ax_remap", { i0: 0.86, i1: 0.99, curve: "bump", pow: 2 }, { x: e }), m1 = n("add", {}, { a: body, b: blade }), m2 = n("mul", {}, { a: m1, b: tail }), m3 = n("mul", {}, { a: m2, b: head }), m = n("mul", {}, { a: m3, b: top });
    n("output", MASK({ edge: 0.01 }), { value: m });
  });
  add("slashSmear", "Slash Smear (wide streaks, for the second layer)", n => {
    const { u, e, head } = slashUV(n), tail = n("ax_remap", { i0: 0.02, i1: 0.75, curve: "smooth" }, { x: u }), band = n("ax_remap", { i0: 0.05, i1: 0.9, curve: "smooth" }, { x: e }), top = n("ax_remap", { i0: 1, i1: 0.94, curve: "smooth" }, { x: e });
    const det = n("ax_remap", { i0: 0.12, i1: 0.8, o0: 0, o1: 1.1, clamp: false }, { x: streaks(n, 9, 26, 13) }), m1 = n("mul", {}, { a: band, b: det }), m2 = n("mul", {}, { a: m1, b: tail }), m3 = n("mul", {}, { a: m2, b: head }), m = n("mul", {}, { a: m3, b: top });
    n("output", MASK({ edge: 0.01 }), { value: m });
  });
  add("healCross", "Heal cross (one particle)", n => {
    const c = n("ms_shape", { kind: "cross", size: 0.26, thick: 0.085, soft: 0.02 }), halo = n("gblur", { radius: 40 }, { x: c }), hl = n("mul", { in_b: 0.6 }, { a: halo }), b = n("gblur", { radius: 9 }, { x: c }), core = n("ax_remap", { i0: 0.35, i1: 1, o0: 0.55, o1: 1 }, { x: b }), body = n("mul", {}, { a: c, b: core }), m = n("max", {}, { a: body, b: hl });
    n("output", MASK({ edge: 0.04 }), { value: m });
  });
  add("trail", "Trail Gradient (Slash)", n => {
    const fu = n("gradient", { kind: "linear", rot: 90 }), eu = n("ax_remap", { curve: "in", pow: 1.3 }, { x: fu }), gv = n("gradient", { kind: "linear" }), band = n("ax_remap", { i0: 0.03, i1: 0.97, curve: "bump" }, { x: gv });
    const st = n("ax_streak", { dir: "right", count: 14, stretch: 1, speed: 0, wob: 0.18, thin: 0.3, seed: 2 }), fine = n("ax_streak", { dir: "right", count: 32, stretch: 1, speed: 0, wob: 0.1, thin: 0.45, seed: 9 }), fl = n("mul", { in_b: 0.6 }, { a: fine }), s = n("max", {}, { a: st, b: fl }), det = n("lerp", { in_a: 0.18, in_b: 1.25 }, { alpha: s });
    const edge = n("ax_remap", { i0: 0.8, i1: 0.94, curve: "bump", pow: 2, o1: 0.7 }, { x: gv }), m1 = n("mul", {}, { a: band, b: det }), m2 = n("add", {}, { a: m1, b: edge }), m = n("mul", {}, { a: m2, b: eu });
    n("output", MASK({ edge: 0.01 }), { value: m });
  });

  /* ======== smoke, liquids, splashes ======== */
  add("smokePuff", "Smoke Puff", n => {
    const w = n("warp", { strength: 0.12, wscale: 3, evolve: 0 }), g = n("gradient", { kind: "radial", scale: 0.95 }, { uv: w }), mask = n("ax_remap", { i0: 0.02, i1: 0.62, curve: "smooth" }, { x: g });
    const nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 6, warp: 0.45, evolve: 0, seed: 6 }), c = n("ax_cells", { kind: "blob", freq: 5, seed: 4 }), mixd = n("lerp", { in_alpha: 0.4 }, { a: nz, b: c }), det = n("ax_remap", { i0: 0.2, i1: 0.8, o0: 0.1, o1: 1.2, clamp: false }, { x: mixd });
    const m = n("mul", {}, { a: mask, b: det }), s = n("st_slope", { amount: 20, mode: "0", samples: "32" }, { x: m, slope: nz });
    n("output", MASK({ lo: 0.03, hi: 0.9, edge: 0.02 }), { value: s });
  });
  add("wispySmoke", "Wispy smoke (Slope Blur)", n => {
    const s = n("shape", { shape: "circle", size: 0.27, soft: 0.1, inner: 0.9 }), nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 5, warp: 0.6, evolve: 0, seed: 12 });
    const holes = n("ax_remap", { i0: 0.28, i1: 0.78, o0: 0.05, o1: 1 }, { x: nz }), body = n("mul", {}, { a: s, b: holes }), a = n("st_slope", { amount: 64, mode: "0", samples: "64" }, { x: body, slope: nz }), b = n("st_curl", { amount: 80, mode: "0", angle: 90, samples: "64" }, { x: a, slope: nz });
    n("output", MASK({ lo: 0.01, hi: 0.4, edge: 0.03 }), { value: b });
  });
  add("litSmoke", "Lit smoke puff (Lighting)", n => {
    const B = [[-0.05, 0.06, 0.2], [0.11, 0.1, 0.16], [0.03, -0.08, 0.19], [-0.17, -0.04, 0.13], [-0.16, 0.16, 0.1], [0.06, 0.23, 0.1], [0.22, -0.02, 0.1], [0.17, -0.17, 0.1], [-0.1, -0.19, 0.11]].map(([offX, offY, size]) => n("shape", { shape: "circle", size, offX, offY, soft: 0.02, inner: 1 }));
    const cone = B.reduce((a, b) => n("max", {}, { a, b })), r = n("ax_remap", { curve: "out", pow: 2 }, { x: cone }), dome = n("um_sqrt", {}, { x: r }), nz = n("noise", { kind: "fbm", freq: 7, oct: 5, evolve: 0, seed: 3 }), h = n("st_slope", { amount: 24, mode: "0", samples: "32" }, { x: dome, slope: nz });
    const l = AF.presetCloud.cloudLight(n, h), a = n("ax_remap", { i0: 0.02, i1: 0.5, curve: "smooth" }, { x: h });
    n("output", OUT("color", [[0, "#1c1f27"], [0.35, "#4a505e"], [0.7, "#979eac"], [1, "#eef0f4"]], { lo: 0.12, hi: 0.95, edge: 0.02 }), { value: l, alpha: a });
  });
  add("metaballs", "Liquid blobs (Smooth Union)", n => {
    const B = (x, y, size) => n("shape", { shape: "circle", size, soft: 0.2, offX: x, offY: y }), u = (a, b) => n("st_smooth", { mode: "0", k: 1 }, { a, b });
    const f = u(u(u(B(-0.13, 0.08, 0.15), B(0.15, -0.08, 0.11)), B(0.06, 0.22, 0.06)), B(-0.17, -0.22, 0.055));
    const cov = n("smooth", { edge: 0.5, soft: 0.006 }, { x: f }), h0 = n("ax_remap", { i0: 0.5, i1: 1, curve: "out", pow: 2 }, { x: f }), h1 = n("um_sqrt", {}, { x: h0 }), h = n("gblur", { radius: 5 }, { x: h1 });
    const l = n("st_light", { az: 125, el: 45, bump: 44, mode: "1", amb: 0, mask: false }, { x: h }), sp = n("power", { in_b: 22 }, { a: l }), base = n("mul", { in_b: 0.72 }, { a: l }), v = n("add", {}, { a: base, b: sp });
    n("output", OUT("color", [[0, "#062b0a"], [0.35, "#1c8a2a"], [0.65, "#7be03a"], [0.85, "#d8ff8a"], [1, "#ffffff"]], { lo: 0.12 }), { value: v, alpha: cov });
  });
  const wet = (n, s, ramp, bump) => { const b = n("gblur", { radius: 7 }, { x: s }), l = n("st_light", { az: 125, el: 42, bump, mode: "1", amb: 0, mask: false }, { x: b }), sp = n("power", { in_b: 20 }, { a: l }), base = n("mul", { in_b: 0.7 }, { a: l }), v = n("add", {}, { a: base, b: sp }), a = n("ax_remap", { i0: 0.3, i1: 0.6 }, { x: s }); n("output", OUT("color", ramp, { lo: 0.1, edge: 0.01 }), { value: v, alpha: a }); };
  add("paintSplat", "Paint splat (Splash)", n => {
    const s = n("sp_splash", { size: 0.14, spikes: 20, slen: 0.95, swid: 0.62, drops: 54, dsize: 0.9, spread: 0.95, wobble: 0.4, swob: 0.4, soft: 0.05, seed: 3 });
    wet(n, s, [[0, "#4a0416"], [0.35, "#c2123c"], [0.65, "#ff4a5e"], [0.88, "#ffb0a8"], [1, "#ffffff"]], 40);
  });
  add("inkSplat", "Ink splat: wobbly jets and long orbs (Splash)", n => {
    const s = n("sp_splash", { size: 0.12, wobble: 0.5, wdet: 1.8, spread: 1, soft: 0.03, seed: 12, spikes: 26, slen: 1.05, swid: 0.42, stip: 0.18, svar: 1, swob: 0.6, tips: 0.9, tw: 0.7, tl: 2, tgap: 1, twob: 0.35, drops: 72, dsize: 0.7, dvar: 1, dlen: 2.2, dwob: 0.5 });
    const nz = n("noise", { kind: "fbm", freq: 6, oct: 5, evolve: 0, seed: 3 }), d = n("distort", { strength: 0.018, mode: "center" }, { src: s, map: nz }), b = n("gblur", { radius: 16 }, { x: d }), w = n("mul", {}, { a: b, b: nz }), wash = n("mul", { in_b: 0.8 }, { a: w }), m = n("max", {}, { a: d, b: wash });
    n("output", MASK({ edge: 0.01 }), { value: m });
  });
  add("toonCloud", "Toon cloud in two tones (If)", n => {
    const B = [[-0.29, -0.06, 0.095], [-0.17, 0.02, 0.135], [0, 0.085, 0.175], [0.18, 0.02, 0.14], [0.31, -0.065, 0.09], [-0.04, -0.06, 0.13], [0.12, -0.08, 0.1]].map(([offX, offY, size]) => n("shape", { shape: "circle", size, offX, offY, soft: 0.002, inner: 1 }));
    const cone = B.reduce((a, b) => n("max", {}, { a, b })), r = n("ax_remap", { curve: "out", pow: 2 }, { x: cone }), dome = n("um_sqrt", {}, { x: r }), b = n("gblur", { radius: 3 }, { x: dome }), l = n("st_light", { az: 115, el: 42, bump: 44, mode: "1", amb: 0, mask: false }, { x: b });
    const uv = n("uv"), sp = n("split", {}, { uv }), base = n("smooth", { edge: 0.365, soft: 0.002 }, { x: [sp, "y"] }), hard = n("smooth", { edge: 0.02, soft: 0.02 }, { x: cone }), cov = n("mul", {}, { a: hard, b: base });
    const t = n("um_if", { in_b: 0.6, in_gt: 1, in_eq: 1, in_lt: 0.45 }, { a: l });
    n("output", OUT("color", [[0, "#5a74b8"], [0.45, "#a4bdec"], [1, "#ffffff"]]), { value: t, alpha: cov });
  });
  add("scatterBubbles", "Bubbles (Tile Sampler)", n => {
    const rim = n("shape", { shape: "ring", size: 0.36, thick: 0.02, soft: 0.05 }), hl = n("shape", { shape: "circle", size: 0.055, aspect: 1.5, soft: 0.05, offX: -0.15, offY: 0.17, rot: 0 }), hl2 = n("shape", { shape: "circle", size: 0.025, soft: 0.03, offX: 0.15, offY: -0.18 }), body = n("shape", { shape: "circle", size: 0.36, soft: 0.02 }), bl = n("mul", { in_b: 0.1 }, { a: body });
    const a = n("max", {}, { a: rim, b: hl }), b = n("max", {}, { a, b: hl2 }), one = n("max", {}, { a: b, b: bl });
    const t = n("st_tiles", { nx: 6, ny: 6, scale: 1, scaleRand: 0.75, posRand: 0.9, rot: 0, rotRand: 0, fill: 0.75, valRand: 0.3, blend: "0", seed: 4 }, { x: one }), t2 = n("st_tiles", { nx: 14, ny: 14, scale: 0.8, scaleRand: 0.7, posRand: 1, rot: 0, rotRand: 0, fill: 0.55, valRand: 0.6, blend: "0", seed: 9 }, { x: one });
    const m = n("max", {}, { a: t, b: t2 });
    n("output", MASK(), { value: m });
  }, WRAP);
  add("randomLeaves", "Leaf pattern without repetition (Random Tile)", n => AF.presetLeaves(n, 5, OUT), WRAP);

  /* ======== slashes, energy, magic ======== */
  add("swordSlash", "Sword slash (More Shapes)", n => {
    const s = n("ms_shape", { kind: "slash", size: 0.38, thick: 0.13, span: 190, taper: 1.1, soft: 0.02, inner: 0, rot: 20 }), e = n("ms_shape", { kind: "slash", size: 0.425, thick: 0.014, span: 190, taper: 1.2, soft: 0.004, inner: 0, rot: 20 });
    const st = n("ax_streak", { dir: "around", count: 26, stretch: 1, speed: 0, wob: 0.2, thin: 0.25, seed: 4 }), sr = n("ax_remap", { o0: 0.12, o1: 0.95 }, { x: st }), body = n("mul", {}, { a: s, b: sr });
    const m = n("max", {}, { a: body, b: e }), bl = n("rblur", { amount: 22 }, { x: m }), both = n("max", {}, { a: m, b: bl }), g = n("st_glow", { thr: 0.3, radius: 20, amt: 0.4, core: 1 }, { x: both });
    n("output", MASK({ edge: 0.02 }), { value: g });
  });
  add("arcSlash", "Curved slash from a straight gradient (Arc Bend)", n => {
    const arc = n("uv_arc", { start: 215, sweep: 190, cw: true, rad: 0.32, th: 0.2, cx: 0, cy: -0.06 }), sp = n("split", {}, { uv: [arc, "uv"] });
    const tail = n("power", { in_b: 1.5 }, { a: [sp, "x"] }), tip = n("ax_remap", { i0: 1, i1: 0.93, curve: "smooth" }, { x: [sp, "x"] }), len = n("mul", {}, { a: tail, b: tip });
    const wave = n("um_sine", { fn: "0", period: 2, unit: false }, { x: [sp, "y"] }), st = n("ax_streak", { dir: "right", count: 16, stretch: 1, speed: 0, wob: 0.2, thin: 0.25, seed: 5 }, { uv: [arc, "uv"] }), sr = n("ax_remap", { o0: 0.25, o1: 1.05, clamp: false }, { x: st }), body = n("mul", {}, { a: wave, b: sr });
    const edge = n("ax_remap", { i0: 0.76, i1: 0.94, curve: "bump", pow: 2 }, { x: [sp, "y"] }), all = n("max", {}, { a: body, b: edge }), m = n("mul", {}, { a: all, b: len }), cut = n("mul", {}, { a: m, b: [arc, "mask"] }), g = n("st_glow", { thr: 0.2, radius: 20, amt: 0.6, core: 1 }, { x: cut });
    n("output", OUT("black", NEON, { edge: 0.02 }), { value: g });
  });
  add("electric", "Electric Veins (Tileable)", n => {
    const w = n("warp", { strength: 0.08, wscale: 3, evolve: 0 }), a = n("noise", { kind: "ridged", freq: 3, oct: 4, evolve: 0, seed: 4 }, { uv: w }), b = n("noise", { kind: "ridged", freq: 6, oct: 5, evolve: 0, seed: 9 }, { uv: w });
    const t1 = n("ax_remap", { i0: 0.86, i1: 1, curve: "in", pow: 3 }, { x: a }), halo = n("ax_remap", { i0: 0.55, i1: 1, curve: "in", pow: 3, o1: 0.28 }, { x: a }), t2 = n("ax_remap", { i0: 0.9, i1: 1, curve: "in", pow: 3, o1: 0.5 }, { x: b });
    const m = n("max", {}, { a: t1, b: t2 }), s = n("add", {}, { a: m, b: halo });
    n("output", MASK(), { value: s });
  }, WRAP);
  add("colorOrb", "Magic orb in color (Colorize + Color Blend)", n => {
    const HEX = (cols, pos) => { const o = { amode: "value" }; cols.forEach((h, i) => { const v = parseInt(h.slice(1), 16); Object.assign(o, { ["p" + i]: pos[i], ["r" + i]: (v >> 16) / 255, ["g" + i]: (v >> 8 & 255) / 255, ["b" + i]: (v & 255) / 255 }); }); return o; };
    const tw = n("ax_twirl", { in_amt: 0.7, rad: 0.5 }), nz = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 5, warp: 0.7, evolve: 0, seed: 4 }, { uv: tw }), disc = n("shape", { shape: "circle", size: 0.3, soft: 0.012 }), g = n("gradient", { kind: "radial" });
    const gas = n("ax_remap", { i0: 0.35, i1: 1, o0: 0.04, o1: 0.5, curve: "in", pow: 3 }, { x: nz }), rim = n("ax_remap", { i0: 0.62, i1: 0.38, curve: "in", pow: 3, o1: 0.35 }, { x: g }), core = n("ax_remap", { i0: 0.74, i1: 1, curve: "in", pow: 2, o1: 0.55 }, { x: g }), a = n("add", {}, { a: gas, b: rim }), b = n("add", {}, { a, b: core }), orb = n("mul", {}, { a: b, b: disc });
    const hl = n("shape", { shape: "circle", size: 0.045, aspect: 0.6, soft: 0.04, offX: -0.11, offY: 0.16, rot: 0 }), lit = n("max", {}, { a: orb, b: hl });
    const halo = n("st_glow", { thr: 0.02, radius: 46, amt: 1.5, core: 0 }, { x: disc }), c1 = n("st_colorize", HEX(["#160634", "#6a2cf0", "#ff8ae2", "#ffffff"], [0, 0.3, 0.68, 1]), { x: lit, a: disc }), c2 = n("st_colorize", HEX(["#000814", "#0a4bd6", "#36d8ff", "#c8f6ff"], [0, 0.4, 0.85, 1]), { x: [halo, "glow"] });
    const mix = n("st_cblend", { mode: "0", op: 1 }, { b: c2, t: c1 });
    n("output", OUT("color", GRAY, { edge: 0.02 }), { rgba: mix });
  });
  add("magicCircle", "Magic Circle", n => {
    const R = (size, thick) => n("shape", { shape: "ring", size, thick, soft: 0.0015 }), M = (a, b) => n("max", {}, { a, b });
    const ticks = n("ax_rays", { count: 72, width: 0.16, wrand: 0, inner: 0.425, len: 0.016, lrand: 0.5, taper: 0, soft: 0, flick: 0, seed: 7 }), rings = M(M(M(R(0.46, 0.005), R(0.41, 0.0025)), M(R(0.285, 0.004), R(0.1, 0.003))), ticks);
    const glyph = n("rr_repeat", { n: 12, rad: 0.347, sc: 1 }), circ = n("shape", { shape: "ring", size: 0.03, thick: 0.002, soft: 0.0015 }, { uv: glyph }), dia = n("ms_shape", { kind: "cross", size: 0.022, thick: 0.004, soft: 0.0015, rot: 45 }, { uv: glyph });
    const t1 = n("ms_shape", { kind: "poly", sides: 3, size: 0.275, soft: 0.001 }), t2 = n("ms_shape", { kind: "poly", sides: 3, size: 0.275, soft: 0.001, rot: 180 }), l1 = n("edge", { width: 2.6 }, { x: t1 }), l2 = n("edge", { width: 2.6 }, { x: t2 });
    const uv8 = n("rr_repeat", { n: 6, rad: 0.245, sc: 1 }), dots = n("shape", { shape: "circle", size: 0.009, soft: 0.002 }, { uv: uv8 }), core = n("shape", { shape: "star", size: 0.07, starRf: 0.45, soft: 0.0015 }), cl = n("edge", { width: 2.2 }, { x: core });
    const all = M(M(M(rings, circ), M(dia, dots)), M(M(l1, l2), cl)), g = n("st_glow", { thr: 0.3, radius: 9, amt: 0.45, core: 1 }, { x: all });
    n("output", MASK({ edge: 0.01 }), { value: g });
  });
  const BRK = 2, S_ = 1, path = (n, pts, more) => n("sk_path", AF.presetPath(pts, more));
  add("pathArrow", "Glowing arrow glyph (Path Stroke)", n => {
    const a = path(n, [[0.5, 0.95, 0.3, S_], [0.552, 0.82, 1, 0], [0.575, 0.69, 1.4, S_], [0.5, 0.735, 0.8, S_ | BRK], [0.5, 0.735, 1, 0], [0.5, 0.07, 0.4, S_ | BRK], [0.5, 0.29, 1, 0], [0.43, 0.2, 0.2, S_ | BRK], [0.5, 0.21, 1, 0], [0.43, 0.12, 0.2, S_ | BRK], [0.5, 0.86, 0.3, S_], [0.5, 0.735, 0.7, S_ | BRK]], { mirror: true, width: 0.013 });
    const g = n("st_glow", { thr: 0.2, radius: 22, amt: 0.8, core: 1 }, { x: a });
    n("output", OUT("black", GOLD, { edge: 0.02 }), { value: g });
  });
  add("pathGothic", "Gothic ability frame (Path Stroke, mirrored)", n => {
    const a = path(n, AF.pathShapes["Gothic frame"].pts, { mirror: true, width: 0.02 }), b = path(n, [[0.5, 0.86, 0.2, S_], [0.545, 0.8, 1, 0], [0.5, 0.72, 0.2, S_ | BRK], [0.5, 0.2, 0.1, S_], [0.6, 0.13, 1, 0], [0.7, 0.07, 0.1, S_ | BRK], [0.5, 0.15, 0.1, S_], [0.57, 0.09, 0.8, 0], [0.62, 0.045, 0.1, S_ | BRK]], { mirror: true, width: 0.011 });
    const m = n("max", {}, { a, b }), g = n("st_glow", { thr: 0.2, radius: 20, amt: 0.7, core: 1 }, { x: m });
    n("output", OUT("black", [[0, "#000000"], [0.35, "#5a6f9c"], [0.7, "#d6e4ff"], [1, "#ffffff"]], { edge: 0.01 }), { value: g });
  });
  add("pathOutline", "Neon outline of a shape (Outline)", n => {
    const s = n("shape", { shape: "star", size: 0.34, starRf: 0.48 }), r = n("st_round", { radius: 7, thr: 0.5, soft: 0.01 }, { x: s }), o = n("sk_outline", { w: 5, side: "2", soft: 0.6, glowW: 10, glowA: 0.4 }, { x: r }), i = n("shape", { shape: "star", size: 0.25, starRf: 0.48 }), ir = n("st_round", { radius: 5, thr: 0.5, soft: 0.01 }, { x: i }), io = n("sk_outline", { w: 1.6, side: "2", soft: 0.5, glowW: 4, glowA: 0.3 }, { x: ir }), il = n("mul", { in_b: 0.6 }, { a: io });
    const m = n("max", {}, { a: o, b: il }), g = n("st_glow", { thr: 0.3, radius: 34, amt: 1, core: 1 }, { x: m });
    n("output", OUT("black", [[0, "#12021c"], [0.25, "#7a0f8c"], [0.5, "#ff2fae"], [0.76, "#ffa6dc"], [1, "#ffffff"]], { edge: 0.02 }), { value: g });
  });
  add("mirrorOrnament", "Mirrored ornament from one motif (UV Wrap Mode)", n => {
    const uv = n("uv", { tileX: 2, tileY: 2 }), w = n("uv_wrap", { mu: "1", mv: "1" }, { uv }), I = { uv: [w, "uv"] };
    const S = (size, thick, turns, offX, offY, rot) => n("ms_shape", { kind: "spiral", size, thick, turns, offX, offY, rot, soft: 0.004 }, I), D = (size, offX, offY, rot) => n("shape", { shape: "drop", size, tip: 3.4, offX, offY, rot, soft: 0.004 }, I), C = (size, offX, offY) => n("shape", { shape: "circle", size, offX, offY, soft: 0.004 }, I), M = (a, b) => n("max", {}, { a, b });
    const big = S(0.3, 0.032, 2.1, 0.16, 0.14, 200), small = S(0.17, 0.024, 1.7, -0.27, -0.24, 20), leaf = D(0.065, -0.24, 0.24, 45), leaf2 = D(0.05, 0.28, -0.28, 225), frame = n("shape", { shape: "ring", size: 0.7, thick: 0.014, offX: 0.5, offY: 0.5, soft: 0.004 }, I), pearl = C(0.045, 0.5, -0.5), pearl2 = C(0.045, -0.5, 0.5), rose = C(0.09, 0.5, 0.5);
    const m = M(M(M(big, small), M(leaf, leaf2)), M(M(frame, rose), M(pearl, pearl2))), bl = n("gblur", { radius: 3, tile: true }, { x: m }), l = n("st_light", { az: 125, el: 45, bump: 20, mode: "1", amb: 0.15, mask: false, tile: true }, { x: bl }), v = n("mul", {}, { a: l, b: m }), g = n("st_glow", { thr: 0.3, radius: 14, amt: 0.35, core: 1, tile: true }, { x: v });
    n("output", OUT("black", GOLD), { value: g });
  }, WRAP);
  add("shuriken", "Petals (Radial Repeat)", n => {
    const petal = (k, rad, size, rot) => { const u0 = rot ? n("rotator", { turns: 0, angle: rot }) : null, uv = n("rr_repeat", { n: k, rad, sc: 1 }, u0 ? { uv: u0 } : {}); return n("shape", { shape: "circle", size, aspect: 2, soft: 0.004, inner: 0.9 }, { uv }); };
    const a = petal(8, 0.25, 0.085), b = petal(8, 0.17, 0.066, 22.5), al = n("um_sqrt", {}, { x: a }), a1 = n("mul", { in_b: 0.7 }, { a: al }), bl = n("um_sqrt", {}, { x: b }), covb = n("smooth", { edge: 0.03, soft: 0.02 }, { x: b }), over = n("lerp", {}, { a: a1, b: bl, alpha: covb });
    const c = n("shape", { shape: "circle", size: 0.05, soft: 0.004, inner: 0.6 }), dots = n("ax_rays", { count: 20, width: 0.3, wrand: 0, inner: 0.06, len: 0.05, lrand: 0.5, taper: 0.4, soft: 0.2, flick: 0, seed: 3 }), m1 = n("max", {}, { a: over, b: dots }), m = n("max", {}, { a: m1, b: c });
    n("output", MASK({ edge: 0.02 }), { value: m });
  });
  add("segBar", "Segmented energy bar (Fmod + Step + Ceil)", n => {
    const uv = n("uv"), sp = n("split", {}, { uv }), k = n("ax_remap", { i0: 0.05, i1: 0.95, o0: 0, o1: 10 }, { x: [sp, "x"] }), fm = n("um_fmod", { in_b: 1 }, { a: k }), gap = n("um_step", { in_y: 0.14 }, { x: fm }), up = n("um_round", { m: "1" }, { x: k }), lv = n("div", { in_b: 10 }, { a: up });
    const band = n("ax_remap", { i0: 0.34, i1: 0.66, curve: "bump", pow: 1 }, { x: [sp, "y"] }), bar = n("ax_remap", { i0: 0.02, i1: 0.05 }, { x: band }), gloss = n("ax_remap", { o0: 0.5, o1: 1 }, { x: band }), seg = n("mul", {}, { a: gap, b: bar }), al = n("mul", {}, { a: seg, b: gloss }), g = n("st_glow", { thr: 0.3, radius: 14, amt: 0.6, core: 1 }, { x: al });
    n("output", OUT("black", [[0, "#ff2447"], [0.35, "#ff8a1f"], [0.65, "#ffe04a"], [1, "#4dffa0"]], { edge: 0.02 }), { value: lv, alpha: g });
  }, { cell: 512 });
  add("groundCracks", "Ground impact cracks (decal)", n => {
    const c = n("ck_cracks", { count: 9, len: 0.44, thick: 0.02, taper: 1.3, wob: 0.55, det: 13, br: 3, blen: 0.55, crater: 0.025, grow: 1, soft: 0.5, seed: 3 }), nz = n("noise", { kind: "fbm", freq: 12, oct: 4, evolve: 0, seed: 5 }), d = n("distort", { strength: 0.012, mode: "center" }, { src: c, map: nz }), dust = n("gblur", { radius: 14 }, { x: d }), dn = n("mul", {}, { a: dust, b: nz }), dl = n("mul", { in_b: 0.9 }, { a: dn }), m = n("max", {}, { a: d, b: dl });
    n("output", MASK({ edge: 0.02, lo: 0.02 }), { value: m });
  });
  add("scorchDecal", "Scorch mark decal (soot alpha)", n => {
    const g = n("gradient", { kind: "radial" }), nz = n("noise", { kind: "fbm", freq: 6, oct: 6, evolve: 0, seed: 3 }), rays = n("ax_rays", { count: 40, width: 0.6, wrand: 0.9, inner: 0.02, len: 0.44, lrand: 0.8, taper: 1, soft: 1, flick: 0, seed: 4 }), rd = n("distort", { strength: 0.04, mode: "center" }, { src: rays, map: nz }), rs = n("gblur", { radius: 3 }, { x: rd });
    const rl = n("mul", { in_b: 0.4 }, { a: rs }), gn = n("mul", { in_b: 0.55 }, { a: nz }), a1 = n("add", {}, { a: g, b: gn }), a2 = n("add", {}, { a: a1, b: rl }), soot = n("ax_remap", { i0: 0.42, i1: 1.05, curve: "smooth" }, { x: a2 }), fall = n("ax_remap", { i0: 0.04, i1: 0.3, curve: "smooth" }, { x: g }), al = n("mul", {}, { a: soot, b: fall });
    const ash = n("noise", { kind: "ridged", freq: 9, oct: 5, evolve: 0, seed: 8 }), v = n("mul", { in_b: 0.8 }, { a: ash });
    n("output", OUT("color", [[0, "#050404"], [0.5, "#17120f"], [1, "#3a2f28"]], { edge: 0.02 }), { value: v, alpha: al });
  });

  /* ======== noises and water (tileable) ======== */
  add("dissolveWisps", "Dissolve wisps (Tileable, for a slash)", n => {
    const uv = n("uv", { tileX: 1, tileY: 2 }), w = n("warp", { strength: 0.06, wscale: 4, evolve: 0 }, { uv }), a = n("noise", { kind: "ridged", freq: 3, oct: 5, evolve: 0, seed: 5 }, { uv: w }), b = n("noise", { kind: "fbm", freq: 3, oct: 5, evolve: 0, seed: 11 }, { uv: w });
    const m = n("lerp", { in_alpha: 0.5 }, { a, b }), l = n("remap", { lo: 0.3, hi: 0.95 }, { x: m }); n("output", MASK(), { value: l });
  }, WRAP);
  add("perlin", "Perlin Noise (Tileable)", n => { const z = n("noise", { kind: "fbm", freq: 4, oct: 6, evolve: 0, seed: 14 }), l = n("remap", { lo: 0.2, hi: 0.8 }, { x: z }), c = n("ax_remap", { curve: "smooth" }, { x: l }), m = n("lerp", { in_alpha: 0.4 }, { a: l, b: c }); n("output", MASK(), { value: m }); }, WRAP);
  add("voronoi", "Voronoi Cells (Erosion)", n => {
    const w = n("warp", { strength: 0.03, wscale: 6, evolve: 0 }), a = n("ax_cells", { kind: "edge", freq: 6, seed: 1 }, { uv: w }), id = n("ax_cells", { kind: "flat", freq: 6, seed: 1 }, { uv: w }), b = n("ax_cells", { kind: "edge", freq: 14, seed: 6 }, { uv: w }), ar = n("ax_remap", { i1: 0.75, curve: "out", pow: 1.6 }, { x: a }), idr = n("ax_remap", { o0: 0.5, o1: 1 }, { x: id }), m = n("mul", {}, { a: ar, b: idr }), br = n("ax_remap", { i1: 0.5, o0: 0.6, o1: 1 }, { x: b }), m2 = n("mul", {}, { a: m, b: br });
    n("output", MASK(), { value: m2 });
  }, WRAP);
  add("waterCaustics", "Water Caustics", n => {
    const w1 = n("warp", { strength: 0.09, wscale: 3, evolve: 0 }), w2 = n("warp", { strength: 0.1, wscale: 4, evolve: 0 }), a = n("ax_cells", { kind: "edge", freq: 5, seed: 2 }, { uv: w1 }), b = n("ax_cells", { kind: "edge", freq: 8, seed: 9 }, { uv: w2 }), soft = n("ax_cells", { kind: "blob", freq: 5, seed: 2 }, { uv: w1 });
    const l1 = n("ax_remap", { i0: 0, i1: 0.17, o0: 1, o1: 0, curve: "out", pow: 2.6 }, { x: a }), l2 = n("ax_remap", { i0: 0, i1: 0.16, o0: 0.55, o1: 0, curve: "out", pow: 2.6 }, { x: b }), r = n("ax_remap", { i0: 0.9, i1: 0, o1: 0.3, curve: "in", pow: 3 }, { x: soft }), s1 = n("add", {}, { a: l1, b: r }), s = n("blend", { bmode: "screen", in_op: 1 }, { a: s1, b: l2 }), v = mulN(n, s, 0.55, 1.15, { freq: 3, oct: 3, seed: 5 }), g = n("st_glow", { thr: 0.4, radius: 10, amt: 0.4, core: 1, tile: true }, { x: v });
    n("output", MASK(), { value: g });
  }, WRAP);
  add("waterNormal", "Water Normal (Tileable)", n => {
    const big = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.5, evolve: 0, seed: 3 }), rid = n("ax_wnoise", { kind: "ridged", freq: 4, oct: 3, warp: 0.4, evolve: 0, seed: 8 }), small = n("ax_wnoise", { kind: "smooth", freq: 9, oct: 3, warp: 0.4, evolve: 0, seed: 12 });
    const a = n("lerp", { in_alpha: 0.35 }, { a: big, b: rid }), m = n("lerp", { in_alpha: 0.14 }, { a, b: small }), b = n("gblur", { radius: 1.2, tile: true }, { x: m });
    n("output", NRM(22), { value: b });
  }, WRAP);
  add("heatHaze", "Heat haze distortion (tileable normal)", n => {
    const uv = n("uv", { tileX: 2, tileY: 1 }), w = n("warp", { strength: 0.06, wscale: 3, evolve: 0 }, { uv }), z = n("noise", { kind: "fbm", freq: 4, oct: 3, evolve: 0, seed: 11 }, { uv: w }), b = n("gblur", { radius: 3, tile: true }, { x: z });
    n("output", NRM(26), { value: b });
  }, { cell: 512, seam: "wrap" });
  add("curlFlowmap", "Flowmap (curl noise, tileable)", n => {
    const z = n("noise", { kind: "fbm", freq: 3, oct: 2, evolve: 0, seed: 5 }), b = n("gblur", { radius: 14, quality: "2", tile: true }, { x: z }), f = n("st_flow", { angle: 90, gain: 1, keep: true, flipG: true, tile: true }, { x: b });
    n("output", MASK({ oname: "Flow" }), { rgba: f });
  }, WRAP);
  add("makeItTile", "Make It Tile (seamless from a non-tiling graph)", n => {
    const g = n("gradient", { kind: "radial", offX: 0.1, offY: -0.08, scale: 1.3 }), z = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 6, warp: 0.6, evolve: 0, seed: 7 }), gr = n("ax_remap", { o0: 0.45, o1: 1.1, clamp: false }, { x: g }), m = n("mul", {}, { a: z, b: gr }), t = n("st_mit", { w: 0.24, br: 0.7, seed: 0 }, { x: m });
    n("output", MASK({ lo: 0.12, hi: 0.78 }), { value: t });
  }, WRAP);

  /* ======== channel packing: R = soft shape, G = erosion noise, B = hot core, A = distortion (0.5 = still) ======== */
  add("packedMask", "Packed VFX mask (RGBA)", n => {
    const w = n("warp", { strength: 0.08, wscale: 3, evolve: 0 }), g = n("gradient", { kind: "radial" }, { uv: w }), shape = n("ax_remap", { i0: 0.03, i1: 0.65, curve: "smooth" }, { x: g });
    const ero = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 6, warp: 0.5, evolve: 0, seed: 3 }), el = n("remap", { lo: 0.2, hi: 0.8 }, { x: ero }), g0 = n("gradient", { kind: "radial" }), core = n("ax_remap", { i0: 0.5, i1: 1, curve: "in", pow: 2 }, { x: g0 }), dist = n("noise", { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 9 });
    const p = n("chanpack", { lR: "Shape", uR: "opacity", lG: "Erosion", uG: "erosion", lB: "Hot core", uB: "emissive", lA: "Distortion", uA: "distortion" }, { r: shape, g: el, b: core, a: dist });
    n("output", MASK(), { rgba: p });
  });

  /* ======== stone, lava (tileable) ======== */
  const stoneGrain = (n, x, k) => { const z = n("ax_wnoise", { kind: "smooth", freq: 6, oct: 6, warp: 0.4, evolve: 0, seed: 11 }), r = n("ax_remap", { i0: 0.2, i1: 0.8, o0: 1 - k, o1: 1 }, { x: z }); return n("mul", {}, { a: x, b: r }); };
  const bricks = (n, p) => { const b = n("st_bricks", Object.assign({ cols: 4, rows: 8, off: 0.5, gap: 0.008, bev: 0.022, hvar: 0.35, seed: 1 }, p || {})), z = n("noise", { kind: "fbm", freq: 14, oct: 5, evolve: 0, seed: 6 }); return [b, n("distort", { strength: 0.01, mode: "center", tile: true }, { src: b, map: z })]; };
  add("floodStones", "Stones: Flood Fill (random gray per stone) × AO", n => {
    const w = n("warp", { strength: 0.02, wscale: 8, evolve: 0 }), c = n("ax_cells", { kind: "edge", freq: 6 }, { uv: w }), s = n("smooth", { edge: 0.09, soft: 0.02 }, { x: c }), round = n("st_round", { radius: 7, thr: 0.5, soft: 0.04, tile: true }, { x: s }), f = n("st_flood", { thr: 0.5, size: 200, lo: 0.4, hi: 1, seed: 0, tile: true }, { x: round });
    const dome = n("ax_remap", { i0: 0.05, i1: 0.5, o0: 0.45, o1: 1, curve: "out", pow: 2 }, { x: c }), ao = n("st_ao", { radius: 20, depth: 1.4, amt: 0.8, n: 12, tile: true }, { x: round }), a = n("mul", {}, { a: f, b: dome }), b = n("mul", {}, { a, b: ao }), g = stoneGrain(n, b, 0.45);
    n("output", MASK(), { value: g });
  }, WRAP);
  add("pavers", "Stone pavers: height + normal map (tileable)", n => {
    const [, d] = bricks(n), g = stoneGrain(n, d, 0.28), sc = n("st_scratch", { n: 46, len: 0.16, w: 0.0012, ang: 20, spread: 90, ivar: 0.8, soft: 0.5, seed: 6 }), sl = n("mul", { in_b: 0.25 }, { a: sc }), h = n("sub", {}, { a: g, b: sl });
    n("output", MASK({ oname: "H" }), { value: h }); n("output", NRM(14, { oname: "N" }), { value: h });
  }, WRAP);
  add("paversWear", "Pavers: curvature + edge wear (tileable)", n => {
    const [b, d] = bricks(n), wear = n("st_wear", { radius: 3, amt: 0.6, scale: 40, brk: 1.2, seed: 2, tile: true }, { x: d }), cav = n("st_curv", { mode: "2", radius: 4, str: 6, tile: true }, { x: d });
    const tone = n("ax_remap", { o0: 0.32, o1: 0.62 }, { x: [b, "rnd"] }), body = n("mul", {}, { a: tone, b: n("ax_remap", { i0: 0, i1: 0.45, o0: 0.25, o1: 1 }, { x: d }) }), g = stoneGrain(n, body, 0.5), wl = n("mul", { in_b: 0.38 }, { a: wear }), s = n("add", {}, { a: g, b: wl }), cl = n("mul", { in_b: 0.3 }, { a: cav }), v = n("sub", {}, { a: s, b: cl });
    n("output", OUT("color", STONE), { value: v, alpha: n("constant", { value: 1 }) });
  }, WRAP);
  add("lavaCracks", "Lava cracks (tileable, glow)", n => {
    const w = n("warp", { strength: 0.06, wscale: 4, evolve: 0 }), c = n("ax_cells", { kind: "edge", freq: 4, seed: 3 }, { uv: w }), c2 = n("ax_cells", { kind: "edge", freq: 9, seed: 8 }, { uv: w }), nz = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 6, warp: 0.5, evolve: 0, seed: 11 });
    const wid = n("ax_remap", { i0: 0.2, i1: 0.8, o0: -0.05, o1: 0.07 }, { x: nz }), cw = n("add", {}, { a: c, b: wid }), hot = n("ax_remap", { i0: 0.02, i1: 0.13, o0: 1, o1: 0, curve: "out", pow: 1.8 }, { x: cw }), fine = n("ax_remap", { i0: 0, i1: 0.07, o0: 0.5, o1: 0, curve: "out", pow: 2 }, { x: c2 }), fz = n("mul", {}, { a: fine, b: nz }), m = n("max", {}, { a: hot, b: fz });
    const g = n("st_glow", { thr: 0.2, radius: 22, amt: 0.75, core: 0.85, tile: true }, { x: m }), crust = n("ax_remap", { i0: 0.3, i1: 0.85, o0: 0, o1: 0.17 }, { x: nz }), v = n("max", {}, { a: g, b: crust });
    n("output", OUT("color", [[0, "#0a0606"], [0.1, "#1f1512"], [0.18, "#3a1c12"], [0.35, "#a81c04"], [0.6, "#ff5a0c"], [0.82, "#ffc040"], [1, "#fffbe0"]]), { value: v, alpha: n("constant", { value: 1 }) });
  }, WRAP);

  /* ======== ice (tileable) ======== */
  /* natural cracks: bent Voronoi lines whose brightness and width change along the way, plus hairlines ; nothing looks like a net of closed cells */
  const cracks = (n, freq, seed, wide) => { const w = n("warp", { strength: 0.05, wscale: 5, evolve: 0 }), c = n("ax_cells", { kind: "edge", freq, seed }, { uv: w }), z = n("noise", { kind: "fbm", freq: 4, oct: 4, evolve: 0, seed: seed + 7 }), l = n("ax_remap", { i0: 0, i1: wide, o0: 1, o1: 0, curve: "out", pow: 3 }, { x: c }), k = n("ax_remap", { i0: 0.36, i1: 0.62 }, { x: z }); return n("mul", {}, { a: l, b: k }); };
  const CONST = n => n("constant", { value: 1 });
  add("scratchedIce", "Scratched ice: color + normal map (skate marks, tileable)", n => {
    const s1 = n("st_scratch", { n: 90, len: 0.7, w: 0.0011, ang: 12, spread: 34, ivar: 0.8, soft: 0.5, seed: 9 }), s2 = n("st_scratch", { n: 34, len: 0.5, w: 0.0024, ang: -38, spread: 40, ivar: 0.8, soft: 0.8, seed: 4 }), sl = n("mul", { in_b: 0.6 }, { a: s2 }), s = n("max", {}, { a: s1, b: sl });
    const cloud = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 6, warp: 0.6, evolve: 0, seed: 4 }), cl = n("ax_remap", { i0: 0.2, i1: 0.85, o0: 0.16, o1: 0.62 }, { x: cloud }), cr = cracks(n, 3, 5, 0.05), crl = n("mul", { in_b: 0.35 }, { a: cr }), b = n("add", {}, { a: cl, b: crl }), sv = n("mul", { in_b: 0.5 }, { a: s }), v = n("add", {}, { a: b, b: sv });
    n("output", OUT("color", ICE, { oname: "Color" }), { value: v, alpha: CONST(n) });
    const inv = n("oneminus", {}, { x: s }); n("output", NRM(4, { oname: "N" }), { value: inv });
  }, WRAP);
  add("iceDepth", "Ice with deep cracks (Bump Offset)", n => {
    const uv = n("uv"), h = n("noise", { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 5 }, { uv }), bump = n("uv_bump", { ratio: -0.12, ref: 0.5, ang: 90, tilt: 55 }, { uv, h });
    const deep = n("ax_cells", { kind: "edge", freq: 3, seed: 8 }, { uv: bump }), dl = n("ax_remap", { i0: 0, i1: 0.3, o0: 0.42, o1: 0, curve: "out", pow: 3 }, { x: deep }), cloud = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 6, warp: 0.6, evolve: 0, seed: 6 }, { uv: bump }), cl = n("ax_remap", { i0: 0.2, i1: 0.85, o0: 0.06, o1: 0.46 }, { x: cloud }), under = n("add", {}, { a: cl, b: dl });
    const top = cracks(n, 5, 3, 0.035), tl = n("mul", { in_b: 0.8 }, { a: top }), v = n("add", {}, { a: under, b: tl });
    n("output", OUT("color", ICE), { value: v, alpha: CONST(n) });
  }, WRAP);
  add("frozenLake", "Frozen lake floor: color + normal + roughness + height (tileable set)", n => {
    const cr = cracks(n, 4, 3, 0.04), fine = cracks(n, 8, 12, 0.03), fl = n("mul", { in_b: 0.45 }, { a: fine }), c = n("max", {}, { a: cr, b: fl }), sc = n("st_scratch", { n: 60, len: 0.5, w: 0.0011, ang: 15, spread: 50, ivar: 0.8, soft: 0.5, seed: 9 }), sl = n("mul", { in_b: 0.45 }, { a: sc }), marks = n("max", {}, { a: c, b: sl });
    const cloud = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 6, warp: 0.7, evolve: 0, seed: 4 }), cl = n("ax_remap", { i0: 0.2, i1: 0.85, o0: 0.1, o1: 0.55 }, { x: cloud }), bub = n("ax_cells", { kind: "blob", freq: 14, seed: 14 }), bt = n("smooth", { edge: 0.9, soft: 0.03 }, { x: bub }), bm = n("mul", {}, { a: bt, b: cloud }), bl = n("mul", { in_b: 0.5 }, { a: bm }), under = n("add", {}, { a: cl, b: bl }), mk = n("mul", { in_b: 0.75 }, { a: marks }), v = n("add", {}, { a: under, b: mk });
    n("output", OUT("color", ICE, { oname: "BaseColor" }), { value: v, alpha: CONST(n) });
    const wav = n("mul", { in_b: 0.35 }, { a: cloud }), mh = n("mul", { in_b: 0.4 }, { a: marks }), h0 = n("sub", { in_a: 1 }, { b: mh }), h1 = n("mul", { in_b: 0.65 }, { a: h0 }), h = n("add", {}, { a: h1, b: wav });
    n("output", NRM(8, { oname: "N" }), { value: h });
    const rc = n("ax_remap", { i0: 0.2, i1: 0.85, o0: 0.06, o1: 0.28 }, { x: cloud }), rm = n("mul", { in_b: 0.7 }, { a: marks }), r = n("max", {}, { a: rc, b: rm }); n("output", MASK({ oname: "R" }), { value: r });
    n("output", MASK({ oname: "H" }), { value: h });
  }, WRAP);
  /* made for layered parallax in Unreal: each layer reads its own channel at its own depth
   * R = surface cracks (front layer, small depth) · G = deep fractures (mid layer) · B = bubbles + frozen cloud (back layer) · A = surface height */
  add("iceLayers", "Ice floor layers (RGBA + normal)", n => {
    const c1 = cracks(n, 5, 3, 0.035), c2 = cracks(n, 9, 15, 0.03), c2l = n("mul", { in_b: 0.4 }, { a: c2 }), R = n("max", {}, { a: c1, b: c2l });
    const w = n("warp", { strength: 0.06, wscale: 3, evolve: 0 }), deep = n("ax_cells", { kind: "edge", freq: 3, seed: 8 }, { uv: w }), dl = n("ax_remap", { i0: 0, i1: 0.28, o0: 1, o1: 0, curve: "out", pow: 4 }, { x: deep }), bz = n("noise", { kind: "fbm", freq: 3, oct: 4, evolve: 0, seed: 21 }), bl = n("ax_remap", { i0: 0.35, i1: 0.65, o0: 0.05, o1: 1 }, { x: bz }), G = n("mul", {}, { a: dl, b: bl });
    const cloud = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 6, warp: 0.6, evolve: 0, seed: 5 }), cl = n("ax_remap", { i0: 0.38, i1: 0.88, o1: 0.6, curve: "smooth" }, { x: cloud }), b1 = n("ax_cells", { kind: "blob", freq: 12, seed: 14 }), t1 = n("smooth", { edge: 0.87, soft: 0.03 }, { x: b1 }), b2 = n("ax_cells", { kind: "blob", freq: 24, seed: 17 }), t2 = n("smooth", { edge: 0.9, soft: 0.03 }, { x: b2 }), t2l = n("mul", { in_b: 0.65 }, { a: t2 }), bb = n("max", {}, { a: t1, b: t2l }), group = n("ax_remap", { i0: 0.4, i1: 0.6 }, { x: cloud }), bm = n("mul", {}, { a: bb, b: group }), B = n("max", {}, { a: cl, b: bm });
    const waves = n("noise", { kind: "fbm", freq: 3, oct: 4, evolve: 0, seed: 31 }), wl = n("ax_remap", { o0: 0.55, o1: 0.95 }, { x: waves }), sc = n("st_scratch", { n: 60, len: 0.5, w: 0.0011, ang: 12, spread: 40, ivar: 0.8, soft: 0.5, seed: 9 }), sl = n("mul", { in_b: 0.14 }, { a: sc }), rh = n("mul", { in_b: 0.35 }, { a: R }), s1 = n("sub", {}, { a: wl, b: sl }), A = n("sub", {}, { a: s1, b: rh });
    const p = n("chanpack", { lR: "Surface cracks (front layer)", lG: "Deep fractures (mid layer)", lB: "Bubbles + frozen cloud (back layer)", lA: "Surface height" }, { r: R, g: G, b: B, a: A });
    n("output", MASK({ oname: "Layers" }), { rgba: p }); n("output", NRM(9, { oname: "N" }), { value: A });
  }, { seam: "wrap", seamTile: true });
  AF.texKit = { add, MASK, WRAP, streaks, slashUV, mulN };   // for presets-ref.js
})();
