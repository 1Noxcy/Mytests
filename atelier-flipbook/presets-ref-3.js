/* VFX All-in-One · presets-ref-3.js (v127) — five more effects studied from gameplay clips of League of Legends listed on gamevfxdb.com, rebuilt from zero with the nodes of the tool.
 * Nothing comes from the game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Added to AF.refEffects. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q) return;
  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { move, merge } = K, { COLOR, remap, mul, max, ring, glow, radial, gem, all } = Q;

  /* ======== textures ======== */
  // irregular cells whose cracks reach farther in some directions, brighter near the center
  tex("frozenCells", "Frozen cells (cracks from an impact)", n => {
    const w = n("warp", { strength: 0.05, wscale: 5, evolve: 0, seed: 3 }), c = n("ax_cells", { kind: "crack", freq: 10, thick: 0.035, soft: 0.04, jit: 1, seed: 8 }, { uv: w }), r = radial(n), nz = n("noise", { kind: "fbm", freq: 5, oct: 3, evolve: 0, seed: 12 }), reach = n("add", {}, { a: r, b: mul(n, nz, 0.5) }), m = remap(n, reach, 0.36, 0.52);
    const rays = n("ax_rays", { count: 15, width: 0.05, wrand: 0.5, inner: 0.25, len: 0.22, lrand: 0.6, taper: 1, soft: 0.2, flick: 0, seed: 9 }), end = remap(n, r, 0.01, 0.1), hot = remap(n, r, 0.1, 0.6, { o0: 0.7, o1: 1.2, curve: "lin", clamp: false });
    n("output", MASK({ edge: 0.01 }), { value: mul(n, glow(n, max(n, mul(n, mul(n, c, m), hot), mul(n, rays, 0.8)), 9, 0.5), end) });
  });
  // cloudy light with an empty heart: goes under the cells
  tex("frostHalo", "Frost halo (cloudy ring of light)", n => {
    const w = n("warp", { strength: 0.1, wscale: 3, evolve: 0, seed: 6 }), nz = n("noise", { kind: "fbm", freq: 4, oct: 5, evolve: 0, seed: 17 }, { uv: w }), r = radial(n), d = n("add", {}, { a: r, b: mul(n, nz, 0.35) }), out = remap(n, d, 0.28, 0.62), hole = remap(n, d, 0.98, 0.62), v = mul(n, mul(n, out, hole), remap(n, nz, 0.25, 0.75, { o0: 0.35, o1: 1 }));
    n("output", MASK({ edge: 0.02 }), { value: mul(n, v, remap(n, r, 0, 0.12)) });
  });
  // petals of fire seen from above, dark brown between them: Translucent
  tex("holyBurst", "Holy burst (petals of fire from above)", n => {
    const w = n("warp", { strength: 0.07, wscale: 5, evolve: 0, seed: 4 }), a = n("ax_rays", { count: 21, width: 1.3, wrand: 0.4, inner: 0, len: 0.49, lrand: 0.2, taper: 0.45, soft: 0.8, flick: 0, seed: 5 }, { uv: w }), nz = n("ax_wnoise", { kind: "turb", freq: 4, oct: 5, warp: 0.6, evolve: 0, seed: 9 }), torn = n("st_slope", { amount: 18, mode: "0", samples: "32" }, { x: a, slope: nz }), r = radial(n);
    const bite = remap(n, nz, 0.15, 0.7, { o0: 0.6, o1: 1.2, curve: "lin", clamp: false }), core = remap(n, r, 0.45, 0.95, { curve: "in", pow: 1.6 }), body = max(n, mul(n, torn, bite), core), end = remap(n, r, 0, 0.18), v = mul(n, body, end), smoke = mul(n, remap(n, n("add", {}, { a: r, b: mul(n, nz, 0.3) }), 0.25, 0.6), 0.75);
    n("output", COLOR([[0, "#120802"], [0.22, "#4a1e04"], [0.45, "#d87a0c"], [0.7, "#ffd23c"], [1, "#fffbe0"]]), { value: v, alpha: max(n, remap(n, v, 0.1, 0.4), mul(n, smoke, end)) });
  });
  tex("holyCircle", "Holy circle (four frames on a ring)", n => {
    const k = n("rr_repeat", { n: 4, rad: 0.43, sc: 1 }), box = n("ms_shape", { kind: "poly", sides: 4, size: 0.05, soft: 0.002 }, { uv: k }), inn = n("ms_shape", { kind: "poly", sides: 4, size: 0.041, soft: 0.002 }, { uv: k }), dot = n("ms_shape", { kind: "poly", sides: 4, size: 0.02, soft: 0.002 }, { uv: k }), line = max(n, ring(n, 0.43, 0.005, 0.002), mul(n, ring(n, 0.405, 0.002, 0.002), 0.6)), cut = n("sub", {}, { a: line, b: box }), fr = n("sub", {}, { a: box, b: inn }), veil = remap(n, radial(n), 0.05, 0.7, { curve: "in", pow: 1.2, o0: 0.13, o1: 0 }), m = remap(n, radial(n), 0.13, 0.15);
    n("output", MASK({ edge: 0.01 }), { value: max(n, glow(n, max(n, cut, fr, dot), 12, 0.7), mul(n, veil, m)) });
  });
  // purple floor with folds, a hot rim, and thorns pointing outside: Translucent
  tex("voidPool", "Void pool (purple folds, thorny rim)", n => {
    const tw = n("ax_twirl", { rad: 0.5, in_amt: 0.35 }), nz = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.7, evolve: 0, seed: 23 }, { uv: tw }), r = radial(n), folds = mul(n, remap(n, nz, 0.35, 0.95, { curve: "in", pow: 1.5 }), 0.5), rim = remap(n, r, 0.16, 0.3, { curve: "bump" }), heart = remap(n, r, 0.55, 1, { o1: 0.45 }), th = n("ax_rays", { count: 44, width: 0.42, wrand: 0.7, inner: 0.36, len: 0.12, lrand: 0.7, taper: 1, soft: 0.4, flick: 0, seed: 3 });
    const v = max(n, folds, mul(n, rim, 0.55), heart, mul(n, th, 0.55)), disc = remap(n, r, 0.2, 0.25);
    n("output", COLOR([[0, "#12021e"], [0.3, "#3a0660"], [0.6, "#9018c8"], [0.85, "#d84cff"], [1, "#ffd8ff"]]), { value: glow(n, v, 10, 0.4), alpha: max(n, mul(n, disc, 0.9), mul(n, th, 0.9), mul(n, rim, 0.7)) });
  });
  // clouds drawn along circles, with a few clear arcs of wind
  tex("stormDisc", "Storm disc (clouds turning)", n => {
    const tw = n("ax_twirl", { rad: 0.55, in_amt: 0.5 }), nz = n("noise", { kind: "fbm", freq: 3, oct: 5, evolve: 0, seed: 5 }, { uv: tw }), s = n("ax_streak", { dir: "around", count: 12, stretch: 2, speed: 0, wob: 0.3, thin: 0.35, seed: 4 }), r = radial(n), A = (rot, size, span) => n("ms_shape", { kind: "slash", size, thick: 0.022, span, taper: 1.3, soft: 0.012, rot }), arcs = max(n, A(40, 0.3, 80), A(190, 0.36, 95), A(-70, 0.22, 70)), end = remap(n, r, 0.08, 0.14);
    n("output", MASK({ edge: 0.01 }), { value: mul(n, max(n, mul(n, remap(n, nz, 0.25, 0.8), 0.5), mul(n, s, 0.28), mul(n, arcs, 0.75)), end) });
  });
  tex("runeRing", "Ring with a carved border", n => {
    const a = n("rr_repeat", { n: 48, rad: 0.438, sc: 1 }), t = n("ms_shape", { kind: "poly", sides: 3, size: 0.014, soft: 0.003 }, { uv: a }), l = max(n, ring(n, 0.462, 0.006, 0.002), mul(n, ring(n, 0.415, 0.0025, 0.002), 0.5), mul(n, t, 0.45));
    n("output", MASK({ edge: 0.01 }), { value: glow(n, l, 8, 0.35) });
  });
  // a glass ball full of light, for a projectile
  tex("spiritOrb", "Spirit orb (glass ball of light)", n => {
    const tw = n("ax_twirl", { rad: 0.35, in_amt: 0.8 }), nz = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.4, evolve: 0, seed: 2 }, { uv: tw }), d = n("shape", { shape: "circle", size: 0.3, soft: 0.004 }), in1 = n("shape", { shape: "circle", size: 0.3, soft: 0.14 }), rim = mul(n, n("sub", {}, { a: d, b: in1 }), 0.8), sw = mul(n, mul(n, remap(n, nz, 0.4, 1), in1), 0.8), hi = n("shape", { shape: "circle", size: 0.05, soft: 0.05, offX: -0.1, offY: 0.12 }), halo = remap(n, radial(n), 0, 0.5, { curve: "in", pow: 2.2, o1: 0.3 });
    n("output", MASK({ edge: 0.02 }), { value: max(n, rim, sw, hi, halo) });
  });

  /* ======== meshes: gems, blades, all from a Revolve of a drawn profile ======== */
  // big crystals leaning outside around the target
  mesh("iceTomb", "Tomb of ice (big leaning crystals)", n => all(n, [[0, 0, 190, 34, 0], [40, 0, 150, 26, 24], [40, 55, 130, 22, 30], [38, 115, 165, 27, 20], [44, 170, 120, 24, 34], [40, 230, 150, 24, 26], [42, 295, 135, 26, 32]].map(([d, a, h, r, lean], i) => {
    const A = a * Math.PI / 180, g = gem(n, [[0, 0], [0.72, 0.04], [1, 0.55], [0.55, 0.8], [0, 1]], r, h, 6, i * 17); return move(n, g, { ux: d * Math.cos(A), uy: d * Math.sin(A), uz: -8, pitch: -lean, yaw: a }); })));
  // eight golden swords, point down, on a circle
  mesh("swordRing", "Ring of eight swords (point down)", n => {
    const blade = gem(n, [[0, 0], [1, 0.22], [0.85, 0.96], [0, 1]], 9, 96, 4, 0, { usx: 0.3 }), guard = gem(n, [[0, 0], [1, 0.5], [0, 1]], 6, 40, 4, 0, { uy: -20, uz: 97, roll: 90, usx: 0.7 }), grip = gem(n, [[0.6, 0], [0.7, 0.75], [1.5, 0.86], [0, 1]], 3, 32, 6, 0, { uz: 96 }), s = merge(n, blade, guard, grip);
    return all(n, [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * 45 + 22, A = a * Math.PI / 180; return move(n, s, { ux: 250 * Math.cos(A), uy: 250 * Math.sin(A), uz: 14, pitch: -14, yaw: a, s: 1.35 }); })); });

  /* ======== effects ======== */
  const G = { align: "ground" }, HOLD = { spawn: "loop", rate: 1, life: 2, fin: 0.5, fout: 0.5 };
  Object.assign(AF.refEffects, {
    frozentomb: { name: "Frozen tomb", dur: 2.6, cam: { yaw: 10, pitch: -38, dist: 900, tz: 40 }, layers: [
      { name: "Flash", tex: "tex:impactFlash", delay: 0.1, life: 0.2, size: 520, pz: 70, bright: 1.6, c0: "#c8e8ff", c1: "#3a7aff", fout: 0.7 },
      { name: "Tomb of ice", mesh: "mesh:iceTomb", delay: 0.1, life: 2.3, s0: 0.86, s1: 1, blend: "lit", bright: 1, c0: "#3a78b8", c1: "#1c4468", fout: 0 },
      { name: "Cold light", mesh: "mesh:iceTomb", tex: "tex:perlin", delay: 0.1, life: 2.3, mscale: 1.01, s0: 0.86, s1: 1, tileU: 0.5, tileV: 0.5, panX: 0.05, panY: 0.12, tex2: "tex:perlin", t2m: "mul", t2s: 0.7, t2b: 2.2, t2U: 0.7, t2V: 0.7, t2Y: -0.16, rim: true, rpow: 1.8, rmin: 0.12, bright: 1.6, cr: "#b8ecff", c0: "#3a9cff", c1: "#2a6cf0", fin: 0.05, fout: 0.25 },
      { name: "Ice dust", tex: "tex:starGlint", delay: 0.12, count: 44, life: 1.4, lifeVar: 0.4, size: 22, sizeVar: 0.6, s0: 0.7, s1: 0, ease: "lin", pz: 40, vel: "radial", flat: 0.5, speed: 520, speedVar: 0.6, drag: 2, grav: -60, bright: 4, c0: "#ffffff", c1: "#5a9aff", fout: 0.4 },
      { name: "Shards", mesh: "mesh:iceShard", delay: 0.1, count: 24, life: 0.9, lifeVar: 0.3, mscale: 0.4, sizeVar: 0.6, s1: 0.1, ease: "in", pz: 30, vel: "cone", cone: 150, speed: 560, speedVar: 0.5, grav: -1200, rotRand: true, spin: 420, blend: "lit", c0: "#5aa0e0", c1: "#5aa0e0", fout: 0 },
      { name: "Cold air", tex: "smokeAtlas", delay: 0.14, count: 34, life: 1.8, lifeVar: 0.2, size: 170, sizeVar: 0.4, s0: 0.5, s1: 1.4, pz: 18, shape: "ring", radius: 130, vel: "radial", flat: 1, speed: 190, speedVar: 0.5, drag: 1.8, rotRand: true, spin: 12, blend: "alpha", c0: "#a8c8ff", c1: "#3a4a90", alpha: 0.14, fin: 0.2, fout: 0.6 },
      { name: "Cracks", tex: "tex:frozenCells", delay: 0.1, life: 2.3, size: 720, s0: 0.8, s1: 1, pz: 4, ...G, bright: 1.5, c0: "#70c8ff", c1: "#1a90ff", fin: 0.03, fout: 0.4, tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.1, t2Y: 0.2 },
      { name: "Wave of light", tex: "tex:frostHalo", delay: 0.12, life: 1.1, size: 700, s0: 0.35, s1: 1.05, pz: 3, ...G, bright: 1.1, c0: "#80a8ff", c1: "#4a50ff", fin: 0.05, fout: 0.7, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.2, dsY: 0.2 },
      { name: "Light under the ice", tex: "tex:frostHalo", delay: 0.2, life: 2.2, size: 640, rot: 70, pz: 2, ...G, bright: 0.7, c0: "#5a7aff", c1: "#3a3ae0", fin: 0.2, fout: 0.5, tex2: "tex:perlin", t2m: "mul", t2s: 0.8, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.12, t2Y: 0.15 },
      { name: "Dark ground", tex: "tex:softGlow", delay: 0.1, life: 2.4, size: 780, pz: 1, ...G, blend: "alpha", c0: "#04102a", c1: "#04102a", alpha: 0.85, fin: 0.08, fout: 0.3 } ] },
    holyverdict: { name: "Holy verdict", dur: 2.6, cam: { yaw: 0, pitch: -34, dist: 1080, tz: 90 }, layers: [
      { name: "Cross of light", tex: "tex:crossFlare", delay: 1.3, life: 0.26, size: 1050, s0: 0.55, pz: 90, bright: 2, c0: "#ffffff", c1: "#ffd060", fout: 0.7 },
      { name: "White heart", tex: "tex:softGlow", delay: 1.3, life: 0.4, size: 260, s0: 0.8, pz: 30, bright: 0.8, c0: "#fff0b8", c1: "#ffc84a", fout: 0.8 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 1.32, count: 80, life: 0.8, lifeVar: 0.4, size: 7, stretch: 9, s1: 0.1, ease: "lin", pz: 30, vel: "radial", flat: 0.4, speed: 1100, speedVar: 0.6, drag: 2.6, grav: -160, align: "vel", bright: 10, c0: "#ffffff", c1: "#ffc84a" },
      { name: "Trails of the swords", mesh: "mesh:plungeTrails", tex: "tex:beamSoft", delay: 1.2, life: 0.2, s0: 1, s1: 0.55, ease: "in", bright: 2.4, c0: "#fff0b0", c1: "#ffc040", fin: 0.3, fout: 0.5 },
      { name: "Swords arriving", mesh: "mesh:swordCrown", tex: "tex:goldSwordShade", cap: true, face1: true, blend: "alpha", tex2: "tex:bladeEdge", t2m: "add", t2b: 1.4, delay: 0.6, life: 0.22, s0: 2.2, s1: 1, ease: "out", bright: 1.35, c0: "#ffffff", c1: "#ffffff", fin: 0.5, fout: 0 },
      { name: "Swords waiting", mesh: "mesh:swordCrown", tex: "tex:goldSwordShade", cap: true, face1: true, blend: "alpha", tex2: "tex:bladeEdge", t2m: "add", t2b: 1.4, delay: 0.82, life: 0.38, s0: 1, s1: 1.07, ease: "in", bright: 1.35, c0: "#ffffff", c1: "#ffffff", fout: 0 },
      { name: "Swords striking", mesh: "mesh:swordCrown", tex: "tex:goldSwordShade", cap: true, face1: true, blend: "alpha", tex2: "tex:bladeEdge", t2m: "add", t2b: 1.4, delay: 1.2, life: 0.11, s0: 1.07, s1: 0.12, ease: "in", bright: 2.2, c0: "#ffffff", c1: "#ffffff", fout: 0 },
      { name: "Rays standing up", tex: "tex:raysUp", dis: "tex:dissolveWisps", delay: 1.3, life: 0.45, size: 620, s0: 0.6, s1: 1.1, bottom: true, bright: 1.05, duo: true, c0: "#fff6d0", c1: "#ffd870", c2: "#ff8a10", cmix: 1.1, d1: 1, dfrom: 0.3, dsoft: 0.25, dtail: 0.94, dax: "b", fout: 0.3 },
      { name: "Light from the sky", tex: "tex:lightShaft", life: 1.34, size: 170, stretch: 4, s0: 0.6, s1: 1.1, ease: "lin", bottom: true, bright: 0.8, c0: "#fff0c0", c1: "#ffdc80", fin: 0.35, fout: 0.06, tex2: "tex:riseStreaks", t2m: "mul", t2s: 0.75, t2b: 2.2, t2U: 1, t2V: 0.5, t2Y: -0.9 },
      { name: "Sealed orb", tex: "tex:sealedOrb", life: 1.31, size: 230, s0: 0.5, s1: 1, pz: 75, blend: "alpha", bright: 2.2, spin: 90, c0: "#ffc02a", c1: "#ffd860", fin: 0.15, fout: 0.02 },
      { name: "Rays on the ground", tex: "tex:holyRays", dis: "tex:fromCenter", delay: 1.3, life: 0.5, size: 900, s0: 0.6, s1: 1.1, pz: 8, ...G, blend: "alpha", bright: 1.35, c0: "#ffffff", c1: "#ffe6a8", d1: 1, dfrom: 0.3, dsoft: 0.25, dtail: 0, dtu: 1, dtv: 1, edge: 0.6, ce: "#fff0b0", fout: 0.3 },
      { name: "Rays behind", tex: "tex:holyRays", dis: "tex:fromCenter", delay: 1.33, life: 0.6, size: 900, s0: 0.6, s1: 1.35, rot: 14, pz: 6, ...G, blend: "alpha", bright: 1.1, c0: "#ffe09a", c1: "#e8b860", d1: 1, dfrom: 0.25, dsoft: 0.35, dtail: 0, dtu: 1, dtv: 1, edge: 0, fout: 0.5 },
      { name: "Pale dust", tex: "smokeAtlas", delay: 1.36, count: 26, life: 1.1, lifeVar: 0.2, size: 200, sizeVar: 0.4, s0: 0.5, s1: 1.3, pz: 24, shape: "disc", radius: 180, vel: "radial", flat: 0.7, speed: 260, drag: 2, rotRand: true, spin: 12, blend: "alpha", c0: "#e8cc90", c1: "#5a4a30", alpha: 0.16, fin: 0.15, fout: 0.65 },
      { name: "Embers", tex: "tex:softGlow", delay: 1.4, count: 44, life: 1.1, lifeVar: 0.3, size: 6, sizeVar: 0.6, s1: 0, ease: "lin", pz: 20, shape: "disc", radius: 260, vel: "cone", cone: 30, speed: 130, speedVar: 0.6, turb: 24, bright: 8, c0: "#fff6d0", c1: "#ffb83a", fin: 0.15 },
      { name: "Circle", tex: "tex:holyCircle", delay: 0.3, life: 1.03, size: 780, s0: 0.9, s1: 1, pz: 5, ...G, bright: 1.3, c0: "#ffe070", c1: "#ffc02a", fin: 0.3, fout: 0.08, tex2: "tex:perlin", t2m: "mul", t2s: 0.5, t2b: 2.1, t2U: 1, t2V: 1, t2X: 0.1, t2Y: 0.2 },
      { name: "Holy mark", tex: "tex:holyMark", dis: "tex:dissolveWisps", delay: 1.33, life: 1.25, size: 700, s0: 0.92, s1: 1, pz: 3, ...G, blend: "alpha", bright: 1.6, c0: "#ffffff", c1: "#ffcc80", d1: 1, dfrom: 0.45, dsoft: 0.3, dtail: 0, dtu: 2, dtv: 2, edge: 1, ce: "#ffc04a", fout: 0.2 },
      { name: "Light on the ground", tex: "tex:softGlow", life: 1.34, size: 700, pz: 1, ...G, bright: 0.3, c0: "#ffd050", c1: "#ffc030", fin: 0.4, fout: 0.05 } ] },
    voidcircle: { name: "Void circle", dur: 2, loop: true, cam: { yaw: -70, pitch: -40, dist: 900, tz: 30 }, layers: [
      { name: "Black bubbles", tex: "tex:softDot", spawn: "loop", rate: 14, life: 0.7, lifeVar: 0.3, size: 13, sizeVar: 0.5, s0: 1, s1: 0.1, ease: "in", px: 90, pz: 80, shape: "sphere", radius: 48, vel: "radial", speed: -40, orbit: 120, blend: "alpha", c0: "#0a0112", c1: "#0a0112", fin: 0.2, fout: 0.1 },
      { name: "Eye of the target", tex: "tex:fourStar", ...HOLD, size: 110, px: 90, pz: 80, bright: 1.7, c0: "#ffd8ff", c1: "#ffd8ff" },
      { name: "Orb of the target", tex: "tex:spiritOrb", spawn: "loop", rate: 0.5, life: 2, fin: 0, fout: 0, size: 105, px: 90, pz: 80, spin: 180, bright: 1.3, c0: "#ff9af0", c1: "#ff9af0" },
      { name: "Glow of the target", tex: "tex:softGlow", ...HOLD, size: 110, px: 90, pz: 80, bright: 1.1, c0: "#ff5ae8", c1: "#ff5ae8" },
      { name: "Void heart", tex: "tex:voidHeart", spawn: "loop", rate: 0.5, life: 2, fin: 0, fout: 0, size: 120, px: -330, pz: 80, spin: 180, blend: "alpha", bright: 1.6 },
      { name: "Drawn into the heart", tex: "tex:sparkStreak", spawn: "loop", rate: 34, life: 0.5, lifeVar: 0.2, size: 8, stretch: 5, s0: 1, s1: 0.4, ease: "lin", px: -330, pz: 80, shape: "sphere", radius: 105, vel: "radial", speed: -130, speedVar: 0.2, align: "vel", bright: 6, c0: "#ff9aff", c1: "#8a2aff", fin: 0.3, fout: 0.2 },
      { name: "Glow of the heart", tex: "tex:softGlow", ...HOLD, size: 190, px: -330, pz: 80, bright: 0.6, c0: "#8a2aff", c1: "#8a2aff" },
      { name: "Dark threads", mesh: "mesh:tetherCards", tex: "tex:tetherThread", spawn: "loop", rate: 0.5, life: 2, fin: 0, fout: 0, tileU: 1.5, panX: -1.2, blend: "alpha", c0: "#1c0230", c1: "#1c0230", alpha: 0.9 },
      { name: "Tether", mesh: "mesh:tetherCards", tex: "tex:tetherLight", ...HOLD, tileU: 2, bright: 0.85, duo: true, c0: "#ff9aff", c1: "#ff9aff", c2: "#7a10e8", cmix: 1, panX: -2 },
      { name: "Souls pulled up", tex: "tex:softGlow", spawn: "loop", rate: 26, life: 1.1, lifeVar: 0.3, size: 7, sizeVar: 0.6, s1: 0.2, ease: "lin", px: 90, pz: 5, shape: "disc", radius: 200, vel: "cone", cone: 10, speed: 90, speedVar: 0.5, turb: 14, bright: 6, c0: "#ff8aff", c1: "#8a3aff", fin: 0.3, fout: 0.4 },
      { name: "Thorns of light", mesh: "mesh:flaredRing", tex: "tex:bladesUp", ...HOLD, mscale: 2.05, px: 90, tileU: 2, bright: 0.5, duo: true, c0: "#c060ff", c1: "#c060ff", c2: "#3a10a0", cmix: 1.2, panX: 0.25, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.14, dsY: 0.7 },
      { name: "Spiral arms", tex: "tex:spiralArms", spawn: "loop", rate: 0.5, life: 2, fin: 0, fout: 0, size: 425, px: 90, pz: 4, ...G, uvm: "polar", msk: "tex:armsMask", ptw: 0.9, panX: 0.1, panY: 0.25, bright: 0.62, duo: true, c0: "#d060ff", c1: "#d060ff", c2: "#5a10c0", cmix: 1.2 },
      { name: "Disc", tex: "tex:voidDisc", spawn: "loop", rate: 0.5, life: 2, fin: 0, fout: 0, size: 500, px: 90, pz: 3, ...G, blend: "alpha", bright: 1.15 },
      { name: "Dark mist", tex: "smokeAtlas", spawn: "loop", rate: 14, life: 1.6, lifeVar: 0.2, size: 110, sizeVar: 0.4, s0: 0.6, s1: 1.2, px: 90, pz: 14, shape: "ring", radius: 235, vel: "radial", flat: 1, speed: 26, rotRand: true, spin: 14, blend: "alpha", c0: "#5a1488", c1: "#1c0630", alpha: 0.18, fin: 0.35, fout: 0.5 } ] },
    icestorm: { name: "Ice storm", dur: 2, loop: true, cam: { yaw: 0, pitch: -34, dist: 980, tz: 50 }, layers: [
      { name: "Falling ice", mesh: "mesh:iceShard", spawn: "loop", rate: 11, life: 0.42, mscale: 0.85, sizeVar: 0.35, s0: 1, s1: 1, ease: "lin", px: 0, py: 0, pz: 420, pitch: 90, shape: "disc", radius: 240, vel: "cone", cone: 0, speed: -1010, speedVar: 0, blend: "lit", bright: 1.4, c0: "#6ac0ff", c1: "#6ac0ff", fout: 0 },
      { name: "Frost where the ice falls", tex: "tex:frostFerns", spawn: "loop", rate: 11, life: 0.7, lifeVar: 0.2, size: 110, sizeVar: 0.35, s0: 0.2, s1: 1, pz: 7, shape: "disc", radius: 230, ...G, rotRand: true, bright: 0.8, c0: "#b8e8ff", c1: "#2a78ff", fout: 0.7 },
      { name: "Tails of the falling ice", tex: "tex:softGlow", spawn: "loop", rate: 26, life: 0.34, lifeVar: 0.2, size: 7, stretch: 12, pz: 420, shape: "disc", radius: 240, vel: "cone", cone: 0, speed: -1100, speedVar: 0.15, align: "vel", bright: 2.2, c0: "#a8dcff", c1: "#4a90ff", fin: 0.3, fout: 0.2 },
      { name: "Splinters", tex: "tex:softGlow", spawn: "loop", rate: 60, life: 0.35, lifeVar: 0.4, size: 5, sizeVar: 0.5, stretch: 4, s1: 0.3, pz: 6, shape: "disc", radius: 240, vel: "cone", cone: 90, speed: 260, speedVar: 0.5, grav: -900, align: "vel", bright: 5, c0: "#ffffff", c1: "#6ab8ff", fout: 0.4 },
      { name: "Snow in the wind", tex: "tex:softGlow", spawn: "loop", rate: 80, life: 0.8, lifeVar: 0.3, size: 26, sizeVar: 0.6, stretch: 0.18, pz: 90, shape: "ring", radius: 295, vel: "cone", cone: 60, speed: 60, speedVar: 0.8, orbit: 260, bright: 3, c0: "#ffffff", c1: "#8ac8ff", fin: 0.25, fout: 0.4 },
      { name: "Wall of snow", mesh: "mesh:snowWall", tex: "tex:snowStreaks", msk: "tex:wallFade", ...HOLD, tileU: 3, tileV: 1, bright: 1.1, duo: true, c0: "#c0ecff", c1: "#c0ecff", c2: "#1a62d8", cmix: 1.4, panX: 1, panY: 0.12, dst: "tex:perlin", dsU: 0.03, dsV: 0.05, dsX: 0.3, dsY: 0.2 },
      { name: "Border of frost", tex: "tex:frostTeeth", uvm: "polar", tileU: 4, ...HOLD, size: 640, pz: 6, ...G, bright: 1.1, duo: true, c0: "#e8faff", c1: "#e8faff", c2: "#2a7aff", cmix: 1.4, panX: 0.05 },
      { name: "Arms of snow", tex: "tex:stormArms", ...HOLD, size: 600, pz: 5, ...G, spin: 120, blend: "alpha", alpha: 0.8, bright: 1.7, duo: true, c0: "#8ccaff", c1: "#8ccaff", c2: "#1a50c8", cmix: 1.2 },
      { name: "Eye", tex: "tex:softGlow", ...HOLD, size: 260, pz: 4, ...G, bright: 0.7, c0: "#4a90ff", c1: "#4a90ff" },
      { name: "Navy floor", tex: "tex:discMask", ...HOLD, fin: 0.08, fout: 0.08, size: 690, pz: 2, ...G, blend: "alpha", c0: "#0a1638", c1: "#0a1638", alpha: 0.88 },
      { name: "Cold light outside", tex: "tex:softGlow", ...HOLD, size: 800, pz: 1, ...G, bright: 0.35, c0: "#2a5aff", c1: "#2a5aff" } ] },
    spiritorb: { name: "Spirit orb", dur: 1.8, cam: { yaw: -62, pitch: -28, dist: 920, tz: 60 }, layers: [
      { name: "Threads out", tex: "tex:spiritThreads", dst: "tex:perlin", dsU: 0.1, dsV: 0.05, dsY: -0.9, life: 0.6, size: 230, stretch: 2, px: -560, pz: 58, vel: "conex", cone: 0, speed: 1230, speedVar: 0, drag: 0.4, align: "vel", bright: 1.6, c0: "#8af8ff", c1: "#3a90ff", fin: 0.15, fout: 0.25 },
      { name: "Turning point, ribbons", tex: "soulRibbons", delay: 0.54, life: 0.55, size: 420, s0: 0.75, s1: 1, px: 300, pz: 60, bright: 1.6, c0: "#9affee", c1: "#3ac0ff", fin: 0.08, fout: 0.3 },
      { name: "Ribbons on the ground", tex: "soulRibbons", delay: 0.6, life: 0.6, size: 460, s0: 0.75, s1: 1, rot: 70, px: 300, pz: 3, align: "ground", bright: 0.9, c0: "#7affe8", c1: "#3ac0ff", fin: 0.08, fout: 0.3 },
      { name: "Threads back", tex: "tex:spiritThreads", dst: "tex:perlin", dsU: 0.1, dsV: 0.05, dsY: -0.9, delay: 0.92, life: 0.54, size: 230, stretch: 2, px: 500, pz: 58, vel: "conex", cone: 0, speed: -1230, speedVar: 0, align: "vel", bright: 1.6, c0: "#c8ffff", c1: "#3ad0ff", fin: 0.15, fout: 0.25 },
      { name: "Orb going out", tex: "tex:spiritOrb", life: 0.6, size: 130, px: -360, pz: 60, vel: "conex", cone: 0, speed: 1250, speedVar: 0, drag: 0.4, spin: 300, bright: 1.7, c0: "#c8f0ff", c1: "#8ad8ff", fin: 0.05, fout: 0.05 },
      { name: "Light of the orb", tex: "tex:softGlow", life: 0.6, size: 330, px: -360, pz: 60, vel: "conex", cone: 0, speed: 1250, speedVar: 0, drag: 0.4, bright: 0.9, c0: "#2a8aff", c1: "#3aa0ff", fin: 0.1, fout: 0.05 },
      { name: "Trail out", mesh: "mesh:cometCards", tex: "tex:cometTail", dis: "tex:dissolveWisps", life: 0.62, mscale: 1.1, px: -390, pz: 58, vel: "conex", cone: 0, speed: 1220, speedVar: 0, drag: 0.4, s0: 0.5, s1: 1, bright: 1, duo: true, c0: "#b0f0ff", c1: "#6ad8ff", c2: "#1a50e0", cmix: 1.2, d0: 0.05, d1: 0.5, dfrom: 0, dsoft: 0.3, dtail: 0.6, fin: 0.1, fout: 0.1, dst: "tex:perlin", dsU: 0.12, dsV: 0.07, dsX: -1.6, dsT: 2 },
      { name: "Turning point", tex: "tex:starGlint", delay: 0.56, life: 0.4, size: 320, px: 300, pz: 60, bright: 2.2, c0: "#ffffff", c1: "#4a90ff", fin: 0.15, fout: 0.6 },
      { name: "Night around it", tex: "tex:softGlow", delay: 0.52, life: 0.6, size: 420, px: 300, pz: 60, blend: "alpha", c0: "#0c1a6a", c1: "#0c1a6a", alpha: 0.7, fin: 0.3, fout: 0.5 },
      { name: "Orb coming back", tex: "tex:spiritOrb", delay: 0.92, life: 0.56, size: 120, px: 300, pz: 60, vel: "conex", cone: 0, speed: -1250, speedVar: 0, spin: 300, bright: 1.7, c0: "#c8ffff", c1: "#8ae8ff", fin: 0.08, fout: 0.05 },
      { name: "Light coming back", tex: "tex:softGlow", delay: 0.92, life: 0.56, size: 300, px: 300, pz: 60, vel: "conex", cone: 0, speed: -1250, speedVar: 0, bright: 0.8, c0: "#2ab0ff", c1: "#3ac8ff", fin: 0.1, fout: 0.05 },
      { name: "Trail back", mesh: "mesh:cometCards", tex: "tex:cometTail", dis: "tex:dissolveWisps", delay: 0.92, life: 0.56, mscale: 1.2, px: 330, pz: 58, yaw: 180, vel: "conex", cone: 0, speed: -1220, speedVar: 0, s0: 0.5, s1: 1, bright: 1, duo: true, c0: "#c8ffff", c1: "#8af0ff", c2: "#1a7ae0", cmix: 1.2, d0: 0.05, d1: 0.5, dfrom: 0, dsoft: 0.3, dtail: 0.6, fin: 0.1, fout: 0.1, dst: "tex:perlin", dsU: 0.12, dsV: 0.07, dsX: -1.6, dsT: 2 },
      { name: "Souls left on the way", tex: "tex:starGlint", delay: 0.1, count: 40, life: 1.3, lifeVar: 0.4, size: 24, sizeVar: 0.6, s0: 0.6, s1: 0, ease: "lin", px: -360, pz: 60, vel: "conex", cone: 8, speed: 1000, speedVar: 0.9, drag: 1.4, turb: 20, bright: 3.4, c0: "#ffffff", c1: "#3ac8ff", fout: 0.4 },
      { name: "Blue mist", tex: "smokeAtlas", delay: 0.05, count: 26, life: 1.1, lifeVar: 0.3, size: 100, sizeVar: 0.4, s0: 0.5, s1: 1.4, px: -340, pz: 46, vel: "conex", cone: 5, speed: 1000, speedVar: 0.9, drag: 1.4, rotRand: true, spin: 12, blend: "alpha", c0: "#4ac0f0", c1: "#1a3c90", alpha: 0.14, fin: 0.2, fout: 0.6 } ] }
  });
})();
