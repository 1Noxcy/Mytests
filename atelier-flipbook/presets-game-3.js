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
    const a = veils(n, { soft: 0.1, count: 9, height: 0.34, len: 0.95, torn: 0.3 }), y = xy(n, "y"), v = add(n, mul(n, [a, "tone"], 0.36), mul(n, y, 0.5)); n("output", COLOR([[0, "#4f7488"], [0.35, "#5a8399"], [0.6, "#6891a6"], [1, "#94b8ca"]], FLAT), { value: v, alpha: k(n, 1) });
  }, WRAP);
  tex("g3MistShell", "First shell of a mist dome (pale bands, white lines, tiles in U)", n => {
    const a = veils(n, { count: 9, height: 0.3, len: 0.9, tilt: 0.16, torn: 0.3, seed: 9 }), l = veils(n, { count: 7, height: 0.055, len: 0.8, tilt: 0.16, torn: 0.2, hairs: 1, seed: 21 }); n("output", COLOR([[0, "#93aab8"], [0.35, "#b4c8d2"], [0.7, "#d6e8ee"], [1, "#f6ffff"]], FLAT), { value: max(n, mul(n, [a, "tone"], 0.7), l), alpha: k(n, 1) });
  }, WRAP);
  tex("g3MistVeil", "Torn veils (mask, tiles in U)", n => n("output", MASK(FLAT), { value: remap(n, veils(n, { count: 18, height: 0.2, len: 0.8, lrand: 0.4, torn: 0.6, hairs: 7, seed: 17 }), 0, 1, { o0: 0.45 }) }), WRAP);
  tex("g3MistHalo", "Halo behind a dome (soft border, one particle)", n => n("output", MASK(FLAT), { value: remap(n, radial(n), 0.02, 0.17, { curve: "smooth" }) }));
  tex("g3SkirtFog", "Low mist at the foot of a dome (soft top and foot, tiles in U)", n => { const y = xy(n, "y"), z = nz(n, 1, 7, { oct: 3, warp: 0.3 }, 5, 2), t = add(n, y, mul(n, half(n, z), 1.6)); n("output", MASK(FLAT), { value: mul(n, remap(n, t, 0.85, 0.1, { curve: "smooth" }), remap(n, y, 0, 0.35, { curve: "smooth" })) }); }, WRAP);
  mesh("g3MistSkirt", "Low skirt around a dome (flared, 1.2 m radius)", n => cyl(n, 113, 97, 30, { seg: 96, hseg: 6 }));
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
  FX.mistorb = { name: "Mist orb", dur: 3.1, cam: { yaw: -58, pitch: -13, dist: 760, tz: 112 }, layers: [
    { name: "Orb", tex: "tex:g3MistBall", life: 0.36, size: 52, s0: 0.5, s1: 1, ease: "pop", px: -270, pz: 135, vel: "conex", cone: 0, speed: 760, speedVar: 0, grav: -560, spin: 200, blend: "alpha", fout: 0 },
    { name: "Arms of wind", tex: "tex:g3WindArms", dis: "tex:dissolveWisps", life: 0.4, size: 260, s0: 0.55, s1: 1.15, px: -270, pz: 135, spin: -420, blend: "alpha", alpha: 0.95, d1: 0.9, dfrom: 0.25, dtail: 0, dsoft: 0.4, vel: "conex", cone: 0, speed: 260, speedVar: 0, fin: 0.1, fout: 0.1 },
    { name: "Shell of the hit", tex: "tex:g3MistRing", delay: 0.36, life: 0.17, size: 185, s0: 0.5, s1: 1, pz: 52, blend: "alpha", bright: 1.15, fout: 0 },
    { name: "Heart before the burst", tex: "tex:g3MistBall", delay: 0.5, life: 0.24, size: 110, s0: 1.25, s1: 0.55, ease: "in", pz: 45, spin: 260, blend: "alpha", fin: 0.15, fout: 0 },
    { name: "Puffs of the hit", tex: "g3MistPuffs", dis: "tex:wispHoles", delay: 0.47, count: 9, life: 0.3, lifeVar: 0.15, size: 72, sizeVar: 0.3, s0: 0.4, s1: 1.1, pz: 42, shape: "ring", radius: 40, vel: "radial", flat: 0.55, speed: 200, speedVar: 0.4, drag: 4, grav: 60, blend: "alpha", d1: 0.9, dfrom: 0.2, dsoft: 0.35, dtail: 0, fout: 0.3 },
    { name: "Thin arcs", mesh: "mesh:g3DomeArcs", tex: "tex:g3Sliver", dis: "tex:g3TearMap", delay: 0.86, life: 0.42, mscale: 1.95, s0: 0.85, s1: 1.15, spin: 70, blend: "alpha", c0: "#ffffff", c1: "#d8f0f8", d1: 1, dfrom: 0.25, dtail: 0.8, dsoft: 0.1, fout: 0.1 },
    { name: "Broken shell", ...SK, tex: "tex:g3MistShell", dis: "tex:g3TearMap", delay: 0.87, life: 0.4, mscale: 2.66, s0: 1, s1: 1.08, yaw: 40, spin: 70, c0: "#ffffff", c1: "#a8c4d2", alpha: 0.55, d0: 0.42, d1: 1, dfrom: 0, dtail: 0, dtv: 1.6, ...HARD, dsoft: 0.05 },
    { name: "First shell", ...SK, tex: "tex:g3MistShell", dis: "tex:g3TearMap", delay: 0.66, life: 0.27, mscale: 2.64, s0: 0.16, s1: 1, ease: "out", spin: 90, d1: 0.5, dfrom: 0.72, dtail: 0, dtv: 1.6, ...HARD, c1: "#d4e2e8", rim: true, rpow: 4, rhard: 0.4, rmin: 1, cr: "#f4ffff" },
    { name: "White border", ...SK, tex: "tex:plainWhite", dis: "tex:g3TearMap", delay: 0.88, life: 2.16, mscale: 1.905, s0: 0.96, s1: 1, c0: "#e6f6ff", c1: "#e6f6ff", alpha: 0.85, d1: 1, dfrom: 0.82, dtail: 0, ...HARD, rim: true, rpow: 4, rhard: 0, rmin: 0, cr: "#e6f6ff", fin: 0.03 },
    { name: "Torn veils", ...SK, tex: "tex:g3MistVeil", dis: "tex:g3TearMap", delay: 0.88, life: 2.16, mscale: 1.9, s0: 0.96, s1: 1, tileU: 2, panX: 0.16, c0: "#a8c8de", c1: "#a8c8de", d1: 1, dfrom: 0.82, dtail: 0, ...HARD, rim: true, rpow: 1.25, rhard: 0.42, rmin: 0.06, cr: "#a8cae0", fin: 0.03 },
    { name: "Dome", ...SK, tex: "tex:g3MistSkin", dis: "tex:g3TearMap", delay: 0.85, life: 2.21, mscale: 1.88, s0: 0.94, s1: 1, tileU: 2, panX: 0.09, d1: 1, dfrom: 0.82, dtail: 0, ...HARD, edge: 0.5, ce: "#ffffff" },
    { name: "Skirt of mist", mesh: "mesh:g3MistSkirt", face1: true, blend: "alpha", tex: "tex:g3SkirtFog", delay: 0.86, life: 1.95, mscale: 1.8, s0: 0.8, s1: 1.04, ease: "pop", tileU: 1, panX: 0.22, c0: "#a4c8dc", c1: "#a4c8dc", alpha: 0.75, fin: 0.05, fout: 0.14 },
    { name: "Halo", tex: "tex:g3MistHalo", delay: 0.88, life: 1.86, size: 424, s0: 0.92, s1: 1, ease: "pop", pz: 71, blend: "alpha", c0: "#a8cce0", c1: "#a8cce0", alpha: 0.6, fin: 0.04, fout: 0.12 },
    { name: "Shadow of the dome", tex: "tex:softGlow", delay: 0.72, life: 2.4, size: 620, s0: 0.3, s1: 1, ease: "pop", pz: 1, ...G, blend: "alpha", c0: "#03080c", c1: "#03080c", alpha: 0.9, fout: 0.12 },
    { name: "Pale light on the ground", tex: "tex:softGlow", delay: 0.36, life: 2.7, size: 760, s0: 0.4, s1: 1, ease: "pop", pz: 2, ...G, bright: 0.3, c0: "#8ac0dc", c1: "#8ac0dc", fin: 0.04, fout: 0.15 } ] };

  /* ======== 2. wind lift ======== */
  // a stroke of wind along U: thin tail, torn into hairs, soft head at U = 1. Pale gray, for a Translucent layer
  tex("g3Gust", "Gust (dry stroke of wind, hairs along U)", n => {
    const u = xy(n, "x"), a = nz(n, 1, 6, { oct: 3, warp: 0.12 }, 1, 16), b = nz(n, 1, 19, { oct: 2, warp: 0.1 }, 1, 4), w = mul(n, remap(n, u, 0, 0.8, { curve: "smooth" }), remap(n, u, 1, 0.84)), q = mid(n), d = sub(n, w, q), h = add(n, mul(n, half(n, a), 1.5), mul(n, half(n, b), 1.7)), m = remap(n, add(n, d, h), 0.06, 0.55), c = nz(n, 1, 44, { oct: 2, warp: 0.1 }, 1, 7), s = remap(n, add(n, mul(n, a, 0.45), add(n, mul(n, b, 0.3), mul(n, c, 0.45))), 0.42, 0.72);
    n("output", COLOR([[0, "#6a828e"], [0.5, "#a4bac4"], [0.85, "#dcebf0"], [1, "#ffffff"]], FLAT), { value: add(n, mul(n, s, 0.6), mul(n, w, 0.45)), alpha: mul(n, mul(n, m, remap(n, w, 0.02, 0.3)), add(n, k(n, 0.12), mul(n, s, 0.8))) });
  });
  tex("g3GroundWind", "Air pushed on the ground (turning strokes, torn)", n => {
    const uv = n("ax_twirl", { rad: 0.6, in_amt: 0.35 }), s = n("ax_streak", { dir: "around", count: 14, stretch: 2, speed: 0, wob: 0.2, thin: 0.45, seed: 4 }, { uv }), r = radial(n); n("output", MASK(FLAT), { value: mul(n, mul(n, remap(n, s, 0.1, 0.6), remap(n, r, 0, 0.25)), remap(n, r, 0.75, 0.4)) });
  });
  // a soft breath of wind along U: wide and dense near the head (U = 1), its tail opens into a few hairs. Every border is a gradient
  tex("g3Breeze", "Breath of wind (soft, streaks, tail in hairs, along U)", n => {
    const u = xy(n, "x"), bend = mul(n, half(n, nz(n, 1, 31, { oct: 1, warp: 0 }, 1, 1)), 0.3), y = add(n, xy(n, "y"), bend), q = mul(n, abs(n, half(n, y)), 2), w = mul(n, remap(n, u, 0, 0.62, { curve: "smooth", o0: 0.25, o1: 1 }), remap(n, u, 1, 0.62, { curve: "smooth" })), body = remap(n, sub(n, w, q), 0, 0.75, { curve: "smooth" });
    const a = nz(n, 1, 6, { oct: 2, warp: 0.1 }, 1, 9), b = nz(n, 1, 19, { oct: 2, warp: 0.1 }, 1, 4), h = remap(n, add(n, mul(n, a, 0.6), mul(n, b, 0.4)), 0.38, 0.62, { curve: "smooth" }), keep = remap(n, u, 0.25, 0.85, { curve: "smooth", o0: 0.1, o1: 0.72 }), v = max(n, h, keep);
    n("output", COLOR([[0, "#8c989e"], [0.5, "#c0cace"], [1, "#f4f8f9"]], FLAT), { value: add(n, mul(n, h, 0.6), mul(n, body, 0.4)), alpha: mul(n, mul(n, body, v), remap(n, u, 0, 0.3, { curve: "smooth" })) });
  });
  // broken crescents around the feet, like a wide bowl, never a closed ring. The head is at U = 1
  const gust = (n, r, a, b, w, z, roll) => move(n, sweep(n, arc(n, r, a, b), RIB, { align: "center", width: w, segs: 96, wsegs: 6, shape: "taper", wStart: 0.3, wEnd: 0.12, taperLen: 0.35, ease: "out", roll }), { uz: z });
  mesh("g3BreezeRing", "Breaths of wind around the feet (two wide crescents)", n => merge(n, gust(n, 205, 0, 165, 130, 42, 24), gust(n, 222, 190, 325, 104, 58, 30)));
  mesh("g3BreezeOuter", "Breaths of wind, outside (three thin crescents)", n => all(n, [gust(n, 262, 60, 185, 58, 44, 36), gust(n, 246, 215, 320, 46, 88, 44), gust(n, 280, 318, 415, 40, 30, 30)]));
  const climb = (n, a, r0, r1, t, h, w) => sweep(n, n("mcspiral", { turns: t, r0, r1, h, res: 48, dir: "cw", ua0: a }), RIB, { align: "center", width: w, segs: 128, wsegs: 6, shape: "taper", wStart: 0.2, wEnd: 0.1, taperLen: 0.45, ease: "out", roll: 76, double: false });
  mesh("g3BreezeLift", "Breaths of wind that climb (four wisps in a well, 3.6 m)", n => merge(n, climb(n, 0, 150, 118, 0.62, 250, 74), climb(n, 95, 138, 104, 0.7, 330, 52), climb(n, 185, 156, 122, 0.56, 200, 86), climb(n, 275, 130, 92, 0.66, 360, 44)));
  const W = { blend: "alpha", tex: "tex:g3Breeze" };
  FX.windlift = { name: "Wind lift", dur: 0.95, cam: { yaw: 22, pitch: -15, dist: 900, tz: 120 }, layers: [
    { name: "Breaths around the feet", mesh: "mesh:g3BreezeRing", ...W, sweep: true, life: 0.42, s0: 0.42, s1: 1.25, pz: 2, spin: 330, c0: "#ffffff", c1: "#d4dcdf", fin: 0.05, fout: 0.35 },
    { name: "Breaths that open", mesh: "mesh:g3BreezeRing", ...W, dis: "tex:g3TearMap", delay: 0.12, life: 0.5, s0: 0.7, s1: 1.65, pz: 6, yaw: 70, spin: 300, c0: "#eef3f4", c1: "#aebbc0", alpha: 0.85, d1: 0.9, dfrom: 0.15, dtail: 0.6, dsoft: 0.6, fin: 0.22, fout: 0.6 },
    { name: "Thin breaths outside", mesh: "mesh:g3BreezeOuter", ...W, delay: 0.06, life: 0.56, s0: 0.55, s1: 1.5, pz: 8, spin: 280, c0: "#ffffff", c1: "#b8c6cb", alpha: 0.8, fin: 0.2, fout: 0.6 },
    { name: "Wisps that climb", mesh: "mesh:g3BreezeLift", ...W, face1: true, dis: "tex:g3TearMap", delay: 0.1, life: 0.62, s0: 0.8, s1: 1.2, spin: 240, vel: "cone", cone: 0, speed: 150, speedVar: 0, c0: "#c9d2d6", c1: "#9fb0b7", alpha: 0.36, d0: 0, d1: 1, dfrom: 0.2, dtail: 0.7, dsoft: 0.7, fin: 0.3, fout: 0.4 },
    { name: "Dust that slides", tex: "tex:softGlow", delay: 0.03, count: 26, life: 0.6, lifeVar: 0.3, size: 130, sizeVar: 0.4, stretch: 0.45, s0: 0.4, s1: 1.4, pz: 14, shape: "ring", radius: 110, vel: "radial", flat: 1, speed: 560, speedVar: 0.4, drag: 3.5, orbit: 60, blend: "alpha", c0: "#b4bec2", c1: "#7c888d", alpha: 0.2, fin: 0.15, fout: 0.6 },
    { name: "Grit", tex: "tex:softDot", delay: 0.04, count: 26, life: 0.7, lifeVar: 0.4, size: 4, sizeVar: 0.5, pz: 6, shape: "ring", radius: 120, vel: "cone", cone: 130, speed: 340, speedVar: 0.6, orbit: 120, grav: -760, blend: "alpha", c0: "#a89c8c", c1: "#6a6056", fout: 0.2 },
    { name: "Air pushed on the ground", tex: "tex:g3GroundWind", dis: "tex:fromCenter", delay: 0.02, life: 0.55, size: 760, s0: 0.35, s1: 1, spin: 170, pz: 3, ...G, blend: "alpha", c0: "#dfe7ea", c1: "#94a2a8", alpha: 0.5, d1: 1, dfrom: 0.1, dtail: 0, dsoft: 0.6, fout: 0.5 },
    { name: "Dark ground", tex: "tex:softGlow", life: 0.8, size: 760, pz: 1, ...G, blend: "alpha", c0: "#04080a", c1: "#04080a", alpha: 0.75, fin: 0.12, fout: 0.6 }
  ] };

  /* ======== 3. geyser circle ======== */
  // golden low wall: a hard line at the foot, uneven light above
  tex("g3GoldWall", "Low wall of gold light (tiles in U)", n => { const y = xy(n, "y"), a = nz(n, 1, 5, { oct: 2 }, 5, 1), b = nz(n, 1, 9, { oct: 2 }, 18, 1), h = add(n, mul(n, remap(n, a, 0.35, 0.75), 0.6), mul(n, remap(n, b, 0.4, 0.8), 0.35)); n("output", MASK(FLAT), { value: add(n, remap(n, y, 0.09, 0.03, { o1: 0.8 }), mul(n, remap(n, y, 0.9, 0.03, { curve: "in", pow: 2.2 }), add(n, k(n, 0.22), mul(n, h, 1.1)))) }); }, WRAP);
  tex("g3HotWall", "Hot wall of light (burning foot, uneven top, tiles in U)", n => { const y = xy(n, "y"), a = nz(n, 1, 5, { oct: 2 }, 6, 1), b = nz(n, 1, 9, { oct: 2 }, 22, 1), h = add(n, mul(n, remap(n, a, 0.35, 0.7), 0.5), mul(n, remap(n, b, 0.35, 0.7), 0.5)), top = add(n, k(n, 0.35), mul(n, h, 0.6)); n("output", MASK(FLAT), { value: max(n, remap(n, y, 0.45, 0, { curve: "in", pow: 1.6 }), mul(n, remap(n, sub(n, top, y), 0, 0.4, { curve: "smooth" }), 0.5)) }); }, WRAP);
  // teal water, turning strokes of white foam, darker holes. Colors inside
  tex("g3PoolPaint", "Turning pool (teal, strokes of white foam)", n => {
    const w = n("warp", { strength: 0.012, wscale: 5, evolve: 0, seed: 3 }), pol = n("polar", {}, { uv: w }), r = xy(n, "y", pol), V = (count, len, height, seed, tilt) => n("g3_veils", { count, len, height, lrand: 0.4, tilt, torn: 0.55, hairs: 3, soft: 0.004, seed }, { uv: pol }), a = V(7, 0.62, 0.11, 12, 0.16), b = V(12, 0.7, 0.05, 27, 0.16), c = V(12, 0.9, 0.24, 5, 0.12), m = n("shape", { shape: "circle", size: 0.485, soft: 0.006 }, { uv: w });
    n("output", COLOR([[0, "#063a48"], [0.3, "#0f6470"], [0.5, "#1f8a90"], [0.68, "#5ec4c0"], [0.8, "#e6faf6"], [1, "#ffffff"]], FLAT), { value: max(n, mul(n, [c, "tone"], 0.5), mul(n, b, 0.66), mul(n, a, remap(n, r, 0.1, 0.4, { o0: 0.5 })), remap(n, r, 0.93, 0.95)), alpha: m });
  });
  tex("g3GoldRing", "Ring of gold (hard line, short light outside)", n => { const r = n("shape", { shape: "ring", size: 0.46, thick: 0.007, soft: 0.003 }), d = abs(n, sub(n, inv(n, radial(n)), k(n, 0.92))); n("output", MASK(FLAT), { value: max(n, r, remap(n, d, 0.09, 0, { curve: "in", pow: 2.4, o1: 0.45 })) }); });
  // torn crown of foam: hard tongues, the foot eaten by round holes
  tex("g3FoamCrown", "Crown of foam (hard torn tongues, tiles in U)", n => {
    const uv = n("warp", { strength: 0.03, wscale: 6, evolve: 0, seed: 5 }), a = n("pt_tongues", { count: 26, height: 0.98, hrand: 0.6, width: 1.25, lean: 0.1, wave: 0.12, sharp: 0.9, seed: 4 }, { uv }), y = xy(n, "y"), base = remap(n, add(n, y, mul(n, half(n, nz(n, 4, 8, { oct: 2 }, 3, 1)), 0.3)), 0.17, 0.15), z = nz(n, 5, 13, { oct: 2 }, 3, 1), m = max(n, remap(n, a, 0.02, 0.06), base);
    n("output", COLOR([[0, "#ffd9a0"], [0.35, "#fff3dc"], [0.6, "#ffffff"], [1, "#ffffff"]], FLAT), { value: remap(n, add(n, a, mul(n, z, 0.6)), 0.25, 0.7), alpha: m });
  }, WRAP);
  // tall shards of teal water with a pale edge
  tex("g3WaterShards", "Shards of water (tall, teal, pale edge, tiles in U)", n => {
    const uv = n("warp", { strength: 0.02, wscale: 5, evolve: 0, seed: 9 }), a = n("pt_tongues", { count: 13, height: 0.98, hrand: 0.65, width: 1.25, lean: 0.12, wave: 0.12, sharp: 1.1, seed: 12 }, { uv }), y = xy(n, "y"); n("output", COLOR([[0, "#bdeee8"], [0.22, "#5cc0bc"], [0.3, "#1f8088"], [0.7, "#125a68"], [1, "#2a98a0"]], FLAT), { value: a, alpha: mul(n, remap(n, a, 0.02, 0.07), remap(n, y, 0.0, 0.05)) });
  }, WRAP);
  tex("g3GoldScrolls", "Golden scrolls on the ground (thin curls)", n => { const s = n("g3_scrolls", { cells: 3, size: 0.42, turns: 0.8, tail: 3.6, thick: 0.032, thorns: 0, tsize: 0, seed: 6 }), r = radial(n); n("output", MASK(FLAT), { value: mul(n, glow(n, s, 5, 0.3), mul(n, remap(n, r, 0, 0.2), remap(n, r, 0.95, 0.5))) }); });
  tex("g3DropBit", "Drop of foam (hard, uneven, one particle)", n => n("output", COLOR([[0, "#a8d8d8"], [0.5, "#ffffff"], [1, "#ffffff"]], FLAT), { value: remap(n, n("shape", { shape: "drop", size: 0.17, tip: 2.4, soft: 0.004, inner: 1, offY: -0.08 }), 0, 0.5), alpha: n("shape", { shape: "drop", size: 0.17, tip: 2.4, soft: 0.004, offY: -0.08 }, { uv: n("warp", { strength: 0.05, wscale: 4, evolve: 0, seed: 2 }) }) }));
  mesh("g3RingWall", "Low wall around a circle (2.4 m radius)", n => cyl(n, 240, 243, 40, { seg: 128, hseg: 4 }));
  mesh("g3CrownWall", "Crown around a circle (flared, 2.4 m radius)", n => n("mtaper", { axis: "Z", s0: 1, s1: 1.1, ease: "in" }, { mesh: cyl(n, 236, 236, 142, { seg: 128, hseg: 12 }) }));
  mesh("g3Fountain", "Fountain (three rings of water, 3.5 m)", n => all(n, [[168, 186, 210, 0], [108, 138, 290, 40], [46, 78, 350, 90]].map(([a, b, h, y]) => move(n, cyl(n, a, b, h, { seg: 96, hseg: 8 }), { yaw: y }))));
  mesh("g3ArcRunners", "Two crescents that run around a circle (flat)", n => all(n, [0, 180].map(a => sweep(n, arc(n, 238, a, a + 150), RIB, { align: "center", width: 30, segs: 96, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out" }))));
  // threads of gold that come down from the sky in an S
  mesh("g3SkyWhip", "Whip from the sky (three threads in S, 7 m)", n => all(n, [[0, 1, 13], [26, -1, 5], [-18, 1, 4]].map(([o, s, w]) => sweep(n, n("mcedit", { pts: [[0.02, -0.62], [-0.02 * s, -0.4], [0.1 * s, -0.14], [0.02 * s + o / 700, 0.12], [-0.13 * s + o / 500, 0.42], [-0.06 * s + o / 400, 0.72], [0.05, 1]].map(p => [p[0], p[1], 1]), mode: "smooth", size: 760, plane: "xy", uePlane: true, closed: false }), RIB, { up: "X", align: "center", width: w, segs: 96, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0.4, taperLen: 0.4, ease: "out" }))));
  const HIT = 1.25;
  // v142: the geyser itself, a column of water that shoots up, opens at its top and falls back
  tex("g3JetPaint", "Water that shoots up (long strokes, teal and white, tiles both ways)", n => {
    const a = nz(n, 2, 5, { oct: 2, warp: 0.5 }, 5, 1), b = nz(n, 2, 17, { kind: "ridged", oct: 2, warp: 0.6 }, 4, 1), c = nz(n, 2, 29, { oct: 2, warp: 0.4 }, 10, 1);
    n("output", COLOR([[0, "#06485c"], [0.25, "#0c7488"], [0.45, "#22a6b4"], [0.62, "#74dcdc"], [0.74, "#d8fafa"], [1, "#ffffff"]], FLAT), { value: add(n, mul(n, remap(n, a, 0.25, 0.75, { curve: "lin" }), 0.5), mul(n, remap(n, b, 0.6, 0.95), 0.55)), alpha: remap(n, add(n, mul(n, a, 0.6), mul(n, c, 0.6)), 0.36, 0.44) });
  }, WRAP);
  tex("g3JetEnds", "Torn top of a jet (mask, tiles in U)", n => { const y = xy(n, "y"), z = add(n, mul(n, nz(n, 2, 7, { oct: 2 }, 5, 1), 0.65), mul(n, nz(n, 2, 13, { oct: 2 }, 14, 1), 0.35)); n("output", MASK(FLAT), { value: remap(n, sub(n, add(n, k(n, 0.36), mul(n, z, 0.9)), y), 0, 0.04) }); }, WRAP);
  mesh("g3Jet", "Jet of water (4.8 m, opens at the top)", n => n("mrevolve", { sides: 48, shade: "smooth", sweep: 360, turn: 0 }, { curve: n("mcedit", { pts: [[158, 0], [118, 50], [96, 150], [100, 290], [134, 400], [225, 480]].map(([x, y]) => [x / 500, y / 500, 1]), mode: "smooth", res: 8, size: 1000, plane: "yz", uePlane: true, closed: false }) }));
  const JET = { mesh: "mesh:g3Jet", tex: "tex:g3JetPaint", msk: "tex:g3JetEnds", dis: "tex:wetHoles", dax: "v", dtail: 0.75, dsoft: 0.06, tileU: 2, panY: 2.1, spin: 40, blend: "alpha", fout: 0 };
  FX.geysercircle = { name: "Geyser circle", dur: 3, cam: { yaw: 0, pitch: -14, dist: 1150, tz: 190 }, layers: [
    { name: "Foam at the foot", tex: "g5ColdMist", spawn: "rate", delay: HIT + 0.05, emit: 0.95, rate: 26, life: 0.55, lifeVar: 0.3, size: 130, sizeVar: 0.4, s0: 0.5, s1: 1.2, pz: 22, shape: "ring", radius: 145, vel: "cone", cone: 150, speed: 130, speedVar: 0.5, drag: 1.5, rotRand: true, blend: "alpha", c0: "#f4ffff", c1: "#7cc8cc", alpha: 0.7, fin: 0.1, fout: 0.5 },
    { name: "Water that falls back", tex: "tex:g3DropBit", spawn: "rate", delay: HIT + 0.12, emit: 0.75, rate: 170, life: 0.95, lifeVar: 0.25, size: 26, sizeVar: 0.6, s1: 0.5, ease: "in", pz: 400, shape: "disc", radius: 110, vel: "cone", cone: 130, speed: 380, speedVar: 0.5, grav: -1100, align: "vel", blend: "alpha", bright: 0.95, fout: 0.1 },
    { name: "Spray at the top", tex: "g5ColdMist", spawn: "rate", delay: HIT + 0.1, emit: 0.75, rate: 20, life: 0.7, lifeVar: 0.3, size: 210, sizeVar: 0.35, s0: 0.45, s1: 1.2, pz: 430, shape: "disc", radius: 90, vel: "cone", cone: 140, speed: 170, speedVar: 0.5, drag: 1, grav: -260, rotRand: true, spin: 20, blend: "alpha", c0: "#e8ffff", c1: "#5ab0b8", alpha: 0.6, fin: 0.1, fout: 0.6 },
    { name: "Jet, shooting up", ...JET, delay: HIT - 0.02, life: 0.17, d0: 1, d1: 0, dfrom: 0 },
    { name: "Jet", ...JET, delay: HIT + 0.15, life: 0.95, d0: 0, d1: 1, dfrom: 0.55, fout: 0.12 },
    { name: "Heart of the jet", ...JET, delay: HIT, life: 1, mscale: 0.8, tileU: 1, panY: 2.6, blend: "add", bright: 0.4, d0: 0, d1: 1, dfrom: 0.5 },
    { name: "Drops of foam", tex: "tex:g3DropBit", delay: HIT + 0.1, count: 110, life: 0.62, lifeVar: 0.4, size: 19, sizeVar: 0.6, s1: 0.25, ease: "in", pz: 45, shape: "ring", radius: 244, vel: "cone", cone: 50, speed: 300, speedVar: 0.6, grav: -900, align: "vel", blend: "alpha", fout: 0.05 },
    { name: "Big sparks", tex: "tex:softGlow", delay: HIT, count: 5, life: 0.5, lifeVar: 0.3, size: 120, sizeVar: 0.3, s0: 1, s1: 0.15, ease: "lin", pz: 95, shape: "ring", radius: 165, vel: "cone", cone: 60, speed: 90, bright: 3.4, c0: "#ffb04a", c1: "#ff5a10", fout: 0.3 },
    { name: "Crown of foam", mesh: "mesh:g3CrownWall", tex: "tex:g3FoamCrown", dis: "tex:wetHoles", delay: HIT, life: 0.56, s0: 0.97, s1: 1.04, pz: -2, tileU: 3, blend: "alpha", c0: "#fffaf0", c1: "#ffffff", d1: 1, dfrom: 0.3, dtail: 0, dtu: 5, dtv: 0.6, ...HARD, dsoft: 0.05 },
    { name: "Hot light in the wall", mesh: "mesh:g3CrownWall", tex: "tex:g3HotWall", delay: HIT - 0.02, life: 0.4, s0: 1, s1: 1.03, tileU: 2, bright: 1.5, c0: "#ffb050", c1: "#ff7a1a", fout: 0.65 },
    { name: "Sparks of gold", tex: "tex:softGlow", delay: HIT, count: 26, life: 0.9, lifeVar: 0.4, size: 22, sizeVar: 0.6, s0: 1, s1: 0.1, ease: "lin", pz: 60, shape: "disc", radius: 220, vel: "cone", cone: 50, speed: 260, speedVar: 0.6, drag: 1.6, turb: 14, bright: 3, c0: "#ffae4a", c1: "#ff4a10", fout: 0.2 },
    { name: "Shards of water", mesh: "mesh:g3Fountain", tex: "tex:g3WaterShards", dis: "tex:g3TearMap", delay: HIT + 0.02, life: 0.5, s0: 0.5, s1: 0.68, blend: "alpha", alpha: 0.78, mscale: 1.2, tileU: 1, d1: 1, dfrom: 0.25, dax: "b", dtail: 0.5, dtu: 2, ...HARD, dsoft: 0.06 },
    { name: "Heart of the geyser", tex: "tex:softGlow", delay: HIT - 0.01, life: 0.16, size: 420, pz: 60, bright: 1.1, c0: "#ffd890", c1: "#ff8a30", fout: 0.7 },
    { name: "Violet mist", tex: "tex:softGlow", delay: HIT + 0.02, count: 14, life: 1.1, lifeVar: 0.3, size: 230, sizeVar: 0.35, s0: 0.5, s1: 1.3, pz: 110, shape: "disc", radius: 190, vel: "cone", cone: 40, speed: 110, speedVar: 0.5, drag: 1.5, blend: "alpha", c0: "#6a3f86", c1: "#2c2040", alpha: 0.3, fin: 0.1, fout: 0.6 },
    { name: "Whip from the sky", mesh: "mesh:g3SkyWhip", tex: "tex:g3Sliver", dis: "tex:g3TearMap", delay: 0.5, life: HIT - 0.5, pz: 330, blend: "add", bright: 0.5, c0: "#a8541a", c1: "#e08a34", d0: 1, d1: 0, dfrom: 0, dtail: 0.95, dsoft: 0.2, fout: 0 },
    { name: "Whip, the hit", mesh: "mesh:g3SkyWhip", tex: "tex:g3Sliver", delay: HIT - 0.02, life: 0.5, pz: 330, bright: 1.5, c0: "#ffb84a", c1: "#d8601a", s1: 1.02, fout: 0.75 },
    { name: "White arcs", mesh: "mesh:g3ArcRunners", tex: "tex:g3Gust", life: 0.55, s0: 0.75, s1: 1, spin: 420, pz: 7, blend: "alpha", c0: "#e8f8f8", c1: "#ffffff", fin: 0.15, fout: 0.3 },
    { name: "Gold wall, warning", mesh: "mesh:g3RingWall", tex: "tex:g3GoldWall", delay: 0.32, life: HIT - 0.32, s0: 1, s1: 1, tileU: 2, panX: 0.35, bright: 1.3, c0: "#c8641c", c1: "#ffb050", duo: true, c2: "#8a2c06", cmix: 1.4, fin: 0.35, fout: 0.06 },
    { name: "Gold ring on the ground", tex: "tex:g3GoldRing", delay: 0.28, life: HIT - 0.28, size: 524, pz: 6, ...G, bright: 1.2, c0: "#ff9a3a", c1: "#ffc060", fin: 0.3, fout: 0.08 },
    { name: "Foam and water, turning in", tex: "tex:g3PoolPaint", dis: "tex:fromCenter", delay: 0.8, life: 0.5, size: 496, spin: -160, pz: 5, ...G, blend: "alpha", d0: 1, d1: 0, dfrom: 0, dtail: 0, dsoft: 0.03, fout: 0 },
    { name: "Pool that breaks", tex: "tex:g3PoolPaint", dis: "tex:wetHoles", delay: 1.3, life: 0.34, size: 496, rot: -80, spin: -160, pz: 5, ...G, blend: "alpha", d1: 1, dfrom: 0.15, dtail: 0, dsoft: 0.05, fout: 0 },
    { name: "Gold scrolls", tex: "tex:g3GoldScrolls", dis: "tex:growOut", delay: HIT, life: 1.4, size: 700, s0: 0.94, s1: 1, pz: 4, ...G, bright: 0.7, c0: "#ffa050", c1: "#a8440e", d0: 0, d1: 1, dfrom: 0.35, dtail: 0, dsoft: 0.3, fin: 0.06, fout: 0.3 },
    { name: "Gold light on the ground", tex: "tex:softGlow", delay: HIT - 0.02, life: 0.7, size: 860, pz: 3, ...G, bright: 0.4, c0: "#ffa040", c1: "#c04a10", fout: 0.9 },
    { name: "Warm light, warning", tex: "tex:softGlow", delay: 0.3, life: HIT - 0.3, size: 760, pz: 2, ...G, bright: 0.12, c0: "#c8601a", c1: "#ff9a40", fin: 0.4, fout: 0.05 },
    { name: "Wet ground", tex: "tex:g3WetStain", dis: "tex:wispHoles", life: 2.95, size: 580, pz: 1, ...G, blend: "alpha", c0: "#03090e", c1: "#03090e", alpha: 0.88, d1: 1, dfrom: 0.7, dtail: 0, dsoft: 0.4, fin: 0.06, fout: 0.1 } ] };
  tex("g3WetStain", "Wet stain (mask: round, soft torn border)", n => n("output", MASK(FLAT), { value: remap(n, add(n, radial(n), mul(n, half(n, nz(n, 6, 4)), 0.35)), 0.04, 0.3) }));

  /* ======== 4. metal thorns ======== */
  // liquid metal seen by MatCap: dark belly, one hard white reflection, a violet border
  tex("g3Chrome", "Liquid metal (white reflections, violet border, for MatCap)", n => {
    const uv = n("warp", { strength: 0.05, wscale: 3, evolve: 0, seed: 7 }), y = xy(n, "y", uv), x = xy(n, "x", uv), v = add(n, mul(n, y, 0.78), mul(n, inv(n, x), 0.22)), g = radial(n), a = remap(n, v, 0, 1, { curve: "lin" }), rim = remap(n, g, 0.13, 0);
    n("output", COLOR([[0, "#5a48d8"], [0.12, "#2c2a4a"], [0.3, "#34363e"], [0.46, "#6e727c"], [0.55, "#b4b8c2"], [0.6, "#ffffff"], [0.7, "#e8ebf2"], [0.74, "#8a8e9a"], [0.84, "#5a5e6a"], [0.94, "#c8ccd8"], [1, "#f4f6ff"]], FLAT), { value: mul(n, a, inv(n, rim)), alpha: k(n, 1) });
  });
  // one stem of steel seen from above, U along it, V across: lit on one side, dark on the other, thorns on both sides, a violet edge
  const stem = n => { const x = xy(n, "x"), y = xy(n, "y"), up = remap(n, y, 0.49, 0.51), q = mid(n), w = nz(n, 2, 5, { oct: 2 }, 1, 1), f = t => n("frac", {}, { x: add(n, n("mul", { in_b: 2 }, { a: x }), k(n, t)) }), th = t => mul(n, remap(n, f(t), 0.42, 0, { curve: "in", pow: 1.5 }), remap(n, f(t), 0, 0.05)), side = add(n, mul(n, th(0), up), mul(n, th(0.45), inv(n, up))), h = add(n, add(n, k(n, 0.38), mul(n, half(n, w), 0.12)), mul(n, side, 0.6)); return { x, y, q, w, d: sub(n, h, q) }; };
  tex("g3Stem", "Stem of steel (flat, thorns, violet edge, tiles in U)", n => {
    const { x, y, w, d } = stem(n), t = add(n, y, mul(n, half(n, w), 0.2)), shade = remap(n, t, 0.3, 0.62, { curve: "lin", o0: 0.18, o1: 0.74 }), line = mul(n, mul(n, remap(n, t, 0.525, 0.55), remap(n, t, 0.63, 0.61)), remap(n, nz(n, 2, 12, { oct: 2 }, 2, 1), 0.3, 0.42)), inside = remap(n, d, 0.05, 0.09);
    n("output", COLOR([[0, "#6a5cff"], [0.08, "#5a4cd8"], [0.16, "#24252d"], [0.4, "#55565f"], [0.7, "#8f909c"], [0.8, "#aeb0ba"], [0.86, "#ffffff"], [1, "#ffffff"]], FLAT), { value: mul(n, max(n, shade, line), inside), alpha: remap(n, d, 0, 0.035) });
  }, WRAP);
  tex("g3StemGlow", "Light on the edges of a stem (tiles in U)", n => { const { d } = stem(n), e = abs(n, sub(n, d, k(n, 0.05))); n("output", MASK(FLAT), { value: max(n, remap(n, e, 0.07, 0.02), remap(n, e, 0.34, 0, { curve: "in", pow: 2.4, o1: 0.4 })) }); }, WRAP);
  tex("g3ThornCrown", "Crown of gold thorns (ring with bent spikes)", n => { const a = n("lt_rays", { count: 11, inner: 0.3, len: 0.17, width: 0.6, alt: 0.7, lrand: 0.4, bend: 1.6, soft: 0.003, seed: 3 }), r = n("shape", { shape: "ring", size: 0.3, thick: 0.028, soft: 0.004 }); n("output", COLOR([[0, "#ff8a10"], [0.5, "#ffb81e"], [1, "#fff080"]], FLAT), { value: max(n, mul(n, r, 0.45), remap(n, [a, "along"], 0, 1, { curve: "lin", o0: 0.4 })), alpha: max(n, a, r) }); });
  // the carpet: long flat stems that snake away from the center, with branches that end in a curl. U goes from the tip to the foot: a Dissolve from the start makes them grow
  const vine = (h, x, y, segs, cs, cl) => { const P = [[x, y, h]]; segs.forEach(([l, t]) => { for (let i = 0; i < 3; i++) { h += t / 3; x += Math.cos(h * D2R) * l / 3; y += Math.sin(h * D2R) * l / 3; P.push([x, y, h]); } }); for (let i = 0; i < 8; i++) { h += cs * (30 + i * 6); const l = cl * (1 - i * 0.095); x += Math.cos(h * D2R) * l; y += Math.sin(h * D2R) * l; P.push([x, y, h]); } return P; };
  const stalk = (n, P, w, z, ends) => move(n, sweep(n, n("mcedit", { pts: P.slice().reverse().map(p => [p[1] / 800, p[0] / 800, 1]), mode: "smooth", size: 1600, plane: "xz", uePlane: true, closed: false, res: 6 }), RIB, { align: "center", width: w * 1.4, segs: 110, wsegs: 2, shape: ends ? "taper" : "ramp", wStart: 0.12, wEnd: ends ? 0 : 1, taperLen: 0.4, ease: "out", double: false }), { uz: z });
  mesh("g3ThornCarpet", "Carpet of brambles (flat stems, curled branches, 6 m radius)", n => {
    const A = vine(4, 0, 0, [[150, 30], [190, -62], [170, 40]], -1, 62), B = vine(44, 0, 0, [[130, -34], [150, 70]], 1, 58), C = vine(82, 0, 0, [[170, 26], [180, -58], [120, -20]], 1, 54), br = (P, i, t, s, c, l) => vine(P[i][2] + t, P[i][0], P[i][1], s, c, l);
    const L = [stalk(n, A, 56, 0), stalk(n, B, 46, 0.6), stalk(n, C, 54, 1.2), stalk(n, br(A, 4, 48, [[120, -30]], 1, 48), 34, 1.8), stalk(n, br(A, 6, -52, [[90, 20]], -1, 40), 30, 2.2), stalk(n, br(C, 5, 50, [[110, -26]], 1, 44), 34, 2.6)], g = all(n, L);
    return merge(n, g, move(n, g, { yaw: 122, uz: 0.3 }), move(n, g, { yaw: 239, uz: 0.5 }));
  });
  // long stems that cross the others, so the floor is a net and not a star
  mesh("g3ThornCross", "Brambles that cross the carpet (flat stems, both ends thin)", n => {
    const X = [[95, 260, -120, [[240, 40], [220, 50]], 1, 56], [210, 120, 330, [[260, -44], [200, 60]], -1, 52], [318, -330, 180, [[250, 46], [240, -40]], 1, 58], [15, -300, -300, [[230, 50], [260, -50]], 1, 54], [268, 420, 260, [[220, -36], [220, -50]], -1, 50], [140, 330, -330, [[200, 50], [200, -30]], -1, 50], [60, -470, -40, [[200, -40], [180, 60]], 1, 46]];
    return all(n, X.map(([h, x, y, q, c, l], i) => stalk(n, vine(h, x, y, q, c, l), 44 + i % 3 * 6, 3 + i * 0.4, true)));
  });
  // sheets of metal thrown outside like petals
  mesh("g3Petals", "Petals of metal (six curved sheets, thrown outside)", n => all(n, [[10, 120, 60], [72, 95, 46], [130, 125, 56], [188, 100, 48], [246, 118, 60], [306, 98, 44]].map(([a, h, w], i) => move(n, sweep(n, n("mcedit", { pts: [[0, 0], [0.12, 0.2], [0.3, 0.34], [0.52, 0.36], [0.72, 0.26]].map(p => [p[0] * h / 60, p[1] * h / 60, 1]), mode: "smooth", size: 240, plane: "yz", uePlane: true, closed: false }), RIB, { up: "Y", roll: 90, align: "center", width: w, segs: 32, wsegs: 4, shape: "taper", wStart: 0.1, wEnd: 0, taperLen: 0.5, ease: "lin" }), { yaw: a, uz: 10, roll: i % 2 ? 14 : -12 }))));
  tex("g3Sheet", "Sheet of metal thrown (hard, a few long torn ends, along U)", n => { const u = xy(n, "x"), y = xy(n, "y"), q = mid(n), a = nz(n, 1, 9, { oct: 2, warp: 0 }, 1, 8), w = mul(n, remap(n, u, 0, 0.4, { curve: "smooth" }), remap(n, u, 1, 0.7, { curve: "smooth" })), d = add(n, sub(n, w, q), mul(n, half(n, a), remap(n, u, 0.1, 0.8, { curve: "lin", o0: 3.4, o1: 0.7 }))), t = add(n, mul(n, y, 0.5), mul(n, nz(n, 1, 21, { oct: 1, warp: 0.1 }, 1, 3), 0.6)); n("output", COLOR([[0, "#7c7c90"], [0.42, "#8f909c"], [0.5, "#d4d6e0"], [0.62, "#ffffff"], [1, "#ffffff"]], FLAT), { value: t, alpha: mul(n, remap(n, d, 0.1, 0.16), remap(n, w, 0.02, 0.2)) }); });
  const M = { tex: "tex:g3Chrome", cap: true, face1: true, blend: "alpha" }, UP = 0.34, END = 2.38, CP = { mesh: "mesh:g3ThornCarpet", blend: "alpha", tileU: 5, pz: 4 }, GROW = { dis: "tex:plainWhite", d0: 1, d1: 0, dfrom: 0, dtail: 1, fout: 0 }, BREAK = { dis: "tex:wetHoles", d1: 1, dtail: 0, dsoft: 0.08, dtu: 4, fout: 0 };
  FX.thornfield = { name: "Field of metal thorns", dur: 3, cam: { yaw: 20, pitch: -27, dist: 1240, tz: 20 }, layers: [
    { name: "Ball of metal", tex: "tex:g3MetalBall", life: UP + 0.03, size: 105, s0: 0.35, s1: 1, ease: "pop", pz: 105, spin: 40, blend: "alpha", fout: 0 },
    { name: "Crown of gold thorns", tex: "tex:g3ThornCrown", delay: 0.04, life: 0.36, size: 270, s0: 0.45, s1: 1.05, pz: 105, spin: 160, blend: "alpha", bright: 1.2, fin: 0.05, fout: 0.45 },
    { name: "Flash of the hit", tex: "tex:thinStar", delay: UP, life: 0.12, size: 700, pz: 60, bright: 1.6, c0: "#ffffff", c1: "#ffc040", fout: 0.6 },
    { name: "Petals of metal", mesh: "mesh:g3Petals", ...M, face1: false, dis: "tex:wetHoles", delay: UP - 0.02, life: 0.3, mscale: 1.5, s0: 0.3, s1: 1.35, spin: 60, d1: 1, dfrom: 0.3, dtail: 0, dsoft: 0.05, fout: 0 },
    { name: "Sheets of gold", mesh: "mesh:g3BreezeRing", tex: "tex:g3Sheet", sweep: true, delay: UP, life: 0.34, s0: 0.3, s1: 2.5, pz: 2, spin: 260, blend: "alpha", bright: 1.5, c0: "#ffd050", c1: "#ff9a14", fout: 0.3 },
    { name: "Sheets of silver", mesh: "mesh:g3BreezeRing", tex: "tex:g3Sheet", sweep: true, delay: UP + 0.02, life: 0.38, s0: 0.35, s1: 2.7, pz: 8, yaw: 85, spin: 240, blend: "alpha", c0: "#ffffff", c1: "#9a9cb0", fout: 0.3 },
    { name: "Last flash, red", ...CP, tex: "tex:g3StemGlow", blend: "add", delay: END - 0.03, life: 0.3, pz: 8, bright: 4, c0: "#ff8a8e", c1: "#ff2a5a", fout: 0.7 },
    { name: "Last flash, crossing stems", ...CP, mesh: "mesh:g3ThornCross", tex: "tex:g3StemGlow", blend: "add", delay: END - 0.03, life: 0.3, pz: 9, bright: 4, c0: "#ff8a8e", c1: "#ff2a5a", fout: 0.7 },
    { name: "Red light", tex: "tex:softGlow", delay: END - 0.03, life: 0.28, size: 800, s0: 1.6, s1: 1.6, pz: 3, ...G, bright: 0.35, c0: "#ff4a5a", c1: "#c01030", fout: 0.8 },
    { name: "Violet light that charges", ...CP, tex: "tex:g3StemGlow", blend: "add", delay: UP + 0.45, life: END - UP - 0.45, pz: 7, bright: 1.1, c0: "#100a50", c1: "#5a48ff", fin: 0.7, fout: 0.03 },
    { name: "Violet light, crossing stems", ...CP, mesh: "mesh:g3ThornCross", tex: "tex:g3StemGlow", blend: "add", delay: UP + 0.45, life: END - UP - 0.45, pz: 7.5, bright: 1.1, c0: "#100a50", c1: "#5a48ff", fin: 0.7, fout: 0.03 },
    { name: "Brambles, growing", ...CP, tex: "tex:g3Stem", ...GROW, delay: UP + 0.02, life: 0.5, dsoft: 0.04 },
    { name: "Crossing stems, growing", ...CP, mesh: "mesh:g3ThornCross", tex: "tex:g3Stem", ...GROW, delay: UP + 0.2, life: 0.38, dsoft: 0.04 },
    { name: "Brambles", ...CP, tex: "tex:g3Stem", ...BREAK, delay: UP + 0.52, life: END - UP - 0.32, dfrom: 0.88, edge: 4, ce: "#ff5a7a" },
    { name: "Crossing stems", ...CP, mesh: "mesh:g3ThornCross", tex: "tex:g3Stem", ...BREAK, delay: UP + 0.58, life: END - UP - 0.38, dfrom: 0.88, edge: 4, ce: "#ff5a7a" },
    { name: "Drops of metal", tex: "tex:g3MetalBall", delay: UP, count: 30, life: 0.65, lifeVar: 0.35, size: 15, sizeVar: 0.6, stretch: 1.5, s1: 0.3, ease: "in", pz: 50, vel: "cone", cone: 150, speed: 760, speedVar: 0.5, grav: -1300, align: "vel", blend: "alpha", fout: 0 },
    { name: "Scraps of metal", tex: "tex:sparkStreak", delay: END, count: 60, life: 0.5, lifeVar: 0.4, size: 5, stretch: 8, s1: 0.2, pz: 12, shape: "disc", radius: 480, vel: "cone", cone: 60, speed: 260, speedVar: 0.6, grav: -500, align: "vel", bright: 4, c0: "#ffd0d8", c1: "#8a5cff" },
    { name: "Dark ground", tex: "tex:g3WetStain", dis: "tex:wispHoles", delay: UP - 0.04, life: 2.65, size: 800, s0: 0.5, s1: 1.8, ease: "pop", pz: 1, ...G, blend: "alpha", c0: "#07060e", c1: "#07060e", alpha: 0.7, d1: 1, dfrom: 0.75, dtail: 0, dsoft: 0.4, fout: 0.1 },
    { name: "Shadow of the ball", tex: "tex:softGlow", life: 0.4, size: 220, pz: 2, ...G, blend: "alpha", c0: "#000000", c1: "#000000", alpha: 0.8, fin: 0.3, fout: 0.2 }
  ] };
  tex("g3MetalBall", "Ball of liquid metal (one particle)", n => { const uv = n("warp", { strength: 0.07, wscale: 3, evolve: 0, seed: 12 }), c = n("shape", { shape: "circle", size: 0.42, soft: 0.004 }, { uv: n("warp", { strength: 0.025, wscale: 3, evolve: 0, seed: 5 }) }), y = xy(n, "y", uv), x = xy(n, "x", uv), z = nz(n, 2, 9, { oct: 2 }), v = add(n, add(n, mul(n, y, 0.72), mul(n, inv(n, x), 0.2)), mul(n, half(n, z), 0.35)); n("output", COLOR([[0, "#3a3466"], [0.2, "#2e3038"], [0.4, "#6a6e78"], [0.55, "#b8bcc6"], [0.6, "#ffffff"], [0.72, "#eceef4"], [0.76, "#8a8e9a"], [0.88, "#5e626e"], [1, "#d8dce6"]], FLAT), { value: v, alpha: c }); });

  /* ======== 5. spirit bird ======== */
  // a feather: hard outline, a pale quill, cut barbs. Root at U = 0, tip at U = 1
  tex("g3Feather", "Feather of light (pale quill, cut barbs, along U)", n => {
    const x = xy(n, "x"), q = mid(n), w = mul(n, remap(n, x, 0, 0.3, { curve: "smooth", o0: 0.3 }), remap(n, x, 1, 0.55, { curve: "out", pow: 1.6 })), cut = remap(n, n("frac", {}, { x: add(n, n("mul", { in_b: 5 }, { a: x }), mul(n, q, -0.9)) }), 0.9, 1, { o1: 0.35 }), m = remap(n, sub(n, sub(n, w, q), mul(n, cut, q)), 0, 0.03), quill = remap(n, q, 0.16, 0.08), ed = remap(n, sub(n, w, q), 0.16, 0.05);
    n("output", COLOR([[0, "#0e8a34"], [0.35, "#34d848"], [0.6, "#5cff6a"], [0.8, "#d2ffa0"], [1, "#fcffd0"]], FLAT), { value: max(n, add(n, k(n, 0.22), mul(n, x, 0.3)), quill, mul(n, ed, 0.72)), alpha: m });
  });
  tex("g3BirdSkin", "Body of a spirit (green light, for MatCap)", n => { const y = xy(n, "y"), g = radial(n), z = nz(n, 3, 4, { kind: "ridged" }); n("output", COLOR([[0, "#0e8030"], [0.4, "#3ee04e"], [0.7, "#9aff80"], [1, "#fff6b0"]], FLAT), { value: add(n, add(n, mul(n, y, 0.45), remap(n, g, 0.4, 0.05, { o1: 0.45 })), mul(n, half(n, z), 0.3)), alpha: k(n, 1) }); });
  tex("g3TailSilk", "Tail of the bird (green veil, cream lines, along U)", n => {
    const x = xy(n, "x"), q = mid(n), y = xy(n, "y"), fr = abs(n, half(n, n("frac", {}, { x: n("mul", { in_b: 5 }, { a: y }) }))), len = add(n, k(n, 0.62), mul(n, nz(n, 1, 6, { oct: 1 }, 1, 6), 0.5)), line = mul(n, remap(n, add(n, fr, mul(n, x, 0.25)), 0.2, 0.17), remap(n, sub(n, len, x), 0, 0.02)), side = remap(n, q, 1, 0.94), body = mul(n, remap(n, x, 0.9, 0.1, { curve: "in", pow: 1.2 }), side);
    n("output", COLOR([[0, "#128a34"], [0.5, "#4cee58"], [0.75, "#b8f884"], [1, "#fff0a0"]], FLAT), { value: max(n, line, k(n, 0.35)), alpha: max(n, mul(n, line, side), mul(n, body, 0.65)) });
  });
  const G5 = [[0, "#0c7a2e"], [0.4, "#38e050"], [0.75, "#8cff80"], [1, "#f4ffd0"]];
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
  tex("g3Petal", "Petal (bent, two tones, one particle)", n => { const x = xy(n, "x"), y = xy(n, "y", n("warp", { strength: 0.06, wscale: 2, evolve: 0, seed: 3 })), w = mul(n, remap(n, x, 0.08, 0.5), remap(n, x, 0.94, 0.6)), d = half(n, y), m = remap(n, sub(n, mul(n, w, 0.27), abs(n, d)), 0, 0.012); n("output", COLOR([[0, "#b8b8b8"], [1, "#ffffff"]], FLAT), { value: remap(n, d, -0.02, 0.02), alpha: m }); });
  tex("g3FlashRays", "Flash of long rays (cream heart, green veil behind)", n => { const uv = n("warp", { strength: 0.004, wscale: 3, evolve: 0, seed: 2 }), A = (count, width, len, seed) => n("ax_rays", { count, width, wrand: 0.75, inner: 0, len, lrand: 0.2, taper: 0.75, soft: 0.5, flick: 0, seed }, { uv }), r = radial(n), veil = remap(n, r, 0.25, 0.8, { curve: "smooth", o1: 0.7 }), rays = max(n, A(17, 0.5, 0.5, 6), mul(n, A(31, 0.34, 0.42, 11), 0.5)), end = remap(n, r, 0, 0.55, { curve: "smooth" }), v = max(n, add(n, k(n, 0.14), mul(n, rays, add(n, k(n, 0.42), mul(n, r, 0.6)))), remap(n, r, 0.72, 1, { curve: "in", pow: 1.5 })); n("output", COLOR([[0, "#1c6a4c"], [0.14, "#2f8f6a"], [0.35, "#62c878"], [0.6, "#c4f49a"], [0.8, "#f4ffd0"], [1, "#fffff4"]], FLAT), { value: v, alpha: max(n, veil, mul(n, end, remap(n, rays, 0, 0.5))) }); });
  tex("g3BurstSpikes", "Burst of spikes (white heart, red sharp rays)", n => { const A = (count, len, width, seed) => n("lt_rays", { count, inner: 0.02, len, width, alt: 0.55, lrand: 0.5, bend: 0.5, soft: 0.004, seed }), a = A(22, 0.47, 1.5, 4), b = A(15, 0.36, 1.7, 9), r = radial(n), v = max(n, remap(n, r, 0.42, 0.86, { curve: "smooth" }), mul(n, [b, "side"], 0.22)); n("output", COLOR([[0, "#e8304c"], [0.22, "#ff4a5a"], [0.5, "#ff9aa0"], [0.75, "#fff0e6"], [1, "#ffffff"]], FLAT), { value: v, alpha: max(n, a, b) }); });
  const V0 = 560, X0 = -270, TB = 1.12, X1 = X0 + V0 * (TB - 0.16), FLY = { px: X0, pz: 175, vel: "conex", cone: 0, speed: V0, speedVar: 0, s0: 0.55, s1: 1, ease: "pop", mscale: 1.25 }, A5 = { blend: "alpha", fout: 0 };
  const half5 = (TB - 0.16) / 2, WG = (nm, side, t, r0, sp) => ({ name: nm, mesh: "mesh:g3Wing" + side, tex: "tex:g3Feather", ...FLY, ...A5, delay: 0.16 + t * half5, life: half5, px: X0 + t * V0 * half5, s0: t ? 1 : 0.4, roll: r0, spin: sp / half5, spax: "x", bright: 1.1 });
  FX.spiritbird = { name: "Spirit bird", dur: 2.1, cam: { yaw: -52, pitch: -17, dist: 740, tz: 140 }, layers: [
    { name: "Star of the flash", tex: "tex:thinStar", delay: TB, life: 0.42, size: 640, s0: 0.7, s1: 1, ease: "pop", px: X1, pz: 175, bright: 1.6, c0: "#fffff0", c1: "#ffd08a", fout: 0.7 },
    { name: "White heart", tex: "tex:softGlow", delay: TB, life: 0.5, size: 230, s0: 1, s1: 0.7, px: X1, pz: 175, bright: 1.6, c0: "#fff8e8", c1: "#ffd8a0", fout: 0.6 },
    { name: "Petals", tex: "tex:g3Petal", delay: TB, count: 34, life: 0.9, lifeVar: 0.35, size: 24, sizeVar: 0.4, s1: 0.5, px: X1, pz: 175, vel: "radial", flat: 0, speed: 430, speedVar: 0.5, drag: 3, grav: -110, turb: 12, rotRand: true, spin: 280, ...A5, c0: "#ffc4d0", c1: "#ff6a8a", fout: 0.1 },
    { name: "Burst of spikes", tex: "tex:g3BurstSpikes", dis: "tex:fromCenter", delay: TB, life: 0.34, size: 430, s0: 0.45, s1: 1.1, px: X1, pz: 175, spin: 30, ...A5, bright: 1.15, d1: 1, dfrom: 0.4, dtail: 0, dsoft: 0.25 },
    { name: "Second burst, turned", tex: "tex:g3BurstSpikes", dis: "tex:fromCenter", delay: TB + 0.06, life: 0.42, size: 520, s0: 0.45, s1: 1, px: X1, pz: 175, rot: 100, spin: -20, ...A5, c0: "#ff8a92", c1: "#c82848", alpha: 0.8, d1: 1, dfrom: 0.25, dtail: 0, dsoft: 0.3 },
    { name: "Flash of long rays", tex: "tex:g3FlashRays", delay: TB + 0.16, life: 0.72, size: 800, s0: 0.7, s1: 1.15, ease: "pop", px: X1, pz: 185, spin: 7, ...A5, c1: "#7fe0a0", fin: 0.12, fout: 0.55 },
    { name: "Red light", tex: "tex:softGlow", delay: TB, life: 0.45, size: 560, s0: 0.6, s1: 1.1, px: X1, pz: 175, bright: 0.8, c0: "#ff4a5a", c1: "#c81c44", fout: 0.8 },
    { name: "Green flaps thrown outside", tex: "tex:g3Petal", delay: TB + 0.04, count: 14, life: 0.5, lifeVar: 0.3, size: 92, sizeVar: 0.4, s0: 0.5, s1: 1, px: X1, pz: 175, shape: "sphere", radius: 80, vel: "radial", flat: 0, speed: 480, speedVar: 0.3, drag: 4, rotRand: true, spin: 120, ...A5, c0: "#2c9a5a", c1: "#1a6a4c", alpha: 0.9, fout: 0.4 },
    { name: "Heart that gets hot", tex: "tex:softGlow", delay: 0.42, life: TB - 0.42, size: 190, s0: 0.5, s1: 1.2, ease: "lin", px: X0 + V0 * 0.26 + 8, pz: 178, vel: "conex", cone: 0, speed: V0, speedVar: 0, bright: 1.7, c0: "#ff9a20", c1: "#ff8418", fin: 0.35, fout: 0 },
    { name: "Embers of the heart", tex: "tex:softDot", spawn: "rate", rate: 45, emit: TB - 0.6, delay: 0.55, emx: V0, life: 0.4, lifeVar: 0.4, size: 7, sizeVar: 0.5, s1: 0.2, px: X0 + V0 * 0.39, pz: 176, shape: "sphere", radius: 16, vel: "conex", cone: 100, speed: 60, bright: 3, c0: "#ffc050", c1: "#ff5a18", fout: 0.4 },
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
    { name: "Flash on the ground", tex: "tex:softGlow", delay: TB, life: 0.6, size: 700, px: X1, pz: 3, ...G, bright: 0.45, c0: "#ffa090", c1: "#6ad08a", fout: 0.85 } ] };

  /*NEXT*/
  Object.assign(AF.refEffects, FX);
})();
