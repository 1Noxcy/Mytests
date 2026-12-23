/* VFX All-in-One · presets-game-3.js (v138) — effects learned from game clips: wind, water, plants and metal. Textures, flipbooks, meshes, nodes and effects.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Effects are added to AF.refEffects. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q || !AF.refEffects) return;

  /* ======== nodes: every GLSL function is prefixed g3_ ======== */
  AF.registerTextureGlsl(`
/* ---- presets-game-3.js ---- */
float g3_ss(float a, float b, float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
/* Wind veils: flat strokes with torn ends, painted one over the other. A = count, length, height, tilt ; B = torn ends, hairs, length random, seed. Returns (mask, tone of the stroke on top) */
vec2 g3_veils(vec2 uv, vec4 A, vec4 B, float soft){ float n=max(1.,floor(A.x+0.5)), m=0., t=0.;
  for(int q=0;q<20;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,41.,3.),B.w), g=hcell(vec3(i,42.,3.),B.w); float L=max(0.5*A.y*(1.-B.z*g.x),1e-3), H=0.5*A.z*(0.35+0.65*g.y);
    float d=fract(uv.x-h.x+0.5)-0.5, y=fract(uv.y-(i*0.618+0.12*h.y)-A.w*d+1.5)-0.5, u=abs(d)/L; if(u>=1.||abs(y)>=H) continue;
    float f=y*B.y/A.z*4., r=floor(f), c=hcell(vec3(r,i,43.),B.w+(d>0.?7.:0.)).x*(1.-abs(2.*fract(f)-1.)), e=1.-B.x*(1.-c), k=min(g3_ss(0.,soft/L+0.012,e-u),g3_ss(0.,soft/H*0.4+0.06,sqrt(max(1.-u,0.))-abs(y)/H)); t=mix(t,h.z,k); m=max(m,k); }
  return vec2(m,t); }
/* Scrolls: spirals that end in a long tail, with thorns. A = cells, size, turns, thickness ; B = thorns, thorn size, tail, seed. Returns the distance inside the stroke (1 in the middle, 0 on the border, less than 0 outside) */
float g3_scrolls(vec2 uv, vec4 A, vec4 B){ float n=max(1.,floor(A.x+0.5)), o=-9., b=0.17; vec2 g=uv*n, c0=floor(g);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=c0+vec2(float(i),float(j)); vec3 h=hcell(vec3(mod(c,n),44.),B.w), k=hcell(vec3(mod(c,n),45.),B.w); float R=max(A.y*(0.6+0.4*h.z),1e-3); vec2 p=(g-c-0.5-(h.xy-0.5)*0.6)/R; if(k.x>0.5) p.x=-p.x;
    float r=max(length(p),1e-4), th=atan(p.y,p.x)+k.y*TAU, f0=-log(r)/b, f=th+TAU*floor((f0-th)/TAU+0.5), F=A.z*TAU; if(f>F||f<-B.z) continue;
    float rr=exp(-b*f), v=(f+B.z)/(F+B.z), w=A.w*pow(max(1.-v,0.),0.7)*g3_ss(0.,0.35,v)*(0.35+0.65*rr)+0.004, d=r-rr; if(B.x>0.5){ float s=fract(f*B.x/TAU), side=mod(floor(f*B.x/TAU),2.)>0.5?1.:-1.; if(d*side>0.) w+=A.w*B.y*pow(max(1.-s*2.2,0.),1.6)*(1.-v)*g3_ss(0.05,0.3,v); }
    o=max(o,1.-abs(d)/w); }
  return o; }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return {
      g3_veils: { title: "Wind Veils", cat: "gen", kw: "wind veils cloud strokes bands torn flat toon stylized smoke dome stripes brush voiles vent nuage bandes",
        desc: "Flat strokes that lie across the picture, with torn ends like a dry brush, painted one over the other: the skin of a toon cloud, wind, a wet wall. Tone is another random gray for each stroke: plug it into a ramp. Seamless: put it on a dome or a cylinder and let it turn with Speed X.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("tone", "Tone")],
        params: [R("count", "Strokes", 1, 20, 1, 12, "How many strokes."), R("len", "Length", 0.05, 0.98, 0.01, 0.6, "Length of the longest one. 1 = the whole width."), R("height", "Height", 0.01, 0.6, 0.005, 0.16, "Height of the largest one."), R("lrand", "Length random", 0, 0.9, 0.01, 0.5, "0 = all the same length."), R("tilt", "Tilt", -0.5, 0.5, 0.01, 0.08, "Leans the strokes."),
          R("torn", "Torn ends", 0, 0.9, 0.01, 0.45, "How deep the ends are torn. 0 = clean leaves."), R("hairs", "Hairs", 1, 24, 1, 5, "How many hairs at each end."), R("soft", "Edge blur", 0, 0.1, 0.001, 0, "Softens the borders."), SEED],
        code: c => { const e = `g3_veils(${c.in("uv")}, ${vk(c, "count", "len", "height", "tilt")}, ${vk(c, "torn", "hairs", "lrand", "seed")}, ${c.p("soft")})`; return { out: `(${e}.x)`, tone: `(${e}.y)` }; } },
      g3_scrolls: { title: "Thorny Scrolls", cat: "gen", kw: "scrolls spiral curls vines thorns bramble rose ironwork ornament baroque calligraphy ronces épines volutes arabesque",
        desc: "Curls that unroll into a long pointed tail, with thorns on both sides: brambles, wrought iron, golden calligraphy without thorns. Seamless. Depth is 1 in the middle of a stroke and 0 on its border: a Remap near 0 draws the outline.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("cells", "Curls per side", 1, 8, 1, 3, "3 = nine curls in the picture."), R("size", "Size", 0.1, 1, 0.01, 0.42, "Size of a curl, compared with its cell."), R("turns", "Turns", 0.2, 4, 0.05, 1.4, "How many turns inside the curl."), R("tail", "Tail", 0, 5, 0.05, 2.2, "How far the outer end unrolls."), R("thick", "Thickness", 0.005, 0.4, 0.005, 0.12, "Thickness of the stroke."),
          R("thorns", "Thorns", 0, 16, 1, 6, "How many thorns per turn. 0 = none."), R("tsize", "Thorn size", 0, 5, 0.05, 1.6, "Length of the thorns, compared with the thickness."), SEED],
        code: c => { const e = `g3_scrolls(${c.in("uv")}, ${vk(c, "cells", "size", "turns", "thick")}, ${vk(c, "thorns", "tsize", "tail", "seed")})`; return { out: `smoothstep(0.,0.12,${e})`, depth: `clamp(${e},0.,1.)` }; } }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    g3_veils: "The skin of a stylised cloud or of a wind dome: Tone into a ramp of three close blues, on a dome that turns slowly. As a Dissolve texture it tears a wall into flat sheets.",
    g3_scrolls: "A field of brambles on the ground, golden scrolls around a spell: draw the outline with Depth, then make it grow with a Dissolve that starts from the center."
  });

  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { arc, sweep, move, merge, cyl, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial, gem, all } = Q, FX = {}, FLAT = { edge: 0 }, D2R = Math.PI / 180;
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c], inv = (n, x) => n("oneminus", {}, { x }), abs = (n, x) => n("abs", {}, { x });
  const nz = (n, freq, seed, p, tx, ty) => n("ax_wnoise", Object.assign({ kind: "smooth", freq, oct: 3, warp: 0.4, evolve: 0, seed }, p), tx ? { uv: n("uv", { tileX: tx, tileY: ty }) } : {}), half = (n, x) => sub(n, x, k(n, 0.5)), mid = n => mul(n, abs(n, half(n, xy(n, "y"))), 2);   // mid: 0 in the middle of a band, 1 on its borders
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };
  const G = { align: "ground", rotRand: false }, HARD = { dsoft: 0.02, fout: 0 };

  /* ======== 1. mist orb ======== */
  const veils = (n, p) => n("g3_veils", Object.assign({ count: 14, len: 0.75, height: 0.2, lrand: 0.5, tilt: 0.06, torn: 0.45, hairs: 5, soft: 0, seed: 4 }, p));
  tex("g3MistSkin", "Skin of a mist dome (flat bands, torn ends, tiles in U)", n => {
    const a = veils(n), y = xy(n, "y"), v = add(n, mul(n, [a, "tone"], 0.62), mul(n, y, 0.3)); n("output", COLOR([[0, "#537284"], [0.3, "#5e8094"], [0.55, "#6b8ea2"], [0.78, "#7c9eb0"], [1, "#94b4c4"]], FLAT), { value: v, alpha: k(n, 1) });
  }, WRAP);
  tex("g3MistShell", "First shell of a mist dome (pale bands, white lines, tiles in U)", n => {
    const a = veils(n, { count: 9, height: 0.3, len: 0.9, tilt: 0.16, torn: 0.3, seed: 9 }), l = veils(n, { count: 7, height: 0.055, len: 0.8, tilt: 0.16, torn: 0.2, hairs: 1, seed: 21 }); n("output", COLOR([[0, "#93aab8"], [0.35, "#b4c8d2"], [0.7, "#d6e8ee"], [1, "#f6ffff"]], FLAT), { value: max(n, mul(n, [a, "tone"], 0.7), l), alpha: k(n, 1) });
  }, WRAP);
  tex("g3MistVeil", "Torn veils (mask, tiles in U)", n => n("output", MASK(FLAT), { value: remap(n, veils(n, { count: 18, height: 0.2, len: 0.8, lrand: 0.4, torn: 0.6, hairs: 7, seed: 17 }), 0, 1, { o0: 0.45 }) }), WRAP);
  tex("g3Scrap", "Scrap of a cloud (one flat stroke, torn ends)", n => n("output", MASK(FLAT), { value: remap(n, sub(n, remap(n, xy(n, "x"), 0, 1, { curve: "bump" }), add(n, mul(n, mid(n), 0.8), mul(n, nz(n, 2, 8, { oct: 2 }, 1, 8), 0.5))), 0.12, 0.15) }));
  tex("g3TearMap", "Tears into flat sheets (dissolve map, seamless)", n => n("output", MASK(FLAT), { value: add(n, mul(n, nz(n, 2, 5, { oct: 4, warp: 0.25 }, 1, 4), 0.8), mul(n, nz(n, 5, 15, { oct: 2, warp: 0.1 }, 1, 6), 0.2)) }), WRAP);
  // the orb: a small painted ball with a white rim
  tex("g3MistBall", "Ball of mist (bands, white rim, one particle)", n => {
    const r = n("shape", { shape: "circle", size: 0.42, soft: 0.004 }), g = remap(n, radial(n), 0.5, 0.2, { curve: "in", pow: 1.3 }), a = veils(n, { count: 9, height: 0.13, len: 0.7, seed: 6 }); n("output", COLOR([[0, "#6a94ac"], [0.45, "#98c0d4"], [0.75, "#d6eef6"], [1, "#ffffff"]], FLAT), { value: max(n, g, mul(n, [a, "tone"], 0.7)), alpha: r });
  });
  tex("g3MistRing", "Shell of a hit (thick white rim, clear inside)", n => { const g = radial(n), a = veils(n, { count: 6, height: 0.05, len: 0.5, tilt: 0.1, hairs: 1, seed: 3 }), rim = remap(n, g, 0.52, 0.16, { curve: "in", pow: 1.2 }), r = n("shape", { shape: "circle", size: 0.45, soft: 0.012 }); n("output", COLOR([[0, "#8fa8b6"], [0.5, "#cfe2ea"], [1, "#ffffff"]], FLAT), { value: max(n, rim, mul(n, a, 0.55)), alpha: mul(n, r, remap(n, max(n, rim, mul(n, a, 0.4)), 0, 0.5, { o0: 0.45 })) }); });
  // two arms of wind around the orb: wide at the ball, thin and torn behind
  tex("g3WindArms", "Two arms of wind (torn, around a ball)", n => {
    const pol = n("polar", {}), a = xy(n, "x", pol), r = xy(n, "y", pol), tw = n("frac", {}, { x: add(n, n("mul", { in_b: 2 }, { a }), mul(n, r, 0.55)) }), t = remap(n, tw, 0, 0.8, { curve: "lin" }), rad = remap(n, t, 0, 1, { curve: "lin", o0: 0.86, o1: 0.26 }), w = remap(n, t, 0, 1, { curve: "lin", o0: 0.02, o1: 0.2 }), s = n("ax_streak", { dir: "around", count: 18, stretch: 1, speed: 0, wob: 0.25, thin: 0.2, seed: 7 });
    const q = n("div", {}, { a: abs(n, sub(n, r, rad)), b: w }), m = mul(n, remap(n, q, 1, 0.8), remap(n, tw, 0.86, 0.8)), torn = remap(n, add(n, mul(n, t, 0.9), mul(n, s, 0.6)), 0.3, 0.6);
    n("output", COLOR([[0, "#88b8cc"], [0.5, "#c4e4ee"], [1, "#ffffff"]], FLAT), { value: add(n, mul(n, q, 0.6), mul(n, s, 0.4)), alpha: mul(n, m, torn) });
  });
  book("g3MistPuffs", "Puffs of mist 2×2 (round, pale)", { cols: 2, rows: 2, cell: 384, fps: 8, vary: true, stillT: 0.5 }, n => { const a = n("sm_puff", { count: 12, size: 0.24, stretch: 0.05, tail: 0.1, light: 100, soft: 0.02, seed: 5 }); n("output", COLOR([[0, "#86a8ba"], [0.45, "#b4d0dc"], [1, "#f4fdff"]], FLAT), { value: [a, "shade"], alpha: [a, "out"] }); });
  tex("g3Sliver", "Sliver of light (one pointed stroke)", n => { const x = xy(n, "x"), q = mid(n), w = remap(n, x, 0, 1, { curve: "bump" }); n("output", MASK(FLAT), { value: remap(n, sub(n, w, q), 0.02, 0.14) }); });
  mesh("g3Dome", "Mist dome (more than a half ball, 1 m radius)", n => move(n, n("msphere", { r: 100, seg: 96, rings: 40, cut: -24, sweep: 360 }), { uz: 38 }));
  // thin arcs around the dome, pointed at both ends
  mesh("g3DomeArcs", "Thin arcs around a dome", n => all(n, [[118, -50, 60, 28, 20], [124, 80, 150, 60, -30], [121, 190, 285, 50, 40], [128, 20, 75, 105, 25], [116, 250, 330, 90, -35]].map(([r, a, b, z, roll]) => move(n, sweep(n, arc(n, r, a, b), RIB, { align: "center", width: 5, segs: 48, wsegs: 1, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out", roll: 90 }), { uz: z, roll, pitch: roll * 0.6 }))));

  const O = { px: 0, pz: 0 }, SK = { mesh: "mesh:g3Dome", blend: "alpha", face1: true };
  FX.mistorb = { name: "Mist orb", dur: 3.3, cam: { yaw: -58, pitch: -13, dist: 760, tz: 112 }, layers: [
    { name: "Orb", tex: "tex:g3MistBall", life: 0.36, size: 52, s0: 0.5, s1: 1, ease: "pop", px: -270, pz: 135, vel: "conex", cone: 0, speed: 760, speedVar: 0, grav: -560, spin: 200, blend: "alpha", fout: 0 },
    { name: "Arms of wind", tex: "tex:g3WindArms", dis: "tex:dissolveWisps", life: 0.4, size: 260, s0: 0.55, s1: 1.15, px: -270, pz: 135, spin: -420, blend: "alpha", alpha: 0.95, d1: 0.9, dfrom: 0.25, dtail: 0, dsoft: 0.4, vel: "conex", cone: 0, speed: 260, speedVar: 0, fin: 0.1, fout: 0.1 },
    { name: "Shell of the hit", tex: "tex:g3MistRing", delay: 0.36, life: 0.17, size: 185, s0: 0.5, s1: 1, pz: 52, blend: "alpha", bright: 1.15, fout: 0 },
    { name: "Heart before the burst", tex: "tex:g3MistBall", delay: 0.5, life: 0.24, size: 110, s0: 1.25, s1: 0.55, ease: "in", pz: 45, spin: 260, blend: "alpha", fin: 0.15, fout: 0 },
    { name: "Puffs of the hit", tex: "g3MistPuffs", dis: "tex:wispHoles", delay: 0.47, count: 9, life: 0.3, lifeVar: 0.15, size: 72, sizeVar: 0.3, s0: 0.4, s1: 1.1, pz: 42, shape: "ring", radius: 40, vel: "radial", flat: 0.55, speed: 200, speedVar: 0.4, drag: 4, grav: 60, blend: "alpha", d1: 0.9, dfrom: 0.2, dsoft: 0.35, dtail: 0, fout: 0.3 },
    { name: "Thin arcs", mesh: "mesh:g3DomeArcs", tex: "tex:g3Sliver", dis: "tex:g3TearMap", delay: 0.84, life: 0.4, mscale: 1.75, s0: 0.85, s1: 1.12, spin: 70, blend: "alpha", c0: "#ffffff", c1: "#d8f0f8", d1: 1, dfrom: 0.25, dtail: 0.8, dsoft: 0.1, fout: 0.1 },
    { name: "Broken shell", ...SK, tex: "tex:g3MistVeil", dis: "tex:g3TearMap", delay: 0.86, life: 0.4, mscale: 2.05, s0: 0.9, s1: 1.14, spin: 60, c0: "#dcecf2", c1: "#a8c4d2", alpha: 0.6, d0: 0.5, d1: 1, dfrom: 0, dtail: 0, ...HARD, dsoft: 0.05 },
    { name: "First shell", ...SK, tex: "tex:g3MistShell", dis: "tex:g3TearMap", delay: 0.72, life: 0.4, mscale: 1.9, s0: 0.22, s1: 1, spin: 90, d1: 1, dfrom: 0.42, dtail: 0, ...HARD, rim: true, rpow: 4, rhard: 0.4, rmin: 1, cr: "#f4ffff" },
    { name: "White border", ...SK, tex: "tex:plainWhite", dis: "tex:g3TearMap", delay: 0.94, life: 2.1, mscale: 1.905, s0: 0.96, s1: 1, c0: "#eefaff", c1: "#eefaff", d1: 1, dfrom: 0.82, dtail: 0, ...HARD, rim: true, rpow: 7, rhard: 0.25, rmin: 0, cr: "#f4fdff", fin: 0.04 },
    { name: "Torn veils", ...SK, tex: "tex:g3MistVeil", dis: "tex:g3TearMap", delay: 0.94, life: 2.1, mscale: 1.9, s0: 0.96, s1: 1, tileU: 2, panX: 0.07, c0: "#c4dfec", c1: "#c4dfec", d1: 1, dfrom: 0.82, dtail: 0, ...HARD, rim: true, rpow: 1.1, rhard: 0.3, rmin: 0, cr: "#c4dcea", fin: 0.04 },
    { name: "Dome", ...SK, tex: "tex:g3MistSkin", dis: "tex:g3TearMap", delay: 0.94, life: 2.12, mscale: 1.88, s0: 0.98, s1: 1, tileU: 2, panX: 0.04, d1: 1, dfrom: 0.82, dtail: 0, ...HARD, edge: 0.5, ce: "#ffffff" },
    { name: "Stones in the wind", mesh: "mesh:rockChunk", delay: 0.84, count: 11, life: 2, lifeVar: 0.2, mscale: 0.15, sizeVar: 0.5, s1: 0.8, pz: 60, shape: "ring", radius: 205, orbit: 75, grav: 0, rotRand: true, spin: 160, blend: "lit", c0: "#5a6468", c1: "#5a6468", fout: 0 },
    { name: "Mist at the foot", tex: "g3MistPuffs", dis: "tex:wispHoles", delay: 0.78, count: 18, life: 0.9, lifeVar: 0.3, size: 90, sizeVar: 0.35, stretch: 0.6, s0: 0.4, s1: 1.2, pz: 20, shape: "ring", radius: 165, vel: "radial", flat: 1, speed: 260, speedVar: 0.4, drag: 3.5, blend: "alpha", alpha: 0.6, d1: 0.95, dfrom: 0.1, dsoft: 0.35, dtail: 0, fin: 0.1, fout: 0.3 },
    { name: "Last scraps", tex: "tex:g3Scrap", dis: "tex:g3TearMap", delay: 2.8, count: 11, life: 0.42, lifeVar: 0.25, size: 105, sizeVar: 0.5, stretch: 0.34, s1: 1.2, pz: 130, shape: "sphere", radius: 170, vel: "radial", flat: 0, speed: 150, blend: "alpha", c0: "#a8c4d0", c1: "#7a9cae", d0: 0.1, d1: 0.9, dfrom: 0.1, dtail: 0, ...HARD, dsoft: 0.05 },
    { name: "Shadow of the dome", tex: "tex:softGlow", delay: 0.72, life: 2.4, size: 620, s0: 0.3, s1: 1, ease: "pop", pz: 1, ...G, blend: "alpha", c0: "#03080c", c1: "#03080c", alpha: 0.9, fout: 0.12 },
    { name: "Pale light on the ground", tex: "tex:softGlow", delay: 0.36, life: 2.7, size: 760, s0: 0.4, s1: 1, ease: "pop", pz: 2, ...G, bright: 0.3, c0: "#8ac0dc", c1: "#8ac0dc", fin: 0.04, fout: 0.15 } ] };

  /* ======== 2. wind lift ======== */
  // a stroke of wind along U: thin tail, torn into hairs, soft head at U = 1. Pale gray, for a Translucent layer
  tex("g3Gust", "Gust (dry stroke of wind, hairs along U)", n => {
    const u = xy(n, "x"), a = nz(n, 1, 6, { oct: 3, warp: 0.12 }, 1, 16), b = nz(n, 1, 19, { oct: 2, warp: 0.1 }, 1, 4), w = mul(n, remap(n, u, 0, 0.8, { curve: "smooth" }), remap(n, u, 1, 0.84)), q = mid(n), d = sub(n, w, q), h = add(n, mul(n, half(n, a), 1.5), mul(n, half(n, b), 1.7)), m = remap(n, add(n, d, h), 0.06, 0.55), c = nz(n, 1, 44, { oct: 2, warp: 0.1 }, 1, 7), s = remap(n, add(n, mul(n, a, 0.45), add(n, mul(n, b, 0.3), mul(n, c, 0.45))), 0.42, 0.72);
    n("output", COLOR([[0, "#6a828e"], [0.5, "#a4bac4"], [0.85, "#dcebf0"], [1, "#ffffff"]], FLAT), { value: add(n, mul(n, s, 0.6), mul(n, w, 0.45)), alpha: mul(n, mul(n, m, remap(n, w, 0.02, 0.3)), add(n, k(n, 0.12), mul(n, s, 0.8))) });
  });
  tex("g3Hairs", "Hairs of wind (thin lines along U, both ends fade)", n => {
    const u = xy(n, "x"), L = (o, t, s) => { const y = add(n, xy(n, "y"), mul(n, half(n, nz(n, 2, s, { oct: 1 }, 1, 1)), 0.25)); return remap(n, sub(n, mul(n, remap(n, u, 0, 1, { curve: "bump" }), k(n, t)), abs(n, sub(n, y, k(n, o)))), 0, t * 0.8); };
    n("output", MASK(FLAT), { value: max(n, L(0.2, 0.05, 3), mul(n, L(0.4, 0.03, 8), 0.7), L(0.57, 0.07, 5), mul(n, L(0.74, 0.03, 11), 0.6), mul(n, L(0.86, 0.045, 14), 0.85)) });
  });
  tex("g3Needle", "Needle of light (vertical, both ends pointed)", n => { const w = remap(n, xy(n, "y"), 0, 1, { curve: "bump" }), q = mul(n, abs(n, half(n, xy(n, "x"))), 2); n("output", MASK(FLAT), { value: remap(n, sub(n, w, q), 0, 0.6) }); });
  tex("g3GroundWind", "Air pushed on the ground (turning strokes, torn)", n => {
    const uv = n("ax_twirl", { rad: 0.6, in_amt: 0.35 }), s = n("ax_streak", { dir: "around", count: 14, stretch: 2, speed: 0, wob: 0.2, thin: 0.45, seed: 4 }, { uv }), r = radial(n); n("output", MASK(FLAT), { value: mul(n, mul(n, remap(n, s, 0.1, 0.6), remap(n, r, 0, 0.25)), remap(n, r, 0.75, 0.4)) });
  });
  // wind that runs around the feet: three crescents, higher outside, like a bowl. The head is at U = 1
  const gust = (n, r, a, b, w, z, roll) => move(n, sweep(n, arc(n, r, a, b), RIB, { align: "center", width: w, segs: 96, wsegs: 4, shape: "taper", wStart: 0.05, wEnd: 0.1, taperLen: 0.5, ease: "out", roll: roll }), { uz: z });
  mesh("g3GustRing", "Gusts around the feet (three crescents)", n => all(n, [gust(n, 150, 0, 205, 58, 30, 28), gust(n, 128, 130, 330, 46, 16, 14), gust(n, 168, 235, 395, 36, 44, 40)]));
  mesh("g3GustOuter", "Thin gusts, outside (three hairs of wind)", n => all(n, [gust(n, 196, 40, 200, 58, 34, 45), gust(n, 184, 175, 320, 46, 62, 50), gust(n, 205, 290, 420, 52, 24, 30)]));
  const climb = (n, a, r0, r1, t, h, w) => sweep(n, n("mcspiral", { turns: t, r0, r1, h, res: 48, dir: "cw", ua0: a }), RIB, { align: "center", width: w, segs: 128, wsegs: 3, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out", roll: 78 });
  mesh("g3LiftSpiral", "Gust that climbs (one wide spiral, one short, 3.6 m)", n => merge(n, climb(n, 0, 128, 44, 1.6, 360, 78), climb(n, 115, 92, 70, 0.7, 210, 34)));
  mesh("g3LiftHairs", "Hairs of wind that climb (three thin spirals, 4 m)", n => all(n, [climb(n, 60, 140, 78, 0.6, 380, 60), climb(n, 170, 108, 36, 1.3, 430, 44), climb(n, 285, 150, 90, 0.45, 260, 56)]));
  const W = { blend: "alpha", sweep: true };
  FX.windlift = { name: "Wind lift", dur: 1.55, cam: { yaw: 22, pitch: -13, dist: 800, tz: 165 }, layers: [
    { name: "Gusts around the feet", mesh: "mesh:g3GustRing", tex: "tex:g3Gust", dis: "tex:g3TearMap", ...W, life: 0.6, mscale: 1, s0: 0.6, s1: 1.25, pz: 4, spin: 260, c0: "#ffffff", c1: "#dbe9ee", d1: 0.9, dfrom: 0.5, dtail: 0.5, dsoft: 0.3, fout: 0.2 },
    { name: "Second gusts", mesh: "mesh:g3GustRing", tex: "tex:g3Gust", dis: "tex:g3TearMap", ...W, sweep: false, delay: 0.2, life: 0.75, mscale: 1.15, s0: 0.85, s1: 1.4, pz: 22, yaw: 150, spin: 240, c0: "#f2fafc", c1: "#9cb8c4", alpha: 0.8, d0: 0.1, d1: 1, dfrom: 0.05, dtail: 0.75, dsoft: 0.35, fin: 0.12, fout: 0.2 },
    { name: "Hairs outside", mesh: "mesh:g3GustOuter", tex: "tex:g3Hairs", ...W, sweep: false, delay: 0.1, life: 0.85, s0: 0.75, s1: 1.4, pz: 8, spin: 190, c0: "#ffffff", c1: "#b8d0d8", fin: 0.12, fout: 0.6 },
    { name: "Gusts that climb", mesh: "mesh:g3LiftSpiral", tex: "tex:g3Gust", dis: "tex:g3TearMap", ...W, delay: 0.08, life: 0.8, s0: 0.92, s1: 1.1, spin: 180, vel: "cone", cone: 0, speed: 60, speedVar: 0, d1: 1, dfrom: 0.45, dtail: 0.6, dsoft: 0.25, fout: 0.1 },
    { name: "Gusts that melt", mesh: "mesh:g3LiftSpiral", tex: "tex:g3Gust", dis: "tex:g3TearMap", ...W, sweep: false, delay: 0.42, life: 0.7, s0: 0.98, s1: 1.2, yaw: 62, spin: 180, vel: "cone", cone: 0, speed: 90, speedVar: 0, c0: "#e8f4f8", c1: "#8ab0c0", alpha: 0.7, d0: 0.25, d1: 1, dfrom: 0, dtail: 0.6, dsoft: 0.35, fin: 0.15, fout: 0.1 },
    { name: "Hairs that climb", mesh: "mesh:g3LiftHairs", tex: "tex:g3Hairs", ...W, sweep: false, delay: 0.22, life: 0.85, s0: 0.9, s1: 1.12, spin: 200, vel: "cone", cone: 0, speed: 110, speedVar: 0, c0: "#ffffff", c1: "#a8d4e4", dis: "tex:g3TearMap", d0: 0.9, d1: 0, dfrom: 0, dtail: 0.9, fin: 0.1, fout: 0.5 },
    { name: "Speed lines", tex: "tex:g3Needle", delay: 0.06, count: 34, life: 0.5, lifeVar: 0.4, size: 7, sizeVar: 0.5, stretch: 12, pz: 20, shape: "ring", radius: 95, vel: "cone", cone: 6, speed: 820, speedVar: 0.4, drag: 1, align: "vel", blend: "alpha", c0: "#ffffff", c1: "#b4d8e6", alpha: 0.9, fin: 0.15, fout: 0.4 },
    { name: "Thin column", tex: "tex:g3Needle", delay: 0.04, count: 6, life: 0.4, lifeVar: 0.3, size: 17, sizeVar: 0.5, stretch: 12, s0: 0.5, bottom: true, pz: 4, shape: "disc", radius: 75, bright: 0.5, c0: "#d4f0fa", c1: "#6aa8c4", fin: 0.1, fout: 0.6 },
    { name: "Puff where it leaves", tex: "g3MistPuffs", dis: "tex:wispHoles", delay: 0.05, count: 30, life: 0.6, lifeVar: 0.35, size: 58, sizeVar: 0.45, stretch: 0.55, s0: 0.35, s1: 1.3, pz: 14, shape: "ring", radius: 85, vel: "radial", flat: 1, speed: 420, speedVar: 0.4, drag: 4, orbit: 60, blend: "alpha", c0: "#cdd8dc", c1: "#8a9aa2", alpha: 0.4, d1: 0.95, dfrom: 0, dsoft: 0.7, dtail: 0, fin: 0.08, fout: 0.4 },
    { name: "Leaves", tex: "tex:leafBit", delay: 0.1, count: 12, life: 1.1, lifeVar: 0.25, size: 15, sizeVar: 0.4, pz: 15, shape: "ring", radius: 100, vel: "cone", cone: 40, speed: 420, speedVar: 0.45, drag: 1.4, orbit: 170, grav: -120, rotRand: true, spin: 300, blend: "alpha", c0: "#9ab87a", c1: "#5a7a4a", fout: 0.2 },
    { name: "Grit", tex: "tex:softDot", delay: 0.06, count: 34, life: 0.8, lifeVar: 0.4, size: 4, sizeVar: 0.5, pz: 6, shape: "ring", radius: 90, vel: "cone", cone: 110, speed: 380, speedVar: 0.6, orbit: 120, grav: -760, blend: "alpha", c0: "#a89c8c", c1: "#6a6056", fout: 0.2 },
    { name: "Air pushed on the ground", tex: "tex:g3GroundWind", dis: "tex:fromCenter", delay: 0.04, life: 0.8, size: 560, s0: 0.35, s1: 1, spin: 150, pz: 3, ...G, blend: "alpha", c0: "#e4f0f4", c1: "#94aeb8", alpha: 0.75, d1: 1, dfrom: 0.15, dtail: 0, dsoft: 0.35, fout: 0.3 },
    { name: "Dark ground", tex: "tex:softGlow", life: 1.3, size: 560, pz: 1, ...G, blend: "alpha", c0: "#04080a", c1: "#04080a", alpha: 0.9, fin: 0.08, fout: 0.5 },
    { name: "Pale light on the ground", tex: "tex:softGlow", life: 0.8, size: 620, pz: 2, ...G, bright: 0.35, c0: "#a8d8e8", c1: "#5a8ca0", fin: 0.05, fout: 0.7 } ] };

  /* ======== 3. geyser circle ======== */
  // golden low wall: a hard line at the foot, uneven light above
  tex("g3GoldWall", "Low wall of gold light (tiles in U)", n => { const y = xy(n, "y"), a = nz(n, 1, 5, { oct: 2 }, 5, 1), b = nz(n, 1, 9, { oct: 2 }, 18, 1), h = add(n, mul(n, remap(n, a, 0.35, 0.75), 0.6), mul(n, remap(n, b, 0.4, 0.8), 0.35)); n("output", MASK(FLAT), { value: add(n, remap(n, y, 0.09, 0.03, { o1: 0.8 }), mul(n, remap(n, y, 0.9, 0.03, { curve: "in", pow: 2.2 }), add(n, k(n, 0.22), mul(n, h, 1.1)))) }); }, WRAP);
  // teal water, turning strokes of white foam, darker holes. Colors inside
  tex("g3PoolPaint", "Turning pool (teal, strokes of white foam)", n => {
    const w = n("warp", { strength: 0.012, wscale: 5, evolve: 0, seed: 3 }), pol = n("polar", {}, { uv: w }), r = xy(n, "y", pol), V = (count, len, height, seed, tilt) => n("g3_veils", { count, len, height, lrand: 0.4, tilt, torn: 0.55, hairs: 3, soft: 0.004, seed }, { uv: pol }), a = V(7, 0.62, 0.11, 12, 0.16), b = V(12, 0.7, 0.05, 27, 0.16), c = V(12, 0.9, 0.24, 5, 0.12), m = n("shape", { shape: "circle", size: 0.485, soft: 0.006 }, { uv: w });
    n("output", COLOR([[0, "#063a48"], [0.3, "#0f6470"], [0.5, "#1f8a90"], [0.68, "#5ec4c0"], [0.8, "#e6faf6"], [1, "#ffffff"]], FLAT), { value: max(n, mul(n, [c, "tone"], 0.5), mul(n, b, 0.66), mul(n, a, remap(n, r, 0.1, 0.4, { o0: 0.5 })), remap(n, r, 0.93, 0.95)), alpha: m });
  });
  tex("g3GoldRing", "Ring of gold (hard line, short light outside)", n => { const r = n("shape", { shape: "ring", size: 0.46, thick: 0.007, soft: 0.003 }), d = abs(n, sub(n, inv(n, radial(n)), k(n, 0.92))); n("output", MASK(FLAT), { value: max(n, r, remap(n, d, 0.09, 0, { curve: "in", pow: 2.4, o1: 0.45 })) }); });
  // torn crown of foam: hard tongues, the foot eaten by round holes
  tex("g3FoamCrown", "Crown of foam (hard torn tongues, tiles in U)", n => {
    const uv = n("warp", { strength: 0.03, wscale: 6, evolve: 0, seed: 5 }), a = n("pt_tongues", { count: 24, height: 0.96, hrand: 0.7, width: 2.5, lean: 0.16, wave: 0.15, sharp: 1.1, seed: 4 }, { uv }), y = xy(n, "y"), base = remap(n, add(n, y, mul(n, half(n, nz(n, 4, 8, { oct: 2 }, 3, 1)), 0.3)), 0.17, 0.15), z = nz(n, 5, 13, { oct: 2 }, 3, 1), m = max(n, remap(n, a, 0.02, 0.06), base);
    n("output", COLOR([[0, "#8fc8cc"], [0.4, "#d4ecea"], [0.6, "#ffffff"], [1, "#ffffff"]], FLAT), { value: remap(n, add(n, a, mul(n, z, 0.6)), 0.25, 0.7), alpha: m });
  }, WRAP);
  // tall shards of teal water with a pale edge
  tex("g3WaterShards", "Shards of water (tall, teal, pale edge, tiles in U)", n => {
    const uv = n("warp", { strength: 0.02, wscale: 5, evolve: 0, seed: 9 }), a = n("pt_tongues", { count: 13, height: 0.98, hrand: 0.65, width: 1.25, lean: 0.12, wave: 0.12, sharp: 1.1, seed: 12 }, { uv }), y = xy(n, "y"); n("output", COLOR([[0, "#bdeee8"], [0.22, "#5cc0bc"], [0.3, "#1f8088"], [0.7, "#125a68"], [1, "#2a98a0"]], FLAT), { value: a, alpha: mul(n, remap(n, a, 0.02, 0.07), remap(n, y, 0.0, 0.05)) });
  }, WRAP);
  tex("g3GoldScrolls", "Golden scrolls on the ground (thin curls)", n => { const s = n("g3_scrolls", { cells: 4, size: 0.34, turns: 1.3, tail: 2.6, thick: 0.075, thorns: 0, tsize: 0, seed: 6 }), r = radial(n); n("output", MASK(FLAT), { value: mul(n, glow(n, s, 9, 0.5), mul(n, remap(n, r, 0, 0.2), remap(n, r, 0.95, 0.5))) }); });
  tex("g3DropBit", "Drop of foam (hard, uneven, one particle)", n => n("output", COLOR([[0, "#a8d8d8"], [0.5, "#ffffff"], [1, "#ffffff"]], FLAT), { value: remap(n, n("shape", { shape: "drop", size: 0.17, tip: 2.4, soft: 0.004, inner: 1, offY: -0.08 }), 0, 0.5), alpha: n("shape", { shape: "drop", size: 0.17, tip: 2.4, soft: 0.004, offY: -0.08 }, { uv: n("warp", { strength: 0.05, wscale: 4, evolve: 0, seed: 2 }) }) }));
  mesh("g3RingWall", "Low wall around a circle (2.4 m radius)", n => cyl(n, 240, 243, 40, { seg: 128, hseg: 4 }));
  mesh("g3CrownWall", "Crown around a circle (flared, 2.4 m radius)", n => n("mtaper", { axis: "Z", s0: 1, s1: 1.1, ease: "in" }, { mesh: cyl(n, 236, 236, 150, { seg: 128, hseg: 12 }) }));
  mesh("g3Fountain", "Fountain (three rings of water, 3.5 m)", n => all(n, [[168, 186, 210, 0], [108, 138, 290, 40], [46, 78, 350, 90]].map(([a, b, h, y]) => move(n, cyl(n, a, b, h, { seg: 96, hseg: 8 }), { yaw: y }))));
  mesh("g3ArcRunners", "Two crescents that run around a circle (flat)", n => all(n, [0, 180].map(a => sweep(n, arc(n, 238, a, a + 150), RIB, { align: "center", width: 30, segs: 96, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out" }))));
  // threads of gold that come down from the sky in an S
  mesh("g3SkyWhip", "Whip from the sky (three threads in S, 7 m)", n => all(n, [[0, 1, 13], [26, -1, 5], [-18, 1, 4]].map(([o, s, w]) => sweep(n, n("mcedit", { pts: [[0.02, -0.62], [-0.02 * s, -0.4], [0.1 * s, -0.14], [0.02 * s + o / 700, 0.12], [-0.13 * s + o / 500, 0.42], [-0.06 * s + o / 400, 0.72], [0.05, 1]].map(p => [p[0], p[1], 1]), mode: "smooth", size: 760, plane: "xy", uePlane: true, closed: false }), RIB, { up: "X", align: "center", width: w, segs: 96, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0.4, taperLen: 0.4, ease: "out" }))));
  const HIT = 1.25;
  FX.geysercircle = { name: "Geyser circle", dur: 3, cam: { yaw: 0, pitch: -17, dist: 900, tz: 110 }, layers: [
    { name: "Drops of foam", tex: "tex:g3DropBit", delay: HIT + 0.03, count: 70, life: 0.75, lifeVar: 0.35, size: 17, sizeVar: 0.6, s1: 0.3, ease: "in", pz: 30, shape: "ring", radius: 238, vel: "cone", cone: 40, speed: 430, speedVar: 0.5, grav: -950, align: "vel", blend: "alpha", fout: 0.05 },
    { name: "Crown of foam", mesh: "mesh:g3CrownWall", tex: "tex:g3FoamCrown", dis: "tex:g3TearMap", delay: HIT, life: 0.5, s0: 0.96, s1: 1.04, pz: -2, tileU: 2, blend: "alpha", d1: 1, dfrom: 0.2, dax: "b", dtail: 0.55, dtu: 3, ...HARD, dsoft: 0.04 },
    { name: "Gold flash of the wall", mesh: "mesh:g3CrownWall", tex: "tex:g3GoldWall", delay: HIT - 0.02, life: 0.22, s0: 1, s1: 1.03, tileU: 2, bright: 2.2, c0: "#ffc05a", c1: "#ff7a1a", fout: 0.7 },
    { name: "Balls of gold", tex: "tex:softGlow", delay: HIT, count: 20, life: 0.95, lifeVar: 0.4, size: 34, sizeVar: 0.75, s0: 1, s1: 0.1, ease: "lin", pz: 40, shape: "disc", radius: 200, vel: "cone", cone: 50, speed: 330, speedVar: 0.6, drag: 1.6, turb: 14, bright: 3, c0: "#ffce6a", c1: "#ff5a10", fout: 0.2 },
    { name: "Shards of water", mesh: "mesh:g3Fountain", tex: "tex:g3WaterShards", dis: "tex:g3TearMap", delay: HIT, life: 0.62, s0: 0.55, s1: 1, blend: "alpha", tileU: 1, d1: 1, dfrom: 0.28, dax: "b", dtail: 0.5, dtu: 2, ...HARD, dsoft: 0.04 },
    { name: "Heart of the geyser", tex: "tex:softGlow", delay: HIT - 0.01, life: 0.16, size: 420, pz: 60, bright: 1.1, c0: "#ffd890", c1: "#ff8a30", fout: 0.7 },
    { name: "Violet mist", tex: "g3MistPuffs", dis: "tex:wispHoles", delay: HIT + 0.02, count: 16, life: 1.2, lifeVar: 0.3, size: 150, sizeVar: 0.35, s0: 0.5, s1: 1.3, pz: 90, shape: "disc", radius: 190, vel: "cone", cone: 40, speed: 130, speedVar: 0.5, drag: 1.5, blend: "alpha", c0: "#6a4a7e", c1: "#2c2040", alpha: 0.36, d1: 0.9, dfrom: 0, dsoft: 0.8, dtail: 0, fin: 0.1, fout: 0.5 },
    { name: "Whip from the sky", mesh: "mesh:g3SkyWhip", tex: "tex:g3Sliver", dis: "tex:g3TearMap", delay: 0.5, life: HIT - 0.5, pz: 330, blend: "add", bright: 0.8, c0: "#e07a2a", c1: "#ffb04a", d0: 1, d1: 0, dfrom: 0, dtail: 0.95, dsoft: 0.2, fout: 0 },
    { name: "Whip, the hit", mesh: "mesh:g3SkyWhip", tex: "tex:g3Sliver", delay: HIT - 0.02, life: 0.65, pz: 330, bright: 2, c0: "#ffb84a", c1: "#d8601a", s1: 1.02, fout: 0.75 },
    { name: "White arcs", mesh: "mesh:g3ArcRunners", tex: "tex:g3Gust", life: 0.55, s0: 0.75, s1: 1, spin: 420, pz: 7, blend: "alpha", c0: "#e8f8f8", c1: "#ffffff", fin: 0.15, fout: 0.3 },
    { name: "Gold wall, warning", mesh: "mesh:g3RingWall", tex: "tex:g3GoldWall", delay: 0.32, life: HIT - 0.32, s0: 1, s1: 1, tileU: 2, panX: 0.35, bright: 1.3, c0: "#c8641c", c1: "#ffb050", duo: true, c2: "#8a2c06", cmix: 1.4, fin: 0.35, fout: 0.06 },
    { name: "Gold ring on the ground", tex: "tex:g3GoldRing", delay: 0.28, life: HIT - 0.28, size: 524, pz: 6, ...G, bright: 1.2, c0: "#ff9a3a", c1: "#ffc060", fin: 0.3, fout: 0.08 },
    { name: "Foam and water, turning in", tex: "tex:g3PoolPaint", dis: "tex:fromCenter", delay: 0.8, life: 0.5, size: 496, spin: -160, pz: 5, ...G, blend: "alpha", d0: 1, d1: 0, dfrom: 0, dtail: 0, dsoft: 0.03, fout: 0 },
    { name: "Pool that breaks", tex: "tex:g3PoolPaint", dis: "tex:wetHoles", delay: 1.3, life: 0.6, size: 496, rot: -80, spin: -160, pz: 5, ...G, blend: "alpha", d1: 1, dfrom: 0.15, dtail: 0, dsoft: 0.05, fout: 0 },
    { name: "Gold scrolls", tex: "tex:g3GoldScrolls", dis: "tex:growOut", delay: HIT, life: 1.5, size: 720, s0: 0.9, s1: 1, pz: 4, ...G, bright: 1.1, c0: "#ffb45a", c1: "#d85a14", d0: 0, d1: 1, dfrom: 0.35, dtail: 0, dsoft: 0.3, fin: 0.06, fout: 0.25 },
    { name: "Gold light on the ground", tex: "tex:softGlow", delay: HIT - 0.02, life: 0.7, size: 860, pz: 3, ...G, bright: 0.7, c0: "#ffa040", c1: "#c04a10", fout: 0.9 },
    { name: "Warm light, warning", tex: "tex:softGlow", delay: 0.3, life: HIT - 0.3, size: 760, pz: 2, ...G, bright: 0.12, c0: "#c8601a", c1: "#ff9a40", fin: 0.4, fout: 0.05 },
    { name: "Wet ground", tex: "tex:g3WetStain", dis: "tex:wispHoles", life: 2.95, size: 580, pz: 1, ...G, blend: "alpha", c0: "#03090e", c1: "#03090e", alpha: 0.88, d1: 1, dfrom: 0.7, dtail: 0, dsoft: 0.4, fin: 0.06, fout: 0.1 } ] };
  tex("g3WetStain", "Wet stain (mask: round, soft torn border)", n => n("output", MASK(FLAT), { value: remap(n, add(n, radial(n), mul(n, half(n, nz(n, 6, 4)), 0.35)), 0.04, 0.3) }));

  /* ======== 4. metal thorns ======== */
  // liquid metal seen by MatCap: dark belly, one hard white reflection, a violet border
  tex("g3Chrome", "Liquid metal (white reflections, violet border, for MatCap)", n => {
    const uv = n("warp", { strength: 0.05, wscale: 3, evolve: 0, seed: 7 }), y = xy(n, "y", uv), x = xy(n, "x", uv), v = add(n, mul(n, y, 0.78), mul(n, inv(n, x), 0.22)), g = radial(n), a = remap(n, v, 0, 1, { curve: "lin" }), rim = remap(n, g, 0.13, 0);
    n("output", COLOR([[0, "#5a48d8"], [0.12, "#2c2a4a"], [0.3, "#34363e"], [0.46, "#6e727c"], [0.55, "#b4b8c2"], [0.6, "#ffffff"], [0.7, "#e8ebf2"], [0.74, "#8a8e9a"], [0.84, "#5a5e6a"], [0.94, "#c8ccd8"], [1, "#f4f6ff"]], FLAT), { value: mul(n, a, inv(n, rim)), alpha: k(n, 1) });
  });
  // brambles seen from above: gray metal, a bright outline on the lit side
  tex("g3Brambles", "Brambles of metal on the ground (curls, thorns, seamless)", n => {
    const s = n("g3_scrolls", { cells: 3, size: 0.5, turns: 0.9, tail: 3.4, thick: 0.24, thorns: 5, tsize: 1.9, seed: 11 }), s2 = n("g3_scrolls", { cells: 5, size: 0.42, turns: 0.7, tail: 3.4, thick: 0.17, thorns: 4, tsize: 2.1, seed: 23 }), d = max(n, [s, "depth"], mul(n, [s2, "depth"], 0.8)), m = max(n, s, s2), z = nz(n, 4, 6);
    n("output", COLOR([[0, "#6a5cff"], [0.18, "#d8d4ff"], [0.3, "#ffffff"], [0.42, "#7c7e8a"], [0.7, "#4a4c56"], [0.9, "#a8acb8"], [1, "#e8eaf4"]], FLAT), { value: add(n, mul(n, d, 0.8), mul(n, half(n, z), 0.25)), alpha: m });
  }, WRAP);
  tex("g3BrambleGlow", "Light around the brambles (same drawing, seamless)", n => { const s = n("g3_scrolls", { cells: 3, size: 0.5, turns: 0.9, tail: 3.4, thick: 0.24, thorns: 5, tsize: 1.9, seed: 11 }), s2 = n("g3_scrolls", { cells: 5, size: 0.42, turns: 0.7, tail: 3.4, thick: 0.17, thorns: 4, tsize: 2.1, seed: 23 }), e = max(n, remap(n, [s, "depth"], 0.02, 0.3, { curve: "bump" }), mul(n, remap(n, [s2, "depth"], 0.02, 0.3, { curve: "bump" }), 0.7)); n("output", MASK(FLAT), { value: glow(n, e, 12, 0.7) }); }, WRAP);
  tex("g3DiscTorn", "Disc with a torn border (mask, for a field on the ground)", n => n("output", MASK(FLAT), { value: remap(n, add(n, radial(n), mul(n, half(n, nz(n, 5, 14)), 0.4)), 0.06, 0.16) }));
  tex("g3ThornCrown", "Crown of gold thorns (ring with bent spikes)", n => { const a = n("lt_rays", { count: 11, inner: 0.3, len: 0.17, width: 0.6, alt: 0.7, lrand: 0.4, bend: 1.6, soft: 0.003, seed: 3 }), r = n("shape", { shape: "ring", size: 0.3, thick: 0.028, soft: 0.004 }); n("output", COLOR([[0, "#ff8a10"], [0.5, "#ffb81e"], [1, "#fff080"]], FLAT), { value: max(n, mul(n, r, 0.45), remap(n, [a, "along"], 0, 1, { curve: "lin", o0: 0.4 })), alpha: max(n, a, r) }); });
  // a thorn: a bent tube that ends in a point. Angle on the ground, distance, height, radius, how much it bends outside
  const thorn = (n, a, d, h, r, b) => move(n, sweep(n, n("mcedit", { pts: [[0, 0], [0.03 * b, 0.32], [0.16 * b, 0.62], [0.46 * b, 0.95]].map(p => [p[0] * h / 500, p[1] * h / 500, 1]), mode: "smooth", size: 1000, plane: "yz", uePlane: true, closed: false }), { profile: "tube", facing: "follow", up: "Y" }, { radius: r, segs: 32, sides: 10, shape: "ramp", wStart: 1, wEnd: 0.01, ease: "lin", useCW: false }), { ux: d * Math.cos(a * D2R), uy: d * Math.sin(a * D2R), uz: -8, yaw: a });
  mesh("g3ThornsIn", "Metal thorns, center (tall, bent outside)", n => all(n, [[0, 10, 260, 20, 0.35], [30, 50, 130, 13, 1.1], [68, 44, 205, 16, 0.75], [118, 60, 120, 12, 1.2], [150, 48, 225, 17, 0.6], [204, 58, 140, 13, 1.1], [236, 46, 190, 15, 0.8], [286, 62, 125, 12, 1.2], [322, 48, 215, 16, 0.65]].map(t => thorn(n, ...t))));
  mesh("g3ThornsOut", "Metal thorns, field (two rings, bent)", n => all(n, Array.from({ length: 15 }, (_, i) => { const o = i % 2, a = i * 24 + (i * 7) % 5 * 4; return thorn(n, a, o ? 128 + (i * 5) % 4 * 11 : 205 + (i * 3) % 5 * 13, o ? 112 + (i * 5) % 3 * 24 : 78 + (i * 7) % 4 * 15, o ? 11 : 9, 1 + (i % 3) * 0.35); })));
  // brambles with volume: tubes that leave the center on the ground and end in a curl. U goes from the tip to the center: a Dissolve from the start makes them grow
  const curl = (n, a, s, L, r, z) => { const P = [[0, 0, 0.3]]; let x = 0, y = 0, d = 0; for (let i = 1; i <= 15; i++) { d += s * (i < 5 ? 5 : i < 9 ? -13 : -34 - (i - 9) * 5); const l = L * (i < 9 ? 0.1 : 0.062); x += Math.cos(d * D2R) * l; y += Math.sin(d * D2R) * l; P.push([y / 400, x / 400, 1]); } return move(n, sweep(n, n("mcedit", { pts: P.reverse(), mode: "smooth", size: 800, plane: "xz", uePlane: true, closed: false, res: 6 }), { profile: "tube", facing: "fixed", up: "Z" }, { radius: r, segs: 96, sides: 10, shape: "ramp", wStart: 0.06, wEnd: 1, ease: "lin", useCW: false }), { uz: z, yaw: a }); };
  mesh("g3Vines", "Metal brambles (tubes on the ground, curled tips)", n => all(n, [[8, 1, 330, 9, 4], [58, -1, 270, 8, 5], [104, 1, 345, 9, 4], [152, -1, 290, 8, 6], [205, 1, 320, 9, 4], [252, -1, 340, 9, 5], [301, 1, 280, 8, 5], [338, -1, 300, 8, 6]].map(v => curl(n, ...v))));
  // sheets of metal thrown outside like petals
  mesh("g3Petals", "Petals of metal (six curved sheets, thrown outside)", n => all(n, [[10, 120, 60], [72, 95, 46], [130, 125, 56], [188, 100, 48], [246, 118, 60], [306, 98, 44]].map(([a, h, w], i) => move(n, sweep(n, n("mcedit", { pts: [[0, 0], [0.12, 0.2], [0.3, 0.34], [0.52, 0.36], [0.72, 0.26]].map(p => [p[0] * h / 60, p[1] * h / 60, 1]), mode: "smooth", size: 240, plane: "yz", uePlane: true, closed: false }), RIB, { up: "Y", roll: 90, align: "center", width: w, segs: 32, wsegs: 4, shape: "taper", wStart: 0.1, wEnd: 0, taperLen: 0.5, ease: "lin" }), { yaw: a, uz: 10, roll: i % 2 ? 14 : -12 }))));
  const M = { tex: "tex:g3Chrome", cap: true, face1: true, blend: "alpha" }, UP = 0.34, END = 2.38;
  FX.thornfield = { name: "Field of metal thorns", dur: 3, cam: { yaw: 20, pitch: -27, dist: 860, tz: 55 }, layers: [
    { name: "Ball of metal", tex: "tex:g3MetalBall", life: UP + 0.03, size: 105, s0: 0.35, s1: 1, ease: "pop", pz: 105, spin: 40, blend: "alpha", fout: 0 },
    { name: "Crown of gold thorns", tex: "tex:g3ThornCrown", delay: 0.04, life: 0.36, size: 270, s0: 0.45, s1: 1.05, pz: 105, spin: 160, blend: "alpha", bright: 1.2, fin: 0.05, fout: 0.45 },
    { name: "Flash of the hit", tex: "tex:thinStar", delay: UP, life: 0.12, size: 620, pz: 80, bright: 1.6, c0: "#ffffff", c1: "#ffc040", fout: 0.6 },
    { name: "Gold cuts", mesh: "mesh:g3GustRing", tex: "tex:g3Hairs", delay: UP, life: 0.32, mscale: 1.5, s0: 0.25, s1: 1.3, pz: 14, spin: 200, blend: "add", bright: 1.6, c0: "#ffd84a", c1: "#ff9a1a", fout: 0.5 },
    { name: "Petals of metal", mesh: "mesh:g3Petals", ...M, face1: false, dis: "tex:wetHoles", delay: UP - 0.02, life: 0.38, mscale: 1.5, s0: 0.3, s1: 1.25, spin: 60, d1: 1, dfrom: 0.35, dtail: 0, dsoft: 0.05, fout: 0 },
    { name: "Thorns, center", mesh: "mesh:g3ThornsIn", ...M, delay: UP + 0.04, life: END - UP + 0.16, s0: 0.05, s1: 1, ease: "pop", dis: "tex:wetHoles", d1: 1, dfrom: 0.88, dtail: 0, dsoft: 0.08, edge: 4, ce: "#ff5a7a", fout: 0 },
    { name: "Thorns, field", mesh: "mesh:g3ThornsOut", ...M, delay: UP + 0.14, life: END - UP + 0.06, s0: 0.3, s1: 1, ease: "pop", dis: "tex:wetHoles", d1: 1, dfrom: 0.88, dtail: 0, dsoft: 0.08, edge: 4, ce: "#ff5a7a", fout: 0 },
    { name: "Brambles, growing", mesh: "mesh:g3Vines", ...M, delay: UP, life: 0.45, dis: "tex:plainWhite", d0: 1, d1: 0, dfrom: 0, dtail: 1, dsoft: 0.04, fout: 0 },
    { name: "Brambles", mesh: "mesh:g3Vines", ...M, delay: UP + 0.45, life: END - UP - 0.25, dis: "tex:wetHoles", d1: 1, dfrom: 0.88, dtail: 0, dsoft: 0.08, edge: 4, ce: "#ff5a7a", fout: 0 },
    { name: "Last flash, red", tex: "tex:g3BrambleGlow", msk: "tex:g3DiscTorn", delay: END - 0.03, life: 0.3, size: 700, pz: 8, ...G, bright: 4, c0: "#ff8a8e", c1: "#ff2a5a", fout: 0.7 },
    { name: "Red light", tex: "tex:softGlow", delay: END - 0.03, life: 0.28, size: 760, pz: 7, ...G, bright: 0.4, c0: "#ff4a5a", c1: "#c01030", fout: 0.8 },
    { name: "Violet light that charges", tex: "tex:g3BrambleGlow", msk: "tex:g3DiscTorn", delay: UP + 0.5, life: END - UP - 0.5, size: 700, pz: 6, ...G, bright: 3, c0: "#2a1c9a", c1: "#8a6cff", s0: 1, fin: 0.7, fout: 0.03 },
    { name: "Brambles on the ground", tex: "tex:g3Brambles", msk: "tex:g3DiscTorn", dis: "tex:growOut", delay: UP + 0.02, life: 0.45, size: 700, s0: 1, pz: 4, ...G, blend: "alpha", bright: 0.85, d0: 1, d1: 0, dfrom: 0, dtail: 0, dsoft: 0.08, fout: 0 },
    { name: "Brambles on the ground, hold", tex: "tex:g3Brambles", msk: "tex:g3DiscTorn", dis: "tex:wetHoles", delay: UP + 0.47, life: 1.66, size: 700, s0: 1, pz: 4, ...G, blend: "alpha", bright: 0.85, d1: 1, dfrom: 0.92, dtail: 0, dsoft: 0.08, fout: 0 },
    { name: "Drops of metal", tex: "tex:g3MetalBall", delay: UP, count: 30, life: 0.65, lifeVar: 0.35, size: 15, sizeVar: 0.6, stretch: 1.5, s1: 0.3, ease: "in", pz: 50, vel: "cone", cone: 150, speed: 640, speedVar: 0.5, grav: -1300, align: "vel", blend: "alpha", fout: 0 },
    { name: "Scraps of metal", tex: "tex:sparkStreak", delay: END, count: 40, life: 0.5, lifeVar: 0.4, size: 5, stretch: 8, s1: 0.2, pz: 30, shape: "disc", radius: 230, vel: "cone", cone: 60, speed: 300, speedVar: 0.6, grav: -500, align: "vel", bright: 5, c0: "#ffd0d8", c1: "#8a5cff" },
    { name: "Dark ground", tex: "tex:g3WetStain", dis: "tex:wispHoles", delay: UP - 0.04, life: 2.65, size: 800, s0: 0.3, s1: 1, ease: "pop", pz: 1, ...G, blend: "alpha", c0: "#07060e", c1: "#07060e", alpha: 0.9, d1: 1, dfrom: 0.75, dtail: 0, dsoft: 0.4, fout: 0.1 },
    { name: "Shadow of the ball", tex: "tex:softGlow", life: 0.4, size: 220, pz: 2, ...G, blend: "alpha", c0: "#000000", c1: "#000000", alpha: 0.8, fin: 0.3, fout: 0.2 }
  ] };
  tex("g3MetalBall", "Ball of liquid metal (one particle)", n => { const uv = n("warp", { strength: 0.07, wscale: 3, evolve: 0, seed: 12 }), c = n("shape", { shape: "circle", size: 0.42, soft: 0.004 }, { uv: n("warp", { strength: 0.025, wscale: 3, evolve: 0, seed: 5 }) }), y = xy(n, "y", uv), x = xy(n, "x", uv), z = nz(n, 2, 9, { oct: 2 }), v = add(n, add(n, mul(n, y, 0.72), mul(n, inv(n, x), 0.2)), mul(n, half(n, z), 0.35)); n("output", COLOR([[0, "#3a3466"], [0.2, "#2e3038"], [0.4, "#6a6e78"], [0.55, "#b8bcc6"], [0.6, "#ffffff"], [0.72, "#eceef4"], [0.76, "#8a8e9a"], [0.88, "#5e626e"], [1, "#d8dce6"]], FLAT), { value: v, alpha: c }); });

  /* ======== 5. spirit bird ======== */
  // a feather: hard outline, a pale quill, cut barbs. Root at U = 0, tip at U = 1
  tex("g3Feather", "Feather of light (pale quill, cut barbs, along U)", n => {
    const x = xy(n, "x"), q = mid(n), w = mul(n, remap(n, x, 0, 0.3, { curve: "smooth", o0: 0.3 }), remap(n, x, 1, 0.55, { curve: "out", pow: 1.6 })), cut = remap(n, n("frac", {}, { x: add(n, n("mul", { in_b: 5 }, { a: x }), mul(n, q, -0.9)) }), 0.9, 1, { o1: 0.35 }), m = remap(n, sub(n, sub(n, w, q), mul(n, cut, q)), 0, 0.03), quill = remap(n, q, 0.16, 0.08), ed = remap(n, sub(n, w, q), 0.16, 0.05);
    n("output", COLOR([[0, "#0c8a3c"], [0.35, "#1fce5c"], [0.6, "#5cf28a"], [0.8, "#c8ffb0"], [1, "#fbffd8"]], FLAT), { value: max(n, add(n, k(n, 0.22), mul(n, x, 0.3)), quill, mul(n, ed, 0.72)), alpha: m });
  });
  tex("g3BirdSkin", "Body of a spirit (green light, for MatCap)", n => { const y = xy(n, "y"), g = radial(n), z = nz(n, 3, 4, { kind: "ridged" }); n("output", COLOR([[0, "#0a7a38"], [0.4, "#22cc5e"], [0.7, "#8affa0"], [1, "#f4ffd0"]], FLAT), { value: add(n, add(n, mul(n, y, 0.45), remap(n, g, 0.4, 0.05, { o1: 0.45 })), mul(n, half(n, z), 0.3)), alpha: k(n, 1) }); });
  tex("g3TailSilk", "Tail of the bird (green veil, cream lines, along U)", n => {
    const x = xy(n, "x"), q = mid(n), y = xy(n, "y"), fr = abs(n, half(n, n("frac", {}, { x: n("mul", { in_b: 5 }, { a: y }) }))), len = add(n, k(n, 0.62), mul(n, nz(n, 1, 6, { oct: 1 }, 1, 6), 0.5)), line = mul(n, remap(n, add(n, fr, mul(n, x, 0.25)), 0.2, 0.17), remap(n, sub(n, len, x), 0, 0.02)), side = remap(n, q, 1, 0.94), body = mul(n, remap(n, x, 0.9, 0.1, { curve: "in", pow: 1.2 }), side);
    n("output", COLOR([[0, "#0f8a40"], [0.5, "#38dc6e"], [0.75, "#a8f49a"], [1, "#fff4b0"]], FLAT), { value: max(n, line, k(n, 0.35)), alpha: max(n, mul(n, line, side), mul(n, body, 0.65)) });
  });
  const G5 = [[0, "#0a7034"], [0.4, "#1fc858"], [0.75, "#8affa0"], [1, "#f0ffd8"]];
  tex("g3GreenSwoosh", "Swoosh of green light (hard outer edge, along U)", n => { const u = xy(n, "x"), e = xy(n, "y"), w = remap(n, u, 0, 1, { curve: "bump" }), i = n("div", {}, { a: inv(n, e), b: max(n, w, k(n, 0.01)) }), z = nz(n, 1, 8, { oct: 3, warp: 0.15 }, 1, 7), m = remap(n, add(n, i, mul(n, half(n, z), 0.6)), 1, 0.75), line = remap(n, i, 0.25, 0.12); n("output", COLOR(G5, FLAT), { value: max(n, line, mul(n, remap(n, i, 1, 0), 0.75)), alpha: mul(n, mul(n, m, remap(n, w, 0.03, 0.25)), add(n, k(n, 0.45), mul(n, line, 0.55))) }); });
  const plume = (n, L, w, p) => move(n, sweep(n, n("mcline", { ux0: 0, uy0: 0, uz0: 0, ux1: 0, uy1: L, uz1: 0, n: 2 }), RIB, { align: "center", width: w, segs: 10, wsegs: 2, shape: "const" }), p);
  // a wing: arm feathers, then long hand feathers that open like a fan. s = 1 right (+Y), -1 left
  const wing = (n, s) => move(n, all(n, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const y = 6 + i * 11, a = 78 - i * 9.5, L = 44 + i * 7.5; return plume(n, L, 17 + (i > 4 ? 2 : 0), { uy: y, ux: -2 + 9 * Math.sin(i / 8 * 3), uz: i * 1.1, yaw: a, roll: -4 }); }).concat([0, 1, 2, 3, 4].map(i => plume(n, 30 + i * 5, 15, { uy: 6 + i * 19, ux: 5 + 9 * Math.sin(i / 4 * 3), uz: 3 + i * 2, yaw: 62 - i * 11, roll: -4 })))), { usy: s });
  mesh("g3WingRight", "Wing of a bird, right (feathers in a fan)", n => wing(n, 1)); mesh("g3WingLeft", "Wing of a bird, left (feathers in a fan)", n => wing(n, -1));
  // body, head and beak along +X, short tail
  mesh("g3BirdBody", "Body of a bird (head, beak, along +X)", n => { const S = (r, h, x, z, pt, sd) => gem(n, pt, r, h, sd || 8, 0, { ux: x, uz: z, pitch: -90, usy: 1 }); return all(n, [S(12, 84, -44, 0, [[0, 0], [0.55, 0.22], [1, 0.6], [0.7, 0.86], [0, 1]]), S(8.5, 24, 28, 6, [[0, 0], [1, 0.4], [0.75, 0.78], [0, 1]]), S(4, 17, 46, 5, [[0, 0], [1, 0.12], [0, 1]], 4)]); });
  mesh("g3BirdTail", "Long tail of a bird (veil that opens, behind X = 0)", n => { const S = (z, w, r) => sweep(n, n("mcedit", { pts: [[-0.1, 0], [-0.4, -0.035 + z], [-0.75, 0.03 + z * 2], [-1, -0.03 + z * 3]].map(p => [p[0], p[1], 1]), mode: "smooth", size: 420, plane: "yz", uePlane: true, closed: false }), RIB, { up: "Z", align: "center", width: w, segs: 48, wsegs: 6, shape: "ramp", wStart: 0.12, wEnd: 1, ease: "out", roll: r }); return merge(n, S(0.02, 74, 30), S(-0.02, 74, -30)); });
  mesh("g3BirdThreads", "Two threads behind the wings (6 m, thin tail)", n => merge(n, ...[1, -1].map(s => sweep(n, n("mcedit", { pts: [[s * 0.2, 0], [s * 0.22, -0.3], [s * 0.15, -0.6], [s * 0.24, -1]].map(p => [p[0], p[1], 1]), mode: "smooth", size: 520, plane: "xz", uePlane: true, closed: false }), RIB, { align: "center", width: 6, segs: 64, wsegs: 1, shape: "ramp", wStart: 1, wEnd: 0.2, ease: "lin", roll: 40 }))));
  mesh("g3BirdSwoosh", "Two arcs of light around a take-off", n => all(n, [[120, -120, 60, 28], [92, 70, 235, -34]].map(([r, a, b, roll]) => move(n, sweep(n, arc(n, r, a, b, { plane: "xy" }), RIB, { up: "X", align: "left", width: 42, segs: 72, wsegs: 4, shape: "const" }), { roll, yaw: roll }))));
  book("g3TornRing", "Torn ring that opens (flat, hard cut)", { cols: 4, rows: 4, cell: 384, fps: 30 }, n => { const z = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 3, warp: 0.7, evolve: 0, seed: 9 }), a = n("pt_puffring", { r0: 0.12, r1: 0.42, thick: 0.17, rough: 0.34, tear: 0.6 }, { noise: z }); n("output", MASK(FLAT), { value: remap(n, a, 0.3, 0.36) }); });
  tex("g3Petal", "Petal (bent, two tones, one particle)", n => { const x = xy(n, "x"), y = xy(n, "y", n("warp", { strength: 0.06, wscale: 2, evolve: 0, seed: 3 })), w = mul(n, remap(n, x, 0.08, 0.5), remap(n, x, 0.94, 0.6)), d = half(n, y), m = remap(n, sub(n, mul(n, w, 0.27), abs(n, d)), 0, 0.012); n("output", COLOR([[0, "#b8b8b8"], [1, "#ffffff"]], FLAT), { value: remap(n, d, -0.02, 0.02), alpha: m }); });
  tex("g3FlashRays", "Flash of rays (cream heart, green ends)", n => { const A = (count, width, len, seed) => n("ax_rays", { count, width, wrand: 0.7, inner: 0, len, lrand: 0.45, taper: 0.9, soft: 0.5, flick: 0, seed }), r = radial(n), v = max(n, mul(n, A(30, 0.5, 0.49, 6), remap(n, r, 0, 0.8)), mul(n, A(52, 0.45, 0.34, 11), 0.6), remap(n, r, 0.76, 1, { curve: "in", pow: 1.6 })); n("output", COLOR([[0, "#04301a"], [0.3, "#1c8a4a"], [0.6, "#8ae87a"], [0.85, "#fff6b8"], [1, "#fffff0"]], FLAT), { value: v, alpha: remap(n, v, 0.02, 0.4) }); });
  const V0 = 560, X0 = -270, TB = 1.12, X1 = X0 + V0 * (TB - 0.16), FLY = { px: X0, pz: 175, vel: "conex", cone: 0, speed: V0, speedVar: 0, s0: 0.55, s1: 1, ease: "pop", mscale: 1.25 }, A5 = { blend: "alpha", fout: 0 };
  const half5 = (TB - 0.16) / 2, WG = (nm, side, t, r0, sp) => ({ name: nm, mesh: "mesh:g3Wing" + side, tex: "tex:g3Feather", ...FLY, ...A5, delay: 0.16 + t * half5, life: half5, px: X0 + t * V0 * half5, s0: t ? 1 : 0.4, roll: r0, spin: sp / half5, spax: "x", bright: 1.1 });
  FX.spiritbird = { name: "Spirit bird", dur: 2.1, cam: { yaw: -52, pitch: -17, dist: 740, tz: 140 }, layers: [
    { name: "Star of the flash", tex: "tex:thinStar", delay: TB, life: 0.42, size: 640, s0: 0.7, s1: 1, ease: "pop", px: X1, pz: 175, bright: 1.6, c0: "#fffff0", c1: "#ffd08a", fout: 0.7 },
    { name: "White heart", tex: "tex:softGlow", delay: TB, life: 0.3, size: 190, s0: 1, s1: 0.6, px: X1, pz: 175, bright: 1.6, c0: "#fff8d8", c1: "#ff5a6a", fout: 0.6 },
    { name: "Petals", tex: "tex:g3Petal", delay: TB, count: 34, life: 0.9, lifeVar: 0.35, size: 24, sizeVar: 0.4, s1: 0.5, px: X1, pz: 175, vel: "radial", flat: 0, speed: 430, speedVar: 0.5, drag: 3, grav: -110, turb: 12, rotRand: true, spin: 280, ...A5, c0: "#ffc4d0", c1: "#ff6a8a", fout: 0.1 },
    { name: "Torn ring, green", tex: "g3TornRing", delay: TB + 0.02, life: 0.6, size: 370, s0: 0.75, s1: 1, px: X1, pz: 175, step: true, ...A5, c0: "#2c9a5a", c1: "#1a6a3c", spin: 25 },
    { name: "Torn ring, red heart", tex: "g3TornRing", delay: TB, life: 0.42, size: 270, s0: 0.7, s1: 1, px: X1, pz: 175, rot: 140, step: true, ...A5, bright: 1.1, c0: "#ff5a6c", c1: "#c02848" },
    { name: "Rays of the flash", tex: "tex:g3FlashRays", delay: TB, life: 0.5, size: 600, s0: 0.6, s1: 1.05, ease: "pop", px: X1, pz: 175, spin: 18, bright: 0.8, fin: 0, fout: 0.95 },
    { name: "Red heart", tex: "tex:softDisc", delay: TB, life: 0.5, size: 400, s0: 0.5, s1: 1.05, px: X1, pz: 175, blend: "alpha", alpha: 0.85, c0: "#ff4658", c1: "#c81c44", fout: 0.8 },
    { name: "Heart that gets hot", tex: "tex:softGlow", delay: 0.6, life: TB - 0.6, size: 95, s0: 0.4, s1: 1.3, ease: "in", px: X0 + V0 * 0.44 + 12, pz: 176, vel: "conex", cone: 0, speed: V0, speedVar: 0, bright: 1.8, c0: "#ffa030", c1: "#ff8a20", fin: 0.3, fout: 0 },
    { name: "Body", mesh: "mesh:g3BirdBody", tex: "tex:g3BirdSkin", cap: true, face1: true, ...FLY, ...A5, delay: 0.16, life: TB - 0.16 },
    WG("Right wing, down", "Right", 0, -48, 76), WG("Left wing, down", "Left", 0, 48, -76), WG("Right wing, up", "Right", 1, 28, -72), WG("Left wing, up", "Left", 1, -28, 72),
    { name: "Long tail", mesh: "mesh:g3BirdTail", tex: "tex:g3TailSilk", ...FLY, ...A5, dst: "tex:perlin", dsU: 0.01, dsV: 0.05, dsX: -0.9, dsT: 0.6, delay: 0.16, life: TB - 0.16, px: X0 - 30, fin: 0.1 },
    { name: "Threads of light", mesh: "mesh:g3BirdThreads", tex: "tex:plainWhite", ...FLY, delay: 0.2, life: TB - 0.2, px: X0 + V0 * 0.04, bright: 1.5, c0: "#fff08a", c1: "#ffb04a", fin: 0.15, fout: 0.05 },
    { name: "Swoosh of the take-off", mesh: "mesh:g3BirdSwoosh", tex: "tex:g3GreenSwoosh", dis: "tex:g3TearMap", delay: 0.02, life: 0.5, s0: 0.5, s1: 1.25, px: X0 + 10, pz: 172, spin: 200, spax: "x", ...A5, d1: 1, dfrom: 0.4, dtail: 0.5, dsoft: 0.1 },
    { name: "Green burst of the start", tex: "tex:softGlow", life: 0.34, size: 230, px: X0, pz: 172, bright: 1.1, c0: "#8affa0", c1: "#1fc858", fin: 0.3, fout: 0.6 },
    { name: "Leaves of the start", tex: "tex:g3Petal", delay: 0.06, count: 20, life: 0.95, lifeVar: 0.3, size: 30, sizeVar: 0.45, px: X0 + 10, pz: 172, vel: "conex", cone: 170, speed: 330, speedVar: 0.5, drag: 2.2, grav: -140, turb: 16, rotRand: true, spin: 320, ...A5, c0: "#6aff9a", c1: "#2c7a34", fout: 0.15 },
    { name: "Leaves on the way", tex: "tex:g3Petal", spawn: "rate", rate: 20, emit: 0.85, delay: 0.24, emx: V0, life: 0.7, lifeVar: 0.3, size: 17, sizeVar: 0.4, px: X0 - 20, pz: 172, shape: "sphere", radius: 32, vel: "conex", cone: 90, speed: 130, grav: -160, rotRand: true, spin: 300, ...A5, c0: "#7affa0", c1: "#2ca04a", fout: 0.2 },
    { name: "Shadow of the bird", tex: "tex:softGlow", delay: 0.16, life: TB - 0.16, size: 170, stretch: 0.6, px: X0, pz: 1, vel: "conex", cone: 0, speed: V0, speedVar: 0, ...G, blend: "alpha", c0: "#000000", c1: "#000000", alpha: 0.85, fin: 0.1, fout: 0 },
    { name: "Green light on the ground", tex: "tex:softGlow", delay: 0.16, life: TB - 0.16, size: 330, px: X0, pz: 2, vel: "conex", cone: 0, speed: V0, speedVar: 0, ...G, bright: 0.35, c0: "#2cdc6a", c1: "#a8c84a", fin: 0.1, fout: 0 },
    { name: "Flash on the ground", tex: "tex:softGlow", delay: TB, life: 0.6, size: 700, px: X1, pz: 3, ...G, bright: 0.5, c0: "#d8f08a", c1: "#e02a50", fout: 0.85 } ] };

  /*NEXT*/
  Object.assign(AF.refEffects, FX);
})();
