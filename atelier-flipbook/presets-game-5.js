/* VFX All-in-One · presets-game-5.js (v139) — effects learned from game clips. Textures, flipbooks, meshes, nodes and effects.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Effects are added to AF.refEffects. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q || !AF.refEffects) return;
  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { move, merge, sweep, cyl, arc, RIB } = K, { COLOR, remap, mul, max, radial, gem, all } = Q, TUBE = { profile: "tube", facing: "follow", up: "Z" };
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), one = (n, x) => n("oneminus", {}, { x }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c], abs = (n, x) => n("abs", {}, { x }), half = (n, a) => sub(n, a, k(n, 0.5));
  const vec = (n, x, y) => n("append", {}, { x, y }), uvn = (n, tileX, tileY, uv) => uv ? vec(n, mul(n, xy(n, "x", uv), tileX), mul(n, xy(n, "y", uv), tileY)) : n("uv", { tileX, tileY }), warp = (n, strength, wscale, seed, uv) => n("warp", { strength, wscale, evolve: 0, seed }, uv ? { uv } : {});
  const smooth = (n, freq, seed, p, uv) => n("ax_wnoise", Object.assign({ kind: "smooth", freq, oct: 3, warp: 0.6, evolve: 0, seed }, p), uv ? { uv } : {}), ridged = (n, freq, seed, p, uv) => smooth(n, freq, seed, Object.assign({ kind: "ridged" }, p), uv);
  const FLAT = { edge: 0 }, G = { align: "ground" }, A5 = { blend: "alpha" }, ATLAS = { cols: 2, rows: 2, cell: 512, fps: 8, vary: true, stillT: 0.5 };
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };
  // a profile turned around Z, [distance to the axis, height] in cm. The faces look outside
  const lathe = (n, P, deg, p, sides) => { const s = 2 * Math.max(...P.map(q => Math.max(Math.abs(q[0]), Math.abs(q[1])))), m = n("mrevolve", { sides: sides || 14, shade: "smooth", sweep: deg, turn: 0 }, { curve: n("mcedit", { pts: P.map(([x, y]) => [x * 2 / s, y * 2 / s, 1]), mode: "smooth", size: s, plane: "yz", uePlane: true, closed: false, res: 8 }) }); return p ? move(n, m, p) : m; };

  /* ======== nodes ======== */
  AF.registerTextureGlsl(`
/* ---- presets-game-5.js ---- */
float g5_ss(float a, float b, float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
/* Petal or leaf, foot at the bottom. A = width, height of the widest place, point, notch ; B = bend, veins, seed. Returns (depth, side, vein) */
vec3 g5_petal(vec2 uv, vec4 A, vec3 B){ float t=(uv.y-0.03)/0.94, x=uv.x-0.5-B.x*(t-0.5)*(t-0.5)*2.; t+=A.w*exp(-x*x*70.)*g5_ss(0.5,1.,t); float b=clamp(A.y,0.05,0.95), q=t<b?t/b:(1.-t)/(1.-b); q=clamp(q,0.,1.);
  float w=t<b?pow(sin(q*1.5708),0.75):mix(sqrt(max(1.-(1.-q)*(1.-q),0.)),pow(q,1.15),A.z), d=min(A.x*w-abs(x),min(t,1.-t)*0.7+0.004); float s=x/max(A.x*w,1e-3), v=0.5+0.5*sin((abs(s)*B.y+t*3.)*TAU+pnoise(vec3(uv*3.,1.),vec3(64.),B.z)*2.); return vec3(d,clamp(s*0.5+0.5,0.,1.),v); }
/* Row of blades of grass, tiles in U. A = blades, height, lean, width ; seed. Returns (mask, along, random) */
vec3 g5_grass(vec2 uv, vec4 A, float seed){ vec3 r=vec3(0.); for(int l=0;l<3;l++){ float n=max(2.,floor(A.x*(1.-0.22*float(l))+0.5)), u=fract(uv.x)*n; for(int j=-2;j<=2;j++){ float i=floor(u)+float(j); vec3 h=hcell(vec3(mod(i,n),float(l)+41.,3.),seed); float H=A.y*(0.45+0.55*h.x)*(1.-0.2*float(l)), t=uv.y/H; if(t>=1.||t<0.) continue;
  float c=i+0.5+(h.y-0.5)*0.9+A.z*(0.5+h.z)*t*t*1.4, w=A.w*(1.-t*t)*(0.7+0.6*h.z), d=w-abs(u-c); if(d>0.) r=vec3(1.,t,fract(h.x*7.3+h.y)); } } return r; }
/* Strokes that run across, tiles in U and V. A = rows, length, thickness, slope ; B = bow, length random, seed. Returns (mask, along, random) */
vec3 g5_strokes(vec2 uv, vec4 A, vec3 B){ vec3 r=vec3(0.); float n=max(1.,floor(A.x+0.5)), y=fract(uv.y)*n; for(int j=-1;j<=1;j++) for(int m=0;m<4;m++){ float i=floor(y)+float(j); vec3 h=hcell(vec3(mod(i,n),float(m)+5.,7.),B.z), g=hcell(vec3(mod(i,n),float(m)+55.,2.),B.z); float L=A.y*(1.-B.y*g.x), s=(fract(uv.x-h.x+0.5)-0.5)/L; if(abs(s)>0.5) continue;
  float t=s+0.5, c=i+h.y+A.w*s*L*n+B.x*(s*s-0.12)*n*L, w=A.z*n*(0.4+0.8*g.y)*t*(1.-pow(t,5.))*1.75, d=w-abs(y-c); float a=clamp(d/max(w*0.3,1e-3),0.,1.); if(a>r.x*0.5) r=vec3(max(a,r.x),t,g.z); } return r; }
float g5_n(vec2 p, float f, float seed){ return 0.5+0.5*pnoise(vec3(p*f,0.5),vec3(64.),seed); }
/* Lines of the same height, like on a map. A = scale, levels, thickness, blocks ; share of blocks, seed. Returns (lines, height) */
vec2 g5_contour(vec2 uv, vec4 A, float share, float seed){ float L=A.y, v=g5_n(uv,A.x,seed), e=0.002; vec2 g=vec2(g5_n(uv+vec2(e,0.),A.x,seed)-v,g5_n(uv+vec2(0.,e),A.x,seed)-v)/e; float d=abs(fract(v*L)-0.5)/(L*length(g)+0.4), m=1.-g5_ss(A.z*0.7,A.z+0.002,d);
  vec2 n=max(vec2(1.),floor(vec2(A.w*0.6,A.w)+0.5)), c=floor(uv*n), p=fract(uv*n); float q=floor(g5_n((c+0.5)/n,A.x,seed)*L), b=0.; for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.); float q2=floor(g5_n((c+0.5+o)/n,A.x,seed)*L); if(q2!=q){ float w=i==0?(1.-p.x)/n.x:i==1?p.x/n.x:i==2?(1.-p.y)/n.y:p.y/n.y; b=max(b,1.-g5_ss(A.z*0.5,A.z*0.5+0.0015,w)); } }
  float k=step(g5_n(uv+7.3,3.,seed+5.),0.24+share*0.52); return vec2(mix(m,b,k),mix(v,q/L,k)); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return {
      g5_petal: { title: "Petal / Leaf", cat: "gen", kw: "petal leaf flower rose blossom sakura nature feuille pétale fleur",
        desc: "One petal or one leaf, its foot at the bottom. Round, pointed or with a notch at the top. Depth is 0 on the border: a Remap near 0 draws the outline. Side goes from 0 to 1 across: two flat tones. Veins are soft lines that follow the border.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth"), F("side", "Side"), F("vein", "Veins")],
        params: [R("wide", "Width", 0.05, 0.5, 0.005, 0.4, "Half width at the widest place."), R("belly", "Widest at", 0.1, 0.9, 0.01, 0.6, "Height of the widest place. Low = a leaf, high = a petal."), R("point", "Point", 0, 1, 0.01, 0.2, "0 = a round top, 1 = a sharp point."), R("notch", "Notch", -0.2, 0.3, 0.005, 0, "A small cut in the middle of the top. Below 0: a small tip."), R("bend", "Bend", -0.6, 0.6, 0.01, 0, "Bends it to the side."), R("veins", "Veins", 0, 8, 0.1, 2, "How many lines on each side."), SEED],
        code: c => { const e = `g5_petal(${c.in("uv")}, ${vk(c, "wide", "belly", "point", "notch")}, ${vk(c, "bend", "veins", "seed")})`; return { out: `g5_ss(0.,0.008,${e}.x)`, depth: `clamp(${e}.x/0.25,0.,1.)`, side: `(${e}.y)`, vein: `(${e}.z)` }; } },
      g5_grass: { title: "Grass Blades", cat: "gen", kw: "grass blades meadow field lawn foliage nature spikes herbe gazon brins",
        desc: "A row of blades of grass that stand up, some in front of the others. Tiles in U: put it on a low wall or on a flared ring, or on a disc with Around the center. Along goes from 0 at the foot to 1 at the tip. Random is one gray for each blade.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("along", "Along"), F("id", "Random")],
        params: [R("count", "Blades", 2, 120, 1, 40, "How many blades across the picture."), R("height", "Height", 0.1, 1, 0.01, 0.95, "Height of the tallest one."), R("lean", "Lean", -4, 4, 0.05, 1, "How far the tips go to the side."), R("wide", "Width", 0.05, 1, 0.01, 0.4, "Width at the foot."), SEED],
        code: c => { const e = `g5_grass(${c.in("uv")}, ${vk(c, "count", "height", "lean", "wide")}, ${c.p("seed")})`; return { out: `(${e}.x)`, along: `(${e}.y)`, id: `(${e}.z)` }; } },
      g5_strokes: { title: "Wind Strokes", cat: "gen", kw: "strokes wind tornado lines swirl speed flow calligraphy streaks vent traits tornade lignes",
        desc: "Many thin strokes that run across the picture, each with a long thin tail and a pointed head on the right. Seamless on all sides: roll it around a funnel for a tornado, or around the center for a whirl. Along goes from 0 at the tail to 1 at the head. Random is one gray for each stroke: plug it into a ramp to give each stroke its color.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("along", "Along"), F("id", "Random")],
        params: [R("rows", "Rows", 1, 40, 1, 10, "Four strokes in each row."), R("len", "Length", 0.05, 0.95, 0.01, 0.5, "Length of the longest one. 1 = the whole width."), R("thick", "Thickness", 0.001, 0.05, 0.0005, 0.008, "Thickness near the head."), R("slope", "Slope", -1, 1, 0.01, 0.1, "Positive: the head is higher than the tail."), R("bow", "Bow", -1, 1, 0.01, 0, "Curves the strokes."), R("lrand", "Length random", 0, 0.9, 0.01, 0.6, "0 = all the same length."), SEED],
        code: c => { const e = `g5_strokes(${c.in("uv")}, ${vk(c, "rows", "len", "thick", "slope")}, ${vk(c, "bow", "lrand", "seed")})`; return { out: `(${e}.x)`, along: `(${e}.y)`, id: `(${e}.z)` }; } },
      g5_contour: { title: "Contour Lines", cat: "gen", kw: "contour lines map topographic circuit maze glitch blocks labyrinth magic circle seal tech lignes niveau carte labyrinthe",
        desc: "Lines of the same height, like on a map, and some of them cut in steps like a circuit or a glitch: the inside of a magic circle, a floor hit by magic, a hologram. Height is the level of each zone: plug it into a ramp to fill some of them.",
        inputs: [UVIN], outputs: [F("out", "Lines"), F("height", "Height")],
        params: [R("scale", "Scale", 0.5, 16, 0.1, 4, "High = many small islands."), R("levels", "Levels", 1, 20, 0.5, 5, "How many lines from the lowest to the highest place."), R("thick", "Thickness", 0.001, 0.03, 0.0005, 0.006, "Thickness of the lines."), R("blocks", "Blocks", 4, 80, 1, 28, "How many steps from the top to the bottom, in the blocky parts."), R("share", "Blocky part", 0, 1, 0.01, 0.4, "0 = smooth lines everywhere, 1 = steps everywhere."), SEED],
        code: c => { const e = `g5_contour(${c.in("uv")}, ${vk(c, "scale", "levels", "thick", "blocks")}, ${c.p("share")}, ${c.p("seed")})`; return { out: `(${e}.x)`, height: `(${e}.y)` }; } }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    g5_petal: "Petals in the wind (a random atlas with four different ones), the petals of a big flower built with Revolve, leaves on a stem.",
    g5_grass: "A circle of grass that grows around a healer: a flared ring, eaten from the top, that comes back to life.",
    g5_strokes: "Tornadoes: two or three funnels one inside the other, each with its own Speed X. The more the speeds differ, the deeper it looks.",
    g5_contour: "The inside of a magic circle: these lines cut by a disc, two rings and runes from Text / Glyph around them. With Blocky part at 1 and Height in a ramp: glitch blocks on the ground."
  });

  /* ======== giant rose ======== */
  const ROSE = [[0, "#5a0322"], [0.25, "#a80a3a"], [0.5, "#e01c52"], [0.75, "#ff4a7c"], [1, "#ff9ab4"]];
  // U across a petal, V from its foot to its tip: a thin dark outline, a clear lip, folds
  tex("g5RosePetal", "Petal of a giant rose (crimson, clear lip, dark outline)", n => {
    const p = n("g5_petal", { wide: 0.55, belly: 0.7, point: 0, notch: -0.03, veins: 1.4, seed: 5 }, { uv: warp(n, 0.02, 4, 3) }), d = [p, "depth"], y = xy(n, "y"), z = smooth(n, 2, 8, { oct: 2, warp: 0.8 }, uvn(n, 1.4, 0.7)), fold = remap(n, z, 0.52, 0.55, { o1: 0.14 }), side = remap(n, [p, "side"], 0.15, 0.9, { o0: -0.12, o1: 0.1, clamp: false });
    const v = add(n, add(n, remap(n, y, 0.1, 0.95, { o0: 0.12, o1: 0.62, curve: "lin" }), fold), side), lip = mul(n, remap(n, d, 0.17, 0.14), remap(n, y, 0.45, 0.75, { o1: 0.3 })), ink = remap(n, d, 0.035, 0.05);
    n("output", COLOR(ROSE, FLAT), { value: mul(n, add(n, v, lip), ink), alpha: p });
  });
  tex("g5Sepal", "Pointed leaf under a flower (orange, veins)", n => { const p = n("g5_petal", { wide: 0.46, belly: 0.4, point: 0.85, veins: 2.2, seed: 2 }), d = [p, "depth"], v = add(n, remap(n, [p, "side"], 0.49, 0.51, { o0: 0.45, o1: 0.68 }), mul(n, half(n, [p, "vein"]), 0.2)); n("output", COLOR([[0, "#8a2408"], [0.4, "#e8622c"], [0.7, "#ff9a58"], [1, "#ffd098"]], FLAT), { value: mul(n, v, remap(n, d, 0.03, 0.05)), alpha: p }); });
  book("g5Petals", "Petals in the wind atlas 2×2 (two tones)", ATLAS, n => {
    const p = n("g5_petal", { wide: 0.3, belly: 0.62, point: 0.3, notch: 0.12, bend: 0.3, seed: 3 }, { uv: warp(n, 0.09, 3, 4) }); n("output", COLOR([[0, "#9a9aa2"], [1, "#ffffff"]], FLAT), { value: remap(n, add(n, [p, "side"], mul(n, xy(n, "y"), 0.3)), 0.6, 0.64), alpha: p });
  });
  tex("g5LeafBit", "Long leaf (one particle, two tones)", n => { const p = n("g5_petal", { wide: 0.17, belly: 0.42, point: 1, bend: 0.4 }); n("output", COLOR([[0, "#a8a8a8"], [1, "#ffffff"]], FLAT), { value: remap(n, [p, "side"], 0.48, 0.52), alpha: p }); });
  // light of a stem: pale, one green side, a line of ink on the border
  tex("g5StemSkin", "Stem of light (pale mint, green side, for MatCap)", n => { const r = radial(n), x = xy(n, "x"), y = xy(n, "y"), l = add(n, mul(n, sub(n, k(n, 1), x), 0.6), mul(n, y, 0.4)); n("output", COLOR([[0, "#157a3c"], [0.3, "#49cf6c"], [0.55, "#a4f09c"], [0.8, "#d4ffc4"], [1, "#f4ffe4"]], FLAT), { value: mul(n, add(n, k(n, 0.42), mul(n, remap(n, l, 0.4, 0.46), 0.36)), remap(n, r, 0.05, 0.12, { o0: 0.1 })), alpha: k(n, 1) }); });
  // V is the height: cyan foot, fibers that turn
  tex("g5StemFiber", "Fibers of a stem (cyan foot, seamless in U)", n => { const y = xy(n, "y"), z = ridged(n, 3, 6, { oct: 2, warp: 0.4 }, uvn(n, 3, 2)); n("output", COLOR([[0, "#38c8a0"], [0.35, "#7ae8b0"], [0.7, "#d8f4c8"], [1, "#ffffff"]], FLAT), { value: sub(n, remap(n, y, 0, 0.4, { o0: 0.12 }), remap(n, z, 0.8, 0.94, { o1: 0.35 })), alpha: k(n, 1) }); }, WRAP);
  tex("g5GrassBlades", "Grass of light (lime, tiles in U)", n => { const g = n("g5_grass", { count: 14, lean: 1.4, wide: 0.42, seed: 4 }), t = [g, "along"]; n("output", COLOR([[0, "#0c5a14"], [0.35, "#3aa81c"], [0.65, "#98e028"], [1, "#f0ff8a"]], FLAT), { value: add(n, mul(n, t, 0.62), mul(n, [g, "id"], 0.36)), alpha: g }); }, WRAP);
  tex("g5GrassFloor", "Circle of grass (from above, blades that turn)", n => {
    const w = warp(n, 0.02, 6, 2), A = p => n("lt_rays", Object.assign({ width: 1.1, alt: 0.7, lrand: 0.6, bend: 2.4, soft: 0.003 }, p), { uv: w }), a = A({ count: 48, inner: 0.24, len: 0.25, seed: 3 }), b = A({ count: 44, inner: 0.17, len: 0.22, seed: 9 }), c = A({ count: 36, inner: 0.09, len: 0.19, seed: 15 }), m = max(n, max(n, a, b), c), z = smooth(n, 5, 4, { oct: 2 }), r = radial(n), pool = remap(n, r, 0.42, 0.62);
    n("output", COLOR([[0, "#04200a"], [0.4, "#0e4a12"], [0.7, "#3c9a18"], [1, "#a8e838"]], FLAT), { value: add(n, add(n, mul(n, [a, "side"], 0.2), mul(n, [b, "side"], 0.2)), add(n, mul(n, z, 0.5), mul(n, [c, "side"], 0.2))), alpha: max(n, m, pool) });
  });
  tex("g5CrossStar", "Cross of light (white heart, red halo)", n => {
    const s = n("pt_star", { lx: 0.49, ly: 0.49, thick: 0.04, heart: 0.9 }), r = radial(n), h = remap(n, r, 0.45, 1, { curve: "in", pow: 2.2, o1: 0.62 }), l = remap(n, abs(n, sub(n, r, k(n, 0.52))), 0.012, 0.004, { o1: 0.7 }), cut = remap(n, smooth(n, 2, 5, { oct: 1 }), 0.42, 0.56), m = max(n, max(n, s, h), mul(n, l, cut));
    n("output", COLOR([[0, "#000000"], [0.12, "#4a0410"], [0.32, "#ff1840"], [0.6, "#ff7c88"], [0.85, "#fff0e8"], [1, "#ffffff"]], FLAT), { value: m, alpha: k(n, 1) });
  });
  // a red mass torn into petals, for the frame of the burst
  tex("g5RedBloom", "Burst of a flower (torn red mass, orange heart)", n => {
    const w = warp(n, 0.05, 5, 6), r = n("gradient", { kind: "radial" }, { uv: w }), c = n("ax_cells", { kind: "flat", freq: 11, jit: 1 }, { uv: w }), e = n("ax_cells", { kind: "edge", freq: 11, jit: 1 }, { uv: w }), z = smooth(n, 5, 3, { oct: 2 }), a = sub(n, add(n, r, mul(n, half(n, c), 0.36)), mul(n, half(n, z), 0.3));
    n("output", COLOR([[0, "#4c0420"], [0.3, "#b80c34"], [0.55, "#ff2c50"], [0.78, "#ff7048"], [1, "#ffd48a"]], FLAT), { value: add(n, mul(n, r, 0.62), mul(n, half(n, c), 0.55)), alpha: mul(n, remap(n, a, 0.24, 0.3), remap(n, e, 0.02, 0.07)) });
  });
  tex("g5Stroke", "Stroke of light (hard, long thin tail, head at U = 1)", n => { const u = xy(n, "x"), v = abs(n, half(n, xy(n, "y"))), w = mul(n, mul(n, remap(n, u, 0, 0.85, { curve: "in", pow: 1.2 }), remap(n, u, 1, 0.85, { curve: "out", pow: 2 })), 0.44), d = sub(n, w, v); n("output", MASK(FLAT), { value: mul(n, remap(n, d, 0, 0.03), remap(n, d, 0, 0.2, { o0: 0.55 })) }); });
  tex("g5Swish", "Painted swish (pointed at both ends, bristles, head at U = 1)", n => {
    const u = xy(n, "x"), y = xy(n, "y"), h = smooth(n, 1, 6, { oct: 3, warp: 0.15 }, uvn(n, 1, 9)), p = n("g5_petal", { wide: 0.46, belly: 0.74, point: 0.35, bend: 0.12 }, { uv: vec(n, y, u) }), t = add(n, y, mul(n, half(n, h), 0.35)), hair = sub(n, h, remap(n, u, 0.62, 0, { curve: "lin", o1: 0.72 }));
    const v = add(n, add(n, k(n, 0.3), mul(n, remap(n, t, 0.4, 0.43), 0.32)), mul(n, remap(n, t, 0.62, 0.65), 0.38));
    n("output", COLOR([[0, "#4c4c4c"], [1, "#ffffff"]], FLAT), { value: v, alpha: mul(n, p, remap(n, hair, 0, 0.03)) });
  });
  // stems: tubes, thorns on them, then one UV for all: V is the height
  const thorn = n => gem(n, [[0, 0], [1, 0.05], [0.25, 0.5], [0, 1]], 3.4, 17, 4), stem = (n, c, radius, w0, w1, thorns, seed) => n("mscatter", { count: thorns, seed, dist: 9, size: 1, sizeR: 0.5, tilt: 22, sink: 2, keep: true }, { mesh: sweep(n, c, TUBE, { radius, segs: 72, sides: 8, shape: "ramp", wStart: w0, wEnd: w1, ease: "lin" }), piece: thorn(n) });
  const curl = (n, turns, r0, r1, h, ua0, amt, seed) => n("mcnoise", { amt, size: 90, seed, pin0: 0.05, pin1: 0.1, n: 60 }, { curve: n("mcspiral", { turns, r0, r1, h, ua0, res: 40, dir: "ccw" }) }), byHeight = (n, m) => K.fade(n, n("muvproj", { type: "planar", axis: "z", fit: "stretch" }, { mesh: m }), 0, 0, 0, { write: "rgba", mult: false });
  mesh("g5RoseTrunk", "Trunk of a giant rose (three twisted stems, thorns, 3.4 m)", n => byHeight(n, all(n, [stem(n, curl(n, 1.1, 19, 9, 335, 0, 14, 3), 14, 1.35, 0.6, 26, 2), stem(n, curl(n, 1.1, 20, 8, 335, 120, 14, 3), 12, 1.4, 0.6, 26, 5), stem(n, curl(n, 1.1, 19, 8, 335, 240, 14, 3), 13, 1.3, 0.6, 26, 9)])));
  const leaf = (n, len, w, a, x, z, up) => move(n, sweep(n, n("mcedit", { pts: [[0, 0], [0.3, 0.3 * up], [0.65, 0.42 * up], [1, 0.22 * up]].map(p => [p[0], p[1], 1]), mode: "smooth", size: len * 2, plane: "yz", uePlane: true, closed: false }), RIB, { align: "center", up: "Y", roll: 0, width: w, segs: 16, wsegs: 2, shape: "taper", wStart: 0.1, wEnd: 0, taperLen: 0.5 }), { ux: x * Math.cos(a), uy: x * Math.sin(a), uz: z, yaw: a * 57.3 - 90 });
  mesh("g5RoseVines", "Vines around a giant rose (thorns, leaves, 3 m)", n => byHeight(n, all(n, [stem(n, curl(n, 0.85, 40, 92, 285, 60, 34, 11), 9, 1.4, 0.12, 30, 3), stem(n, curl(n, 0.9, 74, 66, 260, 200, 36, 5), 9, 1.4, 0.12, 28, 7), stem(n, curl(n, 0.75, 36, 105, 300, 310, 34, 17), 8, 1.4, 0.12, 30, 12), ...[[120, 26, 0.4, 24, 4, 0.6], [105, 24, 2.3, 26, 2, 0.7], [115, 26, 3.7, 24, 5, 0.6], [100, 22, 5.3, 28, 3, 0.8], [110, 34, 1.3, 20, 120, 1], [104, 32, 4.4, 18, 165, 1], [110, 34, 2.9, 18, 205, 1.1], [120, 40, 6, 14, 250, 1.3], [100, 32, 1.7, 14, 235, 1.2]].map(L => leaf(n, ...L))])));
  // the flower: petals from the heart to the outside, so that the ones in front are drawn last
  const petals = (n, count, P, deg, turn, tilt) => Array.from({ length: count }, (_, i) => lathe(n, P, deg, { yaw: turn + i * 360 / count, pitch: tilt * (1 + 0.3 * Math.sin(i * 5)), usz: 1 + 0.08 * Math.sin(i * 7 + turn) }));
  mesh("g5RoseHeart", "Heart of a giant rose (closed petals)", n => all(n, [...petals(n, 3, [[3, 0], [17, 24], [18, 66], [10, 96]], 190, 20, 0), ...petals(n, 4, [[4, 0], [32, 18], [38, 56], [31, 86]], 150, 70, 0), ...petals(n, 4, [[4, 0], [46, 12], [58, 44], [55, 76]], 135, 25, 0)]));
  mesh("g5RoseOpen", "Open petals of a giant rose (two rows, curled lip)", n => all(n, [...petals(n, 5, [[4, -2], [56, 2], [78, 32], [78, 62], [80, 80]], 118, 50, 0), ...petals(n, 5, [[4, -4], [60, -8], [94, 14], [103, 42], [106, 56]], 108, 10, 0)]));
  mesh("g5RoseSepals", "Leaves under a giant rose (six, hanging)", n => all(n, Array.from({ length: 6 }, (_, i) => lathe(n, [[6, 0], [44, 4], [84, -16], [104, -50 - (i % 2) * 14]], 44, { yaw: i * 60 + 12 }, 8))));
  mesh("g5GrassRing", "Two rings of standing grass (flared, 2 m radius)", n => merge(n, cyl(n, 205, 262, 66, { seg: 96, hseg: 4 }), cyl(n, 112, 175, 44, { seg: 96, hseg: 4 })));
  const crescents = (n, L) => all(n, L.map(([r, a, len, w, z, roll, pitch]) => move(n, sweep(n, arc(n, r, a, a + len, { n: 64 }), RIB, { align: "center", width: w, segs: 72, wsegs: 2, shape: "taper", wStart: 0.5, wEnd: 0.5, taperLen: 0.14, ease: "out", roll: 72 }), { uz: z, roll, pitch })));
  mesh("g5WindArcs", "Long arcs of wind around a column (four, 3 m radius)", n => crescents(n, [[290, 0, 210, 46, 90, 8, -6], [320, 130, 170, 30, 150, -9, 5], [270, 230, 200, 38, 45, 4, 8], [300, 300, 150, 24, 230, -6, -8]]));
  mesh("g5GroundCommas", "Fat commas of wind on the ground (seven, 3 m radius)", n => crescents(n, [[210, 0, 72, 56, 34, 5, 0], [300, 48, 60, 46, 28, 0, 5], [235, 105, 70, 62, 38, -5, 0], [320, 150, 56, 42, 26, 0, -5], [220, 205, 74, 58, 34, 5, 3], [310, 255, 58, 48, 30, -3, 0], [250, 305, 62, 54, 32, 0, 4]]));

  /* ======== tornado of light ======== */
  // each stroke takes its own color from the ramp
  const strokes = (key, name, ramp, p, veil) => tex(key, name, n => { const a = n("g5_strokes", Object.assign({ rows: 9, len: 0.5, thick: 0.009, slope: 0.05, lrand: 0.6, seed: 3 }, p)); n("output", COLOR(ramp, FLAT), { value: [a, "id"], alpha: veil ? max(n, a, mul(n, remap(n, smooth(n, 1, 7, { oct: 2, warp: 0.3 }, uvn(n, 1, 5)), 0.42, 0.7), veil)) : a }); }, WRAP);
  strokes("g5CoreStrokes", "Strokes of a tornado, heart (white, pale blue)", [[0, "#1c74e4"], [0.22, "#3ca0ff"], [0.24, "#74d4ff"], [0.55, "#a8ecff"], [0.57, "#f0fdff"], [1, "#ffffff"]], { rows: 11, len: 0.42, thick: 0.017, seed: 3 });
  strokes("g5MidStrokes", "Strokes of a tornado, middle (blue, white, gold)", [[0, "#2a5cf0"], [0.2, "#4a94ff"], [0.22, "#7cc8ff"], [0.5, "#c4f0ff"], [0.52, "#ffffff"], [0.74, "#ffffff"], [0.76, "#ffd84c"], [0.94, "#fff0a0"], [0.96, "#c890ff"], [1, "#e4b8ff"]], { rows: 9, len: 0.55, thick: 0.013, seed: 8 });
  strokes("g5OuterStrokes", "Strokes of a tornado, outside (gold, blue, few)", [[0, "#3c78ff"], [0.3, "#74b4ff"], [0.32, "#ffc838"], [0.7, "#ffe880"], [0.72, "#c8f4ff"], [1, "#ffffff"]], { rows: 3, len: 0.72, thick: 0.012, lrand: 0.5, slope: 0.09, seed: 21 });
  strokes("g5PartyStrokes", "Strokes that fly away (pink, teal, violet)", [[0, "#a040ff"], [0.18, "#c870ff"], [0.2, "#ff3cb4"], [0.5, "#ff90dc"], [0.52, "#18d8a8"], [0.8, "#80ffd8"], [0.82, "#ffe470"], [1, "#fff8c8"]], { rows: 6, len: 0.4, thick: 0.013, slope: 0.1, seed: 14 });
  tex("g5FunnelBody", "Body of a tornado (wide strokes, two blues, seamless)", n => { const A = p => n("g5_strokes", Object.assign({ lrand: 0.4, slope: 0.04, bow: 0.05 }, p)), a = A({ rows: 7, len: 0.9, thick: 0.034, seed: 5 }), b = A({ rows: 9, len: 0.7, thick: 0.02, seed: 31 }), h = smooth(n, 1, 4, { oct: 2, warp: 0.2 }, uvn(n, 2, 14)); n("output", COLOR([[0, "#0e3494"], [0.25, "#1868d8"], [0.42, "#28a0f4"], [0.62, "#64d4ff"], [0.85, "#c0f6ff"], [1, "#e8fdff"]], FLAT), { value: add(n, add(n, mul(n, [a, "along"], 0.3), mul(n, b, 0.34)), mul(n, remap(n, h, 0.35, 0.7), 0.36)), alpha: max(n, a, b) }); }, WRAP);
  // V slides toward the center: strokes that run around the foot
  strokes("g5PoolStrokes", "Strokes around a foot (teal foam, for Around the center)", [[0, "#0c7c9c"], [0.3, "#14b4c0"], [0.32, "#4ce4e0"], [0.7, "#90fff0"], [0.72, "#e8ffff"], [1, "#ffffff"]], { rows: 6, len: 0.5, thick: 0.016, slope: 0.12, seed: 11 }, 0.55);
  tex("g5FunnelEnds", "Soft foot and torn top of a funnel (mask)", n => { const z = half(n, smooth(n, 3, 6, { oct: 2 }, uvn(n, 2, 1))), y = add(n, xy(n, "y"), mul(n, z, 0.12)); n("output", MASK(FLAT), { value: mul(n, remap(n, y, 0.0, 0.05), remap(n, y, 0.97, 0.9)) }); });
  tex("g5DiscSoft", "Soft torn disc (mask, hole in the middle)", n => { const z = half(n, smooth(n, 4, 9, { oct: 2 })), r = add(n, radial(n), mul(n, z, 0.3)); n("output", MASK(FLAT), { value: mul(n, remap(n, r, 0.04, 0.24), remap(n, r, 1, 0.9)) }); });
  const funnel = (key, name, P) => mesh(key, name, n => lathe(n, P, 360, null, 64));
  funnel("g5FunnelA", "Funnel, heart (6.4 m)", [[62, 0], [58, 130], [78, 300], [120, 450], [190, 640]]);
  funnel("g5FunnelB", "Funnel, middle (6.6 m)", [[112, 4], [82, 130], [104, 300], [168, 470], [262, 660]]);
  funnel("g5FunnelC", "Funnel, outside (5 m, wide top)", [[150, 170], [168, 290], [250, 430], [360, 560], [400, 670]]);
  mesh("g5CrownArcs", "Long arcs around the top of a tornado (five, 4 m radius)", n => crescents(n, [[390, 0, 200, 26, 560, 6, -5], [440, 150, 170, 20, 610, -8, 4], [330, 250, 190, 22, 480, 5, 7], [420, 320, 150, 16, 520, -4, -9], [260, 80, 170, 18, 390, 7, 4]]));

  mesh("g5FootArcs", "Long arcs on the ground (five, 3 m radius)", n => crescents(n, [[190, 0, 160, 26, 14, 3, 0], [260, 110, 150, 24, 22, 0, 4], [150, 220, 150, 20, 10, -4, 0], [300, 240, 120, 20, 28, 0, -4], [225, 300, 130, 22, 40, 5, 5]]));

  /* ======== gale pillar ======== */
  const swath = (key, name, ramp, seed) => tex(key, name, n => { const A = p => n("g5_strokes", Object.assign({ lrand: 0.45, slope: 0.14 }, p)), a = A({ rows: 4, len: 0.95, thick: 0.06, seed }), h = smooth(n, 1, 8, { oct: 3, warp: 0.15 }, uvn(n, 1, 12)), hair = remap(n, sub(n, add(n, h, mul(n, [a, "along"], 0.5)), k(n, 0.45)), 0, 0.12); n("output", COLOR(ramp, FLAT), { value: add(n, mul(n, [a, "id"], 0.85), mul(n, remap(n, h, 0.5, 0.6), 0.12)), alpha: mul(n, mul(n, a, hair), remap(n, [a, "along"], 0.05, 0.6, { o0: 0.25, o1: 0.85 })) }); }, WRAP);
  swath("g5GaleSwath", "Wide veils of wind (green, teal, blue, for Around the center)", [[0, "#0a5c3c"], [0.3, "#189860"], [0.34, "#1ca8a0"], [0.62, "#48dcc4"], [0.66, "#3080b8"], [0.85, "#6cc0e4"], [1, "#a8f8e0"]], 6);
  strokes("g5GaleStrokes", "Strokes of wind (mint, teal, white)", [[0, "#14b47c"], [0.3, "#2ce0a0"], [0.32, "#58f0d8"], [0.68, "#a0fff0"], [0.7, "#e8fff8"], [1, "#ffffff"]], { rows: 6, len: 0.7, thick: 0.02, slope: 0.03, seed: 17 });
  // strands that climb: the strokes turned a quarter, U around the pillar, V its height
  const strands = (key, name, ramp, seed) => tex(key, name, n => {
    const A = p => n("g5_strokes", Object.assign({ lrand: 0.35, slope: 0.12 }, p), { uv: vec(n, xy(n, "y"), xy(n, "x")) }), a = A({ rows: 4, len: 0.95, thick: 0.05, seed }), b = A({ rows: 6, len: 0.8, thick: 0.018, seed: seed + 9 }), h = smooth(n, 1, seed + 3, { oct: 2, warp: 0.4 }, uvn(n, 7, 1));
    n("output", COLOR(ramp, FLAT), { value: add(n, add(n, mul(n, [a, "id"], 0.42), mul(n, remap(n, h, 0.5, 0.56), 0.16)), mul(n, b, 0.42)), alpha: max(n, a, b) });
  }, WRAP);
  strands("g5GalePillar", "Strands of a pillar of wind (green to white, climbs)", [[0, "#067a40"], [0.2, "#12b45c"], [0.22, "#16c49c"], [0.42, "#3ce8c8"], [0.6, "#8cfce4"], [0.8, "#e8fffa"], [1, "#ffffff"]], 5);
  strands("g5BlastPillar", "Strands of a pillar of energy (blue to white, climbs)", [[0, "#1828c8"], [0.2, "#2460ff"], [0.22, "#20a0ff"], [0.42, "#4cdcff"], [0.6, "#a0f4ff"], [0.8, "#f0fdff"], [1, "#ffffff"]], 23);
  tex("g5PillarEnds", "Ends of a pillar (mask: torn top, open foot)", n => { const z = half(n, smooth(n, 1, 6, { oct: 2 }, uvn(n, 6, 1))), y = add(n, xy(n, "y"), mul(n, z, 0.25)); n("output", MASK(FLAT), { value: mul(n, remap(n, y, -0.02, 0.04), remap(n, y, 0.96, 0.8)) }); });
  tex("g5GaleThreads", "Broken threads of light (teal, stands up)", n => { const J = (count, sway, thick, lean, seed) => n("pt_jag", { count, sway, thick, lean, seed }), m = max(n, J(9, 0.32, 0.007, 0.12, 4), J(13, 0.4, 0.004, -0.2, 9)); n("output", COLOR([[0, "#04382c"], [0.3, "#18c890"], [0.6, "#90ffe0"], [1, "#ffffff"]], FLAT), { value: m, alpha: mul(n, remap(n, m, 0.1, 0.5), remap(n, xy(n, "y"), 0, 0.12)) }); });
  // four curved points, a white heart, a violet border, two arcs around
  tex("g5VioletStar", "Star with four curved points (white, violet border)", n => {
    const uv = n("uv", {}), x = abs(n, half(n, xy(n, "x", uv))), y = abs(n, half(n, xy(n, "y", uv))), S = (a, p) => remap(n, a, 0, 1, { curve: "in", pow: p }), d = add(n, S(mul(n, x, 2.04), 0.42), S(mul(n, y, 2.04), 0.42)), core = remap(n, d, 0.78, 0.72), rim = remap(n, d, 1.0, 0.8), halo = remap(n, radial(n), 0.35, 1, { curve: "in", pow: 2, o1: 0.4 });
    const z = smooth(n, 3, 5, { oct: 1 }), l = mul(n, remap(n, abs(n, sub(n, radial(n), k(n, 0.44))), 0.022, 0.012), remap(n, z, 0.42, 0.5)), v = max(n, max(n, core, mul(n, rim, 0.5)), max(n, mul(n, l, 0.9), halo));
    n("output", COLOR([[0, "#1a0860"], [0.25, "#4418c8"], [0.5, "#7c3cff"], [0.8, "#d8c0ff"], [1, "#ffffff"]], FLAT), { value: v, alpha: remap(n, v, 0, 0.5) });
  });
  tex("g5BlastSheets", "Torn sheets of a blast (blue, lilac, white, tiles in U)", n => {
    const A = p => n("g5_grass", Object.assign({ lean: 0.3, height: 1 }, p), { uv: warp(n, 0.015, 5, 4) }), a = A({ count: 11, wide: 0.42, seed: 6 }), h = smooth(n, 1, 9, { oct: 2, warp: 0.2 }, uvn(n, 12, 1)), v = add(n, mul(n, [a, "id"], 0.7), add(n, mul(n, remap(n, h, 0.5, 0.55), 0.16), mul(n, remap(n, [a, "along"], 0.35, 0), 0.4)));
    n("output", COLOR([[0, "#2430d0"], [0.2, "#3860ff"], [0.22, "#24b0ff"], [0.42, "#60e0ff"], [0.44, "#9c8cf8"], [0.6, "#ccc4ff"], [0.61, "#ff9cd0"], [0.65, "#ffb0d8"], [0.66, "#e4dcff"], [0.8, "#f0ecff"], [1, "#ffffff"]], FLAT), { value: v, alpha: a });
  }, WRAP);
  tex("g5ShardPaint", "Paint of an angular shard (flat faces, white tip)", n => { const y = xy(n, "y"), f = n("frac", {}, { x: mul(n, xy(n, "x"), 2) }), v = add(n, add(n, k(n, 0.12), mul(n, remap(n, f, 0.49, 0.51), 0.36)), mul(n, remap(n, y, 0.66, 0.68), 0.3)); n("output", COLOR([[0, "#1c30d0"], [0.3, "#2c70ff"], [0.5, "#30c4ff"], [0.8, "#a8f4ff"], [1, "#ffffff"]], FLAT), { value: v, alpha: k(n, 1) }); }, WRAP);
  // blocks of light left on the ground
  tex("g5GlitchFloor", "Blocks of light on the ground (blue, steps)", n => { const c = n("g5_contour", { scale: 7, levels: 6, thick: 0.007, blocks: 30, share: 1, seed: 4 }), h = [c, "height"], z = smooth(n, 4, 8, { oct: 2 }), r = add(n, radial(n), mul(n, half(n, z), 0.5)), fill = remap(n, h, 0.6, 0.62), m = max(n, c, mul(n, fill, 0.6)); n("output", COLOR([[0, "#0c18a0"], [0.5, "#1c50ff"], [0.8, "#40c0ff"], [1, "#d0f8ff"]], FLAT), { value: mul(n, m, remap(n, r, 0.1, 0.6, { o0: 0.5 })), alpha: mul(n, m, remap(n, r, 0.2, 0.3)) }); });
  funnel("g5StreakDisc", "Low wide funnel for streaks (5.4 m radius)", [[150, 40], [330, 74], [560, 170]]);
  funnel("g5PillarTube", "Pillar with a flared foot (6.8 m)", [[128, 0], [62, 50], [44, 190], [50, 420], [66, 680]]);
  mesh("g5PillarWraps", "Three ribbons that climb around a pillar (6.6 m)", n => all(n, [[1.1, 150, 64, 640, 0, 46, 4], [1.25, 120, 90, 560, 130, 34, 9], [0.95, 170, 54, 660, 250, 40, 15]].map(([t, r0, r1, h, a, w, seed]) => sweep(n, curl(n, t, r0, r1, h, a, 5, seed), RIB, { align: "center", up: "X", roll: 0, width: w, segs: 64, wsegs: 3, shape: "taper", wStart: 0.5, wEnd: 0.2, taperLen: 0.35 }))));
  funnel("g5BlastCone", "Open cone of a blast (4 m radius)", [[34, 0], [120, 70], [260, 190], [420, 380]]);
  funnel("g5BlastConeLow", "Low open cone of a blast (5 m radius)", [[40, 0], [200, 40], [500, 150]]);
  mesh("g5AngleShards", "Angular shards thrown outside (sixteen)", n => all(n, Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, q = Math.sin(i * 12.9) * 0.5 + 0.5, R = 120 + 170 * q, up = 18 + 50 * ((i * 0.618) % 1), h = 62 + 80 * (1 - q); return gem(n, [[0, 0], [1, 0.34 + 0.2 * q], [0.7, 0.62], [0, 1]], 11 + 11 * q, h, 3 + i % 2, i * 47, { ux: R * Math.cos(a), uy: R * Math.sin(a), uz: R * Math.tan(up / 57.3) * 0.75, pitch: -(90 - up) * Math.cos(a), roll: (90 - up) * Math.sin(a) }); })));

  /* ======== snow dance ======== */
  swath("g5SnowSwath", "Wide veils of snow (white, pale blue, for Around the center)", [[0, "#5c94dc"], [0.3, "#88bcf4"], [0.32, "#a8d8ff"], [0.6, "#d4eeff"], [0.62, "#e8f8ff"], [1, "#ffffff"]], 13);
  // a flower of frost: big cut petals, small ones between, fine ferns inside. Lines of light and a pale glass
  tex("g5FrostFlower", "Flower of frost (cut petals, lines of light, pale glass)", n => {
    const P = (count, rad, sc, p) => n("g5_petal", Object.assign({ point: 1, veins: 1, belly: 0.62, wide: 0.24, seed: 2 }, p), { uv: n("rr_repeat", { n: count, rad, sc }) }), a = P(8, 0.29, 0.4, {}), b = P(8, 0.17, 0.3, { wide: 0.3, belly: 0.5 }), cUv = n("rotator", { turns: 0, angle: 22.5 }), c = n("g5_petal", { point: 1, veins: 1, belly: 0.72, wide: 0.17, seed: 2 }, { uv: n("rr_repeat", { n: 8, rad: 0.33, sc: 0.24 }, { uv: cUv }) });
    const line = q => mul(n, q, remap(n, [q, "depth"], 0.1, 0.03)), tone = q => mul(n, q, remap(n, [q, "side"], 0.49, 0.51, { o0: 0.2, o1: 0.36 })), f = n("sm_fern", { count: 8, len: 0.47, lrand: 0, barbs: 11, angle: 55, thick: 0.005, fine: 0.5, seed: 3 }), l = max(n, max(n, line(a), line(b)), max(n, line(c), mul(n, f, 0.6))), g = max(n, max(n, tone(a), tone(b)), tone(c));
    n("output", COLOR([[0, "#2c64c8"], [0.3, "#5c9cf0"], [0.55, "#9cd4ff"], [0.8, "#dcf6ff"], [1, "#ffffff"]], FLAT), { value: max(n, l, mul(n, g, 1.3)), alpha: max(n, l, mul(n, g, 1.15)) });
  });
  tex("g5FrostGlow", "Light around a flower of frost (soft, eight petals)", n => { const q = n("g5_petal", { point: 0.6, belly: 0.6, wide: 0.4, seed: 2 }, { uv: n("rr_repeat", { n: 8, rad: 0.24, sc: 0.6 }) }), r = radial(n); n("output", MASK(FLAT), { value: mul(n, add(n, mul(n, [q, "depth"], 0.5), remap(n, r, 0.2, 1, { curve: "in", pow: 1.6, o1: 0.7 })), remap(n, r, 0.02, 0.2)) }); });
  // folds: a sharp side and a soft side, like a curtain of northern light
  tex("g5SnowCurtain", "Curtain of cold light (folds, seamless in U)", n => {
    const F = (count, seed, amt) => n("frac", {}, { x: add(n, mul(n, xy(n, "x"), count), mul(n, smooth(n, 1, seed, { oct: 2, warp: 0.3 }, uvn(n, 2, 1)), amt)) }), fold = (q, e) => mul(n, remap(n, q, 0, 1, { curve: "in", pow: 1.5 }), remap(n, q, 1, 1 - e)), a = fold(F(5, 4, 1.5), 0.05), b = fold(F(9, 15, 1.2), 0.07), c = smooth(n, 1, 22, { oct: 2, warp: 0.2 }, uvn(n, 5, 1)), v = add(n, add(n, mul(n, a, 0.55), mul(n, b, 0.3)), mul(n, c, 0.3));
    n("output", COLOR([[0, "#1c3c98"], [0.3, "#4c78d8"], [0.55, "#8cb4f8"], [0.78, "#cce4ff"], [1, "#ffffff"]], FLAT), { value: mul(n, v, 0.95), alpha: remap(n, v, 0.3, 0.86) });
  }, WRAP);
  tex("g5CurtainFade", "Fade of a curtain (mask: torn foot, long soft top)", n => { const z = half(n, smooth(n, 1, 8, { oct: 2 }, uvn(n, 7, 1))), y = add(n, xy(n, "y"), mul(n, z, 0.3)); n("output", MASK(FLAT), { value: mul(n, remap(n, y, -0.02, 0.12), remap(n, y, 0.98, 0.35)) }); });
  tex("g5CurtainFall", "Falls from the top (dissolve map, uneven folds)", n => { const z = smooth(n, 1, 5, { oct: 2, warp: 0.2 }, uvn(n, 8, 0.7)); n("output", MASK(FLAT), { value: remap(n, z, 0.2, 0.8, { curve: "lin" }) }); }, WRAP);
  book("g5BigFlakes", "Big snowflakes atlas 2×2 (crystal arms, plate in the middle)", ATLAS, n => {
    const f = n("sm_fern", { count: 6, len: 0.46, lrand: 0, barbs: 6, angle: 60, thick: 0.017, fine: 0.35, seed: 4 }), p = n("g5_petal", { point: 1, belly: 0.66, wide: 0.2, veins: 1 }, { uv: n("rr_repeat", { n: 6, rad: 0.15, sc: 0.3 }) }), t = n("g5_petal", { point: 1, belly: 0.5, wide: 0.22, veins: 1 }, { uv: n("rr_repeat", { n: 6, rad: 0.39, sc: 0.17 }) }), F = q => mul(n, q, remap(n, [q, "side"], 0.49, 0.51, { o0: 0.55, o1: 1 })), m = max(n, max(n, F(p), F(t)), f), h = remap(n, radial(n), 0.25, 1, { curve: "in", pow: 2, o1: 0.16 });
    n("output", COLOR([[0, "#4c8cf0"], [0.35, "#8cc4ff"], [0.7, "#d8f2ff"], [1, "#ffffff"]], FLAT), { value: max(n, m, h), alpha: max(n, remap(n, m, 0.05, 0.4), h) });
  });
  book("g5ColdMist", "Cold mist atlas 2×2 (soft, layered, pale blue)", ATLAS, n => {
    const w = warp(n, 0.1, 2, 3), z = smooth(n, 2, 6, { oct: 4, warp: 1 }, w), z2 = smooth(n, 3, 17, { oct: 3, warp: 0.8 }), y = xy(n, "y"), r = add(n, radial(n), mul(n, half(n, z), 0.7)), v = add(n, mul(n, z2, 0.6), mul(n, y, 0.4));
    n("output", COLOR([[0, "#4c80c8"], [0.4, "#84b4ec"], [0.7, "#c4e0ff"], [1, "#f4fbff"]], FLAT), { value: remap(n, v, 0.25, 0.75, { curve: "lin" }), alpha: mul(n, mul(n, remap(n, r, 0.1, 0.75), remap(n, radial(n), 0.02, 0.3)), remap(n, z2, 0.2, 0.7, { o0: 0.35 })) });
  });
  funnel("g5CurtainFar", "Curtain around a circle (wavy, 3 m radius, 5 m)", [[290, 0], [300, 170], [322, 340], [335, 520]]);
  funnel("g5CurtainNear", "Curtain around a body (1.5 m radius, 5.6 m)", [[120, 0], [132, 200], [150, 560]]);

  /* ======== thunder seal ======== */
  const GOLD = [[0, "#6a4a04"], [0.25, "#b88a10"], [0.5, "#f0c828"], [0.75, "#ffec6c"], [1, "#fffde0"]];
  // rings, runes, and inside them lines like on a map, some of them cut in steps
  tex("g5Seal", "Golden seal (runes, rings, contour lines)", n => {
    const r = radial(n), c = n("g5_contour", { scale: 9, levels: 8, thick: 0.0036, blocks: 56, share: 0.52, seed: 9 }), t = n("tx_text", { text: "futharkgwhnijpzstbemlngdofuthark", font: "runes", lay: "circle", fit: true, size: 0.05, stroke: 0.12, rad: 0.4 }), R = (size, thick) => Q.ring(n, size, thick, 0.0015), rings = max(n, max(n, R(0.446, 0.005), R(0.434, 0.002)), max(n, R(0.368, 0.004), max(n, R(0.36, 0.0015), R(0.16, 0.003))));
    const inside = mul(n, c, remap(n, r, 0.285, 0.29)), fill = mul(n, mul(n, remap(n, [c, "height"], 0.62, 0.625), remap(n, r, 0.285, 0.29)), 0.3), rays = n("lt_rays", { count: 4, inner: 0.445, len: 0.054, width: 0.1, alt: 0, lrand: 0, soft: 0.002, seed: 2 }), l = max(n, max(n, inside, rings), max(n, t, rays));
    n("output", COLOR(GOLD, FLAT), { value: max(n, mul(n, l, 0.7), fill), alpha: max(n, l, fill) });
  });
  const cells = n => n("ax_cells", { kind: "flat", freq: 14, jit: 0.3 });
  tex("g5SealDraw", "Drawn around, piece by piece (dissolve map)", n => n("output", MASK(FLAT), { value: add(n, mul(n, n("gradient", { kind: "angular" }), 0.68), mul(n, cells(n), 0.3)) }));
  tex("g5SealGone", "Gone from the middle, piece by piece (dissolve map)", n => n("output", MASK(FLAT), { value: add(n, mul(n, remap(n, radial(n), 1, 0.12, { curve: "lin" }), 0.72), mul(n, cells(n), 0.26)) }));
  tex("g5SealShade", "Dark ground under a seal (brown, soft border)", n => { const r = radial(n); n("output", COLOR([[0, "#140c02"], [1, "#2c1c04"]], FLAT), { value: r, alpha: remap(n, r, 0.06, 0.24, { o1: 0.75 }) }); });
  // a straight column cut in steps: white heart, pale yellow, gold, and thin bolts around it. The foot is at the bottom
  book("g5GoldColumns", "Columns of golden lightning atlas 2×2 (broken steps, white heart)", Object.assign({}, ATLAS, { cell: 768 }), n => {
    const x = xy(n, "x"), y = xy(n, "y"), ax = abs(n, half(n, x)), S = (freq, seed, tilt) => n("ax_cells", { kind: "flat", freq, jit: 1, seed }, { uv: vec(n, k(n, 0.37), add(n, y, mul(n, ax, tilt))) }), off = mul(n, half(n, S(3, 3, 0)), 0.03), w = add(n, k(n, 0.45), mul(n, S(5, 11, 3.2), 0.95)), slant = mul(n, half(n, x), 0.35), y2 = add(n, y, slant), d = n("div", {}, { a: abs(n, sub(n, half(n, x), off)), b: max(n, mul(n, w, remap(n, y2, 1, 0.5, { curve: "out", pow: 1.6 })), k(n, 0.01)) });
    const body = remap(n, d, 0.094, 0.09), J = (count, sway, thick, lean, seed) => n("pt_jag", { count, sway, thick, lean, seed }), jag = max(n, J(11, 0.3, 0.006, 0, 4), J(15, 0.42, 0.0035, 0.04, 12)), tone = add(n, add(n, k(n, 0.36), mul(n, remap(n, d, 0.062, 0.058), 0.3)), mul(n, remap(n, d, 0.03, 0.026), 0.34)), cut = remap(n, y2, 1, 0.9), foot = remap(n, y, 0, 0.02), j = remap(n, jag, 0.3, 0.75);
    n("output", COLOR(GOLD, FLAT), { value: max(n, mul(n, tone, body), mul(n, j, 0.95)), alpha: mul(n, max(n, body, j), mul(n, cut, foot)) });
  });
  // V is the height: a pale foot, gold, a darker side
  tex("g5SpikePaint", "Paint of a golden spike (flat sides, white foot)", n => { const y = xy(n, "y"), f = n("frac", {}, { x: mul(n, xy(n, "x"), 2) }), side = remap(n, f, 0.49, 0.51, { o0: -0.2, o1: 0.2, clamp: false }); n("output", COLOR(GOLD, FLAT), { value: add(n, add(n, k(n, 0.26), side), remap(n, y, 0.62, 0.05, { curve: "lin", o1: 0.6 })), alpha: k(n, 1) }); }, WRAP);
  book("g5SmallBolts", "Small broken bolts atlas 2×2 (gold, white heart)", ATLAS, n => { const J = p => n("pt_jag", p, { uv: n("rotator", { turns: 0, angle: 35 }) }), a = J({ count: 6, sway: 0.32, thick: 0.013, lean: 0.05, seed: 5 }), b = J({ count: 9, sway: 0.45, thick: 0.006, lean: -0.1, seed: 11 }), m = mul(n, max(n, a, b), remap(n, radial(n), 0.05, 0.35)); n("output", COLOR(GOLD, FLAT), { value: m, alpha: remap(n, m, 0.12, 0.4) }); });
  // [distance, angle, height, radius, tilt]
  const spikes = (n, L) => all(n, L.map(([d, a, h, w, tilt], i) => { const q = a / 57.3; return gem(n, [[0, 0], [1, 0.16], [0.62, 0.5], [0, 1]], w, h, 4, i * 31, { ux: d * Math.cos(q), uy: d * Math.sin(q), uz: -10, pitch: -tilt * Math.cos(q), roll: tilt * Math.sin(q), usx: 0.6 }); }));
  mesh("g5GoldSpikes", "Golden spikes around a hit (fifteen, 4 m)", n => spikes(n, [[16, 10, 330, 20, 9], [22, 95, 400, 18, 7], [20, 200, 290, 22, 12], [24, 290, 360, 17, 10], [34, 50, 220, 20, 30], [36, 140, 250, 18, 26], [34, 245, 210, 22, 32], [38, 330, 240, 19, 28], [44, 20, 190, 17, 56], [46, 75, 170, 18, 62], [44, 120, 200, 15, 54], [46, 175, 180, 18, 64], [44, 222, 190, 16, 57], [46, 268, 170, 18, 62], [44, 312, 200, 16, 56]]));

  Object.assign(AF.refEffects, {
    giantrose: { name: "Giant rose", fam: "Nature & wind", dur: 4, cam: { yaw: 160, pitch: -4, dist: 960, tz: 232 }, layers: (() => {
      const TB = 2.35, Z = 335, ROT = { yaw: 25, roll: -14, pitch: 10 }, F1 = { tex: "tex:g5RosePetal", face1: true, ...A5, ...ROT, mscale: 1.25, pz: Z, ease: "pop", fout: 0 }, ST = { tex: "tex:g5StemSkin", cap: true, face1: true, tex2: "tex:g5StemFiber", t2m: "mul", t2b: 1, ...A5, fout: 0 }, GROW = { dis: "tex:plainWhite", d0: 1, d1: 0, dfrom: 0, dtail: 1, dsoft: 0.02, dax: "v" }, GONE = { dis: "tex:wispHoles", d0: 0, d1: 1, dtail: 0.6, dax: "v", dsoft: 0.05, edge: 2, ce: "#50ff70" };
      return [
        { name: "Burst, cross of light", tex: "tex:g5CrossStar", delay: TB, life: 0.45, size: 780, s0: 0.6, s1: 1.05, pz: Z + 45, bright: 1, fout: 0.55 },
        { name: "Petals that fall", tex: "g5Petals", delay: TB + 0.02, count: 60, life: 1.55, lifeVar: 0.25, size: 24, sizeVar: 0.5, pz: Z + 40, shape: "sphere", radius: 60, vel: "radial", speed: 620, speedVar: 0.65, drag: 2.1, grav: -120, turb: 26, rotRand: true, spin: 260, ...A5, bright: 1.1, c0: "#ff7a98", c1: "#ff3058", fout: 0.15 },
        { name: "Petals of the burst", tex: "g5Petals", delay: TB, count: 130, life: 1.05, lifeVar: 0.35, size: 36, sizeVar: 0.5, s0: 0.7, s1: 0.5, pz: Z + 45, shape: "sphere", radius: 80, vel: "radial", speed: 380, speedVar: 0.7, drag: 3.2, grav: -40, turb: 10, rotRand: true, spin: 220, ...A5, c0: "#ff4066", c1: "#c81044", fout: 0.2 },
        { name: "Burst, red mass", tex: "tex:g5RedBloom", dis: "tex:fineHoles", delay: TB, life: 0.6, size: 430, s0: 0.4, s1: 1.1, pz: Z + 45, spin: 24, ...A5, d0: 0, d1: 1, dfrom: 0.2, dsoft: 0.08, dtail: 0, edge: 1, ce: "#ff6040", fout: 0 },
        { name: "Burst, red light", tex: "tex:softGlow", delay: TB, life: 0.9, size: 900, pz: Z + 40, bright: 0.45, c0: "#ff3058", c1: "#a00828", fout: 0.9 },
        { name: "Burst, arcs of wind", mesh: "mesh:g5WindArcs", tex: "tex:g5Swish", sweep: true, delay: TB + 0.03, life: 0.66, s0: 0.6, s1: 1.3, pz: Z - 100, spin: 160, ...A5, bright: 1.1, c0: "#4cf4dc", c1: "#a8f040", fout: 0.3 },
        { name: "Burst, commas on the ground", mesh: "mesh:g5GroundCommas", tex: "tex:g5Swish", dis: "tex:wispHoles", delay: TB, life: 0.55, s0: 0.35, s1: 1.15, spin: 120, ...A5, d0: 0, d1: 1, dfrom: 0.35, dtail: 0.7, dsoft: 0.06, duo: true, bright: 1.15, c0: "#ccff60", c1: "#6cff30", c2: "#24b41c", cmix: 1.4, fout: 0 },
        { name: "Light in the flower", tex: "tex:thinStar", delay: 1.35, life: TB - 1.33, size: 330, s0: 0.1, s1: 1, ease: "in", pz: Z + 40, rot: 24, spin: 20, bright: 1.3, c0: "#ff80b0", c1: "#ffd0dc", fin: 0.2, fout: 0 },
        { name: "Rose, heart", mesh: "mesh:g5RoseHeart", ...F1, delay: 0.95, life: TB - 0.92, s0: 0.05, s1: 1.02 },
        { name: "Rose, open petals", mesh: "mesh:g5RoseOpen", ...F1, delay: 1.08, life: TB - 1.05, s0: 0.1, s1: 1.02 },
        { name: "Ring of the bloom", tex: "tex:thinRing", delay: 0.98, life: 0.42, size: 340, s0: 0.3, s1: 1.1, pz: Z + 42, bright: 1.6, c0: "#ff50b0", c1: "#d01060", fout: 0.7 },
        { name: "Leaves under the rose", mesh: "mesh:g5RoseSepals", tex: "tex:g5Sepal", ...A5, ...ROT, mscale: 1.2, pz: Z + 4, delay: 1, life: TB - 0.97, s0: 0.1, s1: 1, ease: "pop", fout: 0 },
        { name: "Vines, growing", mesh: "mesh:g5RoseVines", ...ST, ...GROW, delay: 0.22, life: 0.5 }, { name: "Vines", mesh: "mesh:g5RoseVines", ...ST, ...GONE, delay: 0.72, life: TB - 0.42, dfrom: 0.84 },
        { name: "Trunk, growing", mesh: "mesh:g5RoseTrunk", ...ST, ...GROW, delay: 0.5, life: 0.46 }, { name: "Trunk", mesh: "mesh:g5RoseTrunk", ...ST, ...GONE, delay: 0.96, life: TB - 0.66, dfrom: 0.82 },
        { name: "Light behind the rose", tex: "tex:softGlow", delay: 1, life: TB - 0.95, size: 640, s0: 0.5, s1: 1, pz: Z + 40, bright: 0.4, c0: "#c01058", c1: "#ff2050", fin: 0.2, fout: 0.05 },
        { name: "Arcs of wind", mesh: "mesh:g5WindArcs", tex: "tex:g5Swish", sweep: true, spawn: "rate", delay: 0.6, emit: 1.6, rate: 2.2, life: 0.8, s0: 0.9, s1: 1.05, spin: 90, rotRand: false, ...A5, c0: "#40ecff", c1: "#38e070", fout: 0.2 },
        { name: "Sparks of the grass", tex: "tex:g5LeafBit", spawn: "rate", emit: 2.6, rate: 22, life: 0.9, lifeVar: 0.4, size: 11, sizeVar: 0.5, stretch: 1.8, pz: 10, shape: "disc", radius: 240, vel: "cone", cone: 30, speed: 130, speedVar: 0.6, turb: 14, rotRand: true, spin: 200, ...A5, bright: 1.6, c0: "#c8ff60", c1: "#30e060", fin: 0.15, fout: 0.3 },
        { name: "Grass that stands", mesh: "mesh:g5GrassRing", tex: "tex:g5GrassBlades", tileU: 5, ...A5, delay: 0.08, life: 3.1, mscale: 1, s0: 0.2, s1: 1, ease: "pop", fout: 0.25 },
        { name: "Circle of grass", tex: "tex:g5GrassFloor", dis: "tex:growOut", life: 3.5, size: 720, s0: 0.3, s1: 1, ease: "pop", spin: 6, pz: 3, ...G, ...A5, d0: 0, d1: 1, dfrom: 0.75, dsoft: 0.2, dtail: 0, fout: 0.1 },
        { name: "Light on the ground", tex: "tex:softGlow", life: 3.3, size: 900, s0: 0.4, s1: 1, ease: "pop", pz: 5, ...G, bright: 0.38, c0: "#60ff30", c1: "#30b020", fout: 0.4 } ]; })() },
    strokestornado: { name: "Tornado of light", fam: "Nature & wind", dur: 4.4, cam: { yaw: 170, pitch: 2, dist: 1250, tz: 330 }, layers: (() => {
      const E = 3.35, F = { ...A5, msk: "tex:g5FunnelEnds", dis: "tex:wispHoles", d0: 0, d1: 1, dfrom: 0.88, dsoft: 0.08, dtail: 0.5, dax: "v", s0: 0.2, s1: 1, ease: "pop", fin: 0.04, fout: 0 }, P = { spawn: "burst", life: 0.85, ...A5, msk: "tex:g5FunnelEnds", dis: "tex:wispHoles", d0: 0, d1: 1, dfrom: 0.35, dsoft: 0.07, dtail: 0.2, fout: 0 };
      return [
        { name: "End, star", tex: "tex:thinStar", delay: E, life: 0.3, size: 700, s0: 0.5, s1: 1.1, pz: 260, bright: 1.3, c0: "#e8fff4", c1: "#40ffc0", fout: 0.6 },
        { name: "End, column of light", tex: "tex:softGlow", delay: E - 0.05, life: 0.4, size: 260, stretch: 3.4, s0: 1.2, s1: 0.5, pz: 330, bright: 1.1, c0: "#a0ffe0", c1: "#20c8a0", fout: 0.6 },
        { name: "End, strokes that fly away", mesh: "mesh:g5FunnelB", tex: "tex:g5PartyStrokes", ...P, delay: E, s0: 0.95, s1: 1.7, tileV: 2, panX: -1.4, bright: 1.05 },
        { name: "End, strokes far away", mesh: "mesh:g5FunnelC", tex: "tex:g5PartyStrokes", ...P, delay: E + 0.03, s0: 0.75, s1: 1.45, panX: -1, yaw: 70, bright: 1.05 },
        { name: "Crown, long arcs", mesh: "mesh:g5CrownArcs", tex: "tex:g5Swish", sweep: true, spawn: "rate", delay: 0.35, emit: 2.7, rate: 2.3, life: 0.85, s0: 0.92, s1: 1.04, spin: 160, ...A5, duo: true, c0: "#fff2a0", c1: "#ffd040", c2: "#ffb838", cmix: 1.4, fout: 0.2 },
        { name: "Crown, blue arcs", mesh: "mesh:g5CrownArcs", tex: "tex:g5Swish", sweep: true, spawn: "rate", delay: 0.2, emit: 2.9, rate: 2.6, life: 0.95, mscale: 0.86, s0: 1, s1: 1.05, spin: 130, yaw: 130, ...A5, duo: true, c0: "#e0f8ff", c1: "#90d4ff", c2: "#5aa4ff", cmix: 1.4, fout: 0.2 },
        { name: "Funnel, outside", mesh: "mesh:g5FunnelC", tex: "tex:g5OuterStrokes", ...F, delay: 0.3, life: E - 0.25, panX: -0.55, tileV: 2 },
        { name: "Funnel, middle", mesh: "mesh:g5FunnelB", tex: "tex:g5MidStrokes", ...F, delay: 0.16, life: E - 0.1, panX: -0.95, tileV: 2 },
        { name: "Funnel, heart", mesh: "mesh:g5FunnelA", tex: "tex:g5CoreStrokes", ...F, delay: 0.1, life: E - 0.05, panX: -1.5, tileV: 3 },
        { name: "Funnel, body", mesh: "mesh:g5FunnelA", tex: "tex:g5FunnelBody", ...F, delay: 0.08, life: E - 0.03, mscale: 0.94, panX: -1.1, tileV: 2 },
        { name: "Light inside", tex: "tex:softGlow", delay: 0.1, life: E - 0.05, size: 330, stretch: 2.6, pz: 330, bright: 0.45, c0: "#40b0ff", c1: "#60d0ff", fin: 0.12, fout: 0.08 },
        { name: "Bits that turn", tex: "tex:g5LeafBit", spawn: "rate", delay: 0.2, emit: 3, rate: 34, life: 1, lifeVar: 0.4, size: 9, sizeVar: 0.6, stretch: 2.4, pz: 20, shape: "ring", radius: 130, vel: "cone", cone: 30, speed: 380, speedVar: 0.7, orbit: 260, turb: 20, align: "vel", bright: 1.6, c0: "#e8fcff", c1: "#40a0ff", fin: 0.1, fout: 0.3 },
        { name: "Glints", tex: "tex:thinStar", spawn: "rate", delay: 0.3, emit: 2.9, rate: 9, life: 0.35, lifeVar: 0.4, size: 60, sizeVar: 0.6, s0: 0.3, s1: 1, pz: 260, shape: "sphere", radius: 220, bright: 1.4, c0: "#ffffff", c1: "#ffe070", fin: 0.2, fout: 0.5 },
        { name: "Foot, strokes that turn", tex: "tex:g5PoolStrokes", msk: "tex:g5DiscSoft", dis: "tex:growOut", life: E + 0.5, size: 640, s0: 0.3, s1: 1, ease: "pop", pz: 6, ...G, ...A5, uvm: "polar", panX: -0.5, panY: 0.25, ptw: 0.35, d0: 0, d1: 1, dfrom: 0.8, dsoft: 0.1, dtail: 0, fout: 0 },
        { name: "Foot, arcs", mesh: "mesh:g5FootArcs", tex: "tex:g5Swish", sweep: true, spawn: "rate", emit: 3.2, rate: 4, life: 0.6, s0: 0.75, s1: 1.15, spin: 200, ...A5, alpha: 0.9, c0: "#d0fff8", c1: "#30c8e0", fout: 0.3 },
        { name: "Light on the ground", tex: "tex:softGlow", life: E + 0.4, size: 900, s0: 0.5, s1: 1, ease: "pop", pz: 3, ...G, bright: 0.45, c0: "#20c8f0", c1: "#1470d0", fout: 0.25 } ]; })() },
    galepillar: { name: "Gale pillar", fam: "Nature & wind", dur: 3.8, cam: { yaw: 165, pitch: 4, dist: 1150, tz: 230 }, layers: (() => {
      const X = 1.95, B = 2.15, W = { ...G, ...A5, uvm: "polar" };
      return [
        { name: "Flash, violet star", tex: "tex:g5VioletStar", delay: X, life: 0.24, size: 780, s0: 0.4, s1: 1.1, rot: 45, pz: 235, ...A5, bright: 1.05, fout: 0.35 },
        { name: "Blast, white heart", tex: "tex:thinStar", delay: B, life: 0.22, size: 900, s0: 0.6, s1: 1.1, pz: 120, bright: 1.2, c0: "#d8e8ff", c1: "#5060ff", fout: 0.7 },
        { name: "Blast, dashes", tex: "tex:g5LeafBit", delay: B, count: 90, life: 0.9, lifeVar: 0.4, size: 9, stretch: 5, sizeVar: 0.5, s1: 0.4, pz: 40, vel: "cone", cone: 130, speed: 1150, speedVar: 0.7, drag: 2.2, grav: -160, align: "vel", bright: 1.8, c0: "#c8f8ff", c1: "#4878ff", fout: 0.3 },
        { name: "Blast, angular shards", mesh: "mesh:g5AngleShards", tex: "tex:g5ShardPaint", dis: "tex:fineHoles", delay: B, life: 0.95, s0: 0.3, s1: 1.7, spin: 16, ...A5, d0: 0, d1: 1, dfrom: 0.45, dsoft: 0.06, dtail: 0.3, edge: 1.5, ce: "#a0f4ff", fout: 0 },
        { name: "Blast, sheets", mesh: "mesh:g5BlastCone", tex: "tex:g5BlastSheets", dis: "tex:wispHoles", delay: B, life: 0.6, s0: 0.35, s1: 1.45, tileU: 1, ...A5, d0: 0, d1: 1, dfrom: 0.2, dax: "b", dsoft: 0.07, dtail: 0.6, fout: 0 },
        { name: "Blast, low sheets", mesh: "mesh:g5BlastConeLow", tex: "tex:g5BlastSheets", dis: "tex:wispHoles", delay: B, life: 0.7, s0: 0.25, s1: 1.35, yaw: 40, ...A5, d0: 0, d1: 1, dfrom: 0.2, dax: "b", dsoft: 0.07, dtail: 0.6, fout: 0 },
        { name: "Blast, pillar", mesh: "mesh:g5PillarTube", tex: "tex:g5BlastPillar", msk: "tex:g5PillarEnds", dis: "tex:wispHoles", delay: B, life: 0.85, s0: 0.55, s1: 1.1, tileU: 2, panY: -1.8, ...A5, d0: 0, d1: 1, dfrom: 0.3, dax: "b", dsoft: 0.08, dtail: 0.5, fout: 0 },
        { name: "Blast, light", tex: "tex:softGlow", delay: B, life: 0.8, size: 1100, pz: 160, bright: 0.55, c0: "#5080ff", c1: "#3010a0", fout: 0.9 },
        { name: "Blocks on the ground", tex: "tex:g5GlitchFloor", dis: "tex:fineHoles", delay: B, life: 1.6, size: 800, s0: 0.5, s1: 1, ease: "pop", pz: 4, ...G, d0: 0, d1: 1, dfrom: 0.25, dsoft: 0.1, dtail: 0, bright: 1.2, fout: 0 },
        { name: "Pillar, threads", tex: "tex:g5GaleThreads", spawn: "rate", delay: 0.85, emit: 1, rate: 14, life: 0.13, lifeVar: 0.4, size: 300, stretch: 1.5, sizeVar: 0.3, pz: 190, shape: "disc", radius: 70, bright: 1.3, rotRand: false, fout: 0.3 },
        { name: "Pillar, ribbons", mesh: "mesh:g5PillarWraps", tex: "tex:g5Swish", sweep: true, spawn: "rate", delay: 0.75, emit: 0.8, rate: 5, life: 0.5, s0: 0.92, s1: 1.05, yaw: 40, spin: -160, ...A5, duo: true, c0: "#a8ffd0", c1: "#40f0c0", c2: "#0c9c4c", cmix: 1, fout: 0.15 },
        { name: "Pillar, strands", mesh: "mesh:g5PillarTube", tex: "tex:g5GalePillar", msk: "tex:g5PillarEnds", dis: "tex:wispHoles", delay: 0.7, life: X - 0.65, s0: 0.3, s1: 1, ease: "pop", tileU: 1, panY: -1.5, ...A5, d0: 0, d1: 1, dfrom: 0.84, dax: "b", dtail: 0.5, dsoft: 0.08, spin: -60, fout: 0 },
        { name: "Pillar, light", tex: "tex:softGlow", delay: 0.75, life: X - 0.7, size: 360, stretch: 2.3, pz: 330, bright: 0.45, c0: "#20e8a0", c1: "#20d0c0", fin: 0.15, fout: 0.1 },
        { name: "Bits of wind", tex: "tex:g5LeafBit", spawn: "rate", delay: 0.2, emit: 1.7, rate: 40, life: 0.8, lifeVar: 0.4, size: 9, stretch: 3, sizeVar: 0.5, pz: 30, shape: "ring", radius: 260, vel: "cone", cone: 70, speed: 260, speedVar: 0.6, orbit: 200, align: "vel", bright: 1.7, c0: "#d8fff0", c1: "#20d0a0", fout: 0.3 },
        { name: "Streaks, wide", mesh: "mesh:g5StreakDisc", tex: "tex:g5GaleStrokes", msk: "tex:g5FunnelEnds", dis: "tex:wispHoles", delay: 0.2, life: X - 0.2, s0: 0.35, s1: 1.05, tileV: 0.9, panX: -1.3, ...A5, d0: 0, d1: 1, dfrom: 0.75, dtail: 0.1, dsoft: 0.07, fout: 0 },
        { name: "Ground, thin strokes", tex: "tex:g5GaleStrokes", msk: "tex:g5DiscSoft", dis: "tex:growOut", delay: 0.05, life: X + 0.2, size: 760, s0: 0.3, s1: 1, ease: "pop", pz: 6, ...W, panX: -0.9, panY: 0.1, tileV: 0.7, ptw: 0.3, d0: 0, d1: 1, dfrom: 0.85, dsoft: 0.1, dtail: 0, fout: 0 },
        { name: "Ground, veils", tex: "tex:g5GaleSwath", msk: "tex:g5DiscSoft", dis: "tex:growOut", life: X + 0.3, size: 920, s0: 0.25, s1: 1, ease: "pop", pz: 4, ...W, panX: -0.45, ptw: 0.45, d0: 0, d1: 1, dfrom: 0.82, dsoft: 0.15, dtail: 0, alpha: 0.85, fout: 0 },
        { name: "Light on the ground", tex: "tex:softGlow", life: X + 0.2, size: 1000, s0: 0.4, s1: 1, ease: "pop", pz: 2, ...G, bright: 0.4, c0: "#18d890", c1: "#10a8a0", fout: 0.2 } ]; })() },
    snowdance: { name: "Snow dance", fam: "Ice", dur: 4.2, cam: { yaw: 170, pitch: -14, dist: 1080, tz: 150 }, layers: (() => {
      const H = 0.62, C = { msk: "tex:g5CurtainFade", dis: "tex:g5CurtainFall", d0: 0, d1: 1, dfrom: 0.25, dsoft: 0.25, dax: "v", ...A5, fin: 0.03, fout: 0.1 };
      return [
        { name: "Snowflakes, big", tex: "g5BigFlakes", delay: H - 0.04, count: 13, life: 2.6, lifeVar: 0.3, size: 72, sizeVar: 0.5, s0: 0.1, s1: 1, ease: "pop", pz: 170, shape: "sphere", radius: 320, vel: "radial", speed: 70, speedVar: 0.5, drag: 1.5, grav: -26, orbit: 10, turb: 16, rotRand: true, spin: 40, ...A5, bright: 1.15, fout: 0.25 },
        { name: "Hit, thin star", tex: "tex:thinStar", delay: H - 0.02, life: 0.26, size: 760, s0: 0.5, s1: 1.1, pz: 110, bright: 1.2, c0: "#e8f8ff", c1: "#60a0ff", fout: 0.6 },
        { name: "Threads of light", tex: "tex:softGlow", delay: H, count: 9, life: 0.7, lifeVar: 0.4, size: 7, stretch: 12, bottom: true, pz: 0, shape: "ring", radius: 250, bright: 2.4, s0: 1.3, s1: 0.8, sizeVar: 0.5, c0: "#e8faff", c1: "#60b0ff", fout: 0.6 },
        { name: "Curtain, around the body", mesh: "mesh:g5CurtainNear", tex: "tex:g5SnowCurtain", ...C, delay: H, life: 1.1, panX: 0.12, panY: -0.5, alpha: 0.75, s0: 0.9, s1: 1.1 },
        { name: "Curtain, far", mesh: "mesh:g5CurtainFar", tex: "tex:g5SnowCurtain", ...C, delay: H, life: 1.5, panX: -0.05, panY: -0.35, tileU: 2, alpha: 0.72, s0: 0.92, s1: 1.04 },
        { name: "Column of light", tex: "tex:softGlow", delay: H - 0.03, life: 0.8, size: 200, stretch: 4, pz: 330, bright: 1.1, s0: 1.4, s1: 0.5, c0: "#a8dcff", c1: "#4088ff", fout: 0.7 },
        { name: "Light of the hit", tex: "tex:softGlow", delay: H, life: 0.9, size: 1000, pz: 120, bright: 0.45, c0: "#78b8ff", c1: "#2850c0", fout: 0.9 },
        { name: "Shards of ice that turn", tex: "tex:g5LeafBit", spawn: "rate", delay: 0.05, emit: 0.7, rate: 60, life: 0.8, lifeVar: 0.4, size: 12, sizeVar: 0.6, stretch: 2.4, pz: 22, shape: "ring", radius: 190, vel: "radial", flat: 0.85, speed: 150, orbit: 240, drag: 1, align: "vel", bright: 1.6, c0: "#ffffff", c1: "#70b8ff", fout: 0.3 },
        { name: "Snow powder", tex: "tex:softGlow", delay: H, count: 90, life: 2.4, lifeVar: 0.4, size: 6, sizeVar: 0.6, pz: 190, shape: "sphere", radius: 280, vel: "radial", speed: 90, drag: 2, grav: -40, turb: 30, bright: 2.2, c0: "#ffffff", c1: "#a0d0ff", fin: 0.05, fout: 0.4 },
        { name: "Cold mist, low", tex: "g5ColdMist", delay: H - 0.1, count: 20, life: 2.9, lifeVar: 0.2, size: 290, sizeVar: 0.3, s0: 0.5, s1: 1.4, pz: 40, shape: "ring", radius: 170, vel: "radial", flat: 1, speed: 190, speedVar: 0.4, drag: 2, orbit: 9, rotRand: true, spin: 9, ...A5, alpha: 0.42, c0: "#ffffff", c1: "#a8ccff", fin: 0.12, fout: 0.55 },
        { name: "Swirl of snow", tex: "tex:g5SnowSwath", msk: "tex:g5DiscSoft", dis: "tex:growOut", life: 1.05, size: 860, s0: 0.25, s1: 1.1, ease: "out", pz: 8, ...G, ...A5, uvm: "polar", panX: -0.7, ptw: 0.5, d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.2, dtail: 0, fin: 0.05, fout: 0 },
        { name: "Swirl, breath", mesh: "mesh:g5FootArcs", tex: "tex:g5Swish", sweep: true, count: 1, delay: 0.05, life: 0.7, s0: 0.6, s1: 1.45, spin: 200, ...A5, alpha: 0.85, c0: "#ffffff", c1: "#8cc4ff", fout: 0.3 },
        { name: "Flower of frost", tex: "tex:g5FrostFlower", dis: "tex:growOut", delay: 0.3, life: 3.2, size: 700, s0: 0.55, s1: 1, ease: "pop", spin: 3, pz: 5, ...G, ...A5, d0: 0, d1: 1, dfrom: 0.55, dsoft: 0.12, dtail: 0, edge: 1.5, ce: "#c8f0ff", fin: 0.03, fout: 0 },
        { name: "Flower, light", tex: "tex:g5FrostGlow", delay: H - 0.05, life: 1.5, size: 780, pz: 6, spin: 3, ...G, bright: 1.1, c0: "#90d0ff", c1: "#3878f0", fout: 0.85 },
        { name: "Light on the ground", tex: "tex:softGlow", life: 3.4, size: 1050, s0: 0.4, s1: 1, ease: "pop", pz: 2, ...G, bright: 0.42, c0: "#60a8ff", c1: "#2858c8", fout: 0.5 } ]; })() },
    thunderseal: { name: "Thunder seal", fam: "Lightning", dur: 3.4, cam: { yaw: 165, pitch: -15, dist: 1150, tz: 190 }, layers: (() => {
      const T0 = 0.95, SE = { tex: "tex:g5Seal", size: 820, pz: 5, ...G, ...A5, bright: 1.1, fout: 0 };
      // one column that strikes at a place, and its spikes
      const hit = (name, t, x, y, k, turn) => [
        { name: name + ", column", tex: "g5GoldColumns", delay: t, life: 0.34 + 0.12 * (k > 0.9), size: Math.round(300 * k), stretch: k > 0.9 ? 2.4 : 3.2, s0: 1.15, s1: 0.75, bottom: true, px: x, py: y, pz: 0, dis: "tex:fineHoles", d0: 0, d1: 1, dfrom: 0.35, dsoft: 0.06, dtail: 0.35, dax: "v", ...A5, bright: 1.15, fout: 0 },
        { name: name + ", spikes", mesh: "mesh:g5GoldSpikes", tex: "tex:g5SpikePaint", dis: "tex:fineHoles", delay: t + 0.02, life: 0.5 + 0.2 * (k > 0.9), mscale: k, s0: 0.25, s1: 1.05, ease: "pop", px: x, py: y, yaw: turn, ...A5, d0: 0, d1: 1, dfrom: 0.42, dsoft: 0.05, dtail: 0.65, dax: "b", edge: 1, ce: "#fff0a0", fout: 0 } ];
      return [
        { name: "Flash", tex: "tex:thinStar", delay: T0, life: 0.2, size: 900, s0: 0.6, s1: 1.1, pz: 70, bright: 1.3, c0: "#fffbe0", c1: "#ffc020", fout: 0.6 },
        { name: "Small bolts", tex: "g5SmallBolts", spawn: "rate", delay: T0, emit: 1, rate: 26, life: 0.12, lifeVar: 0.5, size: 110, sizeVar: 0.5, pz: 70, shape: "sphere", radius: 250, rotRand: true, ...A5, bright: 1.3, fout: 0.2 },
        ...hit("Strike 1", T0, 0, 0, 1.2, 0), ...hit("Strike 2", T0 + 0.2, 90, -210, 0.62, 70), ...hit("Strike 3", T0 + 0.34, 60, 225, 0.68, 200), ...hit("Strike 4", T0 + 0.48, -190, -40, 0.56, 130),
        { name: "Sparks", tex: "tex:g5LeafBit", delay: T0 + 0.01, count: 60, life: 0.9, lifeVar: 0.4, size: 9, stretch: 4.5, sizeVar: 0.5, s1: 0.3, pz: 20, vel: "cone", cone: 140, speed: 900, speedVar: 0.7, drag: 1.8, grav: -900, align: "vel", bright: 2, c0: "#fff4b0", c1: "#ff9c10", fout: 0.3 },
        { name: "Sparks, next strikes", tex: "tex:g5LeafBit", spawn: "rate", delay: T0 + 0.2, emit: 0.4, rate: 110, life: 0.7, lifeVar: 0.4, size: 7, stretch: 4, sizeVar: 0.5, s1: 0.3, pz: 10, shape: "ring", radius: 210, vel: "cone", cone: 110, speed: 620, speedVar: 0.7, drag: 1.8, grav: -900, align: "vel", bright: 2, c0: "#fff4b0", c1: "#ff9c10", fout: 0.3 },
        { name: "Star on the ground", tex: "tex:g4HitStar", delay: T0, life: 0.3, size: 620, s0: 0.5, s1: 1.1, pz: 8, ...G, ...A5, dis: "tex:fineHoles", d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.08, dtail: 0, c0: "#ffffff", c1: "#ffe890", fout: 0 },
        { name: "Light of the strikes", tex: "tex:softGlow", delay: T0, life: 1.1, size: 900, pz: 120, bright: 0.5, c0: "#ffc830", c1: "#a05808", fout: 0.9 },
        { name: "Seal, drawn", ...SE, dis: "tex:g5SealDraw", life: 0.7, d0: 1, d1: 0, dfrom: 0, dsoft: 0.03, dtail: 0, edge: 2, ce: "#fff0a0" },
        { name: "Seal", ...SE, dis: "tex:g5SealGone", delay: 0.7, life: 2.3, d0: 0, d1: 1, dfrom: 0.55, dsoft: 0.03, dtail: 0, edge: 2, ce: "#fff0a0" },
        { name: "Dark ground", tex: "tex:g5SealShade", life: 3.1, size: 860, pz: 2, ...G, ...A5, alpha: 0.85, fin: 0.2, fout: 0.3 },
        { name: "Light on the ground", tex: "tex:softGlow", life: 3, size: 1100, pz: 7, ...G, bright: 0.28, c0: "#ffb820", c1: "#ff9010", fin: 0.25, fout: 0.4 } ]; })() }
  });
})();
