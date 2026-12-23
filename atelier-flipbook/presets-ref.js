/* VFX All-in-One · presets-ref.js (v125) — ten effects studied from gameplay clips listed on gamevfxdb.com, rebuilt from zero with the nodes of the tool.
 * Nothing comes from the games: no picture, no file, only what can be learned by looking (shapes, timing, colors). Each effect = its own textures and meshes + AF.refEffects.
 * Helpers: AF.texKit (presets-texture.js) and AF.meshKit (presets-mesh.js). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit; if (!T || !K) return;
  const { MASK, WRAP, streaks, slashUV } = T, tex = T.add, mesh = K.add, { arc, sweep, move, fade, merge, cyl, RIB } = K;
  const ray = (n, p) => n("ax_rays", Object.assign({ count: 24, width: 0.3, wrand: 0.6, inner: 0, len: 0.4, lrand: 0.6, taper: 1, soft: 0.4, flick: 0, seed: 1 }, p));
  const mergeAll = (n, all) => { let m = null; for (let i = 0; i < all.length; i += 3) { const g = all.slice(i, i + 3); m = m ? merge(n, m, ...g) : g.length > 1 ? merge(n, ...g) : g[0]; } return m; };

  /* ======== textures ======== */
  tex("groundSlits", "Ground slits (light cuts, decal)", n => {
    const a = ray(n, { count: 9, width: 0.07, wrand: 0.4, len: 0.47, lrand: 0.35, soft: 0.15, seed: 6 }), b = ray(n, { count: 16, width: 0.05, len: 0.26, soft: 0.3, seed: 2 }), bl = n("mul", { in_b: 0.6 }, { a: b }), r = n("max", {}, { a, b: bl });
    const g = n("gradient", { kind: "radial" }), core = n("ax_remap", { i0: 0.82, i1: 1, curve: "in", pow: 2 }, { x: g }), s = n("max", {}, { a: r, b: core }), gl = n("st_glow", { thr: 0.2, radius: 14, amt: 0.6, core: 1 }, { x: s });
    n("output", MASK({ edge: 0.02 }), { value: gl });
  });
  tex("crossFlash", "Cross flash (anime hit)", n => {
    const g = n("gradient", { kind: "radial" }), E = (uv, off) => n("shape", Object.assign({ shape: "circle", size: 0.49, soft: 0.01, inner: 1 }, off), { uv: n("uv", uv) }), h = E({ tileX: 1, tileY: 15 }, { offY: 7 }), v = E({ tileX: 15, tileY: 1 }, { offX: 7 });
    const c = n("max", {}, { a: h, b: v }), th = n("ax_remap", { i0: 0.12, i1: 0.4, curve: "smooth" }, { x: c });
    const r = ray(n, { count: 34, width: 0.4, wrand: 0.8, len: 0.17, lrand: 0.7, seed: 9 }), m = n("max", {}, { a: th, b: r }), core = n("ax_remap", { i0: 0.8, i1: 0.94, curve: "smooth" }, { x: g }), s = n("max", {}, { a: m, b: core }), gl = n("st_glow", { thr: 0.3, radius: 18, amt: 0.5, core: 1 }, { x: s });
    n("output", MASK({ edge: 0.02 }), { value: gl });
  });
  // head at the top, a tail torn by a slope blur: use it with Facing = Along the velocity
  tex("wispTail", "Soul wisp (round head, torn tail)", n => {
    const w = n("warp", { strength: 0.12, wscale: 2, evolve: 0, seed: 4 }), d = n("shape", { shape: "drop", size: 0.12, tip: 5.2, soft: 0.03, inner: 0.7, offY: 0.28, rot: 180 }, { uv: w });
    const nz = n("ax_wnoise", { kind: "ridged", freq: 4, oct: 5, warp: 0.5, evolve: 0, seed: 3 }), torn = n("st_slope", { amount: 26, mode: "0", samples: "32" }, { x: d, slope: nz }), head = n("shape", { shape: "circle", size: 0.1, soft: 0.04, inner: 0.8, offY: 0.28 }), s = n("max", {}, { a: torn, b: head }), gl = n("st_glow", { thr: 0.25, radius: 26, amt: 0.6, core: 1 }, { x: s });
    n("output", MASK({ edge: 0.03 }), { value: gl });
  });
  tex("grassRing", "Ring of grass (ground)", n => {
    const w = n("warp", { strength: 0.03, wscale: 6, evolve: 0 }), a = ray(n, { count: 72, width: 0.35, wrand: 0.7, inner: 0.36, len: 0.075, lrand: 0.8, soft: 0.3, seed: 3 }), b = ray(n, { count: 60, width: 0.4, wrand: 0.7, inner: 0.31, len: 0.06, lrand: 0.8, soft: 0.3, seed: 8 });
    const vine = n("shape", { shape: "ring", size: 0.365, thick: 0.007, soft: 0.004 }, { uv: w }), v2 = n("shape", { shape: "ring", size: 0.352, thick: 0.004, soft: 0.003 }, { uv: n("warp", { strength: 0.05, wscale: 5, evolve: 0, seed: 7 }) });
    const bl = n("mul", { in_b: 0.7 }, { a: b }), g1 = n("max", {}, { a, b: bl }), v = n("max", {}, { a: vine, b: v2 }), m = n("max", {}, { a: g1, b: v }), gl = n("st_glow", { thr: 0.3, radius: 12, amt: 0.45, core: 1 }, { x: m });
    n("output", MASK({ edge: 0.02 }), { value: gl });
  });
  // the head is at U = 1, on the right: for two crossed cards along X
  tex("cometTail", "Comet tail (head on the right)", n => {
    const u = n("gradient", { kind: "linear", rot: 270 }), g = n("gradient", { kind: "linear" }), mid = n("ax_remap", { curve: "bump" }, { x: g }), wide = n("ax_remap", { i0: 0, i1: 1, o0: 0.9, o1: 0.7 }, { x: u }), d = n("sub", {}, { a: mid, b: wide }), body = n("ax_remap", { i0: 0, i1: 0.22, curve: "smooth" }, { x: d }), tail = n("ax_remap", { i0: 0.04, i1: 0.8, curve: "in", pow: 1.4 }, { x: u }), end = n("ax_remap", { i0: 0.98, i1: 0.86, curve: "smooth" }, { x: u });
    const det = n("ax_remap", { i0: 0.05, i1: 0.8, o0: 0.25, o1: 1.3, clamp: false }, { x: streaks(n, 12, 26, 31) }), m1 = n("mul", {}, { a: body, b: det }), m2 = n("mul", {}, { a: m1, b: tail }), m = n("mul", {}, { a: m2, b: end }), nz = n("ax_wnoise", { kind: "turb", freq: 4, oct: 4, warp: 0.4, evolve: 0, seed: 9 }), torn = n("st_slope", { amount: 14, mode: "0", samples: "32" }, { x: m, slope: nz });
    n("output", MASK({ edge: 0.02 }), { value: torn });
  });
  // blades standing up from the bottom edge, tiles in U: for an open ring of grass or a curtain of flames
  tex("bladesUp", "Blades of light standing up (tiles in U)", n => {
    const a = n("ax_streak", { dir: "up", count: 26, stretch: 1, speed: 0, wob: 0.15, thin: 0.45, seed: 5 }), b = n("ax_streak", { dir: "up", count: 14, stretch: 1, speed: 0, wob: 0.25, thin: 0.4, seed: 12 }), s = n("max", {}, { a, b }), v = n("gradient", { kind: "linear" }), h = n("ax_remap", { i0: 0, i1: 1, o0: -0.05, o1: 0.95 }, { x: v });
    const d = n("sub", {}, { a: s, b: h }), m = n("ax_remap", { i0: 0, i1: 0.3, curve: "smooth" }, { x: d }); n("output", MASK(), { value: m });
  }, WRAP);
  // two tones like painted water, tiles in U
  tex("waterRibbon", "Painted water ribbon (tiles in U)", n => {
    const w = n("warp", { strength: 0.03, wscale: 3, evolve: 0 }), a = n("ax_streak", { dir: "right", count: 7, stretch: 1, speed: 0, wob: 0.6, thin: 0.15, seed: 6 }, { uv: w }), b = n("ax_streak", { dir: "right", count: 17, stretch: 1, speed: 0, wob: 0.4, thin: 0.3, seed: 2 }, { uv: w });
    const body = n("ax_remap", { i0: 0.2, i1: 0.32, curve: "smooth", o1: 0.38 }, { x: a }), foam = n("ax_remap", { i0: 0.52, i1: 0.58, curve: "smooth", o1: 0.65 }, { x: b }), s = n("add", {}, { a: body, b: foam }), v = n("gradient", { kind: "linear" }), e = n("ax_remap", { i0: 0, i1: 0.3, curve: "smooth" }, { x: v }), e2 = n("ax_remap", { i0: 1, i1: 0.85, curve: "smooth" }, { x: v });
    const m1 = n("mul", {}, { a: s, b: e }), m = n("mul", {}, { a: m1, b: e2 }); n("output", MASK(), { value: m });
  }, WRAP);
  tex("bubble", "Bubble (one particle)", n => {
    const r = n("shape", { shape: "ring", size: 0.36, thick: 0.02, soft: 0.02 }), g = n("gradient", { kind: "radial", scale: 0.8 }), rim = n("ax_remap", { i0: 0.05, i1: 0.35, curve: "bump", o1: 0.35 }, { x: g }), hl = n("shape", { shape: "circle", size: 0.07, soft: 0.05, inner: 0.6, offX: -0.15, offY: 0.16, aspect: 0.7, rot: 45 });
    const a = n("max", {}, { a: r, b: rim }), m = n("max", {}, { a, b: hl }); n("output", MASK({ edge: 0.02 }), { value: m });
  });
  tex("constellation", "Constellation (stars and lines)", n => {
    const P = [[-0.36, -0.2], [-0.2, 0.06], [0.0, -0.05], [0.12, 0.2], [0.34, 0.13], [0.22, -0.22]], M = (a, b) => n("max", {}, { a, b }), L = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return n("shape", { shape: "line", size: Math.hypot(dx, dy) / 2, thick: 0.004, soft: 0.002, offX: (a[0] + b[0]) / 2, offY: (a[1] + b[1]) / 2, rot: Math.atan2(dy, dx) * 180 / Math.PI }); };
    const S = (p, s) => n("shape", { shape: "star", size: s, starRf: 0.32, soft: 0.004, inner: 0.4, offX: p[0], offY: p[1] });
    let l = L(P[0], P[1]); for (const [a, b] of [[1, 2], [2, 3], [3, 4], [2, 5]]) l = M(l, L(P[a], P[b])); l = n("mul", { in_b: 0.55 }, { a: l }); let s = S(P[0], 0.035); P.slice(1).forEach((p, i) => { s = M(s, S(p, 0.03 + 0.014 * (i % 3))); });
    const gl = n("st_glow", { thr: 0.3, radius: 16, amt: 0.8, core: 1 }, { x: M(l, s) }); n("output", MASK({ edge: 0.02 }), { value: gl });
  });
  // the wide flaming blade of a finishing move: the slash of Slash Trail, eaten by a slope blur
  tex("flameSlash", "Flame slash (torn into flames)", n => {
    const { u, e, head } = slashUV(n), tail = n("ax_remap", { i0: 0.02, i1: 0.6, curve: "smooth" }, { x: u }), band = n("ax_remap", { i0: 0.15, i1: 0.8, curve: "smooth" }, { x: e }), top = n("ax_remap", { i0: 1, i1: 0.93, curve: "smooth" }, { x: e }), det = n("ax_remap", { i0: 0.05, i1: 0.75, o0: 0.15, o1: 1.15, clamp: false }, { x: streaks(n, 7, 15, 21) });
    const m1 = n("mul", {}, { a: band, b: det }), m2 = n("mul", {}, { a: m1, b: tail }), m3 = n("mul", {}, { a: m2, b: head }), m4 = n("mul", {}, { a: m3, b: top }), nz = n("ax_wnoise", { kind: "turb", freq: 4, oct: 5, warp: 0.6, evolve: 0, seed: 4 }), torn = n("st_slope", { amount: 24, mode: "0", samples: "32" }, { x: m4, slope: nz }), m = n("ax_remap", { i0: 0.05, i1: 0.8 }, { x: torn });
    n("output", MASK({ edge: 0.02 }), { value: m });
  });

  /* ======== meshes ======== */
  // nine claws of light on a ring, U from the ground to the tip
  mesh("bladeRing", "Ring of curved blades (rising)", n => mergeAll(n, Array.from({ length: 9 }, (_, i) => { const a = i * 40 + (i % 2 ? 7 : -6), k = 1 + 0.35 * ((i * 5) % 9) / 9;
    return move(n, sweep(n, arc(n, 135 * k, -30, 88, { plane: "xy" }), RIB, { up: "X", width: 46 * k, segs: 64, wsegs: 3, shape: "taper", wStart: 0.25, wEnd: 0, taperLen: 0.6, ease: "out" }), { uy: 0, uz: 0, yaw: a }); })));
  // a wall of crystals opening like a fan toward +X
  mesh("crystalFan", "Crystal wall (fan)", n => { const S = (seed, size, x, y, lean, tilt) => move(n, move(n, n("mdebchunk", { style: "ice", size, ilen: 4.6, ipoint: 0.75, seed }), { pitch: 90, uz: size * 0.44 }), { ux: x, uy: y, uz: -8, roll: lean, pitch: tilt });
    const back = Array.from({ length: 9 }, (_, i) => { const k = i - 4; return S(i + 2, 300 - Math.abs(k) * 22 + (i % 2 ? 34 : -20), -30, k * 24, k * 12, 6); }), front = Array.from({ length: 8 }, (_, i) => { const k = i - 3.5; return S(i + 20, 130 - Math.abs(k) * 12 + (i % 3) * 16, 25, k * 34, k * 13, -16); }); return mergeAll(n, back.concat(front)); });
  mesh("cometCards", "Comet cards (tail along −X)", n => { const c = n("mcline", { ux0: -330, uy0: 0, uz0: 0, ux1: 45, uy1: 0, uz1: 0, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", width: 230, segs: 8, wsegs: 2, shape: "const", roll }); return merge(n, S(0), S(90)); });
  mesh("lightBud", "Bud of light (three open cones)", n => fade(n, merge(n, cyl(n, 7, 20, 95, { seg: 48, hseg: 8 }), cyl(n, 12, 34, 55, { seg: 48, hseg: 6 }), cyl(n, 16, 52, 28, { seg: 48, hseg: 4 })), 0, 0, 0.02));
  mesh("bigGem", "Big faceted crystal", n => n("mdebchunk", { style: "stone", size: 100, sdetail: 0, cuts: 22, depth: 0.32, rough: 0, seed: 6 }));
  // open ring that flares out: grass, water, a wave on the ground. V = 0 on the ground, U around
  mesh("flaredRing", "Flared ring (open crown)", n => fade(n, cyl(n, 100, 118, 34, { seg: 128, hseg: 6 }), 0, 0, 0.02));
  mesh("waterSwirl", "Water swirl (two rising bands)", n => { const S = (ua0, r0, r1, width, h, turns) => sweep(n, n("mcspiral", { turns, r0, r1, h, res: 64, dir: "ccw", ua0 }), RIB, { align: "center", width, segs: 200, wsegs: 4, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.4, ease: "out", roll: 62 });
    return fade(n, merge(n, S(-90, 120, 90, 52, 70, 1.15), S(90, 135, 100, 40, 40, 1.05), S(20, 90, 66, 34, 110, 1)), 0.12, 0.2, 0); });

  /* ======== effects: AF.refEffects, added to Ready effects ======== */
  const BL = "mesh:slashBlade";
  AF.refEffects = {
    bladeforest: { name: "Blade forest", dur: 1.6, cam: { yaw: 12, pitch: -13, dist: 640, tz: 90 }, layers: [
      { name: "Flash", tex: "tex:fourStar", life: 0.14, size: 480, s0: 0.5, pz: 60, bright: 2.2, c0: "#ffffff", c1: "#ff4aa0", fout: 0.7 },
      { name: "Shards", mesh: "mesh:bladeShard", tex: "tex:pinkBladeShade", cap: true, face1: true, blend: "alpha", delay: 0.6, count: 34, life: 0.75, lifeVar: 0.35, mscale: 0.42, sizeVar: 0.6, s1: 0.1, ease: "in", pz: 95, shape: "sphere", radius: 95, vel: "radial", speed: 330, speedVar: 0.6, drag: 1.2, grav: -420, rotRand: true, spin: 420, bright: 2, c0: "#ffffff", c1: "#ffc0e0", fout: 0.1 },
      { name: "Blades, first", mesh: "mesh:bladeBurst", delay: 0.04, tex: "tex:pinkBladeShade", cap: true, face1: true, blend: "alpha", tex2: "tex:bladeEdge", t2m: "add", t2b: 1.5, dis: "tex:shardBreak", life: 0.86, s0: 0.04, ease: "pop", bright: 1.35, c0: "#ffffff", c1: "#ffc8e6", d0: 0, d1: 1, dfrom: 0.55, dsoft: 0.05, dtail: 0.25, dax: "v", dtu: 2, dtv: 2, edge: 5, ce: "#ff9ad8", fout: 0 },
      { name: "Blades, second", mesh: "mesh:bladeBurst", yaw: 41, mscale: 0.86, delay: 0.08, tex: "tex:pinkBladeShade", cap: true, face1: true, blend: "alpha", tex2: "tex:bladeEdge", t2m: "add", t2b: 1.5, dis: "tex:shardBreak", life: 0.86, s0: 0.04, ease: "pop", bright: 1.35, c0: "#ffffff", c1: "#ffc8e6", d0: 0, d1: 1, dfrom: 0.55, dsoft: 0.05, dtail: 0.25, dax: "v", dtu: 2, dtv: 2, edge: 5, ce: "#ff9ad8", fout: 0 },
      { name: "Blades, third", mesh: "mesh:bladeBurst", yaw: 79, mscale: 0.7, delay: 0.12, tex: "tex:pinkBladeShade", cap: true, face1: true, blend: "alpha", tex2: "tex:bladeEdge", t2m: "add", t2b: 1.5, dis: "tex:shardBreak", life: 0.86, s0: 0.04, ease: "pop", bright: 1.35, c0: "#ffffff", c1: "#ffc8e6", d0: 0, d1: 1, dfrom: 0.55, dsoft: 0.05, dtail: 0.25, dax: "v", dtu: 2, dtv: 2, edge: 5, ce: "#ff9ad8", fout: 0 },
      { name: "Speed lines", tex: "tex:sparkStreak", delay: 0.04, count: 26, life: 0.28, lifeVar: 0.4, size: 12, stretch: 10, s1: 0.2, ease: "lin", pz: 20, vel: "cone", cone: 150, speed: 1300, speedVar: 0.5, drag: 3, align: "vel", bright: 8, c0: "#ffffff", c1: "#ff2a8a" },
      { name: "Petals of light", tex: "tex:sparkStreak", delay: 0.6, count: 40, life: 0.8, lifeVar: 0.4, size: 4, stretch: 4, s1: 0.1, ease: "lin", pz: 90, shape: "sphere", radius: 100, vel: "radial", speed: 260, speedVar: 0.6, drag: 1.5, grav: -100, align: "vel", bright: 7, c0: "#ffd0f0", c1: "#ff38c0" },
      { name: "Shock ring", tex: "tex:shockwave", delay: 0.05, life: 0.26, size: 470, s0: 0.15, s1: 1, pz: 5, align: "ground", bright: 0.7, c0: "#ffd0ec", c1: "#ff1f7a", fout: 0.85 },
      { name: "Cuts on the ground", tex: "tex:groundSlits", delay: 0.04, life: 1.35, size: 430, s0: 0.35, s1: 1, ease: "pop", pz: 4, align: "ground", bright: 1.8, c0: "#ffb0dc", c1: "#ff1468", fout: 0.5 },
      { name: "Dark mist", tex: "smokeAtlas", count: 20, life: 1.4, lifeVar: 0.2, size: 100, sizeVar: 0.4, s0: 0.4, s1: 1.4, pz: 14, shape: "ring", radius: 90, vel: "radial", flat: 1, speed: 190, speedVar: 0.5, drag: 2.4, rotRand: true, spin: 14, blend: "alpha", c0: "#6a1238", c1: "#1c0618", alpha: 0.32, fin: 0.12, fout: 0.65 },
      { name: "Dark ground", tex: "tex:darkSpikes", delay: 0.02, life: 1.55, size: 520, s0: 0.3, s1: 1, ease: "pop", pz: 2, align: "ground", blend: "alpha", c0: "#14020c", c1: "#14020c", alpha: 0.9, fout: 0.3 } ] },
    orbital: { name: "Orbital strike", dur: 2.4, cam: { yaw: 18, pitch: -9, dist: 1000, tz: 190 }, layers: [
      { name: "Beam", mesh: "mesh:beam", tex: "tex:waterRibbon", life: 0.62, pitch: 90, pz: 0, mscale: 1.25, tileU: 2, bright: 3.6, c0: "#e8fbff", c1: "#3aa8ff", fin: 0.06, fout: 0.35, panX: 6 },
      { name: "Beam glow", tex: "tex:softGlow", life: 0.6, size: 190, stretch: 5, pz: 330, bright: 1.6, c0: "#6ad0ff", c1: "#1a5cff", fin: 0.05, fout: 0.4 },
      { name: "Impact light", tex: "tex:softGlow", life: 0.62, size: 620, pz: 4, align: "ground", bright: 1.4, c0: "#7ad8ff", c1: "#2a6cff", fin: 0.1, fout: 0.4 },
      { name: "Dome", mesh: "mesh:dome", tex: "tex:perlin", dis: "tex:dissolveWisps", delay: 0.5, life: 0.55, mscale: 2.1, s0: 0.15, s1: 1, tileU: 2, bright: 2.2, duo: true, c0: "#ffe9a0", c1: "#ff9a24", c2: "#ff4a0a", cmix: 1.4, d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.25, dtail: 0, dtu: 3, dtv: 2, edge: 2.5, ce: "#ffb040", fin: 0.05, fout: 0.3, panY: 0.5, panX: 0.1 },
      { name: "Flash", tex: "tex:impactFlash", delay: 0.48, life: 0.16, size: 900, pz: 70, bright: 2.4, c0: "#ffffff", c1: "#ffa040", fout: 0.7 },
      { name: "Fire column", tex: "fireballBlast", delay: 0.56, count: 12, life: 1.35, lifeVar: 0.25, size: 230, sizeVar: 0.35, s0: 0.7, s1: 1.3, pz: 60, shape: "disc", radius: 70, vel: "cone", cone: 24, speed: 560, speedVar: 0.6, drag: 1.9, rotRand: true, spin: 16, blend: "alpha", bright: 2.2, fout: 0.6 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.52, count: 90, life: 1.2, lifeVar: 0.4, size: 7, stretch: 11, sizeVar: 0.5, s1: 0.15, ease: "lin", pz: 20, vel: "cone", cone: 110, speed: 1300, speedVar: 0.6, drag: 1.7, grav: -700, align: "vel", bright: 13, c0: "#ffdc90", c1: "#ff4a12" },
      { name: "Shock ring", tex: "tex:shockwave", delay: 0.5, life: 0.45, size: 800, s0: 0.1, s1: 1, pz: 4, align: "ground", bright: 1.6, c0: "#ffe0a0", c1: "#ff6a20", fout: 0.85 },
      { name: "Smoke", tex: "smokeAtlas", delay: 0.65, count: 30, life: 1.6, lifeVar: 0.25, size: 190, sizeVar: 0.4, s0: 0.4, s1: 1.4, pz: 40, shape: "disc", radius: 120, vel: "cone", cone: 90, speed: 260, speedVar: 0.6, drag: 2, rotRand: true, spin: 14, blend: "alpha", c0: "#84705f", c1: "#2c2828", alpha: 0.55, fin: 0.2, fout: 0.6 } ] },
    crystalwall: { name: "Crystal wall", dur: 2.4, cam: { yaw: 10, pitch: -9, dist: 900, tz: 140 }, layers: [
      { name: "Burst", tex: "tex:thinStar", delay: 0.04, life: 0.12, size: 780, pz: 130, bright: 2, c0: "#e8fbff", c1: "#4ab0ff", fout: 0.6 },
      { name: "Snow of light", tex: "tex:softGlow", count: 60, life: 2, lifeVar: 0.3, size: 7, sizeVar: 0.7, s1: 0.2, ease: "lin", pz: 120, shape: "sphere", radius: 170, vel: "radial", speed: 190, speedVar: 0.6, drag: 1.5, grav: -40, bright: 5, c0: "#ffffff", c1: "#5ac8ff", fin: 0.08 },
      { name: "Glints on the edges", tex: "tex:starGlint", delay: 0.5, count: 9, life: 0.9, lifeVar: 0.5, size: 70, sizeVar: 0.5, s0: 0.2, s1: 1, px: 50, pz: 170, shape: "sphere", radius: 120, bright: 2.4, c0: "#ffffff", c1: "#8ad8ff", fin: 0.5, fout: 0.5 },
      { name: "Shards", mesh: "mesh:iceShard", count: 24, life: 1.1, lifeVar: 0.3, mscale: 0.45, sizeVar: 0.7, s1: 0.2, ease: "in", pz: 40, vel: "cone", cone: 140, speed: 800, speedVar: 0.5, grav: -1300, rotRand: true, spin: 400, blend: "lit", c0: "#8fd0ff", c1: "#8fd0ff", fout: 0 },
      { name: "Shards of the end", mesh: "mesh:iceShard", delay: 2, count: 22, life: 0.38, lifeVar: 0.1, mscale: 0.5, sizeVar: 0.7, s1: 0.1, ease: "in", pz: 90, shape: "sphere", radius: 110, vel: "radial", speed: 420, speedVar: 0.5, grav: -900, rotRand: true, spin: 400, blend: "lit", c0: "#8fd0ff", c1: "#5aa8f0", fout: 0 },
      { name: "Light inside", mesh: "mesh:crystalRampart", tex: "tex:iceGlow", delay: 0.02, life: 2, mscale: 1.012, s0: 0.05, s1: 1, ease: "pop", face1: true, bright: 0.6, c0: "#8af0ff", c1: "#2a80ff", fout: 0.3, panU: 0.08 },
      { name: "Painted facets", mesh: "mesh:crystalRampart", tex: "tex:iceFacets", delay: 0.02, life: 2, mscale: 1.006, s0: 0.05, s1: 1, ease: "pop", cap: true, face1: true, blend: "alpha", bright: 1.15, tex2: "tex:iceDepths", t2m: "mul", t2s: 0.85, t2b: 2, fout: 0 },
      { name: "Crystals", mesh: "mesh:crystalRampart", delay: 0.02, life: 2, s0: 0.05, s1: 1, ease: "pop", blend: "lit", c0: "#2a70b8", c1: "#2a70b8", fout: 0 },
      { name: "Crystals breaking", mesh: "mesh:crystalRampart", tex: "tex:iceFacets", dis: "tex:voronoi", tex2: "tex:iceDepths", t2m: "mul", t2s: 0.85, t2b: 2, delay: 2.02, life: 0.36, s0: 1, s1: 1.04, cap: true, face1: true, blend: "alpha", bright: 1.15, d0: 0.05, d1: 1, dfrom: 0, dsoft: 0.06, dtail: 0, dtu: 1, dtv: 1, edge: 5, ce: "#8ae8ff", fout: 0.1 },
      { name: "Cold breath", tex: "coldPuffs", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.3, dtail: 0, count: 26, life: 1, lifeVar: 0.3, size: 120, sizeVar: 0.45, stretch: 0.7, s0: 0.3, s1: 1.5, pz: 24, shape: "ring", radius: 130, vel: "radial", flat: 1, speed: 760, speedVar: 0.4, drag: 3.6, blend: "alpha", c0: "#d8f8ff", c1: "#3a78c0", alpha: 0.4, fin: 0.06, fout: 0.7 },
      { name: "Glow behind", tex: "tex:softGlow", life: 2.2, size: 800, px: -90, pz: 130, bright: 0.3, c0: "#4aa8ff", c1: "#1a3cff", fin: 0.05, fout: 0.4 },
      { name: "Ferns of frost", tex: "tex:frostFerns", life: 2.35, size: 700, s0: 0.12, s1: 1, pz: 4, align: "ground", bright: 0.6, c0: "#d8f4ff", c1: "#6ab8ff", fout: 0.25 },
      { name: "Sheet of frost", tex: "tex:frostSheet", life: 2.35, size: 700, s0: 0.12, s1: 1, rot: 40, pz: 3, align: "ground", blend: "alpha", alpha: 0.85, fout: 0.2 },
      { name: "Light on the ground", tex: "tex:softGlow", life: 1.2, size: 800, pz: 2, align: "ground", bright: 0.5, c0: "#6ac8ff", c1: "#1a4cff", fin: 0.03, fout: 0.8 },
      { name: "Dark ground", tex: "tex:softGlow", life: 2.4, size: 800, pz: 1, align: "ground", blend: "alpha", c0: "#020814", c1: "#020814", alpha: 0.9, fin: 0.05, fout: 0.2 } ] },
    comet: { name: "Crystal comet", dur: 2, loop: true, cam: { yaw: -66, pitch: -8, dist: 560, tz: 105, tx: -60 }, layers: [
      { name: "Crystal", mesh: "mesh:bigGem", spawn: "loop", rate: 0.5, life: 2, mscale: 0.8, px: 90, pz: 110, spin: 180, blend: "lit", c0: "#8a4cff", c1: "#8a4cff", fout: 0 },
      { name: "Crystal light", mesh: "mesh:bigGem", tex: "tex:perlin", spawn: "loop", rate: 0.5, life: 2, mscale: 0.82, px: 90, pz: 110, spin: 180, bright: 0.8, duo: true, c0: "#ff9af0", c1: "#ff9af0", c2: "#5a1cff", cmix: 1.4, fout: 0, panX: 0.15, panY: 0.1 },
      { name: "Fire tail", mesh: "mesh:cometCards", tex: "tex:cometTail", spawn: "loop", dis: "tex:dissolveWisps", rate: 3, life: 1, px: 60, pz: 110, bright: 0.95, duo: true, c0: "#ffd0ff", c1: "#ff7ae8", c2: "#5a10ff", cmix: 1.3, roll: 0, d0: 0.1, d1: 0.7, dfrom: 0, dsoft: 0.25, dtail: 0.5, dtu: 1, edge: 1.5, ce: "#ff9af0", s0: 0.9, s1: 1.15, fin: 0.35, fout: 0.45, dst: "tex:perlin", dsU: 0.04, dsV: 0.06, dsX: -1.4, dsT: 2, dpX: -1.1 },
      { name: "Blue tail", mesh: "mesh:cometCards", tex: "tex:cometTail", spawn: "loop", rate: 2, life: 1, mscale: 1.25, px: 60, pz: 110, roll: 45, bright: 0.7, duo: true, c0: "#8a9cff", c1: "#6a5cff", c2: "#1a0c9c", cmix: 1.2, fin: 0.5, fout: 0.5, dst: "tex:perlin", dsU: 0.03, dsV: 0.07, dsX: -0.9, dsT: 1 },
      { name: "Pieces", mesh: "mesh:iceShard", spawn: "loop", rate: 14, life: 0.9, lifeVar: 0.3, mscale: 0.22, sizeVar: 0.6, s1: 0.1, ease: "in", px: 60, pz: 110, yaw: 0, shape: "sphere", radius: 34, vel: "radial", speed: 60, rotRand: true, spin: 300, blend: "lit", c0: "#ff8af0", c1: "#a060ff", fout: 0 },
      { name: "Stars", tex: "tex:starGlint", spawn: "loop", rate: 16, life: 0.7, lifeVar: 0.4, size: 34, sizeVar: 0.6, s0: 0.2, s1: 0.1, px: 20, pz: 110, shape: "sphere", radius: 80, bright: 4, c0: "#ffffff", c1: "#c06aff", fin: 0.4, fout: 0.4 },
      { name: "Glow", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 420, px: 70, pz: 110, bright: 0.2, c0: "#c04aff", c1: "#c04aff", fin: 0.5, fout: 0.5 } ] },
    soulwisps: { name: "Soul wisps", dur: 2.4, loop: true, cam: { dist: 600, tz: 110, pitch: -10 }, layers: [
      { name: "Souls", tex: "soulGhost", spawn: "loop", rate: 1.6667, life: 2.4, size: 68, sizeVar: 0.12, stretch: 2, s0: 0.35, s1: 0.8, ease: "out", pz: 10, shape: "ring", radius: 88, vel: "cone", cone: 14, speed: 95, speedVar: 0.15, orbit: 78, turb: 16, align: "vel", sub: "fps", blend: "alpha", bright: 1.5, c0: "#ffffff", c1: "#b0ffe8", fin: 0.18, fout: 0.3 },
      { name: "Little souls", tex: "tex:wispTail", spawn: "loop", rate: 6, life: 1.7, lifeVar: 0.25, size: 13, sizeVar: 0.4, stretch: 2.6, pz: 4, shape: "disc", radius: 120, vel: "cone", cone: 20, speed: 130, speedVar: 0.4, orbit: 130, turb: 22, align: "vel", bright: 3.4, c0: "#c8ffe8", c1: "#0ab88a", fin: 0.2, fout: 0.4 },
      { name: "Breath of the well", mesh: "mesh:flaredRing", tex: "tex:bladesUp", dis: "tex:fireTongues", spawn: "loop", rate: 1, life: 2.4, mscale: 1.32, spin: 40, tileU: 2, bright: 0.75, duo: true, c0: "#7affd0", c1: "#7affd0", c2: "#067a5c", cmix: 1.2, d0: 0.3, d1: 0.3, dfrom: 0, dsoft: 0.5, dtail: 0, dtu: 4, edge: 0, fin: 0.5, fout: 0.5, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.12, dsY: 0.7, dpY: 0.8 },
      { name: "Mist", tex: "smokeAtlas", spawn: "loop", rate: 9, life: 2.2, lifeVar: 0.2, size: 90, sizeVar: 0.4, s0: 0.5, s1: 1.4, pz: 14, shape: "ring", radius: 130, vel: "radial", flat: 1, speed: 30, rotRand: true, spin: 12, blend: "alpha", c0: "#14705c", c1: "#062c2a", alpha: 0.26, fin: 0.35, fout: 0.5 },
      { name: "Tears turning", tex: "tex:soulTears", spawn: "loop", rate: 0.41667, life: 2.4, fin: 0, fout: 0, align: "ground", size: 330, pz: 5, spin: -18.75, bright: 0.9, c0: "#6affd0", c1: "#6affd0" },
      { name: "Drawn into the well", tex: "tex:spiralArms", spawn: "loop", rate: 0.41667, life: 2.4, fin: 0, fout: 0, align: "ground", size: 190, pz: 4, uvm: "polar", msk: "tex:armsMask", ptw: 0.7, panX: 0.12, panY: 0.2, bright: 0.35, c0: "#2ae0b0", c1: "#2ae0b0" },
      { name: "Well", tex: "tex:soulWell", spawn: "loop", rate: 0.41667, life: 2.4, fin: 0, fout: 0, align: "ground", size: 330, pz: 3, blend: "alpha", bright: 1.05 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2.4, size: 560, pz: 1, align: "ground", bright: 0.3, c0: "#1ce0a0", c1: "#1ce0a0", fin: 0.5, fout: 0.5 } ] },
    thornring: { name: "Thorn ring", dur: 2.8, loop: true, cam: { dist: 640, tz: 45, pitch: -20 }, layers: [
      { name: "Tips lighting up", mesh: "mesh:thornTips", tex: "tex:plainWhite", dis: "tex:dissolveWisps", delay: 0.15, life: 0.6, bright: 0.6, c0: "#8cff3a", c1: "#8cff3a", d0: 1, d1: 0, dfrom: 0, dsoft: 0.1, dtail: 1, fout: 0 },
      { name: "Tips", mesh: "mesh:thornTips", tex: "tex:plainWhite", delay: 0.75, life: 1.4, bright: 0.6, tex2: "tex:perlin", t2m: "mul", t2s: 0.7, t2b: 2.2, t2V: 2, t2Y: 0.5, c0: "#8cff3a", c1: "#4ad020", fout: 0.3 },
      { name: "Thorns growing", mesh: "mesh:thornCrown", tex: "tex:thornShade", delay: 0.15, life: 0.6, blend: "alpha", tex2: "tex:thornCracks", t2m: "add", t2b: 2, t2U: 3, bright: 0.62, dis: "tex:dissolveWisps", d0: 1, d1: 0, dfrom: 0, dsoft: 0.1, dtail: 1, dtu: 1, face1: true, cap: true, edge: 4, ce: "#7aff2a", fout: 0 },
      { name: "Thorns", mesh: "mesh:thornCrown", tex: "tex:thornShade", dis: "tex:dissolveWisps", delay: 0.75, life: 1.75, blend: "alpha", tex2: "tex:thornCracks", t2m: "add", t2b: 2, t2U: 3, bright: 0.62, cap: true, face1: true, d0: 0, d1: 1, dfrom: 0.68, dsoft: 0.08, dtail: 0.55, dtu: 3, dtv: 1, edge: 5, ce: "#7aff2a", fout: 0 },
      { name: "Vines", mesh: "mesh:vineRing", tex: "tex:thornShade", dis: "tex:dissolveWisps", life: 0.5, blend: "alpha", tex2: "tex:thornCracks", t2m: "add", t2b: 2.6, t2U: 12, t2V: 1, bright: 0.6, cap: true, face1: true, d0: 1, d1: 0, dfrom: 0, dsoft: 0.05, dtail: 0.85, dtu: 6, edge: 5, ce: "#7aff2a", fout: 0 },
      { name: "Vines staying", mesh: "mesh:vineRing", tex: "tex:thornShade", dis: "tex:dissolveWisps", delay: 0.5, life: 2.1, blend: "alpha", tex2: "tex:thornCracks", t2m: "add", t2b: 2.6, t2U: 12, t2V: 1, bright: 0.6, cap: true, face1: true, d0: 0, d1: 1, dfrom: 0.75, dsoft: 0.1, dtail: 0, dtu: 8, edge: 4, ce: "#7aff2a", fout: 0 },
      { name: "Pollen", tex: "tex:softGlow", spawn: "rate", rate: 26, emit: 1.6, delay: 0.3, life: 0.85, lifeVar: 0.2, size: 5, sizeVar: 0.6, s1: 0, ease: "lin", pz: 5, shape: "ring", radius: 178, vel: "cone", cone: 40, speed: 75, speedVar: 0.5, turb: 18, bright: 8, c0: "#f0ffa0", c1: "#4aff2a", fin: 0.2 },
      { name: "Dirt", tex: "tex:softGlow", delay: 0.12, spawn: "rate", rate: 90, emit: 0.55, life: 0.5, lifeVar: 0.3, size: 7, sizeVar: 0.6, s1: 0.3, ease: "lin", pz: 4, shape: "ring", radius: 178, vel: "cone", cone: 70, speed: 210, speedVar: 0.5, grav: -800, blend: "alpha", c0: "#3a2a18", c1: "#1c140c", fout: 0.3 },
      { name: "Roots on the ground", tex: "tex:rootGround", life: 2.75, size: 560, s0: 0.75, s1: 1, ease: "pop", pz: 3, align: "ground", blend: "alpha", bright: 1.1, tex2: "tex:perlin", t2m: "mul", t2s: 0.5, t2b: 2.1, t2X: 0.15, t2Y: 0.2, fin: 0.08, fout: 0.2 },
      { name: "Light on the ground", tex: "tex:softGlow", msk: "tex:armsMask", life: 2.7, size: 620, pz: 1, align: "ground", bright: 0.14, c0: "#4ae020", c1: "#4ae020", fin: 0.15, fout: 0.3 } ] },
    waterswirl: { name: "Water swirl", dur: 2, loop: true, cam: { dist: 560, tz: 55, pitch: -16 }, layers: [
      { name: "Water", mesh: "mesh:waterSwirl", tex: "tex:waterRibbon", spawn: "loop", rate: 1, life: 2, spin: 180, tileU: 2, bright: 0.85, duo: true, c0: "#c8f8ff", c1: "#c8f8ff", c2: "#0a50e0", cmix: 1.1, fin: 0.5, fout: 0.5, panX: -0.5, tex2: "tex:waterLight", t2m: "add", t2b: 0.5, t2X: -0.35, t2U: 2, dst: "tex:perlin", dsU: 0.03, dsV: 0.03, dsX: 0.2, dsY: 0.15 },
      { name: "Pool", tex: "tex:ripples", spawn: "loop", rate: 1.5, life: 1.3, size: 420, s0: 0.35, s1: 1, ease: "lin", pz: 2, align: "ground", bright: 0.45, c0: "#6ae0ff", c1: "#1a6cff", fin: 0.25, fout: 0.5, tex2: "tex:waterLight", t2m: "add", t2b: 0.5, msk: "tex:softGlow", dst: "tex:perlin", dsU: 0.03, dsV: 0.03, dsX: 0.1, dsY: 0.15 },
      { name: "Bubbles", tex: "tex:bubble", spawn: "loop", rate: 14, life: 1.5, lifeVar: 0.3, size: 14, sizeVar: 0.6, s0: 0.4, s1: 1, pz: 5, shape: "ring", radius: 95, vel: "cone", cone: 20, speed: 95, speedVar: 0.5, orbit: 110, turb: 8, bright: 2.4, c0: "#d8f8ff", c1: "#5ac0ff", fin: 0.15, fout: 0.15 },
      { name: "Drops", tex: "tex:softGlow", spawn: "loop", rate: 40, life: 0.8, lifeVar: 0.4, size: 5, sizeVar: 0.6, s1: 0.2, ease: "lin", pz: 25, shape: "ring", radius: 120, vel: "cone", cone: 60, speed: 170, speedVar: 0.5, grav: -380, orbit: 140, bright: 6, c0: "#ffffff", c1: "#3aa0ff" },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 540, pz: 1, align: "ground", bright: 0.45, c0: "#2a9cff", c1: "#2a9cff", fin: 0.5, fout: 0.5 } ] },
    thundercleave: { name: "Thunder cleave", dur: 1.3, cam: { yaw: 14, pitch: -11, dist: 680, tz: 110 }, layers: [
      { name: "Edge", mesh: "mesh:cleaveArc", tex: "tex:cleaveBlade", dis: "tex:dissolveWisps", life: 0.3, mscale: 1.6, s1: 1.03, py: 150, pz: 8, roll: 90, yaw: 120, pitch: 60, sweep: true, bright: 1.15, duo: true, c0: "#ffffff", c1: "#e0d0ff", c2: "#6a1cff", cmix: 1.3, d1: 0.8, dfrom: 0.5, dsoft: 0.15, dtail: 0.5, dtu: 2, edge: 0, fout: 0.2 },
      { name: "Violet afterglow", mesh: "mesh:cleaveArc", tex: "tex:cleaveBlade", dis: "tex:electric", delay: 0.1, life: 0.6, mscale: 1.58, s1: 1.06, ease: "lin", py: 150, pz: 8, roll: 90, yaw: 120, pitch: 60, bright: 1.7, duo: true, c0: "#a87aff", c1: "#6a2cff", c2: "#2a08a0", cmix: 1.2, d0: 0, d1: 1, dfrom: 0, dsoft: 0.1, dtail: 0.35, dtu: 2, edge: 3, ce: "#b89aff", fin: 0.1, fout: 0.1 },
      { name: "Dark behind the blade", mesh: "mesh:cleaveArc", tex: "tex:cleaveBlade", dis: "tex:dissolveWisps", delay: 0.08, life: 0.5, mscale: 1.7, py: 150, pz: 8, roll: 90, yaw: 120, pitch: 60, blend: "alpha", alpha: 0.8, c0: "#0c0430", c1: "#0c0430", d0: 0, d1: 1, dfrom: 0.2, dsoft: 0.3, dtail: 0.4, dtu: 2, fin: 0.2, fout: 0.2 },
      { name: "Hit, thin bolts", tex: "boltStar", delay: 0.12, life: 0.16, size: 520, s0: 0.8, s1: 1.05, pz: 60, step: true, bright: 1.8, duo: true, c0: "#ffffff", c1: "#b8a0ff", c2: "#5a18ff", cmix: 1.5, fout: 0.25 },
      { name: "Warm heart", tex: "tex:softGlow", delay: 0.12, life: 0.09, size: 190, pz: 40, bright: 1.8, c0: "#ffa850", c1: "#ff6a3a", fout: 0.4 },
      { name: "Violet light", tex: "tex:softGlow", delay: 0.12, life: 0.35, size: 520, pz: 50, bright: 0.8, c0: "#8a5aff", c1: "#4a1cff", fout: 0.85 },
      { name: "Late bolts", tex: "boltStar", delay: 0.34, count: 2, life: 0.12, lifeVar: 0.3, size: 260, sizeVar: 0.3, pz: 45, shape: "ring", radius: 60, rotRand: true, sub: "rand", bright: 1.5, duo: true, c0: "#e8e0ff", c1: "#8a6aff", c2: "#4a10e0", cmix: 1.4, fout: 0.5 },
      { name: "Sparks", tex: "tex:sparkStreak", count: 46, delay: 0.12, life: 0.7, lifeVar: 0.45, size: 5, stretch: 11, s1: 0.1, ease: "lin", pz: 15, vel: "cone", cone: 150, speed: 950, speedVar: 0.6, drag: 2.2, grav: -1000, align: "vel", bright: 11, c0: "#ffe8c8", c1: "#7a4aff" },
      { name: "Stones", mesh: "mesh:rockChunk", delay: 0.12, count: 12, life: 0.85, lifeVar: 0.25, mscale: 0.22, sizeVar: 0.7, s1: 0.4, ease: "in", vel: "cone", cone: 100, speed: 520, speedVar: 0.5, grav: -1500, rotRand: true, spin: 420, blend: "lit", c0: "#4a4858", c1: "#4a4858", fout: 0 },
      { name: "Dust along the cut", tex: "coldPuffs", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.3, dtail: 0, delay: 0.13, count: 14, life: 0.85, lifeVar: 0.3, size: 75, sizeVar: 0.45, stretch: 0.8, s0: 0.35, s1: 1.5, pz: 18, shape: "ring", radius: 60, vel: "radial", flat: 0.9, speed: 420, speedVar: 0.5, drag: 3.4, grav: 50, blend: "alpha", bright: 0.8, c0: "#dca8e8", c1: "#7a5a98", alpha: 0.5, fin: 0.1, fout: 0.65 },
      { name: "Crawl on the ground", tex: "boltCrawl", delay: 0.12, life: 0.5, size: 460, s0: 0.5, s1: 1, pz: 5, align: "ground", step: true, bright: 1.4, duo: true, c0: "#e8e0ff", c1: "#8a6aff", c2: "#3a10e0", cmix: 1.5, fout: 0.7 },
      { name: "Cut in the ground", tex: "tex:cutCrack", delay: 0.12, life: 1.15, size: 560, s0: 0.6, s1: 1, ease: "pop", rot: 30, pz: 4, align: "ground", bright: 2.2, duo: true, c0: "#e0d4ff", c1: "#7a3cff", c2: "#3408c8", cmix: 1.2, fout: 0.8, tex2: "tex:perlin", t2m: "mul", t2s: 0.7, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.2, t2Y: 0.3 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.12, life: 0.5, size: 700, pz: 3, align: "ground", bright: 0.6, c0: "#8a6aff", c1: "#3a1cff", fout: 0.95 },
      { name: "Dark ground", tex: "tex:softGlow", delay: 0.05, life: 1.25, size: 640, pz: 1, align: "ground", blend: "alpha", c0: "#030208", c1: "#030208", alpha: 0.9, fin: 0.1, fout: 0.3 } ] },
    starblessing: { name: "Star blessing", dur: 2.8, loop: true, cam: { dist: 640, tz: 135, pitch: -9 }, layers: [
      { name: "Star landing", tex: "tex:fourStar", delay: 1.14, life: 0.5, size: 560, s0: 0.8, s1: 0.5, pz: 95, bright: 2.4, c0: "#ffffff", c1: "#7a8cff", fout: 0.8 },
      { name: "Star coming down", tex: "tex:fourStar", delay: 0.55, life: 0.62, size: 420, s0: 0.35, s1: 1, ease: "lin", pz: 420, vel: "cone", cone: 0, speed: -130, speedVar: 0, grav: -1290, bright: 2.6, c0: "#c8e0ff", c1: "#ffffff", fin: 0.2, fout: 0 },
      { name: "Tail of the star", tex: "tex:softGlow", delay: 0.55, life: 0.62, size: 46, stretch: 6, s0: 0.3, s1: 1, ease: "in", bottom: true, pz: 415, vel: "cone", cone: 0, speed: -130, speedVar: 0, grav: -1290, bright: 1.6, c0: "#8ab0ff", c1: "#b8a0ff", fin: 0.2, fout: 0 },
      { name: "Big Dipper, drawn", tex: "tex:bigDipper", life: 0.75, size: 235, px: 60, py: -170, pz: 225, bright: 2.3, c0: "#b8dcff", c1: "#b8dcff", dis: "tex:drawOrder", d0: 1, d1: 0, dfrom: 0, dsoft: 0.06, dtail: 0, edge: 6, ce: "#c8e8ff", fout: 0 },
      { name: "Big Dipper", tex: "tex:bigDipper", delay: 0.75, life: 1.6, size: 235, s1: 1.03, ease: "lin", px: 60, py: -170, pz: 225, bright: 2.3, c0: "#b8dcff", c1: "#7a7cff", fout: 0.4 },
      { name: "Cassiopeia, drawn", tex: "tex:cassiopeia", delay: 0.2, life: 0.65, size: 195, px: 60, py: 180, pz: 215, bright: 2.3, c0: "#b8dcff", c1: "#b8dcff", dis: "tex:drawOrder", d0: 1, d1: 0, dfrom: 0, dsoft: 0.06, dtail: 0, edge: 6, ce: "#c8e8ff", fout: 0 },
      { name: "Cassiopeia", tex: "tex:cassiopeia", delay: 0.85, life: 1.55, size: 195, s1: 1.03, ease: "lin", px: 60, py: 180, pz: 215, bright: 2.3, c0: "#b8dcff", c1: "#7a7cff", fout: 0.4 },
      { name: "Cone of light", mesh: "mesh:skyCone", tex: "tex:coneVeil", delay: 0.35, life: 2, tileU: 1, panX: 0.05, bright: 0.75, duo: true, c0: "#8ac8ff", c1: "#9a7aff", c2: "#5a2ae0", cmix: 1.4, rim: true, rpow: 1.1, rmin: 1, cr: "#000000", fin: 0.25, fout: 0.45 },
      { name: "Star dust", tex: "tex:starGlint", spawn: "rate", delay: 1.16, emit: 0.7, rate: 34, life: 0.9, lifeVar: 0.3, size: 24, sizeVar: 0.6, s0: 0.9, s1: 0.1, ease: "lin", pz: 20, shape: "disc", radius: 120, vel: "cone", cone: 30, speed: 130, speedVar: 0.5, drag: 0.8, bright: 3.4, c0: "#ffffff", c1: "#8a6aff", fout: 0.4 },
      { name: "Wave of stars", tex: "tex:starRing", delay: 1.17, life: 0.6, size: 600, s0: 0.1, s1: 1, pz: 6, align: "ground", bright: 1, c0: "#d8e8ff", c1: "#5a4cff", fout: 0.85 },
      { name: "Map of the sky", tex: "tex:starMap", life: 2.75, size: 380, s0: 0.85, s1: 1, ease: "pop", pz: 4, align: "ground", spin: 12, bright: 1.1, c0: "#7ab0ff", c1: "#8a7aff", fin: 0.15, fout: 0.25 },
      { name: "Night on the ground", tex: "tex:softGlow", life: 2.75, size: 560, pz: 2, align: "ground", blend: "alpha", c0: "#040620", c1: "#040620", alpha: 0.9, fin: 0.15, fout: 0.25 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 1.14, life: 1.2, size: 620, pz: 3, align: "ground", bright: 0.5, c0: "#7a9cff", c1: "#5a3cff", fin: 0.05, fout: 0.8 } ] },
    goldencleave: { name: "Golden cleave", dur: 1.2, cam: { yaw: 14, pitch: -24, dist: 640, tz: 60 }, layers: [
      { name: "Flaming blade", mesh: BL, tex: "tex:flameSlash", dis: "tex:dissolveWisps", life: 0.55, mscale: 1.4, s1: 1.05, pz: 20, roll: -35, yaw: -84, sweep: true, tileU: 0.8, bright: 2.6, duo: true, c0: "#fff6c8", c1: "#ffc83a", c2: "#e02a00", cmix: 1.4, d0: 0.1, d1: 0.9, dfrom: 0.3, dsoft: 0.15, dtail: 0.4, dtu: 2, edge: 1, ce: "#ffd060", fout: 0.15 },
      { name: "Embers of the blade", mesh: BL, tex: "tex:flameSlash", dis: "tex:dissolveWisps", delay: 0.1, life: 0.8, mscale: 1.41, s1: 1.1, ease: "lin", pz: 20, roll: -35, yaw: -84, bright: 2.2, duo: true, c0: "#ffb82a", c1: "#ff5a0a", c2: "#8a0c00", cmix: 1.4, d0: 0.15, d1: 1, dfrom: 0, dsoft: 0.08, dtail: 0.45, dtu: 2, edge: 4, ce: "#ffe08a", fin: 0.12, fout: 0.1 },
      { name: "Thin edge", mesh: BL, tex: "tex:slashTrail", life: 0.38, mscale: 1.48, pz: 17, roll: -35, yaw: -84, sweep: true, bright: 3, c0: "#ffffff", c1: "#ffd050", fout: 0.2 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.06, count: 60, life: 0.8, lifeVar: 0.5, size: 5, stretch: 9, s1: 0.1, ease: "lin", pz: 70, shape: "ring", radius: 170, vel: "radial", speed: 420, speedVar: 0.6, drag: 2.4, grav: -300, align: "vel", bright: 12, c0: "#fff0b0", c1: "#ff7a10" },
      { name: "Light on the ground", tex: "tex:softGlow", life: 0.7, size: 900, pz: 1, align: "ground", bright: 0.25, c0: "#ffc040", c1: "#ff5a10", fout: 0.9 } ] }
  };
})();
