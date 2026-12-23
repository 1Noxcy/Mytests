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
      { name: "Blades rising", mesh: "mesh:bladeRing", tex: "tex:slashTrail", dis: "tex:dissolveWisps", delay: 0.08, life: 0.5, sweep: true, tileU: 1, bright: 6, duo: true, c0: "#ffffff", c1: "#ff8ad8", c2: "#ff1470", cmix: 1.2, d1: 0.6, dfrom: 0.5, dsoft: 0.2, dtail: 0.4, dtu: 2, edge: 0, fout: 0.2 },
      { name: "Blades staying", mesh: "mesh:bladeRing", tex: "tex:slashSmear", dis: "tex:dissolveWisps", delay: 0.22, life: 1.15, s1: 1.04, ease: "lin", bright: 3.4, duo: true, c0: "#ff5cc0", c1: "#ff1f7a", c2: "#6a0038", cmix: 1.3, d0: 0.1, d1: 1, dfrom: 0.35, dsoft: 0.08, dtail: 0.35, dtu: 2, edge: 3, ce: "#ff9ade", fin: 0.08, fout: 0.1 },
      { name: "Cuts on the ground", tex: "tex:groundSlits", life: 1.3, size: 430, s0: 0.35, s1: 1, pz: 2, align: "ground", bright: 2.6, c0: "#ffd0ec", c1: "#ff1468", fout: 0.45, tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.1, t2U: 2, t2V: 2, t2X: 0.1, t2Y: 0.2 },
      { name: "Flash", tex: "tex:crossFlash", life: 0.15, size: 420, s0: 0.6, pz: 50, bright: 2, c0: "#ffffff", c1: "#ff4aa0", fout: 0.7 },
      { name: "Petals of light", tex: "tex:sparkStreak", delay: 0.1, count: 46, life: 1.1, lifeVar: 0.4, size: 4, stretch: 5, s1: 0.1, ease: "lin", pz: 8, shape: "ring", radius: 130, vel: "cone", cone: 60, speed: 300, speedVar: 0.6, drag: 1.5, grav: -60, align: "vel", bright: 9, c0: "#ffc070", c1: "#ff2070" },
      { name: "Dark mist", tex: "smokeAtlas", count: 26, life: 1.5, lifeVar: 0.25, size: 110, sizeVar: 0.4, s0: 0.4, s1: 1.4, pz: 14, shape: "ring", radius: 90, vel: "radial", flat: 1, speed: 190, speedVar: 0.5, drag: 2.4, rotRand: true, spin: 14, blend: "alpha", c0: "#7a1840", c1: "#2a0a24", alpha: 0.3, fin: 0.12, fout: 0.65 } ] },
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
    crystalwall: { name: "Crystal wall", dur: 2.4, cam: { yaw: 10, pitch: -7, dist: 860, tz: 150 }, layers: [
      { name: "Crystals growing", mesh: "mesh:crystalFan", life: 0.3, s0: 0.05, s1: 1, ease: "out", blend: "lit", c0: "#4a9cf0", c1: "#3f8ee8", fout: 0 },
      { name: "Crystals", mesh: "mesh:crystalFan", delay: 0.3, life: 1.6, blend: "lit", c0: "#3f8ee8", c1: "#3f8ee8", fout: 0 },
      { name: "Crystals sinking", mesh: "mesh:crystalFan", delay: 1.9, life: 0.35, s0: 1, s1: 0, ease: "in", blend: "lit", c0: "#3f8ee8", c1: "#2f6ed0", fout: 0 },
      { name: "Light inside", mesh: "mesh:crystalFan", tex: "tex:perlin", dis: "tex:dissolveWisps", delay: 0.28, life: 1.6, mscale: 1.015, tileU: 0.25, bright: 1.3, duo: true, c0: "#9ae4ff", c1: "#3a8cff", c2: "#0a2aa0", cmix: 1.2, d0: 0, d1: 1, dfrom: 0.1, dsoft: 0.3, dtail: 0, dtu: 0.3, dtv: 0.3, edge: 0.8, ce: "#bff0ff", fin: 0.05, fout: 0.2, panY: 0.12, panX: 0.05, tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.2, t2U: 0.5, t2V: 0.5, t2Y: -0.15 },
      { name: "Burst", tex: "tex:impactFlash", life: 0.18, size: 760, pz: 110, bright: 2.4, c0: "#ffffff", c1: "#4ab0ff", fout: 0.7 },
      { name: "Glow behind", tex: "tex:softGlow", life: 1.8, size: 820, px: -60, pz: 130, bright: 0.35, c0: "#5ab8ff", c1: "#1a3cff", fin: 0.08, fout: 0.6 },
      { name: "Snow of light", tex: "tex:softGlow", count: 90, life: 2, lifeVar: 0.3, size: 8, sizeVar: 0.7, s1: 0.2, ease: "lin", pz: 120, shape: "sphere", radius: 170, vel: "radial", speed: 160, speedVar: 0.6, drag: 1.5, grav: -30, bright: 5, c0: "#ffffff", c1: "#5ac8ff", fin: 0.08 },
      { name: "Shards", mesh: "mesh:iceShard", count: 26, life: 1.2, lifeVar: 0.3, mscale: 0.45, sizeVar: 0.6, s1: 0.2, ease: "in", pz: 40, vel: "cone", cone: 140, speed: 760, speedVar: 0.5, grav: -1200, rotRand: true, spin: 400, blend: "lit", c0: "#8fd0ff", c1: "#8fd0ff", fout: 0 },
      { name: "Cold mist", tex: "smokeAtlas", count: 34, life: 1.9, lifeVar: 0.25, size: 130, sizeVar: 0.4, s0: 0.35, s1: 1.6, pz: 18, shape: "disc", radius: 110, vel: "radial", flat: 1, speed: 420, speedVar: 0.4, drag: 2.6, rotRand: true, spin: 14, blend: "alpha", c0: "#8fc4ec", c1: "#3f6aa8", alpha: 0.2, fin: 0.1, fout: 0.7 },
      { name: "Light on the ground", tex: "tex:softGlow", life: 1.9, size: 860, pz: 1, align: "ground", bright: 0.5, c0: "#6ac8ff", c1: "#1a4cff", fin: 0.05, fout: 0.7 } ] },
    comet: { name: "Crystal comet", dur: 2, loop: true, cam: { yaw: -66, pitch: -8, dist: 560, tz: 105, tx: -60 }, layers: [
      { name: "Crystal", mesh: "mesh:bigGem", spawn: "loop", rate: 0.5, life: 2, mscale: 0.8, px: 90, pz: 110, spin: 180, blend: "lit", c0: "#8a4cff", c1: "#8a4cff", fout: 0 },
      { name: "Crystal light", mesh: "mesh:bigGem", tex: "tex:perlin", spawn: "loop", rate: 0.5, life: 2, mscale: 0.82, px: 90, pz: 110, spin: 180, bright: 0.8, duo: true, c0: "#ff9af0", c1: "#ff9af0", c2: "#5a1cff", cmix: 1.4, fout: 0, panX: 0.15, panY: 0.1 },
      { name: "Fire tail", mesh: "mesh:cometCards", tex: "tex:cometTail", spawn: "loop", dis: "tex:dissolveWisps", rate: 3, life: 1, px: 60, pz: 110, bright: 0.95, duo: true, c0: "#ffd0ff", c1: "#ff7ae8", c2: "#5a10ff", cmix: 1.3, roll: 0, d0: 0.1, d1: 0.7, dfrom: 0, dsoft: 0.25, dtail: 0.5, dtu: 1, edge: 1.5, ce: "#ff9af0", s0: 0.9, s1: 1.15, fin: 0.35, fout: 0.45, dst: "tex:perlin", dsU: 0.04, dsV: 0.06, dsX: -1.4, dsT: 2, dpX: -1.1 },
      { name: "Blue tail", mesh: "mesh:cometCards", tex: "tex:cometTail", spawn: "loop", rate: 2, life: 1, mscale: 1.25, px: 60, pz: 110, roll: 45, bright: 0.7, duo: true, c0: "#8a9cff", c1: "#6a5cff", c2: "#1a0c9c", cmix: 1.2, fin: 0.5, fout: 0.5, dst: "tex:perlin", dsU: 0.03, dsV: 0.07, dsX: -0.9, dsT: 1 },
      { name: "Pieces", mesh: "mesh:iceShard", spawn: "loop", rate: 14, life: 0.9, lifeVar: 0.3, mscale: 0.22, sizeVar: 0.6, s1: 0.1, ease: "in", px: 60, pz: 110, yaw: 0, shape: "sphere", radius: 34, vel: "radial", speed: 60, rotRand: true, spin: 300, blend: "lit", c0: "#ff8af0", c1: "#a060ff", fout: 0 },
      { name: "Stars", tex: "tex:starGlint", spawn: "loop", rate: 16, life: 0.7, lifeVar: 0.4, size: 34, sizeVar: 0.6, s0: 0.2, s1: 0.1, px: 20, pz: 110, shape: "sphere", radius: 80, bright: 4, c0: "#ffffff", c1: "#c06aff", fin: 0.4, fout: 0.4 },
      { name: "Glow", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 420, px: 70, pz: 110, bright: 0.2, c0: "#c04aff", c1: "#c04aff", fin: 0.5, fout: 0.5 } ] },
    soulwisps: { name: "Soul wisps", dur: 2.4, loop: true, cam: { dist: 600, tz: 110, pitch: -10 }, layers: [
      { name: "Wisps", tex: "tex:wispTail", spawn: "loop", rate: 7, life: 1.7, lifeVar: 0.2, size: 62, sizeVar: 0.35, stretch: 2, s0: 0.4, s1: 0.8, pz: 5, shape: "ring", radius: 95, vel: "cone", cone: 16, speed: 170, speedVar: 0.3, orbit: 70, align: "vel", bright: 3, c0: "#d8fff0", c1: "#12d6a0", fin: 0.2, fout: 0.4 },
      { name: "Thin wisps", tex: "tex:wispTail", spawn: "loop", rate: 12, life: 1.3, lifeVar: 0.3, size: 14, sizeVar: 0.4, stretch: 3, pz: 0, shape: "disc", radius: 125, vel: "cone", cone: 10, speed: 210, speedVar: 0.4, orbit: 95, align: "vel", bright: 4, c0: "#aaffd8", c1: "#0ab88a", fin: 0.2, fout: 0.4 },
      { name: "Circle", tex: "tex:magicCircle", spawn: "loop", rate: 1, life: 2.4, size: 330, pz: 2, align: "ground", spin: -16, bright: 0.8, c0: "#4affc0", c1: "#4affc0", fin: 0.5, fout: 0.5, tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.1, t2U: 1, t2V: 1, t2X: 0.1, t2Y: 0.12 },
      { name: "Veil", mesh: "mesh:flaredRing", tex: "tex:bladesUp", dis: "tex:fireTongues", spawn: "loop", rate: 1, life: 2.4, mscale: 1.35, spin: 40, tileU: 2, bright: 1.4, duo: true, c0: "#7affd0", c1: "#7affd0", c2: "#067a5c", cmix: 1.2, d0: 0.25, d1: 0.25, dfrom: 0, dsoft: 0.5, dtail: 0, dtu: 4, edge: 0, fin: 0.5, fout: 0.5, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.12, dsY: 0.7, dpY: 0.8 },
      { name: "Mist", tex: "smokeAtlas", spawn: "loop", rate: 10, life: 2.2, lifeVar: 0.2, size: 100, sizeVar: 0.4, s0: 0.5, s1: 1.4, pz: 14, shape: "disc", radius: 100, vel: "radial", flat: 1, speed: 35, rotRand: true, spin: 12, blend: "alpha", c0: "#1c8a70", c1: "#0a3c3a", alpha: 0.28, fin: 0.35, fout: 0.5 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2.4, size: 520, pz: 1, align: "ground", bright: 0.35, c0: "#1ce0a0", c1: "#1ce0a0", fin: 0.5, fout: 0.5 } ] },
    thornring: { name: "Thorn ring", dur: 2.4, loop: true, cam: { dist: 640, tz: 45, pitch: -20 }, layers: [
      { name: "Grass standing", mesh: "mesh:flaredRing", tex: "tex:bladesUp", spawn: "loop", rate: 1, life: 2.4, mscale: 1.6, tileU: 4, bright: 1.6, duo: true, c0: "#8cff4a", c1: "#8cff4a", c2: "#0f8a14", cmix: 1.3, fin: 0.5, fout: 0.5, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.16, dsY: 0.6 },
      { name: "Ring of grass", tex: "tex:grassRing", spawn: "loop", rate: 1, life: 2.4, size: 450, pz: 2, align: "ground", bright: 1.1, c0: "#38f030", c1: "#38f030", fin: 0.5, fout: 0.5, dst: "tex:perlin", dsU: 0.018, dsV: 0.018, dsX: 0.2, dsY: 0.15 },
      { name: "Heart of the plant", mesh: "mesh:lightBud", tex: "tex:bladesUp", spawn: "loop", rate: 1, life: 2.4, tileU: 1, bright: 2.2, duo: true, c0: "#f4ffb0", c1: "#f4ffb0", c2: "#3ae020", cmix: 1.3, fin: 0.5, fout: 0.5, dst: "tex:fireTongues", dsU: 0.03, dsV: 0.12, dsY: 0.8 },
      { name: "Light shaft", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2.4, size: 60, stretch: 4, pz: 80, bright: 0.9, c0: "#c8ffa0", c1: "#c8ffa0", fin: 0.5, fout: 0.5 },
      { name: "Pollen", tex: "tex:softGlow", spawn: "loop", rate: 24, life: 1.8, lifeVar: 0.3, size: 5, sizeVar: 0.6, s1: 0, ease: "lin", pz: 5, shape: "disc", radius: 160, vel: "cone", cone: 30, speed: 55, speedVar: 0.5, turb: 18, bright: 9, c0: "#f0ffa0", c1: "#4aff2a", fin: 0.2 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2.4, size: 560, pz: 1, align: "ground", bright: 0.28, c0: "#4ae020", c1: "#4ae020", fin: 0.5, fout: 0.5 } ] },
    waterswirl: { name: "Water swirl", dur: 2, loop: true, cam: { dist: 560, tz: 55, pitch: -16 }, layers: [
      { name: "Water", mesh: "mesh:waterSwirl", tex: "tex:waterRibbon", spawn: "loop", rate: 1, life: 2, spin: 180, tileU: 2, bright: 0.85, duo: true, c0: "#c8f8ff", c1: "#c8f8ff", c2: "#0a50e0", cmix: 1.1, fin: 0.5, fout: 0.5, panX: -0.5, tex2: "tex:waterLight", t2m: "add", t2b: 0.5, t2X: -0.35, t2U: 2, dst: "tex:perlin", dsU: 0.03, dsV: 0.03, dsX: 0.2, dsY: 0.15 },
      { name: "Pool", tex: "tex:ripples", spawn: "loop", rate: 1.5, life: 1.3, size: 420, s0: 0.35, s1: 1, ease: "lin", pz: 2, align: "ground", bright: 0.45, c0: "#6ae0ff", c1: "#1a6cff", fin: 0.25, fout: 0.5, tex2: "tex:waterLight", t2m: "add", t2b: 0.5, msk: "tex:softGlow", dst: "tex:perlin", dsU: 0.03, dsV: 0.03, dsX: 0.1, dsY: 0.15 },
      { name: "Bubbles", tex: "tex:bubble", spawn: "loop", rate: 14, life: 1.5, lifeVar: 0.3, size: 14, sizeVar: 0.6, s0: 0.4, s1: 1, pz: 5, shape: "ring", radius: 95, vel: "cone", cone: 20, speed: 95, speedVar: 0.5, orbit: 110, turb: 8, bright: 2.4, c0: "#d8f8ff", c1: "#5ac0ff", fin: 0.15, fout: 0.15 },
      { name: "Drops", tex: "tex:softGlow", spawn: "loop", rate: 40, life: 0.8, lifeVar: 0.4, size: 5, sizeVar: 0.6, s1: 0.2, ease: "lin", pz: 25, shape: "ring", radius: 120, vel: "cone", cone: 60, speed: 170, speedVar: 0.5, grav: -380, orbit: 140, bright: 6, c0: "#ffffff", c1: "#3aa0ff" },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 540, pz: 1, align: "ground", bright: 0.45, c0: "#2a9cff", c1: "#2a9cff", fin: 0.5, fout: 0.5 } ] },
    thundercleave: { name: "Thunder cleave", dur: 1.3, cam: { yaw: 14, pitch: -9, dist: 640, tz: 110 }, layers: [
      { name: "Edge", mesh: BL, tex: "tex:slashTrail", dis: "tex:dissolveWisps", life: 0.34, mscale: 1.5, s1: 1.03, py: 150, pz: 20, roll: 90, yaw: 120, pitch: 60, sweep: true, bright: 6, duo: true, c0: "#ffffff", c1: "#b8c8ff", c2: "#2a1cff", cmix: 1.2, d1: 0.8, dfrom: 0.5, dsoft: 0.15, dtail: 0.5, dtu: 2, edge: 0, fout: 0.2 },
      { name: "Afterglow", mesh: BL, tex: "tex:slashSmear", dis: "tex:electric", delay: 0.08, life: 0.75, mscale: 1.48, s1: 1.05, ease: "lin", py: 150, pz: 20, roll: 90, yaw: 120, pitch: 60, bright: 2.6, duo: true, c0: "#6a8cff", c1: "#4a2cff", c2: "#1206a0", cmix: 1.2, d0: 0.05, d1: 1, dfrom: 0, dsoft: 0.12, dtail: 0.4, dtu: 2, edge: 4, ce: "#a8c8ff", fin: 0.1, fout: 0.1 },
      { name: "Impact", tex: "tex:crossFlash", delay: 0.12, life: 0.17, size: 460, s0: 0.5, pz: 45, rot: 28, bright: 2.2, c0: "#ffffff", c1: "#5a6cff", fout: 0.7 },
      { name: "Arcs", tex: "electricAtlas", count: 7, delay: 0.12, life: 0.4, lifeVar: 0.6, size: 150, sizeVar: 0.45, pz: 40, shape: "ring", radius: 90, rotRand: true, bright: 1.7, c0: "#c8d8ff", c1: "#3a3cff", fout: 0.6 },
      { name: "Sparks", tex: "tex:sparkStreak", count: 50, delay: 0.12, life: 0.75, lifeVar: 0.45, size: 5, stretch: 11, s1: 0.1, ease: "lin", pz: 15, vel: "cone", cone: 150, speed: 900, speedVar: 0.6, drag: 2.2, grav: -900, align: "vel", bright: 12, c0: "#ffffff", c1: "#5a6cff" },
      { name: "Burning cracks", tex: "tex:groundCracks", delay: 0.12, life: 1.1, size: 380, s0: 0.7, s1: 1, pz: 2, align: "ground", bright: 1.6, c0: "#cdd6ff", c1: "#2a2cff", fout: 0.8, tex2: "tex:perlin", t2m: "mul", t2s: 0.8, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.2, t2Y: 0.3 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.1, life: 0.6, size: 760, pz: 1, align: "ground", bright: 0.7, c0: "#8aa0ff", c1: "#3a2cff", fout: 0.95 } ] },
    starblessing: { name: "Star blessing", dur: 2.4, loop: true, cam: { dist: 640, tz: 125, pitch: -9 }, layers: [
      { name: "Constellations", tex: "tex:constellation", spawn: "loop", rate: 2.5, life: 2.2, lifeVar: 0.15, size: 150, sizeVar: 0.35, s0: 0.85, s1: 1.05, pz: 150, shape: "sphere", radius: 130, rotRand: true, spin: 5, bright: 2.2, c0: "#a8dcff", c1: "#5a7cff", fin: 0.3, fout: 0.35 },
      { name: "Light shafts", tex: "tex:softGlow", spawn: "loop", rate: 6, life: 1.1, lifeVar: 0.3, size: 18, sizeVar: 0.5, stretch: 20, pz: 170, shape: "disc", radius: 130, bright: 1.8, c0: "#ff7ae8", c1: "#9a3cff", fin: 0.3, fout: 0.6 },
      { name: "Stars", tex: "tex:starGlint", spawn: "loop", rate: 14, life: 1, lifeVar: 0.4, size: 26, sizeVar: 0.6, s0: 0.2, s1: 0.1, ease: "in", pz: 120, shape: "sphere", radius: 140, vel: "cone", cone: 0, speed: 25, bright: 4, c0: "#ffffff", c1: "#6aa0ff", fin: 0.4, fout: 0.4 },
      { name: "Star circle", tex: "tex:magicCircle", spawn: "loop", rate: 1, life: 2.4, size: 360, pz: 2, align: "ground", spin: 12, bright: 1, c0: "#7ac0ff", c1: "#7ac0ff", fin: 0.5, fout: 0.5, tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.1, t2U: 1, t2V: 1, t2X: 0.1, t2Y: 0.12 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2.4, size: 560, pz: 1, align: "ground", bright: 0.35, c0: "#6a6cff", c1: "#6a6cff", fin: 0.5, fout: 0.5 } ] },
    goldencleave: { name: "Golden cleave", dur: 1.2, cam: { yaw: 14, pitch: -24, dist: 640, tz: 60 }, layers: [
      { name: "Flaming blade", mesh: BL, tex: "tex:flameSlash", dis: "tex:dissolveWisps", life: 0.55, mscale: 1.4, s1: 1.05, pz: 20, roll: -35, yaw: -84, sweep: true, tileU: 0.8, bright: 2.6, duo: true, c0: "#fff6c8", c1: "#ffc83a", c2: "#e02a00", cmix: 1.4, d0: 0.1, d1: 0.9, dfrom: 0.3, dsoft: 0.15, dtail: 0.4, dtu: 2, edge: 1, ce: "#ffd060", fout: 0.15 },
      { name: "Embers of the blade", mesh: BL, tex: "tex:flameSlash", dis: "tex:dissolveWisps", delay: 0.1, life: 0.8, mscale: 1.41, s1: 1.1, ease: "lin", pz: 20, roll: -35, yaw: -84, bright: 2.2, duo: true, c0: "#ffb82a", c1: "#ff5a0a", c2: "#8a0c00", cmix: 1.4, d0: 0.15, d1: 1, dfrom: 0, dsoft: 0.08, dtail: 0.45, dtu: 2, edge: 4, ce: "#ffe08a", fin: 0.12, fout: 0.1 },
      { name: "Thin edge", mesh: BL, tex: "tex:slashTrail", life: 0.38, mscale: 1.48, pz: 17, roll: -35, yaw: -84, sweep: true, bright: 3, c0: "#ffffff", c1: "#ffd050", fout: 0.2 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.06, count: 60, life: 0.8, lifeVar: 0.5, size: 5, stretch: 9, s1: 0.1, ease: "lin", pz: 70, shape: "ring", radius: 170, vel: "radial", speed: 420, speedVar: 0.6, drag: 2.4, grav: -300, align: "vel", bright: 12, c0: "#fff0b0", c1: "#ff7a10" },
      { name: "Light on the ground", tex: "tex:softGlow", life: 0.7, size: 900, pz: 1, align: "ground", bright: 0.25, c0: "#ffc040", c1: "#ff5a10", fout: 0.9 } ] }
  };
})();
