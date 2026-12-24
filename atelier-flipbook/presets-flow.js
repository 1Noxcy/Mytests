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
  bars("barsDarkThin", "Thin streaks of a beam, orange (soft sides, tile in U)", { count: 20, width: 0.2, wrand: 0.8, soft: 0.25, seed: 11 }, [[0, "#c8480e"], [0.5, "#e86a18"], [1, "#ffa030"]]);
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
  /* ======== v138: small corrections of existing effects (keys fl2...) ======== */
  const K = AF.meshKit; if (!K) return;
  const xyv = (n, uv, c) => [n("split", {}, { uv }), c];
  const { sweep, move, merge, RIB } = K, { radial, ring, gem, all } = Q, mesh = K.add;
  const half = (n, x) => sub(n, x, k(n, 0.5)), soft = (n, freq, seed, tileX, tileY, p) => n("ax_wnoise", Object.assign({ kind: "smooth", freq, oct: 3, warp: 0.5, evolve: 0, seed }, p), { uv: n("uv", { tileX: tileX || 1, tileY: tileY || 1 }) });
  const side2 = n => sub(n, k(n, 0.5), off(n));   // 0 on both ends of a mesh, 0.5 in its middle
  // the two ends of a wave go down to the ground in torn fingers
  tex("fl2WaveEnds", "Shape of a rolling wave, both ends torn and low (mask)", n => {
    const y = xy(n, "y"), b = soft(n, 4, 17), c = soft(n, 7, 8), f = soft(n, 2, 5, 2, 5), e = add(n, mul(n, half(n, b), k(n, 0.1)), mul(n, half(n, c), k(n, 0.08))), lim = remap(n, y, 0.08, 0.85, { curve: "in", pow: 1.2, o0: 0.03, o1: 0.29 }), d = sub(n, add(n, side2(n), mul(n, half(n, f), k(n, 0.26))), lim);
    n("output", MASK({ edge: 0 }), { value: mul(n, mul(n, remap(n, d, 0, 0.05), remap(n, add(n, y, e), 0.935, 0.9)), remap(n, add(n, y, mul(n, e, k(n, 0.7))), 0.045, 0.075)) });
  });
  const wallEnd = (key, name, top, low) => tex(key, name, n => {
    const y = xy(n, "y"), f = soft(n, 2, 11, 3, 2), lim = remap(n, y, 0, 1, { curve: "in", pow: 1.4, o0: low, o1: top }); n("output", MASK({ edge: 0 }), { value: remap(n, sub(n, add(n, side2(n), mul(n, half(n, f), k(n, 0.16))), lim), 0, 0.05) });
  });
  wallEnd("fl2WallEnds", "Ends of a water wall (mask: torn, lower at the ends)", 0.12, 0.035);
  wallEnd("fl2CrestEnds", "Ends of the crest of a water wall (mask)", 0.15, 0.12);
  wallEnd("fl2FootEnds", "Ends of the foot of a water wall (mask)", 0.05, 0.035);
  // head of the wave: a tall breaking front, foam in soft folds
  tex("fl2HeadFoam", "Foam of a breaking front (soft folds, seamless)", n => {
    const a = soft(n, 2, 3, 2, 1, { warp: 0.8 }), b = soft(n, 3, 9, 2, 1, { kind: "ridged", oct: 2 }); n("output", COLOR([[0, "#14606c"], [0.35, "#2f8f98"], [0.6, "#8cd2ce"], [0.8, "#e2f6f0"], [1, "#fafffc"]], { edge: 0 }), { value: add(n, remap(n, a, 0.25, 0.75, { o0: 0.1, o1: 0.7 }), remap(n, b, 0.6, 0.95, { o1: 0.35 })), alpha: one(n) });
  }, WRAP);
  tex("fl2HeadShape", "Breaking front of a wave (mask: round front, melts behind)", n => {
    const x = xy(n, "x"), y = xy(n, "y"), b = soft(n, 4, 6), t = mul(n, half(n, b), k(n, 0.22)), h = remap(n, x, 0.02, 0.5, { curve: "out", pow: 2, o1: 0.99 }), top = remap(n, sub(n, add(n, h, t), y), 0, 0.04), back = remap(n, add(n, x, mul(n, half(n, b), k(n, 0.7))), 0.95, 0.4);
    n("output", MASK({ edge: 0 }), { value: mul(n, top, back) });
  });
  tex("fl2FadeEnds", "Fade both ends (mask along U)", n => n("output", MASK({ edge: 0 }), { value: remap(n, side2(n), 0.03, 0.24) }));
  // same pillar as novaPillar, seen through five taps (soft borders) with light that flows inside
  AF.flipbookPresets.fl2NovaPillar = AF.presetGraph("fl2NovaPillar", { name: "Nova pillar, soft (light flows inside)", mode: "oneshot", cols: 8, rows: 4, cell: 384, fps: 52, quality: 2 }, n => {
    const w = n("warp", { strength: 0.016, wscale: 4, evolve: 1, seed: 4 }), nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.8, evolve: 0.5, seed: 12 }), P = (dx, dy) => n("pt_pillar", {}, { uv: dx || dy ? n("append", {}, { x: add(n, xyv(n, w, "x"), k(n, dx)), y: add(n, xyv(n, w, "y"), k(n, dy)) }) : w, noise: nz });
    const c = P(0, 0), taps = [P(0.014, 0.03), P(-0.014, -0.03), P(-0.018, 0.012), P(0.018, -0.012)], sum = taps.reduce((a, t) => add(n, a, [t, "out"]), [c, "out"]), up = n("append", {}, { x: mul(n, xyv(n, w, "x"), k(n, 3)), y: sub(n, xyv(n, w, "y"), mul(n, n("time", {}), k(n, 1.5))) }), fl = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 3, warp: 0.6, evolve: 0, seed: 7 }, { uv: up });
    const heat = mul(n, sum, k(n, 0.2)), v = add(n, heat, mul(n, half(n, fl), remap(n, heat, 0.08, 0.5, { o0: 0.18, o1: 0.45 })));
    n("output", COLOR([[0, "#320050"], [0.15, "#500a7c"], [0.25, "#8e36b0"], [0.38, "#e25cb0"], [0.52, "#f56878"], [0.66, "#ff9c62"], [0.8, "#ffd050"], [1, "#fffcd8"]], { edge: 0 }), { value: v, alpha: [c, "mask"] });
  });
  // steel for a big blade: cold values, one clear side, one dark side
  tex("fl2BladeSteel", "Cold steel (clear side, dark side, for MatCap)", n => {
    const b = soft(n, 2, 4, 1, 3), l = add(n, add(n, remap(n, xy(n, "x"), 0.68, 0.32, { curve: "lin", o1: 0.56 }), remap(n, xy(n, "y"), 0.2, 1, { curve: "lin", o1: 0.3 })), mul(n, half(n, b), k(n, 0.16)));
    n("output", COLOR([[0, "#10182a"], [0.25, "#26364e"], [0.45, "#445a78"], [0.65, "#7390ac"], [0.85, "#a8c0d4"], [1, "#e6f0f8"]], { edge: 0 }), { value: l, alpha: k(n, 1) });
  });
  // black hole: a ball that the disc really crosses, and the light of the far side bent over and under it
  mesh("fl2HoleBall", "Ball (whole sphere, 50 cm)", n => n("msphere", { r: 50, seg: 48, rings: 32, cut: -90 }));
  tex("fl2BentLight", "Light bent around a black hole (arc above, thin arc below)", n => {
    const r = rad(n), y = xy(n, "y"), up = remap(n, y, 0.42, 0.85), low = remap(n, y, 0.42, 0.1), w = add(n, add(n, k(n, 0.0025), mul(n, up, k(n, 0.024))), mul(n, low, k(n, 0.006))), d = n("abs", {}, { x: sub(n, r, add(n, k(n, 0.343), mul(n, up, k(n, 0.014)))) }), line = remap(n, sub(n, w, d), -0.004, 0.006), halo = mul(n, remap(n, d, 0.1, 0, { curve: "in", pow: 2.5 }), add(n, k(n, 0.12), mul(n, up, k(n, 0.3))));
    n("output", COLOR([[0, "#000000"], [0.25, "#3a1c9a"], [0.5, "#e0683c"], [0.78, "#ffc890"], [1, "#fff6e8"]], { edge: 0 }), { value: mul(n, max(n, line, halo), add(n, k(n, 0.35), max(n, mul(n, up, k(n, 0.65)), mul(n, low, k(n, 0.55))))), alpha: one(n) });
  });
  // ribbons born under the lip of the turning wave: they leave it, close up and end in a point
  mesh("fl2SwirlRibbons", "Ribbons that leave a turning wave (spirals, long points)", n => {
    const S = (ua0, r0, r1, uz, h, turns, width) => move(n, sweep(n, n("mcspiral", { turns, r0, r1, h, res: 96, dir: "ccw", ua0 }), RIB, { align: "center", width, segs: 200, wsegs: 4, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.62, ease: "out", roll: 62 }), { uz }); return merge(n, S(0, 124, 26, 48, 142, 1.7, 40), S(125, 122, 44, 44, 98, 1.45, 34), S(245, 126, 18, 46, 172, 1.95, 28));
  });
  // bow wave of a crystal: a sharp nose, then fingers of light torn backward
  mesh("fl2BowWave", "Bow wave (pointed nose on +X, open behind)", n => move(n, n("mrevolve", { sides: 48, shade: "smooth", sweep: 360, turn: 0 }, { curve: n("mcedit", { pts: [[128, -190], [92, -110], [60, -35], [32, 32], [12, 78], [0, 104]].map(([x, y]) => [x / 200, y / 200, 1]), mode: "smooth", size: 400, plane: "yz", uePlane: true, closed: false }) }), { pitch: -90 }));
  tex("fl2BowTorn", "Bow wave (bright nose, torn fingers, tiles in U)", n => {
    const y = xy(n, "y"), uv = n("append", {}, { x: add(n, xy(n, "x"), mul(n, y, k(n, 0.35))), y: sub(n, k(n, 1), y) }), S = (count, height, width, seed) => n("pt_tongues", { count, height, hrand: 0.75, width, lean: 0.12, wave: 0.35, sharp: 0.9, seed }, { uv }), a = remap(n, S(11, 0.95, 0.85, 5), 0.02, 0.5), b = remap(n, S(17, 0.6, 0.5, 9), 0.02, 0.5);
    n("output", MASK({ edge: 0 }), { value: mul(n, max(n, a, mul(n, b, k(n, 0.7))), remap(n, y, 0.1, 0.95, { curve: "in", pow: 1.2, o0: 0.12 })) });
  }, WRAP);
  tex("fl2CrossStrands", "Tail of a comet (strands that cross, head on the right)", n => {
    const x = xy(n, "x"), w0 = n("warp", { strength: 0.07, wscale: 2, evolve: 0, seed: 7 }), y = half(n, xyv(n, w0, "y")), wd = mul(n, remap(n, x, 0, 0.8, { curve: "in", pow: 1.3, o0: 0.02, o1: 0.26 }), remap(n, x, 1, 0.5, { curve: "out", pow: 1.7 })), q = n("div", {}, { a: y, b: max(n, wd, k(n, 0.004)) }), S = (count, height, width, seed, lean, wave) => n("pt_tongues", { count, height, hrand: 0.75, width, lean, wave, sharp: 0.7, seed }, { uv: n("append", {}, { x: add(n, mul(n, q, k(n, 0.42)), k(n, 0.5)), y: sub(n, k(n, 0.96), x) }) });
    const a = S(8, 0.98, 1.2, 4, 0.3, 1.3), b = S(6, 0.85, 1.5, 12, 0.35, 1), d = n("abs", {}, { x: q }), core = mul(n, remap(n, d, 0.32, 0.06), remap(n, x, 0.45, 0.88, { curve: "in", pow: 1.5 }));
    n("output", MASK({ edge: 0 }), { value: mul(n, max(n, max(n, mul(n, remap(n, a, 0, 0.3), k(n, 0.25)), mul(n, remap(n, a, 0.3, 0.6), k(n, 0.55))), max(n, mul(n, remap(n, b, 0.15, 0.5), k(n, 0.5)), core)), remap(n, d, 1.15, 0.9)) });
  });
  // a cut that follows a blade: half an arc, thin, its far end melts
  tex("fl2ArcCut", "Cut in the ground, curved (thin arc)", n => {
    const w = n("warp", { strength: 0.012, wscale: 9, evolve: 0, seed: 6 }), r = remap(n, n("gradient", { kind: "radial" }, { uv: w }), 1, 0, { curve: "lin", o1: 0.5 }), x = xy(n, "x"), y = xy(n, "y"), end = mul(n, remap(n, x, 0.98, 0.25, { curve: "in", pow: 1.3 }), remap(n, y, 0.5, 0.72)), d = n("abs", {}, { x: sub(n, r, k(n, 0.43)) }), line = remap(n, sub(n, mul(n, end, k(n, 0.011)), d), -0.002, 0.004), halo = mul(n, remap(n, d, 0.09, 0, { curve: "in", pow: 2.2, o1: 0.4 }), end);
    n("output", MASK({ edge: 0 }), { value: max(n, line, halo) });
  });
  // thin danger ring: the weapon stays the brightest thing
  tex("fl2AxeRange", "Axe range (thin red ring, short ticks)", n => {
    const r = radial(n), t = n("rr_repeat", { n: 24, rad: 0.418, sc: 1 }), tk = n("shape", { shape: "circle", size: 0.004, soft: 0.003 }, { uv: t }), l = max(n, ring(n, 0.44, 0.0055, 0.003), mul(n, tk, k(n, 0.8))), veil = mul(n, remap(n, r, 0.12, 0.42, { curve: "in", pow: 1.8, o0: 0.4, o1: 0 }), remap(n, r, 0.1, 0.125));
    n("output", COLOR([[0, "#22040a"], [0.45, "#8c1016"], [0.8, "#e0401e"], [1, "#ffa060"]], { edge: 0 }), { value: max(n, mul(n, l, k(n, 0.8)), mul(n, veil, k(n, 0.45))), alpha: max(n, l, veil) });
  });
  // dust: wide soft clouds that melt into each other
  AF.flipbookPresets.fl2SoftDust = AF.presetGraph("fl2SoftDust", { name: "Soft dust atlas 2×2 (wide, melting borders)", mode: "oneshot", cols: 2, rows: 2, cell: 512, fps: 8, quality: 2, vary: true, stillT: 0.5 }, n => {
    const w = n("warp", { strength: 0.05, wscale: 4, evolve: 0, seed: 2 }), a = n("sm_puff", { count: 20, size: 0.21, stretch: 0.12, tail: 0.25, light: -80, soft: 0.3, seed: 1 }, { uv: w }), z = soft(n, 4, 4), r = radial(n);
    n("output", COLOR([[0, "#2c221c"], [0.35, "#54433a"], [0.65, "#87705c"], [1, "#d8b088"]], { edge: 0 }), { value: add(n, [a, "shade"], mul(n, half(n, z), k(n, 0.35))), alpha: mul(n, remap(n, add(n, a, mul(n, half(n, z), k(n, 1.2))), 0.05, 1.1), remap(n, r, 0, 0.3)) });
  });
  // eight swords planted around the center, their points on the ground
  mesh("fl2SwordsPlanted", "Eight swords planted around the center", n => {
    const blade = gem(n, [[0, 0], [1, 0.2], [0.82, 0.95], [0, 1]], 13, 150, 4, 0, { usx: 0.3 }), guard = gem(n, [[0, 0], [1, 0.5], [0, 1]], 8, 62, 4, 0, { uy: -31, uz: 150, roll: 90, usx: 0.7 }), grip = gem(n, [[0.6, 0], [0.7, 0.72], [1.7, 0.86], [0, 1]], 4, 46, 6, 0, { uz: 150 }), s = merge(n, blade, guard, grip);
    return all(n, Array.from({ length: 8 }, (_, i) => move(n, move(n, s, { uz: 26, s: 1.2 }), { pitch: -50, yaw: i * 45 + 22 })));
  });
  // disc of matter with a hole wider than the ball: the ball stays whole, the disc crosses its lower part
  tex("fl2DiscMask", "Shape of a disc around a ball (mask: wide hole)", n => { const r = radial(n); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, r, 0.03, 0.3), remap(n, r, 0.63, 0.52)) }); });
  // smoke after the fire: cold gray, soft borders, a little light from above
  AF.flipbookPresets.fl2ColdSoot = AF.presetGraph("fl2ColdSoot", { name: "Cold soot atlas 2×2 (gray smoke, soft borders)", mode: "oneshot", cols: 2, rows: 2, cell: 512, fps: 8, quality: 2, vary: true, stillT: 0.42, varyMoment: 0.2 }, n => {
    const v = n("vl_smoke", { r0: 0.1, r1: 0.38, rise: 0, dens: 2.6, bil: 1.8, det: 3, turb: 0.85, fire: 0, fade: 1, amb: 0.14, az: 60, el: 30, shad: 1.2, seed: 4 }); n("output", COLOR([[0, "#17151a"], [0.35, "#332e34"], [0.7, "#5e5454"], [1, "#94806e"]], { edge: 0 }), { value: [v, "light"], alpha: remap(n, [v, "alpha"], 0.05, 1) });
  });
  // same strokes as novaCrescents and novaArcRight, but each one ends in a point just above the ground
  const PAINT = { profile: "ribbon", align: "center", facing: "fixed", up: "Z", double: true, segs: 64, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5 }, C = (n, r, a0, a1, width) => move(n, sweep(n, K.arc(n, r, a0, a1), PAINT, { width }), { pitch: 90 });
  mesh("fl2NovaCrescents", "Crescents (half circle of strokes, pointed at the ground)", n => merge(n, C(n, 100, -87, 18, 26), C(n, 103, -4, 48, 13), C(n, 98, -84, -50, 15)));
  mesh("fl2NovaArcRight", "Crescent, right side (pointed at the ground)", n => C(n, 100, 12, 87, 25));
  /* ======== seen in Unreal on a black stage: corrections (keys u2...) ======== */
  // ---- great wave: a roll of foam on the crest and another one at the foot, thick in the middle, pointed at both ends
  const roll = (n, r, a, radius, uz, amount, scale, seed) => n("mnoise", { amount, scale, oct: 2, seed }, { mesh: move(n, sweep(n, K.arc(n, r, -a, a), { profile: "tube", facing: "fixed", up: "Z" }, { radius, segs: 160, sides: 20, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out" }), { ux: -230, uz }) });
  mesh("u2CrestRoll", "Roll of foam on the crest of the rolling wave", n => merge(n, roll(n, 240, 31, 10, 187, 13, 17, 4), roll(n, 268, 27, 8, 175, 10, 13, 9)));
  mesh("u2FootRoll", "Roll of foam at the foot of the rolling wave", n => merge(n, roll(n, 268, 56, 9, 4, 11, 16, 7), roll(n, 284, 42, 6, 2, 8, 12, 3)));
  tex("u2FoamLight", "Light on foam (white, blue shadow below, for MatCap)", n => {
    const w = n("warp", { strength: 0.04, wscale: 3, evolve: 0, seed: 5 }), v = add(n, remap(n, xyv(n, w, "y"), 0.15, 0.62, { o1: 0.8 }), remap(n, xyv(n, w, "x"), 0.9, 0.2, { o1: 0.2 }));
    n("output", COLOR([[0, "#1a7f92"], [0.3, "#49b8c0"], [0.5, "#a4e6e2"], [0.62, "#e4fbf7"], [1, "#ffffff"]], { edge: 0 }), { value: v, alpha: one(n) });
  });
  tex("u2Drop", "Drop of water (round, clean border)", n => {
    const c = n("shape", { shape: "circle", size: 0.36, soft: 0.03 }), i = n("shape", { shape: "circle", size: 0.24, soft: 0.16, offX: -0.05, offY: 0.08 }); n("output", COLOR([[0, "#2fa8b4"], [0.5, "#9ceae4"], [1, "#ffffff"]], { edge: 0 }), { value: i, alpha: c });
  });
  // both ends go down to the ground like the shoulders of a real wave
  tex("u2WaveEnds", "Shape of a rolling wave, shoulders that go down (mask)", n => {
    const y = xy(n, "y"), b = soft(n, 4, 17), c = soft(n, 7, 8), f = soft(n, 2, 5, 2, 3), e = add(n, mul(n, half(n, b), k(n, 0.1)), mul(n, half(n, c), k(n, 0.08))), lim = remap(n, y, 0.04, 0.9, { curve: "in", pow: 0.9, o0: 0.02, o1: 0.33 }), d = sub(n, add(n, side2(n), mul(n, half(n, f), k(n, 0.2))), lim);
    n("output", MASK({ edge: 0 }), { value: mul(n, mul(n, remap(n, d, 0, 0.04), remap(n, add(n, y, e), 0.935, 0.9)), remap(n, add(n, y, mul(n, e, k(n, 0.7))), 0.045, 0.075)) });
  });
  // foam left on the ground: a net of bubbles, torn border
  tex("u2FoamNet", "Net of foam left on the ground (torn border)", n => {
    const w = n("warp", { strength: 0.06, wscale: 4, evolve: 0, seed: 9 }), r = n("gradient", { kind: "radial" }, { uv: w }), z = soft(n, 3, 12), W = (freq, seed) => n("ax_cells", { kind: "web", freq, jit: 1, thick: 0.06, seed }, { uv: w }), cov = add(n, remap(n, r, 0.05, 0.75), mul(n, half(n, z), k(n, 1.1)));
    n("output", COLOR([[0, "#2a98a4"], [0.5, "#9ae4e0"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, W(8, 3), k(n, 0.2)), alpha: mul(n, remap(n, max(n, W(8, 3), mul(n, W(14, 8), k(n, 0.7))), 0.22, 0.4), remap(n, cov, 0.2, 0.55)) });
  });
  // ---- poison dome: clouds with a different shape each time (few lobes, bent by a strong distortion, low and wide)
  const cloud = (key, name, ramp, light) => { AF.flipbookPresets[key] = AF.presetGraph(key, { name, mode: "oneshot", cols: 3, rows: 3, cell: 384, fps: 8, quality: 2, vary: true, stillT: 0.5 }, n => {
    const w = n("warp", { strength: 0.2, wscale: 2, evolve: 0, seed: 3 }), w2 = n("warp", { strength: 0.03, wscale: 8, evolve: 0, seed: 6 }, { uv: w }), a = n("sm_puff", { count: 9, size: 0.19, stretch: 0.05, tail: 0.5, light, soft: 0.16, seed: 1 }, { uv: w2 }), z = soft(n, 4, 4), r = radial(n);
    n("output", COLOR(ramp, { edge: 0 }), { value: add(n, [a, "shade"], mul(n, half(n, z), k(n, 0.35))), alpha: mul(n, remap(n, add(n, a, mul(n, half(n, z), k(n, 1.1))), 0.12, 0.95), remap(n, r, 0.02, 0.25)) });
  }); };
  cloud("u2ToxicMist", "Toxic mist atlas 3×3 (every cloud is different)", [[0, "#05382e"], [0.4, "#0f7450"], [0.75, "#34b858"], [1, "#a4ee4e"]], 100);
  tex("u2DomeVeins", "Height of the veins on a dome (mask: nothing near the top)", n => n("output", MASK({ edge: 0 }), { value: remap(n, xy(n, "y"), 0.97, 0.76) }));
  // ---- lightning: smoke lit from below by the burning ground
  cloud("u2StormSmoke", "Storm smoke atlas 3×3 (violet, lit from below)", [[0, "#17122c"], [0.35, "#33285c"], [0.65, "#6a54a8"], [0.85, "#a890e8"], [1, "#dccfff"]], -85);
  // ---- souls: two other characters next to the round ghost
  const soul = (key, name, P, up, more) => { AF.flipbookPresets[key] = AF.presetGraph(key, { name, mode: "loop", cols: 4, rows: 4, cell: 256, fps: 18, quality: 2 }, n => {
    const uv = n("append", {}, { x: xy(n, "x"), y: add(n, xy(n, "y"), k(n, up)) }), g = n("mg_soul", P, { uv }), y = xy(n, "y"), M = more(n), d = max(n, [g, "depth"], M.horn), body = max(n, g, remap(n, M.horn, 0, 0.12)), dark = max(n, [g, "eyes"], M.dark || k(n, 0));
    const rim = remap(n, d, 0.42, 0.04, { curve: "in", pow: 1.4, o1: 0.62 }), top = remap(n, y, 0.35, 0.95, { o0: 0.22, o1: 0.42 });
    n("output", COLOR([[0, "#02120f"], [0.2, "#0a5a50"], [0.42, "#1cb094"], [0.7, "#7af0d0"], [1, "#f0fff8"]], { edge: 0.01 }), { value: mul(n, n("saturate", {}, { x: add(n, rim, top) }), n("oneminus", {}, { x: dark })), alpha: mul(n, body, remap(n, y, 0, 0.5, { o0: 0.1 })) });
  }); };
  const spike = (n, offX, offY, size, tip, rot) => n("shape", { shape: "drop", size, tip, soft: 0.05, inner: 0.95, offX, offY, rot });
  soul("u2SoulFlame", "Soul, will-o'-the-wisp (head like a flame, one long tail)", { head: 0.19, wave: 0.3, curls: 1.5, side: 0, eyes: 1, len: 2.4, seed: 5 }, 0.16, n => ({ horn: spike(n, 0.015, 0.215, 0.14, 2.5, -8) }));
  soul("u2SoulWail", "Soul that wails (wide, two horns, open mouth)", { head: 0.27, wave: 0.07, curls: 0.6, side: 1.25, eyes: 1, len: 1.6, seed: 9 }, 0.1, n => ({ horn: max(n, spike(n, -0.17, 0.285, 0.055, 3.4, 42), spike(n, 0.17, 0.285, 0.055, 3.4, -42)), dark: n("shape", { shape: "circle", size: 0.055, soft: 0.02, offY: 0.06, aspect: 0.8 }) }));
  // ---- spinning axe: same shapes, UV seen from above, so that a dissolve crosses the whole axe in one clean line
  const flatUV = (key, name, src) => mesh(key, name, n => n("muvproj", { ch: "0", type: "planar", axis: "y", fit: "stretch" }, { mesh: src(n) }));
  const Dm = [[0, 0], [1, 0.3], [0, 1]], fan = (n, s) => gem(n, [[0.42, 0], [0.4, 0.3], [0.68, 0.7], [1, 1], [0, 1.02]], 40, 56, 4, 45, { ux: 164, uy: s * 2, roll: s * 90, usy: 0.2 }), rod = (n, r, len, ux, pts) => gem(n, pts, r, len, 6, 0, { ux, pitch: -90 }), blade = (n, s) => move(n, sweep(n, K.arc(n, 66, s * 36, s * 144, { n: 32 }), { profile: "tube", facing: "follow", up: "Z" }, { radius: 15, segs: 24, sides: 4, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out" }), { ux: 164, uy: s * -4, usz: 0.4 });
  flatUV("u2AxeHead", "Double axe, blades (UV from above, for a wipe)", n => all(n, [blade(n, 1), blade(n, -1), gem(n, Dm, 13, 74, 4, 0, { ux: 176, pitch: -90, usx: 0.4 }), fan(n, 1), fan(n, -1)]));
  flatUV("u2AxeHandle", "Double axe, handle (UV from above, for a wipe)", n => all(n, [rod(n, 3.6, 176, 10, [[0.7, 0], [1, 0.02], [1, 0.98], [0.7, 1]]), rod(n, 9, 30, 150, [[0.5, 0], [1, 0.2], [0.75, 0.5], [1, 0.8], [0.5, 1]]), rod(n, 7, 16, 2, [[0, 0], [1, 0.4], [0.6, 1]]), rod(n, 5.4, 6, 60, [[0.6, 0], [1, 0.5], [0.6, 1]]), rod(n, 5.4, 6, 104, [[0.6, 0], [1, 0.5], [0.6, 1]])]));
})();
