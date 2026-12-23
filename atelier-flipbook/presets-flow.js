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

  /* ======== water: the foam around a dome ======== */
  tex("foamLine", "Foam line (leaning waves, tiles in U, for Around the center)", n => {
    const c = n("pt_crest", { count: 5, base: 0.945, height: 0.05, hrand: 0.8, width: 1, lean: 1, wisp: 0, soft: 0.006, seed: 3 }, { uv: out(n) }), v = [n("split", {}, { uv: out(n) }), "y"]; n("output", MASK({ edge: 0 }), { value: mul(n, c, remap(n, v, 0.905, 0.915)) });
  });
})();
