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
})();
