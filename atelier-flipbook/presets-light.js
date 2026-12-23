/* VFX All-in-One · presets-light.js (v137) — light, moon, sun and blades: textures, meshes and nodes made for the effects redone in v137.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q) return;

  /* ======== two nodes: Sharp Rays, Moon Phases ======== */
  AF.registerTextureGlsl(`
/* ---- presets-light.js ---- */
float lt_ss(float a, float b, float x){ float t=clamp((x-a)/max(b-a,1e-5),0.,1.); return t*t*(3.-2.*t); }
/* Sharp triangles around a center: A = count, inner radius, length, width ; B = every second one, length random, bend, seed. Returns (mask, 0 at the foot 1 at the tip, side of the ray) */
vec3 lt_rays(vec2 uv, vec4 A, vec4 B, float soft){ vec2 p=uv-0.5; float n=max(3.,floor(A.x+0.5)), r=length(p), a=(atan(p.y,p.x)-B.z*r)/6.2831853+1.; float i0=floor(a*n+0.5); vec3 o=vec3(0.,0.,0.5);
  for(int j=-1;j<=1;j++){ float i=mod(i0+float(j)+n*2.,n), b=(i0+float(j))/n; vec3 h=hcell(vec3(i,21.,3.),B.w); float len=max(A.z*(mod(i,2.)>0.5?B.x:1.)*(1.-B.y*h.x),1e-3), d=(a-b)*6.2831853; if(abs(d)>1.5) continue;
    float t=(r*cos(d)-A.y)/len, q=r*sin(d), w=A.w*3.14159265/n*max(A.y,0.06)*(mod(i,2.)>0.5?0.7:1.)*(1.-t), m=t<0.||t>1.?0.:lt_ss(-soft*0.15,soft,w-abs(q)); if(m>o.x) o=vec3(m,t,q>0.?1.:0.); }
  return o; }
/* Moons on a circle, one phase each: A = count, circle radius, moon radius, first phase ; soft. Returns (lit part, whole disc) */
vec2 lt_moons(vec2 uv, vec4 A, float soft){ vec2 p=uv-0.5; float n=max(1.,floor(A.x+0.5)), k=0.; vec2 q=p;
  if(n>1.5){ float a=atan(p.x,p.y)/6.2831853+1., i=floor(a*n+0.5); k=mod(i,n)/n; a=i/n*6.2831853; vec2 d=vec2(sin(a),cos(a)); q=vec2(dot(p,vec2(d.y,-d.x)),dot(p,d)-A.y); }
  k=fract(k+A.w); float h=sqrt(max(A.z*A.z-q.y*q.y,0.)), c=cos(k*6.2831853)*h, m=k<0.5?q.x-c:-c-q.x, disc=lt_ss(-soft,soft,A.z-length(q)); return vec2(disc*lt_ss(-soft,soft,m),disc); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return {
      lt_rays: { title: "Sharp Rays", cat: "gen", kw: "sun rays triangles spikes star burst crown sharp pointed soleil rayons pointes étoile",
        desc: "Clean triangles around a center, long and short in turn: a drawn sun, a star, a spiky impact. Along goes from 0 at the foot to 1 at the tip: plug it into a ramp to color the rays. Side is 0 or 1 on each half of a ray: two flat tones, like a cut gem.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("along", "Along"), F("side", "Side")],
        params: [R("count", "Rays", 3, 48, 1, 14, "How many rays around the center."), R("inner", "Inner radius", 0, 0.48, 0.005, 0.12, "Where the foot of the rays is."), R("len", "Length", 0.02, 0.5, 0.005, 0.34, "Length of the longest rays. Inner radius + Length = 0.5 at the most, to stay in the frame."), R("width", "Width", 0.05, 2, 0.01, 0.9, "Width at the foot. 1 = the rays touch each other."),
          R("alt", "Every second ray", 0.1, 1, 0.01, 0.6, "Length of one ray out of two, compared with the others. Use an even number of rays."), R("lrand", "Length random", 0, 0.9, 0.01, 0.15, "0 = a perfect sun."), R("bend", "Bend", -6, 6, 0.05, 0, "Curves the rays, like a turning blade."), R("soft", "Edge blur", 0.001, 0.05, 0.001, 0.003, "Softens the borders."), R("seed", "Seed", 0, 999, 1, 1, "Another random drawing.")],
        code: c => { const e = `lt_rays(${c.in("uv")}, ${vk(c, "count", "inner", "len", "width")}, ${vk(c, "alt", "lrand", "bend", "seed")}, ${c.p("soft")})`; return { out: `(${e}.x)`, along: `(${e}.y)`, side: `(${e}.z)` }; } },
      lt_moons: { title: "Moon Phases", cat: "gen", kw: "moon crescent phases lunar calendar night circle lune croissant phases",
        desc: "Moons on a circle, one for each phase, from the new moon to the full moon and back. With 1 moon: a crescent, a half moon or a full moon in the middle, chosen with First phase.",
        inputs: [UVIN], outputs: [F("out", "Lit part"), F("disc", "Whole disc")],
        params: [R("count", "Moons", 1, 24, 1, 8, "How many moons on the circle. 1 = a single moon in the middle."), R("rad", "Circle radius", 0, 0.48, 0.005, 0.38, "Radius of the circle that carries the moons.", { when: p => p.count > 1 }), R("size", "Moon radius", 0.01, 0.48, 0.005, 0.05, "Radius of each moon."), R("phase", "First phase", 0, 1, 0.01, 0, "0 = new moon (dark), 0.12 = thin crescent, 0.25 = half, 0.5 = full moon."), R("soft", "Edge blur", 0.0005, 0.05, 0.0005, 0.002, "Softens the borders.")],
        code: c => { const e = `lt_moons(${c.in("uv")}, ${vk(c, "count", "rad", "size", "phase")}, ${c.p("soft")})`; return { out: `(${e}.x)`, disc: `(${e}.y)` }; } }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    lt_rays: "The rays of a sun or of an impact on the ground: Along into the Value of a ramp that goes from white to orange, Mask into Alpha. On a sprite that opens in 0.15 second.",
    lt_moons: "A magic circle of the moon on the ground, or one big crescent above the target: one still texture, the sprite turns slowly."
  });

  const { MASK, WRAP, streaks } = T, tex = T.add, mesh = K.add, { arc, sweep, move, merge, cyl, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial, gem, all } = Q;
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c], inv = (n, x) => n("oneminus", {}, { x });
  const mid = n => mul(n, n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), 2);   // 0 in the middle of a band, 1 on its two borders
  const wn = (n, p, ins) => n("ax_wnoise", Object.assign({ kind: "smooth", freq: 3, oct: 3, warp: 0.4, evolve: 0, seed: 4 }, p), ins || {}), tiled = (n, tileX, tileY) => ({ uv: n("uv", { tileX, tileY }) });
  const FLAT = { edge: 0 };

  /* ======== spinning axe ======== */
  // metal seen by MatCap: a dark side, a hard white line, a clear side
  tex("axeSteel", "Axe steel (for MatCap)", n => { const v = add(n, mul(n, xy(n, "y"), 0.86), mul(n, xy(n, "x"), 0.14)); n("output", COLOR([[0, "#1c0a10"], [0.5, "#2e161e"], [0.66, "#54404a"], [0.73, "#fff4e6"], [0.78, "#8c828a"], [0.83, "#4c434c"], [0.89, "#d8d0d0"], [1, "#4a3a42"]], FLAT), { value: v, alpha: k(n, 1) }); });
  tex("axeGold", "Axe gold and leather (for MatCap)", n => { const v = add(n, mul(n, xy(n, "y"), 0.86), mul(n, xy(n, "x"), 0.14)); n("output", COLOR([[0, "#1a0406"], [0.4, "#5a1408"], [0.6, "#b0560e"], [0.72, "#ffc040"], [0.77, "#fff0b0"], [0.83, "#c06a14"], [0.9, "#8a2c0c"], [1, "#5a1408"]], FLAT), { value: v, alpha: k(n, 1) }); });
  // V = 0 (bottom of the picture) is the outer edge, U = 1 the blade
  tex("axeTrail", "Axe trail (crimson, hot outer edge)", n => {
    const e = inv(n, xy(n, "y")), u = xy(n, "x"), s = streaks(n, 5, 14, 23), v = add(n, mul(n, mul(n, e, e), remap(n, u, 0, 1, { o0: 0.55, o1: 0.92, curve: "lin" })), mul(n, sub(n, s, k(n, 0.4)), 0.2)), torn = remap(n, add(n, mul(n, s, 0.55), mul(n, e, 0.75)), 0.1, 0.5);
    n("output", COLOR([[0, "#1e0208"], [0.25, "#4c0410"], [0.5, "#a40c18"], [0.68, "#e6331a"], [0.82, "#ff8a24"], [0.93, "#ffd27a"], [1, "#fff2d0"]], FLAT), { value: n("saturate", {}, { x: v }), alpha: mul(n, mul(n, torn, remap(n, u, 0, 0.45, { o0: 0 })), remap(n, xy(n, "y"), 0, 0.012)) });
  });
  tex("axeEdge", "Axe edge (thin white line, long tail)", n => {
    const y = xy(n, "y"), u = xy(n, "x"), w = remap(n, u, 0.1, 1, { o0: 0.004, o1: 0.085, curve: "in", pow: 1.6 }), line = remap(n, sub(n, w, y), 0, 0.02), halo = mul(n, mul(n, remap(n, y, 0.42, 0, { curve: "in", pow: 2.6 }), 0.42), u);
    n("output", MASK(FLAT), { value: mul(n, mul(n, max(n, line, halo), remap(n, u, 0, 0.4)), remap(n, y, 0, 0.01)) });
  });
  // the plate of light just behind the blade: facets with a hard, slanted end
  tex("axePlate", "Plate of light behind the axe", n => {
    const y = xy(n, "y"), u = xy(n, "x"), lean = add(n, u, mul(n, y, -0.09)), body = remap(n, lean, 0.79, 0.8), c = n("ax_cells", { kind: "flat", freq: 5, jit: 1, seed: 6 }, tiled(n, 5, 1)), lines = n("ax_cells", { kind: "crack", freq: 5, thick: 0.05, soft: 0.02, jit: 1, seed: 6 }, tiled(n, 5, 1)), low = remap(n, y, 0.95, 0.25), v = max(n, mul(n, c, 0.55), lines, remap(n, y, 0.2, 0.03));
    n("output", COLOR([[0, "#c83018"], [0.35, "#ff9a4a"], [0.65, "#ffe0b0"], [1, "#ffffff"]], FLAT), { value: add(n, mul(n, v, 0.75), mul(n, remap(n, u, 0.8, 1), 0.25)), alpha: mul(n, mul(n, body, low), remap(n, u, 0.78, 0.9, { o0: 0.5 })) });
  });
  tex("axeWarn", "Axe range (red ring, dark inside)", n => {
    const r = radial(n), t = n("lt_rays", { count: 24, inner: 0.375, len: 0.05, width: 0.35, alt: 1, lrand: 0, bend: 0, soft: 0.002, seed: 1 }), l = max(n, ring(n, 0.44, 0.017, 0.003), mul(n, ring(n, 0.365, 0.005, 0.002), 0.7), mul(n, t, 0.8)), veil = mul(n, remap(n, r, 0.12, 0.62, { curve: "in", pow: 1.5, o0: 0.42, o1: 0.05 }), remap(n, r, 0.1, 0.125));
    n("output", COLOR([[0, "#3a0208"], [0.45, "#c01018"], [0.8, "#ff5a2a"], [1, "#ffd8a0"]], FLAT), { value: max(n, mul(n, l, 0.78), mul(n, veil, 0.5)), alpha: max(n, l, veil) });
  });
  // what the blade leaves on the ground: curved cuts, dark
  tex("cutRing", "Cut ground (curved scars, dark)", n => {
    const A = (rot, size, span, thick) => n("ms_shape", { kind: "slash", size, thick, span, taper: 1.5, soft: 0.004, rot }), w = n("warp", { strength: 0.012, wscale: 14, evolve: 0, seed: 4 }), r = n("gradient", { kind: "radial" }, { uv: w }), s = n("ax_streak", { dir: "around", count: 22, stretch: 2, speed: 0, wob: 0.2, thin: 0.35, seed: 9 }), band = remap(n, r, 0.06, 0.36, { curve: "bump" }), cuts = max(n, A(15, 0.43, 110, 0.03), A(130, 0.445, 90, 0.022), A(-110, 0.425, 120, 0.034), mul(n, A(70, 0.375, 80, 0.016), 0.8), mul(n, A(-40, 0.36, 60, 0.014), 0.8));
    n("output", COLOR([[0, "#0c0406"], [0.6, "#1c0608"], [1, "#4a0c08"]], FLAT), { value: cuts, alpha: max(n, cuts, mul(n, mul(n, s, band), 0.6), mul(n, band, 0.25)) });
  });
  const TUBE = { profile: "tube", facing: "follow", up: "Z" }, blade = (n, s) => move(n, sweep(n, arc(n, 66, s * 36, s * 144, { n: 32 }), TUBE, { radius: 15, segs: 24, sides: 4, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out" }), { ux: 164, uy: s * -4, usz: 0.4 });
  const fan = (n, s) => gem(n, [[0.42, 0], [0.4, 0.3], [0.68, 0.7], [1, 1], [0, 1.02]], 40, 56, 4, 45, { ux: 164, uy: s * 2, roll: s * 90, usy: 0.2 });
  const D = [[0, 0], [1, 0.3], [0, 1]], rod = (n, r, len, ux, pts, p) => gem(n, pts, r, len, 6, 0, Object.assign({ ux, pitch: -90 }, p));
  const heads = n => all(n, [blade(n, 1), blade(n, -1), gem(n, D, 13, 74, 4, 0, { ux: 176, pitch: -90, usx: 0.4 }), fan(n, 1), fan(n, -1)]);
  const grip = n => all(n, [rod(n, 3.6, 176, 10, [[0.7, 0], [1, 0.02], [1, 0.98], [0.7, 1]]), rod(n, 9, 30, 150, [[0.5, 0], [1, 0.2], [0.75, 0.5], [1, 0.8], [0.5, 1]]), rod(n, 7, 16, 2, [[0, 0], [1, 0.4], [0.6, 1]]), rod(n, 5.4, 6, 60, [[0.6, 0], [1, 0.5], [0.6, 1]]), rod(n, 5.4, 6, 104, [[0.6, 0], [1, 0.5], [0.6, 1]])]);
  mesh("axeHead", "Double axe, blades (along +X)", heads); mesh("axeHandle", "Double axe, handle (along +X)", grip); mesh("axeShape", "Double axe, whole", n => merge(n, heads(n), grip(n)));
  mesh("axeArc", "Axe trail (300°, blade on +X)", n => sweep(n, arc(n, 224, 300, 0), RIB, { width: 88, segs: 160, wsegs: 6, shape: "ramp", wStart: 0.12, wEnd: 1, ease: "out", twist: 0.03 }));

  /* ======== prism laser ======== */
  tex("prismStar", "Prism star (charge, sharp points)", n => {
    const a = n("lt_rays", { count: 8, inner: 0.05, len: 0.44, width: 0.62, alt: 0.42, lrand: 0, bend: 0, soft: 0.004, seed: 1 }), al = [a, "along"], r = radial(n), heart = remap(n, r, 0.74, 0.86), halo = remap(n, r, 0.1, 1, { curve: "in", pow: 3 });
    n("output", COLOR([[0, "#2a0a78"], [0.4, "#8a4cff"], [0.7, "#d8c0ff"], [1, "#ffffff"]], FLAT), { value: max(n, heart, mul(n, a, sub(n, k(n, 1.05), mul(n, al, 0.75))), mul(n, halo, 0.5)), alpha: max(n, a, heart, mul(n, halo, 0.55)) });
  });
  // on a strip along X: two thin edges, arrows that run to the end
  tex("aimEdges", "Aim strip (two edges, arrows, tiles in U)", n => {
    const m = mid(n), e = remap(n, n("abs", {}, { x: sub(n, m, k(n, 0.86)) }), 0.05, 0.02), x = n("frac", {}, { x: add(n, mul(n, xy(n, "x"), 4), mul(n, m, 0.45)) }), ch = mul(n, mul(n, remap(n, x, 0.42, 0.45), remap(n, x, 0.6, 0.57)), remap(n, m, 0.6, 0.56)), fill = remap(n, m, 0.9, 0.86, { o1: 0.03 });
    n("output", MASK(FLAT), { value: max(n, e, mul(n, ch, 0.3), fill) });
  }, WRAP);
  tex("prismCore", "Prism beam, core (hard white, violet sides)", n => { const m = mid(n), th = remap(n, streaks(n, 5, 13, 8), 0, 0.8, { o0: 0.5, o1: 1 }); n("output", MASK(FLAT), { value: max(n, remap(n, m, 0.2, 0.17), mul(n, mul(n, remap(n, m, 0.7, 0.2, { curve: "in", pow: 1.6 }), th), 0.4)) }); }, WRAP);
  // one flat band of color each: broken, with pointed ends, they slide at their own speed
  const band = (key, name, y0, w, seed, freq) => tex(key, name, n => { const d = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, y0)) }), z = wn(n, { freq, oct: 2, warp: 0.1, seed }, tiled(n, 1, 0.25)), w1 = remap(n, z, 0.32, 0.6, { o0: 0.15 * w, o1: w }); n("output", MASK(FLAT), { value: remap(n, sub(n, w1, d), 0, 0.012) }); }, WRAP);
  band("prismCyan", "Prism band, upper side (tiles in U)", 0.665, 0.075, 5, 4); band("prismMagenta", "Prism band, lower side (tiles in U)", 0.335, 0.08, 12, 3); band("prismYellow", "Prism band, outside (tiles in U)", 0.79, 0.045, 21, 5); band("prismBlue", "Prism band, outside, below (tiles in U)", 0.21, 0.045, 27, 4);
  tex("beamPinch", "Constant beam (mask: point in the last part)", n => { const x = xy(n, "x"), w = mul(n, remap(n, x, 0, 0.07, { o0: 0, curve: "out", pow: 2 }), remap(n, x, 1, 0.88, { o0: 0, curve: "out", pow: 1.6 })); n("output", MASK(FLAT), { value: remap(n, sub(n, w, mid(n)), 0, 0.06) }); });
  tex("beamThin", "Beam that gets thinner (dissolve map)", n => { const z = wn(n, { freq: 3, oct: 2, seed: 7 }, tiled(n, 2, 1)); n("output", MASK(FLAT), { value: add(n, mul(n, remap(n, mid(n), 1, 0, { curve: "in", pow: 2.3 }), 0.9), mul(n, z, 0.1)) }); }, WRAP);
  tex("prismShard", "Prism shard (cut in two tones)", n => n("output", MASK(FLAT), { value: n("ms_shape", { kind: "poly", sides: 3, size: 0.4, soft: 0.004 }) }));
  const beam = (width, rolls) => n => { const c = n("mcline", { ux0: 0, uy0: 0, uz0: 0, ux1: 1040, uy1: 0, uz1: 0, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", width, segs: 24, wsegs: 2, shape: "const", roll }); return rolls.length > 1 ? merge(n, ...rolls.map(S)) : S(rolls[0]); };
  mesh("prismBeam", "Prism beam cards along X (1040 cm)", beam(150, [0, 90])); mesh("beamStrip", "Strip on the ground along X (1040 cm)", beam(150, [0]));

  /* ======== moon strike ======== */
  tex("bigCrescent", "Big crescent moon (craters, lit edge)", n => {
    const m = n("lt_moons", { count: 1, rad: 0, size: 0.42, phase: 0.16, soft: 0.003 }), w = wn(n, { freq: 4, oct: 3, seed: 8 }), c = n("ax_cells", { kind: "blob", freq: 7, jit: 1, seed: 4 }), x = remap(n, radial(n), 0.55, 0.28), dark = mul(n, remap(n, c, 0.55, 0.7), 0.25), v = sub(n, add(n, mul(n, x, 0.5), mul(n, w, 0.42)), dark), halo = mul(n, n("gblur", { radius: 26 }, { x: m }), 0.55);
    n("output", COLOR([[0, "#2a2a9a"], [0.3, "#5a6ae0"], [0.55, "#a8c0ff"], [0.78, "#e8f0ff"], [1, "#ffffff"]], FLAT), { value: n("lerp", {}, { a: mul(n, halo, 0.6), b: v, alpha: m }), alpha: max(n, m, halo) });
  });
  // narrow under the moon, wide on the ground
  tex("moonBeam", "Moon beam (white core, wide foot)", n => {
    const y = xy(n, "y"), x = mul(n, n("abs", {}, { x: sub(n, xy(n, "x"), k(n, 0.5)) }), 2), w = add(n, remap(n, y, 1, 0.12, { o0: 0.14, o1: 0.42, curve: "lin" }), remap(n, y, 0.16, 0, { o1: 0.5, curve: "in", pow: 2.4 })), q = n("div", {}, { a: x, b: w }), core = remap(n, q, 0.34, 0.27), side = remap(n, q, 1, 0.25, { curve: "in", pow: 1.5, o1: 0.62 }), line = mul(n, remap(n, q, 0.72, 0.98, { curve: "bump" }), 0.4);
    n("output", COLOR([[0, "#1c2ab8"], [0.3, "#4a6cf0"], [0.6, "#a4c4ff"], [1, "#ffffff"]], FLAT), { value: max(n, core, side, line), alpha: mul(n, max(n, core, side, line), mul(n, remap(n, y, 1, 0.86), remap(n, y, 0, 0.02))) });
  });
  tex("beamSides", "Column that closes (dissolve map, from the sides)", n => { const x = mul(n, n("abs", {}, { x: sub(n, xy(n, "x"), k(n, 0.5)) }), 2), z = wn(n, { freq: 4, oct: 2, seed: 7 }); n("output", MASK(FLAT), { value: add(n, mul(n, inv(n, x), 0.9), mul(n, z, 0.1)) }); });
  tex("raysPale", "Pointed rays standing (gray, tiles in U)", n => { const t = n("pt_tongues", { count: 12, height: 1, hrand: 0.6, width: 1.1, lean: 0.1, wave: 0, sharp: 1, seed: 18 }), y = xy(n, "y"); n("output", MASK(FLAT), { value: mul(n, mul(n, remap(n, t, 0, 0.5, { o0: 0, o1: 1 }), remap(n, y, 1, 0, { o0: 0.35 })), remap(n, y, 0, 0.05)) }); }, WRAP);
  tex("crescentRing", "Crescent ring (thin moon around a circle)", n => {
    const a = n("shape", { shape: "circle", size: 0.46, soft: 0.003 }), b = n("shape", { shape: "circle", size: 0.415, soft: 0.004, offX: 0.036 }), c = n("shape", { shape: "circle", size: 0.33, soft: 0.003 }), d = n("shape", { shape: "circle", size: 0.305, soft: 0.004, offX: -0.02 }), v = max(n, n("saturate", {}, { x: sub(n, a, b) }), mul(n, n("saturate", {}, { x: sub(n, c, d) }), 0.6)); n("output", MASK({ edge: 0.01 }), { value: glow(n, v, 12, 0.5) });
  });
  tex("moonCircle", "Moon circle (eight phases on the ground)", n => {
    const m = n("lt_moons", { count: 8, rad: 0.375, size: 0.043, phase: 0, soft: 0.0015 }), disc = [m, "disc"], small = n("lt_moons", { count: 8, rad: 0.375, size: 0.0385, phase: 0.5, soft: 0.0015 }), edge = n("saturate", {}, { x: sub(n, disc, [small, "disc"]) });
    const cut = n("lt_moons", { count: 8, rad: 0.375, size: 0.056, phase: 0, soft: 0.0015 }), lines = mul(n, max(n, ring(n, 0.375, 0.005, 0.002), mul(n, ring(n, 0.457, 0.007, 0.002), 0.9), mul(n, ring(n, 0.295, 0.004, 0.002), 0.7)), inv(n, mul(n, [cut, "disc"], remap(n, radial(n), 0.12, 0.14)))), star = mul(n, n("lt_rays", { count: 16, inner: 0.07, len: 0.21, width: 0.5, alt: 0.45, lrand: 0, bend: 0, soft: 0.002, seed: 1 }), 0.4);
    n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, m, mul(n, edge, 0.7), lines, star), 8, 0.4) });
  });
  mesh("moonRibbons", "Ribbons around a beam (two spirals)", n => { const S = ua0 => sweep(n, n("mcspiral", { turns: 1.6, r0: 74, r1: 22, h: 360, res: 64, dir: "ccw", ua0 }), RIB, { align: "center", width: 17, segs: 120, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.4, ease: "out", roll: 90 }); return merge(n, S(0), S(180)); });

  /* ======== falling star ======== */
  // a star of stone: seven long crystals out of one heart
  mesh("starRock", "Star of crystal (faceted, long points)", n => all(n, [[0, 0, 62, 17], [90, 0, 74, 16], [-90, 0, 60, 16], [0, 90, 64, 16], [0, -90, 64, 16], [48, 45, 46, 12], [-46, -40, 46, 12], [40, 200, 48, 13], [-38, 140, 44, 12]].map(([p, y, h, r], i) => gem(n, [[0.55, 0], [1, 0.22], [0, 1]], r * 1.25, h, 5, i * 23, { pitch: p - 90, yaw: y }))));
  // the shape of a comet along +X: round nose, long open back. U around, V from the back to the nose
  mesh("bowShock", "Bow shock (open shell, nose on +X)", n => move(n, n("mrevolve", { sides: 40, shade: "smooth", sweep: 360, turn: 0 }, { curve: n("mcedit", { pts: [[96, -190], [86, -110], [70, -40], [48, 22], [24, 58], [0, 70]].map(([x, y]) => [x / 200, y / 200, 1]), mode: "smooth", size: 400, plane: "yz", uePlane: true, closed: false }) }), { pitch: -90 }));
  tex("shockShell", "Shell of a shock (bright nose, streaks behind)", n => { const y = xy(n, "y"), t = n("pt_tongues", { count: 18, height: 1, hrand: 0.7, width: 0.8, lean: 0, wave: 0, sharp: 0.8, seed: 5 }), b = n("pt_bars", { count: 14, width: 0.6, wrand: 0.8, soft: 1, seed: 4 }); n("output", MASK(FLAT), { value: max(n, remap(n, y, 0.62, 1, { curve: "in", pow: 1.8 }), mul(n, mul(n, b, remap(n, y, 0, 0.8)), 0.55)) }); }, WRAP);
  // U = 1 is the head (right), one long point behind
  tex("pointedTail", "Pointed tail (head on the right)", n => { const x = xy(n, "x"), m = mid(n), z = wn(n, { freq: 3, oct: 3, warp: 0.3, seed: 14 }, { uv: n("uv", { tileX: 1, tileY: 3 }) }), w = mul(n, remap(n, x, 0.02, 0.9, { curve: "in", pow: 1.25, o1: 0.46 }), remap(n, z, 0.2, 0.8, { o0: 0.62, o1: 1.15 })), nose = remap(n, x, 1, 0.88, { curve: "out", pow: 2 }), d = sub(n, mul(n, w, nose), m), v = max(n, remap(n, d, 0, 0.45, { curve: "lin" }), mul(n, remap(n, d, 0, 0.03), 0.22)); n("output", MASK(FLAT), { value: v }); });
  // the path of the star, bent like its fall (the closed form of the layer: X = 1800 t, Z = -4700 t²); this ribbon stays in the air behind it
  mesh("fallPath", "Path of a falling star (bent ribbon)", n => { const L = 660, pts = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3].map(t => [(-560 + 1800 * t) * 2 / L, (500 - 4700 * t * t) * 2 / L, 1]), c = n("mcedit", { pts, mode: "smooth", size: L, plane: "yz", uePlane: true, closed: false }), S = roll => sweep(n, c, RIB, { align: "center", width: 70, segs: 40, wsegs: 2, shape: "ramp", wStart: 0.05, wEnd: 1, ease: "lin", roll }); return merge(n, S(0), S(90)); });
  mesh("fallTail", "Tail cards (420 cm, along −X)", n => { const c = n("mcline", { ux0: -420, uy0: 0, uz0: 0, ux1: 50, uy1: 0, uz1: 0, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", width: 210, segs: 8, wsegs: 2, shape: "const", roll }); return merge(n, S(0), S(90)); });
  tex("starCircle", "Star circle (target, seven points)", n => {
    const a = n("lt_rays", { count: 14, inner: 0.3, len: 0.12, width: 0.42, alt: 0.4, lrand: 0, bend: 0, soft: 0.002, seed: 1 }), b = n("lt_rays", { count: 14, inner: 0.3, len: 0.095, width: 0.28, alt: 0.3, lrand: 0, bend: 0, soft: 0.002, seed: 1 }), r = radial(n), l = max(n, n("saturate", {}, { x: sub(n, a, b) }), mul(n, b, 0.25), ring(n, 0.462, 0.009, 0.002), mul(n, ring(n, 0.3, 0.007, 0.002), 0.9), mul(n, ring(n, 0.44, 0.003, 0.002), 0.6)), veil = mul(n, remap(n, r, 0.07, 0.45, { o0: 0.2, o1: 0 }), remap(n, r, 0.07, 0.085));
    n("output", MASK({ edge: 0.01 }), { value: max(n, glow(n, l, 9, 0.4), veil) });
  });
  // eight blades of crystal thrown up by the hit
  mesh("starSpikes", "Burst of eight crystal spikes", n => all(n, [[0, 0, 400, 38, 4], [50, 20, 290, 30, 30], [56, 78, 250, 27, 42], [50, 135, 310, 31, 32], [58, 190, 230, 27, 46], [52, 245, 300, 29, 33], [56, 300, 250, 27, 45], [26, 335, 350, 30, 16]].map(([d, a, h, r, lean], i) => { const A = a * Math.PI / 180; return gem(n, [[0.45, 0], [1, 0.3], [0, 1]], r, h, 4, i * 31, { ux: d * Math.cos(A), uy: d * Math.sin(A), uz: -6, pitch: -lean, yaw: a }); })));
  tex("nightCrystal", "Night crystal (for MatCap)", n => { const v = add(n, mul(n, xy(n, "y"), 0.6), mul(n, xy(n, "x"), 0.4)); n("output", COLOR([[0, "#14042e"], [0.3, "#3a0c8a"], [0.5, "#7a24e0"], [0.64, "#c468ff"], [0.76, "#ffd4ff"], [0.84, "#b48cff"], [1, "#5a2ad0"]], FLAT), { value: v, alpha: k(n, 1) }); });
  tex("fineHoles", "Fine holes (dissolve map, seamless)", n => { const z = wn(n, { freq: 5, oct: 3, warp: 0.6, seed: 9 }); n("output", MASK(FLAT), { value: remap(n, z, 0.2, 0.8, { curve: "lin" }) }); }, WRAP);

  /* ======== sunburst ======== */
  const SUN = [[0, "#fffdf0"], [0.22, "#fff0a0"], [0.5, "#ffc22e"], [0.78, "#ff7a12"], [1, "#d83808"]];
  tex("sunRays", "Sun rays (sharp, white to orange)", n => {
    const a = n("lt_rays", { count: 16, inner: 0.13, len: 0.36, width: 1.7, alt: 0.55, lrand: 0.08, bend: 0, soft: 0.002, seed: 3 }), r = radial(n), far = inv(n, r), v = add(n, mul(n, far, 0.95), mul(n, [a, "side"], 0.12)), heart = remap(n, r, 0.7, 0.72);
    n("output", COLOR(SUN, FLAT), { value: n("saturate", {}, { x: v }), alpha: max(n, a, heart) });
  });
  tex("fromCenter", "Eaten from the center (dissolve map)", n => { const z = wn(n, { freq: 5, oct: 2, warp: 0.6, seed: 6 }); n("output", MASK(FLAT), { value: add(n, mul(n, inv(n, radial(n)), 0.78), mul(n, z, 0.22)) }); });
  tex("sunWarn", "Sun circle (warning, thin gold)", n => {
    const r4 = n("lt_rays", { count: 4, inner: 0.185, len: 0.06, width: 0.28, alt: 1, lrand: 0, bend: 0, soft: 0.002, seed: 1 }), t = n("lt_rays", { count: 32, inner: 0.4, len: 0.045, width: 0.32, alt: 0.5, lrand: 0, bend: 0, soft: 0.002, seed: 1 }), r = radial(n), l = max(n, mul(n, ring(n, 0.19, 0.008, 0.002), 0.9), r4, ring(n, 0.465, 0.007, 0.002), mul(n, ring(n, 0.397, 0.004, 0.002), 0.8), mul(n, t, 0.75)), veil = mul(n, remap(n, r, 0.07, 0.4, { o0: 0.16, o1: 0 }), remap(n, r, 0.06, 0.08));
    n("output", MASK({ edge: 0.01 }), { value: max(n, glow(n, l, 9, 0.4), veil) });
  });
  tex("sunScorch", "Scorched sun (burnt mark, rays)", n => {
    const w = n("warp", { strength: 0.02, wscale: 9, evolve: 0, seed: 5 }), a = n("lt_rays", { count: 16, inner: 0.12, len: 0.34, width: 1.7, alt: 0.55, lrand: 0.12, bend: 0, soft: 0.02, seed: 3 }, { uv: w }), r = radial(n), z = n("noise", { kind: "fbm", freq: 6, oct: 4, evolve: 0, seed: 3 }), heart = remap(n, add(n, r, mul(n, z, 0.2)), 0.72, 0.84);
    n("output", COLOR([[0, "#080302"], [0.6, "#1c0a04"], [1, "#3a1606"]], FLAT), { value: z, alpha: mul(n, max(n, a, heart), remap(n, z, 0.15, 0.55, { o0: 0.55, o1: 0.95 })) });
  });
  tex("sunCracks", "Embers in a burnt sun (cracks along the rays)", n => {
    const w = n("warp", { strength: 0.05, wscale: 6, evolve: 0, seed: 8 }), c = n("ax_cells", { kind: "crack", freq: 15, thick: 0.06, soft: 0.06, jit: 1, seed: 5 }, { uv: w }), a = n("lt_rays", { count: 16, inner: 0.12, len: 0.32, width: 0.9, alt: 0.55, lrand: 0.12, bend: 0, soft: 0.02, seed: 3 }), r = radial(n), m = max(n, a, remap(n, r, 0.72, 0.84)); n("output", MASK(FLAT), { value: mul(n, glow(n, mul(n, c, m), 7, 0.5), remap(n, r, 0.05, 0.5)) });
  });
  tex("sunBeam", "Column of sun (white heart, gold sides)", n => {
    const y = xy(n, "y"), x = mul(n, n("abs", {}, { x: sub(n, xy(n, "x"), k(n, 0.5)) }), 2), w = add(n, k(n, 0.34), remap(n, y, 0.1, 0, { o1: 0.62, curve: "in", pow: 2.6 })), q = n("div", {}, { a: x, b: w }), v = max(n, remap(n, q, 0.42, 0.34), remap(n, q, 0.72, 0.68, { o1: 0.62 }), remap(n, q, 1, 0.94, { o1: 0.3 }));
    n("output", COLOR([[0, "#a83a04"], [0.3, "#ff8a18"], [0.62, "#ffd048"], [1, "#fffdf0"]], FLAT), { value: v, alpha: mul(n, max(n, v, remap(n, q, 1, 0.9)), mul(n, remap(n, y, 1, 0.6), remap(n, y, 0, 0.015))) });
  });
  tex("heatRing", "Ring of heat (thin, streaks inside)", n => { const r = radial(n), st = n("ax_streak", { dir: "out", count: 40, stretch: 1, speed: 0, wob: 0.2, thin: 0.45, seed: 6 }), tail = mul(n, mul(n, st, remap(n, r, 0.4, 0.1, { curve: "in", pow: 2 })), remap(n, r, 0.1, 0.115)); n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, ring(n, 0.445, 0.007, 0.003), mul(n, tail, 0.8)), 9, 0.4) }); });
  // the same sun, standing: tall sharp rays on a flared crown (tiles in U)
  tex("raysUp", "Rays standing (sharp, tiles in U)", n => { const t = n("pt_tongues", { count: 15, height: 1, hrand: 0.65, width: 1.15, lean: 0, wave: 0, sharp: 1, seed: 8 }), y = xy(n, "y"); n("output", COLOR(SUN, FLAT), { value: remap(n, y, 0, 0.95), alpha: mul(n, remap(n, t, 0.0, 0.06), remap(n, y, 0, 0.05)) }); }, WRAP);
  mesh("sunCrown", "Sun crown (flared wall)", n => cyl(n, 70, 175, 150, { seg: 96, hseg: 8 }));
})();
