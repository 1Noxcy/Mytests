/* VFX All-in-One · presets-game-1.js (v138) — effects learned from game clips: fire, light and machines. Textures, flipbooks, meshes, nodes and effects.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Effects are added to AF.refEffects. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q || !AF.refEffects) return;
  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { sweep, move, merge, cyl, arc, fade, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial, all } = Q;
  const add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), k = (n, v) => n("constant", { value: v }), xy = (n, c) => [n("split", {}, {}), c], uvn = (n, x, y, uv) => n("uv", { tileX: x, tileY: y }, uv ? { uv } : {}), min = (n, a, b) => n("min", {}, { a, b });
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };

  /* ======== nodes ======== */
  AF.registerTextureGlsl(`
/* ---- presets-game-1.js ---- */
float g1_ss(float a, float b, float x){ float t=clamp((x-a)/(abs(b-a)<1e-6?1e-6:b-a),0.,1.); return t*t*(3.-2.*t); }
/* Painted puffs: round lobes that hide each other. A = lobes across, lobes up, size, light ; B = seed, soft. Returns (shade, random, crease). Seamless */
vec3 g1_puffs(vec2 uv, vec4 A, vec2 B){ vec2 per=max(vec2(1.),floor(A.xy+0.5)), x=uv*per, c=floor(x); float K=mix(60.,5.,clamp(B.y,0.,1.)), W=0., sh=0., id=0., z1=-9., z2=-9.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=c+vec2(float(i),float(j)); vec3 h=hcell(vec3(mod(g,per),21.),B.x); vec2 d=x-g-0.5-(h.xy-0.5)*0.75; float r=A.z*(0.6+0.55*h.z), l=length(d)/r; if(l>1.) continue;
    float z=sqrt(1.-l*l)*r*(0.55+0.6*B.y)+(h.z*0.7+fract(h.x*7.7)*0.5)*(1.-0.45*B.y), w=exp((z-1.)*K)*smoothstep(1.,1.-0.35*B.y-1e-3,l); W+=w; sh+=w*clamp(0.5+0.5*(d.y/r*0.8-d.x/r*0.25)*A.w+0.12-0.35*pow(l,5.),0.,1.); id+=w*fract(h.y*9.3); if(z>z1){ z2=z1; z1=z; } else z2=max(z2,z); }
  return W<1e-9?vec3(0.):vec3(sh/W,id/W,exp(-(z1-z2)*9.)); }
/* Flame web: threads joined in wide knots, broken here and there. A = cells across, cells up, thickness, knots ; B = broken, seed. Seamless */
float g1_web(vec2 uv, vec4 A, vec2 B){ vec2 per=max(vec2(1.),floor(A.xy+0.5)), x=uv*per, c=floor(x); float d1=9., d2=9., d3=9.; vec2 m=vec2(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=c+vec2(float(i),float(j)); vec3 h=hcell(vec3(mod(g,per),23.),B.y); vec2 q=x-g-0.5-(h.xy-0.5)*0.85; float d=length(q); if(d<d1){ d3=d2; d2=d1; d1=d; m=h.xy; } else if(d<d2){ d3=d2; d2=d; } else if(d<d3) d3=d; }
  float n=0.5+0.5*pnoise(vec3(uv*per*0.5*2.,1.7),vec3(per,4.),B.y), w=A.z*(0.25+1.2*n)*(1.+A.w*3.*exp(-(d3-d1)*7.))*(1.-B.x*g1_ss(0.42,0.68,n)); return clamp((w-(d2-d1))/max(w*0.6,1e-3),0.,1.)*step(1e-3,w); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), vk = (c, ...q) => q.length === 1 ? c.p(q[0]) : `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return {
      g1_puffs: { title: "Painted Puffs", cat: "gen", kw: "puffs smoke cloud cumulus lobes toon fire painted seamless flow nuage fumée",
        desc: "Round lobes that hide each other, each one lit from above, like a hand painted cloud. Crease is 1 where two lobes meet: good for a glow between them. Seamless both ways: let it rise with Speed Y for the body of a wall of fire or of a column of smoke.",
        inputs: [UVIN], outputs: [F("out", "Shade"), F("id", "Random"), F("crease", "Crease")],
        params: [R("nx", "Lobes across", 1, 16, 1, 4, "How many lobes across the frame."), R("ny", "Lobes up", 1, 16, 1, 4, "How many lobes from the bottom to the top."), R("size", "Size", 0.4, 1.6, 0.01, 1.05, "Size of a lobe. Under 0.8 there are holes between them."), R("light", "Light", 0, 2, 0.01, 1, "Difference between the lit top and the dark foot of a lobe."), SEED, R("soft", "Soft", 0, 1, 0.01, 0, "0 = every lobe has a drawn border. 1 = the lobes melt into each other, like a thick cloud.")],
        code: c => { const e = `g1_puffs(${c.in("uv")}, ${vk(c, "nx", "ny", "size", "light")}, ${vk(c, "seed", "soft")})`; return { out: `(${e}.x)`, id: `(${e}.y)`, crease: `(${e}.z)` }; } },
      g1_web: { title: "Flame Web", cat: "gen", kw: "web veins threads fire lava flame net melted strands toile veines filaments",
        desc: "Threads that join in wide knots and break here and there: the hot veins inside a wall of fire, melted strands, sticky liquid. Seamless both ways. More cells across than up gives tall flames.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("nx", "Cells across", 1, 16, 1, 5, "How many holes across the frame."), R("ny", "Cells up", 1, 16, 1, 3, "How many holes from the bottom to the top."), R("thick", "Thickness", 0.01, 0.6, 0.005, 0.09, "Thickness of the threads."), R("knot", "Knots", 0, 3, 0.01, 1, "How much a thread swells where it meets another one."), R("broken", "Broken", 0, 1, 0.01, 0.8, "Part of the threads that is cut."), SEED],
        code: c => `g1_web(${c.in("uv")}, ${vk(c, "nx", "ny", "thick", "knot")}, ${vk(c, "broken", "seed")})` },
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    g1_puffs: "The body of a wall of fire or of a cloud: plug Shade into Value, two colors in the ramp, and let it rise with Speed Y in the Effect workspace.",
    g1_web: "Hot veins over a body of fire: bend it first with a Warp on UV, then let it rise a little faster than the body."
  });

  /* ======== curtain of flame ======== */
  tex("g1Puffs", "Puffs of a wall of fire (seamless)", n => {
    const w = n("warp", { strength: 0.012, wscale: 4, evolve: 0, seed: 2 }), a = n("g1_puffs", { nx: 4, ny: 4, size: 1.15, light: 1.15, seed: 7, soft: 0.62 }, { uv: w }), b = n("g1_puffs", { nx: 8, ny: 8, size: 1.1, light: 1, seed: 3, soft: 0.6 }, { uv: w });
    // hot light shows here and there between the puffs
    const spots = n("ax_wnoise", { kind: "smooth", freq: 6, oct: 2, warp: 0.3, evolve: 0, seed: 15 }), hot = mul(n, remap(n, [a, "crease"], 0.3, 1, { curve: "in", pow: 1.6 }), remap(n, spots, 0.55, 0.8, { o1: 0.82 })), v = add(n, mul(n, a, 0.85), add(n, mul(n, b, 0.28), sub(n, mul(n, [a, "id"], 0.12), k(n, 0.2))));
    n("output", COLOR([[0, "#3e0c22"], [0.25, "#6c1a30"], [0.5, "#a83646"], [0.75, "#cc5452"], [0.88, "#ff5a48"], [1, "#ffa060"]], { edge: 0 }), { value: max(n, mul(n, v, 0.8), hot), alpha: k(n, 1) });
  }, WRAP);
  tex("g1Veins", "Veins of a wall of fire (seamless)", n => {
    const w = n("warp", { strength: 0.09, wscale: 3, evolve: 0, seed: 5 }); n("output", MASK({ edge: 0 }), { value: n("g1_web", { nx: 6, ny: 2, thick: 0.075, knot: 1.6, broken: 0.9, seed: 4 }, { uv: w }) });
  }, WRAP);
  // a ragged sheet, and outside of it a band of thorns with small holes. The picture is 2.4 times wider on the mesh
  tex("g1Torn", "Torn sheet (mask: thorny top and sides, small holes)", n => {
    const x = xy(n, "x"), y = xy(n, "y"), side = mul(n, min(n, x, sub(n, k(n, 1), x)), 2.4), d = min(n, side, sub(n, k(n, 1), y)), a = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.55, evolve: 0, seed: 11 }, { uv: uvn(n, 3, 1) }), foot = remap(n, y, 0, 0.12, { o0: 0.15 });
    const w = n("warp", { strength: 0.03, wscale: 5, evolve: 0, seed: 9 }, { uv: uvn(n, 1, 1) }), web = n("g1_web", { nx: 26, ny: 9, thick: 0.24, knot: 1.6, broken: 0.35, seed: 12 }, { uv: w }), e = sub(n, d, mul(n, mul(n, a, 0.17), foot)), sheet = remap(n, sub(n, e, mul(n, k(n, 0.055), foot)), 0, 0.01), thorns = mul(n, remap(n, web, 0.3, 0.5), remap(n, sub(n, e, k(n, 0.004)), -0.01, 0.004));
    n("output", MASK({ edge: 0 }), { value: max(n, sheet, thorns) });
  });
  tex("g1Heat", "Heat at the foot of a wall of fire", n => n("output", COLOR([[0, "#cc3c52"], [0.35, "#e2574e"], [0.68, "#f98a5c"], [0.88, "#ffc27c"], [1, "#ffecb0"]], { edge: 0 }), { value: remap(n, xy(n, "y"), 0.62, 0.02, { curve: "in", pow: 1.7 }), alpha: remap(n, xy(n, "y"), 0.62, 0.16) }));
  tex("g1VeinFade", "Veins, where (mask: strong at the foot)", n => n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, xy(n, "y"), 0.6, 0.2), remap(n, xy(n, "x"), 0.01, 0.04)) }));
  // white = comes first: the foot before the top, the left before the right
  tex("g1Rise", "Rising front (dissolve map: foot and left first)", n => {
    const a = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.5, evolve: 0, seed: 19 }, { uv: uvn(n, 3, 1) }), v = sub(n, sub(n, k(n, 1), mul(n, xy(n, "y"), 0.62)), mul(n, xy(n, "x"), 0.2)); n("output", MASK({ edge: 0 }), { value: sub(n, v, mul(n, a, 0.17)) });
  });
  tex("g1RunLine", "Running front (dissolve map: from the left to the right)", n => { const a = n("ax_wnoise", { kind: "ridged", freq: 3, oct: 3, warp: 0.5, evolve: 0, seed: 6 }, { uv: uvn(n, 3, 1) }), y = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }); n("output", MASK({ edge: 0 }), { value: sub(n, sub(n, sub(n, k(n, 1), mul(n, xy(n, "x"), 0.8)), mul(n, a, 0.08)), mul(n, y, 0.2)) }); });
  tex("g1FireLine", "Line of fire on the ground (hot core, licks)", n => {
    const y = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), a = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 3, warp: 0.6, evolve: 0, seed: 8 }, { uv: uvn(n, 3, 1) }), r = add(n, y, mul(n, sub(n, k(n, 1), a), 0.22)), v = max(n, remap(n, y, 0.13, 0.02), remap(n, r, 0.4, 0.12, { o1: 0.75 }));
    n("output", COLOR([[0, "#c81e2c"], [0.35, "#ff5a3a"], [0.65, "#ffb45a"], [1, "#fff4c0"]], { edge: 0 }), { value: v, alpha: remap(n, v, 0.02, 0.4) });
  }, WRAP);
  tex("g1LineEnds", "Pointed ends (mask for a strip)", n => { const x = xy(n, "x"), y = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), e = mul(n, remap(n, x, 0, 0.16, { curve: "out", pow: 2 }), remap(n, x, 1, 0.84, { curve: "out", pow: 2 })); n("output", MASK({ edge: 0 }), { value: remap(n, sub(n, mul(n, e, 0.52), y), 0, 0.1) }); });
  tex("g1Licks", "Last flames (torn tongues, tiles in U)", n => {
    const w = n("warp", { strength: 0.03, wscale: 5, evolve: 0, seed: 3 }), t = n("pt_tongues", { count: 15, height: 0.95, hrand: 0.75, width: 0.75, lean: 0.4, wave: 0.7, sharp: 0.9, seed: 8 }, { uv: w });
    n("output", COLOR([[0, "#ffe9a0"], [0.3, "#ff9a5a"], [0.7, "#e8505a"], [1, "#b83352"]], { edge: 0 }), { value: xy(n, "y"), alpha: remap(n, t, 0.02, 0.12) });
  }, WRAP);
  // the line on the ground, seen from above: right = +Y, up = +X
  const bent = (n, d) => n("mcedit", { plane: "xz", size: 900, res: 16, mode: "smooth", uePlane: true, closed: false, pts: [[-0.16 + d, -0.98, 1], [0.06 + d, -0.6, 1], [0.16 + d, -0.1, 1], [0.04 + d, 0.4, 1], [-0.2 + d, 0.82, 1], [-0.36 + d, 0.98, 1]] });
  const wall = (n, h, d, p) => sweep(n, bent(n, d), RIB, Object.assign({ width: h, segs: 72, wsegs: 6, shape: "const", roll: 90, double: false }, p));
  mesh("g1Wall", "Curved wall (stands on the ground)", n => wall(n, 390, 0));
  mesh("g1WallLow", "Curved low wall", n => wall(n, 105, 0.012));
  mesh("g1WallLine", "Curved strip on the ground", n => move(n, wall(n, 120, 0, { roll: 0, align: "center", wsegs: 2 }), { uz: 4 }));

  /* ======== blinding flare ======== */
  tex("g1FlareHeart", "Heart of a flare (dark center, red spikes)", n => {
    const r = n("ax_remap", { i0: 1, i1: 0, curve: "lin" }, { x: radial(n) }), st = n("ax_rays", { count: 13, width: 0.5, wrand: 0.6, inner: 0.03, len: 0.4, lrand: 0.6, taper: 1, soft: 0.5, flick: 0, seed: 6 }), halo = remap(n, r, 0.95, 0.1, { curve: "in", pow: 2.4, o1: 0.62 }), rim = mul(n, remap(n, r, 0.1, 0.15), remap(n, r, 0.36, 0.17)), v = max(n, max(n, halo, mul(n, st, remap(n, r, 0.95, 0.2, { o1: 0.85 }))), rim);
    n("output", COLOR([[0, "#2a0206"], [0.25, "#a80e18"], [0.55, "#ff3a2a"], [0.8, "#ff9a5a"], [1, "#fff0c8"]], { edge: 0.01 }), { value: mul(n, v, remap(n, r, 0.085, 0.14)), alpha: max(n, remap(n, v, 0.03, 0.4), remap(n, r, 0.14, 0.12)) });
  });
  tex("g1FlareRing", "Thin ring of a flare", n => n("output", MASK({ edge: 0.01 }), { value: max(n, glow(n, ring(n, 0.44, 0.006, 0.003), 14, 0.6), mul(n, n("ms_shape", { kind: "slash", size: 0.44, thick: 0.03, span: 100, taper: 1.3, soft: 0.006, rot: 60 }), 0.9)) }));
  tex("g1FlareTail", "Tail of a flare (thin line in a red haze)", n => {
    const y = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), core = remap(n, y, 0.13, 0.03), halo = remap(n, y, 0.5, 0, { curve: "in", pow: 2.4, o1: 0.5 }), v = mul(n, max(n, core, halo), remap(n, xy(n, "x"), 0, 1, { o0: 0.3, curve: "in", pow: 1.5 }));
    n("output", COLOR([[0, "#5a0410"], [0.35, "#e01822"], [0.7, "#ff6a42"], [1, "#fff0d0"]], { edge: 0 }), { value: v, alpha: remap(n, v, 0.01, 0.4) });
  }, WRAP);
  const rays = (n, p, uv) => n("ax_rays", Object.assign({ count: 24, width: 0.6, wrand: 0.7, inner: 0, len: 0.5, lrand: 0.35, taper: 0, soft: 0.9, flick: 0, seed: 3 }, p), uv ? { uv } : {});
  const blind = (key, name, seed, c, w, low, ramp) => tex(key, name, n => {
    const r = radial(n), a = rays(n, { count: c, width: w, seed }), b = mul(n, rays(n, { count: c * 2 + 3, width: 0.45, seed: seed + 9, lrand: 0.6 }), 0.6), fall = remap(n, r, 0.02, 0.85, { curve: "in", pow: 0.8, o0: 0 }), core = remap(n, r, 0.76, 1, { curve: "in", pow: 1.5 }), halo = remap(n, r, 0.05, 1, { curve: "in", pow: 1.7, o1: 0.6 });
    const cut = low ? remap(n, xy(n, "y"), 0.26, 0.46) : k(n, 1), v = add(n, mul(n, mul(n, mul(n, max(n, a, b), 0.72), fall), cut), add(n, mul(n, halo, cut), core)); n("output", COLOR(ramp || [[0, "#5a1a18"], [0.22, "#c4523e"], [0.48, "#f8866a"], [0.76, "#ffba8a"], [1, "#ffffc0"]], { edge: 0.01 }), { value: mul(n, v, 0.92), alpha: remap(n, v, 0.04, 0.5) });
  });
  // long thin rays of very different widths and lengths: no round border
  const longRays = (key, name, seed, p) => tex(key, name, n => {
    const r = radial(n), L = (c, w, sd, o1, len) => mul(n, rays(n, { count: c, width: w, wrand: 0.85, len, lrand: 0.85, soft: 1, seed: sd }), o1), far = remap(n, r, 0, 0.8, { curve: "in", pow: 1.15 }), st = max(n, max(n, L(p.big, 0.34, seed, 1, 0.5), L(p.big * 2 + 1, 0.3, seed + 5, 0.8, 0.5)), L(p.big * 4 + 3, 0.34, seed + 9, 0.5, 0.42));
    const core = remap(n, r, 0.8, 1, { curve: "in", pow: 1.7 }), halo = remap(n, r, 0.35, 1, { curve: "in", pow: 1.9, o1: 0.5 }), low = remap(n, xy(n, "y"), 0.31, 0.47), v = add(n, mul(n, mul(n, mul(n, st, far), low), p.k), add(n, mul(n, halo, remap(n, xy(n, "y"), 0.28, 0.46)), core));
    n("output", COLOR([[0, "#a84a3c"], [0.2, "#e87858"], [0.45, "#ff9a70"], [0.72, "#ffc888"], [1, "#fff6a4"]], { edge: 0.01 }), { value: v, alpha: remap(n, v, 0.02, 0.42) });
  });
  longRays("g1BlindRays", "Blinding rays (cream heart, thin coral rays)", 4, { big: 9, k: 1.25 });
  longRays("g1BlindRaysB", "Blinding rays, second drawing", 31, { big: 7, k: 1.05 });
  tex("g1Veil", "Soft light, nothing below (for a light above the ground)", n => n("output", MASK({ edge: 0.01 }), { value: mul(n, remap(n, radial(n), 0, 1, { curve: "in", pow: 1.8 }), remap(n, xy(n, "y"), 0.28, 0.56)) }));
  tex("g1RayGone", "Rays leave one by one (dissolve map)", n => { const r = radial(n), a = rays(n, { count: 26, width: 1, wrand: 0.9, soft: 0.6, lrand: 0, seed: 22 }), b = rays(n, { count: 11, width: 1, wrand: 0.9, soft: 0.8, lrand: 0, seed: 8 }); n("output", MASK({ edge: 0 }), { value: add(n, add(n, mul(n, a, 0.3), mul(n, b, 0.25)), mul(n, r, 0.45)) }); });
  tex("g1RedWedges", "Red wedges of light (burst)", n => { const r = radial(n), a = rays(n, { count: 13, width: 0.8, wrand: 0.8, lrand: 0.7, soft: 0.35, seed: 14 }), f = mul(n, a, remap(n, r, 0.03, 0.6)); n("output", COLOR([[0, "#c01a1a"], [0.4, "#ff4a34"], [0.75, "#ff9a60"], [1, "#fff2b0"]], { edge: 0.01 }), { value: mul(n, a, remap(n, r, 0, 0.9, { o0: 0.2 })), alpha: f }); });
  // the path of the orb: straight at first, then it bends more and more. From the start (0, 0) to 500 cm away, 85° to the side
  mesh("g1BentPath", "Path that bends to the side (thin tail)", n => { const c = n("mcspiral", { turns: 85 / 360, r0: 0, r1: 500, h: 0, res: 128, dir: "cw", ua0: 0 }), S = roll => sweep(n, c, RIB, { align: "center", width: 54, segs: 96, wsegs: 2, shape: "ramp", wStart: 0.25, wEnd: 1, ease: "lin", roll }); return merge(n, S(0), S(90)); });
  tex("g1PathTime", "When the orb passes (dissolve map for a bent path)", n => n("output", MASK({ edge: 0 }), { value: sub(n, k(n, 1), n("power", { in_b: 0.8 }, { a: xy(n, "x") })) }));

  /* ======== piercing beam ======== */
  AF.registerTextureGlsl(`
/* Ribbons of electricity: a bent path with corners, wide here and thin there. A = ribbons, bend, thickness, corners ; B = glow, drawings, seed, lean ; rnd = round corners. The path goes up from the bottom to the top */
float g1_ribbons(vec2 uv, vec4 A, vec4 B, float rnd){ float n=max(1.,floor(A.x+0.5)), o=0., f=floor(uT*max(B.y,1.)*0.9999), m=max(2.,floor(A.w+0.5));
  for(int q=0;q<8;q++){ float i=float(q); if(i>=n) break; float y=uv.y*m, c=floor(y), t=fract(y), sd=B.z+f*17.+i*5.; float a=hcell(vec3(c,i,31.),sd).x-0.5, b=hcell(vec3(c+1.,i,31.),sd).x-0.5, w=hcell(vec3(c,i,33.),sd).y, w1=hcell(vec3(c+1.,i,33.),sd).y;
    float ts=mix(t,t*t*(3.-2.*t),rnd), sk=mix(1.,6.*t*(1.-t),rnd), env=sin(3.1416*pow(clamp(uv.y,0.,1.),1.+0.35*rnd)), x=uv.x-0.5-(i-(n-1.)*0.5)*0.16*env-mix(a,b,ts)*A.y*mix(env,1.,0.25*(1.-rnd))-B.w*0.25*sin(uv.y*3.1416), sl=abs((b-a)*A.y*m*sk), th=A.z*(0.3+1.4*pow(mix(w,w1,t),1.6))*pow(env,0.6); float d=abs(x)/sqrt(1.+sl*sl*0.6);
    o=max(o,max(1.-smoothstep(th*0.3,th,d),B.x*exp(-max(d-th,0.)/0.028)*pow(env,0.5)*0.55)); }
  return clamp(o,0.,1.); }
/* Gate of electricity: a torn web of threads that turns around a hot heart, thick knots where threads meet. A = cells around, turns, thickness, ragged ; B = heart, drawings, seed. Bright in the middle */
float g1_gate(vec2 uv, vec4 A, vec3 B){ vec2 p=uv-0.5; float r=length(p)*2., an=atan(p.y,p.x)/TAU+0.5, f=floor(uT*max(B.y,1.)*0.9999), n=max(3.,floor(A.x+0.5));
  float z1=pnoise(vec3(an*6.,r*2.5,f*1.7),vec3(6.,64.,64.),B.z), z2=pnoise(vec3(an*14.,r*7.,f*2.3+9.),vec3(14.,64.,64.),B.z+3.), rr=r+A.w*(0.07*z1+0.025*z2);
  float web=g1_web(vec2(an+A.y*r+0.01*A.w*z2,rr*0.8+f*0.37),vec4(n,3.,A.z*mix(1.7,0.75,g1_ss(0.2,0.9,r))*g1_ss(1.,0.82,rr)*g1_ss(B.x*0.6,B.x*1.3,rr),1.6),vec2(g1_ss(0.45,1.,r)*0.95,B.z+f*3.));
  float h=abs(rr-B.x)/(B.x*(0.34+0.5*max(0.,z1+0.35))); float ey=1.-smoothstep(0.75,1.05,h); return clamp(max(web,ey),0.,1.)*mix(1.,0.72,g1_ss(0.25,0.9,r))*g1_ss(1.,0.95,r); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), DR = R("frames", "Drawings", 1, 16, 1, 4, "How many different drawings during the animation. Give the same number of frames to the flipbook."), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return {
      g1_ribbons: { title: "Electric Ribbons", cat: "gen", anim: true, kw: "electric ribbon lightning energy arc charge plasma thick éclair ruban arc électrique énergie",
        desc: "Thick ribbons of electricity, drawn by hand style: wide in one place, thin in the next one, with corners. Both ends are pointed. They go from the bottom to the top. Each drawing is another one: use it as a flipbook without blending.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Ribbons", 1, 8, 1, 1, "How many ribbons side by side."), R("bend", "Bend", 0, 1, 0.01, 0.4, "How far the path goes to the sides."), R("thick", "Thickness", 0.002, 0.15, 0.001, 0.04, "Thickness in the widest place."), R("corners", "Corners", 2, 16, 1, 5, "How many straight pieces."), R("glow", "Glow", 0, 1.5, 0.01, 0.6, "A soft light around the ribbon."), DR, SEED, R("lean", "Bow", -1, 1, 0.01, 0, "Bends the whole ribbon like a bow."), R("round", "Round corners", 0, 1, 0.01, 0, "0 = a zigzag, 1 = a soft wave that flows.")],
        code: c => `g1_ribbons(${c.in("uv")}, ${vk(c, "count", "bend", "thick", "corners")}, ${vk(c, "glow", "frames", "seed", "lean")}, ${c.p("round")})` },
      g1_gate: { title: "Electric Gate", cat: "gen", anim: true, kw: "gate portal impact hole swirl electricity ring spiral energy shot wall portail impact spirale électricité",
        desc: "The mark of a beam on a wall: a torn web of electricity that turns around a hot heart, with thick knots where the threads meet. The middle is brighter than the border. Each drawing is another one: use it as a flipbook without blending.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("arms", "Cells around", 3, 16, 1, 7, "How many holes of the web around the heart."), R("turns", "Turn", -2, 2, 0.01, 0.6, "How much the web turns between the heart and the border."), R("thick", "Thickness", 0.01, 0.4, 0.005, 0.12, "Thickness of the threads."), R("rough", "Ragged", 0, 2, 0.01, 1, "How much the threads are torn."), R("eye", "Heart", 0.02, 0.6, 0.005, 0.2, "Size of the hot heart."), DR, SEED],
        code: c => `g1_gate(${c.in("uv")}, ${vk(c, "arms", "turns", "thick", "rough")}, ${vk(c, "eye", "frames", "seed")})` }
    };
  });
  Object.assign(AF.nodeGuide, {
    g1_ribbons: "The charge of a weapon, an arc between two poles: a flipbook of 4 to 8 drawings on sprites or on a flat ribbon, dark blue at the border and white inside.",
    g1_gate: "Put it on a disc that faces the beam, where the beam goes through a wall: 4 drawings, then a dissolve."
  });
  const VOLT = [[0, "#1a10a0"], [0.3, "#3a34ff"], [0.55, "#28a4ff"], [0.78, "#7cf4ff"], [1, "#ffffff"]];
  blind("g1BlueStar", "Star of electricity (white heart, blue rays)", 52, 14, 0.5, true, VOLT);
  book("g1Ribbons", "Electric ribbons 4×2 (thick, 8 drawings)", { cols: 4, rows: 2, cell: 512, fps: 18 }, n => { const g = max(n, n("g1_ribbons", { count: 1, bend: 0.5, thick: 0.05, corners: 4, glow: 0.9, frames: 8, seed: 5, lean: 0.5, round: 0.85 }), mul(n, n("g1_ribbons", { count: 1, bend: 0.62, thick: 0.014, corners: 6, glow: 0.7, frames: 8, seed: 23, lean: 0.3, round: 0.3 }), 0.9)); n("output", COLOR(VOLT, { edge: 0.01 }), { value: g, alpha: remap(n, g, 0.02, 0.4) }); });
  book("g1RibbonsThin", "Electric ribbons 4×2 (thin, 8 drawings)", { cols: 4, rows: 2, cell: 384, fps: 18 }, n => { const g = n("g1_ribbons", { count: 1, bend: 0.34, thick: 0.026, corners: 7, glow: 0.8, frames: 8, seed: 12, lean: 0 }); n("output", COLOR(VOLT, { edge: 0.01 }), { value: g, alpha: remap(n, g, 0.03, 0.5) }); });
  book("g1Gate", "Electric gate 2×2 (4 drawings)", { cols: 2, rows: 2, cell: 768, fps: 14 }, n => { const g = n("g1_gate", { arms: 6, turns: 0.24, thick: 0.095, rough: 1.7, eye: 0.17, frames: 4, seed: 7 }), v = glow(n, mul(n, g, remap(n, radial(n), 0, 0.75, { o0: 0.5 })), 26, 0.9); n("output", COLOR([[0, "#1a10a0"], [0.2, "#2040ff"], [0.42, "#1c9cff"], [0.6, "#4ae0ff"], [0.8, "#c8fcff"], [1, "#ffffff"]], { edge: 0.01 }), { value: v, alpha: remap(n, v, 0.04, 0.45) }); });
  // the beam: flat colors with clean borders, like the drawing of a cartoon. U along the beam, V across
  tex("g1BeamFlat", "Beam, flat colors (tile in U)", n => {
    const nz = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 3, warp: 0.4, evolve: 0, seed: 5 }, { uv: uvn(n, 2, 1) }), y = add(n, n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), mul(n, sub(n, nz, k(n, 0.5)), 0.14));
    const v = add(n, mul(n, remap(n, y, 0.135, 0.12), 0.45), add(n, mul(n, remap(n, y, 0.38, 0.365), 0.3), mul(n, remap(n, y, 0.5, 0.36, { curve: "in", pow: 1.6 }), 0.25)));
    n("output", COLOR([[0, "#1410c0"], [0.25, "#2a2cff"], [0.4, "#1c7cff"], [0.56, "#38c4ff"], [0.75, "#c8fbff"], [1, "#ffffff"]], { edge: 0 }), { value: v, alpha: remap(n, v, 0, 0.16) });
  }, WRAP);
  tex("g1BeamEnds", "Pointed ends of a beam (mask)", n => { const x = xy(n, "x"), y = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }), e = mul(n, remap(n, x, 0, 0.16, { curve: "out", pow: 2 }), remap(n, x, 1, 0.72, { curve: "out", pow: 2 })); n("output", MASK({ edge: 0 }), { value: remap(n, sub(n, mul(n, e, 0.54), y), 0, 0.05) }); });
  tex("g1Needles", "Needles of light along a line (tile in U)", n => {
    const b = n("pt_bars", { count: 7, width: 0.14, wrand: 0.7, soft: 0.6, seed: 6 }, { uv: n("rotator", { turns: 0, angle: 90 }) }), a = n("ax_wnoise", { kind: "smooth", freq: 2, oct: 2, warp: 0.2, evolve: 0, seed: 9 }, { uv: uvn(n, 1, 7) }); n("output", MASK({ edge: 0 }), { value: mul(n, b, remap(n, a, 0.4, 0.75)) });
  }, WRAP);
  tex("g1HexMark", "Aiming circle (broken arcs)", n => {
    // a clear border, a thin veil inside
    const S = (size, thick, span, rot) => n("ms_shape", { kind: "slash", size, thick, span, taper: 0.35, soft: 0.003, rot }), A = (size, thick, span, rot) => sub(n, S(size, thick, span, rot), mul(n, S(size - 0.007, thick - 0.014, span - 7, rot), 0.72)), v = max(n, A(0.45, 0.07, 128, 0), A(0.44, 0.05, 96, 140), A(0.45, 0.07, 70, 246), mul(n, ring(n, 0.475, 0.003, 0.0015), 0.7), A(0.27, 0.06, 74, 60), A(0.27, 0.06, 74, 180), A(0.27, 0.06, 74, 300));
    n("output", MASK({ edge: 0.01 }), { value: glow(n, v, 9, 0.35) });
  });
  const LINE = (n, x0, x1, p, y, z) => sweep(n, n("mcline", { ux0: x0, uy0: y || 0, uz0: z || 0, ux1: x1, uy1: y || 0, uz1: z || 0, n: 2 }), RIB, Object.assign({ align: "center", width: 100, segs: 48, wsegs: 2, shape: "const", ease: "inout" }, p));
  mesh("g1BeamCards", "Beam along X (3 crossed cards, 10 m)", n => merge(n, LINE(n, 0, 1000, { width: 125 }), LINE(n, 0, 1000, { roll: 60, width: 125 }), LINE(n, 0, 1000, { roll: 120, width: 125 })));
  mesh("g1Arrow", "Arrow of light (flame along X, 1.6 m)", n => { const S = roll => sweep(n, n("mcline", { ux0: -115, uy0: 0, uz0: 0, ux1: 45, uy1: 0, uz1: 0, n: 2 }), RIB, { align: "center", width: 46, roll, segs: 32, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out" }); return merge(n, S(0), S(60), S(120)); });
  mesh("g1BeamScars", "Scars of a beam (flat bands around a line, 10 m)", n => all(n, [[0, 14, 34, 9, 30], [40, 10, 26, 4, 100], [-30, -34, 22, 6, 150], [-46, 26, 10, 2.5, 60], [22, -44, 12, 3, 20], [6, 52, 14, 3, 0]].map(([y, z, , w, roll], i) => LINE(n, 20 + i * 12, 960 - i * 40, { width: w * 2.2, roll, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5 }, y, z))));
  mesh("g1DiscX", "Disc that faces X (1 m)", n => n("mdisc", { ro: 50, ri: 0, seg: 48, rings: 2, orient: "front", uvmode: "planar", ustart: -180 }));
  mesh("g1BeamFloor", "Light under a beam (strip on the ground, 10 m)", n => LINE(n, -60, 1040, { width: 420 }));
  tex("g1FloorGlow", "Long soft light", n => { const x = xy(n, "x"), y = n("abs", {}, { x: sub(n, xy(n, "y"), k(n, 0.5)) }); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, y, 0.5, 0, { curve: "in", pow: 2.2 }), mul(n, remap(n, x, 0, 0.25), remap(n, x, 1, 0.6))) }); });

  /* ======== rolling bombardment ======== */
  AF.registerTextureGlsl(`
/* Column of shards, one shot: blades shoot up, break into kites from the top to the bottom, then the pieces fall apart. A = shards across, shards up, width, scatter ; B = lines, seed. Returns (heat, mask, line, random) */
vec4 g1_shards(vec2 uv, vec4 A, vec2 B){ float T=uT, up=1.-pow(1.-clamp((T+0.06)/0.24,0.,1.),2.5), brk=g1_ss(0.14,0.5,T), fall=g1_ss(0.45,1.,T); vec4 o=vec4(0.); float best=-1.; vec2 per=vec2(floor(A.x+0.5),floor(A.y+0.5)); float asp=per.y/per.x;
  vec2 g=vec2((uv.x-0.5)/max(A.z,0.05)+0.5,uv.y)*per, c=floor(g);
  for(int j=-4;j<=2;j++) for(int i=-1;i<=1;i++){ vec2 id=c+vec2(float(i),float(j)); if(id.x<0.||id.x>=per.x||id.y<0.||id.y>=per.y) continue; vec3 h=hcell(vec3(id,41.),B.y), k=hcell(vec3(id,43.),B.y); float v=(id.y+0.5)/per.y, lane=abs((id.x+0.5)/per.x-0.5)*2.;
    float top=(1.-0.45*lane*lane-0.22*h.z)*up; if(v>top) continue; float e=fall*A.w; vec2 ctr=id+0.5+(h.xy-0.5)*vec2(0.55,0.8)+vec2((h.x-0.5)*2.2*e,(k.x-0.35)*1.6*e-1.2*e*e); vec2 q=g-ctr; float a=(k.y-0.5)*(0.5+2.6*brk*A.w+4.*fall*A.w); q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
    float gone=g1_ss(0.42+0.42*k.z,0.58+0.42*k.z,T), s=(0.62+0.4*h.z)*mix(1.0,0.95,brk)*(1.-0.95*gone), ln=mix(2.6,1.05,brk)*(0.8+0.5*h.y); vec2 m=abs(q); float up2=q.y>0.?ln:ln*0.62, d=1.-m.x/(s*0.62)-m.y/(s*up2);
    if(d>0.&&h.z+k.x>best){ best=h.z+k.x; float hot=clamp(1.1-v*2.1-0.22*brk+0.5*(1.-up),0.,1.), side=q.x>0.?0.16:-0.08, fl=q.y<0.?0.1:0.; o.x=clamp(hot+side*0.6+fl+(k.z-0.5)*0.3,0.,1.); o.y=1.; o.z=step(1.-B.x,fract(k.x*7.3))*(1.-g1_ss(0.1,0.24,d))*g1_ss(0.12,0.3,T); o.w=k.y*0.8+(q.x>0.?0.2:0.); } }
  return o; }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return { g1_shards: { title: "Shard Column", cat: "gen", anim: true, kw: "shards column explosion facets crystal low poly geyser blast debris kite éclats colonne explosion facettes",
      desc: "An explosion drawn with flat shards: blades shoot up from the ground, break into kites, then the pieces turn, fall and vanish. Heat is 1 at the foot and 0 at the top; Line is the border of a few pieces; Random is one value per side of a piece. One shot.",
      inputs: [UVIN], outputs: [F("out", "Mask"), F("heat", "Heat"), F("line", "Line"), F("id", "Random")],
      params: [R("nx", "Shards across", 1, 10, 1, 3, "How many shards side by side."), R("ny", "Shards up", 2, 24, 1, 9, "How many shards from the foot to the top."), R("width", "Width", 0.1, 1, 0.01, 0.55, "Width of the column."), R("scatter", "Scatter", 0, 2, 0.01, 1, "How far the pieces go at the end."), R("lines", "Lines", 0, 1, 0.01, 0.3, "Part of the pieces that has a bright border."), SEED],
      code: c => { const e = `g1_shards(${c.in("uv")}, ${vk(c, "nx", "ny", "width", "scatter")}, ${vk(c, "lines", "seed")})`; return { out: `(${e}.y)`, heat: `(${e}.x)`, line: `(${e}.z)`, id: `(${e}.w)` }; } } };
  });
  Object.assign(AF.nodeGuide, { g1_shards: "Two or three of these flipbooks with other seeds, stood on the ground in a row: a rolling bombardment. Add a flash and real fire at the foot." });
  AF.registerTextureGlsl(`
/* Tower of facets, one shot: a stack of arrow heads made of flat triangles shoots up, holds, then every triangle shrinks away. A = triangles across, rows, width, floors ; B = lines, seed. Returns (mask, height, line, random) */
float g1_colW(vec2 q, vec2 A, float sd, float top){ float k=q.y*A.y+0.35+abs(q.x)/A.x*0.9, c=floor(k), t=fract(k); vec3 h=hcell(vec3(c,3.,61.),sd); float w=mix(1.,0.5,t)*(0.7+0.32*h.x)*(0.72+0.42*g1_ss(0.25,0.8,q.y)); return A.x*min(w,clamp((top-q.y)*4.2,0.,1.)); }
vec4 g1_column(vec2 uv, vec4 A, vec2 B){ float T=uT, up=1.-pow(1.-clamp((T+0.05)/0.2,0.,1.),2.2), brk=g1_ss(0.42,1.,T), n=max(2.,A.x), m=max(3.,floor(A.y+0.5)); vec2 q=vec2((uv.x-0.5)/(1.+0.55*brk),uv.y+0.05*brk*brk);
  float yy=q.y*m+3.6*abs(q.x+0.04), j=floor(yy), t=fract(yy); float s0=hcell(vec3(j,5.,62.),B.y).x, s1=hcell(vec3(j+1.,5.,62.),B.y).x, sh=mix(s0,s1,t)*0.8, a=q.x*n/A.z*0.5+sh+t*0.5, c=floor(a), f=fract(a); bool u=f+t<1.;
  float tc=u?0.3333:0.6667, xc=(c+(u?0.3333:0.6667)-tc*0.5-mix(s0,s1,tc)*0.8)/n*A.z*2., yc=(j+tc)/m; vec3 h=hcell(vec3(c,j*2.+(u?1.:0.),63.),B.y); float e=3.*(u?min(min(f,t),1.-t-f):min(min(1.-f,1.-t),f+t-1.));
  float sd=B.y, in1=(1.-smoothstep(0.,0.006,abs(q.x)-0.5*g1_colW(vec2(q.x+0.12*A.z*(h.z-0.5),q.y),vec2(A.z,A.w),sd,up*0.98)))*step(q.y,up*0.972), late=0.45+0.3*yc+0.25*h.y, gone=clamp((T-late+0.12)/0.32,0.,1.); float ms=in1*smoothstep(gone*1.02-0.001,gone*1.02+0.05,e+0.05*(1.-step(0.001,gone)));
  float ln=0.; if(B.x>0.){ float K=A.w*1.35, k=q.y*K, ck=floor(k), tk=fract(k); for(int i=0;i<2;i++){ float o0=float(i)*mod(ck,2.), o1=float(i)*mod(ck+1.,2.); float p0=(hcell(vec3(ck,o0,65.),sd).x-0.5)*A.z*1.1, p1=(hcell(vec3(ck+1.,o1,65.),sd).x-0.5)*A.z*1.1, on=step(hcell(vec3(ck,float(i),66.),sd).y,B.x), th=0.008*(0.6+0.8*hcell(vec3(ck,float(i),67.),sd).z)*(1.-g1_ss(0.45,0.8,T)); float d=abs(q.x-mix(p0,p1,tk))/sqrt(1.+(p1-p0)*(p1-p0)*K*K*0.2);
      ln=max(ln,on*(1.-smoothstep(th*0.6,th+0.003,d))*step(0.001,th)*step((ck+1.)/K,up*0.98)*step(0.12,q.y)); } ln*=g1_ss(0.08,0.14,T); }
  return vec4(max(ms,ln),clamp(yc,0.,1.),ln,h.x); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return { g1_column: { title: "Facet Tower", cat: "gen", anim: true, kw: "tower column pillar facets triangles low poly explosion geyser crystal lightning tour colonne facettes triangles explosion",
      desc: "A tall narrow tower made of flat triangles: arrow heads stacked on each other, with a pointed top. It shoots up, holds, then every triangle shrinks and leaves its neighbours. Broken lines of light climb on it. Height is 0 at the foot and 1 at the top, one value per triangle; Random is one value per triangle. One shot. Made for a tall sprite (Stretch 2.5).",
      inputs: [UVIN], outputs: [F("out", "Mask"), F("height", "Height"), F("line", "Line"), F("id", "Random")],
      params: [R("nx", "Triangles across", 1, 12, 0.5, 4, "How many triangles in the width of the tower."), R("ny", "Rows", 3, 40, 1, 16, "How many rows of triangles from the foot to the top."), R("width", "Width", 0.05, 1, 0.01, 0.42, "Width of the tower."), R("floors", "Arrow heads", 1, 12, 1, 5, "How many arrow heads are stacked."), R("lines", "Lines", 0, 1, 0.01, 0.6, "Part of the lines of light that is drawn. 0 = none."), SEED],
      code: c => { const e = `g1_column(${c.in("uv")}, ${vk(c, "nx", "ny", "width", "floors")}, ${vk(c, "lines", "seed")})`; return { out: `(${e}.x)`, height: `(${e}.y)`, line: `(${e}.z)`, id: `(${e}.w)` }; } } };
  });
  Object.assign(AF.nodeGuide, { g1_column: "Plug Height into a Remap for the heat of the foot, add a little of Random so that every triangle has its own color, then add Line. Stand the flipbook on the ground with Anchor at the bottom." });
  // heat gives the light, the random value turns some pieces purple or burnt orange
  const shards = (key, name, seed, o, hot) => book(key, name, { cols: 4, rows: 4, cell: 512, fps: 24 }, n => {
    const s = n("g1_shards", Object.assign({ nx: 3, ny: 11, width: 0.52, scatter: 1, lines: 0.34, seed }, o)), cool = mul(n, remap(n, n("time", {}), 0.05, 0.55), 0.3);
    const v = max(n, add(n, hot ? add(n, mul(n, [s, "heat"], 0.25), mul(n, remap(n, n("time", {}), 0.25, 0.95, { o0: 0.5, o1: 0.14 }), 1)) : mul(n, sub(n, [s, "heat"], cool), 0.68), mul(n, [s, "id"], 0.3)), mul(n, [s, "line"], 0.98));
    n("output", COLOR([[0, "#1a1226"], [0.12, "#33265a"], [0.22, "#54407e"], [0.3, "#3a1c30"], [0.4, "#8a3a22"], [0.52, "#d8662a"], [0.68, "#ffb13a"], [0.85, "#ffe67a"], [1, "#fffbd0"]], { edge: 0 }), { value: v, alpha: hot ? mul(n, s, remap(n, sub(n, xy(n, "y"), mul(n, n("power", { in_b: 2 }, { a: n("abs", {}, { x: sub(n, xy(n, "x"), k(n, 0.5)) }) }), 1.3)), 0.02, 0.05)) : s });
  });
  const tower = (key, name, seed) => book(key, name, { cols: 5, rows: 4, cell: 512, fps: 24 }, n => {
    const s = n("g1_column", { nx: 6, ny: 12, width: 0.6, floors: 5, lines: 0.6, seed }), h = [s, "height"], hot = remap(n, h, 0.62, 0, { curve: "in", pow: 1.5, o1: 0.62 }), foot = remap(n, h, 0.24, 0.04, { o1: 0.2 });
    // some triangles stay burnt orange high in the purple
    const burnt = mul(n, mul(n, remap(n, [s, "id"], 0.6, 0.72), remap(n, h, 0.74, 0.42)), 0.34), v = max(n, add(n, add(n, max(n, hot, burnt), foot), mul(n, sub(n, [s, "id"], k(n, 0.15)), 0.26)), mul(n, [s, "line"], 0.93));
    n("output", COLOR([[0, "#1a1028"], [0.1, "#2b1b4a"], [0.2, "#4c3a78"], [0.27, "#33182c"], [0.36, "#7c2c1e"], [0.5, "#c8521e"], [0.66, "#ff8f2a"], [0.82, "#ffcf4a"], [1, "#fff6b8"]], { edge: 0 }), { value: v, alpha: s });
  });
  tower("g1TowerA", "Tower of facets 5×4", 3); tower("g1TowerB", "Tower of facets 5×4, second drawing", 17); tower("g1TowerC", "Tower of facets 5×4, third drawing", 41);
  // v142: no thin line on top, tones that stay visible on a black stage: lavender planes against violet ones
  const tower2 = (key, name, seed) => book(key, name, { cols: 5, rows: 4, cell: 512, fps: 24 }, n => {
    const s = n("g1_column", { nx: 7, ny: 14, width: 0.62, floors: 5, lines: 0, seed }), h = [s, "height"], id = [s, "id"], hot = remap(n, h, 0.72, 0, { curve: "in", pow: 1.3, o1: 0.7 }), burnt = mul(n, mul(n, remap(n, id, 0.55, 0.68), remap(n, h, 0.86, 0.5)), 0.42);
    n("output", COLOR([[0, "#2a1c4c"], [0.12, "#412c78"], [0.24, "#6046a4"], [0.31, "#8468c0"], [0.36, "#642038"], [0.44, "#a8341c"], [0.56, "#e8641a"], [0.7, "#ff9c30"], [0.85, "#ffd45c"], [1, "#fff6c0"]], { edge: 0 }), { value: add(n, max(n, hot, burnt), mul(n, id, 0.31)), alpha: s });
  });
  // one tall splinter instead of stacked arrow heads (they read as a fir tree), big facets that do not end in thin strips
  const tower3 = (key, name, seed, o) => book(key, name, { cols: 5, rows: 4, cell: 512, fps: 24 }, n => {
    const s = n("g1_column", { nx: 4, ny: 8, width: 0.62, floors: 1, lines: 0, seed, ...o }), h = [s, "height"], id = [s, "id"], hot = remap(n, h, 0.72, 0, { curve: "in", pow: 1.3, o1: 0.7 }), burnt = mul(n, mul(n, remap(n, id, 0.55, 0.68), remap(n, h, 0.86, 0.5)), 0.42);
    n("output", COLOR([[0, "#2a1c4c"], [0.12, "#412c78"], [0.24, "#6046a4"], [0.31, "#8468c0"], [0.36, "#642038"], [0.44, "#a8341c"], [0.56, "#e8641a"], [0.7, "#ff9c30"], [0.85, "#ffd45c"], [1, "#fff6c0"]], { edge: 0 }), { value: add(n, max(n, hot, burnt), mul(n, id, 0.31)), alpha: s });
  });
  tower3("g1SpireA", "Spire of big facets 5×4", 3); tower3("g1SpireB", "Spire of big facets 5×4, second drawing", 17, { nx: 5 }); tower3("g1SpireC", "Spire of big facets 5×4, third drawing", 41, { ny: 7 });
  tower2("g1ColumnA", "Tower of wide facets 5×4", 3); tower2("g1ColumnB", "Tower of wide facets 5×4, second drawing", 17); tower2("g1ColumnC", "Tower of wide facets 5×4, third drawing", 41);
  shards("g1ShardsFire", "Fire of shards 4×4 (low and hot)", 29, { nx: 7, ny: 5, width: 0.8, scatter: 1.3, lines: 0.2 }, true);
  tex("g1Lane", "Lane of a strike (border, arrows that show the way)", n => {
    const x = xy(n, "x"), y = xy(n, "y"), ay = n("abs", {}, { x: sub(n, y, k(n, 0.5)) }), ax = n("abs", {}, { x: sub(n, x, k(n, 0.5)) }), line = (v, at, w) => remap(n, n("abs", {}, { x: sub(n, v, k(n, at)) }), w, w * 0.55), inY = remap(n, ay, 0.466, 0.46), inX = remap(n, ax, 0.4925, 0.491);
    const border = max(n, mul(n, line(ay, 0.45, 0.012), inX), mul(n, line(ax, 0.489, 0.0035), inY)), f = n("frac", {}, { x: add(n, add(n, mul(n, x, 7), k(n, 0.18)), mul(n, ay, 2.1)) }), ch = mul(n, mul(n, remap(n, f, 0.5, 0.53), remap(n, f, 0.74, 0.71)), remap(n, ay, 0.24, 0.23)), veil = mul(n, mul(n, inX, inY), 0.03);
    n("output", MASK({ edge: 0 }), { value: max(n, max(n, border, mul(n, ch, 0.42)), veil) });
  });
  mesh("g1LaneCard", "Lane on the ground (10 m × 3.2 m)", n => LINE(n, -500, 500, { width: 320 }));

  /* ======== signal cage ======== */
  AF.registerTextureGlsl(`
/* Glitch patches: big flat pieces of a screen, each one with its own gray and its own lines. A = patches, width, height, lines ; B = contrast, slant, drawings, seed ; C = proportion of the surface, spread at the border. Returns (shade, mask, side, random). Tiles in U */
vec4 g1_patches(vec2 uv, vec4 A, vec4 B, vec2 C){ float n=max(1.,floor(A.x+0.5)), F=max(1.,floor(B.z+0.5)), f=floor(uT*F*0.9999), asp=max(C.x,0.1); vec4 o=vec4(0.);
  for(int q=0;q<16;q++){ float i=float(q); if(i>=n) break; float ph=floor((f+fract(i*0.618)*3.)/3.)*step(1.5,F); vec3 h=hcell(vec3(i,ph,51.),B.w), k=hcell(vec3(i,ph,53.),B.w), m=hcell(vec3(i,ph,55.),B.w);
    vec2 s=vec2(A.y*(0.35+0.65*h.z)/2.,A.z*(0.3+0.7*k.z)/2.), d=vec2(fract(uv.x-h.x+0.5)-0.5,uv.y-mix(0.02,0.98,h.y)); d.x+=(d.y*(k.x-0.5)*2.+d.y*d.y*sign(k.y-0.5)*1.2)*B.y/asp; d.y+=d.x*asp*(m.x-0.5)*0.35*B.y; vec2 e=s-abs(d); float aa=0.0022; float in1=smoothstep(0.,aa,e.x)*smoothstep(0.,aa*asp,e.y);
    float a=floor(m.y*6.)*0.5236, l=0.5+0.5*sin(dot(vec2(d.x*asp,d.y),vec2(cos(a),sin(a)))*A.w*(m.z>0.75?0.45:1.)*TAU); float sh=mix(0.5,h.y*0.35+k.x*0.65,B.x)*(0.8+0.32*l)+0.1*(d.y/s.y);
    float wd=C.y/asp, side=(1.-smoothstep(0.,wd,s.x+d.x))-(1.-smoothstep(0.,wd,s.x-d.x)); o=mix(o,vec4(sh,1.,side,m.x),in1); }
  return o; }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return { g1_patches: { title: "Glitch Patches", cat: "gen", anim: true, kw: "glitch patches hologram screen digital cyber interference hatch lines shield bug pièces écran hologramme",
      desc: "Big flat pieces of a broken screen over each other, each one with its own gray and its own fine lines. With several drawings the pieces jump, a few at a time. Side is 1 on the left border of a piece and -1 on its right border: two colors for a split of the light. Tiles in U.",
      inputs: [UVIN], outputs: [F("out", "Shade"), F("mask", "Mask"), F("side", "Side"), F("id", "Random")],
      params: [R("count", "Patches", 1, 16, 1, 12, "How many pieces."), R("w", "Width", 0.02, 1, 0.01, 0.25, "Width of the largest piece. 1 = the whole picture."), R("h", "Height", 0.02, 1, 0.01, 0.5, "Height of the largest piece."), R("lines", "Lines", 2, 80, 1, 30, "How many fine lines from the bottom to the top."), R("contrast", "Contrast", 0, 1, 0.01, 1, "0 = all the pieces have the same gray."), R("slant", "Slant", 0, 2, 0.01, 1, "0 = straight boxes. High = leaning and bent sides."), R("frames", "Drawings", 1, 32, 1, 1, "How many different drawings during the animation. 1 = still. Give the same number of frames to the flipbook."), R("asp", "Surface proportion", 0.2, 10, 0.1, 1, "Width of the surface divided by its height: 4.4 for a cylinder that is 4.4 times longer around than high. It keeps the lines even."), R("side", "Side width", 0, 0.3, 0.005, 0.05, "Width of the colored border."), SEED],
      code: c => { const e = `g1_patches(${c.in("uv")}, ${vk(c, "count", "w", "h", "lines")}, ${vk(c, "contrast", "slant", "frames", "seed")}, ${vk(c, "asp", "side")})`; return { out: `(${e}.x)`, mask: `(${e}.y)`, side: `(${e}.z)`, id: `(${e}.w)` }; } } };
  });
  Object.assign(AF.nodeGuide, { g1_patches: "A hologram that glitches: a flipbook of 8 drawings on a cylinder or on a shield, without blending. Its Random output is a good Dissolve texture: the pieces come one by one." });
  const CYL = { asp: 4.4, lines: 34 }, sat = (n, x) => n("saturate", {}, { x });
  // the top is torn into thin slanted lines: tx = how many lines around
  const lines = (n, tx, ty) => { const f = n("frac", {}, { x: add(n, mul(n, xy(n, "x"), tx), mul(n, xy(n, "y"), ty)) }); return mul(n, n("abs", {}, { x: sub(n, f, k(n, 0.5)) }), 2); }, tornTop = (n, tx, from) => remap(n, sub(n, add(n, lines(n, tx, 36), k(n, 0.12)), mul(n, remap(n, xy(n, "y"), from, 1, { curve: "lin" }), 1.25)), -0.12, 0.12);
  const pieces = n => n("g1_patches", { count: 8, w: 0.36, h: 0.4, contrast: 1, slant: 1, frames: 6, side: 0.2, seed: 6, lines: 40, asp: 2.2 });
  book("g1CagePatches", "Pieces of a broken screen 2×3 (6 drawings, tile in U)", { cols: 2, rows: 3, cell: 1024, fps: 4 }, n => {
    const p = pieces(n), v = remap(n, p, 0.12, 0.95, { curve: "lin" }); n("output", COLOR([[0, "#74757a"], [0.45, "#a9aaad"], [0.75, "#dcdddf"], [1, "#ffffff"]], { edge: 0 }), { value: v, alpha: mul(n, mul(n, [p, "mask"], 0.88), tornTop(n, 14, 0.66)) });
  });
  // yellow on the left of a piece, violet on its right, both very soft
  book("g1CageFringe", "Split light on the pieces 2×3 (yellow left, violet right)", { cols: 2, rows: 3, cell: 512, fps: 4 }, n => {
    const p = pieces(n), sd = [p, "side"], some = remap(n, [p, "id"], 0.42, 0.5), am = n("power", { in_b: 1.4 }, { a: n("abs", {}, { x: sd }) }); n("output", COLOR([[0, "#5a44f0"], [0.35, "#a89cf4"], [0.5, "#ffffff"], [0.65, "#f6f4a0"], [1, "#f4ee3a"]], { edge: 0 }), { value: remap(n, sd, -1, 1, { curve: "lin" }), alpha: mul(n, mul(n, am, some), remap(n, xy(n, "y"), 0.95, 0.75)) });
  });
  tex("g1CageOrder", "Pieces, one by one (dissolve map, tiles in U)", n => { const a = n("g1_patches", { count: 16, w: 0.3, h: 0.6, contrast: 1, slant: 0.8, frames: 1, side: 0, seed: 21, ...CYL }), l = n("ax_wnoise", { kind: "smooth", freq: 3, oct: 1, warp: 0.1, evolve: 0, seed: 2 }); n("output", MASK({ edge: 0 }), { value: add(n, mul(n, [a, "id"], 0.7), mul(n, l, 0.25)) }); }, WRAP);
  tex("g1CageWall", "Wall of a hologram (gray, fine lines, torn top)", n => {
    const a = n("g1_patches", { count: 14, w: 0.5, h: 0.95, contrast: 0.4, slant: 1, frames: 1, side: 0, seed: 9, asp: 4.4, lines: 46 }), v = add(n, mul(n, remap(n, a, 0.2, 0.8, { curve: "lin" }), 0.6), mul(n, lines(n, 40, 44), 0.22)); n("output", COLOR([[0, "#6c6d70"], [0.5, "#a4a5a7"], [1, "#dfe0e2"]], { edge: 0 }), { value: v, alpha: mul(n, tornTop(n, 28, 0.7), 0.97) });
  }, WRAP);
  tex("g1CageFoot", "Light at the foot of a hologram", n => { const y = xy(n, "y"), v = mul(n, remap(n, y, 0.5, 0, { curve: "in", pow: 2 }), add(n, mul(n, lines(n, 28, 36), 0.25), k(n, 0.8))); n("output", COLOR([[0, "#000000"], [0.15, "#0c2c50"], [0.5, "#5ab0e8"], [1, "#e8faff"]], { edge: 0 }), { value: v, alpha: k(n, 1) }); }, WRAP);
  tex("g1CageSides", "Yellow on the left, violet on the right (for MatCap)", n => { const x = xy(n, "x"), E = i => remap(n, x, 0.5 + i * 0.2, 0.5 + i * 0.49, { o1: 0.5, curve: "in", pow: 1.5 }), v = add(n, sub(n, k(n, 0.5), E(-1)), E(1)); n("output", COLOR([[0, "#f8f04a"], [0.22, "#8a8850"], [0.38, "#2c2c26"], [0.5, "#000000"], [0.62, "#2a2838"], [0.78, "#5c54a0"], [1, "#6446ff"]], { edge: 0 }), { value: v, alpha: k(n, 1) }); });
  tex("g1CageFloor", "Ring of a trap (thin circles, wires to the center)", n => {
    const r = n("ax_rays", { count: 6, width: 0.03, wrand: 0, inner: 0.03, len: 0.43, lrand: 0.25, taper: 0.4, soft: 0.3, flick: 0, seed: 4 }), A = (size, thick, span, rot) => n("ms_shape", { kind: "slash", size, thick, span, taper: 0.4, soft: 0.003, rot }), v = max(n, ring(n, 0.46, 0.006, 0.003), mul(n, ring(n, 0.435, 0.002, 0.002), 0.7), A(0.478, 0.008, 60, 20), A(0.478, 0.008, 45, 150), A(0.478, 0.008, 70, 260), mul(n, r, 0.7), mul(n, ring(n, 0.07, 0.004, 0.002), 0.9), mul(n, remap(n, radial(n), 0.02, 0.16, { curve: "bump" }), 0.35));
    n("output", MASK({ edge: 0.01 }), { value: glow(n, v, 12, 0.6) });
  });
  mesh("g1CageCyl", "Cylinder of a cage (2.3 m × 3.3 m)", n => cyl(n, 230, 230, 330, { seg: 96, hseg: 12 }));
  mesh("g1CageDevice", "Small device on the ground", n => merge(n, cyl(n, 15, 11, 7, { seg: 6, hseg: 1, open: false }), move(n, cyl(n, 7, 7, 5, { seg: 24, hseg: 1, open: false }), { uz: 7 }), all(n, [0, 120, 240].map(a => { const A = a * Math.PI / 180; return move(n, cyl(n, 5, 2, 6, { seg: 4, hseg: 1, open: false }), { ux: 18 * Math.cos(A), uy: 18 * Math.sin(A), yaw: a }); }))));

  /* ---- v142: the same cage, as a hologram one can see through ---- */
  const hline = (n, ty, w) => remap(n, lines(n, 0, ty), 1 - w, 1);
  // light only: black is empty. Fine scan lines, tall panels, some of them missing, thin bright borders
  tex("g1HoloWall", "Wall of a hologram (blue, scan lines, missing panels, for Additive)", n => {
    const p = n("g1_patches", { count: 13, w: 0.34, h: 0.5, contrast: 1, slant: 0.7, frames: 1, side: 0.03, seed: 9, asp: 4.4, lines: 0 }), here = remap(n, [p, "id"], 0.3, 0.34), z = n("ax_wnoise", { kind: "smooth", freq: 4, oct: 2, warp: 0.4, evolve: 0, seed: 5 });
    const rim = mul(n, remap(n, n("abs", {}, { x: [p, "side"] }), 0.2, 1), here), body = mul(n, add(n, k(n, 0.1), mul(n, z, 0.2)), add(n, mul(n, here, 0.75), k(n, 0.25))), scan = mul(n, hline(n, 52, 0.45), add(n, mul(n, here, 0.26), k(n, 0.06))), fadeUp = remap(n, xy(n, "y"), 1, 0.45, { o0: 0.12, curve: "lin" });
    n("output", COLOR([[0, "#000000"], [0.12, "#04103a"], [0.3, "#0c3c94"], [0.52, "#1f84d8"], [0.76, "#66d2f8"], [1, "#d8f8ff"]], { edge: 0 }), { value: mul(n, max(n, add(n, body, scan), mul(n, rim, 0.75)), fadeUp), alpha: k(n, 1) });
  }, WRAP);
  book("g1HoloPieces", "Pieces of a hologram 2×3 (bright scan lines, sharp borders, for Additive)", { cols: 2, rows: 3, cell: 1024, fps: 4 }, n => {
    const p = n("g1_patches", { count: 6, w: 0.3, h: 0.3, contrast: 1, slant: 1, frames: 6, side: 0.04, seed: 6, lines: 0, asp: 2.2 }), m = [p, "mask"], rim = remap(n, n("abs", {}, { x: [p, "side"] }), 0.15, 0.9), id = [p, "id"];
    const v = add(n, add(n, mul(n, id, 0.2), mul(n, hline(n, 34, 0.5), add(n, mul(n, id, 0.4), k(n, 0.12)))), mul(n, rim, 0.6));
    n("output", COLOR([[0, "#041440"], [0.25, "#0f52b4"], [0.5, "#38acec"], [0.75, "#a4ecff"], [1, "#f0fdff"]], { edge: 0 }), { value: v, alpha: mul(n, m, remap(n, v, 0, 0.35, { o0: 0.25 })) });
  });
  tex("g1HoloBars", "Bars of a cage of light (tiles in U)", n => {
    const y = xy(n, "y"), f = n("frac", {}, { x: mul(n, xy(n, "x"), 12) }), d = n("abs", {}, { x: sub(n, f, k(n, 0.5)) }), bar = max(n, remap(n, d, 0.035, 0.012), mul(n, remap(n, d, 0.22, 0, { curve: "in", pow: 2 }), 0.28)), R = (at, w) => remap(n, n("abs", {}, { x: sub(n, y, k(n, at)) }), w, w * 0.4);
    const node = mul(n, remap(n, d, 0.13, 0.11), max(n, R(0.965, 0.02), R(0.5, 0.012))), hoop = max(n, R(0.965, 0.006), mul(n, R(0.5, 0.004), 0.7), R(0.02, 0.012));
    n("output", COLOR([[0, "#000000"], [0.2, "#0a3a8c"], [0.55, "#2ea2ee"], [0.8, "#90e8ff"], [1, "#f4feff"]], { edge: 0 }), { value: mul(n, max(n, bar, hoop, node), remap(n, y, 0.985, 0.972)), alpha: k(n, 1) });
  }, WRAP);
  tex("g1HoloSweep", "Reading line of a hologram (one bright line, tiles in V)", n => { const y = xy(n, "y"), v = max(n, mul(n, remap(n, y, 0.33, 0.5, { curve: "in", pow: 3 }), remap(n, y, 0.51, 0.5)), 0); n("output", MASK({ edge: 0 }), { value: v }); }, WRAP);
  /* ======== effects ======== */
  const G = { align: "ground" };
  Object.assign(AF.refEffects, {
    flamecurtain: { name: "Curtain of flame", dur: 4.2, cam: { yaw: -68, pitch: -12, dist: 1080, tz: 165 }, layers: [
      { name: "Red embers", tex: "tex:softDot", spawn: "rate", delay: 0.2, emit: 3, rate: 16, life: 1.1, lifeVar: 0.4, size: 7, sizeVar: 0.5, s1: 0.2, ease: "in", pz: 70, shape: "disc", radius: 390, vel: "cone", cone: 50, speed: 130, speedVar: 0.6, turb: 30, bright: 3.2, c0: "#ff5a3a", c1: "#e0142a", fin: 0.05, fout: 0.3 },
      { name: "Fire on the ground, running", mesh: "mesh:g1WallLine", tex: "tex:g1FireLine", msk: "tex:g1LineEnds", dis: "tex:g1RunLine", life: 0.36, d0: 1, d1: 0, dfrom: 0, dsoft: 0.06, dtail: 0, edge: 2, ce: "#ffb060", blend: "alpha", tileU: 2, panX: 0.5, bright: 1.25, fout: 0 },
      { name: "Fire on the ground", mesh: "mesh:g1WallLine", tex: "tex:g1FireLine", msk: "tex:g1LineEnds", dis: "tex:dissolveWisps", delay: 0.36, life: 3.6, d0: 0, d1: 1, dfrom: 0.86, dsoft: 0.2, dtail: 0.2, blend: "alpha", tileU: 2, panX: 0.5, bright: 1.25, fout: 0 },
      { name: "Last flames", mesh: "mesh:g1WallLow", tex: "tex:g1Licks", dis: "tex:dissolveWisps", dst: "tex:fireTongues", dsU: 0.03, dsV: 0.05, dsT: 2, dsY: 0.8, delay: 3, life: 1.1, d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.1, dtail: 0.5, dax: "b", blend: "alpha", tileU: 2, bright: 1.1, fin: 0.15, fout: 0.3 },
      ...[["rising", 0.12, 0.42, { d0: 1, d1: 0, dfrom: 0 }], ["", 0.54, 3.1, { d0: 0, d1: 1, dfrom: 0.8 }]].flatMap(([w, delay, life, D], i) => {
        const o = { mesh: "mesh:g1Wall", msk: "tex:g1Torn", dis: "tex:g1Rise", dst: "tex:fireTongues", dsT: 2, dsY: 0.55, delay, life, dsoft: 0.03, dtail: 0, blend: "alpha", fout: 0, ...D }, nm = s => w ? s + ", " + w : s;
        return [
          { ...o, name: nm("Hot veins"), tex: "tex:g1Veins", msk: "tex:g1VeinFade", dsU: 0.06, dsV: 0.12, tileU: 2, tileV: 1, panY: 0.42, bright: 1.1, c0: "#ff8a4c", c1: "#ff8a4c" },
          { ...o, name: nm("Heat at the foot"), tex: "tex:g1Heat", dsU: 0.05, dsV: 0.16, bright: 0.95 },
          { ...o, name: nm("Body of the wall"), tex: "tex:g1Puffs", dsU: 0.02, dsV: 0.045, tileU: 3, tileV: 1.3, panY: 0.26, bright: 1 } ]; }),
      { name: "Red light on the ground", tex: "tex:softGlow", delay: 0.05, life: 3.9, size: 800, py: 60, pz: 1, align: "ground", bright: 0.55, c0: "#ff5a34", c1: "#e02a30", fin: 0.08, fout: 0.2 } ] },
    blindingflare: (() => {
      // the orb goes 900 cm/s along X while its path turns: 85° in 0.56 s
      const D = 0.56, W = 152, A = { px: -160, py: -400, pz: 235 }, B = { px: -116, py: 98, pz: 235 }, fly = { ...A, vel: "conex", cone: 0, speed: 893, speedVar: 0, orbit: W, life: D };
      return { name: "Blinding flare", dur: 2.2, cam: { yaw: -68, pitch: -14, dist: 1050, tz: 185 }, layers: [
        { name: "White flash", tex: "tex:softGlow", delay: D, life: 0.12, size: 800, s0: 0.8, s1: 1.2, ...B, blend: "alpha", bright: 1.4, c0: "#fffbd0", c1: "#ffd8a0", fout: 0.7 },
        { name: "Blinding rays", tex: "tex:g1BlindRays", delay: D + 0.02, life: 0.95, size: 800, s0: 1.1, s1: 1.7, ease: "pop", ...B, rot: 10, dis: "tex:g1RayGone", d1: 1, dfrom: 0.45, dsoft: 0.35, dtail: 0, blend: "alpha", bright: 1.02, c0: "#ffffff", c1: "#ff9478", fin: 0.03, fout: 0.2 },
        { name: "Blinding rays, behind", tex: "tex:g1BlindRaysB", dis: "tex:g1RayGone", d1: 1, dfrom: 0.4, dsoft: 0.35, dtail: 0, delay: D + 0.03, life: 0.95, size: 800, s0: 1, s1: 1.85, ease: "pop", ...B, rot: 30, spin: -9, bright: 0.38, c0: "#ffd8b8", c1: "#ff9a7a", fin: 0.05, fout: 0.4 },
        { name: "Red wedges", tex: "tex:g1RedWedges", dis: "tex:g1RayGone", delay: D, life: 0.3, size: 800, s0: 0.5, s1: 1.3, ...B, rot: 75, bright: 1.1, blend: "alpha", d1: 1, dfrom: 0.3, dsoft: 0.3, dtail: 0, fout: 0.3 },
        { name: "Peach veil", tex: "tex:g1Veil", delay: D + 0.06, life: 1.45, size: 800, s0: 1.4, s1: 1.9, ...B, bright: 0.42, c0: "#e88a6a", c1: "#ddb8a4", fin: 0.08, fout: 0.45 },
        { name: "Sparks of the burst", tex: "tex:sparkStreak", delay: D, count: 44, life: 0.75, lifeVar: 0.4, size: 7, stretch: 9, sizeVar: 0.5, s1: 0.1, ease: "lin", ...B, vel: "radial", speed: 1050, speedVar: 0.6, drag: 3, grav: -220, align: "vel", bright: 7, c0: "#fff0c0", c1: "#ff3a1e", fout: 0.4 },
        { name: "Embers that hang", tex: "tex:softDot", delay: D + 0.05, count: 30, life: 1.4, lifeVar: 0.35, size: 8, sizeVar: 0.6, s1: 0, ease: "in", ...B, shape: "sphere", radius: 60, vel: "radial", speed: 260, speedVar: 0.7, drag: 2.4, grav: -40, turb: 25, bright: 3.5, c0: "#ffb070", c1: "#ff2a20", fout: 0.3 },
        { name: "Ring of the flare", tex: "tex:g1FlareRing", ...fly, size: 250, s0: 1, s1: 0.3, ease: "lin", spin: 300, bright: 1.7, c0: "#ff9a5a", c1: "#ffd090", fin: 0.08, fout: 0 },
        { name: "Orb", tex: "tex:g1FlareHeart", ...fly, size: 120, s0: 0.7, s1: 1.25, ease: "in", spin: 500, blend: "alpha", bright: 1.35, fout: 0 },
        { name: "Tail of the orb", mesh: "mesh:g1BentPath", tex: "tex:g1FlareTail", dis: "tex:g1PathTime", ...A, life: D, bright: 1.5, d0: 1, d1: 0, dfrom: 0, dsoft: 0.03, dtail: 0, edge: 4, ce: "#ffb080", fout: 0 },
        { name: "Tail burning out", mesh: "mesh:g1BentPath", tex: "tex:g1FlareTail", dis: "tex:dissolveWisps", ...A, delay: D, life: 0.32, bright: 1.3, d1: 1, dfrom: 0, dsoft: 0.25, dtail: 0.75, dax: "u", fout: 0.3 },
        { name: "Red light of the orb", tex: "tex:softGlow", ...fly, size: 330, bright: 0.45, c0: "#ff2a20", c1: "#ff5a3a", fin: 0.15, fout: 0 },
        { name: "Sparks left on the way", tex: "tex:softDot", spawn: "rate", emit: 0.05, rate: 200, life: 0.6, lifeVar: 0.4, size: 7, sizeVar: 0.5, s1: 0, ease: "in", ...A, vel: "conex", cone: 6, speed: 900, speedVar: 0.05, drag: 0, orbit: W, bright: 3, c0: "#ff9a6a", c1: "#e01820", fout: 0.4 },
        { name: "Light on the ground", tex: "tex:softGlow", delay: D, life: 1.3, size: 800, ...B, pz: 2, ...G, bright: 0.9, c0: "#ffb070", c1: "#e02a20", fin: 0.02, fout: 0.85 },
        { name: "Light on the ground, on the way", tex: "tex:softGlow", size: 300, ...fly, pz: 2, ...G, bright: 0.5, c0: "#ff2a20", c1: "#ff4a30", fin: 0.2, fout: 0 } ] };
    })(),
    piercingbeam: (() => {
      const X = -340, Z = 135, S = 0.8, GATE = { mesh: "mesh:g1DiscX", tex: "g1Gate", dis: "tex:dissolveWisps", sub: "life", step: true, pz: Z, blend: "alpha", s0: 0.5, s1: 1, ease: "pop", d1: 1, dfrom: 0.5, dsoft: 0.1, dtail: 0, edge: 2, ce: "#3a8aff", fout: 0 }, RAY = { tex: "g1Ribbons", sub: "rand", px: X, pz: Z, bottom: true, rotRand: true, stretch: 1.5, blend: "alpha", bright: 1.2, fout: 0 };
      const BEAM = { mesh: "mesh:g1BeamCards", tex: "tex:g1BeamFlat", px: X, pz: Z, mscale: 0.95, blend: "alpha" };
      return { name: "Piercing beam", dur: 2.6, cam: { yaw: -50, pitch: -12, dist: 950, tz: 130 }, layers: [
        { name: "Star of the shot", tex: "tex:g1BlueStar", delay: S, life: 0.2, size: 760, s0: 0.75, s1: 1.1, ease: "pop", px: X + 20, pz: Z, bright: 1.25, fout: 0.5 },
        { name: "Lightning of the shot", ...RAY, delay: S, count: 4, life: 0.16, lifeVar: 0.4, size: 260, sizeVar: 0.3 },
        { name: "Where it goes out", tex: "tex:g1BlueStar", delay: S + 0.03, life: 0.24, size: 420, s0: 0.5, s1: 1.1, ease: "pop", px: 420, pz: Z, rot: 30, bright: 1.2, fout: 0.6 },
        { name: "Beam", ...BEAM, msk: "tex:g1BeamEnds", dis: "tex:beamThin", delay: S, life: 0.6, panX: -4, tileU: 3, bright: 1.2, d1: 1, dfrom: 0.36, dsoft: 0.06, dtail: 0.35, dax: "u", edge: 1.5, ce: "#4a9aff", fout: 0 },
        { name: "Scars of the beam", ...BEAM, mesh: "mesh:g1BeamScars", dis: "tex:dissolveWisps", delay: S + 0.3, life: 1, tileU: 2, panX: -0.6, bright: 1.15, d1: 1, dfrom: 0.15, dsoft: 0.1, dtail: 0.45, dax: "u", fin: 0.05, fout: 0 },
        ...[[-180, 2.1, 0.02], [130, 2.8, 0.05]].map(([px, mscale, d], i) => ({ name: "Shock ring " + (i + 1), mesh: "mesh:g1DiscX", tex: "tex:g1FlareRing", dis: "tex:dissolveWisps", delay: S + d, life: 0.34, mscale, s0: 0.35, s1: 1.3, px, pz: Z, roll: i * 120, bright: 1.7, c0: "#c8faff", c1: "#2a5aff", d1: 1, dfrom: 0.35, dsoft: 0.2, dtail: 0, fout: 0.2 })),
        { name: "Ribbons around the beam", tex: "g1RibbonsThin", sub: "rand", delay: S + 0.02, count: 5, life: 0.4, lifeVar: 0.3, size: 230, sizeVar: 0.3, stretch: 1.6, px: X + 80, pz: Z, vel: "conex", cone: 3, speed: 2200, speedVar: 0.8, drag: 2, align: "vel", blend: "alpha", bright: 1.2, fout: 0 },
        { name: "Gate, near", ...GATE, delay: S + 0.03, life: 1.05, mscale: 2.5, px: -110, bright: 1.2 },
        { name: "Gate, far", ...GATE, delay: S + 0.06, life: 1.35, mscale: 3.6, px: 380, roll: 70, bright: 1.2 },
        { name: "Sparks of the shot", tex: "tex:sparkStreak", delay: S, count: 46, life: 0.6, lifeVar: 0.4, size: 11, stretch: 10, sizeVar: 0.5, s1: 0.1, ease: "lin", px: X, pz: Z, vel: "conex", cone: 26, speed: 1700, speedVar: 0.8, drag: 1.6, align: "vel", bright: 5, c0: "#c8faff", c1: "#3a4aff", fout: 0.4 },
        { name: "Charge, ribbons", ...RAY, spawn: "rate", delay: 0.12, emit: S - 0.16, rate: 26, life: 0.11, lifeVar: 0.3, size: 180, sizeVar: 0.35 },
        { name: "Charge, needles drawn in", tex: "tex:sparkStreak", spawn: "rate", delay: 0.02, emit: S - 0.26, rate: 46, life: 0.24, lifeVar: 0.2, size: 14, stretch: 13, s0: 1, s1: 0.4, ease: "lin", px: X, pz: Z, shape: "sphere", radius: 290, vel: "radial", speed: -1080, speedVar: 0.1, align: "vel", bright: 5, c0: "#4a2aff", c1: "#8ae8ff", fin: 0.3, fout: 0.1 },
        { name: "Arrow of light", mesh: "mesh:g1Arrow", tex: "tex:g1BeamFlat", dst: "tex:fireTongues", dsU: 0.05, dsV: 0.12, dsT: 2, dsX: 1.5, delay: 0.04, life: S - 0.04, s0: 0.4, s1: 1, ease: "out", px: X, pz: Z, blend: "alpha", panX: 2, bright: 1.2, fin: 0.06, fout: 0 },
        { name: "Charge, heart", tex: "tex:g1BlueStar", life: S, size: 260, s0: 0.15, s1: 1, ease: "in", px: X, pz: Z, spin: 160, bright: 1.1, fin: 0.1, fout: 0 },
        { name: "Charge, halo", tex: "tex:softGlow", life: S, size: 520, s0: 0.3, s1: 1, ease: "in", px: X, pz: Z, bright: 0.6, c0: "#3a1aff", c1: "#2a6aff", fin: 0.2, fout: 0 },
        ...[[-150, 1.7, 0.12, 200], [60, 2.6, 0.26, -150]].map(([px, mscale, delay, spin], i) => ({ name: "Aiming circle " + (i + 1), mesh: "mesh:g1DiscX", tex: "tex:g1HexMark", delay, life: S - delay + 0.04, mscale, s0: 1.4, s1: 0.85, ease: "out", px, pz: Z, spin, spax: "x", bright: 1.5, c0: "#2a3cff", c1: "#5ad0ff", fin: 0.25, fout: 0.06 })),
        { name: "Aiming line", mesh: "mesh:g1BeamCards", tex: "tex:g1Needles", msk: "tex:g1BeamEnds", delay: 0.2, life: S - 0.2, mscale: 0.9, px: X, pz: Z, tileU: 2, panX: -2.4, bright: 0.8, c0: "#3a2aff", c1: "#5ac8ff", fin: 0.5, fout: 0.05 },
        { name: "Light on the ground", mesh: "mesh:g1BeamFloor", tex: "tex:g1FloorGlow", delay: S, life: 1.2, mscale: 0.95, px: X, pz: 3, bright: 0.45, c0: "#3a9aff", c1: "#1a1ad0", fout: 0.8 },
        { name: "Light on the ground, muzzle", tex: "tex:softGlow", life: S + 0.35, size: 560, s0: 0.4, s1: 1, ease: "in", px: X, pz: 2, ...G, bright: 0.7, c0: "#3a1aff", c1: "#2a8aff", fin: 0.2, fout: 0.3 } ] };
    })(),
    rollingstrike: (() => {
      // everything is born on a line that runs forward: 520 cm/s along X
      const S = 0.7, RUN = 1.7, row = (rate, late, more) => ({ spawn: "rate", rate, delay: S + (late || 0), emit: RUN, emx: 520, px: -440, shape: "disc", radius: 95, ...more }), COL = { sub: "life", step: true, bottom: true, blend: "alpha", fout: 0, s0: 1, s1: 1 }, TOWER = (t, late, size) => ({ tex: t, ...row(2.4, late), ...COL, life: 0.95, lifeVar: 0.1, size, sizeVar: 0.16, stretch: 2.2, pz: -8, bright: 1.15, c0: "#ffffff", c1: "#b8a0c0" });
      return { name: "Rolling bombardment", dur: 3.5, cam: { yaw: -58, pitch: -13, dist: 1180, tz: 205 }, layers: [
        { name: "Flash of each hit", tex: "tex:softGlow", ...row(7), life: 0.12, size: 280, pz: 50, bright: 0.8, c0: "#fff0b0", c1: "#ff9a30", fout: 0.8 },
        { name: "Shells that fall", tex: "tex:g4Shard", ...row(9, -0.22), life: 0.22, lifeVar: 0.1, ease: "lin", pz: 620, vel: "cone", cone: 3, speed: -2700, speedVar: 0.05, align: "vel", fout: 0, size: 46, sizeVar: 0.25, stretch: 6, bright: 1.6, c0: "#ffb050", c1: "#ffe090", fin: 0.15 },
        { name: "Fire of shards", tex: "g1ShardsFire", ...row(11), ...COL, life: 0.6, lifeVar: 0.25, size: 150, sizeVar: 0.35, stretch: 0.8, pz: -14, radius: 110, bright: 1.1 },
        { name: "Tower, first drawing", ...TOWER("g1SpireA", 0, 250) },
        { name: "Tower, second drawing", ...TOWER("g1SpireB", 0.14, 220) },
        { name: "Tower, third drawing", ...TOWER("g1SpireC", 0.28, 265) },
        { name: "Hot pieces", mesh: "mesh:iceShard", ...row(24), life: 0.8, lifeVar: 0.3, mscale: 0.24, sizeVar: 0.6, s1: 0.2, ease: "in", pz: 20, vel: "cone", cone: 90, speed: 520, speedVar: 0.5, grav: -1100, rotRand: true, spin: 460, blend: "lit", bright: 2.2, c0: "#ffc050", c1: "#d8501a", fout: 0 },
        { name: "Purple pieces", mesh: "mesh:iceShard", ...row(30, 0.3), life: 0.9, lifeVar: 0.3, mscale: 0.26, sizeVar: 0.6, s1: 0.2, ease: "in", pz: 210, vel: "cone", cone: 200, speed: 240, speedVar: 0.6, grav: -620, rotRand: true, spin: 380, blend: "lit", bright: 1.5, c0: "#6a3ad0", c1: "#2a1a50", fout: 0 },
        { name: "Smoke, lit by the fire", tex: "u3Smoke", ...row(13, 0.25), life: 1.35, lifeVar: 0.25, size: 230, sizeVar: 0.35, s0: 0.45, s1: 1.4, pz: 70, vel: "cone", cone: 30, speed: 210, speedVar: 0.5, drag: 1, rotRand: false, spin: 10, blend: "alpha", bright: 1, c0: "#ffd0b0", c1: "#a488b8", alpha: 0.6, fin: 0.15, fout: 0.6 },
        { name: "Lane, arrows running", mesh: "mesh:g1LaneCard", tex: "tex:g1Lane", dis: "tex:g1RunLine", life: 0.3, pz: 4, d0: 1, d1: 0, dfrom: 0, dsoft: 0.05, dtail: 0, edge: 2, ce: "#fff0b0", bright: 0.95, c0: "#ffc050", c1: "#ffc050", fout: 0 },
        { name: "Lane", mesh: "mesh:g1LaneCard", tex: "tex:g1Lane", dis: "tex:dissolveWisps", delay: 0.3, life: 2.1, pz: 4, d1: 1, dfrom: 0.2, dsoft: 0.1, dtail: 0.85, dax: "u", edge: 1.5, ce: "#ff8a30", bright: 0.95, c0: "#ffc050", c1: "#ff9a40", fout: 0 },
        { name: "Embers in the ground", tex: "tex:blastEmbers", ...row(7), radius: 60, life: 1.3, lifeVar: 0.2, size: 260, rotRand: true, pz: 3, ...G, bright: 1, duo: true, c0: "#ffc050", c1: "#ff5a18", c2: "#8a1400", cmix: 1.3, fout: 0.8 },
        { name: "Light on the ground", tex: "tex:softGlow", ...row(8), life: 0.5, size: 460, pz: 2, ...G, bright: 0.5, c0: "#ffa040", c1: "#d84a18", fout: 0.8 },
        { name: "Burnt ground", tex: "tex:blastBurn", ...row(7), radius: 50, life: 1.6, lifeVar: 0.1, size: 330, sizeVar: 0.2, rotRand: true, pz: 1, ...G, blend: "alpha", alpha: 0.85, fin: 0.02, fout: 0.45 } ] };
    })(),
    signalcage: (() => {
      const OPEN = 0.34, SHUT = 0.56, END = 3.1, OUT = 0.5, W = { mesh: "mesh:g1CageCyl", fout: 0, dtail: 0, dis: "tex:g1CageOrder" }, HOLD = { ...W, delay: SHUT, life: END + OUT - SHUT, d0: 0, d1: 1, dfrom: 1 - OUT / (END + OUT - SHUT), dsoft: 0.04, dtail: 0.45, dax: "v" }, GROW = { ...W, delay: OPEN, life: SHUT - OPEN, d0: 1, d1: 0, dfrom: 0, dsoft: 0.04, dtail: 0.2, dax: "v" };
      return { name: "Signal cage", dur: 4, cam: { yaw: -40, pitch: -13, dist: 980, tz: 145 }, layers: [
        { name: "Split of the light on the sides", mesh: "mesh:g1CageCyl", tex: "tex:g1CageSides", cap: true, face1: true, dis: "tex:g1CageOrder", delay: SHUT, life: END + 0.25 - SHUT, mscale: 1.006, d0: 0.26, d1: 1, dfrom: 0.8, dsoft: 0.25, dtail: 0.75, dax: "v", dpX: 0.07, bright: 0.4, fin: 0.05, fout: 0 },
        { name: "Light at the foot, closing", ...GROW, tex: "tex:g1CageFoot", face1: true, mscale: 1.004, bright: 0.6 },
        { name: "Light at the foot", ...HOLD, tex: "tex:g1CageFoot", face1: true, mscale: 1.004, bright: 0.6, tex2: "tex:perlin", t2m: "mul", t2s: 0.4, t2b: 2, t2U: 2, t2X: 0.15 },
        { name: "First pieces in the air", mesh: "mesh:g1CageCyl", tex: "g1HoloPieces", tileU: 2, sub: "life", step: true, dis: "tex:g1CageOrder", delay: 0.26, life: SHUT - 0.26, mscale: 1.05, s0: 1.12, s1: 1, bright: 1, d0: 0.75, d1: 0.1, dfrom: 0, dsoft: 0.03, dtail: 0, fout: 0 },
        { name: "Pieces of the screen", ...HOLD, tex: "g1HoloPieces", tileU: 2, sub: "life", step: true, face1: true, mscale: 1.002, bright: 0.75 },
        { name: "Wall, closing", ...GROW, tex: "tex:g1HoloWall", bright: 1.2 },
        { name: "Wall", ...HOLD, tex: "tex:g1HoloWall", bright: 0.95, panX: 0.012 },
        { name: "Bars, closing", ...GROW, tex: "tex:g1HoloBars", mscale: 1.008, bright: 1.1 },
        { name: "Bars", ...HOLD, tex: "tex:g1HoloBars", mscale: 1.008, bright: 0.8, panX: -0.012 },
        { name: "Reading line that climbs", ...HOLD, tex: "tex:g1HoloSweep", mscale: 1.01, panY: 0.55, bright: 0.42, c0: "#8ae4ff", c1: "#5ab4ff" },
        { name: "Last pieces", mesh: "mesh:g1CageCyl", tex: "g1HoloPieces", tileU: 2, sub: "life", step: true, dis: "tex:g1CageOrder", delay: END + 0.18, life: 0.42, mscale: 1, s1: 1.1, bright: 1.1, d0: 0.35, d1: 1, dfrom: 0.1, dsoft: 0.03, dtail: 0, fout: 0 },
        { name: "Sparks of current", tex: "g1RibbonsThin", sub: "rand", spawn: "rate", delay: 0.05, emit: 0.5, rate: 26, life: 0.09, lifeVar: 0.3, size: 130, sizeVar: 0.5, pz: 40, shape: "disc", radius: 190, rotRand: true, blend: "alpha", bright: 1.2, fout: 0 },
        { name: "Sparks of current, on the border", tex: "g1RibbonsThin", sub: "rand", spawn: "rate", delay: 0.6, emit: 3, rate: 11, life: 0.09, lifeVar: 0.3, size: 80, sizeVar: 0.4, pz: 20, shape: "ring", radius: 250, rotRand: true, blend: "alpha", bright: 1.2, fout: 0 },
        { name: "Dust of light", tex: "tex:softDot", spawn: "rate", delay: 0.4, emit: 2.9, rate: 22, life: 1, lifeVar: 0.4, size: 6, sizeVar: 0.5, s1: 0.2, ease: "in", pz: 6, shape: "ring", radius: 245, vel: "cone", cone: 25, speed: 110, speedVar: 0.6, bright: 2.6, c0: "#c8f0ff", c1: "#3a7aff", fin: 0.1, fout: 0.4 },
        { name: "Shock when it closes", tex: "tex:g1FlareRing", delay: SHUT - 0.08, life: 0.35, size: 560, s0: 0.8, s1: 1.25, pz: 5, ...G, bright: 1.4, c0: "#c8f4ff", c1: "#2a6aff", fout: 0.8 },
        { name: "Device", mesh: "mesh:g1CageDevice", life: 3.85, blend: "lit", bright: 1.4, c0: "#4a5a78", c1: "#4a5a78", s0: 0.4, s1: 1, ease: "pop", fout: 0 },
        { name: "Light of the device", tex: "tex:softGlow", life: 3.8, size: 130, s0: 0.7, pz: 14, bright: 1.1, c0: "#5ae8ff", c1: "#2a8aff", fin: 0.05, fout: 0.15 },
        { name: "Ring opening", tex: "tex:g1CageFloor", dis: "tex:growOut", life: 0.34, delay: 0.08, size: 520, pz: 4, ...G, d0: 1, d1: 0, dfrom: 0, dsoft: 0.1, dtail: 0, edge: 3, ce: "#7ad8ff", bright: 1.3, c0: "#7ad8ff", c1: "#7ad8ff", fout: 0 },
        { name: "Ring", tex: "tex:g1CageFloor", delay: 0.42, life: 3.45, size: 540, pz: 4, spin: 8, ...G, bright: 0.85, c0: "#7ad8ff", c1: "#4aa8ff", fout: 0.1 },
        { name: "Light on the ground", tex: "tex:softGlow", delay: 0.3, life: 3.5, size: 800, pz: 2, ...G, bright: 0.6, c0: "#4aa8ff", c1: "#2a6aff", fin: 0.08, fout: 0.15 } ] };
    })(),
  });
})();
