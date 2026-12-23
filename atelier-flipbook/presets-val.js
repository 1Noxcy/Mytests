/* VFX All-in-One · presets-val.js (v128 to v133) — a few effects studied frame by frame from gameplay clips of Valorant listed on gamevfxdb.com, rebuilt from zero with the nodes of the tool.
 * Nothing comes from the game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Added to AF.refEffects.
 * The look: flat painted colors in Translucent, clean borders, a rim on round shapes (Fresnel), a texture that follows the view inside a dome (MatCap). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit, FP = AF.flipbookPresets; if (!T || !K || !Q || !FP || !AF.presetGraph) return;
  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { arc, sweep, move, merge, cyl, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial } = Q;
  const add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b });
  const flip = (key, name, mode, more, fn) => { FP[key] = AF.presetGraph(key, Object.assign({ name, mode, cols: 8, rows: 4, cell: 256, fps: 16, quality: 2 }, more), fn); };

  /* ======== poison dome ======== */
  // petals around a bright heart, seen from the front: goes on a dome with "Texture follows the view". The petals leave the heart and grow toward the border
  // open: the first second, a full light that dark lines cut from the border to the heart
  const PETALS = (phase, open) => "// cells around a center, stretched toward it ; they move out with the time\nfloat2 q = (UV - float2(0.5, 0.52)) / 0.5;\nfloat r = length(q) + 0.0001;\nfloat ph = " + phase + ";\nfloat2 p = float2(atan2(q.y, q.x) / 6.2832 * 9 + 9 + 0.12 * sin(r * 9 + 6.2832 * ph), log(r) * 1.25 + 8 - ph * 2);\nfloat2 c = floor(p);\nfloat a = 9;\nfloat b = 9;\nfloat d = 9;\nfor (int i = -2; i <= 2; i++) {\n  for (int j = -2; j <= 2; j++) {\n    float2 g = c + float2(i, j);\n    float kx = fmod(floor(frac(g.x / 9.0) * 9 + 0.5), 9);\n    float ky = fmod(floor(frac(g.y / 2.0) * 2 + 0.5), 2);\n    float r1 = frac(sin(kx * 127.1 + ky * 311.7 + 4.7) * 43758.5453);\n    float r2 = frac(sin(kx * 269.5 + ky * 183.3 + 1.3) * 43758.5453);\n    float2 o = float2(0.1 + 0.8 * r1, 0.02 + 0.96 * r2);\n    float l = length(g + o - p);\n    if (l < a) { d = b; b = a; a = l; }\n    else if (l < b) { d = b; b = l; }\n    else if (l < d) { d = l; }\n  }\n}\nfloat open = " + open + ";\nfloat w = (0.03 + 0.13 * smoothstep(0.3, 1.1, r)) * open;\nfloat e0 = b - a;\nfloat e1 = (d - a) * 0.55;\nfloat e = -log(exp(-e0 * 9) + exp(-e1 * 9)) / 9 + 0.05 + 0.1 * (A - 0.5);\nfloat soft = 0.045 + 0.1 * smoothstep(0.5, 0.2, r);\nfloat petal = lerp(1, smoothstep(w, w + soft, e), saturate(open * 4) * smoothstep(0.24, 0.4, r + 0.1 * (A - 0.5)));\nfloat inner = smoothstep(w, w + 0.5, e);\nfloat light = lerp(1, 0.36, smoothstep(0.12, 0.8, r)) - 0.1 * (1 - inner) * smoothstep(0.35, 0.7, r);\nfloat mist = 0.2 * smoothstep(0.5, 0.75, A) * smoothstep(0.4, 0.9, r);\nfloat gap = 0.05 + mist + 0.18 * smoothstep(0.5, 0.25, r);\nfloat full = lerp(1, 0.28, smoothstep(0.2, 1.05, r));\nreturn saturate(lerp(full, lerp(gap, light, petal), saturate(open * 1.5)));";
  const petals = (phase, open, close) => n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.8, evolve: open === "1" ? 1 : 0.2, seed: 5 });
    n("output", COLOR([[0, "#0f5844"], [0.16, "#167253"], [0.28, "#1f8a5e"], [0.38, "#357f3a"], [0.58, "#4c9c1e"], [0.8, "#66cc14"], [1, "#90f41e"]], { edge: 0 }), { value: n("cc_code", { ret: "1", code: PETALS(phase, open) }, { a: nz }), alpha: close ? n("cc_code", { ret: "1", code: PETALS(phase, open).replace(/float light =[\s\S]*$/, "// the petals shrink one by one, from the border to the heart\ne = max(e, 1.2 * smoothstep(0.42, 0.2, r) * (1 - smoothstep(0.25, 0.75, Time)));\nfloat lim = lerp(-0.1, 1, pow(Time, 1.2)) * lerp(0.75, 1.25, smoothstep(0.1, 1, r)) + 0.5 * (A - 0.5) * Time;\nreturn smoothstep(lim, lim + 0.06, e) * (1 - smoothstep(0.85, 1, Time));") }, { a: nz }) : n("constant", { value: 1 }) });
  };
  flip("toxicPetals", "Toxic petals (inside of a dome, loop)", "loop", { cell: 384, fps: 8 }, petals("Time", "1"));
  flip("toxicOpen", "Toxic petals opening (light, then dark lines)", "oneshot", { cell: 384, fps: 35 }, petals("0.3 + 0.225 * Time", "smoothstep(lerp(1.25, -0.5, pow(Time, 0.6)), lerp(1.75, 0.2, pow(Time, 0.6)), r)"));
  flip("toxicClose", "Toxic petals closing (each petal shrinks)", "oneshot", { cell: 384, fps: 58 }, petals("0.275 + 0.1375 * Time", "1", true));
  // the first drop: a flat splash seen from above, its arms curl and come off
  flip("toxicSplat", "Toxic splash (arms that curl, from above)", "oneshot", { fps: 60 }, n => {
    const w = n("warp", { strength: 0.03, wscale: 5, evolve: 0.5, seed: 4 }), nz = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 2, warp: 0.7, evolve: 0.6, seed: 9 });
    const d = n("cc_code", { ret: "1", code: "// 6 arms, thick lines along a hook. Then the middle of each arm is eaten: the tips stay\nfloat2 p = UV - 0.5;\nfloat grow = 1 - pow(1 - Time, 2.6);\nfloat o = 0;\nfor (int i = 0; i < 6; i++) {\n  float r1 = frac(sin(i * 12.99 + 2.3) * 43758.5453);\n  float r2 = frac(r1 * 57.3);\n  float an = (i + 0.5 * r1) / 6.0 * 6.2832;\n  float side = r2 > 0.5 ? 1 : -1;\n  float2 last = float2(0, 0);\n  for (int k = 1; k < 11; k++) {\n    float s = k / 10.0;\n    float bend = an + side * s * s * s * (0.9 + 1.3 * r2) * grow;\n    float2 c = float2(cos(bend), sin(bend)) * s * (0.32 + 0.12 * r1) * grow;\n    float2 v = c - last;\n    float h = saturate(dot(p - last, v) / max(dot(v, v), 0.000001));\n    float z = s - 0.1 + 0.1 * h;\n    float th = lerp(0.085, 0.02 + 0.055 * sin(z * 3.0), saturate(z * 4)) * saturate(Time * 9 + 0.35);\n    float eat = smoothstep(0.35, 1, Time) * (0.3 + 1.6 * exp(-pow((z - 0.42) / 0.17, 2)));\n    th *= 1 - saturate(eat);\n    o = max(o, 1 - length(p - last - v * h) / max(th, 0.0005));\n    last = c;\n  }\n}\nreturn o;" }, { uv: w });
    n("output", COLOR([[0, "#1c9a74"], [0.3, "#2fc46a"], [0.6, "#58ea36"], [1, "#a4ff34"]], { edge: 0 }), { value: n("cc_code", { ret: "1", code: "return saturate(1.15 - length(UV - 0.5) * 1.5 - 0.75 * Time + (A - 0.5) * 0.7);" }, { a: nz }), alpha: n("cc_code", { ret: "1", code: "return smoothstep(0, lerp(0.12, 0.7, Time), A - smoothstep(0.4, 1, Time) * B * 0.9) * (1 - smoothstep(0.85, 1, Time));" }, { a: d, b: nz }) });
  });
  // the gas before the dome: a cloud of round lobes full of light, rings of gas at its border
  flip("toxicCloud", "Toxic cloud (lobes full of light)", "oneshot", { fps: 53 }, n => {
    const w = n("warp", { strength: 0.05, wscale: 5, evolve: 0.9, seed: 12 }), nz = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 4, warp: 1, evolve: 0.7, seed: 3 });
    const d = n("cc_code", { ret: "1", code: "// lobes that leave the middle one after the other. Result: distance inside the nearest lobe\nfloat2 p = UV - float2(0.5, 0.44);\nfloat o = 1 - length(p) / lerp(0.07, 0.17, pow(Time, 0.6));\nfor (int i = 0; i < 10; i++) {\n  float r = frac(sin(i * 12.99 + 5.1) * 43758.5453);\n  float r2 = frac(r * 91.7);\n  float an = i * 2.4 + r;\n  float t = saturate(Time * 1.25 - 0.25 * r2);\n  float gr = 1 - pow(1 - t, 2.2);\n  float2 c = float2(cos(an) * 0.85, 0.7 * sin(an) + 0.28) * (0.14 + 0.2 * r) * gr;\n  float s = (0.075 + 0.075 * r2) * (0.35 + 0.65 * gr);\n  o = max(o, 1 - length(p - c) / s);\n}\nreturn o;" }, { uv: w });
    const v = n("cc_code", { ret: "1", code: "float2 p = UV - float2(0.5, 0.42);\nfloat core = exp(-dot(p, p) * 26);\nreturn saturate(0.28 + 0.75 * core + 0.25 * saturate(A) + (B - 0.5) * 0.5 - 0.25 * smoothstep(0.5, 1, Time) * (1 - core));" }, { a: d, b: nz });
    const a = n("cc_code", { ret: "1", code: "// the lobes at the border empty themselves: only a ring stays, then nothing\nfloat2 p = UV - float2(0.5, 0.42);\nfloat core = exp(-dot(p, p) * 40);\nfloat cut = A - 0.55 * smoothstep(0.3, 1, Time) * smoothstep(0.42, 0.66, B) * (1 - core);\nfloat body = smoothstep(0, lerp(0.1, 0.35, Time), cut);\nfloat an = atan2(p.y, p.x);\nfloat r = length(p);\nfloat fil = 0;\nfor (int i = 0; i < 5; i++) {\n  float r1 = frac(sin(i * 12.99 + 2.2) * 43758.5453);\n  float c = (i + 0.7 * r1) * 1.2566 + 0.5 * sin(r * 22 + i * 2.0) * r * 3;\n  float x = abs(frac((an - c) / 6.2832 + 0.5) - 0.5) * 6.2832 * r;\n  fil = max(fil, smoothstep(0.007 * (1 - r / 0.42), 0, x) * step(r, 0.24 + 0.16 * r1));\n}\nfil *= smoothstep(0.6, 0.72, Time);\nfloat empty = smoothstep(0.35, 1, Time) * smoothstep(0.1, 0.7, A + (B - 0.5) * 0.8) * (1 - core);\nreturn max(fil, body * (1 - 0.85 * empty) * lerp(1, 0.6, smoothstep(0.4, 1, Time) * (1 - core)));" }, { a: d, b: nz });
    n("output", COLOR([[0, "#3ccc5a"], [0.35, "#7cf03c"], [0.65, "#a4f830"], [1, "#dcff60"]], { edge: 0 }), { value: v, alpha: a });
  });
  // the shock just before the dome: thin hooks, then wide bent sheets of gas that join
  flip("toxicBurst", "Toxic burst (hooks, then wide torn sheets)", "oneshot", { cols: 4, rows: 2, fps: 50, cell: 512 }, n => {
    const w = n("warp", { strength: 0.035, wscale: 4, evolve: 0.3, seed: 6 });
    const d = n("cc_code", { ret: "1", code: "// 6 wide sheets and 5 thin hooks around a body, all bent to one side\nfloat2 p = UV - float2(0.5, 0.42);\nfloat r = length(p);\nfloat an = atan2(p.y, p.x);\nfloat body = lerp(0.02, 0.33, pow(Time, 1.1));\nfloat lim = body * (1 + 0.12 * sin(an * 2 + 1));\nfloat o = lim - r;\nfor (int i = 0; i < 11; i++) {\n  float r1 = frac(sin(i * 12.99 + 8.2) * 43758.5453);\n  float r2 = frac(r1 * 57.3);\n  float big = i < 6 ? 1 : 0;\n  float c = big > 0.5 ? (i + 0.7 * r1) / 6.0 * 6.2832 : (i - 6 + r1) / 5.0 * 6.2832;\n  float bend = (r2 > 0.45 ? 1 : -1) * (1.2 + 2.6 * r1) * r;\n  float x = abs(frac((an - c - bend) / 6.2832 + 0.5) - 0.5) * 6.2832 * r;\n  float len = big > 0.5 ? lerp(0.05, 0.37 + 0.12 * r2, pow(Time, 0.8)) : lerp(0.16, 0.4, r2) * lerp(0.8, 1, Time);\n  float u = saturate(r / len);\n  float th = big > 0.5 ? lerp(0.02, 0.135, Time) * pow(1 - u, 1.15) * (1 + 0.9 * u) : 0.02 * (1 - u);\n  o = max(o, min(th - x, len - r));\n}\nreturn o;" }, { uv: w });
    n("output", COLOR([[0, "#38c464"], [0.4, "#62e048"], [0.75, "#a8fc2c"], [1, "#e0ff50"]], { edge: 0 }), { value: n("cc_code", { ret: "1", code: "return saturate(1.05 - length(UV - float2(0.5, 0.42)) * 2.3);" }), alpha: remap(n, d, 0, 0.007) });
  });
  // one painted puff: round lobes, a clean border, lighter in the middle
  tex("toonPuff", "Toon puff (painted cloud, one particle)", n => {
    const w = n("warp", { strength: 0.2, wscale: 3, evolve: 0, seed: 8 }), d = n("shape", { shape: "circle", size: 0.3, soft: 0.02 }, { uv: w }), i = n("shape", { shape: "circle", size: 0.27, soft: 0.2 }, { uv: w });
    n("output", COLOR([[0, "#5c5c5c"], [0.5, "#b4b4b4"], [1, "#ffffff"]], { edge: 0 }), { value: i, alpha: d });
  });
  // thin veils that slide on a dome (tiles in U)
  tex("domeVeils", "Veils on a dome (tiles in U)", n => {
    const nz = n("ax_wnoise", { kind: "ridged", freq: 2, oct: 3, warp: 0.9, evolve: 0, seed: 14 }); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, nz, 0.35, 0.9), n("cc_code", { ret: "1", code: "return smoothstep(1, 0.72, UV.y);" })) });
  });
  // the stain of smoke that comes out under a dome
  tex("smokeSkirt", "Smoke skirt (around the base of a dome)", n => {
    const w = n("warp", { strength: 0.05, wscale: 5, evolve: 0, seed: 11 }), w2 = n("warp", { strength: 0.015, wscale: 9, evolve: 0, seed: 2 }, { uv: w }), r = n("gradient", { kind: "radial" }, { uv: w2 });
    n("output", MASK({ edge: 0 }), { value: remap(n, r, 0.1, 0.2) });
  });
  // a ball cut a little under its middle: straight sides at the bottom, a full round top
  const gasDome = (n, amount, scale, seed) => move(n, n("mnoise", { amount, scale, oct: 1, seed }, { mesh: n("msphere", { r: 100, seg: 96, rings: 48, cut: -19 }) }), { uz: 32.5 });
  mesh("smokeDome", "Smoke dome (straight sides, round top)", n => gasDome(n, 2, 60, 5));
  mesh("smokeBlob", "Smoke dome, birth (big soft lumps)", n => gasDome(n, 9, 62, 9));

  /* ======== snake bite: a pool of acid ======== */
  // eat > 0: holes open everywhere until nothing is left (same first frame as the loop)
  const pool = (n, eat) => {
    const w = n("warp", { strength: 0.13, wscale: 6, evolve: 0, seed: 6 }), w2 = n("warp", { strength: 0.025, wscale: 12, evolve: 1, seed: 2 }, { uv: w }), r = n("gradient", { kind: "radial" }, { uv: w2 }), body = remap(n, r, 0.1, 0.112), hw = n("warp", { strength: 0.09, wscale: 9, evolve: 0, seed: 3 }), pick = remap(n, n("ax_cells", { kind: "flat", freq: 17, jit: 1, seed: 3 }, { uv: hw }), 0.5, 0.55), hole = mul(n, remap(n, n("ax_cells", { kind: "blob", freq: 17, jit: 1, seed: 3 }, { uv: hw }), 0.6, 0.66), pick), near = remap(n, r, 0.24, 0.17), cut = mul(n, hole, near);
    const nz = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 3, warp: 0.9, evolve: 1, seed: 9 }), wave = remap(n, nz, 0.3, 0.7, { o0: 0, o1: 0.42 }), crest = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 2, warp: 0.8, evolve: 1, seed: 5 }), line = remap(n, crest, 0.78, 0.98, { o1: 0.3 }), rim = remap(n, r, 0.42, 0.12, { o1: 0.62 });
    const fly = mul(n, mul(n, remap(n, n("ax_cells", { kind: "blob", freq: 19, jit: 1, seed: 12 }, { uv: hw }), 0.62, 0.68), remap(n, r, 0.045, 0.07)), remap(n, n("ax_cells", { kind: "flat", freq: 19, jit: 1, seed: 12 }, { uv: hw }), 0.35, 0.4));
    let a = n("saturate", {}, { x: max(n, sub(n, body, cut), fly) });
    if (eat) { const big = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 2, warp: 0.5, evolve: 0, seed: 21 }), cell = n("ax_cells", { kind: "blob", freq: 9, jit: 1, seed: 8 }, { uv: hw }), left = n("curve", { v0: 0, v1: 1, delay: 0.02, dur: 0.96, ease: "lin" }); a = mul(n, a, n("cc_code", { ret: "1", code: "// A: noise, B: progress, C: round cells. Round holes grow, a net stays between them, then it melts\nfloat keep = 1 - C * 0.75 - (A - 0.5) * 0.7;\nfloat lim = lerp(0, 1.05, pow(B, 1.15));\nreturn smoothstep(lim, lim + lerp(0.02, 0.25, B), keep) * (1 - smoothstep(0.85, 1, B));" }, { a: big, b: left, c: cell })); }
    n("output", COLOR([[0, "#0f8238"], [0.3, "#129644"], [0.55, "#1cb03c"], [0.8, "#2ec820"], [1, "#4ee424"]], { edge: 0 }), { value: add(n, add(n, wave, line), rim), alpha: a });
  };
  flip("acidPool", "Acid pool (from above, loop)", "loop", { cols: 4, rows: 4, cell: 512, fps: 8 }, n => pool(n, false));
  flip("acidPoolEnd", "Acid pool drying (holes grow)", "oneshot", { cols: 4, rows: 4, cell: 512, fps: 24 }, n => pool(n, true));
  // one splash standing on the ground: a crown of liquid, a puffy mass, then threads that curl and thin out
  const crownFlip = seed => n => {
    const uv = n("warp", { strength: 0.035, wscale: 5, evolve: 0, seed: 3 + seed }), curl = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 1, warp: 1, evolve: 1, seed: 8 + seed }), puff = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 3, warp: 0.7, evolve: 1, seed: 15 + seed });
    const crown = n("cc_code", { ret: "1", code: "// a wall of liquid with thin tips of every height, a few drops above them\nfloat y = UV.y - 0.06;\nfloat x = (UV.x - 0.5) / (1 + 0.8 * y + 3.6 * y * y);\nfloat h = 0.05;\nfloat drops = 0;\nfor (int i = 0; i < 9; i++) {\n  float k = (i + 0.5) / 9.0;\n  float r = frac(sin(i * 12.9898 + " + (4.1 + seed * 3.7).toFixed(1) + ") * 43758.5453);\n  float r2 = frac(r * 91.7);\n  float px = (k - 0.5) * 0.62 + (r2 - 0.5) * 0.05;\n  float tall = (0.1 + 0.36 * r * r) * (1 - 1.5 * px * px) * smoothstep(0, 0.22 + 0.1 * r2, Time + 0.06);\n  float dx = abs(x - px);\n  h = max(h, tall * exp(-dx * lerp(34, 20, r2)) + 0.1 * exp(-dx * 9));\n  float2 q = float2(dx * 1.3, y - tall - 0.05 - 0.3 * Time * r2);\n  drops = max(drops, smoothstep(0.016, 0.01, length(q)) * step(0.75, r2) * step(0.1, Time));\n}\nh *= saturate(1 - pow(abs(x) / 0.36, 4));\nreturn max(smoothstep(0, 0.02, h - y), drops);" }, { uv });
    const a = n("cc_code", { ret: "1", code: "// A: crown, B: curling noise, C: puffy noise\nfloat y = UV.y;\nfloat x = UV.x - 0.5;\nfloat d = 1 - x * x * 6 - pow((y - 0.26) / 0.34, 2) + (C - 0.5) * 2.4;\nfloat mass = smoothstep(0.45, 0.55, d) * smoothstep(0.2, 0.42, Time);\nfloat body = max(A * (1 - smoothstep(0.26, 0.42, Time)), mass);\nfloat thin = lerp(0.55, 0.008, pow(smoothstep(0.3, 1, Time), 0.62));\nfloat thread = smoothstep(0, lerp(0.03, 0.09, Time), thin - abs(B - 0.5));\nreturn body * thread * lerp(1, 0.6 + 0.4 * C, smoothstep(0.3, 0.5, Time)) * smoothstep(0.02, 0.24, y + 0.2 * (C - 0.5)) * (1 - smoothstep(0.88, 1, Time));" }, { a: crown, b: curl, c: puff });
    const v = n("cc_code", { ret: "1", code: "return saturate(0.95 - UV.y * 1.5 + (A - 0.5) * 1.6 + 0.4 * Time);" }, { a: puff });
    n("output", COLOR([[0, "#5cf650"], [0.35, "#36de4c"], [0.7, "#1fc04c"], [1, "#129a4c"]], { edge: 0 }), { value: v, alpha: a });
  };
  flip("acidCrown", "Acid splash (crown, then curling threads)", "oneshot", { fps: 40 }, crownFlip(0));
  flip("acidCrownB", "Acid splash, second shape", "oneshot", { fps: 40 }, crownFlip(5));
  tex("acidBubble", "Acid bubble (half ball on a pool)", n => {
    const d = n("shape", { shape: "circle", size: 0.36, soft: 0.006, offY: -0.34 }), lit = n("shape", { shape: "circle", size: 0.3, soft: 0.16, offX: -0.05, offY: -0.22 }), v = n("gradient", { kind: "linear" });
    n("output", COLOR([[0, "#1cb03c"], [0.55, "#26c03c"], [1, "#58de48"]], { edge: 0 }), { value: lit, alpha: mul(n, d, remap(n, v, 0.1, 0.2)) });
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
  flip("beamBars", "Beam bars (flat vertical bars, loop)", "loop", { cols: 4, rows: 4, cell: 256, fps: 12, seam: "wrap" }, n => {
    // each bar opens, slides a little, closes, and comes back somewhere else at the same loop
    const c = n("cc_code", { ret: "1", code: "// 14 flat bars around the column. Result: 0 = nothing, under 0.5 = dark bar, over 0.5 = yellow bar\nfloat o = 0;\nfor (int i = 0; i < 14; i++) {\n  float r = frac(sin(i * 12.99 + 4.1) * 43758.5453);\n  float r2 = frac(r * 57.3);\n  float r3 = frac(r2 * 91.7);\n  float t = frac(Time + r3);\n  float w = (0.004 + 0.02 * r2 * r2) * smoothstep(0, 0.12, t) * smoothstep(1, 0.8, t);\n  float x = abs(frac(UV.x - (i + r) / 14.0 - 0.04 * t * (r > 0.5 ? 1 : -1) + 0.5) - 0.5);\n  float yellow = r3 > 0.72 ? 1 : 0;\n  w *= 1 + yellow * 0.3;\n  if (x < w) o = yellow > 0.5 ? 0.9 : 0.3 + 0.1 * r2;\n}\nreturn o;" });
    n("output", COLOR([[0, "#b83410"], [0.45, "#c4400f"], [0.55, "#ffbc5a"], [1, "#ffcc74"]], { edge: 0 }), { value: c, alpha: n("cc_code", { ret: "1", code: "return step(0.1, A);" }, { a: c }) });
  });
  // the whole beam seen from the side, painted for MatCap: only the place across the column counts, so it is the same from every side
  const BEAM = "// x: -1 and 1 on the borders. White heart, yellow glow, pale column, orange outside\nfloat heart = 0.09 + 0.02 * sin(6.2832 * Time) + 0.015 * sin(6.2832 * Time * 3 + 1);\nfloat ax = abs(x);\nfloat v = 0.2 - 0.08 * smoothstep(0.65, 1, ax);\nv = lerp(v, 0.52 - 0.13 * smoothstep(0.25, 0.54, ax), smoothstep(0.545, 0.535, ax));\nv = max(v, 0.78 * smoothstep(0.36, 0.17, ax));\nv = max(v, smoothstep(heart + 0.17, heart, ax));\nfor (int i = 0; i < 12; i++) {\n  float r = frac(sin(i * 12.99 + 7.7) * 43758.5453);\n  float r2 = frac(r * 57.3);\n  float t = frac(Time * (r2 > 0.5 ? 2 : 1) + r2);\n  float c = (r * 2 - 1) * 0.85 + 0.1 * (t - 0.5);\n  float w = (0.004 + 0.022 * r2 * r2) * smoothstep(0, 0.2, t) * smoothstep(1, 0.7, t);\n  float m = smoothstep(w + 0.004, w, abs(x - c));\n  v = lerp(v, r2 > 0.8 ? 0.78 : 0.17, m * step(0.001, w));\n}\n";
  const BEAMC = [[0, "#7a0c08"], [0.1, "#bc3410"], [0.2, "#d4481a"], [0.4, "#e8743a"], [0.52, "#f29a54"], [0.78, "#ffdc84"], [1, "#fffcec"]];
  flip("laserColumn", "Laser column (seen from the side, for MatCap, loop)", "loop", { cols: 4, rows: 4, cell: 256, fps: 12 }, n => n("output", COLOR(BEAMC, { edge: 0 }), { value: n("cc_code", { ret: "1", code: "float x = UV.x * 2 - 1;\n" + BEAM + "return v;" }), alpha: n("constant", { value: 1 }) }));
  flip("laserEnd", "Laser column, end (the outside in red stripes)", "oneshot", { cols: 4, rows: 4, cell: 512, fps: 30 }, n => {
    const v = n("cc_code", { ret: "1", code: "float x = UV.x * 2 - 1;\n" + BEAM + "return lerp(v, 0.03 + 0.05 * step(0.8, ax), smoothstep(0, 0.25, Time) * max(step(0.54, ax), step(0.42, Time)));" });
    const a = n("cc_code", { ret: "1", code: "// the outside is cut in ribbons of every width, the pale column closes on the last beam\nfloat x = UV.x * 2 - 1;\nfloat ax = abs(x);\nfloat o = 0;\nfor (int i = 0; i < 11; i++) {\n  float r = frac(sin(i * 12.99 + 2.9) * 43758.5453);\n  float c = (i + 0.25 + 0.5 * r) / 11.0 * 2 - 1;\n  float w = lerp(0.12, 0.012 + 0.032 * r * r, smoothstep(0.05, 0.5, Time)) * (1 - smoothstep(0.85, 1, Time));\n  o = max(o, step(abs(x - c), w));\n}\nfloat mid = lerp(0.54, 0.33, smoothstep(0.1, 0.4, Time));\nfloat inside = step(ax, mid) * step(Time, 0.42);\nreturn max(inside, o * step(Time < 0.42 ? mid : 0, ax));" });
    n("output", COLOR(BEAMC, { edge: 0 }), { value: v, alpha: a });
  });
  // the foot of the beam: tongues of light with thin tips, and burnt branches in front
  flip("laserFoot", "Foot of the laser (tongues, burnt branches, loop)", "loop", { cols: 4, rows: 4, cell: 384, fps: 16, seam: "wrap" }, n => {
    const nz = n("ax_wnoise", { kind: "ridged", freq: 5, oct: 1, warp: 0.5, evolve: 1, seed: 5 });
    const f = n("cc_code", { ret: "1", code: "// tongues of every height, they rise and close\nfloat o = 0;\nfor (int i = 0; i < 26; i++) {\n  float r = frac(sin(i * 12.99 + 1.3) * 43758.5453);\n  float r2 = frac(r * 57.3);\n  float t = frac(Time * (r > 0.5 ? 2 : 1) + r2);\n  float lift = 0.12 * t;\n  float h = (0.18 + 0.75 * r2 * r2) * smoothstep(0, 0.35, t);\n  float y = (UV.y - lift * r2) / max(h, 0.01);\n  float x = frac(UV.x - (i + r) / 26.0 - 0.09 * (r - 0.5) * y + 0.5) - 0.5;\n  float w = (0.007 + 0.02 * r) * (1 - smoothstep(0.55, 1, t)) * pow(saturate(1 - y), 0.8) * smoothstep(-0.02, 0.25 * t, y + 0.02);\n  o = max(o, saturate((w - abs(x)) / 0.012));\n}\nreturn o;" });
    const b = n("cc_code", { ret: "1", code: "// 3 burnt bushes: branches that leave the same foot and wave. Result: distance to the nearest branch\nfloat o = 0;\nfor (int i = 0; i < 12; i++) {\n  float c = floor(i / 4.0);\n  float r = frac(sin(i * 12.99 + 3.7) * 43758.5453);\n  float r2 = frac(r * 57.3);\n  float h = 0.08 + 0.24 * r2 * r2;\n  float y = UV.y / h;\n  float cx = (c + 0.3 + 0.25 * frac(c * 0.61)) / 3.0;\n  float lean = (fmod(i, 4) - 1.5) * 0.034;\n  float x = frac(UV.x - cx - lean * (0.4 + sin(saturate(y) * 2.6)) - 0.012 * sin(UV.y * 26 + i * 2 + 6.2832 * Time) + (A - 0.5) * 0.02 + 0.5) - 0.5;\n  float w = 0.016 * pow(saturate(1 - y), 0.6) * (0.75 + 0.25 * sin(6.2832 * Time + i));\n  o = max(o, step(y, 1) * saturate(1 + (w - abs(x)) / 0.009));\n}\nreturn o;" }, { a: nz });
    n("output", COLOR([[0, "#3a0604"], [0.12, "#6a1008"], [0.3, "#f07a1e"], [0.6, "#ffd23c"], [1, "#fffbd8"]], { edge: 0 }), { value: n("cc_code", { ret: "1", code: "float light = 0.34 + 0.75 * A * smoothstep(1, 0.1, UV.y);\nfloat v = lerp(light, 0.8, smoothstep(0.1, 0.5, B));\nreturn lerp(v, 0.06, smoothstep(0.93, 0.99, B));" }, { a: f, b }), alpha: n("cc_code", { ret: "1", code: "return max(smoothstep(0.02, 0.2, A), smoothstep(0.1, 0.6, B));" }, { a: f, b }) });
  });
  tex("footHeat", "Heat at the foot of a beam (fades upward)", n => n("output", COLOR([[0, "#d8381a"], [0.22, "#e2441a"], [0.5, "#f58a2e"], [0.75, "#ffc85a"], [1, "#fff2b8"]], { edge: 0 }), { value: n("cc_code", { ret: "1", code: "return pow(saturate(1 - UV.y), 1.6);" }), alpha: n("cc_code", { ret: "1", code: "return saturate(1.5 * pow(saturate(1 - UV.y * 1.02), 1.5));" }) }));
  // the hologram of the aim: a short band with squares
  tex("holoBand", "Hologram band (broken lines, tiles in U)", n => n("output", MASK({ edge: 0 }), { value: n("cc_code", { ret: "1", code: "float a = step(abs(UV.y - 0.5), 0.5) * 0.35;\nfloat edge = step(0.42, abs(UV.y - 0.5));\nfloat c = floor(UV.x * 24);\nfloat r = frac(sin(c * 12.99) * 43758.5453);\nfloat q = step(0.55, r) * step(abs(UV.y - 0.3 - 0.4 * frac(r * 9.7)), 0.16);\nreturn saturate(a + edge + q * 0.6);" }) }));
  mesh("holoRing", "Hologram ring (short band)", n => cyl(n, 60, 60, 26, { seg: 48, hseg: 1 }));
  mesh("lastBeam", "Last beam (thin cylinder, very high)", n => cyl(n, 33, 33, 4000, { seg: 40, hseg: 1 }));
  mesh("laserFootMesh", "Foot of the laser (short cylinder)", n => cyl(n, 100, 100, 150, { seg: 72, hseg: 4 }));
  mesh("laserShard", "Shard of ground (angular)", n => n("mdebchunk", { style: "stone", size: 40, sdetail: 1, cuts: 6, depth: 0.75, rough: 0, seed: 4 }));
  // the very first frames: spikes of light that leave the ground
  flip("laserHit", "Laser impact (spikes from the ground)", "oneshot", { cols: 4, rows: 2, cell: 384, fps: 70 }, n => {
    const d = n("cc_code", { ret: "1", code: "// 13 spikes of light from one foot\nfloat2 p = float2(UV.x - 0.5, UV.y);\nfloat o = 0;\nfor (int i = 0; i < 13; i++) {\n  float r = frac(sin(i * 12.99 + 6.1) * 43758.5453);\n  float a = ((i + 0.6 * r) / 13.0 - 0.52) * 2.9;\n  float2 dir = float2(sin(a), cos(a));\n  float len = (0.2 + 0.7 * r * r) * lerp(0.45, 1, Time) * lerp(1, 0.5, abs(a) / 1.6);\n  float u = dot(p, dir) / len;\n  float x = abs(p.x * dir.y - p.y * dir.x);\n  o = max(o, step(0, u) * ((0.03 + 0.05 * Time) * (1 - u) - x) / 0.02);\n}\nreturn saturate(max(o, (0.1 + 0.16 * Time - length(p * float2(0.7, 1.4))) / 0.03));" });
    n("output", COLOR([[0, "#ff5a48"], [0.4, "#ffb0a0"], [1, "#fffaf0"]], { edge: 0 }), { value: d, alpha: remap(n, d, 0, 0.25) });
  });
  mesh("aimLine", "One aiming beam", n => cyl(n, 2.2, 2.2, 1600, { seg: 8, hseg: 1 }));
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
  mesh("aimBeams", "Aiming beams (eight, on a circle)", n => { const b = cyl(n, 1.5, 1.5, 4000, { seg: 8, hseg: 1 }), P = [0.1, 0.9, 1.35, 2.35, 3.3, 3.75, 4.8, 5.4].map(a => move(n, b, { ux: 100 * Math.cos(a), uy: 100 * Math.sin(a) })); return merge(n, merge(n, P[0], P[1], P[2], P[3]), merge(n, P[4], P[5], P[6], P[7])); });


  /* ======== water smokes (v131): a dome and a wall of painted water ======== */
  // one color ramp for all of them: deep blue, teal, light lines, then white foam. Values above 0.85 are foam
  const WATER = COLOR([[0, "#0a2c3a"], [0.2, "#0f4550"], [0.42, "#245c60"], [0.6, "#3d827c"], [0.76, "#8dc0b2"], [0.84, "#e9f7f2"], [1, "#ffffff"]], { edge: 0 });
  // the lines of light between big cells of water: thick where they meet, thin between. NX cells across (tiles), slanted by SH
  const CELLS = (NX, NY, SH, sway) => "// cells of water: distance to the 3 nearest points, thick lines where 3 cells meet\nfloat2 p = float2(UV.x * " + NX + ".0 + UV.y * " + SH + ", UV.y * " + NY + ");\np += 0.16 * float2(sin(p.y * 2.3 + 6.2832 * UV.x + 6.2832 * Time), sin(6.2832 * UV.x * 2 + 1.7 + p.y));\nfloat2 c = floor(p);\nfloat a = 9;\nfloat b = 9;\nfloat d = 9;\nfor (int i = -2; i <= 2; i++) {\n  for (int j = -2; j <= 2; j++) {\n    float2 g = c + float2(i, j);\n    float k = frac(g.x / " + NX + ".0) * " + NX + ".0;\n    float r1 = frac(sin(floor(k + 0.5) * 127.1 + g.y * 311.7) * 43758.5453);\n    float r2 = frac(sin(floor(k + 0.5) * 269.5 + g.y * 183.3) * 43758.5453);\n    float2 o = float2(0.14, 0.14) + 0.72 * float2(r1, r2) + 0.13 * float2(sin(6.2832 * (r2 + Time)), cos(6.2832 * (r1 + Time)));\n    float l = length(g + o - p);\n    if (l < a) { d = b; b = a; a = l; }\n    else if (l < b) { d = b; b = l; }\n    else if (l < d) { d = l; }\n  }\n}\n";
  const waterCells = (n, nx, ny, sh) => n("cc_code", { ret: "1", code: CELLS(nx, ny, sh) + "float line = exp(-(b - a) * 17) * 0.52 + exp(-(d - a) * 7.5) * 0.42;\nreturn saturate(line);" });
  // the paint of the dome: dark on top, teal at the bottom, lines, a few glints
  const domePaint = n => {
    const l = waterCells(n, 5, "1.5", "-1.3"), nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.6, evolve: 1, seed: 4 });
    return n("cc_code", { ret: "1", code: "// A: lines, B: noise\nfloat base = lerp(0.36, 0.04, smoothstep(0.1, 0.85, UV.y + (B - 0.5) * 0.5));\nfloat fold = 0.09 * smoothstep(0.35, 0.65, sin(UV.x * 31.416 - UV.y * 8 + B * 9) * 0.5 + 0.5) * smoothstep(0.4, 0.6, B);\nfloat glint = smoothstep(0.6, 0.72, B) * smoothstep(0.4, 0.55, A) * smoothstep(0.75, 0.6, A) * 0.5;\nreturn min(base + fold + min(A, 0.75) * (0.42 - 0.1 * UV.y) + glint, 0.9);" }, { a: l, b: nz });
  };
  // v133: the still paint of the dome (deep water, light at the foot). The lines of light flow over it: tex:waterLight
  tex("domeWater", "Water dome, paint (deep water, light at the foot, tiles in U)", n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.6, evolve: 0, seed: 4 }), v = n("gradient", { kind: "linear" }), h = add(n, v, mul(n, sub(n, nz, n("constant", { value: 0.5 })), 0.5)), fold = remap(n, nz, 0.52, 0.64, { o1: 0.1 });
    n("output", WATER, { value: add(n, remap(n, h, 0.1, 0.9, { o0: 0.36, o1: 0.04 }), fold), alpha: n("constant", { value: 1 }) });
  }, WRAP);
  // s = across the slanted strokes, 0 to N around half of the dome. Fingers: a noise pulled along the strokes
  const FING = "float2 q = float2(24 + UV.x * 24 - UV.y * 9, UV.y * 5);\nfloat2 qi = floor(q);\nfloat2 qf = frac(q);\nqf = qf * qf * (3 - 2 * qf);\nfloat h00 = frac(sin(fmod(qi.x, 24) * 12.99 + qi.y * 78.23) * 43758.5453);\nfloat h10 = frac(sin(fmod(qi.x + 1, 24) * 12.99 + qi.y * 78.23) * 43758.5453);\nfloat h01 = frac(sin(fmod(qi.x, 24) * 12.99 + (qi.y + 1) * 78.23) * 43758.5453);\nfloat h11 = frac(sin(fmod(qi.x + 1, 24) * 12.99 + (qi.y + 1) * 78.23) * 43758.5453);\nfloat fing = lerp(lerp(h00, h10, qf.x), lerp(h01, h11, qf.x), qf.y) - 0.5;\n";
  // the dome closes: slanted blades of water climb from the ground, white on one side, until everything is covered
  flip("waterBlades", "Water blades (the dome closes)", "oneshot", { cols: 8, rows: 4, cell: 512, fps: 100, seam: "wrap" }, n => {
    const w = domePaint(n), d = n("cc_code", { ret: "1", code: "// how deep we are inside a blade: 0 = its border\n" + FING + "float s = 3 + UV.x * 3 - UV.y * 0.75;\nfloat id = fmod(floor(s), 3);\nfloat r = frac(sin(id * 17.3 + 2.1) * 4375.85);\nfloat t = saturate(Time * 1.45 - r * 0.45);\nfloat x = frac(s) - 0.5;\nfloat wide = lerp(0.02, 0.66, t * t * t);\nfloat top = lerp(-0.05, 1.7, t) - abs(x - 0.12) * 1.2 * (1 - t);\nreturn min(wide * saturate((top - UV.y) * 2.2) - abs(x - 0.12) + fing * 0.1 * t, (top - UV.y) * 0.5);" });
    const v = n("cc_code", { ret: "1", code: "// A: water, B: depth in the blade. Foam on the border and on the whole right half\nfloat s = 3 + UV.x * 3 - UV.y * 0.75;\nfloat x = frac(s) - 0.5;\nfloat foam = max(smoothstep(0.035, 0.02, B), smoothstep(0.02, 0.05, x - 0.05 * UV.y) * smoothstep(0.4, 0.62, Time));\nreturn lerp(A, 1, foam);" }, { a: w, b: d });
    n("output", WATER, { value: v, alpha: remap(n, d, 0, 0.012) });
  });
  // white strokes on the shield: large at first, they get thinner and lower, with torn borders
  flip("waterStrokes", "Water strokes (white, on the shield)", "oneshot", { cols: 4, rows: 4, cell: 512, fps: 8, seam: "wrap" }, n => {
    const a = n("cc_code", { ret: "1", code: FING + "float s = 3 + UV.x * 3 - UV.y * 0.75;\nfloat id = fmod(floor(s), 3);\nfloat r = frac(sin(id * 17.3 + 2.1) * 4375.85);\nfloat x = frac(s) - 0.62;\nfloat t = saturate(Time * 1.15 - 0.12 + r * 0.12);\nfloat high = lerp(1.15, 0.25, t * t);\nfloat w = lerp(0.27, 0.1, t) * saturate((high - UV.y) * 2.6);\nw *= 1 - smoothstep(0.9, 1, Time);\nfloat m = w - abs(x) + fing * lerp(0.1, 0.16, t);\nfloat x2 = frac(s + 0.42) - 0.5;\nfloat m2 = 0.05 * (1 - t) * saturate((0.75 - UV.y) * 4) * saturate((UV.y - 0.2) * 6) - abs(x2) + fing * 0.07;\nreturn smoothstep(0, 0.012, max(m, m2)) * step(0.02, w);" });
    n("output", MASK({ edge: 0 }), { value: a });
  });
  // the dome breaks: slanted cuts open with a torn white border, long ribbons of water stay, then get thin from the top
  flip("waterBreak", "Water dome breaking (cuts, then ribbons)", "oneshot", { cols: 8, rows: 4, cell: 512, fps: 80, seam: "wrap" }, n => {
    const w = domePaint(n), tear = n("ax_wnoise", { kind: "ridged", freq: 5, oct: 3, warp: 0.4, evolve: 0, seed: 6 }), d = n("cc_code", { ret: "1", code: "// A: noise. Distance to the border of a cut, positive in the water\n" + FING + "float s = 2 + UV.x * 2 - UV.y * 0.95;\nfloat id = fmod(floor(s), 2);\nfloat x = frac(s) - 0.5;\nfloat t = saturate(Time * 1.06 - id * 0.06);\nfloat open = 0.5 * pow(t, 0.72) * (0.55 + 0.45 * smoothstep(0, 0.3, t));\nfloat lens = lerp(saturate(1 - pow(abs(UV.y - 0.5) / lerp(0.12, 0.9, saturate(t * 3.5)), 2)), 1, smoothstep(0.25, 0.4, t));\nfloat cut = abs(x) - open * lens + (fing * 0.32 + (A - 0.5) * 0.13) * (1 - smoothstep(0.3, 0.6, t)) * step(0.02, t);\nfloat top = 1.25 - 0.75 * smoothstep(0.45, 1, t);\nreturn min(cut, (top - UV.y) * 0.35);" }, { a: tear });
    const v = n("cc_code", { ret: "1", code: "// A: water, B: distance to the cut. The border is thick at first\nfloat e = lerp(0.1, 0.018, smoothstep(0.2, 0.55, Time)) * smoothstep(0, 0.06, Time);\nreturn lerp(min(A, 0.7), 1, smoothstep(e, e * 0.75, B));" }, { a: w, b: d });
    n("output", WATER, { value: v, alpha: remap(n, d, 0, 0.012) });
  });
  // lines of gold that climb along the dome, with small curls
  tex("domeGold", "Gold lines (slanted, with curls, for a dome)", n => {
    n("output", MASK({ edge: 0 }), { value: n("cc_code", { ret: "1", code: "float o = 0;\nfor (int i = 0; i < 5; i++) {\n  float r = frac(sin(i * 12.99 + 3.7) * 43758.5453);\n  float r2 = frac(r * 57.31);\n  float x = frac(UV.x - UV.y * (0.23 + 0.03 * sin(i * 2.0)) - (i + 0.5 * r) / 5.0 + 0.5) - 0.5;\n  x += 0.008 * sin(UV.y * 9 + i * 2.1);\n  float th = 0.0024 + 0.004 * pow(abs(sin(UV.y * 4 + i * 1.7)), 2);\n  float life = smoothstep(0, 0.12, UV.y + 0.1 * r2) * smoothstep(1.05, 0.6 + 0.3 * r2, UV.y);\n  o += life * (exp(-pow(x / th, 2)) + 0.22 * exp(-abs(x) / 0.012));\n  float y0 = 0.2 + 0.5 * r2;\n  float2 c = float2(x - 0.035, (UV.y - y0) * 0.5);\n  float d = length(c);\n  float a = atan2(c.y, c.x) / 6.2832 + 0.5;\n  float rad = 0.034 - 0.024 * a;\n  o += 0.55 * exp(-pow((d - rad) / 0.0022, 2)) * smoothstep(0, 0.2, a);\n}\nreturn saturate(o);" }) });
  });
  // one broken line of light that runs up the dome when the shield gives in
  tex("domeCrack", "Shield crack (one jagged line of light)", n => {
    n("output", MASK({ edge: 0 }), { value: n("cc_code", { ret: "1", code: "float y = UV.y * 6;\nfloat i = floor(y);\nfloat f = frac(y);\nfloat a = frac(sin(i * 41.3 + 1.3) * 437.58) - 0.5;\nfloat b = frac(sin((i + 1) * 41.3 + 1.3) * 437.58) - 0.5;\nfloat x = abs(UV.x - 0.42 - UV.y * 0.1 - lerp(a, b, f) * 0.22 + 0.006 * sin(UV.y * 90));\nfloat o = exp(-pow(x / 0.007, 2)) + 0.3 * exp(-x / 0.02);\nreturn saturate(o) * smoothstep(0.92, 0.75, UV.y);" }) });
  });
  mesh("waterDomeMesh", "Water dome (two halves, U 0 to 1 on each)", n => { const h = n("msphere", { r: 100, seg: 48, rings: 40, cut: 0, sweep: 180 }); return merge(n, h, move(n, h, { yaw: 180 })); });

  /* v133: the wall no longer plays a flipbook. Still textures, seamless, that flow (Panner), and a mesh with round lips: its Fresnel draws the white borders */
  const curveYZ = (n, pts, size, mode) => n("mcedit", { pts: pts.map(([x, y]) => [x * 2 / size, y * 2 / size, 1]), mode: mode || "smooth", size, res: 8, plane: "yz", uePlane: true, closed: false });
  // the water: dark in the middle, sand at the foot, soft folds. Tiles in U
  tex("wallWater", "Water wall, paint (deep water, sand at the foot, tiles in U)", n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.7, evolve: 0, seed: 9 }), v = n("gradient", { kind: "linear" }), h = add(n, v, mul(n, sub(n, nz, n("constant", { value: 0.5 })), 0.16));
    n("output", COLOR([[0, "#a38a60"], [0.1, "#8f7d5a"], [0.2, "#5d6a58"], [0.3, "#1c4a56"], [0.42, "#0a3342"], [0.62, "#0f4c5a"], [0.85, "#1f7078"], [1, "#3a9490"]], { edge: 0 }), { value: h, alpha: n("constant", { value: 1 }) });
  }, WRAP);
  // the light on it: long cells, a bright knot where three of them meet. Tiles both ways
  tex("waterLight", "Light on water (soft net of lines, seamless)", n => {
    const w = n("warp", { strength: 0.05, wscale: 3, evolve: 0, seed: 4 }), c = n("ax_cells", { kind: "web", freq: 4, jit: 1, thick: 0.05, seed: 6 }, { uv: w }), nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.5, evolve: 0, seed: 3 });
    n("output", COLOR([[0, "#000000"], [0.3, "#0c3a3a"], [0.65, "#3f9a8c"], [1, "#c8f4e4"]], { edge: 0 }), { value: mul(n, c, remap(n, nz, 0.25, 0.75, { o0: 0.45, o1: 1.1 })), alpha: n("constant", { value: 1 }) });
  }, WRAP);
  // the same on a dome: fewer cells, thicker, bent (whole tiles only: a dome is closed)
  tex("domeLight", "Light on a water dome (large soft lines, seamless)", n => {
    const w = n("warp", { strength: 0.16, wscale: 2, evolve: 0, seed: 8 }), c = n("ax_cells", { kind: "web", freq: 3, jit: 1, thick: 0.13, seed: 9 }, { uv: w }), nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.5, evolve: 0, seed: 3 });
    n("output", COLOR([[0, "#000000"], [0.3, "#0a2e30"], [0.65, "#2f7c74"], [1, "#a8dccc"]], { edge: 0 }), { value: mul(n, c, remap(n, nz, 0.3, 0.7, { o0: 0.65, o1: 1.1 })), alpha: n("constant", { value: 1 }) });
  }, WRAP);
  // a strip of foam: solid at the bottom, crests that lean, thin wisps. Tiles in U
  tex("foamStrip", "Foam strip (leaning crests, wisps, tiles in U)", n => {
    const w = n("warp", { strength: 0.012, wscale: 5, evolve: 0, seed: 5 }); n("output", MASK({ edge: 0 }), { value: n("pt_crest", { count: 5, base: 0.24, height: 0.4, hrand: 0.75, width: 0.95, lean: 1.1, wisp: 1.2, soft: 0.02, seed: 7 }, { uv: w }) });
  }, WRAP);
  const WALL = [[1030, -8], [1000, 2], [976, 24], [960, 62], [951, 130], [948, 230], [950, 320], [959, 385], [976, 430], [1002, 460], [1034, 474]];
  // threads of gold in the water: a few long curved strokes with a hook. Tiles in U
  tex("wallGold", "Gold threads (curved strokes, tile in U)", n => n("output", MASK({ edge: 0 }), { value: n("pt_strokes", { count: 9, pairs: true, len: 0.2, lrand: 0.75, thick: 0.0055, bend: 0.075, waves: 3, low: 0.12, high: 0.6, glow: 0.35, dots: 9, seed: 8 }) }), WRAP);
  const wallPart = (n, pts, sweepA, o) => move(n, n("mnoise", { amount: 9, scale: 210, oct: 2, seed: 4, mode: "xyz" }, { mesh: n("mrevolve", { sides: o || 96, shade: "smooth", sweep: sweepA, turn: 0 }, { curve: curveYZ(n, pts, 2200) }) }), { ux: -800 });
  mesh("waterWallMesh", "Water wall (round lips at the top and at the foot)", n => wallPart(n, WALL, 84));
  mesh("wallCrestMesh", "Crest of a water wall (strip along the top)", n => wallPart(n, [[976, 432], [996, 456], [1022, 488], [1042, 530], [1052, 580]], 84));
  mesh("wallFootMesh", "Foot of a water wall (strip on the ground)", n => wallPart(n, [[1004, 1], [955, 4], [900, 5], [835, 6]], 84));
  // the head of the wave: a bump of foam that runs along the wall while it grows
  mesh("waveHeadMesh", "Head of the wave (short curved piece)", n => cyl(n, 990, 962, 440, { seg: 16, hseg: 6, sweep: 15 }));
  // foam that boils, seamless: it flows inside the still shape of the head, and a distortion makes the shape move
  tex("foamBoil", "Boiling foam (painted, seamless)", n => {
    const nz = n("ax_wnoise", { kind: "turb", freq: 3, oct: 3, warp: 0.7, evolve: 0, seed: 3 }); n("output", WATER, { value: remap(n, nz, 0.08, 0.42, { o0: 1, o1: 0.35 }), alpha: n("constant", { value: 1 }) });
  }, WRAP);
  tex("headShape", "Head of a wave (mask: low in front, high behind)", n => {
    const [x, y] = ["x", "y"].map(k => [n("split", {}, {}), k]), h = remap(n, x, 0.02, 0.8, { o0: 0, o1: 0.86 }), top = remap(n, sub(n, h, y), 0, 0.03), back = remap(n, x, 1, 0.7); n("output", MASK({ edge: 0 }), { value: mul(n, top, back) });
  });

  /* the flipbooks of v131, replaced in the effects by textures that flow. They stay here so that a saved effect that uses them still opens */
  flip("waterDome", "Water dome (painted water, loop)", "loop", { cols: 4, rows: 4, cell: 512, fps: 9, seam: "wrap" }, n => n("output", WATER, { value: domePaint(n), alpha: n("constant", { value: 1 }) }));
  flip("foamRing", "Foam ring (on the ground, loop)", "loop", { cols: 4, rows: 4, cell: 512, fps: 10 }, n => {
    n("output", MASK({ edge: 0 }), { value: n("cc_code", { ret: "1", code: "float2 p = UV - 0.5;\nfloat a = atan2(p.y, p.x);\nfloat r = length(p);\nfloat w = 0.004 * sin(a * 7 + 6.2832 * Time) + 0.003 * sin(a * 16 - 6.2832 * Time + 1) + 0.0025 * abs(sin(a * 21 + 0.6 * sin(6.2832 * Time)));\nfloat lump = 0.02 * pow(saturate(sin(a * 3 + 0.8 + 0.4 * sin(6.2832 * Time))), 6);\nreturn smoothstep(0.455, 0.458, r) * smoothstep(0.004, 0, r - 0.476 - w - lump);" }) });
  });
  const LOWF = "float low = 0.04 + 0.008 * sin(UV.x * 12.566) + 0.006 * sin(UV.x * 31.416 + 1) + 0.03 * pow(saturate(sin(UV.x * 6.2832 + 1.4)), 40) + 0.055 * pow(saturate(sin(UV.x * 12.566 + 3.4)), 90) * saturate(sin(UV.x * 6.2832)) + 0.02 * pow(saturate(sin(UV.x * 18.85)), 20);\n";
  flip("waterWall", "Water wall (crest, lines, foam, loop)", "loop", { cols: 4, rows: 4, cell: 512, fps: 8, seam: "wrap" }, n => {
    const l = waterCells(n, 3, "4.6", "1.0"), nz = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.6, evolve: 1, seed: 9 });
    const crest = n("cc_code", { ret: "1", code: "// distance under the crest: a long smooth roll, and a few thin wisps that leave it at a low angle\nfloat y = UV.y;\nfloat t = 6.2832 * Time;\nfloat x = UV.x * 6.2832;\nfloat top = 0.9 + 0.022 * sin(x + 0.5 * sin(t)) + 0.01 * sin(x * 3 + 1) + 0.004 * sin(x * 7 - t);\nfloat o = top - y;\nfor (int i = 0; i < 4; i++) {\n  float r = frac(sin(i * 12.99 + 1.7) * 43758.5453);\n  float r2 = frac(r * 57.3);\n  float len = 0.07 + 0.11 * r;\n  float u = frac(UV.x - i * 0.23 - 0.12 * r) / len;\n  float down = r2 > 0.6 ? -1.0 : 1.0;\n  float yc = top - 0.012 + down * (0.03 + 0.035 * r) * pow(u, 1.6);\n  if (u < 1 && down > 0) o = max(o, 0.016 * pow(1 - u, 0.7) * smoothstep(0, 0.1, u) - abs(y - yc));\n}\nreturn o;" });
    const v = n("cc_code", { ret: "1", code: "// A: lines, B: noise, C: under the crest\nfloat x = UV.x * 6.2832;\nfloat base = 0.27 + (B - 0.5) * 0.34 - 0.17 * smoothstep(0.55, 0.3, UV.y) * smoothstep(0.1, 0.3, UV.y);\nfloat v = min(base + A * (0.18 + 0.62 * B), 0.76);\nfloat th = 0.026 + 0.012 * sin(x * 2 + 0.7) + 0.02 * pow(saturate(sin(x + 0.5)), 6);\nfloat foam = smoothstep(th, th - 0.008, C);\nfor (int i = 0; i < 4; i++) {\n  float r = frac(sin(i * 12.99 + 1.7) * 43758.5453);\n  float r2 = frac(r * 57.3);\n  float u = frac(UV.x - i * 0.23 - 0.12 * r - 0.09) / (0.09 + 0.12 * r2);\n  if (u < 1) foam = max(foam, 0.9 * smoothstep(0.008 * (1 - u) + 0.0005, 0.002 * (1 - u), abs(C - 0.02 - (0.05 + 0.05 * r) * u * u)));\n}\n" + LOWF + "foam = max(foam, smoothstep(low + 0.018, low - 0.004, UV.y));\nreturn lerp(v, 1, foam);" }, { a: l, b: nz, c: crest });
    n("output", WATER, { value: v, alpha: remap(n, crest, 0, 0.006) });
  });
  flip("waveHead", "Head of the wave (foam that rolls, loop)", "loop", { cols: 4, rows: 4, cell: 256, fps: 24 }, n => {
    const nz = n("ax_wnoise", { kind: "billow", freq: 3, oct: 2, warp: 0.5, evolve: 1, seed: 3 });
    const d = n("cc_code", { ret: "1", code: "// A: noise. High on the side of the wall, low in front\nfloat x = UV.x;\nfloat h = 0.92 * pow(smoothstep(0.02, 0.75, x), 1.3);\nreturn h - UV.y + (A - 0.5) * 0.28 * smoothstep(0, 0.2, UV.y);" }, { a: nz });
    const v = n("cc_code", { ret: "1", code: "return lerp(0.3 + 0.4 * A, 1, max(smoothstep(0.13, 0.09, B), smoothstep(0.5, 0.56, A)));" }, { a: nz, b: d });
    n("output", WATER, { value: v, alpha: n("cc_code", { ret: "1", code: "return smoothstep(0, 0.015, A) * smoothstep(1, 0.6, UV.x + 0.15 * sin(UV.y * 9));" }, { a: d }) });
  });
  tex("wallSand", "Sand light (low part of a wall)", n => n("output", MASK({ edge: 0 }), { value: n("cc_code", { ret: "1", code: LOWF + "return smoothstep(0.42, 0.08, UV.y + 0.03 * sin(6.2832 * UV.x)) * smoothstep(low + 0.004, low + 0.03, UV.y);" }) }));

  Object.assign(AF.refEffects, {
    poisondome: { name: "Poison dome", dur: 6, cam: { yaw: 0, pitch: -9, dist: 1050, tz: 130 }, layers: [
      { name: "Motes", tex: "tex:softGlow", spawn: "rate", delay: 1.7, emit: 3, rate: 16, life: 1.3, lifeVar: 0.4, size: 11, sizeVar: 0.5, s1: 0.3, ease: "lin", pz: 110, shape: "sphere", radius: 300, vel: "cone", cone: 60, speed: 50, turb: 26, bright: 6, c0: "#d0ff4a", c1: "#5ae03a", fin: 0.2, fout: 0.4 },
      { name: "Burst", tex: "toxicBurst", delay: 1.03, life: 0.175, size: 800, s0: 1.1, s1: 1.22, ease: "lin", pz: 185, blend: "alpha", bright: 1.15, fout: 0 },
      { name: "Light of the dome", tex: "tex:softGlow", delay: 1.16, life: 0.8, size: 640, s0: 1, s1: 1, pz: 120, bright: 0.45, c0: "#c8ff3a", c1: "#8af020", fin: 0.03, fout: 0.8 },
      { name: "Veils outside", mesh: "mesh:smokeDome", tex: "tex:domeVeils", delay: 1.24, life: 4, mscale: 3.04, s0: 0.96, s1: 1, ease: "pop", blend: "alpha", alpha: 0.6, tileU: 2, panU: 1, face1: true, rim: true, rpow: 1.6, rmin: 0, cr: "#1f9c76", c0: "#1a9a70", c1: "#1a9a70", fin: 0.1, fout: 0.08 },
      { name: "Dome, birth", mesh: "mesh:smokeBlob", tex: "tex:petalGlow", delay: 1.2, life: 0.75, mscale: 3.03, s0: 0.86, s1: 1, ease: "pop", blend: "alpha", cap: true, face1: true, rim: true, rpow: 2.4, rmin: 1, cr: "#38c884", bright: 1.15, fout: 0.65 },
      { name: "Dome, petals", mesh: "mesh:smokeDome", tex: "tex:petalLines", uvm: "polar", panY: -0.07, panX: 0.012, dst: "tex:perlin", dsU: 0.03, dsV: 0.05, dsY: 0.05, dsX: 0.04, dis: "tex:roundHoles", dtu: 4, dtv: 2, delay: 1.25, life: 4.4, mscale: 3.01, s0: 0.86, s1: 1.01, ease: "pop", blend: "alpha", c0: "#0f5844", c1: "#0f5844", cap: true, face1: true, rim: true, rpow: 0.32, rmin: 0, cr: "#0c5442", fin: 0.22, d0: 0, d1: 1, dfrom: 0.87, dsoft: 0.12, dtail: 0, fout: 0 },
      { name: "Dome", mesh: "mesh:smokeDome", tex: "tex:petalGlow", dis: "tex:roundHoles", dtu: 4, dtv: 2, delay: 1.2, life: 4.45, mscale: 3, s0: 0.86, s1: 1, ease: "pop", blend: "alpha", cap: true, face1: true, rim: true, rpow: 2.3, rmin: 1, cr: "#26b483", d0: 0, d1: 1, dfrom: 0.87, dsoft: 0.12, dtail: 0, edge: 0.6, ce: "#c8ff4a", fout: 0 },
      { name: "Cloud", tex: "toxicCloud", delay: 0.52, life: 0.66, size: 740, s0: 0.75, s1: 1, pz: 150, blend: "alpha", bright: 1, fin: 0.05, fout: 0.05 },
      { name: "First light", tex: "tex:softGlow", delay: 0.47, life: 0.72, size: 780, s0: 0.3, s1: 1, pz: 100, bright: 1.1, c0: "#d0ff40", c1: "#a8f030", fin: 0.12, fout: 0.05 },
      { name: "Drop, standing", tex: "acidCrownB", delay: 0.1, life: 0.55, count: 3, size: 135, sizeVar: 0.4, s0: 0.7, s1: 1.1, pz: -6, shape: "disc", radius: 35, bottom: true, blend: "alpha", bright: 1.2, fout: 0.1 },
      { name: "Drop, on the ground", tex: "toxicSplat", life: 0.46, size: 420, s0: 0.75, s1: 1.05, pz: 3, align: "ground", blend: "alpha", fout: 0 },
      { name: "Skirt on the ground", tex: "tex:smokeSkirt", delay: 1.26, life: 4.2, size: 790, s0: 0.8, s1: 1, ease: "pop", pz: 2, align: "ground", blend: "alpha", c0: "#177458", c1: "#177458", alpha: 0.92, fin: 0.03, fout: 0.12 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.5, life: 5, size: 800, pz: 1, align: "ground", bright: 0.5, c0: "#7ae02a", c1: "#3ab040", fin: 0.08, fout: 0.15 } ] },
    snakebite: { name: "Snake bite", dur: 5, cam: { yaw: 0, pitch: -17, dist: 980, tz: 40 }, layers: [
      { name: "Bubbles", tex: "tex:acidBubble", spawn: "rate", delay: 0.42, emit: 3.6, rate: 30, life: 0.75, lifeVar: 0.35, size: 34, sizeVar: 0.5, s0: 0.2, s1: 1, pz: 2, shape: "disc", radius: 250, bottom: true, blend: "alpha", bright: 1.1, fin: 0.05, fout: 0.08 },
      { name: "Drops", tex: "tex:softGlow", delay: 0.12, count: 44, life: 0.8, lifeVar: 0.4, size: 12, sizeVar: 0.6, s1: 0.4, ease: "lin", pz: 20, shape: "disc", radius: 190, vel: "cone", cone: 90, speed: 420, speedVar: 0.5, grav: -1100, blend: "alpha", bright: 2, c0: "#5cf03a", c1: "#2cc83a", fout: 0.2 },
      { name: "Splash, border", tex: "acidCrown", delay: 0.27, count: 17, life: 0.5, lifeVar: 0.25, size: 185, sizeVar: 0.4, s0: 0.6, s1: 1.15, pz: -8, shape: "ring", radius: 285, vel: "radial", flat: 1, speed: 70, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Splash, inside", tex: "acidCrownB", delay: 0.24, count: 22, life: 0.55, lifeVar: 0.3, size: 165, sizeVar: 0.45, s0: 0.55, s1: 1.2, pz: -8, shape: "disc", radius: 265, vel: "radial", flat: 1, speed: 80, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Splash, first", tex: "acidCrownB", count: 5, life: 0.26, lifeVar: 0.25, size: 90, sizeVar: 0.4, s0: 0.5, s1: 1.1, pz: -5, shape: "disc", radius: 45, vel: "radial", flat: 1, speed: 160, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Splash, middle", tex: "acidCrown", delay: 0.13, count: 12, life: 0.4, lifeVar: 0.25, size: 120, sizeVar: 0.35, s0: 0.5, s1: 1.1, pz: -6, shape: "disc", radius: 130, vel: "radial", flat: 1, speed: 190, drag: 3, bottom: true, blend: "alpha", bright: 1.1, fout: 0.1 },
      { name: "Pool", tex: "tex:acidPaint", tileU: 2, tileV: 2, panX: 0.03, panY: 0.05, msk: "tex:poolShape", dst: "tex:perlin", dsU: 0.03, dsV: 0.03, dsX: 0.05, dsY: 0.08, dis: "tex:roundHoles", delay: 0.24, life: 4.62, size: 780, s0: 0.05, s1: 1, ease: "pop", pz: 2, align: "ground", blend: "alpha", bright: 1.05, d0: 0, d1: 1, dfrom: 0.86, dsoft: 0.05, dtail: 0, fout: 0 },
      { name: "Green light", tex: "tex:softGlow", delay: 0.1, life: 4.4, size: 800, pz: 1, align: "ground", bright: 0.35, c0: "#4af02a", c1: "#2cc83a", fin: 0.08, fout: 0.2 } ] },
    watercove: { name: "Water cove", dur: 5, cam: { yaw: 0, pitch: -8, dist: 1150, tz: 130 }, layers: [
      { name: "Shield, crack", mesh: "mesh:waterDomeMesh", tex: "tex:domeCrack", delay: 2.6, life: 0.24, mscale: 3.03, s1: 1, face1: true, bright: 2.2, c0: "#ffd23a", c1: "#ffb52a", fin: 0.05, fout: 0.5 },
      { name: "Shield, border of gold", mesh: "mesh:waterDomeMesh", tex: "tex:plainLight", delay: 0.8, life: 1.95, mscale: 3.05, s1: 1, face1: true, rim: true, rpow: 5, rmin: 0, cr: "#ffb43a", c0: "#000000", c1: "#000000", bright: 2.6, fin: 0.04, fout: 0.08 },
      { name: "Shield, lines of gold", mesh: "mesh:waterDomeMesh", tex: "tex:domeGold", delay: 0.75, life: 2, mscale: 3.02, s1: 1, face1: true, bright: 2.6, c0: "#ffa83a", c1: "#f0842a", fin: 0.05, fout: 0.25 },
      { name: "Shield, white strokes", mesh: "mesh:waterDomeMesh", tex: "waterStrokes", delay: 0.84, life: 1.8, mscale: 3.01, s1: 1, face1: true, blend: "alpha", bright: 0.9, fout: 0 },
      { name: "Shield, tint", mesh: "mesh:waterDomeMesh", tex: "tex:plainLight", delay: 0.8, life: 1.95, mscale: 3.005, s1: 1, face1: true, blend: "alpha", alpha: 0.62, c0: "#6a5c3c", c1: "#33504c", fin: 0.06, fout: 0.25 },
      { name: "Water, breaking", mesh: "mesh:waterDomeMesh", tex: "waterBreak", delay: 4.37, life: 0.4, mscale: 3, s1: 1, step: true, blend: "alpha", fout: 0 },
      { name: "Water dome", mesh: "mesh:waterDomeMesh", tex: "tex:domeWater", tex2: "tex:domeLight", t2m: "add", t2b: 0.7, t2X: 0.05, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.05, dsY: 0.1, panX: 0.03, delay: 0.82, life: 3.56, mscale: 3, s1: 1, face1: true, blend: "alpha", rim: true, rpow: 2.7, rhard: 0.8, rmin: 1, cr: "#eef4f0", fout: 0 },
      { name: "Water, closing", mesh: "mesh:waterDomeMesh", tex: "waterBlades", delay: 0.55, life: 0.3, mscale: 3, s1: 1, step: true, blend: "alpha", fout: 0 },
      { name: "Foam on the ground", tex: "tex:foamLine", uvm: "polar", tileU: 3, panX: 0.12, dst: "tex:perlin", dsV: 0.012, dsU: 0.02, dsX: 0.2, dsY: 0.1, delay: 0.78, life: 3.77, size: 655, s1: 1, pz: 1, align: "ground", blend: "alpha", fin: 0.03, fout: 0.03 },
      { name: "First border", mesh: "mesh:waterDomeMesh", tex: "tex:plainLight", delay: 0.12, life: 0.75, mscale: 3.05, s1: 1, face1: true, rim: true, rpow: 7, rmin: 0, cr: "#ff9a34", c0: "#000000", c1: "#000000", bright: 1.4, fin: 0.7, fout: 0.05 },
      { name: "First lines of gold", mesh: "mesh:waterDomeMesh", tex: "tex:domeGold", dis: "tex:dissolveWisps", delay: 0.25, life: 0.6, mscale: 3.02, s1: 1, bright: 0.75, c0: "#c87a35", c1: "#f0a048", d0: 0.95, d1: 0.18, dfrom: 0, dsoft: 0.22, dtail: 0, fin: 0.2, fout: 0.05 },
      { name: "Golden threads", mesh: "mesh:goldThreads", tex: "tex:threadSweep", life: 0.6, mscale: 1.55, s0: 0.1, s1: 1, bright: 0.9, c0: "#ffd06a", c1: "#e07a2a", fout: 0.5 },
      { name: "Drop of water", mesh: "mesh:waterDomeMesh", tex: "tex:domeWater", tex2: "tex:domeLight", t2m: "add", t2b: 0.7, delay: 0.02, life: 0.2, mscale: 0.5, s0: 0.2, s1: 1, ease: "pop", face1: true, blend: "alpha", rim: true, rpow: 2, rhard: 0.6, rmin: 1, cr: "#fff2d0", fout: 0.3 },
      { name: "Golden flash", tex: "tex:softGlow", delay: 0.1, life: 0.4, size: 170, s0: 0.5, s1: 1.1, pz: 15, bright: 1.3, c0: "#ffb878", c1: "#b07890", fin: 0.2, fout: 0.6 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.75, life: 2, size: 800, s1: 1.2, pz: 1, align: "ground", bright: 0.5, c0: "#ffb04a", c1: "#e08a3a", fin: 0.06, fout: 0.2 } ] },
    watertide: { name: "Water tide", dur: 6, cam: { yaw: 24, pitch: -7, dist: 980, tz: 200 }, layers: [
      { name: "Head of the wave", mesh: "mesh:waveHeadMesh", tex: "tex:foamBoil", msk: "tex:headShape", dst: "tex:perlin", dsU: 0.22, dsV: 0.18, dsY: -0.9, dsX: 0.5, life: 1, px: -800, s1: 1, yaw: -45, spin: 86, panX: 0.7, panY: -0.9, tileV: 1.4, blend: "alpha", fout: 0.15 },
      { name: "Threads of gold", mesh: "mesh:waterWallMesh", tex: "tex:wallGold", dis: "tex:dissolveWisps", delay: 0.8, life: 4.5, s1: 1, tileU: 1.6, panX: 0.1, bright: 1.7, c0: "#ffc04a", c1: "#f0903a", d0: 0.25, d1: 0.95, dfrom: 0.75, dsoft: 0.5, dtail: 0, fin: 0.08, fout: 0.1 },
      { name: "Foam, crest, growing", mesh: "mesh:wallCrestMesh", tex: "tex:foamStrip", dis: "tex:dissolveWisps", s1: 1, blend: "alpha", c0: "#eef8f4", c1: "#eef8f4", bright: 1.05, tileU: 2.4, panX: 0.12, life: 1, d0: 1, d1: 0, dfrom: 0, dsoft: 0.05, dtail: 0.93, fout: 0 },
      { name: "Foam, crest", mesh: "mesh:wallCrestMesh", tex: "tex:foamStrip", dis: "tex:dissolveWisps", s1: 1, blend: "alpha", c0: "#eef8f4", c1: "#eef8f4", bright: 1.05, tileU: 2.4, panX: 0.12, delay: 1, life: 4.6, d0: 0, d1: 1, dfrom: 0.88, dsoft: 0.03, dtail: 0.6, fout: 0 },
      { name: "Foam, foot, growing", mesh: "mesh:wallFootMesh", tex: "tex:foamStrip", dis: "tex:dissolveWisps", s1: 1, blend: "alpha", c0: "#eef8f4", c1: "#eef8f4", bright: 1.05, tileU: 3, panX: 0.07, life: 1, d0: 1, d1: 0, dfrom: 0, dsoft: 0.05, dtail: 0.93, fout: 0 },
      { name: "Foam, foot", mesh: "mesh:wallFootMesh", tex: "tex:foamStrip", dis: "tex:dissolveWisps", s1: 1, blend: "alpha", c0: "#eef8f4", c1: "#eef8f4", bright: 1.05, tileU: 3, panX: 0.07, delay: 1, life: 4.6, d0: 0, d1: 1, dfrom: 0.88, dsoft: 0.03, dtail: 0.6, fout: 0 },
      { name: "Water wall, growing", mesh: "mesh:waterWallMesh", tex: "tex:wallWater", tex2: "tex:waterLight", t2m: "add", t2b: 0.6, t2U: 1.6, t2V: 1, t2X: 0.06, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.06, dsY: 0.1, dsT: 2, dis: "tex:dissolveWisps", life: 1, s1: 1, tileU: 3, panX: 0.05, blend: "alpha", rim: true, rpow: 1.3, rhard: 0.85, rmin: 1, cr: "#f2fbf7", d0: 1, d1: 0, dfrom: 0, dsoft: 0.05, dtail: 0.93, edge: 1, ce: "#ffffff", fout: 0 },
      { name: "Water wall", mesh: "mesh:waterWallMesh", tex: "tex:wallWater", tex2: "tex:waterLight", t2m: "add", t2b: 0.6, t2U: 1.6, t2V: 1, t2X: 0.06, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.06, dsY: 0.1, dsT: 2, dis: "tex:dissolveWisps", delay: 1, life: 4.6, s1: 1, tileU: 3, panX: 0.05, blend: "alpha", rim: true, rpow: 1.3, rhard: 0.85, rmin: 1, cr: "#f2fbf7", d0: 0, d1: 1, dfrom: 0.88, dsoft: 0.03, dtail: 0.6, edge: 2, ce: "#ffffff", fout: 0 } ] },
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
      { name: "Pink wall", tex: "tex:pinkWall", delay: 0, life: 0.5, size: 680, stretch: 0.28, s0: 0.9, s1: 1.05, ease: "pop", bottom: true, pz: 34, blend: "alpha", bright: 1, alpha: 0.7, fin: 0.06, fout: 0.2, tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.3, t2Y: 0.1 },
      { name: "Violet haze inside", tex: "tex:softGlow", delay: 1.05, life: 0.32, size: 800, pz: 130, blend: "alpha", alpha: 0.75, c0: "#3a0a5a", c1: "#2c0850", fin: 0.15, fout: 0.55 },
      { name: "Violet smoke", tex: "tex:softGlow", delay: 1.12, count: 9, life: 0.28, lifeVar: 0.2, size: 560, sizeVar: 0.25, s0: 0.8, s1: 1.2, pz: 90, shape: "ring", radius: 280, vel: "cone", cone: 30, speed: 200, blend: "alpha", alpha: 0.28, c0: "#6a28b0", c1: "#4a1486", fin: 0.3, fout: 0.5 },
      { name: "Low wisps", tex: "tex:softGlow", delay: 0.45, count: 16, life: 0.55, lifeVar: 0.05, size: 420, sizeVar: 0.25, stretch: 0.6, s0: 0.9, s1: 1.15, pz: 40, shape: "ring", radius: 470, blend: "alpha", alpha: 0.28, c0: "#7b23bf", c1: "#5a14a0", fin: 0.3, fout: 0.15 },
      { name: "Dark foot of the bell", tex: "tex:softGlow", delay: 0.47, life: 0.17, size: 800, s0: 0.9, s1: 1, pz: 7, align: "ground", blend: "alpha", c0: "#4a0878", c1: "#4a0878", fin: 0.25, fout: 0.4 },
      { name: "Golden circle", tex: "tex:goldOrbit", delay: 0.12, life: 0.89, size: 800, s0: 0.7, s1: 1.18, ease: "pop", pz: 6, align: "ground", spin: 70, bright: 2.6, c0: "#ffd8a0", c1: "#ff9a6a", fin: 0.08, fout: 0.08 },
      { name: "Hot floor", tex: "tex:softGlow", delay: 0.1, life: 0.93, size: 780, stretch: 1, s0: 0.5, s1: 1, ease: "pop", pz: 8, align: "ground", bright: 0.95, c0: "#ff9a5a", c1: "#ff8a4a", fin: 0.2, fout: 0.05 },
      { name: "Violet band", tex: "tex:novaBand", delay: 0.4, life: 0.62, size: 800, s0: 1.48, s1: 1.56, ease: "lin", pz: 3, align: "ground", spin: 30, blend: "alpha", alpha: 0.75, fin: 0.2, fout: 0.06 },
      { name: "Violet wave", tex: "tex:novaWave", life: 0.56, size: 800, s0: 0.48, s1: 1.22, pz: 3, align: "ground", spin: 120, blend: "alpha", bright: 0.85, fin: 0.02, fout: 0.35, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.2, dsY: 0.25 } ] },
    skylaser: { name: "Sky laser", dur: 6.6, cam: { yaw: 0, pitch: -7, dist: 1150, tz: 190 }, layers: [
      { name: "First beam", mesh: "mesh:aimLine", tex: "tex:plainLight", life: 0.16, mscale: 1, s0: 1, s1: 1, bright: 2.2, c0: "#ffb45a", c1: "#ff8a3a", fin: 0.2, fout: 0.2 },
      { name: "Aiming beams", mesh: "mesh:aimBeams", tex: "tex:plainLight", delay: 0.08, life: 1.85, mscale: 3.1, s0: 0.14, s1: 1, ease: "lin", spin: 40, bright: 1.5, c0: "#ffa850", c1: "#ff7a2a", fin: 0.05, fout: 0.08 },
      { name: "Aiming circle", tex: "tex:thinRing", delay: 0.08, life: 1.85, size: 690, s0: 0.14, s1: 1, ease: "lin", pz: 3, align: "ground", bright: 0.8, c0: "#ff8a3a", c1: "#ff6a1e", fin: 0.05, fout: 0.08 },
      { name: "Hologram", mesh: "mesh:holoRing", tex: "tex:holoBand", delay: 1, life: 0.85, mscale: 1, s0: 1, s1: 1.05, pz: 60, vel: "cone", cone: 0, speed: 260, speedVar: 0, tileU: 2, panU: 0.5, bright: 1.1, c0: "#ff3a1a", c1: "#ff7a3a", fin: 0.15, fout: 0.35 },
      { name: "Red sparks", tex: "tex:softGlow", spawn: "rate", delay: 0.6, emit: 0.9, rate: 16, life: 0.6, lifeVar: 0.3, size: 7, sizeVar: 0.5, stretch: 3, s1: 0.4, ease: "lin", pz: 60, shape: "disc", radius: 90, vel: "cone", cone: 6, speed: 260, speedVar: 0.4, align: "vel", bright: 7, c0: "#ff3a1a", c1: "#ff2010", fin: 0.1, fout: 0.3 },
      { name: "Stones, first", mesh: "mesh:laserShard", tex: "tex:plainLight", delay: 2.5, count: 40, life: 1.05, lifeVar: 0.35, mscale: 1.1, sizeVar: 0.7, s1: 0.8, ease: "lin", pz: 10, shape: "disc", radius: 290, vel: "cone", cone: 30, speed: 1500, speedVar: 0.75, drag: 2.2, grav: -500, rotRand: true, spin: 300, face1: true, blend: "alpha", c0: "#d86a10", c1: "#6a1006", fin: 0.04, fout: 0.1 },
      { name: "Stones", mesh: "mesh:laserShard", tex: "tex:plainLight", spawn: "rate", delay: 2.9, emit: 2.2, rate: 20, life: 1, lifeVar: 0.3, mscale: 0.7, sizeVar: 0.7, s1: 0.6, ease: "in", pz: 10, shape: "disc", radius: 290, vel: "cone", cone: 24, speed: 420, speedVar: 0.5, rotRand: true, spin: 260, face1: true, blend: "alpha", c0: "#c03a14", c1: "#6a1008", fin: 0.04, fout: 0.15 },
      { name: "Spikes of light", tex: "laserHit", delay: 2.41, life: 0.13, size: 620, s0: 0.8, s1: 1.1, bottom: true, pz: 0, blend: "alpha", bright: 2, fout: 0 },
      { name: "White flash", mesh: "mesh:beamColumn", tex: "tex:plainLight", delay: 2.5, life: 0.6, mscale: 3.2, s0: 1, s1: 1, face1: true, blend: "alpha", bright: 2, c0: "#fffbe0", c1: "#ffa826", fout: 0.6 },
      { name: "Impact", tex: "tex:softGlow", delay: 2.47, life: 0.45, size: 800, stretch: 2, pz: 200, bright: 3, c0: "#fff0b0", c1: "#ffa03a", fout: 0.75 },
      { name: "Burnt branches", mesh: "mesh:laserFootMesh", tex: "tex:burntRoots", dst: "tex:fireTongues", dsU: 0.03, dsV: 0.02, dsY: 0.5, delay: 2.6, life: 3.25, mscale: 3.14, s1: 1, tileU: 2, face1: true, blend: "alpha", fin: 0.03, fout: 0.1 },
      { name: "Foot, in front", mesh: "mesh:laserFootMesh", tex: "tex:footTongues", dst: "tex:fireTongues", dsU: 0.03, dsV: 0.12, dsY: 0.9, dis: "tex:fireTongues", dax: "v", dtail: 0.6, d0: 0.32, d1: 0.32, dsoft: 0.12, dpY: 1.2, dtu: 6, delay: 2.6, life: 3.25, mscale: 3.13, s1: 1, tileU: 3, panX: 0.05, face1: true, blend: "alpha", bright: 1.25, fin: 0.03, fout: 0.1 },
      { name: "Heat of the foot", mesh: "mesh:laserFootMesh", tex: "tex:footHeat", delay: 2.55, life: 3.1, mscale: 3.12, s1: 1, face1: true, blend: "alpha", bright: 1.15, fin: 0.03, fout: 0.12 },
      { name: "Bars, yellow", mesh: "mesh:beamColumn", tex: "tex:barsLight", tex2: "tex:perlin", t2m: "cut", t2b: 2.4, t2V: 0.1, t2X: 0.5, delay: 2.7, life: 2.85, mscale: 3.112, s1: 1, tileU: 1, panX: -0.09, face1: true, blend: "alpha", bright: 1.05, fin: 0.02, fout: 0.06 },
      { name: "Bars, dark", mesh: "mesh:beamColumn", tex: "tex:barsDark", tex2: "tex:perlin", t2m: "cut", t2b: 2.4, t2V: 0.1, t2X: -0.6, delay: 2.7, life: 2.85, mscale: 3.11, s1: 1, tileU: 1, panX: 0.12, face1: true, blend: "alpha", bright: 1, fin: 0.02, fout: 0.06 },
      { name: "Light of the heart", mesh: "mesh:beamColumn", tex: "tex:columnHeat", delay: 2.55, life: 3.2, mscale: 3.105, s1: 1, face1: true, cap: true, bright: 0.16, c0: "#ffc860", c1: "#ffb050", fin: 0.02, fout: 0.05 },
      { name: "Laser, end", mesh: "mesh:beamColumn", tex: "laserEnd", delay: 5.58, life: 0.54, mscale: 3.1, s1: 1, face1: true, cap: true, step: true, blend: "alpha", fout: 0 },
      { name: "Last beam", mesh: "mesh:lastBeam", tex: "tex:laserPaint", delay: 5.68, life: 0.34, mscale: 3.1, s0: 1, s1: 0.14, ease: "in", face1: true, cap: true, blend: "alpha", bright: 1.1, fout: 0.08 },
      { name: "Laser", mesh: "mesh:beamColumn", tex: "tex:laserPaint", delay: 2.52, life: 3.08, mscale: 3.1, s1: 1, face1: true, cap: true, blend: "alpha", bright: 1.05, fout: 0 },
      { name: "Hot ground", tex: "tex:softGlow", delay: 2.46, life: 4.1, size: 800, pz: 2, align: "ground", bright: 1.8, c0: "#ff8a2a", c1: "#ff2a0a", fin: 0.02, fout: 0.25 },
      { name: "White heart of the ground", tex: "tex:softGlow", delay: 5.6, life: 0.6, size: 260, pz: 3, align: "ground", bright: 2, c0: "#ffd06a", c1: "#ff4a1a", fin: 0.05, fout: 0.6 },
      { name: "Embers", tex: "tex:softGlow", spawn: "rate", delay: 2.6, emit: 3.4, rate: 75, life: 0.75, lifeVar: 0.4, size: 9, sizeVar: 0.6, stretch: 2, s1: 0.2, ease: "lin", pz: 20, shape: "disc", radius: 230, vel: "cone", cone: 30, speed: 300, speedVar: 0.5, align: "vel", bright: 7, c0: "#ffb84a", c1: "#ff4a10", fout: 0.4 } ] }
  });
})();
