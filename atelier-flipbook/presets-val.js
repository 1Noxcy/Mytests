/* VFX All-in-One · presets-val.js (v128 to v130) — a few effects studied frame by frame from gameplay clips of Valorant listed on gamevfxdb.com, rebuilt from zero with the nodes of the tool.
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
  // eat > 0: holes open everywhere until nothing is left (same first frame as the loop)
  const pool = (n, eat) => {
    const w = n("warp", { strength: 0.1, wscale: 4, evolve: 0, seed: 6 }), w2 = n("warp", { strength: 0.02, wscale: 9, evolve: 1, seed: 2 }, { uv: w }), r = n("gradient", { kind: "radial" }, { uv: w2 }), body = remap(n, r, 0.1, 0.112), hw = n("warp", { strength: 0.06, wscale: 7, evolve: 0, seed: 3 }), pick = remap(n, n("ax_cells", { kind: "flat", freq: 9, jit: 1, seed: 3 }, { uv: hw }), 0.55, 0.6), hole = mul(n, remap(n, n("ax_cells", { kind: "blob", freq: 9, jit: 1, seed: 3 }, { uv: hw }), 0.66, 0.7), pick), near = remap(n, r, 0.28, 0.2), cut = mul(n, hole, near);
    const nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.9, evolve: 1, seed: 9 }), wave = remap(n, nz, 0.3, 0.7, { o0: 0, o1: 0.42 }), crest = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 2, warp: 0.8, evolve: 1, seed: 5 }), line = remap(n, crest, 0.78, 0.98, { o1: 0.3 }), rim = remap(n, r, 0.42, 0.12, { o1: 0.62 });
    let a = n("saturate", {}, { x: sub(n, body, cut) });
    if (eat) { const big = n("ax_wnoise", { kind: "smooth", freq: 5, oct: 3, warp: 0.5, evolve: 0, seed: 21 }), left = n("curve", { v0: 0, v1: 1, delay: 0.02, dur: 0.96, ease: "lin" }); a = mul(n, a, n("cc_code", { ret: "1", code: "// A: noise, B: progress. The borders get softer at the end\nfloat lim = lerp(0.1, 0.85, B);\nreturn smoothstep(lim, lim + lerp(0.02, 0.2, B), A);" }, { a: big, b: left })); }
    n("output", COLOR([[0, "#0c6a30"], [0.3, "#0c8a40"], [0.55, "#16a838"], [0.8, "#2ec820"], [1, "#4ee424"]], { edge: 0 }), { value: add(n, add(n, wave, line), rim), alpha: a });
  };
  flip("acidPool", "Acid pool (from above, loop)", "loop", { cols: 4, rows: 4, cell: 512, fps: 8 }, n => pool(n, false));
  flip("acidPoolEnd", "Acid pool drying (holes grow)", "oneshot", { cols: 4, rows: 4, cell: 512, fps: 24 }, n => pool(n, true));
  // one splash standing on the ground: a crown of liquid, a puffy mass, then threads that curl and thin out
  flip("acidCrown", "Acid splash (crown, then curling threads)", "oneshot", { fps: 40 }, n => {
    const uv = n("warp", { strength: 0.03, wscale: 4, evolve: 0, seed: 3 }), curl = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 1, warp: 0.8, evolve: 1, seed: 8 }), puff = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.6, evolve: 1, seed: 15 });
    const crown = n("cc_code", { ret: "1", code: "// a wall of liquid with thin tips: the hollows between the tips are round\nfloat y = UV.y - 0.05;\nfloat x = (UV.x - 0.5) / (1 + y + 6 * y * y);\nfloat h = 0.12;\nfor (int i = 0; i < 5; i++) {\n  float k = (i + 0.5) / 5.0;\n  float r = frac(sin(i * 12.9898 + 4.1) * 43758.5453);\n  float px = (k - 0.5) * 0.52 + (r - 0.5) * 0.06;\n  h = max(h, (0.24 + 0.42 * r) * exp(-abs(x - px) * 15));\n}\nh *= saturate(1 - pow(abs(x) / 0.3, 3)) * smoothstep(0, 0.2, Time + 0.05);\nreturn smoothstep(0, 0.035, h - y);" }, { uv });
    const a = n("cc_code", { ret: "1", code: "// A: crown, B: curling noise, C: puffy noise\nfloat y = UV.y;\nfloat x = UV.x - 0.5;\nfloat d = 1 - x * x * 8 - pow((y - 0.32) / 0.4, 2) + (C - 0.5) * 2;\nfloat mass = smoothstep(0.3, 0.42, d) * smoothstep(0.14, 0.36, Time);\nfloat body = max(A * (1 - smoothstep(0.3, 0.55, Time)), mass);\nfloat thin = lerp(0.6, 0.012, pow(smoothstep(0.28, 1, Time), 0.6));\nfloat thread = smoothstep(0, 0.025, thin - abs(B - 0.5));\nreturn body * thread * smoothstep(0.04, 0.3, y + 0.25 * (C - 0.5)) * (1 - smoothstep(0.88, 1, Time));" }, { a: crown, b: curl, c: puff });
    const v = n("cc_code", { ret: "1", code: "return saturate(UV.y * 0.75 + (A - 0.5) * 0.9 + 0.25 * Time);" }, { a: puff });
    n("output", COLOR([[0, "#46f04a"], [0.35, "#28d650"], [0.7, "#16b04e"], [1, "#0a8450"]], { edge: 0 }), { value: v, alpha: a });
  });
  tex("acidBubble", "Acid bubble (half ball on a pool)", n => {
    const d = n("shape", { shape: "circle", size: 0.36, soft: 0.006, offY: -0.34 }), lit = n("shape", { shape: "circle", size: 0.3, soft: 0.16, offX: -0.05, offY: -0.22 }), v = n("gradient", { kind: "linear" });
    n("output", COLOR([[0, "#2cc83a"], [0.5, "#4ade3a"], [1, "#8cf85a"]], { edge: 0 }), { value: lit, alpha: mul(n, d, remap(n, v, 0.1, 0.2)) });
  });

  /* ======== nova pulse ======== */
  // the whole life of the light: a pink glow, a wide dark bell on the ground, a column tied with one dark ribbon that leaves the ground, then a funnel that closes
  flip("novaPillar", "Nova pillar (bell, ribbon, funnel)", "oneshot", { fps: 52, cell: 384 }, n => {
    const w = n("warp", { strength: 0.016, wscale: 4, evolve: 1, seed: 4 });
    const form = n("cc_code", { ret: "1", code: "// across the shape: -1 and 1 on its borders. Bell, column, funnel, closed bulb\nfloat y = UV.y;\nfloat bell = 0.18 + 0.28 * (1 - smoothstep(0.04, 0.44, y)) * smoothstep(0, 0.1, Time) * (1 - smoothstep(0.24, 0.38, Time));\nfloat funnel = 0.085 + 0.25 * smoothstep(0.22, 0.84, y);\nfloat bulb = 0.3 * sqrt(saturate(1 - pow((y - 0.55) / 0.27, 2)));\nfloat w = lerp(bell, funnel, smoothstep(0.4, 0.58, Time));\nw = lerp(w, bulb, smoothstep(0.88, 0.98, Time));\nfloat sway = 0.03 * sin(y * 8 - Time * 10) * smoothstep(0.3, 0.45, Time) * (1 - smoothstep(0.6, 0.75, Time));\nreturn clamp((UV.x - 0.5 - sway) / max(w, 0.001), -4, 4);" }, { uv: w });
    const nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.8, evolve: 0.5, seed: 12 });
    const band = n("cc_code", { ret: "1", code: "// one wide ribbon rolled around the column, with openings that close toward the sides\nfloat a = asin(clamp(B, -1, 1));\nfloat y = UV.y;\nfloat s = sin(y * 11 + a * 0.75 - 0.9 * cos(a) + (A - 0.5) * 4.5 - Time * 8);\nfloat lim = -0.05 - 0.85 * abs(sin(a * 0.7 + y * 5 + 0.9 + Time * 2));\nlim += 2.2 * smoothstep(0.56, 0.76, Time);\nfloat r = smoothstep(lim, lim + 0.16, s) * smoothstep(0.03, 0.14, Time);\nfloat low = smoothstep(0.4, 0.33, y + 0.05 * B * B - 0.12 * smoothstep(0.1, 0.2, Time) + 0.15 * (A - 0.5)) * smoothstep(0.06, 0.13, Time) * (1 - smoothstep(0.3, 0.42, Time));\nreturn max(r, low);" }, { a: nz, b: form });
    const heat = n("cc_code", { ret: "1", code: "// A: noise, B: across, C: ribbon. Pale pink light, then coral with a yellow heart\nfloat x = B;\nfloat y = UV.y;\nfloat late = smoothstep(0.5, 0.68, Time);\nfloat r = length(float2(x * 0.8, (y - 0.4) / 0.34));\nfloat start = lerp(0.58, 0.32, smoothstep(0.7, 0.94, Time));\nfloat pour = 0.3 + 0.54 * smoothstep(start, start + 0.36, y + (A - 0.5) * 0.7 + 0.05 * sin(y * 14 + x * 3 - Time * 14));\nfloat2 q = float2((x + 0.15) * 0.3, (y - 0.4) / 0.9);\npour = max(pour, 0.85 * smoothstep(0.075, 0.055, length(q)) * (1 - smoothstep(0.74, 0.84, Time)));\nfloat v = lerp(0.42 + (0.24 + 0.2 * smoothstep(0.12, 0.3, Time)) * exp(-r * r * 1.3) + (A - 0.5) * 0.3, pour, late);\nv *= lerp(1, 0.3, smoothstep(0.55, 0.95, abs(x)));\nreturn saturate(lerp(v, 0.02 + 0.12 * A, C));" }, { a: nz, b: form, c: band });
    const mask = n("cc_code", { ret: "1", code: "// A: across, B: noise. The bottom leaves the ground ; one almond hole in the bell\nfloat x = A;\nfloat y = UV.y;\nfloat lo = lerp(0, 0.17, smoothstep(0.26, 0.38, Time)) + 0.05 * smoothstep(0.45, 0.7, Time);\nfloat soft = lerp(0.03, 0.15, smoothstep(0.3, 0.6, Time));\nfloat side = smoothstep(0, lerp(0.1, 0.36, smoothstep(0.45, 0.8, Time)), 1 - abs(x));\nfloat foot = smoothstep(lo, lo + soft, y - 0.03 * x - 0.09 * x * x * (1 - smoothstep(0.3, 0.45, Time)) + (B - 0.5) * 0.1 * smoothstep(0.2, 0.4, Time));\nfloat2 q = float2((UV.x - 0.66) / 0.15, (y - 0.12 - 0.1 * (UV.x - 0.66)) / 0.035);\nfloat hole = smoothstep(1.2, 0.8, dot(q, q)) * smoothstep(0.12, 0.18, Time) * (1 - smoothstep(0.26, 0.34, Time));\nreturn side * foot * (1 - hole) * smoothstep(lerp(0.3, 1, smoothstep(0, 0.14, Time)), lerp(0.05, 0.8, smoothstep(0, 0.14, Time)), y) * smoothstep(0, 0.05, Time) * (1 - smoothstep(0.96, 1, Time * 1.03));" }, { a: form, b: nz });
    n("output", COLOR([[0, "#320050"], [0.15, "#500a7c"], [0.25, "#8e36b0"], [0.38, "#e25cb0"], [0.52, "#f56878"], [0.66, "#ff9c62"], [0.8, "#ffe050"], [1, "#fffcd8"]], { edge: 0 }), { value: heat, alpha: mask });
  });
  // the explosion: an arch of ragged orange fire, a hot flame at the feet, a splash of light on the floor
  flip("novaBurst", "Nova burst (orange arch, hot foot)", "oneshot", { fps: 60, cell: 384 }, n => {
    const w = n("warp", { strength: 0.07, wscale: 5, evolve: 0.5, seed: 9 }), nz = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 3, warp: 0.6, evolve: 0.6, seed: 6 });
    const v = n("cc_code", { ret: "1", code: "// A: noise. A soft shell that opens and tears, a flame at the feet\nfloat x = UV.x - 0.5;\nfloat y = UV.y;\nfloat open = lerp(0.12, 0.34, 1 - pow(1 - Time, 2));\nfloat d = length(float2(x, y * 0.95));\nfloat arch = exp(-pow((d - open) / lerp(0.09, 0.035, Time), 2)) * lerp(0.72, 0.5, Time);\nfloat fill = smoothstep(open + 0.04, open - 0.08, d) * 0.5 * (1 - smoothstep(0.05, 0.35, Time));\nfloat tear = smoothstep(lerp(0.05, 0.5, smoothstep(0.1, 0.6, Time)), lerp(0.4, 0.7, Time), A);\nfloat foot = exp(-pow(x / (0.035 + 0.1 * exp(-y * 16)), 2)) * smoothstep(lerp(0.3, 0.2, Time), 0, y) * 1.25;\nfloat o = max(max(arch, fill) * tear, foot * (0.75 + 0.5 * A));\nreturn saturate(o * smoothstep(0, 0.05, y + 0.04 * A) * (1 - smoothstep(0.6, 1, Time)));" }, { a: nz, uv: w });
    n("output", COLOR([[0, "#d03c1c"], [0.45, "#ec5a2a"], [0.7, "#fa8a22"], [0.88, "#ffd048"], [1, "#fffa9c"]], { edge: 0 }), { value: v, alpha: remap(n, v, 0.04, 0.6) });
  });
  // razor-thin star: a long line across, a shorter one down
  tex("thinStar", "Thin star (long line across)", n => {
    const v = n("cc_code", { ret: "1", code: "float2 p = abs(UV - 0.5);\nfloat k = saturate(1 - p.x / 0.49);\nfloat j = saturate(1 - p.y / 0.3);\nfloat h = exp(-p.y / (0.001 + 0.006 * k)) * k * k;\nfloat w = exp(-p.x / (0.001 + 0.006 * j)) * j * j;\nfloat r = length(p);\nreturn saturate(max(h, w) + exp(-r * 45) + 0.03 * exp(-r * 14));" }); n("output", MASK({ edge: 0 }), { value: v });
  });
  // matter pushed out of the golden circle: sharp inside, long and soft outside, uneven
  tex("novaBand", "Nova band (violet, outside of a circle)", n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.6, evolve: 0, seed: 17 }), v = n("cc_code", { ret: "1", code: "// the width changes slowly around the circle\nfloat2 p = UV - 0.5;\nfloat r = length(p);\nfloat a = atan2(p.y, p.x);\nfloat m = 0.5 + 0.25 * sin(a * 2 + 1) + 0.25 * sin(a * 3 + 4);\nfloat w = 0.05 + 0.07 * m;\nreturn saturate(smoothstep(0.335, 0.365, r) * pow(saturate(1 - (r - 0.36) / w), 1.5) * (0.75 + 0.6 * (A - 0.3)));" }, { a: nz });
    n("output", COLOR([[0, "#50108a"], [1, "#7c28c4"]], { edge: 0 }), { value: nz, alpha: v });
  });
  // a low wall of pink light behind the center: a sprite, so that it never hides what stands in the middle
  tex("pinkWall", "Pink light wall (low, wide card)", n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.4, evolve: 0, seed: 3 }, { uv: n("uv", { tileX: 1, tileY: 3 }) }), v = n("cc_code", { ret: "1", code: "float x = abs(UV.x - 0.5) * 2;\nfloat y = UV.y;\nfloat top = 0.9 - 0.25 * x * x;\nfloat side = smoothstep(1, 0.72, x);\nfloat wall = smoothstep(top, top - 0.55, y) * smoothstep(0.02, 0.3, y);\nfloat hot = exp(-x * x * 24) * smoothstep(0.7, 0.2, y);\nreturn saturate((0.4 + 0.45 * hot + (A - 0.5) * 0.9) * wall * side);" }, { a: nz });
    n("output", COLOR([[0, "#4a1080"], [0.25, "#7e2a98"], [0.5, "#c85ca4"], [0.75, "#f08cc0"], [1, "#ffdcec"]], { edge: 0 }), { value: v, alpha: remap(n, v, 0.02, 0.5) });
  });
  // a stroke of paint: forked ends, smoky inner side (V = 0 is the inner side)
  tex("tornStroke", "Brush stroke (soft inner side)", n => {
    const nz = n("noise", { kind: "fbm", freq: 4, oct: 2, evolve: 0, seed: 11 }, { uv: n("uv", { tileX: 1.5, tileY: 0.3 }) }), v = n("cc_code", { ret: "1", code: "float y = UV.y + (A - 0.5) * 0.35;\nreturn smoothstep(0.02, 0.5, y) * smoothstep(1.02, 0.94, y);" }, { a: nz });
    n("output", MASK({ edge: 0 }), { value: v });
  });
  // dissolve map for a brush stroke: its inner side goes first, so the stroke gets thinner before it breaks
  tex("thinOut", "Thin out (dissolve map, from one side)", n => {
    const nz = n("noise", { kind: "fbm", freq: 5, oct: 2, evolve: 0, seed: 23 }, { uv: n("uv", { tileX: 1.5, tileY: 0.3 }) }); n("output", MASK({ edge: 0 }), { value: n("cc_code", { ret: "1", code: "return saturate(UV.y * 0.85 + (A - 0.5) * 0.5 + 0.05);" }, { a: nz }) });
  });
  // violet matter turning on the ground, empty in the middle
  tex("novaWave", "Nova wave (violet matter, from above)", n => {
    const tw = n("ax_twirl", { rad: 0.55, in_amt: 0.45 }), nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 3, warp: 0.7, evolve: 0, seed: 7 }, { uv: tw }), st = n("ax_streak", { dir: "around", count: 9, stretch: 1, speed: 0, wob: 0.4, thin: 0.1, seed: 5 }, { uv: tw }), r = radial(n), out = remap(n, add(n, r, mul(n, nz, 0.16)), 0.18, 0.32), hole = remap(n, add(n, r, mul(n, nz, 0.4)), 0.95, 0.62), a = mul(n, out, hole);
    n("output", COLOR([[0, "#3a0060"], [0.5, "#560c84"], [1, "#741fae"]], { edge: 0 }), { value: add(n, mul(n, nz, 0.5), mul(n, st, 0.6)), alpha: mul(n, a, remap(n, add(n, nz, mul(n, st, 0.5)), 0.3, 0.6, { o0: 0.55 })) });
  });
  // a thin golden circle, stronger in five places
  tex("goldOrbit", "Golden orbit (thin circle, five glints)", n => {
    const l = ring(n, 0.455, 0.0035, 0.0015), k = n("rr_repeat", { n: 5, rad: 0.455, sc: 1 }), g = n("shape", { shape: "circle", size: 0.0, soft: 0.15 }, { uv: k }), pw = add(n, mul(n, g, 2.4), n("constant", { value: 0.03 })); n("output", MASK({ edge: 0 }), { value: glow(n, mul(n, l, pw), 3, 0.5) });
  });
  // threads of gold thrown around the center: tilted arcs, the texture runs along them once
  mesh("goldThreads", "Golden threads (tilted arcs)", n => {
    const T1 = { width: 3.6, segs: 72, wsegs: 1, shape: "taper", taperLen: 0.25 }, A = (r, a0, a1, p) => move(n, sweep(n, arc(n, r, a0, a1), RIB, T1), p);
    const g = (l) => { let a = l.map(x => A(...x)); while (a.length > 1) { const b = []; for (let i = 0; i < a.length; i += 4) b.push(a.length - i > 1 ? merge(n, ...a.slice(i, i + 4)) : a[i]); a = b; } return a[0]; };
    return g([[110, -30, 160, { roll: 38, uz: 30 }], [150, 60, 250, { roll: -52, pitch: 20, uz: 50 }], [90, 180, 340, { roll: 75, uz: 60, uy: 30 }], [190, 100, 260, { roll: 16, pitch: -14, uz: 40 }], [130, 210, 380, { roll: 62, pitch: 40, uz: 70, ux: -30 }], [170, -80, 60, { roll: -30, pitch: 30, uz: 60 }], [70, 0, 150, { roll: 88, pitch: 20, uz: 70, uy: -40 }]]);
  });

  const WIRE = { profile: "tube", facing: "follow", up: "Z", radius: 1.6, sides: 5, segs: 90, wStart: 0.05, wEnd: 0.05, shape: "taper", taperLen: 0.3 };
  // tall loops of gold around the light, seen from every side
  mesh("goldHoops", "Golden hoops (tall thin loops)", n => {
    const H = (r, a0, a1, p) => move(n, sweep(n, arc(n, r, a0, a1), WIRE), p);
    return merge(n, H(225, -40, 175, { pitch: 90, uz: 150 }), H(205, 60, 260, { pitch: 90, yaw: 35, uz: 150 }), H(240, 150, 290, { pitch: 90, yaw: -25, uz: 150 }));
  });
  mesh("goldKnot", "Golden knot (small thin loops)", n => {
    const H = (r, a0, a1, p) => move(n, sweep(n, arc(n, r, a0, a1), WIRE, { radius: 1.3 }), p);
    return merge(n, merge(n, H(110, 200, 420, { pitch: 90, yaw: -15, uz: 110, uy: 50 }), H(130, -30, 190, { pitch: 80, yaw: -50, uz: 120, uy: -60 }), H(95, 0, 230, { pitch: 25, uz: 30 }), H(170, 10, 160, { pitch: 60, yaw: 70, uz: 130 })), H(75, 90, 330, { pitch: 90, yaw: 60, uz: 80, uy: 20 }));
  });
  // one tall loop that hangs above the ground
  mesh("goldHalo", "Golden halo (one upright circle)", n => move(n, sweep(n, arc(n, 100, 20, 378), WIRE, { radius: 0.85, shape: "const", segs: 128 }), { pitch: 90 }));
  const seg = (n, a, b, r, p) => sweep(n, n("mcline", { ux0: a[0], uy0: a[1], uz0: a[2], ux1: b[0], uy1: b[1], uz1: b[2], n: 8 }), WIRE, Object.assign({ radius: r, segs: 6, sides: 4, wStart: 0.1, wEnd: 0.1, taperLen: 0.5 }, p || {}));
  const all = (n, l) => { while (l.length > 1) { const b = []; for (let i = 0; i < l.length; i += 4) b.push(l.length - i > 1 ? merge(n, ...l.slice(i, i + 4)) : l[i]); l = b; } return l[0]; };
  // long loops thrown in every direction, and straight strokes that cross at the center
  mesh("goldLoops", "Golden loops (long arcs, strokes at the center)", n => {
    const H = (r, a0, a1, p) => move(n, sweep(n, arc(n, r, a0, a1), WIRE, { radius: 2, wStart: 0.1, wEnd: 0.1, taperLen: 0.5 }), p);
    return merge(n, merge(n, merge(n, H(190, -70, 110, { pitch: 90, uz: 170, uy: 70 }), H(210, 70, 250, { pitch: 90, yaw: 25, uz: 190, uy: -80 }), H(150, 180, 380, { pitch: 80, yaw: -35, uz: 150, uy: 110 }), H(140, 0, 200, { pitch: 100, yaw: 40, uz: 140, uy: -120 })), H(260, -60, 60, { pitch: 70, yaw: 15, uz: 160 })), H(170, 30, 210, { pitch: 20, roll: 25, uz: 60 }), H(110, 160, 400, { pitch: 75, yaw: 70, uz: 110 }), all(n, [[[0, -70, 10], [20, 90, 80]], [[10, 80, 5], [0, -95, 50]], [[0, -30, 0], [0, 50, 140]], [[-30, -90, 35], [0, 70, 15]]].map(([a, b]) => seg(n, a, b, 1.6))));
  });
  // lightning between bright nodes: spikes on each node, hairlines from one to the next
  mesh("goldShards", "Golden lightning (nodes and hairlines)", n => {
    const N = [[0, -215, 120], [0, -95, 150], [10, 45, 215], [0, 150, 170], [0, 235, 95], [-150, 60, 6], [0, -170, 10]], l = [];
    const mix = (p, q, k) => p.map((v, j) => v + (q[j] - v) * k), L = [0.6, 0.3, 0.42, 0.66, 0.26, 0.3, 0.5];
    N.forEach((p, i) => { const q = N[(i + 1) % 7], o = N[(i + 6) % 7], a = i * 1.9 + 0.4; l.push(seg(n, p, mix(p, q, L[i] * 0.8), 1.8, { wStart: 1, wEnd: 0 }), seg(n, p, mix(p, o, L[(i + 3) % 7] * 0.7), 1.8, { wStart: 1, wEnd: 0 }), seg(n, p, [p[0], p[1] + 38 * Math.cos(a), p[2] + 38 * Math.sin(a)], 2.2, { wStart: 1, wEnd: 0 })); if (i === 1 || i === 4) l.push(seg(n, p, q, 0.5, { shape: "const" })); });
    return all(n, l);
  });
  // a half circle of violet strokes standing on the floor, one drawn line on the ground in front
  const PAINT = { profile: "ribbon", align: "center", facing: "fixed", up: "Z", double: true, segs: 64, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5 };
  mesh("novaCrescents", "Crescents (half circle of strokes)", n => { const C = (r, a0, a1, w, p) => move(n, sweep(n, arc(n, r, a0, a1), PAINT, { width: w }), p); return merge(n, C(100, -96, 18, 26, { pitch: 90 }), C(103, -4, 48, 13, { pitch: 90 }), C(98, -97, -60, 16, { pitch: 90 })); });
  mesh("novaArcRight", "Crescent, right side", n => move(n, sweep(n, arc(n, 100, 12, 97), PAINT, { width: 25 }), { pitch: 90 }));
  mesh("novaShards", "Shards (inner half circle, line on the floor)", n => { const C = (r, a0, a1, w, p) => move(n, sweep(n, arc(n, r, a0, a1), PAINT, { width: w }), p); return merge(n, merge(n, C(72, 42, 94, 26, { pitch: 90, yaw: 20 }), C(66, 8, 52, 18, { pitch: 90, yaw: 20 }), C(71, -34, 14, 14, { pitch: 90, yaw: 20 }), C(73, -94, -34, 28, { pitch: 90, yaw: 20 })), C(80, 125, 186, 26, { uz: 1 }), C(76, 170, 240, 22, { uz: 1 })); });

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
      { name: "Bubbles", tex: "tex:acidBubble", spawn: "rate", delay: 0.55, emit: 3.2, rate: 26, life: 0.7, lifeVar: 0.35, size: 34, sizeVar: 0.5, s0: 0.2, s1: 1, pz: 2, shape: "disc", radius: 250, bottom: true, blend: "alpha", bright: 1.1, fin: 0.05, fout: 0.08 },
      { name: "Drops", tex: "tex:softGlow", delay: 0.12, count: 44, life: 0.8, lifeVar: 0.4, size: 12, sizeVar: 0.6, s1: 0.4, ease: "lin", pz: 20, shape: "disc", radius: 190, vel: "cone", cone: 90, speed: 420, speedVar: 0.5, grav: -1100, blend: "alpha", bright: 2, c0: "#5cf03a", c1: "#2cc83a", fout: 0.2 },
      { name: "Splash, far", tex: "acidCrown", delay: 0.17, count: 28, life: 0.62, lifeVar: 0.3, size: 185, sizeVar: 0.4, s0: 0.6, s1: 1.12, pz: -10, shape: "disc", radius: 285, vel: "radial", flat: 1, speed: 80, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Splash, middle", tex: "acidCrown", count: 8, life: 0.5, lifeVar: 0.25, size: 150, sizeVar: 0.3, s0: 0.5, s1: 1.1, pz: -8, shape: "disc", radius: 80, vel: "radial", flat: 1, speed: 260, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Pool", tex: "acidPool", delay: 0.13, life: 4, size: 780, s0: 0.05, s1: 1, ease: "pop", pz: 2, align: "ground", sub: "fps", blend: "alpha", bright: 1.05, fout: 0 },
      { name: "Pool, drying", tex: "acidPoolEnd", delay: 4.13, life: 0.66, size: 780, s0: 1, s1: 1, pz: 2, align: "ground", blend: "alpha", bright: 1.05, fout: 0.1 },
      { name: "Green light", tex: "tex:softGlow", delay: 0.1, life: 4.4, size: 800, pz: 1, align: "ground", bright: 0.35, c0: "#4af02a", c1: "#2cc83a", fin: 0.08, fout: 0.2 } ] },
    novapulse: { name: "Nova pulse", dur: 1.7, cam: { yaw: 0, pitch: -9, dist: 1150, tz: 170 }, layers: [
      { name: "Star", tex: "tex:thinStar", delay: 0.38, life: 0.62, size: 520, s0: 0.7, s1: 1, ease: "pop", pz: 215, vel: "cone", cone: 0, speed: 760, speedVar: 0, drag: 4, bright: 2.4, c0: "#ffd08a", c1: "#d8803a", fin: 0.05, fout: 0.08 },
      { name: "Small stars", tex: "tex:thinStar", delay: 0.68, count: 3, life: 0.32, lifeVar: 0.1, size: 260, sizeVar: 0.4, s0: 0.6, s1: 1, ease: "pop", pz: 350, shape: "sphere", radius: 110, bright: 2.6, c0: "#ffc46a", c1: "#ff9a4a", fin: 0.1, fout: 0.15 },
      { name: "Burst, stars", tex: "tex:thinStar", delay: 1.03, count: 40, life: 0.24, lifeVar: 0.45, size: 150, sizeVar: 0.7, s0: 1, s1: 0.5, pz: 140, shape: "sphere", radius: 300, vel: "radial", speed: 160, speedVar: 0.6, drag: 5, bright: 4, c0: "#ffd45a", c1: "#ffa03a", fout: 0.4 },
      { name: "Burst, lightning", mesh: "mesh:goldShards", tex: "tex:plainLight", delay: 1.03, life: 0.17, mscale: 1.6, s0: 0.92, s1: 1.15, bright: 1.3, c0: "#ffe030", c1: "#ffc02a", fout: 0.45 },
      { name: "Burst, arch of fire", tex: "novaBurst", delay: 1.03, life: 0.15, size: 780, s0: 1, s1: 1, bottom: true, pz: 0, blend: "alpha", bright: 1.4, fout: 0.2 },
      { name: "Burst, sheet on the floor", tex: "tex:softGlow", delay: 1.03, life: 0.16, size: 560, s0: 0.7, s1: 1.2, pz: 5, align: "ground", bright: 2.6, c0: "#ffb040", c1: "#f0561e", fout: 0.6 },
      { name: "Burst, puffs", tex: "tex:softGlow", delay: 1.045, count: 5, life: 0.17, lifeVar: 0.1, size: 230, sizeVar: 0.35, s0: 0.6, s1: 1.1, pz: 120, shape: "sphere", radius: 170, vel: "radial", speed: 1300, speedVar: 0.4, drag: 6, bright: 2.2, c0: "#ff8a2a", c1: "#f0561e", fout: 0.6 },
      { name: "Violet crescents", mesh: "mesh:novaCrescents", tex: "tex:tornStroke", dis: "tex:thinOut", delay: 1.06, life: 0.46, mscale: 4.4, s0: 0.6, s1: 1.02, blend: "alpha", bright: 1.15, c0: "#7420ff", c1: "#ff6a50", d0: 0, d1: 0.92, dfrom: 0.25, dsoft: 0.12, dtail: 0, fin: 0.02, fout: 0.3 },
      { name: "Right crescent", mesh: "mesh:novaArcRight", tex: "tex:tornStroke", dis: "tex:thinOut", delay: 1.06, life: 0.25, mscale: 4.4, s0: 0.6, s1: 0.98, blend: "alpha", bright: 1.15, c0: "#8c2cff", c1: "#9a40e0", d0: 0, d1: 0.8, dfrom: 0.3, dsoft: 0.3, dtail: 0, fin: 0.02, fout: 0.5 },
      { name: "Coral shards", mesh: "mesh:novaShards", tex: "tex:tornStroke", dis: "tex:thinOut", delay: 1.1, life: 0.13, mscale: 4, s0: 0.75, s1: 1.05, blend: "alpha", bright: 1.05, alpha: 0.75, c0: "#f07cb0", c1: "#e8707a", d0: 0.1, d1: 0.8, dfrom: 0.3, dsoft: 0.3, dtail: 0, fin: 0.05, fout: 0.3 },
      { name: "Loops", mesh: "mesh:goldLoops", tex: "tex:plainLight", delay: 0.12, life: 0.44, mscale: 1.35, s0: 0.6, s1: 1.1, spin: 90, bright: 1.9, c0: "#ffd89a", c1: "#ff9a4a", fin: 0.12, fout: 0.3 },
      { name: "Halo of gold", mesh: "mesh:goldHalo", tex: "tex:trail", delay: 0.42, life: 0.58, mscale: 2.8, s0: 0.96, s1: 1, pz: 390, tileU: 1, panU: 0.5, bright: 1.4, c0: "#ffd89a", c1: "#ffa04a", fin: 0.1, fout: 0.15 },
      { name: "Pillar", tex: "novaPillar", delay: 0.41, life: 0.62, size: 690, s0: 1, s1: 1, bottom: true, pz: 0, blend: "alpha", bright: 1, fin: 0, fout: 0 },
      { name: "White glow", tex: "tex:softGlow", delay: 0.3, life: 0.26, size: 760, stretch: 0.45, pz: 90, bright: 2.2, c0: "#ff8ad0", c1: "#ffd8f0", fin: 0.55, fout: 0.35 },
      { name: "Motes", tex: "tex:softGlow", count: 30, life: 0.8, lifeVar: 0.35, size: 13, sizeVar: 0.5, s1: 0.4, ease: "lin", pz: 210, shape: "sphere", radius: 330, vel: "cone", cone: 40, speed: 70, turb: 16, bright: 6, c0: "#ffa04a", c1: "#ff5a1e", fin: 0.1, fout: 0.4 },
      { name: "Pink wall", tex: "tex:pinkWall", delay: 0, life: 0.5, size: 680, stretch: 0.28, s0: 0.9, s1: 1.05, ease: "pop", bottom: true, pz: 34, blend: "alpha", bright: 1, alpha: 0.7, fin: 0.06, fout: 0.2 },
      { name: "Violet haze inside", tex: "tex:softGlow", delay: 1.05, life: 0.32, size: 800, pz: 130, blend: "alpha", alpha: 0.75, c0: "#3a0a5a", c1: "#2c0850", fin: 0.15, fout: 0.55 },
      { name: "Violet smoke", tex: "tex:softGlow", delay: 1.12, count: 9, life: 0.28, lifeVar: 0.2, size: 560, sizeVar: 0.25, s0: 0.8, s1: 1.2, pz: 90, shape: "ring", radius: 280, vel: "cone", cone: 30, speed: 200, blend: "alpha", alpha: 0.28, c0: "#6a28b0", c1: "#4a1486", fin: 0.3, fout: 0.5 },
      { name: "Low wisps", tex: "tex:softGlow", delay: 0.45, count: 16, life: 0.55, lifeVar: 0.05, size: 420, sizeVar: 0.25, stretch: 0.6, s0: 0.9, s1: 1.15, pz: 40, shape: "ring", radius: 470, blend: "alpha", alpha: 0.28, c0: "#7b23bf", c1: "#5a14a0", fin: 0.3, fout: 0.15 },
      { name: "Dark foot of the bell", tex: "tex:softGlow", delay: 0.47, life: 0.17, size: 800, s0: 0.9, s1: 1, pz: 7, align: "ground", blend: "alpha", c0: "#4a0878", c1: "#4a0878", fin: 0.25, fout: 0.4 },
      { name: "Golden circle", tex: "tex:goldOrbit", delay: 0.12, life: 0.89, size: 800, s0: 0.7, s1: 1.18, ease: "pop", pz: 6, align: "ground", spin: 70, bright: 2.6, c0: "#ffd8a0", c1: "#ff9a6a", fin: 0.08, fout: 0.08 },
      { name: "Hot floor", tex: "tex:softGlow", delay: 0.1, life: 0.93, size: 780, stretch: 1, s0: 0.5, s1: 1, ease: "pop", pz: 8, align: "ground", bright: 0.95, c0: "#ff9a5a", c1: "#ff8a4a", fin: 0.2, fout: 0.05 },
      { name: "Violet band", tex: "tex:novaBand", delay: 0.4, life: 0.62, size: 800, s0: 1.48, s1: 1.56, ease: "lin", pz: 3, align: "ground", spin: 30, blend: "alpha", alpha: 0.75, fin: 0.2, fout: 0.06 },
      { name: "Violet wave", tex: "tex:novaWave", life: 0.56, size: 800, s0: 0.48, s1: 1.22, pz: 3, align: "ground", spin: 120, blend: "alpha", bright: 0.85, fin: 0.02, fout: 0.35 } ] },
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
