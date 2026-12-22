/* VFX All-in-One · presets-val.js (v128) — a few effects studied frame by frame from gameplay clips of Valorant listed on gamevfxdb.com, rebuilt from zero with the nodes of the tool.
 * Nothing comes from the game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Added to AF.refEffects.
 * The look: flat painted colors in Translucent, clean borders, a rim on round shapes (Fresnel), a texture that follows the view inside a dome (MatCap). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit, FP = AF.flipbookPresets; if (!T || !K || !Q || !FP || !AF.presetGraph) return;
  const { MASK } = T, tex = T.add, mesh = K.add, { arc, sweep, move, merge, cyl, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial } = Q;
  const add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b });
  const flip = (key, name, mode, more, fn) => { FP[key] = AF.presetGraph(key, Object.assign({ name, mode, cols: 8, rows: 4, cell: 256, fps: 16, quality: 2 }, more), fn); };

  /* ======== poison dome ======== */
  // petals around a bright heart, seen from the front: goes on a dome with "Texture follows the view"
  flip("toxicPetals", "Toxic petals (inside of a dome, loop)", "loop", {}, n => {
    const w = n("warp", { strength: 0.045, wscale: 3, evolve: 1, seed: 4 }), pol = n("polar", {}, { uv: w }), sp = n("split", {}, { uv: pol }), y = n("mul", { in_b: 0.26 }, { a: [sp, "y"] }), uv = n("append", {}, { x: [sp, "x"], y });
    const c = n("ax_cells", { kind: "edge", freq: 11, jit: 0.8, evolve: 1, seed: 7 }, { uv }), r = radial(n), near = remap(n, r, 0.4, 0.92, { curve: "in", o1: 0.45 }), petal = remap(n, add(n, n("gblur", { radius: 9 }, { x: c }), near), 0.15, 0.28), mist = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 3, warp: 0.8, evolve: 1, seed: 5 });
    const shade = remap(n, r, 0.1, 0.85, { o0: 0.3, o1: 0.84, curve: "lin" }), veil = remap(n, mist, 0.52, 0.8, { o1: 0.16 }), heart = remap(n, r, 0.3, 0.9, { curve: "in", pow: 1.2 });
    n("output", COLOR([[0, "#0c5443"], [0.18, "#1f7a50"], [0.32, "#2f6a26"], [0.55, "#4c8e1c"], [0.8, "#80d01c"], [1, "#a2f42c"]], { edge: 0 }), { value: max(n, add(n, mul(n, petal, shade), veil), heart), alpha: n("constant", { value: 1 }) });
  });
  // one painted puff: round lobes, a clean border, lighter in the middle
  tex("toonPuff", "Toon puff (painted cloud, one particle)", n => {
    const w = n("warp", { strength: 0.2, wscale: 3, evolve: 0, seed: 8 }), d = n("shape", { shape: "circle", size: 0.3, soft: 0.02 }, { uv: w }), i = n("shape", { shape: "circle", size: 0.27, soft: 0.2 }, { uv: w });
    n("output", COLOR([[0, "#5c5c5c"], [0.5, "#b4b4b4"], [1, "#ffffff"]], { edge: 0 }), { value: i, alpha: d });
  });
  // thin veils that slide on a dome (tiles in U)
  tex("domeVeils", "Veils on a dome (tiles in U)", n => {
    const nz = n("ax_wnoise", { kind: "ridged", freq: 2, oct: 3, warp: 0.9, evolve: 0, seed: 14 }); n("output", MASK({ edge: 0 }), { value: remap(n, nz, 0.45, 0.72) });
  });
  // the stain of smoke that comes out under a dome
  tex("smokeSkirt", "Smoke skirt (around the base of a dome)", n => {
    const w = n("warp", { strength: 0.05, wscale: 5, evolve: 0, seed: 11 }), w2 = n("warp", { strength: 0.015, wscale: 9, evolve: 0, seed: 2 }, { uv: w }), r = n("gradient", { kind: "radial" }, { uv: w2 });
    n("output", MASK({ edge: 0 }), { value: remap(n, r, 0.1, 0.2) });
  });
  mesh("smokeDome", "Smoke dome (soft bumps, open at the bottom)", n => n("mnoise", { amount: 2.5, scale: 45, oct: 1, seed: 3 }, { mesh: n("msphere", { r: 100, seg: 96, rings: 40, cut: 0 }) }));

  /* ======== snake bite: a pool of acid ======== */
  flip("acidPool", "Acid pool (from above, loop)", "loop", { cols: 4, rows: 4, cell: 512, fps: 8 }, n => {
    const w = n("warp", { strength: 0.1, wscale: 4, evolve: 0, seed: 6 }), w2 = n("warp", { strength: 0.02, wscale: 9, evolve: 1, seed: 2 }, { uv: w }), r = n("gradient", { kind: "radial" }, { uv: w2 }), body = remap(n, r, 0.1, 0.112), hw = n("warp", { strength: 0.06, wscale: 7, evolve: 0, seed: 3 }), pick = remap(n, n("ax_cells", { kind: "flat", freq: 9, jit: 1, seed: 3 }, { uv: hw }), 0.55, 0.6), hole = mul(n, remap(n, n("ax_cells", { kind: "blob", freq: 9, jit: 1, seed: 3 }, { uv: hw }), 0.66, 0.7), pick), near = remap(n, r, 0.28, 0.2), cut = mul(n, hole, near);
    const nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.9, evolve: 1, seed: 9 }), wave = remap(n, nz, 0.3, 0.7, { o0: 0, o1: 0.42 }), crest = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 2, warp: 0.8, evolve: 1, seed: 5 }), line = remap(n, crest, 0.78, 0.98, { o1: 0.3 }), rim = remap(n, r, 0.42, 0.12, { o1: 0.62 });
    n("output", COLOR([[0, "#0c6a30"], [0.3, "#0c8a40"], [0.55, "#16a838"], [0.8, "#2ec820"], [1, "#4ee424"]], { edge: 0 }), { value: add(n, add(n, wave, line), rim), alpha: n("saturate", {}, { x: sub(n, body, cut) }) });
  });
  // one splash standing on the ground: spikes, then threads that tear
  flip("acidCrown", "Acid splash (spikes, then torn threads)", "oneshot", { fps: 40 }, n => {
    const sp = n("cc_code", { ret: "1", code: "// spikes that shoot up, thinner to the tip\nfloat v = 0;\nfor (int i = 0; i < 6; i++) {\n  float k = (i + 0.5) / 6.0;\n  float h = frac(sin(i * 12.9898) * 43758.5453);\n  float side = (k - 0.5) * 2;\n  float len = (0.3 + 0.65 * h) * (1 - 0.45 * abs(side)) * smoothstep(0, 0.22, Time + 0.03);\n  float t = saturate((UV.y - 0.04) / max(len, 0.01));\n  float x = 0.5 + side * (0.2 + 0.24 * t) + side * t * t * 0.22;\n  float w = 0.12 * pow(1 - t, 1.5) * (0.7 + 0.6 * h);\n  v = max(v, smoothstep(0, 0.02, w - abs(UV.x - x)) * step(UV.y, 0.04 + len));\n}\nreturn v * smoothstep(0.02, 0.06, UV.y);" }, { uv: n("warp", { strength: 0.055, wscale: 5, evolve: 0, seed: 3 }) });
    const mass = remap(n, n("gblur", { radius: 5 }, { x: sp }), 0.32, 0.5), nz = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 1, evolve: 1, seed: 8 }), life = n("curve", { v0: 0, v1: 1.05, delay: 0.14, dur: 0.86, ease: "lin" }), eat = remap(n, sub(n, nz, life), -0.06, 0.02), a = mul(n, mass, eat), v = n("gradient", { kind: "linear" });
    n("output", COLOR([[0, "#2cd438"], [0.35, "#1cb84a"], [1, "#0a8450"]], { edge: 0 }), { value: v, alpha: mul(n, a, remap(n, v, 0.04, 0.3)) });
  });
  tex("acidBubble", "Acid bubble (half ball on a pool)", n => {
    const d = n("shape", { shape: "circle", size: 0.36, soft: 0.006, offY: -0.34 }), lit = n("shape", { shape: "circle", size: 0.3, soft: 0.16, offX: -0.05, offY: -0.22 }), v = n("gradient", { kind: "linear" });
    n("output", COLOR([[0, "#2cc83a"], [0.5, "#4ade3a"], [1, "#8cf85a"]], { edge: 0 }), { value: lit, alpha: mul(n, d, remap(n, v, 0.1, 0.2)) });
  });

  /* ======== nova pulse ======== */
  // the whole life of the light: a wide cone, a pillar tied with dark ribbons, then a balloon that closes
  flip("novaPillar", "Nova pillar (cone, pillar, balloon)", "oneshot", { fps: 40, cell: 384 }, n => {
    const w = n("warp", { strength: 0.018, wscale: 4, evolve: 1, seed: 4 });
    // x across the shape: -1 and 1 on its borders
    const form = n("cc_code", { ret: "1", code: "// silhouette: half width at each height\nfloat y = UV.y;\nfloat k = smoothstep(0.22, 0.62, Time);\nfloat cone = lerp(0.45, 0.19, pow(saturate(y), 0.5)) * lerp(0.75, 1, smoothstep(0, 0.2, Time));\nfloat ball = 0.04 + 0.27 * smoothstep(0.02, 0.6, y);\nfloat top = lerp(0.98, 0.86, smoothstep(0.7, 1, Time));\nball *= sqrt(1 - pow(saturate((y - 0.4) / (top - 0.4)), 2.6));\nfloat w = lerp(cone, ball, k);\nreturn clamp((UV.x - 0.5) / max(w, 0.001), -4, 4);" }, { uv: w });
    const nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 3, warp: 0.8, evolve: 1, seed: 12 });
    const heat = n("cc_code", { ret: "1", code: "// light: hot in the middle, its center climbs with Time ; two dark ribbons turn around it\nfloat x = B;\nfloat y = UV.y;\nfloat mid = lerp(0.08, 0.62, smoothstep(0.2, 0.7, Time));\nfloat core = exp(-pow((y - mid) / lerp(0.24, 0.26, Time), 2));\nfloat v = (1 - x * x) * (0.4 + 0.66 * core) + 0.12 * A;\nfloat turn = y * 9 + x * 1.6 + (A - 0.5) * 4 - Time * 9;\nfloat band = smoothstep(0.2, 0.5, sin(turn));\nfloat hold = smoothstep(0.05, 0.16, Time) * (1 - smoothstep(0.6, 0.92, Time));\nreturn saturate(v * (1 - 0.95 * band * hold));" }, { a: nz, b: form });
    const mask = n("cc_code", { ret: "1", code: "return smoothstep(0, 0.12, 1 - abs(A)) * smoothstep(1, lerp(0.45, 0.9, smoothstep(0.1, 0.55, Time)), UV.y) * smoothstep(0.015, 0.045, UV.y - 0.03 * A * A) * (1 - smoothstep(0.9, 1, Time * 1.03));" }, { a: form });
    n("output", COLOR([[0, "#2a0a86"], [0.2, "#5a14d8"], [0.38, "#b428f0"], [0.55, "#ff5cd0"], [0.72, "#ffa86a"], [0.86, "#ffe04a"], [1, "#fff89a"]], { edge: 0 }), { value: heat, alpha: mask });
  });
  // violet matter turning on the ground, empty in the middle
  tex("novaWave", "Nova wave (violet matter, from above)", n => {
    const tw = n("ax_twirl", { rad: 0.55, in_amt: 0.45 }), nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 3, warp: 0.7, evolve: 0, seed: 7 }, { uv: tw }), st = n("ax_streak", { dir: "around", count: 9, stretch: 1, speed: 0, wob: 0.4, thin: 0.1, seed: 5 }, { uv: tw }), r = radial(n), out = remap(n, add(n, r, mul(n, nz, 0.25)), 0.16, 0.3), hole = remap(n, add(n, r, mul(n, nz, 0.4)), 0.95, 0.62), a = mul(n, out, hole);
    n("output", COLOR([[0, "#2c0a8c"], [0.5, "#5a16d0"], [1, "#9a3cff"]], { edge: 0 }), { value: add(n, mul(n, nz, 0.6), mul(n, st, 0.4)), alpha: mul(n, a, remap(n, add(n, nz, mul(n, st, 0.5)), 0.2, 0.6, { o0: 0.5 })) });
  });
  // a thin golden circle, stronger in three places
  tex("goldOrbit", "Golden orbit (thin circle, three glints)", n => {
    const l = ring(n, 0.455, 0.0035, 0.0015), k = n("rr_repeat", { n: 3, rad: 0.455, sc: 1 }), g = n("shape", { shape: "circle", size: 0.0, soft: 0.16 }, { uv: k }), pw = add(n, mul(n, g, 2.4), n("constant", { value: 0.03 })); n("output", MASK({ edge: 0 }), { value: glow(n, mul(n, l, pw), 6, 1.4) });
  });
  // threads of gold thrown around the center: tilted arcs, the texture runs along them once
  mesh("goldThreads", "Golden threads (tilted arcs)", n => {
    const T1 = { width: 3.6, segs: 72, wsegs: 1, shape: "taper", taperLen: 0.25 }, A = (r, a0, a1, p) => move(n, sweep(n, arc(n, r, a0, a1), RIB, T1), p);
    const g = (l) => { let a = l.map(x => A(...x)); while (a.length > 1) { const b = []; for (let i = 0; i < a.length; i += 4) b.push(a.length - i > 1 ? merge(n, ...a.slice(i, i + 4)) : a[i]); a = b; } return a[0]; };
    return g([[110, -30, 160, { roll: 38, uz: 30 }], [150, 60, 250, { roll: -52, pitch: 20, uz: 50 }], [90, 180, 340, { roll: 75, uz: 60, uy: 30 }], [190, 100, 260, { roll: 16, pitch: -14, uz: 40 }], [130, 210, 380, { roll: 62, pitch: 40, uz: 70, ux: -30 }], [170, -80, 60, { roll: -30, pitch: 30, uz: 60 }], [70, 0, 150, { roll: 88, pitch: 20, uz: 70, uy: -40 }]]);
  });

  // a stroke of light, round head and long thin tail, for a mesh with "Sweep once along U"
  tex("threadSweep", "Thread sweep (head, long tail)", n => { const sp = n("split", {}, { uv: n("uv") }); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, [sp, "x"], 0, 0.45, { curve: "smooth" }), remap(n, [sp, "x"], 1, 0.95)) }); });
  tex("plainLight", "Plain light (white)", n => n("output", MASK({ edge: 0 }), { value: n("constant", { value: 1 }) }));

  /* ======== orbital strike ======== */
  // three flat tones, vertical bars that jump: goes on a cylinder (tiles in U)
  flip("beamBars", "Beam bars (flat vertical bars, loop)", "loop", { cols: 4, rows: 4, cell: 256, fps: 24, seam: "wrap" }, n => {
    const a = n("cc_code", { ret: "1", code: "// each bar changes its tone 8 times per loop\nfloat t = floor(frac(Time) * 8);\nfloat s = 0;\nfloat x = UV.x * 34;\nfloat i = floor(x);\nfloat f = frac(x);\nfloat r = frac(sin(fmod(i, 34) * 12.9898 + t * 4.137) * 43758.5453);\nfloat w = 0.25 + 0.75 * frac(r * 7.31);\nfloat bar = step(abs(f - 0.5), w * 0.5);\nif (r > 0.8) s = 1;\nelse if (r > 0.45) s = 0.4;\nreturn s * bar;" });
    n("output", COLOR([[0, "#a42410"], [0.6, "#a42410"], [0.8, "#ffc23e"], [1, "#ffdc5c"]], { edge: 0 }), { value: a, alpha: remap(n, a, 0.05, 0.3) });
  });
  // heat seen through the column: goes on a cylinder with "Texture follows the view", hot in the middle of the screen
  tex("columnHeat", "Column heat (hot middle, for MatCap)", n => {
    const g = n("gradient", { kind: "linear", rot: 90 }), m = remap(n, g, 0, 1, { curve: "bump", pow: 1.2 }); n("output", COLOR([[0, "#a82a14"], [0.35, "#d84e1c"], [0.7, "#f8923a"], [1, "#ffc864"]], { edge: 0 }), { value: m, alpha: n("constant", { value: 1 }) });
  });
  // painted flames at the foot of the column (tiles in U, move with Scroll U)
  flip("footFlames", "Flames at the foot of a beam (tiles in U, loop)", "loop", { cols: 4, rows: 4, cell: 256, fps: 20, seam: "wrap" }, n => {
    const pan = n("panner", { sx: 0, sy: -1 }), nz = n("noise", { kind: "fbm", freq: 5, oct: 3, evolve: 0, seed: 4 }, { uv: pan }), v = n("gradient", { kind: "linear" }), h = remap(n, v, 0, 0.95, { o0: 0.27, o1: 0.98, curve: "lin" }), d = sub(n, nz, h), a = remap(n, d, -0.12, -0.06);
    n("output", COLOR([[0, "#ff7a1e"], [0.35, "#ffb42e"], [0.7, "#ffe660"], [1, "#fffbd0"]], { edge: 0 }), { value: remap(n, d, -0.12, 0.55), alpha: a });
  });
  mesh("beamColumn", "Beam column (cylinder, 1000 cm)", n => cyl(n, 100, 100, 1000, { seg: 72, hseg: 2 }));
  mesh("beamHeart", "Heart of a beam (thin cylinder, 1000 cm)", n => cyl(n, 34, 34, 1000, { seg: 32, hseg: 2 }));
  mesh("footRing", "Foot of a beam (short cylinder)", n => cyl(n, 100, 104, 90, { seg: 72, hseg: 4 }));
  // seven thin beams standing on a circle: they open before the strike
  mesh("aimBeams", "Aiming beams (seven, on a circle)", n => { const b = cyl(n, 1.6, 1.6, 700, { seg: 8, hseg: 1 }); const P = [0, 1, 2, 3, 4, 5, 6].map(i => { const a = i * Math.PI * 2 / 7; return move(n, b, { ux: 100 * Math.cos(a), uy: 100 * Math.sin(a) }); }); return merge(n, merge(n, P[0], P[1], P[2], P[3]), P[4], P[5], P[6]); });

  Object.assign(AF.refEffects, {
    poisondome: { name: "Poison dome", dur: 5, cam: { yaw: 0, pitch: -9, dist: 1050, tz: 130 }, layers: [
      { name: "First light", tex: "tex:softGlow", delay: 0.06, life: 1.3, size: 760, s0: 0.6, s1: 1.15, pz: 100, bright: 1.7, c0: "#b8ff3a", c1: "#5ad020", fin: 0.15, fout: 0.7 },
      { name: "Motes", tex: "tex:softGlow", spawn: "rate", delay: 0.4, emit: 3.6, rate: 16, life: 1.3, lifeVar: 0.4, size: 9, sizeVar: 0.5, s1: 0.3, ease: "lin", pz: 110, shape: "sphere", radius: 290, vel: "cone", cone: 60, speed: 50, turb: 26, bright: 6, c0: "#d0ff4a", c1: "#5ae03a", fin: 0.2, fout: 0.4 },
      { name: "Veils outside", mesh: "mesh:smokeDome", tex: "tex:domeVeils", delay: 0.44, life: 4.4, mscale: 3.13, s0: 0.25, s1: 1, ease: "pop", blend: "alpha", tileU: 2, panU: 1, face1: true, rim: true, rpow: 1.6, rmin: 0, cr: "#148a6c", c0: "#1a9a70", c1: "#1a9a70", fin: 0.05, fout: 0.08 },
      { name: "Dome", mesh: "mesh:smokeDome", tex: "toxicPetals", dis: "tex:dissolveWisps", delay: 0.42, life: 4.5, mscale: 3, s0: 0.25, s1: 1, ease: "pop", blend: "alpha", sub: "fps", cap: true, face1: true, rim: true, rpow: 3.2, rmin: 1, cr: "#22b48c", d0: 0, d1: 1, dfrom: 0.9, dsoft: 0.12, dtail: 0, dtu: 3, dtv: 0.7, fout: 0 },
      { name: "Puffs", tex: "tex:toonPuff", count: 14, life: 0.66, lifeVar: 0.15, size: 210, sizeVar: 0.4, s0: 0.25, s1: 1.5, pz: 70, shape: "sphere", radius: 45, vel: "radial", speed: 380, speedVar: 0.5, drag: 3, rotRand: true, spin: 40, blend: "alpha", bright: 1.2, c0: "#a8f02a", c1: "#2fae5a", fout: 0.35 },
      { name: "Skirt on the ground", tex: "tex:smokeSkirt", delay: 0.46, life: 4.4, size: 790, s0: 0.25, s1: 1, ease: "pop", pz: 2, align: "ground", blend: "alpha", c0: "#0e6a54", c1: "#0e6a54", alpha: 0.92, fout: 0.12 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.05, life: 4.8, size: 800, pz: 1, align: "ground", bright: 0.5, c0: "#7ae02a", c1: "#3ab040", fin: 0.08, fout: 0.15 } ] },
    snakebite: { name: "Snake bite", dur: 5, cam: { yaw: 0, pitch: -17, dist: 980, tz: 40 }, layers: [
      { name: "Bubbles", tex: "tex:acidBubble", spawn: "rate", delay: 0.55, emit: 3.4, rate: 26, life: 0.7, lifeVar: 0.35, size: 34, sizeVar: 0.5, s0: 0.2, s1: 1, pz: 2, shape: "disc", radius: 250, bottom: true, blend: "alpha", bright: 1.1, fin: 0.05, fout: 0.08 },
      { name: "Drops", tex: "tex:softGlow", delay: 0.12, count: 44, life: 0.8, lifeVar: 0.4, size: 12, sizeVar: 0.6, s1: 0.4, ease: "lin", pz: 20, shape: "disc", radius: 190, vel: "cone", cone: 90, speed: 420, speedVar: 0.5, grav: -1100, blend: "alpha", bright: 2, c0: "#5cf03a", c1: "#2cc83a", fout: 0.2 },
      { name: "Splash, far", tex: "acidCrown", delay: 0.15, count: 46, life: 0.55, lifeVar: 0.3, size: 135, sizeVar: 0.45, s0: 0.5, s1: 1.1, pz: -6, shape: "disc", radius: 285, vel: "radial", flat: 1, speed: 90, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Splash, middle", tex: "acidCrown", count: 20, life: 0.5, lifeVar: 0.25, size: 115, sizeVar: 0.3, s0: 0.4, s1: 1.1, pz: -6, shape: "disc", radius: 90, vel: "radial", flat: 1, speed: 260, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Pool", tex: "acidPool", delay: 0.13, life: 4.7, size: 780, s0: 0.05, s1: 1, ease: "pop", pz: 2, align: "ground", sub: "fps", blend: "alpha", bright: 1.05, fout: 0.1 },
      { name: "Green light", tex: "tex:softGlow", delay: 0.1, life: 4.6, size: 800, pz: 1, align: "ground", bright: 0.35, c0: "#4af02a", c1: "#2cc83a", fin: 0.08, fout: 0.2 } ] },
    novapulse: { name: "Nova pulse", dur: 2, cam: { yaw: 0, pitch: -13, dist: 1000, tz: 170 }, layers: [
      { name: "Star", tex: "tex:starGlint", delay: 0.62, life: 0.78, size: 640, s0: 0.5, s1: 1, pz: 340, bright: 1.6, c0: "#ff9a3a", c1: "#ff6a1e", fin: 0.15, fout: 0.25 },
      { name: "Small stars", tex: "tex:starGlint", delay: 0.6, count: 7, life: 0.7, lifeVar: 0.2, size: 130, sizeVar: 0.5, pz: 300, shape: "sphere", radius: 90, vel: "cone", cone: 40, speed: 60, bright: 1.8, c0: "#ffa04a", c1: "#ff6a1e", fin: 0.2, fout: 0.3 },
      { name: "Threads", mesh: "mesh:goldThreads", tex: "tex:threadSweep", delay: 0.1, life: 1.1, mscale: 1.35, s0: 0.75, s1: 1.15, sweep: true, tileU: 0.4, spin: 160, bright: 4, c0: "#ffd87a", c1: "#ff9a3a", fout: 0.1 },
      { name: "Threads after", mesh: "mesh:goldThreads", tex: "tex:threadSweep", delay: 0.3, life: 1.2, mscale: 1.8, yaw: 130, s0: 0.75, s1: 1.1, sweep: true, tileU: 0.4, spin: 120, bright: 4, c0: "#ffd87a", c1: "#ff8a3a", fout: 0.1 },
      { name: "Pillar", tex: "novaPillar", delay: 0.48, life: 0.86, size: 540, stretch: 1.1, s0: 1, s1: 1, bottom: true, pz: 4, blend: "alpha", bright: 1.05, fin: 0.06, fout: 0.1 },
      { name: "Halo of the pillar", tex: "tex:softGlow", delay: 0.5, life: 0.85, size: 760, pz: 230, bright: 0.4, c0: "#ff5ad8", c1: "#ff8a3a", fin: 0.2, fout: 0.4 },
      { name: "Motes", tex: "tex:softGlow", delay: 0.1, count: 34, life: 1.1, lifeVar: 0.4, size: 11, sizeVar: 0.5, s1: 0.4, ease: "lin", pz: 190, shape: "sphere", radius: 260, vel: "cone", cone: 40, speed: 70, turb: 16, bright: 7, c0: "#ffb04a", c1: "#ff5a1e", fin: 0.15, fout: 0.4 },
      { name: "Violet dome", mesh: "mesh:smokeDome", tex: "tex:domeVeils", delay: 0.06, life: 0.75, mscale: 3.4, s0: 0.2, s1: 1, tileU: 2, panU: 0.6, rim: true, rpow: 2.4, rmin: 0.03, cr: "#7a2cff", c0: "#5a14d8", c1: "#5a14d8", bright: 0.7, alpha: 0.55, fin: 0.1, fout: 0.45 },
      { name: "Golden circle", tex: "tex:goldOrbit", delay: 0.12, life: 1.3, size: 800, s0: 0.35, s1: 0.98, pz: 6, align: "ground", spin: 60, bright: 4, c0: "#ffc86a", c1: "#ff8a4a", fin: 0.1, fout: 0.25 },
      { name: "Violet wave", tex: "tex:novaWave", delay: 0.05, life: 1.4, size: 800, s0: 0.25, s1: 1.65, pz: 4, align: "ground", spin: 40, blend: "alpha", bright: 1, fin: 0.06, fout: 0.35 },
      { name: "Violet matter", tex: "tex:novaWave", delay: 0.08, life: 0.62, size: 760, rot: 120, s0: 0.2, s1: 1, pz: 3, align: "ground", spin: -70, blend: "alpha", bright: 0.8, fin: 0.1, fout: 0.45 },
      { name: "Hot floor", tex: "tex:softGlow", delay: 0.3, life: 1.2, size: 560, pz: 2, align: "ground", bright: 1.5, c0: "#ff7a3a", c1: "#ff5a1a", fin: 0.3, fout: 0.3 } ] },
    skylaser: { name: "Sky laser", dur: 5, cam: { yaw: 0, pitch: -7, dist: 1150, tz: 190 }, layers: [
      { name: "Aiming beams", mesh: "mesh:aimBeams", tex: "tex:plainLight", life: 1.25, mscale: 3.1, s0: 0.12, s1: 1, spin: 60, bright: 3.4, c0: "#ff9a4a", c1: "#ff7a2a", fin: 0.05, fout: 0.12 },
      { name: "Aiming circle", tex: "tex:thinRing", life: 1.45, size: 690, s0: 0.12, s1: 1, pz: 3, align: "ground", bright: 1.6, c0: "#ff8a3a", c1: "#ff5a1e", fin: 0.05, fout: 0.1 },
      { name: "White flash", mesh: "mesh:beamColumn", tex: "tex:plainLight", delay: 1.45, life: 0.3, mscale: 3.2, face1: true, blend: "alpha", bright: 3, c0: "#fffbe8", c1: "#ffd060", fout: 0.65 },
      { name: "Last threads", mesh: "mesh:aimBeams", tex: "tex:plainLight", delay: 4.12, life: 0.5, mscale: 2.5, blend: "alpha", bright: 1, c0: "#c02414", c1: "#7a100c", fin: 0, fout: 0.5 },
      { name: "Impact", tex: "tex:softGlow", delay: 1.46, life: 0.26, size: 800, stretch: 2, pz: 200, bright: 4, c0: "#fff4c0", c1: "#ffa03a", fout: 0.75 },
      { name: "Stones (dark shapes)", mesh: "mesh:rockChunk", tex: "tex:plainLight", spawn: "rate", delay: 1.48, emit: 2.2, rate: 34, life: 1.1, lifeVar: 0.3, mscale: 0.8, sizeVar: 0.7, s1: 0.6, ease: "in", pz: 10, shape: "disc", radius: 290, vel: "cone", cone: 24, speed: 380, speedVar: 0.5, rotRand: true, spin: 260, face1: true, blend: "alpha", c0: "#080101", c1: "#300804", fin: 0.04, fout: 0.15 },
      { name: "Flames in front", mesh: "mesh:footRing", tex: "footFlames", delay: 1.48, life: 2.75, mscale: 3.13, tileU: 4, sub: "fps", face1: true, blend: "alpha", bright: 1, fin: 0.03, fout: 0.12 },
      { name: "Last beam", mesh: "mesh:beamHeart", tex: "tex:plainLight", delay: 4.1, life: 0.55, mscale: 1.1, s0: 1, s1: 0.75, face1: true, alpha: 0.9, bright: 2.4, c0: "#ffd27a", c1: "#ff3a1a", fout: 0.95 },
      { name: "White heart", mesh: "mesh:beamHeart", tex: "tex:plainLight", delay: 1.46, life: 2.75, mscale: 1.0, s1: 1, face1: true, bright: 2.2, c0: "#fff2b0", c1: "#ffb04a", fin: 0.01, fout: 0.08 },
      { name: "Bars", mesh: "mesh:beamColumn", tex: "beamBars", delay: 1.48, life: 2.7, mscale: 2.3, s0: 1, s1: 0.95, ease: "lin", sub: "fps", tileU: 1, face1: true, blend: "alpha", bright: 1, alpha: 0.95, fin: 0.02, fout: 0.06 },
      { name: "Yellow column", mesh: "mesh:beamColumn", tex: "tex:columnHeat", delay: 1.46, life: 2.85, mscale: 1.2, s0: 1.6, s1: 0.8, face1: true, cap: true, blend: "alpha", alpha: 0.85, bright: 1.15, c0: "#fff0a0", c1: "#ffb060", fin: 0.01, fout: 0.08 },
      { name: "Red column", mesh: "mesh:beamColumn", tex: "tex:columnHeat", delay: 1.46, life: 2.8, mscale: 3.1, face1: true, cap: true, blend: "alpha", alpha: 0.9, bright: 0.8, c0: "#ffd0a0", c1: "#e04a3a", fin: 0.01, fout: 0.1 },
      { name: "Flames behind", mesh: "mesh:footRing", tex: "footFlames", delay: 1.48, life: 2.7, mscale: 2.2, yaw: 40, tileU: 3, sub: "fps", blend: "alpha", bright: 1, fin: 0.03, fout: 0.12 },
      { name: "Cracks of light", tex: "tex:frozenCells", delay: 1.48, life: 3.4, size: 800, pz: 4, align: "ground", bright: 2.4, c0: "#ffd24a", c1: "#ff3a10", fin: 0.02, fout: 0.4 },
      { name: "Hot ground", tex: "tex:softGlow", delay: 1.46, life: 3.5, size: 800, pz: 2, align: "ground", bright: 1.8, c0: "#ff8a2a", c1: "#ff2a0a", fin: 0.02, fout: 0.4 },
      { name: "Embers", tex: "tex:softGlow", spawn: "rate", delay: 1.5, emit: 2.9, rate: 44, life: 0.9, lifeVar: 0.4, size: 9, sizeVar: 0.6, stretch: 3, s1: 0.2, ease: "lin", pz: 20, shape: "disc", radius: 240, vel: "cone", cone: 20, speed: 420, speedVar: 0.5, align: "vel", bright: 9, c0: "#ffd86a", c1: "#ff4a10", fout: 0.4 } ] }
  });
})();
