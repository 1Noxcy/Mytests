/* VFX All-in-One · ex-nodes.js — one practical example per node added in v113, and their pages in the Nodes guide. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, FP = AF.flipbookPresets = AF.flipbookPresets || {}, TP = AF.texturePresets = AF.texturePresets || {}, MP = AF.meshPresets = AF.meshPresets || {};
  const N = (id, type, x, y, p, more) => Object.assign({ id, type, x, y, preview: true, p: p || {} }, more || {}), L = (from, to, ti, fo) => ({ from, fo: fo || "out", to, ti });
  const cols = (list, pos) => { const o = {}; list.forEach((h, i) => { o["p" + i] = pos[i]; o["r" + i] = parseInt(h.slice(1, 3), 16) / 255; o["g" + i] = parseInt(h.slice(3, 5), 16) / 255; o["b" + i] = parseInt(h.slice(5, 7), 16) / 255; }); return o; };

  /* Subgraph: one flame tongue, used three times with its own values */
  FP.subCampfire = () => ({ name: "Campfire from one flame (Subgraph ×3)", cols: 8, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    subs: { gflame: { name: "Flame tongue", desc: "One flame tongue: a drop shape eaten by a noise that rises. Height, size and seed are its settings.", frames: [],
      nodes: [N(101, "sg_inv", 0, 0, { name: "UV" }), N(102, "warp", 270, 0, { strength: 0.07, wscale: 3, evolve: 1, scroll: 2 }, { expose: ["strength"] }), N(103, "shape", 540, 0, { shape: "drop", size: 0.2, soft: 0.04, inner: 0.9, tip: 2.9, offY: -0.2 }, { expose: ["size", "tip", "offX"] }),
        N(104, "panner", 270, 320, { sx: 0, sy: 2 }), N(105, "noise", 540, 320, { kind: "fbm", freq: 5, oct: 3, evolve: 1, seed: 4 }, { expose: ["seed"] }), N(106, "remap", 810, 320, { lo: 0.25, hi: 0.95 }), N(107, "blend", 1080, 60, { bmode: "sub", in_op: 0.5 }), N(108, "sg_outf", 1350, 60, { name: "Flame" })],
      links: [L(101, 102, "uv"), L(102, 103, "uv"), L(101, 104, "uv"), L(104, 105, "uv"), L(105, 106, "x"), L(103, 107, "a"), L(106, 107, "b"), L(107, 108, "x")] } },
    nodes: [N(1, "uv", 0, 260), N(2, "sg_gflame", 260, 0, { p103_size: 0.23, p103_tip: 2.9, p105_seed: 4 }), N(3, "sg_gflame", 260, 300, { p103_size: 0.16, p103_tip: 2.8, p103_offX: -0.17, p105_seed: 11, p102_strength: 0.09 }), N(4, "sg_gflame", 260, 600, { p103_size: 0.14, p103_tip: 3.1, p103_offX: 0.18, p105_seed: 27, p102_strength: 0.1 }),
      N(5, "st_smooth", 540, 120, { mode: "0", k: 0.5 }), N(6, "st_smooth", 800, 260, { mode: "0", k: 0.5 }), N(7, "st_glow", 1060, 260, { thr: 0.15, radius: 20, amt: 0.45 }),
      N(8, "output", 1330, 260, { lo: 0.03, hi: 0.95, gamma: 0.85, edge: 0.05, alphaMode: "color", ramp: [[0, "#2a0600"], [0.25, "#c2330a"], [0.55, "#ff9a2a"], [0.85, "#ffe28a"], [1, "#fffbe8"]] })],
    links: [L(1, 2, "i101"), L(1, 3, "i101"), L(1, 4, "i101"), L(2, 5, "a", "o108"), L(3, 5, "b", "o108"), L(5, 6, "a"), L(4, 6, "b", "o108"), L(6, 7, "x"), L(7, 8, "value")] });

  /* Animated Scatter: sparks thrown by an impact, two layers with different paths */
  FP.scatterSparks = () => ({ name: "Impact sparks (Animated Scatter)", cols: 8, rows: 4, cell: 256, mode: "oneshot", fps: 30, quality: 2,
    nodes: [N(1, "shape", 0, 0, { shape: "circle", size: 0.46, soft: 0.03, inner: 0.9 }),
      N(2, "as_scatter", 280, 0, { count: 46, seed: 7, shape: "1", areaW: 0.06, areaH: 0.06, offY: -0.12, window: 0.06, life: 0.92, lifeR: 0.6, dir: "0", angle: 90, spread: 175, speed: 2.1, speedR: 0.75, grav: 0.9, drag: 5, s0: 0.066, s1: 0.03, sizeR: 0.5, stretch: 4, fin: 0.01, fout: 0.35, comb: "1", valR: 0.3 }),
      N(3, "as_scatter", 280, 420, { count: 26, seed: 21, shape: "1", areaW: 0.12, areaH: 0.05, offY: -0.12, window: 0.35, life: 0.62, lifeR: 0.4, dir: "0", angle: 90, spread: 100, speed: 0.55, speedR: 0.8, grav: -0.05, drag: 2, sway: 0.03, swayN: 1.6, s0: 0.044, s1: 0.016, sizeR: 0.6, fin: 0.05, fout: 0.5, comb: "1", valR: 0.5 }),
      N(4, "curve", 280, 800, { v0: 1, v1: 0, ease: "out" }), N(5, "shape", 0, 420, { shape: "circle", size: 0.3, soft: 0.2, inner: 1, offY: -0.12 }), N(6, "mul", 560, 640), N(7, "remap", 780, 640, { lo: 0.45, hi: 1 }), N(8, "add", 560, 160), N(9, "add", 1000, 260), N(10, "st_glow", 1220, 260, { thr: 0.12, radius: 9, amt: 1.1 }),
      N(11, "output", 1480, 260, { lo: 0.02, hi: 1.1, edge: 0.03, alphaMode: "color", ramp: [[0, "#3a0a00"], [0.3, "#e0480c"], [0.6, "#ffb347"], [1, "#fff7dc"]] })],
    links: [L(1, 2, "x"), L(1, 3, "x"), L(5, 6, "a"), L(4, 6, "b"), L(6, 7, "x"), L(2, 8, "a"), L(3, 8, "b"), L(8, 9, "a"), L(7, 9, "b"), L(9, 10, "x"), L(10, 11, "value")] });

  /* Feedback: two wisps circling, their light stays behind and curls like smoke */
  FP.feedbackWisps = () => ({ name: "Circling wisps with smoky trails (Feedback)", cols: 8, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [N(1, "rotator", 0, 0, { turns: 1 }), N(2, "shape", 260, 0, { shape: "circle", size: 0.055, soft: 0.02, inner: 0.7, offX: 0.29 }), N(3, "shape", 260, 330, { shape: "circle", size: 0.04, soft: 0.02, inner: 0.7, offX: -0.2 }), N(4, "max", 520, 120),
      N(5, "fb_feedback", 760, 120, { fade: 0.62, comb: "0", amt: 1, swirl: 0.42, sscale: 5, sevo: 1, seed: 8, zoom: 0.25, turn: 40, blur: 7, steps: "64", res: "1" }), N(7, "st_glow", 1040, 120, { thr: 0.3, radius: 12, amt: 0.7 }),
      N(8, "output", 1300, 120, { lo: 0.03, hi: 1.05, gamma: 0.85, edge: 0.05, alphaMode: "color", ramp: [[0, "#031a2b"], [0.3, "#0a6f8f"], [0.6, "#35e0c8"], [0.85, "#c9fff0"], [1, "#ffffff"]] })],
    links: [L(1, 2, "uv"), L(1, 3, "uv"), L(2, 4, "a"), L(3, 4, "b"), L(4, 5, "x"), L(5, 7, "x"), L(7, 8, "value")] });

  /* Height to Normal + Normal Blend: big shapes and small grain, a second output next to the color */
  TP.normalIce = () => ({ name: "Cracked ice: color + blended normals (Height to Normal, Normal Blend)", cell: 1024, output: "image", seam: "wrap",
    nodes: [N(1, "warp", 0, 0, { strength: 0.03, wscale: 4, evolve: 0 }), N(2, "ax_cells", 260, 0, { kind: "crack", freq: 5, jit: 1, thick: 0.035, soft: 0.02, seed: 8 }), N(3, "ax_cells", 260, 340, { kind: "flat", freq: 5, jit: 1, seed: 8 }), N(4, "noise", 0, 680, { kind: "fbm", freq: 24, oct: 4, evolve: 0, seed: 5 }), N(12, "noise", 0, 1000, { kind: "fbm", freq: 3, oct: 5, evolve: 0, seed: 9 }),
      N(5, "blend", 540, 120, { bmode: "sub", in_op: 0.6 }), N(6, "nm_from", 820, 120, { str: 9, blur: 2, tile: true }), N(7, "nm_from", 820, 560, { str: 2.5, blur: 0, tile: true }), N(8, "nm_blend", 1100, 300, { mode: "0", ka: 1, kb: 0.7 }), N(9, "output", 1380, 300, { alphaMode: "normal", edge: 0, oname: "N" }),
      N(10, "blend", 820, 1000, { bmode: "mul", in_op: 0.6 }), N(13, "blend", 1100, 900, { bmode: "add", in_op: 0.55 }), N(11, "output", 1380, 900, { lo: 0, hi: 1.05, edge: 0, alphaMode: "color", oname: "Color", ramp: [[0, "#06223c"], [0.35, "#1d6fa5"], [0.7, "#7cc8ee"], [1, "#f4fcff"]] })],
    activeOut: 9,
    links: [L(1, 2, "uv"), L(1, 3, "uv"), L(3, 5, "a"), L(2, 5, "b"), L(5, 6, "x"), L(4, 7, "x"), L(6, 8, "a"), L(7, 8, "b"), L(8, 9, "rgba"), L(12, 10, "a"), L(3, 10, "b"), L(10, 13, "a"), L(2, 13, "b"), L(13, 11, "value")] });

  /* Custom Code: a hexagon shield written in HLSL */
  FP.codeShield = () => ({ name: "Hexagon shield (Custom Code)", cols: 8, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [N(1, "cc_code", 0, 0, { ret: "1", in_a: 9, in_b: 0.08, code: "// A = number of hexagons, B = line width\nfloat2 p = (UV - 0.5) * 2;\nfloat r = length(p);\nif (r > 1) return 0;\n\n// bulge: the flat disc looks like a sphere\nfloat z = sqrt(1 - r * r);\nfloat2 q = p / (1 + z) * A;\n\n// hexagon grid\nfloat2 s = float2(1, 1.7320508);\nfloat2 a = fmod(q + 100 * s, s) - s * 0.5;\nfloat2 b = fmod(q + 100 * s + s * 0.5, s) - s * 0.5;\nfloat2 g = dot(a, a) < dot(b, b) ? a : b;\nfloat2 id = q - g;\ng = abs(g);\nfloat edge = 0.5 - max(dot(g, s * 0.5), g.x);\nfloat grid = smoothstep(B, 0, edge);\n\n// every hexagon blinks in turn, a wave goes up\nfloat rnd = frac(sin(dot(id, float2(12.98, 78.23))) * 43758.5);\nfloat blink = pow(0.5 + 0.5 * sin(6.2831853 * (Time * 2 + rnd)), 4);\nfloat wave = pow(0.5 + 0.5 * sin(6.2831853 * (p.y * 0.45 - Time)), 3);\n\nfloat rim = pow(1 - z, 2.5);\nreturn grid * (0.25 + 0.75 * wave) + blink * 0.22 + rim * 1.1;" }),
      N(2, "st_glow", 320, 0, { thr: 0.3, radius: 9, amt: 0.9 }), N(3, "output", 600, 0, { lo: 0.02, hi: 1.25, edge: 0.01, alphaMode: "color", ramp: [[0, "#02122e"], [0.3, "#0d56c8"], [0.65, "#45c8ff"], [1, "#f2fdff"]] })],
    links: [L(1, 2, "x"), L(2, 3, "value")] });

  /* Text / Glyph: a magic circle of runes */
  FP.runeCircle = () => ({ name: "Magic circle of runes (Text / Glyph)", cols: 8, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [N(1, "rotator", 0, 0, { turns: 1 }), N(2, "rotator", 0, 320, { turns: -1 }), N(3, "tx_text", 260, 0, { text: "futharkgwhnijpzstbemlngdo", font: "runes", lay: "circle", fit: true, size: 0.085, stroke: 0.1, rad: 0.355 }), N(4, "tx_text", 260, 360, { text: "algizthorn", font: "runes", lay: "circle", fit: true, size: 0.1, stroke: 0.09, rad: 0.18 }),
      N(5, "tx_text", 260, 720, { text: "o", font: "runes", lay: "line", size: 0.24, stroke: 0.09 }), N(6, "shape", 0, 1000, { shape: "ring", size: 0.445, thick: 0.008, soft: 0.003 }), N(7, "shape", 260, 1060, { shape: "ring", size: 0.335, thick: 0.005, soft: 0.003 }),
      N(8, "max", 540, 160), N(9, "max", 540, 860), N(10, "max", 760, 300), N(11, "max", 980, 420), N(12, "st_glow", 1220, 420, { thr: 0.2, radius: 12, amt: 0.8, core: 0.7 }),
      N(13, "output", 1480, 420, { lo: 0.02, hi: 1.2, edge: 0.01, alphaMode: "color", ramp: [[0, "#1c0640"], [0.35, "#6a2ce8"], [0.75, "#b98aff"], [1, "#fbf6ff"]] })],
    links: [L(1, 3, "uv"), L(2, 4, "uv"), L(3, 8, "a"), L(4, 8, "b"), L(6, 9, "a"), L(7, 9, "b"), L(8, 10, "a"), L(5, 10, "b"), L(10, 11, "a"), L(9, 11, "b"), L(11, 12, "x"), L(12, 13, "value")] });

  /* ---------- Mesh ---------- */
  const M = (from, to, ti) => ({ from, fo: "out", to, ti: ti || "mesh" });
  MP.glassShatter = () => ({ name: "Window shattering (Fracture, VAT)", nodes: [N(1, "mplane", 0, 0, { w: 160, h: 200, sx: 1, sy: 1 }), N(2, "mfract", 260, 0, { count: 44, seed: 5, conc: 1.1, iy: 0.15, iz: 0.1, ix: 0, thick: 2.5, uvs: 400, mode: "burst", t0: 0.06, wave: 0.12, speed: 190, up: 40, vvar: 0.5, grav: 1100, spin: 1.4, floor: true }), N(3, "meshout", 540, 0)], links: [M(1, 2), M(2, 3)] });
  MP.crackedGround = () => ({ name: "Cracked ground relief (Displace by Texture)", nodes: [N(1, "mplane", 0, 0, { w: 300, h: 300, sx: 24, sy: 24, orient: "up" }), N(2, "mdisptex", 260, 0, { src: "tex:groundCracks", amt: -32, mid: 0, sub: 2, smooth: 0.6 }), N(3, "meshout", 540, 0)], links: [M(1, 2), M(2, 3)] });
  MP.crystalRock = () => ({ name: "Crystals growing on a rock (Scatter on Surface, VAT)", nodes: [N(1, "mdebchunk", 0, 0, { style: "stone", size: 90, sdetail: 1, rough: 0.03, seed: 4 }), N(2, "mdebchunk", 0, 400, { style: "ice", size: 30, sdetail: 0, ilen: 3.2, icuts: 3, ipoint: 0.45, flat: 0, seed: 9 }), N(4, "mxform", 330, 400, { pitch: 90 }), N(3, "mscatter", 600, 0, { count: 38, seed: 3, dist: 11, sl0: 0, sl1: 100, size: 1, sizeR: 0.7, align: 0.85, tilt: 18, sink: 5, grow: true, g0: 0.05, g1: 0.75, gd: 0.25, go: "up", over: 0.35 }), N(5, "meshout", 890, 0)], links: [M(1, 3), M(2, 4), M(4, 3, "piece"), M(3, 5)] });

  const GUIDE = {
    sg_new: "You made a good flame with 6 nodes and you need three of them. Select the nodes, press Ctrl+G, then duplicate the subgraph: one flame, three nodes, each with its own size and seed. Fix the flame once inside and the three follow. Inside, right-click the name of a slider to make it a setting of the node.",
    sg_inf: "Inside a subgraph: a value that comes from outside, like a mask to multiply with. Its Default is used while nothing is plugged.", sg_inv: "Inside a subgraph: the UV the subgraph receives. With it, a flame made once can be moved, turned or warped from outside.", sg_inc: "Inside a subgraph: a color or a normal map that comes from outside, for example to add a glow to any colored effect.",
    sg_outf: "Inside a subgraph: the mask it gives. Add two Outputs to give the shape and its glow separately.", sg_outv: "Inside a subgraph: a UV it gives, to make your own distortion node (heat haze, water).", sg_outc: "Inside a subgraph: a color or a normal map it gives, for example a finished layer ready for Color Blend.",
    as_scatter: "Sparks of an impact: plug a soft dot, Direction Along the angle, 90°, Spread 170, some Gravity and Drag, then Stretch so fast sparks become streaks. For bubbles: a ring, Gravity −0.4 and Sway. For shards: a triangle, Spin 400. Plug Age into a Multiply to cool the color over life.",
    fb_feedback: "Frost on a window: Trail length 4 so nothing fades, Grow 0.6, and veins plugged into Guide: the ice creeps along them. A sword trail that dissolves into smoke: Trail length 0.4 with Swirl 0.5. Ink in water: Diffuse 12, Swirl 0.6, Trail length 2.",
    nm_from: "A normal map made inside the graph, layer by layer: cracks with a strong relief, the grain of the ice with a weak one. Slope gives the steep places, to put snow only where it is flat. For a single layer, Normal map on the Output is enough.",
    nm_blend: "Put the grain of a stone on top of its big cracks without flattening either. In Unreal the same thing is done by BlendAngleCorrectedNormals: doing it here saves one texture and its cost in the material.",
    cc_code: "A hexagon shield, a special falloff, a formula found in a tutorial or in a Custom node of your own material: paste it here and see it move. The same text works in Unreal's Custom node with inputs named UV, A, B, C, D, Color and Time.",
    tx_text: "A magic circle: Font Runes, Layout Around a circle, and a Rotator plugged into UV to make it turn. Damage numbers or a comic “POW”: Font Impact with an Outline node behind. Random runes floating around a mage: One glyph at a time in a random atlas, with ± on Index.",
    mfract: "A window that breaks: a Plane, Plate thickness 2, Around the impact 1, then Thrown and Export VAT. A crate or a statue: Still, then Export FBX with One file per piece, for Niagara mesh particles or Chaos. The inside of the cuts has B = 1 in vertex color: mask it in the material to show raw stone.",
    mdisptex: "Real relief on a ground crack for a slam: draw the crack in the Texture tab, displace a subdivided Plane with it, and use the red vertex color to light the bottom like lava. With Play the flipbook, ripples run on a disc.",
    mscatter: "Ice crystals that burst out of a rock, thorns around a cursed sword, debris on the rim of a crater. With Grow on, Export VAT plays the growth in Unreal. Slope to 40° keeps the pieces only on top."
  };
  AF.nodeGuide = Object.assign(AF.nodeGuide || {}, GUIDE);
})();
