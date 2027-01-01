/* VFX All-in-One · presets-water.js (v145) — a realistic waterfall made only with the nodes of the tool: textures, flipbooks, meshes and the effect "Waterfall".
 * The falling water is a still, seamless texture that flows (Panner) on sheets whose V counts seconds: it accelerates like real water. Axes: the water falls toward -X, the camera looks toward +X. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q || !AF.refEffects) return;
  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { move } = K, { COLOR, remap, mul, radial } = Q;
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c], tile = (n, tileX, tileY) => n("uv", { tileX, tileY });
  const noise = (n, kind, freq, seed, p, uv) => n("ax_wnoise", Object.assign({ kind, freq, oct: 4, warp: 0.5, evolve: 0, seed }, p), uv ? { uv } : {});
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 2, rows: 2, cell: 512, fps: 8, quality: 2 }, o), fn); };
  const ATLAS = { vary: true, stillT: 0.5 }, WATER = [[0, "#22323a"], [0.3, "#58686f"], [0.52, "#94a3a9"], [0.72, "#d2dbde"], [1, "#fbfdfd"]];

  /* ======== textures ======== */
  const fall = (key, name, p, ramp) => tex(key, name, n => { const w = n("wf_fall", p); n("output", COLOR(ramp || WATER, { edge: 0 }), { value: w, alpha: [w, "alpha"] }); }, WRAP);
  fall("wfFallMain", "Falling water, main (clumps and tails, seamless)", { nx: 4, ny: 2, len: 1.7, thr: 0.5, holes: 0.74, fine: 1.35, soft: 0.5, rel: 1.3, seed: 3 });
  fall("wfFallBack", "Falling water, back (long threads, seamless)", { nx: 3, ny: 1, len: 1.2, thr: 1.3, holes: 0.3, fine: 0.35, soft: 0.6, rel: 0.7, seed: 12 }, [[0, "#1c2528"], [0.4, "#4b585d"], [0.75, "#939fa3"], [1, "#d3dbdd"]]);
  fall("wfFallTorn", "Falling water, torn strips (seamless)", { nx: 5, ny: 2, len: 1.5, thr: 0.5, holes: 1.05, fine: 1.5, soft: 0.4, rel: 1.4, seed: 27 });
  tex("wfRock", "Broken wet rock (gray, seamless)", n => n("output", MASK({ edge: 0 }), { value: n("wf_rock", { nx: 3, ny: 4, small: 0.55, crack: 0.8, grain: 0.7, seed: 6 }) }), WRAP);
  tex("wfPulse", "Pulses of a waterfall (where the water is thick, seamless)", n => { const a = noise(n, "smooth", 2, 31, { oct: 4, warp: 0.6 }, tile(n, 2, 1)); n("output", MASK({ edge: 0 }), { value: remap(n, a, 0.34, 0.6, { o0: 0.12, curve: "smooth" }) }); }, WRAP);
  tex("wfRipple", "Ripples of a pool (gray, seamless)", n => n("output", MASK({ edge: 0 }), { value: noise(n, "smooth", 4, 5, { oct: 3, warp: 0.8 }) }), WRAP);
  tex("wfFoam", "Foam on water (broken froth and bubbles, seamless)", n => {
    const z = noise(n, "smooth", 3, 11, { oct: 7, warp: 1.2 }), f = noise(n, "turb", 12, 21, { oct: 5, warp: 0.7 }), g = noise(n, "smooth", 34, 5, { oct: 3, warp: 0.6 }), b = n("ax_cells", { kind: "edge", freq: 24, jit: 1, seed: 9 }, { uv: n("uv", { tileX: 2, tileY: 2 }, { uv: n("warp", { strength: 0.03, wscale: 10, evolve: 0, seed: 7 }) }) });
    const v = add(n, add(n, z, mul(n, add(n, f, k(n, -0.3)), k(n, 0.5))), add(n, mul(n, add(n, g, k(n, -0.5)), k(n, 0.55)), remap(n, b, 0, 0.35, { o0: 0.05, o1: -0.05 }))); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, v, 0.5, 0.98, { curve: "smooth" }), remap(n, g, 0.25, 0.7, { o0: 0.6, o1: 1 })) });
  }, WRAP);
  tex("wfFoamMask", "Foam, where it is (mask: thick in the middle, torn border)", n => { const z = noise(n, "smooth", 4, 15, { oct: 4, warp: 0.8 }); n("output", MASK({ edge: 0 }), { value: remap(n, add(n, radial(n), mul(n, z, k(n, 0.45))), 0.3, 1.15, { curve: "in", pow: 2.1 }) }); });

  tex("wfSky", "Overcast sky (soft clouds)", n => { const a = noise(n, "smooth", 2, 17, { oct: 6, warp: 0.25 }, tile(n, 2, 4)), v = add(n, mul(n, a, k(n, 0.75)), mul(n, xy(n, "y"), k(n, -0.28))); n("output", COLOR([[0, "#8496a4"], [0.35, "#a3b0ba"], [0.6, "#c0c9cf"], [0.9, "#e0e5e8"]], { edge: 0 }), { value: add(n, v, k(n, 0.22)), alpha: k(n, 1) }); }, WRAP);

  /* ======== flipbooks ======== */
  book("wfMist", "Mist of a waterfall 2×2 (soft cloud, Random atlas)", ATLAS, n => { const v = n("vl_smoke", { r0: 0.1, r1: 0.4, rise: 0, dens: 0.85, bil: 2.6, det: 5, turb: 1.6, fire: 0, fade: 1, amb: 0.75, shad: 0.5, az: 110, el: 40, seed: 7 }); const z = noise(n, "smooth", 3, 8, { oct: 5, warp: 0.9 }), soft = remap(n, add(n, radial(n), mul(n, add(n, z, k(n, -0.5)), k(n, 0.95))), 0.06, 0.7, { curve: "smooth" }); n("output", COLOR([[0, "#8fa0a8"], [1, "#ffffff"]], { edge: 0.06 }), { value: [v, "light"], alpha: mul(n, [v, "alpha"], soft) }); });
  book("wfChurn", "White water 2×2 (boiling foam, Random atlas)", ATLAS, n => { const v = n("vl_smoke", { r0: 0.1, r1: 0.36, rise: 0, dens: 3, bil: 4.2, det: 5, turb: 1.4, fire: 0, fade: 1, amb: 0.42, shad: 1.5, az: 115, el: 30, seed: 21 }); const z = noise(n, "smooth", 5, 18, { oct: 5, warp: 1 }), torn = remap(n, add(n, radial(n), mul(n, add(n, z, k(n, -0.5)), k(n, 1.1))), 0.12, 0.6, { curve: "smooth" }); n("output", COLOR([[0, "#4f656f"], [0.5, "#93a5ad"], [0.85, "#e6eced"], [1, "#ffffff"]], { edge: 0.05 }), { value: [v, "light"], alpha: mul(n, [v, "alpha"], torn) }); });
  book("wfClump", "Clump of falling water 2×2 (Random atlas)", ATLAS, n => {
    const w = n("wf_fall", { nx: 2, ny: 1, len: 1.3, thr: 0.7, holes: 0.25, fine: 1.2, soft: 0.5, rel: 1.3, seed: 5 }), z = noise(n, "smooth", 4, 3, { oct: 4, warp: 0.9 }), r = add(n, radial(n), mul(n, add(n, z, k(n, -0.5)), k(n, 0.6))); n("output", COLOR(WATER, { edge: 0.04 }), { value: w, alpha: mul(n, [w, "alpha"], remap(n, r, 0.22, 0.6)) });
  });
  book("wfSpray", "Spray of a waterfall (drops thrown up, 4×4)", { cols: 4, rows: 4, cell: 384, fps: 20 }, n => { const s = n("wf_spray", { drops: 130, high: 0.8, spread: 0.5, size: 0.0055, mist: 0.35, seed: 4 }); n("output", COLOR([[0, "#8799a1"], [0.6, "#dfe7ea"], [1, "#ffffff"]], { edge: 0 }), { value: s, alpha: [s, "alpha"] }); });

  /* ======== meshes: the edge is above the origin, 800 cm high ======== */
  const H = 800, back = (n, m, p) => move(n, m, Object.assign({ yaw: 180 }, p));
  mesh("wfSheetBack", "Falling water sheet, back (800 cm)", n => back(n, n("mwfall", { w: 250, h: H, run: 190, v0: 120, wide: 0.22, fold: 20, nf: 4, side: 0.34, seed: 5 })));
  mesh("wfSheetMain", "Falling water sheet, main (800 cm)", n => back(n, n("mwfall", { w: 264, h: H, run: 190, v0: 150, wide: 0.5, fold: 60, nf: 5, side: 0.2, seed: 2 })));
  mesh("wfSheetFront", "Falling water sheet, front (800 cm)", n => back(n, n("mwfall", { w: 225, h: H, run: 190, v0: 172, wide: 0.55, fold: 95, nf: 6, side: 0.3, clear: 0.9, seed: 8 }), { uz: 3 }));
  mesh("wfCliff", "Cliff of a waterfall (800 cm, mossy)", n => back(n, n("mcliff", { h: H, size: 250, rough: 135, flat: 2.3, moss: 0.42 })));
  mesh("wfBoulders", "Boulders around a pool", n => n("mrocks", { n: 70, r0: 600, r1: 900, size: 78, var: 0.75, cut: 0.8, dir: 180, gap: 95, moss: 0.36, seed: 4 }));
  mesh("wfSkyWall", "Sky behind a set (card, 90 x 40 m)", n => n("mxform", { ux: 0, uy: 0, uz: 0, roll: 0, pitch: 0, yaw: 180, usx: 9, usy: 9, usz: 4 }, { mesh: n("mplane", { w: 1000, h: 1000 }) }));
  mesh("wfLipRocks", "Rocks in the river, at the edge of a fall", n => n("mrocks", { n: 7, r0: 85, r1: 150, size: 40, var: 0.85, low: 0.55, cut: 0.7, dir: 0, gap: 185, sink: 0.5, det: 4, moss: 0.25, tone: 0.75, seed: 13 }));
  mesh("wfFrothDisc", "Disc of froth (oval)", n => n("mxform", { ux: 0, uy: 0, uz: 0, usx: 0.62, usy: 1, usz: 1 }, { mesh: n("mdisc", { ro: 440, ri: 0, seg: 64, rings: 12 }) }));
  mesh("wfPool", "Pool (disc, 32 m)", n => n("mdisc", { ro: 1600, ri: 0, seg: 96, rings: 24 }));

  /* ======== the effect ======== */
  /* every speed is a multiple of 0.1: after 10 s each texture is back in place, the loop has no jump */
  const ON = { spawn: "loop", rate: 0.5, life: 2, fout: 0 }, A = { blend: "alpha" }, FALL = { ...ON, ...A };
  AF.refEffects.waterfall = { name: "Waterfall", dur: 10, loop: true, bg: "day", char: false, cam: { yaw: 12, pitch: -4, dist: 1750, tz: 430, tx: -60 }, layers: [
    { name: "Mist in front", tex: "wfMist", ...A, spawn: "loop", rate: 11, life: 4.5, lifeVar: 0.3, size: 330, sizeVar: 0.45, s0: 0.4, s1: 1.7, px: -240, pz: 50, shape: "box", bx: 160, by: 480, bz: 30, vel: "cone", cone: 110, speed: 110, speedVar: 0.5, turb: 40, rotRand: true, spin: 8, alpha: 0.07, sof: 220, c0: "#e8f0f4", c1: "#e8f0f4", fin: 0.3, fout: 0.6 },
    { name: "Spray, front", tex: "wfSpray", ...A, spawn: "loop", rate: 30, life: 0.95, lifeVar: 0.25, size: 290, sizeVar: 0.5, bottom: true, px: -225, pz: -14, shape: "box", bx: 130, by: 380, bz: 0, alpha: 0.9, sof: 20, fin: 0.04, fout: 0.3 },
    { name: "White water at the foot", tex: "wfChurn", ...A, spawn: "loop", rate: 48, life: 0.7, lifeVar: 0.3, size: 92, sizeVar: 0.5, s0: 0.45, s1: 1.4, px: -200, pz: 18, shape: "box", bx: 130, by: 280, bz: 20, vel: "cone", cone: 130, speed: 210, speedVar: 0.6, grav: -300, rotRand: true, spin: 60, alpha: 0.5, sof: 60, fin: 0.12, fout: 0.5 },
    { name: "Drops that jump", tex: "tex:softGlow", ...A, spawn: "loop", rate: 300, life: 0.95, lifeVar: 0.35, size: 6, sizeVar: 0.65, stretch: 2.2, px: -205, pz: 15, shape: "box", bx: 130, by: 360, bz: 0, vel: "cone", cone: 95, speed: 480, speedVar: 0.65, grav: -980, align: "vel", bright: 1.05, alpha: 0.85, fin: 0.08, fout: 0.2 },
    { name: "Drops", tex: "tex:softGlow", ...A, spawn: "loop", rate: 120, life: 1.1, lifeVar: 0.25, size: 5, sizeVar: 0.5, stretch: 3.2, px: -90, pz: 640, shape: "box", bx: 60, by: 330, bz: 300, vel: "conex", cone: 70, speed: -130, speedVar: 0.6, grav: -900, align: "vel", bright: 1.1, alpha: 0.75, fin: 0.1, fout: 0.15 },
    { name: "Clumps of water", tex: "wfClump", ...A, spawn: "loop", rate: 26, life: 1.15, lifeVar: 0.12, size: 95, sizeVar: 0.4, stretch: 2.2, s0: 0.5, s1: 1.3, px: -25, pz: 715, shape: "box", bx: 20, by: 200, bz: 40, vel: "conex", cone: 24, speed: -165, speedVar: 0.25, grav: -980, align: "vel", alpha: 0.65, fin: 0.25, fout: 0.15 },
    { name: "Falling water, torn front", mesh: "mesh:wfSheetFront", tex: "tex:wfFallTorn", ...FALL, tileU: 1, tileV: 1.9, panY: -1.9, tex2: "tex:wfPulse", t2m: "cut", t2b: 1.1, t2U: 1, t2V: 0.9, t2Y: -0.9, alpha: 0.9 },
    { name: "Falling water, main", mesh: "mesh:wfSheetMain", tex: "tex:wfFallMain", ...FALL, tileU: 1, tileV: 1.5, panY: -1.5, tex2: "tex:wfPulse", t2m: "cut", t2s: 0.85, t2b: 1.3, t2U: 2, t2V: 0.6, t2Y: -0.6, bright: 0.94 },
    { name: "Falling water, back", mesh: "mesh:wfSheetBack", tex: "tex:wfFallBack", ...FALL, tileU: 1, tileV: 0.9, panY: -0.9, alpha: 0.9 },
    { name: "Mist behind", tex: "wfMist", ...A, spawn: "loop", rate: 8, life: 5, lifeVar: 0.3, size: 460, sizeVar: 0.45, s0: 0.5, s1: 1.6, px: -170, pz: 110, shape: "box", bx: 80, by: 640, bz: 90, vel: "cone", cone: 90, speed: 85, speedVar: 0.5, turb: 40, rotRand: true, spin: 6, alpha: 0.072, sof: 420, c0: "#e0eaef", c1: "#e0eaef", fin: 0.35, fout: 0.6 },
    { name: "Froth around the foot", mesh: "mesh:wfFrothDisc", tex: "tex:wfFoam", msk: "tex:wfFoamMask", dst: "tex:perlin", dsU: 0.03, dsV: 0.03, dsY: 0.1, tex2: "tex:wfFoam", t2m: "add", t2s: 0.9, t2b: 1, t2U: 2.7, t2V: 1.9, t2Y: -0.1, ...FALL, px: -215, pz: 9, tileU: 2, tileV: 1.4, panY: -0.2, bright: 0.95 },
    { name: "Foam on the pool", mesh: "mesh:wfPool", tex: "tex:wfFoam", msk: "tex:wfFoamMask", dst: "tex:perlin", dsU: 0.02, dsV: 0.02, dsT: 3, dsY: 0.1, ...FALL, px: -330, pz: 7, tileU: 5.5, tileV: 2.9, panY: -0.1, tex2: "tex:wfFoam", t2m: "add", t2s: 0.35, t2b: 0.8, t2U: 9, t2V: 5, t2Y: -0.2, alpha: 0.8 },
    { name: "Pool", mesh: "mesh:wfPool", tex: "tex:wfRipple", tex2: "tex:wfRipple", t2m: "add", t2b: 1, t2s: 0.35, t2U: 19, t2V: 15, t2X: 0.1, t2Y: -0.5, mirr: 1, ...ON, blend: "lit", wet: 1, relf: 16, relo: true, px: -200, pz: 4, tileU: 7, tileV: 6, panY: -0.2, c0: "#1a3331", c1: "#1a3331" },
    { name: "Boulders", mesh: "mesh:wfBoulders", tex: "tex:wfRock", ...ON, blend: "lit", vtint: true, wet: 0.15, trip: 260, relf: 20, px: -200, bright: 1.4 },
    { name: "Rocks at the edge", mesh: "mesh:wfLipRocks", tex: "tex:wfRock", ...ON, blend: "lit", vtint: true, wet: 0.15, trip: 160, relf: 12, px: 25, pz: 772, bright: 1.9 },
    { name: "Cliff", mesh: "mesh:wfCliff", tex: "tex:wfRock", ...ON, blend: "lit", vtint: true, wet: 0.12, trip: 620, relf: 40, bright: 1.5 },
    { name: "Sky", mesh: "mesh:wfSkyWall", tex: "tex:wfSky", ...ON, blend: "mask", px: 2600, pz: 900, bright: 0.75 } ] };
})();
