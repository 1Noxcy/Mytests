/* VFX All-in-One · presets-flipbook.js (v112) — every ready-made flipbook, redrawn: richer ramps, a hot core and a soft halo, real breakup, more frames.
 * The one flipbook that is NOT here is « Flame · drop minus circles » (key "flame", in index.html): it is Julien's own graph and it must stay exactly as they made it.
 * A preset = AF.presetGraph(settings, n => { … }) where n(type, parameters, inputs) adds a node and returns it. An input is a node (its "out" pin) or [node, "pin"].
 * The nodes are placed by presets-layout.js, written by tests/layout-presets.js with the same Tidy as Shift+Q: run it again after changing a graph. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  AF.presetGraph = (key, meta, fn) => () => {
    const nodes = [], links = [], pos = (AF.presetLayout || {})[key] || [];
    const n = (type, p, ins, more) => {
      const id = nodes.length + 1, at = pos[id - 1] || [(id - 1) * 240, 0];
      nodes.push(Object.assign({ id, type, x: at[0], y: at[1], preview: true, p: p || {} }, more || {}));
      Object.entries(ins || {}).forEach(([ti, s]) => { if (s) links.push(Array.isArray(s) ? { from: s[0].id, fo: s[1], to: id, ti } : { from: s.id, fo: "out", to: id, ti }); });
      return { id };
    };
    fn(n); const g = { nodes, links }; ((AF.presetCopies || {})[key] || []).forEach(c => AF.presetCopy(g, c)); g.nodes.forEach((o, i) => { if (pos[i]) [o.x, o.y] = pos[i]; });
    return Object.assign({}, meta, g);
  };
  /* gives one wire its own copy of a light source node (UV, noise, gradient…), so that no wire has to cross the graph. The list comes from tests/layout-presets.js */
  AF.presetCopy = (g, [link, id]) => {
    const l = g.links[link], src = g.nodes.find(o => o.id === l.from); g.nodes.push(Object.assign({}, src, { id, p: Object.assign({}, src.p) }));
    g.links.filter(q => q.to === src.id).forEach(q => g.links.push(Object.assign({}, q, { to: id }))); l.from = id;
  };
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  /* 32 frames in 8×4 at 256 px = a 2048×1024 sheet: power of two (mipmaps in Unreal) and twice as smooth as the old 4×4 */
  const S84 = { cols: 8, rows: 4, cell: 256, fps: 30, quality: 2 }, S88 = { cols: 8, rows: 8, cell: 256, fps: 30, quality: 2 }, S44 = { cols: 4, rows: 4, cell: 256, fps: 16, quality: 2 };
  const add = (key, name, mode, size, fn, more) => { FP[key] = AF.presetGraph(key, Object.assign({ name, mode }, size, more || {}), fn); };
  const OUT = (alphaMode, ramp, more) => Object.assign({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.03, alphaMode, acut: 0, ramp: ramp || GRAY }, more || {});
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  const FIRE = [[0, "#1a0503"], [0.18, "#6b1204"], [0.4, "#d93c08"], [0.62, "#ff8a1c"], [0.82, "#ffd05a"], [1, "#fffbe6"]];
  const BLAST = [[0, "#17120f"], [0.2, "#33241d"], [0.36, "#7a2508"], [0.55, "#e8540c"], [0.76, "#ffb437"], [1, "#fffbe8"]];
  const PYRO = [[0, "#0b0908"], [0.16, "#1e1917"], [0.32, "#463b35"], [0.36, "#6b210a"], [0.5, "#d9480a"], [0.7, "#ff9a24"], [0.86, "#ffd877"], [1, "#fffbe8"]];
  const ICE = [[0, "#04122e"], [0.3, "#0d3f8f"], [0.58, "#2f9be8"], [0.8, "#9fe6ff"], [1, "#ffffff"]];
  const ELEC = [[0, "#03041c"], [0.25, "#1a1f9c"], [0.5, "#3f6bff"], [0.75, "#9fd4ff"], [1, "#ffffff"]];
  const ARCANE = [[0, "#0a0220"], [0.25, "#3a0f9c"], [0.5, "#9a35ff"], [0.75, "#f08cff"], [1, "#fff6ff"]];
  const HEAL = [[0, "#021208"], [0.3, "#0c6b3a"], [0.58, "#35d67a"], [0.8, "#c4ff9a"], [1, "#fffff0"]];
  const GOLD = [[0, "#140a02"], [0.28, "#7a3c06"], [0.55, "#e89a1e"], [0.8, "#ffe08a"], [1, "#fffdf2"]];
  const DUST = [[0, "#2e241c"], [0.35, "#6e5b48"], [0.7, "#b8a084"], [1, "#f3e7d2"]];
  const SMOKE = [[0, "#1c1f27"], [0.35, "#4a505e"], [0.7, "#979eac"], [1, "#eef0f4"]];


  /* a real leaf in every tile: two circles crossed, a midrib and side veins ; used by the leaf atlas and by the Texture example */
  AF.presetLeaves = (n, count, OUT) => {
    const uv = n("uv"), t = n("uv_tilerand", { nx: count, ny: count, rot: "2", flip: true, off: 0.12, sc: 0.25, seed: 4 }, { uv });
    const l = n("shape", { shape: "circle", size: 0.52, soft: 0.01, offX: -0.34 }, { uv: [t, "uv"] }), r = n("shape", { shape: "circle", size: 0.52, soft: 0.01, offX: 0.34 }, { uv: [t, "uv"] }), lens = n("min", {}, { a: l, b: r }), far = n("um_dist", {}, { uv: [t, "uv"] }), tile = n("ax_remap", { i0: 0.45, i1: 0.41 }, { x: far }), cut = n("mul", {}, { a: lens, b: tile }), body = n("ax_remap", { i0: 0.35, i1: 1 }, { x: cut });
    const rib = n("shape", { shape: "line", size: 0.36, thick: 0.006, soft: 0.006, rot: 90 }, { uv: [t, "uv"] });
    const sp = n("split", {}, { uv: [t, "uv"] }), cx = n("sub", { in_b: 0.5 }, { a: [sp, "x"] }), ax = n("abs", {}, { x: cx }), slope = n("sub", {}, { a: [sp, "y"], b: ax }), wave = n("st_wave", { kind: "1", freq: 11 }, { x: slope }), veins = n("ax_remap", { i0: 0.8, i1: 1, o1: 0.3 }, { x: wave });
    const shade = n("ax_remap", { o0: 0.22, o1: 0.66 }, { x: [t, "id"] }), side = n("um_step", { in_y: 0 }, { x: cx }), sl = n("mul", { in_b: 0.1 }, { a: side });
    const v1 = n("add", {}, { a: shade, b: sl }), v2 = n("max", {}, { a: rib, b: veins }), v3 = n("mul", { in_b: 0.45 }, { a: v2 }), v = n("add", {}, { a: v1, b: v3 });
    n("output", OUT("color", [[0, "#0c2412"], [0.3, "#1f5c26"], [0.6, "#5fa33a"], [0.85, "#c0dc62"], [1, "#f2f7b0"]], { edge: 0 }), { value: v, alpha: body });
  };

  /* ======== fire and explosions ======== */
  add("torchFlame", "Torch flame 8×8 (Stylized Flame)", "loop", S88, n => {
    const f = n("vg_flame", { w: 0.17, h: 0.76, taper: 0.75, turb: 0.42, det: 3, speed: 2, soft: 0.62, base: 0.17, sway: 0.03, seed: 1 });
    const pan = n("panner", { sx: 0, sy: -2 }), nz = n("noise", { kind: "ridged", freq: 5, oct: 3, evolve: 1, seed: 4 }, { uv: pan });
    const w = n("distort", { strength: 0.045, mode: "center" }, { src: f, map: nz });
    const c = n("distort", { strength: 0.03, mode: "center" }, { src: [f, "core"], map: nz });
    const lum = n("ax_remap", { i0: 0.2, i1: 0.9, o0: 0.95, o1: 0.62 }, { x: nz }), body = n("mul", {}, { a: w, b: lum });
    const heat = n("blend", { bmode: "add", in_op: 0.3 }, { a: body, b: c });
    const a = n("ax_remap", { i0: 0.02, i1: 0.3, curve: "smooth" }, { x: w });
    n("output", OUT("color", FIRE, { lo: 0.03, hi: 1, edge: 0.1 }), { value: heat, alpha: a });
  });
  // v125: a low, wide fire. A bowl of heat eaten by a noise that rises: the higher, the more it is eaten, so the tongues come loose at the top
  add("campFlames", "Campfire flames, low and wide 8×8 (loop)", "loop", S88, n => {
    const uv = n("uv", { tileX: 1.5, tileY: 1 }), pan = n("panner", { sx: 0, sy: 2 }, { uv }), nz = n("noise", { kind: "fbm", freq: 4, oct: 4, evolve: 1, seed: 6 }, { uv: pan });
    const body = n("shape", { shape: "drop", size: 0.29, tip: 1.9, soft: 0.3, inner: 0.95, offY: -0.17 }), w = n("distort", { strength: 0.12, mode: "center", angle: 0 }, { src: body, map: nz });
    const vuv = n("uv"), sp = n("split", {}, { uv: vuv }), hi = n("ax_remap", { i0: 0.12, i1: 0.85, o0: 0.25, o1: 1.5, clamp: false }, { x: [sp, "y"] }), eat = n("mul", {}, { a: nz, b: hi }), big = n("mul", { in_b: 1.35 }, { a: w }), heat = n("sub", {}, { a: big, b: eat });
    const v = n("ax_remap", { i0: 0, i1: 1.05 }, { x: heat }), a = n("ax_remap", { i0: 0, i1: 0.22, curve: "smooth" }, { x: heat });
    n("output", OUT("color", FIRE, { edge: 0.06 }), { value: v, alpha: a });
  }, { fps: 24 });
  // v125: a real volume. One value for the fire and the smoke: the left third of the ramp is smoke, the rest is fire
  add("fireballBlast", "Fireball explosion 8×8 (Volume Smoke, one-shot)", "oneshot", S88, n => {
    const v = n("vl_smoke", { r0: 0.13, r1: 0.42, punch: 4, rise: 0.05, dens: 4, bil: 2.3, det: 4, turb: 0.95, roll: 0.9, seed: 5, az: 110, el: 30, shad: 1.2, amb: 0.22, fire: 1.05, cool: 0.62, core: 0.5, fade: 0.42 });
    n("output", OUT("color", PYRO), { value: v, alpha: [v, "alpha"] });
  });
  add("campEmbers", "Embers rising 8×8 (loop)", "loop", S88, n => {
    const big = n("vg_embers", { n: 26, size: 0.02, rise: 1, drift: 0.5, spread: 0.7, flick: 0.6, fade: 0.9, seed: 1 });
    const small = n("vg_embers", { n: 60, size: 0.009, rise: 1, drift: 0.8, spread: 0.85, flick: 0.8, fade: 0.85, seed: 6 });
    const e = n("st_echo", { copies: "4", spacing: 0.008, decay: 0.72, mode: "0" }, { x: big });
    const m = n("max", {}, { a: e, b: small });
    const g = n("st_glow", { thr: 0.15, radius: 16, amt: 0.7, core: 1 }, { x: m });
    n("output", OUT("black", FIRE, { edge: 0.1 }), { value: g });
  });
  add("burnAway", "Burn away 8×4 (Dissolve, one-shot)", "oneshot", S84, n => {
    const s = n("shape", { shape: "circle", size: 0.42, soft: 0.004 });
    const nz = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 5, warp: 0.7, evolve: 0, seed: 7 });
    const d = n("vg_dissolve", { mode: "life", edge: 0.045, soft: 0.02, scale: 4.4, dir: "1", dw: 0.45, seed: 4 }, { x: s });
    const paper = n("ax_remap", { i0: 0.2, i1: 0.8, o0: 0.1, o1: 0.34 }, { x: nz });
    const body = n("mul", {}, { a: d, b: paper });
    const g = n("st_glow", { thr: 0.1, radius: 12, amt: 0.5, core: 1 }, { x: [d, "edge"] });
    const sum = n("add", {}, { a: body, b: g });
    const cov = n("max", {}, { a: d, b: g });
    n("output", OUT("color", [[0, "#120b08"], [0.12, "#3a2a20"], [0.34, "#8a735a"], [0.5, "#e0480a"], [0.78, "#ffb437"], [1, "#fffbe8"]]), { value: sum, alpha: cov });
  });
  add("scorchBurn", "Scorch mark burn-in 8×4 (decal, one-shot)", "oneshot", S84, n => {
    const s = n("vg_scorch", { rad: 0.36, rough: 1.1, det: 7, streak: 0.5, rim: 1.5, burn: 1, seed: 8 });
    const nz = n("noise", { kind: "fbm", freq: 7, oct: 5, evolve: 0, seed: 3 });
    const soot = n("st_slope", { amount: 26, mode: "0", samples: "32" }, { x: s, slope: nz });
    const cells = n("ax_cells", { kind: "crack", freq: 9, thick: 0.05, soft: 0.05, seed: 5 });
    const veins = n("mul", {}, { a: cells, b: [s, "embers"] });
    const em0 = n("blend", { bmode: "add", in_op: 1 }, { a: [s, "embers"], b: veins }), em1 = n("st_slope", { amount: 26, mode: "0", samples: "32" }, { x: em0, slope: nz }), em2 = n("mul", {}, { a: em1, b: soot }), em = n("mul", { in_b: 2 }, { a: em2 });
    const g = n("st_glow", { thr: 0.12, radius: 9, amt: 0.5, core: 1 }, { x: em });
    n("output", OUT("color", [[0, "#0a0807"], [0.2, "#2a0d05"], [0.45, "#b52c04"], [0.75, "#ff8a1f"], [1, "#fff0b0"]]), { value: g, alpha: soot });
  }, { fps: 20 });

  /* ======== smoke and dust ======== */
  /* a billow of round puffs: each particle is a dome (a cone rounded by 1-(1-x)² then a square root), the noise tears the outline */
  const PUFF = { mode: "radial", count: 30, areaW: 0.1, vy: 0.17, spread: 0.13, s0: 0.09, s1: 0.14, sizeRand: 0.5, soft: 0.02, inner: 1, window: 0.1, life: 0.95, fadeIn: 0.02, fadeOut: 0.6, pease: "out", seed: 11 };
  const billow = (n, p, tear) => {
    const cone = n("particles", Object.assign({}, PUFF, p || {})), r = n("ax_remap", { curve: "out", pow: 2 }, { x: cone }), dome = n("um_sqrt", {}, { x: r });
    if (!tear) return dome;
    const nz = n("noise", { kind: "fbm", freq: 7, oct: 4, evolve: 1, seed: 3 });
    return n("st_slope", { amount: tear, mode: "0", samples: "16" }, { x: dome, slope: nz });
  };
  /* light on a billow: small puffs (sharp) + the whole cloud (wide blur), and dark creases between the puffs */
  const cloudLight = (n, h) => {
    const b = n("gblur", { radius: 2.5 }, { x: h }), wide = n("gblur", { radius: 34 }, { x: h });
    const l1 = n("st_light", { az: 125, el: 35, bump: 30, mode: "1", amb: 0, mask: false }, { x: b }), l2 = n("st_light", { az: 125, el: 35, bump: 90, mode: "1", amb: 0, mask: false }, { x: wide });
    const l = n("lerp", { in_alpha: 0.5 }, { a: l1, b: l2 }), crease = n("ax_remap", { i0: 0.35, i1: 0.98, o0: 0.45, o1: 1.08, clamp: false }, { x: b });
    return n("mul", {}, { a: l, b: crease });
  };
  AF.presetCloud = { billow, cloudLight };   // the still textures use the same clouds
  add("smoke", "Toon smoke", "loop", S88, n => {
    const p = { mode: "zone", count: 22, areaW: 0.2, areaH: 0.05, offY: -0.3, vy: 0.62, spread: 0.13, s0: 0.14, s1: 0, sizeRand: 0.35, soft: 0.006, cycles: 1, window: 0.2, life: 0.7, fadeIn: 0, fadeOut: 0, wobA: 0.03, wobF: 1, pease: "lin", seed: 5 };
    const h = billow(n, Object.assign({}, p, { soft: 0.02 })), hard = n("particles", p);
    const b = n("gblur", { radius: 2.5 }, { x: h }), l = n("st_light", { az: 125, el: 40, bump: 16, mode: "1", amb: 0, mask: false }, { x: b });
    n("output", OUT("color", [[0, "#4a5070"], [0.5, "#98a1c0"], [1, "#f8f6ff"]], { poster: 3, lo: 0.3, hi: 1, acut: 0.5 }), { value: l, alpha: hard });
  }, { fps: 24 });
  add("dustPoof", "Dust poof 8×8 (Volume Smoke, one-shot)", "oneshot", S88, n => {
    const v = n("vl_smoke", { r0: 0.1, r1: 0.41, punch: 4, rise: 0.04, tall: 0.85, dens: 2.4, bil: 2.4, turb: 0.95, roll: 0.8, seed: 3, fire: 0, fade: 0.3 });
    n("output", OUT("color", DUST), { value: [v, "light"], alpha: [v, "alpha"] });
  });
  add("dustLanding", "Dust ring landing 8×4 (side view)", "oneshot", S84, n => {
    const d = n("vg_dust", { rad: 0.29, th: 0.15, det: 3, turb: 1, fade: 0.35, h: 1, seed: 2 });
    const nz = n("ax_wnoise", { kind: "smooth", freq: 5, oct: 4, warp: 0.6, evolve: 1, seed: 6 });
    const s = n("st_slope", { amount: 10, mode: "0", samples: "16" }, { x: d, slope: nz });
    const b = n("gblur", { radius: 2 }, { x: s });
    const l = n("st_light", { az: 115, el: 45, bump: 9, mode: "1", amb: 0.2, mask: false }, { x: b });
    const a = n("ax_remap", { i0: 0.02, i1: 0.42, curve: "smooth" }, { x: s });
    const v = n("mul", {}, { a: l, b: n("ax_remap", { i0: 0, i1: 0.7, o0: 0.45, o1: 1.15, clamp: false }, { x: s }) });
    n("output", OUT("color", DUST, { lo: 0.1, hi: 0.95, edge: 0.1 }), { value: v, alpha: a });
  });
  add("tornadoLoop", "Tornado 8×4 (loop)", "loop", S84, n => {
    const t = n("vg_tornado", { base: 0.09, top: 0.72, flare: 1.7, wob: 0.16, spin: 2, det: 3, con: 1.5, seed: 3 });
    const nz = n("noise", { kind: "fbm", freq: 6, oct: 4, evolve: 1, seed: 2 });
    const s = n("st_slope", { amount: 7, mode: "0", samples: "16" }, { x: t, slope: nz });
    const l = n("st_light", { az: 150, el: 40, bump: 14, mode: "1", amb: 0.2, mask: false }, { x: s });
    const v = n("lerp", { in_alpha: 0.55 }, { a: l, b: s });
    const a = n("ax_remap", { i0: 0.02, i1: 0.55, curve: "out", pow: 1.6 }, { x: s });
    n("output", OUT("color", SMOKE, { lo: 0.1, hi: 0.85, edge: 0.1 }), { value: v, alpha: a });
  }, { fps: 24 });
  add("sixWaySmoke", "Smoke puff 8×8 · 6-way lightmaps (2 outputs)", "oneshot", S88, n => {
    const h0 = billow(n, { offY: -0.04, seed: 9 }, 18), h = n("gblur", { radius: 3 }, { x: h0 }), l = n("st_sixway", { bump: 30, wrap: 0.4, absorb: 1.6 }, { x: h });
    n("output", OUT("gray", GRAY, { edge: 0.02, oname: "RLTA" }), { rgba: [l, "rlta"] });
    n("output", OUT("gray", GRAY, { edge: 0.02, oname: "BBFE" }), { rgba: [l, "bbfe"] });
  });
  // the opacity is its own channel: the shadows of the smoke stay opaque, so it can be tinted by Particle Color
  add("smokeAtlas", "Smoke puffs atlas 2×2 (Volume Smoke, Random atlas)", "oneshot", { cols: 2, rows: 2, cell: 512, fps: 8, quality: 2 }, n => {
    const v = n("vl_smoke", { r0: 0.1, r1: 0.4, rise: 0, dens: 2.2, bil: 2.3, det: 5, turb: 1, fire: 0, fade: 1, amb: 0.3, seed: 1 });
    n("output", OUT("color", [[0, "#1a1a1a"], [1, "#ffffff"]], { edge: 0.05 }), { value: [v, "light"], alpha: [v, "alpha"] });
  }, { vary: true, stillT: 0.42, varyMoment: 0.25 });
  add("smokePuffMV", "Smoke puff 4×4 + motion vectors", "oneshot", S44, n => {
    const h = billow(n, { mode: "zone", count: 20, areaW: 0.16, areaH: 0.06, offY: -0.24, vy: 0.36, spread: 0.14, s0: 0.09, s1: 0.16, window: 0.05, seed: 7 }, 16);
    const l = cloudLight(n, h), a = n("ax_remap", { i0: 0.02, i1: 0.75, curve: "smooth" }, { x: h });
    n("output", OUT("color", SMOKE, { lo: 0.12, hi: 0.95, edge: 0.04 }), { value: l, alpha: a });
  }, { motionvec: { maxMotion: 0.12, smooth: 0.9, quality: "med", auto: true, pfps: 5 } });
  add("toonSmoke", "Toon smoke puff 8×4 (If, two tones)", "oneshot", S84, n => {
    const p = { mode: "radial", count: 26, areaW: 0.12, vy: 0.25, spread: 0.13, s0: 0.19, s1: 0, sizeRand: 0.4, soft: 0.003, window: 0.06, life: 0.92, fadeIn: 0, fadeOut: 0, pease: "out", seed: 11 };
    const h = billow(n, Object.assign({}, p, { soft: 0.02 })), hard = n("particles", p);
    const b = n("gblur", { radius: 2.5 }, { x: h }), l = n("st_light", { az: 125, el: 40, bump: 16, mode: "1", amb: 0, mask: false }, { x: b });
    const hi = n("um_if", { in_b: 0.62, in_gt: 1, in_eq: 1, in_lt: 0.45 }, { a: l });
    n("output", OUT("color", [[0, "#4a4f6e"], [0.45, "#9aa2c8"], [1, "#fffaf0"]], { acut: 0.5 }), { value: hi, alpha: hard });
  }, { fps: 24 });

  /* ======== energy and impacts ======== */
  add("impact", "Energy impact", "oneshot", S84, n => {
    const ring = n("vg_shock", { r0: 0.03, r1: 0.42, w0: 0.05, w1: 0.006, noise: 0.5, det: 6, soft: 0.8, fade: 0.35, seed: 4 });
    const dots = n("particles", { mode: "radial", count: 46, areaW: 0.06, vy: 0.34, spread: 0.16, s0: 0.016, s1: 0.002, soft: 0.003, window: 0.05, life: 0.7, fadeIn: 0, fadeOut: 0.4, pease: "out", seed: 9 });
    const streaks = n("zblur", { strength: 0.22, fade: 0.1 }, { x: dots });
    const sb = n("ax_remap", { i1: 0.35 }, { x: streaks });
    const rays = n("ax_rays", { count: 26, width: 0.3, wrand: 0.7, inner: 0, len: 0.4, lrand: 0.7, taper: 1, soft: 0.5, flick: 0, seed: 7 });
    const flash = n("curve", { v0: 1.3, v1: 0, dur: 0.34, ease: "out" });
    const rf = n("mul", {}, { a: rays, b: flash });
    const core = n("vg_star", { n: 6, inner: 0.1, outer: 0.5, sharp: 4, flash: 0.12, ring: 0, seed: 1 });
    const a = n("max", {}, { a: ring, b: sb }), b = n("max", {}, { a: rf, b: [core, "core"] }), m = n("max", {}, { a, b });
    const g = n("st_glow", { thr: 0.12, radius: 22, amt: 0.55, core: 1 }, { x: m });
    n("output", OUT("color", ICE, { edge: 0.1 }), { value: g });
  });
  add("shockRing", "Shockwave ring 8×4 (one-shot)", "oneshot", S84, n => {
    const r = n("vg_shock", { r0: 0.03, r1: 0.42, w0: 0.07, w1: 0.01, noise: 0.45, det: 7, soft: 0.85, fade: 0.4, seed: 1 });
    const z = n("zblur", { strength: 0.2, fade: 0.25 }, { x: r });
    const st = n("ax_streak", { dir: "out", count: 26, stretch: 3, speed: 0, wob: 0.2, thin: 0.3, seed: 5 });
    const tail = n("mul", {}, { a: z, b: st });
    const m = n("max", {}, { a: r, b: tail });
    const g = n("st_glow", { thr: 0.2, radius: 14, amt: 0.4, core: 1 }, { x: m });
    n("output", OUT("black", FIRE), { value: g });
  });
  add("shockDistort", "Shockwave distortion 8×4 (normal map)", "oneshot", S84, n => {
    const r = n("vg_shock", { r0: 0.04, r1: 0.4, w0: 0.13, w1: 0.05, noise: 0.12, det: 4, soft: 1, fade: 0.25, seed: 2 });
    const st = n("ax_streak", { dir: "out", count: 18, stretch: 2, speed: 0, wob: 0.2, thin: 0, seed: 4 }), sr = n("ax_remap", { o0: 0.72, o1: 1 }, { x: st });
    const m = n("mul", {}, { a: r, b: sr }), b = n("gblur", { radius: 5 }, { x: m });
    n("output", OUT("normal", GRAY, { nstr: 22, ngreen: "dx" }), { value: b });
  });
  add("animeHit", "Anime hit star 8×4 (one-shot)", "oneshot", S84, n => {
    const s = n("vg_star", { n: 9, inner: 0.14, outer: 0.84, sharp: 4, flash: 0.15, ring: 0.6, seed: 2 });
    const s2 = n("vg_star", { n: 15, inner: 0.1, outer: 0.56, sharp: 6, flash: 0.1, ring: 0, seed: 9 });
    const dots = n("particles", { mode: "radial", count: 26, areaW: 0.1, vy: 0.36, spread: 0.14, s0: 0.014, s1: 0.002, soft: 0.002, window: 0.05, life: 0.65, fadeIn: 0, fadeOut: 0.2, pease: "out", seed: 4 });
    const a = n("max", {}, { a: s, b: s2 }), b = n("add", {}, { a, b: [s, "core"] }), c = n("max", {}, { a: b, b: dots });
    const g = n("st_glow", { thr: 0.25, radius: 18, amt: 0.45, core: 1 }, { x: c });
    n("output", OUT("black", [[0, "#1a0400"], [0.25, "#a82400"], [0.5, "#ff7a10"], [0.75, "#ffd84a"], [1, "#ffffff"]], { edge: 0.1 }), { value: g });
  });
  add("slashArc", "Sword slash arc 8×4 (one-shot)", "oneshot", S84, n => {
    const a = n("vg_slash", { rad: 0.74, th: 0.2, arc: 210, start: 165, sweep: 0.68, tail: 1, streaks: 5, sdet: 3, seed: 3 }), b = n("vg_slash", { rad: 0.79, th: 0.035, arc: 215, start: 165, sweep: 0.66, tail: 1, streaks: 0, sdet: 2, seed: 8 });
    const nz = n("ax_wnoise", { kind: "ridged", freq: 5, oct: 4, warp: 0.6, evolve: 1, seed: 4 }), nr = n("ax_remap", { i0: 0.35, i1: 0.95, o0: 0.22, o1: 0.85 }, { x: nz });
    const torn = n("mul", {}, { a, b: nr }), m0 = n("max", {}, { a: torn, b }), z = n("rblur", { amount: 26 }, { x: m0 }), zl = n("mul", { in_b: 0.8 }, { a: z }), m = n("max", {}, { a: m0, b: zl });
    const g = n("st_glow", { thr: 0.3, radius: 16, amt: 0.5, core: 1 }, { x: m });
    n("output", OUT("black", ELEC), { value: g });
  });
  add("speedLines", "Speed lines 4×4 (anime, loop)", "loop", S44, n => {
    const a = n("vg_speed", { n: 110, inner: 0.55, jit: 0.5, th: 0.011, speed: 2, soft: 0.45, seed: 1 }), b = n("vg_speed", { n: 60, inner: 0.72, jit: 0.4, th: 0.026, speed: 2, soft: 0.6, seed: 7 });
    const bl = n("mul", { in_b: 0.55 }, { a: b }), m = n("max", {}, { a, b: bl });
    n("output", OUT("black", [[0, "#0a1024"], [0.5, "#8fb4ff"], [1, "#ffffff"]], { edge: 0 }), { value: m });
  }, { fps: 12 });
  add("shieldHit", "Shield impact hex 8×4 (one-shot)", "oneshot", S84, n => {
    const s = n("vg_shield", { hexes: 12, lw: 0.07, rim: 0.3, speed: 1, ix: 0.62, iy: 0.6, rw: 0.2, fade: 0.6, base: 0, flash: 1.1 });
    const nz = n("noise", { kind: "fbm", freq: 4, oct: 4, evolve: 1, seed: 3 }), nr = n("ax_remap", { i0: 0.25, i1: 0.75, o0: 0.5, o1: 1, clamp: false }, { x: nz });
    const ball = n("shape", { shape: "circle", size: 0.475, soft: 0.05 }), m0 = n("mul", {}, { a: s, b: nr }), m = n("mul", {}, { a: m0, b: ball });
    const g = n("st_glow", { thr: 0.3, radius: 14, amt: 0.35, core: 1 }, { x: m });
    n("output", OUT("black", ICE), { value: g });
  });
  add("energyRings", "Energy rings 8×4 (Wave + Glow)", "loop", S84, n => {
    const grad = n("gradient", { kind: "radial" });
    const nz = n("noise", { kind: "fbm", freq: 3, oct: 4, evolve: 1, seed: 6 }), wob = n("ax_remap", { i0: 0, i1: 1, o0: -0.05, o1: 0.05 }, { x: nz });
    const r = n("add", {}, { a: grad, b: wob });
    const w = n("st_wave", { kind: "0", freq: 4, speed: 1 }, { x: r }), thin = n("power", { in_b: 9 }, { a: w });
    const mask = n("ax_remap", { i0: 0.04, i1: 0.5, curve: "smooth" }, { x: grad });
    const brk = n("ax_streak", { dir: "around", count: 7, stretch: 3, speed: 1, wob: 0.4, thin: 0, seed: 3 }), br = n("ax_remap", { o0: 0.35, o1: 1.1, clamp: false }, { x: brk });
    const m1 = n("mul", {}, { a: thin, b: mask }), m2 = n("mul", {}, { a: m1, b: br });
    const g = n("st_glow", { thr: 0.15, radius: 16, amt: 0.9, core: 1 }, { x: m2 });
    n("output", OUT("color", ELEC), { value: g });
  });
  add("pulseRings", "Pulsing rings 8×4 (Distance + Sine, loop)", "loop", S84, n => {
    const d = n("um_dist", { px: 0.5, py: 0.5 }), t = n("time");
    const k = n("div", { in_b: 4 }, { a: t }), s = n("sub", {}, { a: d, b: k });
    const w = n("um_sine", { fn: "0", period: 0.25, unit: true }, { x: s }), p = n("power", { in_b: 14 }, { a: w });
    const f = n("mul", { in_b: 2.15 }, { a: d }), inv = n("oneminus", {}, { x: f }), sat = n("saturate", {}, { x: inv }), sq = n("um_sqrt", {}, { x: sat });
    const soft = n("power", { in_b: 3 }, { a: w }), halo = n("mul", { in_b: 0.28 }, { a: soft });
    const both = n("add", {}, { a: p, b: halo }), m = n("mul", {}, { a: both, b: sq });
    n("output", OUT("black", ICE), { value: m });
  });
  add("lightning", "Lightning strike 8×4 (flicker)", "loop", S84, n => {
    const a = n("lg_bolt", { ax: 0.5, ay: 0.97, bx: 0.47, by: 0.05, amp: 0.14, freq: 5, rough: 0.62, thick: 0.012, glowW: 0.05, glowA: 0.45, branches: 6, blen: 0.5, seed: 3, flick: 16, taper: true });
    const b = n("lg_bolt", { ax: 0.5, ay: 0.97, bx: 0.52, by: 0.05, amp: 0.2, freq: 7, rough: 0.7, thick: 0.003, glowW: 0.02, glowA: 0.3, branches: 3, blen: 0.4, seed: 21, flick: 16, taper: true });
    const bl = n("mul", { in_b: 0.6 }, { a: b }), m = n("max", {}, { a, b: bl });
    const c = n("cv_curve", { y0: 0, x1: 0.25, y1: 0.18, x2: 0.5, y2: 0.42, x3: 0.75, y3: 0.76, y4: 1 }, { x: m });
    const g = n("st_glow", { thr: 0.3, radius: 26, amt: 1.6, core: 1 }, { x: c });
    n("output", OUT("black", ELEC, { edge: 0.02 }), { value: g });
  });
  add("sparkVariations", "Lightning variations 4×2 (Random atlas)", "loop", { cols: 4, rows: 2, cell: 512, fps: 12, quality: 2 }, n => {
    const a = n("lg_bolt", { ax: 0.5, ay: 0.92, bx: 0.5, by: 0.08, amp: 0.16, freq: 5, rough: 0.65, thick: 0.008, glowW: 0.04, glowA: 0.4, branches: 6, blen: 0.5, seed: 1, flick: 0, taper: true });
    const b = n("lg_bolt", { ax: 0.5, ay: 0.92, bx: 0.5, by: 0.08, amp: 0.22, freq: 7, rough: 0.7, thick: 0.003, glowW: 0.02, glowA: 0.25, branches: 3, blen: 0.4, seed: 31, flick: 0, taper: true });
    const bl = n("mul", { in_b: 0.55 }, { a: b }), m = n("max", {}, { a, b: bl }), g = n("st_glow", { thr: 0.35, radius: 22, amt: 1.1, core: 1 }, { x: m });
    n("output", OUT("gray"), { value: g });
  }, { vary: true, stillT: 0.5 });
  add("electricAtlas", "Electric arcs atlas 2×2 (Random atlas)", "loop", { cols: 2, rows: 2, cell: 512, fps: 12, quality: 2 }, n => {
    const p = { ax: 0.14, ay: 0.72, bx: 0.86, by: 0.28, amp: 0.3, freq: 4, rough: 0.72, thick: 0.009, glowW: 0.03, glowA: 0.35, branches: 6, blen: 0.5, seed: 4, flick: 0, taper: true };
    const a = n("lg_bolt", p), b = n("lg_bolt", Object.assign({}, p, { amp: 0.36, freq: 6, thick: 0.003, branches: 4, seed: 27 }));
    const bl = n("mul", { in_b: 0.6 }, { a: b }), m = n("max", {}, { a, b: bl }), g = n("st_glow", { thr: 0.35, radius: 22, amt: 1.1, core: 1 }, { x: m });
    n("output", OUT("gray", GRAY, { edge: 0.05 }), { value: g });
  }, { vary: true, stillT: 0.5, varyMoment: 0, varyTurn: true });
  add("plasmaOrb", "Plasma orb 8×4 (loop)", "loop", S84, n => {
    const o = n("vg_orb", { rad: 0.38, arcs: 7, aw: 0.006, rim: 0.45, core: 0.6, speed: 1, seed: 3 });
    const tw = n("ax_twirl", { in_amt: 0.35, rad: 0.5 }), nz = n("ax_wnoise", { kind: "ridged", freq: 4, oct: 4, warp: 0.7, evolve: 1, seed: 5 }, { uv: tw });
    const mask = n("shape", { shape: "circle", size: 0.36, soft: 0.06 }), nr = n("ax_remap", { i0: 0.45, i1: 1, o1: 0.5, curve: "in", pow: 1.6 }, { x: nz });
    const gas = n("mul", {}, { a: nr, b: mask }), m = n("add", {}, { a: o, b: gas });
    const g = n("st_glow", { thr: 0.35, radius: 20, amt: 0.4, core: 1 }, { x: m });
    n("output", OUT("black", [[0, "#05031f"], [0.25, "#3212b0"], [0.5, "#5a4dff"], [0.74, "#7fe0ff"], [1, "#ffffff"]]), { value: g });
  }, { fps: 24 });
  add("laserBeam", "Laser beam strip 8×4 (tiles in U, loop)", "loop", S84, n => {
    const b = n("vg_beam", { cw: 0.014, gw: 0.06, strands: 4, wob: 0.16, speed: 3, det: 3, brk: 0.35, ends: 0, seed: 2 });
    const st = n("ax_streak", { dir: "right", count: 22, stretch: 2, speed: 2, wob: 0.4, thin: 0.35, seed: 5 });
    const uv = n("uv"), sp = n("split", {}, { uv }), band = n("ax_remap", { i0: 0.22, i1: 0.78, curve: "bump", pow: 2 }, { x: [sp, "y"] });
    const bp = n("power", { in_b: 3 }, { a: band }), flow = n("mul", {}, { a: st, b: bp }), fl = n("mul", { in_b: 0.6 }, { a: flow });
    const m = n("add", {}, { a: b, b: fl }), g = n("st_glow", { thr: 0.3, radius: 18, amt: 0.35, core: 1, tile: true }, { x: m });
    n("output", OUT("black", ELEC, { edge: 0 }), { value: g });
  });
  add("cometTrail", "Comet trail 8×4 (Echo)", "loop", S84, n => {
    const uv = n("uv"), rot = n("rotator", { turns: 1 }, { uv });
    const head = n("shape", { shape: "circle", size: 0.052, soft: 0.02, inner: 0.7, offX: 0.3 }, { uv: rot });
    const e = n("st_echo", { copies: "12", spacing: 0.016, decay: 0.84, mode: "0" }, { x: head });
    const nz = n("noise", { kind: "fbm", freq: 8, oct: 3, evolve: 2, seed: 4 }), d = n("distort", { strength: 0.035, mode: "center" }, { src: e, map: nz });
    const sp = n("particles", { count: 34, mode: "zone", areaW: 0.05, areaH: 0.05, offX: 0.3, vx: 0, vy: -0.12, spread: 0.14, s0: 0.009, s1: 0.001, cycles: 3, seed: 6 }, { uv: rot });
    const m0 = n("max", {}, { a: d, b: head }), m = n("max", {}, { a: m0, b: sp }), g = n("st_glow", { thr: 0.2, radius: 20, amt: 0.8, core: 1 }, { x: m });
    n("output", OUT("black", ICE), { value: g });
  });

  /* ======== magic ======== */
  add("portal", "Arcane portal", "loop", S88, n => {
    const tw = n("ax_twirl", { in_amt: 0.55, rad: 0.62 }), rot = n("rotator", { turns: 1 }, { uv: tw });
    const st = n("ax_streak", { dir: "out", count: 9, stretch: 1, speed: -1, wob: 0.6, thin: 0.1, seed: 4 }, { uv: tw });
    const wp = n("warp", { strength: 0.05, wscale: 4, evolve: 1 }), ring = n("shape", { shape: "ring", size: 0.3, thick: 0.012, soft: 0.05 }, { uv: wp });
    const thin = n("shape", { shape: "ring", size: 0.3, thick: 0.006, soft: 0.01 }, { uv: wp });
    const nz = n("noise", { kind: "ridged", freq: 6, oct: 4, evolve: 1, seed: 2 }, { uv: rot });
    const m1 = n("mul", {}, { a: ring, b: nz }), rim = n("add", {}, { a: m1, b: thin });
    const grad = n("gradient", { kind: "radial", scale: 0.68 }), disc = n("ax_remap", { i0: 0, i1: 0.35, curve: "smooth", o1: 0.55 }, { x: grad }), sw = n("mul", {}, { a: st, b: disc });
    const all = n("add", {}, { a: rim, b: sw }), g = n("st_glow", { thr: 0.25, radius: 26, amt: 0.55, core: 1 }, { x: all });
    n("output", OUT("color", ARCANE), { value: g });
  });
  add("portalVortex", "Portal vortex 8×4 (loop)", "loop", S84, n => {
    const v = n("vg_vortex", { arms: 3, twist: 1.7, speed: 1, aw: 0.5, soft: 0.4, inner: 0.06, outer: 0.95, noise: 0.4, seed: 1 });
    const v2 = n("vg_vortex", { arms: 5, twist: 2.3, speed: 1, aw: 0.16, soft: 0.2, inner: 0.05, outer: 0.9, noise: 0.35, seed: 6 });
    const a = n("mul", { in_b: 0.42 }, { a: v }), b = n("add", {}, { a, b: v2 });
    const nz = n("noise", { kind: "fbm", freq: 6, oct: 4, evolve: 1, seed: 3 }), nr = n("ax_remap", { i0: 0.25, i1: 0.75, o0: 0.3, o1: 0.85, clamp: false }, { x: nz }), m = n("mul", {}, { a: b, b: nr });
    const core = n("gradient", { kind: "radial", scale: 0.35 }), cp = n("power", { in_b: 2.5 }, { a: core }), s = n("add", {}, { a: m, b: cp });
    const g = n("st_glow", { thr: 0.3, radius: 18, amt: 0.4, core: 1 }, { x: s });
    n("output", OUT("black", [[0, "#07021f"], [0.25, "#34109c"], [0.5, "#5b52ff"], [0.72, "#3fe6d6"], [1, "#f4fffb"]]), { value: g });
  }, { fps: 24 });
  add("magicCircle", "Magic circle 8×4 (loop, decal)", "loop", S84, n => {
    const c = n("vg_magic", { rings: 3, glyphs: 24, spin: 0, w: 0.007, star: 6, inner: 0.2, gs: 0.075, seed: 3 });
    const ticks = n("ax_rays", { count: 48, width: 0.2, wrand: 0, inner: 0.27, len: 0.022, lrand: 0, taper: 0, soft: 0.1, flick: 0, spin: 0, seed: 1 });
    const back = n("rotator", { turns: -1 }), st = n("shape", { shape: "star", size: 0.095, starRf: 0.45, soft: 0.002 }, { uv: back }), line = n("edge", { width: 1.6 }, { x: st });   // the star turns, the runes stay and the light sweeps over them: a clean loop
    const m0 = n("max", {}, { a: c, b: ticks }), m = n("max", {}, { a: m0, b: line });
    const rot = n("rotator", { turns: 1 }), sweep = n("gradient", { kind: "angular" }, { uv: rot }), sh = n("ax_remap", { o0: 0.55, o1: 1.15, curve: "in", pow: 2, clamp: false }, { x: sweep });
    const lit = n("mul", {}, { a: m, b: sh }), g = n("st_glow", { thr: 0.15, radius: 12, amt: 1, core: 1 }, { x: lit });
    n("output", OUT("black", GOLD), { value: g });
  });
  add("magicSparkles", "Magic sparkles 8×4 (loop)", "loop", S84, n => {
    const a = n("vg_sparkles", { n: 14, size: 0.036, speed: 1, sharp: 4, rays: 6, glow: 0.5, area: 0.72, seed: 4 }), b = n("vg_sparkles", { n: 44, size: 0.012, speed: 2, sharp: 3, rays: 3, glow: 0.4, area: 0.86, seed: 11 });
    const dust = n("particles", { count: 60, mode: "zone", areaW: 0.7, areaH: 0.6, vx: 0, vy: 0.12, spread: 0.05, s0: 0.005, s1: 0.002, soft: 0.003, cycles: 1, fadeIn: 0.3, fadeOut: 0.5, wobA: 0.02, seed: 8 }), dd = n("mul", { in_b: 0.6 }, { a: dust });
    const m0 = n("max", {}, { a, b }), m = n("max", {}, { a: m0, b: dd }), g = n("st_glow", { thr: 0.3, radius: 18, amt: 0.8, core: 1 }, { x: m });
    n("output", OUT("black", [[0, "#120428"], [0.25, "#5a1fb8"], [0.5, "#e05cff"], [0.74, "#ffd58a"], [1, "#ffffff"]]), { value: g });
  }, { fps: 24 });
  add("healAura", "Heal aura 8×4 (loop)", "loop", S84, n => {
    const a = n("vg_aura", { n: 14, w: 0.05, speed: 1, h: 0.95, soft: 1, base: 0.55, seed: 2 }), b = n("vg_aura", { n: 22, w: 0.014, speed: 1, h: 0.8, soft: 0.8, base: 0, seed: 9 });
    const al = n("mul", { in_b: 0.8 }, { a }), s = n("add", {}, { a: al, b });
    const motes = n("vg_embers", { n: 34, size: 0.01, rise: 1, drift: 0.4, spread: 0.8, flick: 0.3, fade: 0.9, seed: 5 }), m = n("max", {}, { a: s, b: motes });
    const uv = n("uv"), sp = n("split", {}, { uv }), side = n("ax_remap", { i0: 0.02, i1: 0.98, curve: "bump", pow: 2 }, { x: [sp, "x"] }), sq = n("um_sqrt", {}, { x: side }), mk = n("mul", {}, { a: m, b: sq });
    const g = n("st_glow", { thr: 0.2, radius: 18, amt: 0.9, core: 1 }, { x: mk });
    n("output", OUT("black", HEAL, { edge: 0.05 }), { value: g });
  });
  add("healPlus", "Heal crosses 8×4 (rising, loop)", "loop", S84, n => {
    const a = n("vg_symbols", { shape: "0", n: 7, size: 0.07, rise: 0.72, sway: 0.4, th: 0.3, seed: 2 }), b = n("vg_symbols", { shape: "0", n: 12, size: 0.026, rise: 0.8, sway: 0.7, th: 0.32, seed: 8 });
    const soft = n("gblur", { radius: 4 }, { x: a }), sh = n("ax_remap", { o0: 0, o1: 0.75 }, { x: soft }), out = n("sk_outline", { w: 2.4, side: "1", soft: 1, glowW: 0, glowA: 0 }, { x: a });
    const body = n("mul", {}, { a, b: sh }), big = n("max", {}, { a: body, b: out }), m = n("max", {}, { a: big, b });
    const hd = n("mul", { in_b: 0.85 }, { a: m });
    const g = n("st_glow", { thr: 0.2, radius: 20, amt: 0.45, core: 1 }, { x: hd });
    n("output", OUT("black", HEAL), { value: g });
  });
  add("poisonBubbles", "Poison bubbles 8×4 (loop)", "loop", S84, n => {
    const a = n("vg_bubbles", { n: 12, size: 0.055, speed: 1, wob: 0.6, rim: 0.28, hl: 1.2, spread: 0.68, seed: 2 }), b = n("vg_bubbles", { n: 30, size: 0.018, speed: 1, wob: 1, rim: 0.4, hl: 1, spread: 0.8, seed: 7 });
    const fog = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 4, warp: 0.7, evolve: 1, seed: 5 }), grad = n("gradient", { kind: "radial", offY: -0.12, scale: 0.95 }), gs = n("ax_remap", { i1: 0.8, o1: 0.42, curve: "smooth" }, { x: grad }), fr = n("ax_remap", { i0: 0.3, i1: 0.85 }, { x: fog }), f = n("mul", {}, { a: fr, b: gs });
    const m = n("max", {}, { a, b }), g = n("st_glow", { thr: 0.2, radius: 12, amt: 0.45, core: 1 }, { x: m }), s = n("add", {}, { a: g, b: f });
    n("output", OUT("black", [[0, "#061402"], [0.25, "#1f6b10"], [0.5, "#5fd62a"], [0.76, "#d0ff6a"], [1, "#fdfff0"]], { edge: 0.05 }), { value: s });
  });
  add("frostSpread", "Frost spread 8×4 (one-shot)", "oneshot", S84, n => {
    const f = n("vg_frost", { rad: 0.42, rough: 1.7, scale: 14, sharp: 7, glow: 0.4, edge: 0, seed: 4 }), nz = n("noise", { kind: "ridged", freq: 9, oct: 5, evolve: 0, seed: 4 }), c = n("ax_cells", { kind: "crack", freq: 14, thick: 0.02, soft: 0.05, seed: 3 });
    const cr = n("mul", { in_b: 0.5 }, { a: c }), web = n("max", {}, { a: nz, b: cr }), wl = n("mul", { in_b: 0.75 }, { a: web }), v = n("max", {}, { a: f, b: wl });
    const g = n("gradient", { kind: "radial" }), hole = n("ax_remap", { i0: 0, i1: 0.75, o0: 0.95, o1: 0.3 }, { x: g }), d0 = n("ax_remap", { i0: 0.1, i1: 0.6, o0: 0.35, o1: 1 }, { x: web }), d = n("mul", {}, { a: d0, b: hole }), al = n("mul", {}, { a: [f, "mask"], b: d });
    n("output", OUT("color", [[0, "#1b5f8f"], [0.35, "#6fbfe0"], [0.7, "#d4f1fb"], [1, "#ffffff"]], { edge: 0.05 }), { value: v, alpha: al });
  }, { fps: 24 });
  add("iceShatter", "Ice shatter 8×4 (shards, one-shot)", "oneshot", S84, n => {
    const a = n("vg_shards", { n: 13, len: 0.105, w: 0.03, reach: 0.34, spin: 0.6, grav: 0.35, fade: 0.55, seed: 7 }), b = n("vg_shards", { n: 34, len: 0.035, w: 0.011, reach: 0.4, spin: 1.2, grav: 0.45, fade: 0.45, seed: 15 });
    const mist = n("vg_smoke", { r0: 0.06, r1: 0.32, det: 4, turb: 0.6, fade: 0.1, ease: 0.8, swirl: 0.6, rise: 0, seed: 3 }), ml = n("mul", { in_b: 0.38 }, { a: mist });
    const face = n("mul", { in_b: 0.62 }, { a }), ed = n("mul", { in_b: 0.4 }, { a: [a, "edge"] }), e = n("add", {}, { a: face, b: ed }), m = n("max", {}, { a: e, b }), all = n("max", {}, { a: m, b: ml });
    const star = n("vg_star", { n: 8, inner: 0.1, outer: 0.7, sharp: 5, flash: 0.12, ring: 0, seed: 5 }), f = n("curve", { v0: 1, v1: 0, dur: 0.3 }), st = n("mul", {}, { a: star, b: f }), s = n("max", {}, { a: all, b: st });
    const g = n("st_glow", { thr: 0.45, radius: 12, amt: 0.25, core: 1 }, { x: s });
    n("output", OUT("color", ICE), { value: g });
  });

  /* ======== water, nature, decals ======== */
  add("waterCaustics", "Water caustics 8×4 (loop, tiles)", "loop", S84, n => {
    const c = n("vg_caustics", { scale: 3, speed: 1, width: 0.26, sharp: 2.2, warp: 0.75, layers: 2, seed: 3 }), f = n("vg_caustics", { scale: 6, speed: 1, width: 0.3, sharp: 2.2, warp: 0.8, layers: 1, seed: 8 });
    const fl = n("mul", { in_b: 0.3 }, { a: f }), s = n("add", {}, { a: c, b: fl }), g = n("st_glow", { thr: 0.45, radius: 14, amt: 0.3, core: 1, tile: true }, { x: s });
    n("output", OUT("black", [[0, "#02212e"], [0.3, "#0a6e8c"], [0.6, "#39cfe0"], [0.82, "#c4fff4"], [1, "#ffffff"]], { edge: 0 }), { value: g });
  }, { fps: 20 });
  add("rainRipples", "Rain ripples 8×4: height + normal map (puddles, loop)", "loop", S84, n => {
    const a = n("vg_ripple", { n: 7, rad: 0.26, w: 0.04, waves: 1.6, str: 0.9, seed: 5 }), b = n("vg_ripple", { n: 12, rad: 0.13, w: 0.022, waves: 1.4, str: 0.6, seed: 12 });
    const h = n("lerp", { in_alpha: 0.42 }, { a, b }), s = n("gblur", { radius: 1.2, tile: true }, { x: h });
    n("output", OUT("black", GRAY, { edge: 0, oname: "H" }), { value: s });
    n("output", OUT("normal", GRAY, { edge: 0, nstr: 14, ngreen: "dx", ntile: true, oname: "N" }), { value: s });
  }, { fps: 24 });
  add("rainLoop", "Rain 8×4 (loop, tiles)", "loop", S84, n => {
    const near = n("vg_fall", { n: 18, size: 0.005, speed: 3, wind: 0.12, stretch: 1, tw: 0, layers: 1, seed: 4 }), far = n("vg_fall", { n: 100, size: 0.0035, speed: 2, wind: 0.12, stretch: 0.8, tw: 0, layers: 3, seed: 1 });
    const fl = n("mul", { in_b: 0.7 }, { a: far }), m = n("max", {}, { a: near, b: fl }), g = n("st_glow", { thr: 0.3, radius: 5, amt: 0.6, core: 1, tile: true }, { x: m });
    n("output", OUT("black", [[0, "#0a1626"], [0.5, "#7fa6d6"], [1, "#f2f8ff"]], { edge: 0 }), { value: g });
  });
  add("sakuraPetals", "Falling petals 8×4 (loop, wraps)", "loop", S84, n => {
    const p = { shape: "1", n: 11, size: 0.1, fall: 1, sway: 0.9, flut: 1, seed: 2 }, a = n("vg_leaves", p), far = n("vg_leaves", { shape: "1", n: 18, size: 0.045, fall: 1, sway: 0.7, flut: 1, seed: 9 });
    const cov = n("ax_remap", { i0: 0.05, i1: 0.35 }, { x: a }), farv = n("mul", { in_b: 0.55 }, { a: far }), fc = n("ax_remap", { i0: 0.05, i1: 0.35, o1: 0.8 }, { x: far });
    const b = n("gblur", { radius: 7, tile: true }, { x: cov }), shade = n("ax_remap", { i0: 0.25, i1: 1, o0: 1.05, o1: 0.5 }, { x: b }), v = n("mul", {}, { a, b: shade });
    const val = n("max", {}, { a: v, b: farv }), al = n("max", {}, { a: cov, b: fc });
    n("output", OUT("color", [[0, "#8f2458"], [0.3, "#d95a92"], [0.6, "#ff9ec2"], [1, "#fff4f8"]], { edge: 0.1 }), { value: val, alpha: al });
  }, { fps: 20 });
  add("cracksSpread", "Ground cracks spreading 8×4 (decal)", "oneshot", S84, n => {
    const p = { count: 9, len: 0.42, thick: 0.017, taper: 1.2, wob: 0.5, det: 12, br: 3, blen: 0.5, crater: 0.03, grow: 1, soft: 0.6, seed: 5 };
    const c = n("ck_cracks", p, {}, { anim: { grow: { mode: "linear", a: 0.05, b: 1, ease: "out" } } });
    const heat = n("curve", { v0: 1.15, v1: 0.3, ease: "in" }), nz = n("noise", { kind: "fbm", freq: 6, oct: 4, evolve: 1, seed: 3 }), nr = n("ax_remap", { i0: 0.25, i1: 0.75, o0: 0.55, o1: 1.2, clamp: false }, { x: nz });
    const m = n("mul", {}, { a: c, b: nr }), g = n("st_glow", { thr: 0.1, radius: 13, amt: 1.4, core: 1 }, { x: m }), v = n("mul", {}, { a: g, b: heat }), al = n("max", {}, { a: c, b: v });
    n("output", OUT("color", FIRE), { value: v, alpha: al });
  });
  add("splashImpact", "Splash impact 8×4 (bursts, then dries up)", "oneshot", S84, n => {
    const s = n("sp_splash", { size: 0.12, spikes: 20, slen: 1, swid: 0.6, drops: 48, dsize: 0.9, spread: 1.05, wobble: 0.4, swob: 0.4, soft: 0.04, seed: 7, grow: "life", gtime: 0.3 });
    const nz = n("ax_wnoise", { kind: "smooth", freq: 5, oct: 4, warp: 0.5, evolve: 0, seed: 4 }), e = n("ero_node", { mode: "life", e0: 0, e1: 1, curve: 3, soft: 0.12, edgeW: 0.08, inv: false }, { mask: nz });
    const m = n("mul", {}, { a: s, b: e }), b = n("gblur", { radius: 6 }, { x: m }), l = n("st_light", { az: 125, el: 38, bump: 22, mode: "0", amb: 0.25, mask: false }, { x: b });
    const sp = n("power", { in_b: 14 }, { a: l }), sl = n("mul", { in_b: 0.5 }, { a: sp }), lit = n("mul", { in_b: 0.72 }, { a: l }), v = n("add", {}, { a: lit, b: sl });
    const al = n("ax_remap", { i0: 0.25, i1: 0.6 }, { x: m });
    n("output", OUT("color", [[0, "#2a0206"], [0.35, "#7a0a12"], [0.65, "#c81e28"], [0.88, "#ff6a60"], [1, "#ffe0d8"]]), { value: v, alpha: al });
  }, { fps: 24 });
  add("inkBurst", "Ink burst 8×4 (Splash groups, one-shot)", "oneshot", S84, n => {
    const s = n("sp_splash", { size: 0.11, wobble: 0.5, wdet: 1.8, spread: 1.05, soft: 0.04, seed: 21, spikes: 22, slen: 1, swid: 0.45, stip: 0.2, svar: 1, swob: 0.6, tips: 0.85, tw: 0.7, tl: 1.8, tgap: 0.9, twob: 0.3, drops: 64, dsize: 0.75, dvar: 1, dlen: 2, dwob: 0.5, grow: "life", gtime: 0.35 });
    const nz = n("noise", { kind: "fbm", freq: 5, oct: 5, evolve: 1, seed: 3 }), w = n("distort", { strength: 0.03, mode: "center" }, { src: s, map: nz }), b0 = n("gblur", { radius: 14 }, { x: s }), b = n("mul", {}, { a: b0, b: nz });
    const wash = n("mul", { in_b: 0.9 }, { a: b }), m0 = n("max", {}, { a: w, b: wash }), f = n("curve", { v0: 1, v1: 0, delay: 0.6, dur: 0.4, ease: "in" }), m = n("mul", {}, { a: m0, b: f });
    n("output", OUT("gray"), { value: m });
  }, { fps: 24 });

  /* ======== paths and interface ======== */
  const BRK = 2, S_ = 1;   // point flags of Path Stroke: 1 sharp corner, 2 the stroke ends here, 4 closed
  const path = (pts, more) => { const p = Object.assign({ np: pts.length, mirror: false, width: 0.012, tension: 1, taperS: 0, taperE: 0, soft: 0, glowW: 0.006, glowA: 0, fillA: 0, mode: "0", draw: 1, speed: 1, dash: 0.25 }, more || {}); pts.forEach((q, i) => { p["x" + i] = q[0]; p["y" + i] = q[1]; p["w" + i] = q[2]; p["f" + i] = q[3] || 0; }); return p; };
  AF.presetPath = path;
  const ARROW = [[0.5, 0.94, 0.5, S_], [0.548, 0.82, 1, 0], [0.563, 0.7, 1, S_], [0.5, 0.694, 1, S_ | BRK], [0.5, 0.694, 1, 0], [0.5, 0.09, 1, S_ | BRK], [0.5, 0.272, 1, 0], [0.443, 0.183, 1, S_ | BRK], [0.5, 0.183, 1, 0], [0.443, 0.094, 1, S_ | BRK]];
  add("pathDrawArrow", "Arrow drawing itself 8×4 (Path Stroke)", "oneshot", S84, n => {
    const base = { mirror: true, width: 0.011, mode: "1", speed: 1.25, glowW: 0.012, glowA: 0.5 };
    const a = n("sk_path", path(ARROW, base)), nz = n("noise", { kind: "fbm", freq: 6, oct: 2, evolve: 3, seed: 4 }), wild = n("distort", { strength: 0.05, mode: "center" }, { src: a, map: nz });
    const w = n("mul", { in_b: 0.35 }, { a: wild }), m = n("max", {}, { a, b: w });
    const g = n("st_glow", { thr: 0.25, radius: 20, amt: 0.8, core: 1 }, { x: m }), f = n("curve", { v0: 1.3, v1: 0.85, ease: "in" }), v = n("mul", {}, { a: g, b: f });
    n("output", OUT("black", GOLD), { value: v });
  });
  add("pathRuneDash", "Energy running along a rune 8×4 (Path Stroke)", "loop", S84, n => {
    const RUNE = [[0.5, 0.9, 0.3, S_], [0.5, 0.1, 0.3, S_ | BRK], [0.5, 0.74, 1, S_], [0.7, 0.54, 1, S_], [0.5, 0.34, 1, S_], [0.3, 0.54, 1, S_], [0.5, 0.74, 1, S_ | BRK], [0.24, 0.78, 0.3, S_], [0.4, 0.64, 1, S_ | BRK], [0.76, 0.78, 0.3, S_], [0.6, 0.64, 1, S_ | BRK], [0.26, 0.26, 0.3, S_], [0.5, 0.2, 1, S_], [0.74, 0.26, 0.3, S_ | BRK]];
    const base = n("sk_path", path(RUNE, { width: 0.014 })), dash = n("sk_path", path(RUNE, { width: 0.02, mode: "3", dash: 0.22, speed: 1 }));
    const dim = n("mul", { in_b: 0.45 }, { a: base }), tail = n("st_echo", { copies: "6", spacing: 0.016, decay: 0.75, mode: "0" }, { x: dash }), m = n("max", {}, { a: dim, b: tail });
    const ring = n("shape", { shape: "ring", size: 0.43, thick: 0.004, soft: 0.002 }), rl = n("mul", { in_b: 0.4 }, { a: ring }), all = n("max", {}, { a: m, b: rl });
    const g = n("st_glow", { thr: 0.2, radius: 18, amt: 0.8, core: 1 }, { x: all });
    n("output", OUT("black", ARCANE), { value: g });
  });
  /* glowing arcs, random atlas 2×2 (electricity or runes for Niagara), after Julien's references: white strokes with a glow, gothic arch.
     Every cell is its own variation: the arch points move (per-setting ranges), the noises get a new seed. */
  const ARCS = [[0.8, 0.1, 0.2, 0], [0.82, 0.4, 1, 0], [0.74, 0.68, 1.1, 0], [0.5, 0.93, 0.5, S_ | BRK], [0.66, 0.16, 0.15, 0], [0.66, 0.46, 0.8, 0], [0.58, 0.64, 0.8, 0], [0.5, 0.74, 0.3, S_ | BRK], [0.5, 0.58, 0.7, S_], [0.56, 0.45, 1, S_], [0.5, 0.32, 0.7, S_ | BRK]];
  add("pathArcsAtlas", "Glowing arcs atlas 2×2 (Random atlas, Path Stroke)", "loop", { cols: 2, rows: 2, cell: 512, fps: 12, quality: 2 }, n => {
    const arc = n("sk_path", path(ARCS, { mirror: true, width: 0.011, taperS: 0.3 }), {}, { vary: { y3: [0.84, 0.95, 0], x1: [0.7, 0.88, 0], x2: [0.6, 0.84, 0], y2: [0.58, 0.78, 0], x5: [0.58, 0.72, 0], y7: [0.66, 0.84, 0], y8: [0.5, 0.64, 0], x9: [0.53, 0.62, 0], width: [0.008, 0.013, 0] } });
    const al = n("append", {}, { x: [arc, "along"] }, { preview: false }), cut = n("noise", { kind: "fbm", freq: 8, oct: 2, evolve: 2, seed: 7 }, { uv: al }), lv = n("remap", { lo: 0.25, hi: 0.6 }, { x: cut }), m = n("mul", {}, { a: arc, b: lv });
    const nz = n("noise", { kind: "fbm", freq: 16, oct: 4, evolve: 2, seed: 3 }), d = n("distort", { strength: 0.015, mode: "center", angle: 90 }, { src: m, map: nz }, { vary: { strength: [0.004, 0.024, 0] } });
    const g = n("st_glow", { thr: 0.12, radius: 24, amt: 1.9, core: 1 }, { x: d });
    n("output", OUT("gray", GRAY, { edge: 0.04 }), { value: g });
  }, { vary: true, stillT: 0.5, varyMoment: 0.3, varyTurn: false });
  add("cooldownRing", "Cooldown ring 8×4 (UI)", "oneshot", S84, n => {
    const c = n("vg_clock", { mode: "life", ustart: 90, dir: "1", glow: 0.25, soft: 0.004, inner: 0.74, outer: 0.86, ticks: 0 });
    const track = n("shape", { shape: "ring", size: 0.4, thick: 0.03, soft: 0.002 }), tl = n("mul", { in_b: 0.24 }, { a: track }), rim = n("shape", { shape: "ring", size: 0.452, thick: 0.0025, soft: 0.002 }), rl = n("mul", { in_b: 0.65 }, { a: rim });
    const ticks = n("ax_rays", { count: 24, width: 0.09, wrand: 0, inner: 0.335, len: 0.018, lrand: 0, taper: 0, soft: 0.1, flick: 0 }), k = n("mul", { in_b: 0.7 }, { a: ticks });
    const ang = n("gradient", { kind: "angular", rot: -90 }), an = n("ax_remap", { o0: 0.86, o1: 0.5 }, { x: ang }), body = n("mul", {}, { a: c, b: an }), a = n("add", {}, { a: body, b: [c, "edge"] }), b = n("max", {}, { a: tl, b: rl }), d = n("max", {}, { a: b, b: k }), m = n("max", {}, { a, b: d });
    const g = n("st_glow", { thr: 0.5, radius: 14, amt: 0.4, core: 1 }, { x: m });
    n("output", OUT("black", GOLD), { value: g });
  }, { fps: 24 });
  add("chargeBar", "Charge bar filling up 8×4 (Fmod + Step, UI)", "oneshot", S84, n => {
    const uv = n("uv"), sp = n("split", {}, { uv }), k = n("ax_remap", { i0: 0.05, i1: 0.95, o0: 0, o1: 10 }, { x: [sp, "x"] }), fm = n("um_fmod", { in_b: 1 }, { a: k }), gap = n("um_step", { in_y: 0.14 }, { x: fm });
    const up = n("um_round", { m: "1" }, { x: k }), lv = n("div", { in_b: 10 }, { a: up }), t = n("time"), on = n("um_step", {}, { y: [sp, "x"], x: t });
    const band = n("ax_remap", { i0: 0.36, i1: 0.64, curve: "bump", pow: 1 }, { x: [sp, "y"] }), bar = n("ax_remap", { i0: 0.02, i1: 0.1 }, { x: band }), gloss = n("ax_remap", { i0: 0, i1: 1, o0: 0.55, o1: 1 }, { x: band });
    const seg = n("mul", {}, { a: gap, b: bar }), lit = n("lerp", { in_a: 0.1, in_b: 1 }, { alpha: on }), a = n("mul", {}, { a: seg, b: lit }), al = n("mul", {}, { a, b: gloss });
    const g = n("st_glow", { thr: 0.3, radius: 12, amt: 0.7, core: 1 }, { x: al });
    n("output", OUT("black", [[0, "#ff2447"], [0.35, "#ff8a1f"], [0.65, "#ffe04a"], [1, "#4dffa0"]], { edge: 0.02 }), { value: lv, alpha: g });
  }, { fps: 24 });
  add("leafAtlas", "Leaf patterns atlas 2×2 (Random atlas, Random Tile)", "loop", { cols: 2, rows: 2, cell: 512, fps: 8, quality: 2 }, n => AF.presetLeaves(n, 3, OUT), { vary: true, stillT: 0, varyMoment: 0 });
})();
