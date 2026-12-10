/* Atelier Flipbook · presets-texture.js — standard real-time VFX textures for the Texture tab.
 * Owner: texture presets. Format: AF.texturePresets[key] = () => ({ name, nodes, links, cell, output: "image" }).
 * Missing params take the node defaults (the app fills them in). Layout: left to right, ~260 px per column. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const P = AF.texturePresets = AF.texturePresets || {};

  /* Small graph builder: add(type, col, row, params) → id ; link(from, to, input, output = "out") */
  const X = 260, Y = 230;
  function graph(name, fn) {
    const nodes = [], links = []; let id = 1;
    const add = (type, col, row, p) => { nodes.push({ id, type, x: Math.round(col * X), y: Math.round(row * Y), preview: true, p: p || {} }); return id++; };
    const link = (from, to, ti, fo) => { links.push({ from, fo: fo || "out", to, ti }); };
    fn(add, link);
    return { name, nodes, links, cell: 1024, output: "image" };
  }
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  const MASK = (extra) => Object.assign({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "gray", ramp: GRAY }, extra || {});
  const FLASH = [[0, "#000000"], [0.22, "#4a1002"], [0.5, "#ff5a0a"], [0.78, "#ffc061"], [1, "#fffaf0"]];

  /* ---- Centered sprites (grayscale masks, black border) ---- */

  P.softGlow = () => graph("Soft Glow", (add, link) => {
    const g = add("gradient", 0, 0, { kind: "radial" });
    const halo = add("ax_remap", 1, 0, { curve: "in", pow: 2.4, o1: 0.7 });
    const core = add("ax_remap", 1, 1.4, { i0: 0.4, i1: 1, curve: "in", pow: 2.2, o1: 0.3 });
    const sum = add("add", 2, 0.6);
    const out = add("output", 3, 0.4, MASK());
    link(g, halo, "x"); link(g, core, "x"); link(halo, sum, "a"); link(core, sum, "b"); link(sum, out, "value");
  });

  P.muzzleFront = () => graph("Muzzle Flash (Front)", (add, link) => {
    const uv = add("uv", 0, 0);
    const w = add("warp", 1, 0, { strength: 0.02, wscale: 5, evolve: 0, scroll: 0 });
    const star = add("shape", 2, 0, { shape: "star", size: 0.36, starRf: 0.3, soft: 0.015, rot: 8 });
    const rays = add("ax_rays", 2, 1.9, { count: 14, width: 0.22, wrand: 0.6, inner: 0, len: 0.47, lrand: 0.55, taper: 1, soft: 0.5, flick: 0, seed: 3 });
    const m1 = add("max", 3, 0.8);
    const g = add("gradient", 2, 3.4, { kind: "radial" });
    const fall = add("ax_remap", 3, 3.4, { i0: 0, i1: 1, o1: 0.85 });
    const core = add("ax_remap", 3, 4.4, { i0: 0.6, i1: 1, curve: "out", pow: 2, o1: 0.3 });
    const m2 = add("mul", 4, 1.6);
    const m3 = add("add", 5, 2.2);
    const nz = add("noise", 4, 3.4, { kind: "fbm", freq: 6, oct: 3, evolve: 0, seed: 4 });
    const brk = add("lerp", 5, 3.4, { in_a: 0.75, in_b: 1.1 });
    const mul = add("mul", 6, 2.6);
    const out = add("output", 7, 2.6, { lo: 0.02, hi: 1, gamma: 1.1, edge: 0.02, alphaMode: "black", ramp: FLASH });
    link(uv, w, "uv"); link(w, star, "uv"); link(star, m1, "a"); link(rays, m1, "b");
    link(g, fall, "x"); link(g, core, "x"); link(m1, m2, "a"); link(fall, m2, "b"); link(m2, m3, "a"); link(core, m3, "b");
    link(nz, brk, "alpha"); link(m3, mul, "a"); link(brk, mul, "b"); link(mul, out, "value");
  });

  P.muzzleSide = () => graph("Muzzle Flash (Side)", (add, link) => {
    const uv = add("uv", 0, 1.6);
    const w = add("warp", 1, 1.6, { strength: 0.025, wscale: 4, evolve: 0, scroll: 0 });
    const main = add("shape", 2, 0, { shape: "drop", size: 0.085, tip: 3, soft: 0.02, aspect: 2.2, offX: -0.3, rot: -90 });
    const up = add("shape", 2, 1.6, { shape: "drop", size: 0.06, tip: 3, soft: 0.02, aspect: 1.9, offX: -0.32, offY: 0.03, rot: -64 });
    const dn = add("shape", 2, 3.2, { shape: "drop", size: 0.06, tip: 3, soft: 0.02, aspect: 1.9, offX: -0.32, offY: -0.03, rot: -116 });
    const m1 = add("max", 3, 0.8);
    const m2 = add("max", 4, 1.6);
    const fadeX = add("gradient", 3, 2.6, { kind: "linear", rot: 90 });
    const fall = add("ax_remap", 4, 2.6, { i0: 0, i1: 1, o1: 0.85 });
    const m3 = add("mul", 5, 1.8);
    const g = add("gradient", 4, 3.8, { kind: "radial", offX: -0.36, scale: 0.35 });
    const core = add("ax_remap", 5, 3.8, { curve: "in", pow: 1.5, o1: 0.2 });
    const sum = add("add", 6, 2.4);
    const out = add("output", 7, 2.4, { lo: 0.02, hi: 1, gamma: 1.1, edge: 0.02, alphaMode: "black", ramp: FLASH });
    link(uv, w, "uv"); link(w, main, "uv"); link(w, up, "uv"); link(w, dn, "uv");
    link(main, m1, "a"); link(up, m1, "b"); link(m1, m2, "a"); link(dn, m2, "b");
    link(fadeX, fall, "x"); link(m2, m3, "a"); link(fall, m3, "b");
    link(g, core, "x"); link(m3, sum, "a"); link(core, sum, "b"); link(sum, out, "value");
  });

  P.waterCaustics = () => graph("Water Caustics", (add, link) => {
    const uv = add("uv", 0, 1);
    const w1 = add("warp", 1, 0, { strength: 0.06, wscale: 2, evolve: 0, scroll: 0 });
    const w2 = add("warp", 1, 2.4, { strength: 0.07, wscale: 3, evolve: 0, scroll: 0 });
    const line1 = add("ax_cells", 2, 0, { kind: "edge", freq: 5, jit: 1, evolve: 0, seed: 2 });
    const rim1 = add("ax_cells", 2, 1.2, { kind: "blob", freq: 5, jit: 1, evolve: 0, seed: 2 });
    const line2 = add("ax_cells", 2, 2.4, { kind: "edge", freq: 8, jit: 1, evolve: 0, seed: 9 });
    const l1 = add("ax_remap", 3, 0, { i0: 0, i1: 0.07, o0: 1, o1: 0, curve: "in", pow: 2 });
    const r1 = add("ax_remap", 3, 1.2, { i0: 1, i1: 0, o1: 0.45, curve: "in", pow: 3 });
    const l2 = add("ax_remap", 3, 2.4, { i0: 0, i1: 0.08, o0: 0.5, o1: 0, curve: "in", pow: 2 });
    const a = add("add", 4, 0.6);
    const b = add("blend", 5, 1.4, { bmode: "screen", in_op: 1 });
    const out = add("output", 6, 1.4, MASK({ gamma: 1.1 }));
    link(uv, w1, "uv"); link(uv, w2, "uv"); link(w1, line1, "uv"); link(w1, rim1, "uv"); link(w2, line2, "uv");
    link(line1, l1, "x"); link(rim1, r1, "x"); link(line2, l2, "x");
    link(l1, a, "a"); link(r1, a, "b"); link(a, b, "a"); link(l2, b, "b"); link(b, out, "value");
  });

  P.starGlint = () => graph("Star Glint", (add, link) => {
    const uvH = add("uv", 0, 0, { tileX: 1, tileY: 8 });
    const uvV = add("uv", 0, 1.6, { tileX: 8, tileY: 1 });
    const h = add("shape", 1, 0, { shape: "circle", size: 0.48, soft: 0.01, inner: 1, offY: 3.5 });
    const v = add("shape", 1, 1.6, { shape: "circle", size: 0.48, soft: 0.01, inner: 1, offX: 3.5 });
    const cross = add("max", 2, 0.8);
    const sharp = add("power", 3, 0.8, { in_b: 1.8 });
    const g = add("gradient", 2, 2.6, { kind: "radial" });
    const glow = add("ax_remap", 3, 2.6, { curve: "in", pow: 4 });
    const sum = add("add", 4, 1.4);
    const out = add("output", 5, 1.2, MASK({ edge: 0.01 }));
    link(uvH, h, "uv"); link(uvV, v, "uv"); link(h, cross, "a"); link(v, cross, "b"); link(cross, sharp, "a");
    link(g, glow, "x"); link(sharp, sum, "a"); link(glow, sum, "b"); link(sum, out, "value");
  });

  P.shockwave = () => graph("Shockwave Ring", (add, link) => {
    const g = add("gradient", 0, 0, { kind: "radial" });
    const ring = add("ax_remap", 1, 0, { i0: 0.02, i1: 0.36, curve: "bump" });
    const shape = add("power", 2, 0, { in_b: 2.2 });
    const out = add("output", 3, 0, MASK({ edge: 0.01 }));
    link(g, ring, "x"); link(ring, shape, "a"); link(shape, out, "value");
  });

  P.smokePuff = () => graph("Smoke Puff", (add, link) => {
    const uv = add("uv", 0, 0);
    const w = add("warp", 1, 0, { strength: 0.09, wscale: 3, evolve: 0, scroll: 0 });
    const g = add("gradient", 2, 0, { kind: "radial", scale: 1.05 });
    const mask = add("ax_remap", 3, 0, { i0: 0, i1: 0.75, curve: "smooth" });
    const nz = add("ax_wnoise", 2, 1.5, { kind: "smooth", freq: 3, oct: 5, warp: 0.3, evolve: 0, seed: 6 });
    const det = add("lerp", 3, 1.5, { in_a: 0.1, in_b: 1.25 });
    const mul = add("mul", 4, 0.6);
    const out = add("output", 5, 0.6, MASK({ lo: 0.03, hi: 0.85, edge: 0.02 }));
    link(uv, w, "uv"); link(w, g, "uv"); link(g, mask, "x"); link(nz, det, "alpha");
    link(mask, mul, "a"); link(det, mul, "b"); link(mul, out, "value");
  });

  P.perlin = () => graph("Perlin Noise (Tileable)", (add, link) => {
    const uv = add("uv", 0, 0);
    const nz = add("noise", 1, 0, { kind: "fbm", freq: 4, oct: 6, evolve: 0, seed: 1 });
    const lv = add("remap", 2, 0, { lo: 0.12, hi: 0.88 });
    const out = add("output", 3, 0, MASK());
    link(uv, nz, "uv"); link(nz, lv, "x"); link(lv, out, "value");
  });

  /* ---- More sprites ---- */

  P.impactFlash = () => graph("Impact Flash (Rays)", (add, link) => {
    const rays = add("ax_rays", 0, 0, { count: 22, width: 0.45, wrand: 0.6, inner: 0.03, len: 0.47, lrand: 0.6, taper: 1, soft: 0.35, flick: 0, seed: 11 });
    const g = add("gradient", 0, 1.8, { kind: "radial" });
    const core = add("ax_remap", 1, 1.8, { i0: 0.6, i1: 1, curve: "out", pow: 2 });
    const halo = add("ax_remap", 1, 2.8, { curve: "in", pow: 3, o1: 0.35 });
    const a = add("add", 2, 0.6);
    const b = add("add", 3, 1.2);
    const out = add("output", 4, 1.2, MASK({ edge: 0.02 }));
    link(g, core, "x"); link(g, halo, "x"); link(rays, a, "a"); link(core, a, "b"); link(a, b, "a"); link(halo, b, "b"); link(b, out, "value");
  });

  P.sparkStreak = () => graph("Spark Streak", (add, link) => {
    const uvA = add("uv", 0, 0, { tileX: 10, tileY: 1 });
    const uvB = add("uv", 0, 1.6, { tileX: 20, tileY: 1 });
    const body = add("shape", 1, 0, { shape: "circle", size: 0.47, soft: 0.02, inner: 1, offX: 4.5 });
    const core = add("shape", 1, 1.6, { shape: "circle", size: 0.3, soft: 0.01, inner: 1, offX: 9.5 });
    const sum = add("add", 2, 0.8);
    const out = add("output", 3, 0.8, MASK({ gamma: 1, edge: 0.01 }));
    link(uvA, body, "uv"); link(uvB, core, "uv"); link(body, sum, "a"); link(core, sum, "b"); link(sum, out, "value");
  });

  P.trail = () => graph("Trail Gradient (Slash)", (add, link) => {
    const uv = add("uv", 0, 1);
    const fadeU = add("gradient", 1, 0, { kind: "linear", rot: 90 });
    const easeU = add("ax_remap", 2, 0, { curve: "out", pow: 1.6 });
    const gv = add("gradient", 1, 1.4, { kind: "linear" });
    const band = add("ax_remap", 2, 1.4, { i0: 0.04, i1: 0.96, curve: "bump" });
    const st = add("ax_streak", 1, 2.8, { dir: "right", count: 9, stretch: 1, speed: 0, wob: 0.25, thin: 0.15, seed: 2 });
    const det = add("lerp", 2, 2.8, { in_a: 0.35, in_b: 1 });
    const m1 = add("mul", 3, 0.6);
    const m2 = add("mul", 4, 1.4);
    const out = add("output", 5, 1.4, MASK());
    link(uv, st, "uv"); link(fadeU, easeU, "x"); link(gv, band, "x"); link(st, det, "alpha");
    link(easeU, m1, "a"); link(band, m1, "b"); link(m1, m2, "a"); link(det, m2, "b"); link(m2, out, "value");
  });

  P.ripples = () => graph("Water Ripple Rings", (add, link) => {
    const uv = add("uv", 0, 0);
    const wave = add("ax_wave", 1, 0, { dir: "rings", form: "sine", count: 6, speed: 0, wob: 0 });
    const g = add("gradient", 1, 1.6, { kind: "radial" });
    const fade = add("ax_remap", 2, 1.6, { i0: 0, i1: 0.7, curve: "smooth" });
    const mul = add("mul", 3, 0.6);
    const out = add("output", 4, 0.6, MASK({ edge: 0.01 }));
    link(uv, wave, "uv"); link(g, fade, "x"); link(wave, mul, "a"); link(fade, mul, "b"); link(mul, out, "value");
  });

  /* ---- Tileable ---- */

  P.waterNormal = () => graph("Water Normal (Tileable)", (add, link) => {
    const uv = add("uv", 0, 0.6);
    const big = add("ax_wnoise", 1, 0, { kind: "smooth", freq: 3, oct: 4, warp: 0.5, evolve: 0, seed: 3 });
    const small = add("ax_wnoise", 1, 1.4, { kind: "smooth", freq: 7, oct: 3, warp: 0.3, evolve: 0, seed: 8 });
    const mix = add("lerp", 2, 0.6, { in_alpha: 0.3 });
    const out = add("output", 3, 0.6, { lo: 0, hi: 1, gamma: 1, edge: 0, alphaMode: "normal", nstr: 14, ngreen: "dx", ntile: true, ramp: GRAY });
    link(uv, big, "uv"); link(uv, small, "uv"); link(big, mix, "a"); link(small, mix, "b"); link(mix, out, "value");
  });

  P.voronoi = () => graph("Voronoi Cells (Erosion)", (add, link) => {
    const uv = add("uv", 0, 0.5);
    const cells = add("ax_cells", 1, 0, { kind: "edge", freq: 6, jit: 1, evolve: 0, seed: 1 });
    const nz = add("noise", 1, 1.4, { kind: "fbm", freq: 8, oct: 4, evolve: 0, seed: 5 });
    const det = add("lerp", 2, 1.4, { in_a: 0.65, in_b: 1 });
    const mul = add("mul", 3, 0.5);
    const out = add("output", 4, 0.5, MASK());
    link(uv, cells, "uv"); link(uv, nz, "uv"); link(nz, det, "alpha"); link(cells, mul, "a"); link(det, mul, "b"); link(mul, out, "value");
  });

  P.electric = () => graph("Electric Veins (Tileable)", (add, link) => {
    const uv = add("uv", 0, 0);
    const w = add("warp", 1, 0, { strength: 0.06, wscale: 3, evolve: 0, scroll: 0 });
    const v = add("noise", 2, 0, { kind: "ridged", freq: 3, oct: 4, evolve: 0, seed: 4 });
    const thin = add("ax_remap", 3, 0, { i0: 0.8, i1: 1, curve: "in", pow: 2.5 });
    const out = add("output", 4, 0, MASK());
    link(uv, w, "uv"); link(w, v, "uv"); link(v, thin, "x"); link(thin, out, "value");
  });

  /* ---- Channel packing (fx-pack.js): R = soft shape, G = erosion noise, B = hot core, A = distortion (0.5 = still) ---- */
  P.packedMask = () => graph("Packed VFX mask (RGBA)", (add, link) => {
    const uv = add("uv", 0, 1.6);
    const g = add("gradient", 1, 0, { kind: "radial" });
    const shape = add("ax_remap", 2, 0, { i0: 0, i1: 0.7, curve: "smooth" });
    const ero = add("noise", 1, 1.3, { kind: "fbm", freq: 6, oct: 5, evolve: 0, seed: 3 });
    const eroL = add("remap", 2, 1.3, { lo: 0.18, hi: 0.82 });
    const core = add("ax_remap", 2, 2.6, { i0: 0.55, i1: 1, curve: "in", pow: 2 });
    const dist = add("noise", 1, 3.9, { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 9 });
    const pack = add("chanpack", 3, 1.6, { lR: "Shape", lG: "Erosion", lB: "Hot core", lA: "Distortion" });
    const out = add("output", 4, 1.6, MASK({ edge: 0 }));
    link(g, shape, "x"); link(g, core, "x"); link(uv, ero, "uv"); link(ero, eroL, "x"); link(uv, dist, "uv");
    link(shape, pack, "r"); link(eroL, pack, "g"); link(core, pack, "b"); link(dist, pack, "a"); link(pack, out, "rgba");
  });

  P.magicCircle = () => graph("Magic Circle", (add, link) => {
    const r1 = add("shape", 0, 0, { shape: "ring", size: 0.46, thick: 0.007, soft: 0.002 });
    const r2 = add("shape", 0, 1.5, { shape: "ring", size: 0.41, thick: 0.004, soft: 0.002 });
    const ticks = add("ax_rays", 0, 3, { count: 60, width: 0.3, wrand: 0, inner: 0.415, len: 0.04, lrand: 0.6, taper: 0, soft: 0, flick: 0, seed: 7 });
    const uv = add("uv", 0, 4.6);
    const k = add("ax_kaleido", 1, 4.6, { seg: 8, mirror: true, rot: 0 });
    const dots = add("shape", 2, 4.6, { shape: "ring", size: 0.035, thick: 0.004, soft: 0.002, offX: 0.335 });
    const r3 = add("shape", 1, 6.1, { shape: "ring", size: 0.27, thick: 0.005, soft: 0.002 });
    const star = add("shape", 1, 7.6, { shape: "star", size: 0.27, starRf: 0.38, soft: 0.002 });
    const line = add("edge", 2, 7.6, { width: 3, mode: "center" });
    const a = add("max", 1, 0.8), b = add("max", 2, 1.8), c = add("max", 3, 3.4), d = add("max", 3, 6.4), e = add("max", 4, 4.2);
    const out = add("output", 5, 4.2, MASK({ edge: 0.01 }));
    link(r1, a, "a"); link(r2, a, "b"); link(a, b, "a"); link(ticks, b, "b");
    link(uv, k, "uv"); link(k, dots, "uv"); link(b, c, "a"); link(dots, c, "b");
    link(star, line, "x"); link(r3, d, "a"); link(line, d, "b"); link(c, e, "a"); link(d, e, "b"); link(e, out, "value");
  });

  /* ---- Ice floor (seamless), made for layered parallax in Unreal: each layer reads its own channel at its own depth ----
   * R = surface cracks (front layer, small depth) · G = deep fractures (mid layer) · B = bubbles + frozen cloud (back layer)
   * A = surface height (bumps and scratches: normal map, roughness, or the height for a Parallax Occlusion Mapping node). */
  function iceLayers(add, link) {
    const uv = add("uv", 0, 3);
    // R: thin surface cracks, slightly bent, broken into segments so they don't form closed cells
    const wR = add("warp", 1, 0, { strength: 0.018, wscale: 5, evolve: 0, scroll: 0 });
    const cR = add("ax_cells", 2, 0, { kind: "crack", freq: 5, jit: 1, thick: 0.012, soft: 0.006, evolve: 0, seed: 3 });
    const bR = add("noise", 2, 1, { kind: "fbm", freq: 4, oct: 3, evolve: 0, seed: 11 });
    const bRl = add("remap", 3, 1, { lo: 0.42, hi: 0.58 });
    const R = add("mul", 4, 0.5);
    // G: big, softer fractures deep in the ice
    const wG = add("warp", 1, 2, { strength: 0.05, wscale: 3, evolve: 0, scroll: 0 });
    const cG = add("ax_cells", 2, 2, { kind: "crack", freq: 3, jit: 1, thick: 0.012, soft: 0.035, evolve: 0, seed: 8 });
    const bG = add("noise", 2, 3, { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 21 });
    const bGl = add("remap", 3, 3, { lo: 0.4, hi: 0.56 });
    const G = add("mul", 4, 2.5);
    // B: frozen cloudiness + small trapped bubbles
    const cloud = add("noise", 1, 4.2, { kind: "fbm", freq: 4, oct: 5, evolve: 0, seed: 5 });
    const cloudL = add("ax_remap", 2, 4.2, { i0: 0.42, i1: 0.8, o0: 0, o1: 0.5, curve: "smooth" });
    const bub = add("ax_cells", 1, 5.4, { kind: "blob", freq: 12, jit: 1, evolve: 0, seed: 14 });
    const bubT = add("smooth", 2, 5.4, { edge: 0.88, soft: 0.02 });
    const bubN = add("noise", 2, 6.4, { kind: "cells", freq: 6, oct: 1, evolve: 0, seed: 2 });
    const bubNl = add("remap", 3, 6.4, { lo: 0.45, hi: 0.6 });
    const bubM = add("mul", 3, 5.4);
    const bub2 = add("ax_cells", 1, 7, { kind: "blob", freq: 24, jit: 1, evolve: 0, seed: 17 });
    const bub2T = add("smooth", 2, 7, { edge: 0.9, soft: 0.02 });
    const bub2M = add("lerp", 3, 7, { in_a: 0, in_b: 0.7 });
    const bubs = add("max", 3.6, 6);
    const B = add("max", 4, 4.8);
    // A: height = smooth frozen waves, minus the surface cracks and fine scratches
    const waves = add("noise", 1, 7.6, { kind: "fbm", freq: 3, oct: 4, evolve: 0, seed: 31 });
    const wavesL = add("ax_remap", 2, 7.6, { i0: 0, i1: 1, o0: 0.55, o1: 0.95 });
    const scr = add("ax_streak", 1, 8.8, { dir: "right", count: 22, stretch: 3, speed: 0, wob: 0.15, thin: 0.82, seed: 9 });
    const scrL = add("ax_remap", 2, 8.8, { i0: 0, i1: 1, o0: 0, o1: 0.12 });
    const crA = add("ax_remap", 2, 9.8, { i0: 0, i1: 1, o0: 0, o1: 0.35 });
    const s1 = add("sub", 3, 8.2), A = add("sub", 4, 8.8);
    link(uv, wR, "uv"); link(wR, cR, "uv"); link(uv, bR, "uv"); link(bR, bRl, "x"); link(cR, R, "a"); link(bRl, R, "b");
    link(uv, wG, "uv"); link(wG, cG, "uv"); link(uv, bG, "uv"); link(bG, bGl, "x"); link(cG, G, "a"); link(bGl, G, "b");
    link(uv, cloud, "uv"); link(cloud, cloudL, "x"); link(uv, bub, "uv"); link(bub, bubT, "x"); link(uv, bubN, "uv"); link(bubN, bubNl, "x");
    link(bubT, bubM, "a"); link(bubNl, bubM, "b"); link(uv, bub2, "uv"); link(bub2, bub2T, "x"); link(bub2T, bub2M, "alpha"); link(bubM, bubs, "a"); link(bub2M, bubs, "b"); link(cloudL, B, "a"); link(bubs, B, "b");
    link(uv, waves, "uv"); link(waves, wavesL, "x"); link(uv, scr, "uv"); link(scr, scrL, "x"); link(R, crA, "x");
    link(wavesL, s1, "a"); link(scrL, s1, "b"); link(s1, A, "a"); link(crA, A, "b");
    return { R, G, B, A };
  }
  const SEAMLESS = g => Object.assign(g, { seam: "wrap", seamTile: true });

  P.iceLayers = () => SEAMLESS(graph("Ice floor layers (RGBA + normal)", (add, link) => {
    const L = iceLayers(add, link);
    const pack = add("chanpack", 5, 4.5, { lR: "Surface cracks (front layer)", lG: "Deep fractures (mid layer)", lB: "Bubbles + frozen cloud (back layer)", lA: "Surface height" });
    const out = add("output", 6, 4.5, MASK({ edge: 0, oname: "Layers" }));
    link(L.R, pack, "r"); link(L.G, pack, "g"); link(L.B, pack, "b"); link(L.A, pack, "a"); link(pack, out, "rgba");
    // second output (Substance style): the normal map from the same height, exported next to the RGBA layers
    const nrm = add("output", 6, 7.6, { lo: 0, hi: 1, gamma: 1, edge: 0, alphaMode: "normal", nstr: 8, ngreen: "dx", ntile: true, ramp: GRAY, oname: "N" });
    link(L.A, nrm, "value");
  }));

  P.iceNormal = () => SEAMLESS(graph("Ice floor normal (from the same height)", (add, link) => {
    const L = iceLayers(add, link);
    const out = add("output", 6, 4.5, { lo: 0, hi: 1, gamma: 1, edge: 0, alphaMode: "normal", nstr: 8, ngreen: "dx", ntile: true, ramp: GRAY });
    link(L.A, out, "value");
  }));
})();
