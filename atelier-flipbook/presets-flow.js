/* VFX All-in-One · presets-flow.js (v133) — still, seamless textures made to flow with the Panner settings of the Effect workspace.
 * One picture instead of a sheet of frames: lighter in Unreal and never jerky. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, Q = AF.refKit; if (!T || !Q) return;
  const { MASK, WRAP } = T, tex = T.add, { COLOR, remap, mul, max } = Q, add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), one = n => n("constant", { value: 1 });
  // rolled up around the center: the top of the picture is the center, its bottom is the border
  const out = n => n("append", {}, { x: [n("split", {}, {}), "x"], y: n("oneminus", {}, { x: [n("split", {}, {}), "y"] }) });

  /* ======== fire: a still body, a noise that rises bends it and eats it from the top ======== */
  const FIRE = [[0, "#7a0f04"], [0.18, "#c8240a"], [0.4, "#ff6a14"], [0.62, "#ffb02e"], [0.82, "#ffe27a"], [1, "#fffbe0"]];
  tex("fireBody", "Body of a fire (low and wide, still)", n => {
    const d = n("shape", { shape: "drop", size: 0.27, tip: 1.9, soft: 0.3, inner: 0.95, offY: -0.17 }); n("output", COLOR(FIRE, { edge: 0 }), { value: remap(n, d, 0.05, 0.95), alpha: remap(n, d, 0.02, 0.2) });
  });
  tex("torchBody", "Body of a torch flame (narrow, still)", n => {
    const d = n("shape", { shape: "drop", size: 0.15, tip: 4, soft: 0.17, inner: 0.95, offY: -0.2 }); n("output", COLOR(FIRE, { edge: 0 }), { value: remap(n, d, 0.05, 0.9), alpha: remap(n, d, 0.02, 0.2) });
  });
  tex("fireTongues", "Tongues of fire (gray noise pulled upward, seamless)", n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.45, evolve: 0, seed: 6 }, { uv: n("uv", { tileX: 2, tileY: 1 }) }); n("output", MASK({ edge: 0 }), { value: remap(n, nz, 0.22, 0.78) });
  }, WRAP);

  /* ======== portal: rolled up around the center ======== */
  tex("portalArms", "Arms of a portal (seamless, for Around the center)", n => {
    const a = n("ax_wnoise", { kind: "smooth", freq: 1, oct: 3, warp: 0.35, evolve: 0, seed: 5 }, { uv: n("uv", { tileX: 5, tileY: 1 }) }), b = n("ax_wnoise", { kind: "ridged", freq: 1, oct: 2, warp: 0.3, evolve: 0, seed: 12 }, { uv: n("uv", { tileX: 7, tileY: 2 }) });
    n("output", COLOR([[0, "#0a0430"], [0.35, "#2a12a0"], [0.6, "#5a4cff"], [0.8, "#4fc8f0"], [1, "#f0fcff"]], { edge: 0 }), { value: add(n, remap(n, a, 0.25, 0.8, { o1: 0.62 }), remap(n, b, 0.7, 1, { o1: 0.55 })), alpha: one(n) });
  }, WRAP);
  tex("discMask", "Disc with a soft border (mask)", n => n("output", MASK({ edge: 0 }), { value: n("shape", { shape: "circle", size: 0.44, soft: 0.1 }) }));
  tex("rimWaves", "Rim of energy (wavy line, tiles in U, for Around the center)", n => {
    const w = n("warp", { strength: 0.03, wscale: 3, evolve: 0, seed: 3 }, { uv: out(n) }), v = [n("split", {}, { uv: w }), "y"], l = remap(n, v, 0.76, 0.795), r = remap(n, v, 0.84, 0.805), g = mul(n, remap(n, v, 0.55, 0.8, { curve: "in", pow: 3 }), remap(n, v, 0.98, 0.8, { curve: "in", pow: 3 }));
    n("output", COLOR([[0, "#000000"], [0.3, "#5a1ee0"], [0.65, "#c07aff"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, mul(n, l, r), mul(n, g, n("constant", { value: 0.4 }))), alpha: one(n) });
  });

  /* ======== columns of light: streaks that rise or fall for ever, faded by a still mask ======== */
  tex("riseStreaks", "Streaks of light (seamless, for a column)", n => {
    const a = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.15, evolve: 0, seed: 21 }, { uv: n("uv", { tileX: 5, tileY: 1 }) }), b = n("ax_wnoise", { kind: "smooth", freq: 1, oct: 1, warp: 0.1, evolve: 0, seed: 33 }, { uv: n("uv", { tileX: 11, tileY: 1 }) });
    n("output", MASK({ edge: 0 }), { value: add(n, mul(n, remap(n, a, 0.3, 0.75), n("constant", { value: 0.7 })), remap(n, b, 0.5, 0.85, { o1: 0.4 })) });
  }, WRAP);
  tex("fadeUp", "Fade upward (mask: full at the foot, nothing at the top)", n => n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, [n("split", {}, {}), "y"], 1, 0.02, { curve: "in", pow: 1.5 }), remap(n, [n("split", {}, {}), "y"], 0, 0.03)) }));

  /* ======== water: the foam around a dome ======== */
  tex("foamLine", "Foam line (leaning waves, tiles in U, for Around the center)", n => {
    const c = n("pt_crest", { count: 5, base: 0.945, height: 0.05, hrand: 0.8, width: 1, lean: 1, wisp: 0, soft: 0.006, seed: 3 }, { uv: out(n) }), v = [n("split", {}, { uv: out(n) }), "y"]; n("output", MASK({ edge: 0 }), { value: mul(n, c, remap(n, v, 0.905, 0.915)) });
  });

  /* ======== poison dome: cells around the center, thrown outward ======== */
  tex("petalLines", "Lines between petals (seamless, for Around the center)", n => {
    const w = n("warp", { strength: 0.035, wscale: 3, evolve: 0, seed: 4 }), c = n("ax_cells", { kind: "web", freq: 3, jit: 1, thick: 0.055, seed: 11 }, { uv: n("uv", { tileX: 3, tileY: 1 }, { uv: w }) }); n("output", MASK({ edge: 0 }), { value: remap(n, c, 0.12, 0.42, { curve: "smooth" }) });
  }, WRAP);
  tex("petalGlow", "Light inside a smoke dome (for MatCap)", n => {
    const w = n("warp", { strength: 0.03, wscale: 3, evolve: 0, seed: 7 }), r = n("gradient", { kind: "radial", scale: 1 }, { uv: w }); n("output", COLOR([[0, "#126e52"], [0.3, "#1a8a5a"], [0.5, "#3f9a2a"], [0.68, "#66cc14"], [0.85, "#90f41e"], [1, "#b4ff3a"]], { edge: 0 }), { value: r, alpha: one(n) });
  });
  tex("roundHoles", "Round holes (dissolve map, seamless)", n => {
    const w = n("warp", { strength: 0.06, wscale: 5, evolve: 0, seed: 3 }), c = n("ax_cells", { kind: "edge", freq: 7, jit: 1, seed: 8 }, { uv: w }), id = n("ax_cells", { kind: "flat", freq: 7, jit: 1, seed: 8 }, { uv: w }); n("output", MASK({ edge: 0 }), { value: add(n, mul(n, sub(n, one(n), remap(n, c, 0, 1)), n("constant", { value: 0.62 })), mul(n, id, n("constant", { value: 0.38 }))) });
  }, WRAP);

  /* ======== snake bite: the paint of a pool, and its still shape ======== */
  tex("acidPaint", "Acid, paint (seamless)", n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 3, warp: 0.9, evolve: 0, seed: 9 }), cr = n("ax_wnoise", { kind: "ridged", freq: 2, oct: 2, warp: 0.8, evolve: 0, seed: 5 });
    n("output", COLOR([[0, "#0f8238"], [0.3, "#129644"], [0.55, "#1cb03c"], [0.8, "#2ec820"], [1, "#6cf43a"]], { edge: 0 }), { value: add(n, remap(n, nz, 0.3, 0.7, { o0: 0.12, o1: 0.62 }), remap(n, cr, 0.8, 0.98, { o1: 0.4 })), alpha: one(n) });
  }, WRAP);
  tex("poolShape", "Shape of a pool (mask: torn border, holes, drops)", n => {
    const w = n("warp", { strength: 0.13, wscale: 6, evolve: 0, seed: 6 }), w2 = n("warp", { strength: 0.025, wscale: 12, evolve: 0, seed: 2 }, { uv: w }), r = n("gradient", { kind: "radial" }, { uv: w2 }), body = remap(n, r, 0.1, 0.112), hw = n("warp", { strength: 0.09, wscale: 9, evolve: 0, seed: 3 });
    const spots = (f, sd, a, b, c, d) => mul(n, remap(n, n("ax_cells", { kind: "blob", freq: f, jit: 1, seed: sd }, { uv: hw }), a, b), remap(n, n("ax_cells", { kind: "flat", freq: f, jit: 1, seed: sd }, { uv: hw }), c, d));
    n("output", MASK({ edge: 0 }), { value: n("saturate", {}, { x: max(n, sub(n, body, mul(n, spots(17, 3, 0.6, 0.66, 0.5, 0.55), remap(n, r, 0.24, 0.17))), mul(n, spots(19, 12, 0.62, 0.68, 0.35, 0.4), remap(n, r, 0.045, 0.07))) }) });
  });

  /* ======== sky laser ======== */
  const side = n => mul(n, n("abs", {}, { x: sub(n, [n("split", {}, {}), "x"], n("constant", { value: 0.5 })) }), n("constant", { value: 2 }));   // 0 in the middle of the column, 1 on its borders
  tex("laserPaint", "Laser column, paint (seen from the side, for MatCap)", n => n("output", COLOR([[0, "#fffcec"], [0.1, "#fffcec"], [0.22, "#ffdc84"], [0.34, "#f8b468"], [0.53, "#e8743a"], [0.545, "#d4481a"], [0.7, "#c43c14"], [1, "#7a0c08"]], { edge: 0 }), { value: side(n), alpha: one(n) }));
  const bars = (key, name, o, ramp) => tex(key, name, n => { const b = n("pt_bars", o); n("output", COLOR(ramp, { edge: 0 }), { value: [b, "id"], alpha: b }); }, WRAP);
  bars("barsDark", "Bars of a beam, dark (tile in U)", { count: 12, width: 0.42, wrand: 0.9, soft: 0, seed: 5 }, [[0, "#a82c0e"], [0.5, "#c4400f"], [1, "#d85a20"]]);
  bars("barsLight", "Bars of a beam, yellow (tile in U)", { count: 8, width: 0.3, wrand: 0.9, soft: 0, seed: 11 }, [[0, "#ffb04e"], [1, "#ffd47c"]]);
  tex("footTongues", "Tongues of light at the foot of a beam (tile in U)", n => {
    const t = n("pt_tongues", { count: 22, height: 0.95, hrand: 0.8, width: 1.1, lean: 0.12, wave: 0.15, sharp: 0.9, seed: 4 }), y = [n("split", {}, {}), "y"]; n("output", COLOR([[0, "#f07a1e"], [0.4, "#ffb42e"], [0.7, "#ffe05a"], [1, "#fffbd8"]], { edge: 0 }), { value: remap(n, y, 0.8, 0), alpha: remap(n, t, 0.02, 0.2) });
  }, WRAP);
  tex("burntRoots", "Burnt branches (tile in U)", n => {
    const t = n("pt_tongues", { count: 9, height: 0.42, hrand: 0.6, width: 0.42, lean: 0.35, wave: 1.1, sharp: 0.7, seed: 13 }); n("output", COLOR([[0, "#8a1a0a"], [1, "#4a0a05"]], { edge: 0 }), { value: t, alpha: remap(n, t, 0.05, 0.25) });
  }, WRAP);
  /* ======== v135, League of Legends effects: great wave, ice arrow, spirit orb, prism laser ======== */
  const k = (n, v) => n("constant", { value: v }), xy = (n, c) => [n("split", {}, {}), c], off = n => n("abs", {}, { x: sub(n, xy(n, "x"), k(n, 0.5)) }), rad = n => remap(n, n("gradient", { kind: "radial" }), 1, 0, { o1: 0.5 });
  tex("waveSheet", "Water of a wave (deep folds, seamless)", n => {
    const a = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.6, evolve: 0, seed: 12 }), b = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.6, evolve: 0, seed: 7 });
    n("output", COLOR([[0, "#0c323e"], [0.3, "#155562"], [0.5, "#2a8890"], [0.72, "#62d8cc"], [1, "#e0fff8"]], { edge: 0 }), { value: add(n, remap(n, b, 0.2, 0.8, { o0: 0.12, o1: 0.42 }), remap(n, a, 0.55, 1, { o1: 0.34 })), alpha: remap(n, b, 0.2, 0.8, { o0: 0.72, o1: 0.96 }) });
  }, WRAP);
  tex("waveThreads", "Threads of light that climb a wave (seamless)", n => {
    const w = n("warp", { strength: 0.07, wscale: 2, evolve: 0, seed: 4 }), a = n("pt_bars", { count: 11, width: 0.16, wrand: 0.7, soft: 1, seed: 3 }, { uv: w }), b = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.4, evolve: 0, seed: 8 }, { uv: n("uv", { tileX: 2, tileY: 1 }) });
    n("output", MASK({ edge: 0 }), { value: mul(n, a, remap(n, b, 0.4, 0.72)) });
  }, WRAP);
  tex("coldFolds", "Folds of cold air (seamless)", n => {
    const l = n("uv", { tileX: 2, tileY: 1 }), a = n("ax_wnoise", { kind: "ridged", freq: 2, oct: 4, warp: 0.6, evolve: 0, seed: 8 }, { uv: l }), b = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.8, evolve: 0, seed: 19 });
    n("output", COLOR([[0, "#14305c"], [0.35, "#2a5c9c"], [0.65, "#5a9cd0"], [1, "#b8e0f4"]], { edge: 0 }), { value: add(n, remap(n, a, 0.35, 1, { o1: 0.7 }), remap(n, b, 0.35, 0.8, { o1: 0.35 })), alpha: remap(n, b, 0.2, 0.75, { o0: 0.35 }) });
  }, WRAP);
  tex("tornOval", "Torn oval (mask: whole at the top, torn at the bottom)", n => {
    const b = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 3, warp: 0.8, evolve: 0, seed: 19 }), t = mul(n, mul(n, sub(n, b, k(n, 0.5)), k(n, 0.5)), remap(n, xy(n, "y"), 1, 0));
    n("output", MASK({ edge: 0 }), { value: remap(n, add(n, rad(n), t), 0.47, 0.16) });
  });
  tex("spiritThreads", "Threads behind a spirit (the head is at the top)", n => {
    const b = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.8, evolve: 0, seed: 9 }), mist = mul(n, mul(n, remap(n, add(n, off(n), mul(n, b, k(n, 0.2))), 0.36, 0.08), remap(n, b, 0.3, 0.8, { o1: 0.3 })), mul(n, remap(n, xy(n, "y"), 0.05, 0.75), remap(n, xy(n, "y"), 1, 0.85)));
    n("output", MASK({ edge: 0.01 }), { value: add(n, mul(n, n("pt_trail", { count: 6, spread: 0.55, wave: 0.18, curls: 5, thick: 0.012, lrand: 0.45, glow: 0.3, seed: 3 }), remap(n, b, 0, 0.6, { o0: 0.5 })), mist) });
  });
  tex("cometDrop", "Tail of a comet (soft drop, the head is at the top)", n => {
    const y = xy(n, "y"), w = n("max", {}, { a: mul(n, remap(n, y, 0, 1, { curve: "in", pow: 0.8 }), k(n, 0.27)), b: k(n, 0.004) }), q = n("div", {}, { a: off(n), b: w }), b = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.6, evolve: 0, seed: 29 }, { uv: n("uv", { tileX: 2, tileY: 1 }) });
    n("output", MASK({ edge: 0.01 }), { value: mul(n, add(n, mul(n, remap(n, q, 1.1, 0, { curve: "smooth" }), remap(n, b, 0.2, 0.8, { o0: 0.2, o1: 0.75 })), remap(n, q, 0.5, 0, { o1: 0.8 })), mul(n, remap(n, y, 0.05, 0.7), remap(n, y, 1, 0.9))) });
  });
  tex("iceArrowPaint", "Ice arrow (painted, points to the right)", n => {
    const a = n("pt_arrow", {}), z = n("ax_wnoise", { kind: "ridged", freq: 5, oct: 2, warp: 0.5, evolve: 0, seed: 14 }); n("output", COLOR([[0, "#1450b8"], [0.3, "#2a94e8"], [0.55, "#5ad0f8"], [0.8, "#b8f0ff"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, [a, "shade"], remap(n, z, 0, 1, { o0: -0.14, o1: 0.21 })), alpha: [a, "out"] });
  });
  tex("prismRays", "Prism rays (colored, for a hit)", n => n("output", COLOR([[0, "#000000"], [1, "#ffffff"]], { edge: 0 }), { rgba: [n("pt_rays", {}), "rgba"] }));
  tex("beamTips", "Beam, both ends in a point (mask, along U)", n => {
    const x = xy(n, "x"), y = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), w = mul(n, remap(n, x, 0, 0.2, { o0: 0.02, curve: "smooth" }), remap(n, x, 1, 0.8, { o0: 0.02, curve: "smooth" })); n("output", MASK({ edge: 0 }), { value: remap(n, sub(n, mul(n, w, k(n, 0.55)), y), 0, 0.09) });
  });
  // ---- v136: a wave that rolls. On the mesh: U along the wave, the top of the picture is the tip of the lip, its bottom is the foot
  tex("rollShade", "Colors of a rolling wave (dark foot, clear lip)", n => {
    const y = xy(n, "y"), b = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 2, warp: 0.5, evolve: 0, seed: 5 }); n("output", COLOR([[0, "#0c5a78"], [0.3, "#14809a"], [0.55, "#26b4bc"], [0.78, "#6ae4d4"], [1, "#c8fff0"]], { edge: 0 }), { value: add(n, remap(n, y, 0, 0.9, { curve: "in", pow: 1.2, o0: 0.06, o1: 0.92 }), mul(n, sub(n, b, k(n, 0.5)), k(n, 0.22))) });
  }, WRAP);
  tex("rollFoam", "Foam of a rolling wave (torn lip, drips, threads; tiles in U)", n => {
    const y = n("oneminus", {}, { x: xy(n, "y") }), w = n("warp", { strength: 0.035, wscale: 5, evolve: 0, seed: 8 }), b = n("ax_wnoise", { kind: "smooth", freq: 6, oct: 3, warp: 0.6, evolve: 0, seed: 11 }), lip = remap(n, add(n, y, mul(n, sub(n, b, k(n, 0.5)), k(n, 0.2))), 0.075, 0.045), foot = remap(n, add(n, xy(n, "y"), mul(n, sub(n, b, k(n, 0.5)), k(n, 0.25))), 0.045, 0.02),
      flip = n("append", {}, { x: [n("split", {}, { uv: w }), "x"], y: n("oneminus", {}, { x: [n("split", {}, { uv: w }), "y"] }) }), long = n("pt_tongues", { count: 17, height: 0.42, hrand: 0.9, width: 0.8, lean: 0.4, wave: 0.35, sharp: 1.6, seed: 6 }, { uv: flip }), thin = n("pt_tongues", { count: 30, height: 0.75, hrand: 0.9, width: 0.45, lean: 0.5, wave: 0.4, sharp: 1.8, seed: 13 }, { uv: flip });
    n("output", MASK({ edge: 0 }), { value: max(n, max(n, max(n, lip, foot), remap(n, long, 0.15, 0.4)), mul(n, remap(n, thin, 0.2, 0.7), k(n, 0.55))) });
  });
  tex("rollMask", "Shape of a rolling wave (mask: thin torn ends)", n => {
    const b = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 3, warp: 0.6, evolve: 0, seed: 17 }), x = remap(n, xy(n, "x"), 0, 1, { curve: "bump" }), y = xy(n, "y"), t = mul(n, sub(n, b, k(n, 0.5)), k(n, 0.35));
    n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, add(n, sub(n, x, mul(n, remap(n, y, 0.25, 1, { curve: "in", pow: 1.5 }), k(n, 0.42))), t), 0.05, 0.2), remap(n, add(n, y, mul(n, sub(n, b, k(n, 0.5)), k(n, 0.3))), 0.985, 0.965)) });
  });
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };
  book("splashBurst", "Water burst (pointed tongues, from above)", { fps: 30 }, n => {
    const z = n("ax_wnoise", { kind: "smooth", freq: 5, oct: 3, warp: 0.6, evolve: 0.6, seed: 21 }), s = n("pt_splash", { count: 11, rrand: 0.4, width: 0.045, seed: 4 }, { noise: z, uv: n("warp", { strength: 0.06, wscale: 3, evolve: 1, seed: 9 }) }), d = [s, "depth"];
    n("output", COLOR([[0, "#0c4a54"], [0.3, "#18909a"], [0.6, "#4ae0d0"], [1, "#e8fff8"]], { edge: 0 }), { value: add(n, add(n, k(n, 0.24), mul(n, remap(n, d, 0.022, 0.006), k(n, 0.3))), mul(n, remap(n, n("abs", {}, { x: sub(n, z, k(n, 0.5)) }), 0.12, 0.02), k(n, 0.35))), alpha: mul(n, [s, "out"], remap(n, n("time", {}), 1, 0.75)) });
  });
  book("frostRing", "Ring of frost (mist that opens)", { cols: 5, fps: 20 }, n => {
    const u = n("ax_twirl", { rad: 0.5, in_amt: 0.06 }), a = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.5, evolve: 0.7, seed: 23 }, { uv: u }), b = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 4, warp: 0.9, evolve: 0.7, seed: 31 }, { uv: u });
    n("output", COLOR([[0, "#2a5a90"], [0.35, "#5aa8d8"], [0.7, "#b0e4f8"], [1, "#ffffff"]], { edge: 0.02 }), { value: remap(n, a, 0, 1, { o0: 0.2, o1: 0.85 }), alpha: mul(n, n("pt_puffring", {}, { noise: b }), remap(n, a, 0, 1, { o0: 0.12, o1: 0.95, curve: "in", pow: 1.5 })) });
  });
  book("soulRibbons", "Ribbons of a spirit (they cross and open)", { fps: 26 }, n => n("output", MASK({ edge: 0.01 }), { value: n("pt_ribbons", { seed: 2 }, { uv: n("warp", { strength: 0.03, wscale: 3, evolve: 0.4, seed: 6 }) }) }));
  book("prismBeam", "Prism beam (8 drawings, colors split)", { rows: 2, cell: 512, fps: 30 }, n => n("output", COLOR([[0, "#000000"], [1, "#ffffff"]], { edge: 0 }), { rgba: [n("pt_split", {}, { noise: n("ax_wnoise", { kind: "smooth", freq: 3, oct: 1, warp: 0.4, evolve: 0, seed: 5 }) }), "rgba"] }));
})();
