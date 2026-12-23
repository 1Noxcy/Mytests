/* VFX All-in-One · presets-storm.js (v137) — ice, stone and lightning: textures, meshes and nodes made for the effects redone in v137.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q) return;

  /* ======== nodes: every GLSL function is prefixed sm_ ======== */
  AF.registerTextureGlsl(`
/* ---- presets-storm.js ---- */
float sm_ss(float a, float b, float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
float sm_z1(float t, float i, float s){ float k=floor(t); return mix(hcell(vec3(k,i,21.),s).x,hcell(vec3(k+1.,i,21.),s).x,fract(t))-0.5; }
float sm_zig(float t, float i, float s){ return (sm_z1(t*5.,i,s)+0.4*sm_z1(t*14.+3.,i+40.,s))*sm_ss(0.,0.18,t); }
float sm_line(float d, float w, float g){ return max(sm_ss(0.,1.,clamp((w-d)/max(w*0.7,0.0012)+0.35,0.,1.)),g*exp(-d/(w*2.5+0.004))); }
/* Lightning star: A = bolts, length, length random, thickness ; B = jagged, forks, glow, seed ; ar = angle random */
float sm_bolts(vec2 uv, vec4 A, vec4 B, float ar){ vec2 p=uv-0.5; float n=max(1.,floor(A.x+0.5)), o=0.;
  for(int q=0;q<16;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,22.,3.),B.w), g=hcell(vec3(i,23.,3.),B.w); float a=(i+0.5+(h.x-0.5)*ar)/n*TAU, L=max(A.y*(1.-A.z*h.y),1e-3); vec2 d=vec2(cos(a),sin(a)), r=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)))/L;
    if(r.x>-0.02&&r.x<1.){ float w=A.w*pow(max(1.-r.x,0.),0.8)*(0.6+0.7*h.z); o=max(o,sm_line(abs(r.y-B.x*sm_zig(r.x,i,B.w))*L*0.8,w,B.z*(1.-r.x))*sm_ss(1.,0.93,r.x*1.)); }
    for(int j=0;j<3;j++){ float f=float(j); if(f>=B.y) break; vec3 k=hcell(vec3(i,24.+f,3.),B.w); float t0=0.18+0.5*k.x, b=(mod(f+floor(g.x*2.),2.)>0.5?1.:-1.)*(0.45+0.5*k.y), l=(1.-t0)*(0.35+0.5*k.z); vec2 v=r-vec2(t0,B.x*sm_zig(t0,i,B.w)); v=vec2(cos(b)*v.x+sin(b)*v.y,cos(b)*v.y-sin(b)*v.x)/l;
      if(v.x>-0.02&&v.x<1.) o=max(o,sm_line(abs(v.y-B.x*1.2*sm_zig(v.x,i+50.+f*17.,B.w))*l*L*0.8,A.w*(1.-t0)*0.75*pow(max(1.-v.x,0.),0.8),B.z*(1.-v.x)*0.7)*sm_ss(1.,0.93,v.x)); } }
  return o; }
/* Frost ferns: A = arms, length, barbs, angle ; B = thickness, length random, fine barbs, seed */
float sm_fern(vec2 uv, vec4 A, vec4 B){ vec2 p=uv-0.5; float n=max(1.,floor(A.x+0.5)), c0=floor(atan(p.y,p.x)/TAU*n), sn=sin(A.w*TAU/360.), tn=tan(A.w*TAU/360.), o=0.;
  for(int j=-1;j<=1;j++){ float id=mod(c0+float(j),n); vec3 h=hcell(vec3(id,25.,3.),B.w); float a=(c0+float(j)+0.5+0.5*(h.x-0.5))/n*TAU, L=max(A.y*(1.-B.y*h.y),1e-3); vec2 d=vec2(cos(a),sin(a)); float t=dot(p,d)/L, s=dot(p,vec2(-d.y,d.x))/L+0.02*sin(t*9.+h.z*6.);
    if(t<0.||t>1.) continue; float W=B.x/L; o=max(o,sm_ss(1.,0.35,abs(s)/(W*(1.-t)+0.0025)));
    float sd=s>0.?0.5:0., as=abs(s), k=(t-as/tn)*A.z+sd, b=floor(k), tk=(b+0.5-sd)/A.z; if(tk<0.05) continue; vec3 g=hcell(vec3(id,26.+b,sd*2.),B.w); float bl=0.6*(1.-tk)*(0.45+0.55*g.x), al=as/sn, x=(fract(k)-0.5)/A.z*sn; if(al>bl) continue;
    float e=1.-al/bl; o=max(o,sm_ss(1.,0.35,abs(x)/(W*0.7*e+0.002))*(0.5+0.5*e)); float y=(al-abs(x)*1.2)*A.z*3.2, xl=0.3/A.z*e; o=max(o,B.z*0.75*e*sm_ss(0.22,0.05,abs(fract(y)-0.5))*sm_ss(xl,xl*0.5,abs(x))); }
  return o; }
/* Painted puff: round lobes with a light. A = lobes, stretch, size, tail ; B = light angle, seed, blur. Returns (mask, shade) */
vec2 sm_puff(vec2 uv, vec4 A, vec3 B){ vec2 p=uv-0.5; float n=max(1.,floor(A.x+0.5)), m=0., a=B.x*TAU/360.; vec3 N=vec3(p,0.12)/A.z*0.02, L=normalize(vec3(cos(a),sin(a),0.35));
  for(int q=0;q<20;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,27.,3.),B.y), g=hcell(vec3(i,28.,3.),B.y); float k=n>1.?i/(n-1.):0.5, r=A.z*mix(1.-A.w,1.,sqrt(k))*(0.3+0.3*h.y+0.6*(1.-sqrt(g.y))); float an=g.x*TAU; vec2 c=vec2(cos(an),sin(an))*A.z*sqrt(g.y)*mix(1.-A.w,1.,k)*0.95+vec2(0.,(k-0.5)*A.y), d=p-c; float w=r*r-dot(d,d);
    m=max(m,sm_ss(0.,max(B.z,0.002),r-length(d))); if(w>0.){ float y=(sqrt(w)+0.9*A.z*h.z)/A.z; N+=exp(9.*y)*(vec3(d,sqrt(w))/r+vec3(p*0.55/A.z,0.)); } }
  return vec2(m,clamp(0.5+0.5*dot(normalize(N),L),0.,1.)); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing.");
    const vk = (c, ...k) => `vec${k.length}(${k.map(q => c.p(q)).join(",")})`;
    return {
      sm_bolts: { title: "Lightning Star", cat: "gen", anim: true, kw: "lightning bolts star electric arcs ground crawl cracks fissure impact spark thunder éclairs étoile fissures foudre",
        desc: "Thin jagged bolts that leave the center, with forks and pointed tips: a lightning hit, electricity that crawls on the ground, or cracks when it is colored in black. Flicker draws new bolts several times over the animation.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Bolts", 1, 16, 1, 7, "How many bolts leave the center."), R("len", "Length", 0.05, 0.5, 0.005, 0.46, "Length of the longest bolt. 0.5 = up to the border."), R("lrand", "Length random", 0, 1, 0.01, 0.5, "0 = all the same length."), R("thick", "Thickness", 0.001, 0.05, 0.0005, 0.008, "Thickness near the center. The tips are always pointed."),
          R("jag", "Jagged", 0, 1, 0.01, 0.35, "How far the bolts go to the sides."), R("forks", "Forks", 0, 3, 1, 2, "Side branches on each bolt."), R("arand", "Angle random", 0, 2, 0.01, 0.7, "0 = evenly spread around the center."), R("glow", "Glow", 0, 1, 0.01, 0.2, "A soft light around the bolts. 0 for cracks."), R("flick", "Flicker", 0, 32, 1, 0, "How many different drawings over the animation. 0 = always the same."), SEED],
        code: c => `sm_bolts(${c.in("uv")}, ${vk(c, "count", "len", "lrand", "thick")}, vec4(${c.p("jag")},${c.p("forks")},${c.p("glow")},${c.p("seed")}+floor(uT*${c.p("flick")}*0.999)*13.), ${c.p("arand")})` },
      sm_fern: { title: "Frost Ferns", cat: "gen", kw: "frost ice fern snowflake crystal veins dendrite window cold feather givre fougère flocon glace",
        desc: "Feathers of frost that grow from the center, like on a frozen window: a main vein, barbs, and finer barbs on them. With 6 arms and no random it is a snowflake.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Feathers", 1, 24, 1, 9, "How many feathers around the center."), R("len", "Length", 0.05, 0.5, 0.005, 0.47, "Length of the longest one. 0.5 = up to the border."), R("lrand", "Length random", 0, 1, 0.01, 0.4, "0 = all the same length."), R("barbs", "Barbs", 2, 24, 1, 9, "Side branches along a feather."), R("angle", "Barb angle °", 20, 85, 1, 50, "Angle between a barb and its vein. 60 = a snowflake."),
          R("thick", "Thickness", 0.001, 0.05, 0.0005, 0.008, "Thickness of the main vein near the center."), R("fine", "Fine barbs", 0, 1, 0.01, 0.7, "Strength of the smallest barbs."), SEED],
        code: c => `sm_fern(${c.in("uv")}, ${vk(c, "count", "len", "barbs", "angle")}, ${vk(c, "thick", "lrand", "fine", "seed")})` },
      sm_puff: { title: "Painted Puff", cat: "gen", kw: "puff smoke dust cloud toon painted lobes stylized billow light nuage fumée poussière peint",
        desc: "A puff of dust or smoke made of round lobes, lit from the side you choose, like a painted cloud. Mask is the shape, Shade goes from the dark side to the lit side: plug it into Value and color it with the ramp of the Output. A UV Distortion on UV breaks the circles. Good for a Random atlas.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("shade", "Shade")],
        params: [R("count", "Lobes", 1, 20, 1, 14, "How many round lobes."), R("size", "Size", 0.05, 0.4, 0.005, 0.2, "Size of the puff."), R("stretch", "Stretch", 0, 0.8, 0.01, 0.2, "Spreads the lobes from the bottom to the top."), R("tail", "Thin foot", 0, 0.95, 0.01, 0.3, "Smaller lobes at the bottom: a puff thrown upward."), R("light", "Light angle °", -180, 180, 1, 110, "Where the light comes from: 90 = above, -90 = from below (fire)."), R("soft", "Edge blur", 0.002, 0.2, 0.002, 0.02, "Softens the border."), SEED],
        code: c => { const e = `sm_puff(${c.in("uv")}, ${vk(c, "count", "stretch", "size", "tail")}, ${vk(c, "light", "seed", "soft")})`; return { out: `(${e}.x)`, shade: `(${e}.y)` }; } }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    sm_bolts: "The instant of a lightning hit, facing the camera or flat on the ground. In black, on a Translucent layer: the cracks of a heavy blow.",
    sm_fern: "Frost on the ground around an ice spell, on a window, on a shield: Additive over a dark blue ground, with a dissolve to make it melt.",
    sm_puff: "The dust of a heavy blow or a cloud of cold: a Random atlas 2×2 on many particles without random rotation, so that the light stays on the same side."
  });

  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { move, merge, sweep, cyl, fade, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial, gem, all } = Q;
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c];
  const book = (key, name, o, fn, more) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };
  const smooth = (n, freq, seed, p, uv) => n("ax_wnoise", Object.assign({ kind: "smooth", freq, oct: 3, warp: 0.6, evolve: 0, seed }, p), uv ? { uv } : {}), ridged = (n, freq, seed, p, uv) => smooth(n, freq, seed, Object.assign({ kind: "ridged" }, p), uv);
  const uvn = (n, tileX, tileY) => n("uv", { tileX, tileY }), abs = (n, x) => n("abs", {}, { x });

  /* ======== ice ======== */
  // MatCap: one color for each side of a cut crystal, light from the top left
  tex("iceFacets", "Ice facets (light side, dark side, for MatCap)", n => {
    const d = remap(n, add(n, mul(n, sub(n, k(n, 1), xy(n, "x")), 0.62), mul(n, xy(n, "y"), 0.38)), 0.2, 0.82, { curve: "lin" }), rim = remap(n, radial(n), 0.12, 0, { o1: 0.25 });
    n("output", COLOR([[0, "#0a1c50"], [0.3, "#123a8a"], [0.46, "#1f6cc4"], [0.6, "#3aa4e4"], [0.74, "#8adcf8"], [0.88, "#dcf8ff"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, d, rim), alpha: k(n, 1) });
  });
  // along a crystal: pale frost at the foot, deep heart, clear tip, a few white fractures
  tex("iceDepths", "Depth of a crystal (frost at the foot, fractures, tiles in U)", n => {
    const y = xy(n, "y"), f = mul(n, n("ax_cells", { kind: "crack", freq: 4, jit: 1, thick: 0.014, soft: 0.012, seed: 4 }, { uv: n("warp", { strength: 0.02, wscale: 3, evolve: 0, seed: 4 }) }), remap(n, smooth(n, 3, 21), 0.45, 0.6)), b = smooth(n, 4, 3), foot = remap(n, add(n, y, mul(n, sub(n, b, k(n, 0.5)), 0.3)), 0.42, 0.12, { o1: 0.62 }), tip = remap(n, y, 0.55, 1, { o1: 0.3 }), cr = mul(n, f, 0.4);
    n("output", COLOR([[0, "#28407c"], [0.35, "#7090c0"], [0.6, "#a8d0e8"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, add(n, k(n, 0.3), max(n, foot, tip)), cr), alpha: k(n, 1) });
  }, WRAP);
  tex("iceGlow", "Light inside a crystal (from the foot, tiles in U)", n => {
    const y = xy(n, "y"), f = smooth(n, 1, 11, { oct: 2, warp: 0.15 }, uvn(n, 8, 1)), side = abs(n, sub(n, n("frac", {}, { x: n("mul", { in_b: 6 }, { a: xy(n, "x") }) }), k(n, 0.5))), ed = mul(n, remap(n, side, 0.44, 0.49), remap(n, smooth(n, 3, 17), 0.3, 0.6, { o0: 0.25 })); n("output", MASK({ edge: 0 }), { value: max(n, mul(n, ed, 0.9), add(n, remap(n, y, 0.5, 0, { curve: "in", pow: 1.6, o1: 0.75 }), mul(n, remap(n, f, 0.55, 0.85), remap(n, y, 0.95, 0.2, { o1: 0.35 })))) });
  }, WRAP);
  tex("frostFerns", "Frost ferns (feathers of ice on the ground)", n => {
    const w = n("warp", { strength: 0.02, wscale: 4, evolve: 0, seed: 5 }), a = n("sm_fern", { count: 9, len: 0.48, lrand: 0.35, barbs: 10, angle: 48, thick: 0.009, fine: 0.8, seed: 4 }, { uv: w }), b = n("sm_fern", { count: 13, len: 0.36, lrand: 0.5, barbs: 8, angle: 55, thick: 0.006, fine: 0.6, seed: 9 }, { uv: w });
    n("output", MASK({ edge: 0 }), { value: glow(n, max(n, a, mul(n, b, 0.6)), 7, 0.4) });
  });
  // the sheet of ice under the ferns: a torn disc with a pale rim. Translucent
  tex("frostSheet", "Sheet of frost (pale torn rim, deep blue inside)", n => {
    const w = n("warp", { strength: 0.03, wscale: 8, evolve: 0, seed: 3 }), rays = n("ax_rays", { count: 34, width: 1, wrand: 0.6, inner: 0, len: 0.5, lrand: 0.55, taper: 0.7, soft: 1, flick: 0, seed: 6 }, { uv: w }), r = n("gradient", { kind: "radial" }, { uv: w }), z = n("ax_cells", { kind: "flat", freq: 11, jit: 1, seed: 6 }, { uv: w }), d = add(n, add(n, r, mul(n, remap(n, rays, 0, 0.7), 0.3)), mul(n, z, 0.16)), m = remap(n, d, 0.5, 0.515), line = remap(n, d, 0.66, 0.515), f = ridged(n, 5, 8, { oct: 2 }), cr = remap(n, f, 0.86, 0.97, { o1: 0.3 });
    n("output", COLOR([[0, "#06163a"], [0.3, "#0e3a74"], [0.55, "#2a80bc"], [0.8, "#8ed8f2"], [1, "#eafcff"]], { edge: 0 }), { value: add(n, add(n, remap(n, r, 1, 0.2, { o1: 0.32 }), mul(n, line, 0.62)), cr), alpha: mul(n, m, remap(n, line, 0, 1, { o0: 0.8 })) });
  });
  const PUFF = { cols: 2, rows: 2, cell: 512, fps: 8 }, VARY = { vary: true, stillT: 0.5 };
  const puffs = (key, name, ramp, p, soft) => book(key, name, Object.assign({}, PUFF, VARY), n => {
    const w = n("warp", { strength: 0.035, wscale: 5, evolve: 0, seed: 2 }), w2 = n("warp", { strength: 0.012, wscale: 12, evolve: 0, seed: 8 }, { uv: w }), a = n("sm_puff", Object.assign({ count: 18, size: 0.21, stretch: 0.16, tail: 0.25, light: 105, soft: 0.03, seed: 1 }, p), { uv: w2 }), z = smooth(n, 5, 4);
    n("output", COLOR(ramp, { edge: 0 }), { value: add(n, [a, "shade"], mul(n, sub(n, z, k(n, 0.5)), 0.3)), alpha: remap(n, add(n, a, mul(n, sub(n, z, k(n, 0.5)), soft)), 0.3, 0.8) });
  });
  puffs("coldPuffs", "Cold puffs atlas 2×2 (painted, light from above)", [[0, "#2a5a98"], [0.4, "#4a8cc4"], [0.75, "#8acce8"], [1, "#e0f6ff"]], { soft: 0.2, count: 20 }, 1.25);

  /* ======== stone ======== */
  puffs("dustPuffs", "Dust puffs atlas 2×2 (painted, warm light from below)", [[0, "#1c1512"], [0.3, "#3a2c25"], [0.55, "#6a5242"], [0.8, "#b48a62"], [1, "#ffcf90"]], { light: -80, soft: 0.1, count: 20 }, 0.85);
  const fissure = (n, thick, soft) => n("sm_bolts", { count: 11, len: 0.49, lrand: 0.45, thick, jag: 0.42, forks: 3, arand: 0.8, glow: soft, flick: 0, seed: 7 });
  // black cracks between broken plates: Translucent
  tex("stoneCracks", "Cracks in stone (black, broken plates)", n => {
    const c = fissure(n, 0.02, 0), r = radial(n), w = n("warp", { strength: 0.05, wscale: 6, evolve: 0, seed: 5 }), pl = n("ax_cells", { kind: "flat", freq: 7, jit: 1, seed: 4 }, { uv: w }), ed = n("ax_cells", { kind: "crack", freq: 7, jit: 1, thick: 0.03, soft: 0.02, seed: 4 }, { uv: w }), zone = remap(n, add(n, r, mul(n, pl, 0.35)), 0.55, 0.72), hole = remap(n, r, 0.62, 0.8);
    const dark = max(n, c, mul(n, ed, zone)); n("output", COLOR([[0, "#060403"], [0.3, "#1c1410"], [0.7, "#5a483a"], [1, "#a08468"]], { edge: 0 }), { value: mul(n, sub(n, k(n, 1), dark), mul(n, remap(n, pl, 0, 1, { o0: 0.25, o1: 0.62, curve: "lin" }), remap(n, hole, 0, 1, { o0: 1, o1: 0.15 }))), alpha: max(n, max(n, dark, mul(n, zone, 0.92)), hole) });
  });
  tex("hotCracks", "Fire in the cracks (the same drawing as Cracks in stone)", n => { const r = radial(n); n("output", MASK({ edge: 0 }), { value: mul(n, max(n, fissure(n, 0.0085, 0.35), remap(n, r, 0.7, 0.95, { o1: 0.5 })), remap(n, r, 0.02, 0.45)) }); });

  tex("stoneFacets", "Stone facets (dark side, fire from below, for MatCap)", n => {
    const d = add(n, mul(n, sub(n, k(n, 1), xy(n, "x")), 0.45), mul(n, xy(n, "y"), 0.55)), fire = remap(n, xy(n, "y"), 0.45, 0.05, { curve: "in", pow: 1.4 });
    n("output", COLOR([[0, "#ff8a34"], [0.16, "#8a4420"], [0.32, "#241a16"], [0.5, "#4a3c34"], [0.7, "#7a6656"], [1, "#d8c0a4"]], { edge: 0 }), { value: mul(n, remap(n, d, 0.2, 0.85, { o0: 0.32, curve: "lin" }), sub(n, k(n, 1), fire)), alpha: k(n, 1) });
  });

  /* ======== lightning ======== */
  book("boltStar", "Lightning star 2×2 (4 drawings, for a hit)", { cols: 2, rows: 2, cell: 512, fps: 24 }, n => n("output", MASK({ edge: 0.01 }), { value: glow(n, n("sm_bolts", { count: 7, len: 0.48, lrand: 0.55, thick: 0.009, jag: 0.34, forks: 2, arand: 1, glow: 0.25, flick: 4, seed: 3 }), 10, 0.5) }));
  book("boltCrawl", "Electricity that crawls on the ground 4×2", { cols: 4, rows: 2, cell: 384, fps: 20 }, n => { const r = radial(n); n("output", MASK({ edge: 0.01 }), { value: mul(n, glow(n, n("sm_bolts", { count: 9, len: 0.49, lrand: 0.5, thick: 0.0055, jag: 0.55, forks: 3, arand: 0.9, glow: 0.2, flick: 8, seed: 11 }), 8, 0.5), remap(n, r, 0, 0.1)) }); });
  tex("boltCracks", "Lightning cracks (burnt ground)", n => n("output", MASK({ edge: 0 }), { value: n("sm_bolts", { count: 9, len: 0.49, lrand: 0.5, thick: 0.014, jag: 0.5, forks: 3, arand: 0.9, glow: 0.12, flick: 0, seed: 11 }) }));
  book("skyBolts", "Bolts from the sky 2×2 (4 drawings, many branches)", { cols: 2, rows: 2, cell: 768, fps: 24 }, n => {
    const B = p => n("lg_bolt", Object.assign({ ax: 0.52, ay: 1.02, bx: 0.5, by: 0.03, amp: 0.13, freq: 6, rough: 0.72, thick: 0.009, glowW: 0.022, glowA: 0.35, branches: 8, blen: 0.6, seed: 5, flick: 4, taper: false }, p)), a = B(), b = B({ amp: 0.2, freq: 8, thick: 0.003, glowW: 0.012, glowA: 0.25, branches: 5, blen: 0.7, seed: 31 });
    n("output", MASK({ edge: 0.01 }), { value: glow(n, max(n, a, mul(n, b, 0.55)), 14, 0.5) });
  });
  // a blade of light with two points: the bright line outside, torn threads inside
  tex("cleaveBlade", "Cleave (both ends pointed, torn inside)", n => {
    const { u, e } = T.slashUV(n), w = mul(n, remap(n, u, 0.02, 0.72, { curve: "in", pow: 0.9 }), remap(n, u, 0.99, 0.8, { curve: "smooth" })), z = ridged(n, 3, 5, { oct: 3, warp: 0.5 }, uvn(n, 1, 3)), i = sub(n, k(n, 1), e), q = n("div", {}, { a: i, b: max(n, w, k(n, 0.002)) }), body = remap(n, add(n, q, mul(n, sub(n, z, k(n, 0.5)), 0.7)), 0.85, 0.1, { curve: "in", pow: 1.4 }), line = mul(n, remap(n, q, 0.22, 0.1), remap(n, e, 1, 0.985));
    n("output", MASK({ edge: 0.01 }), { value: mul(n, max(n, line, mul(n, body, 0.72)), remap(n, w, 0.01, 0.06)) });
  });
  // a long crack along the cut, with short ones on its sides
  tex("cutCrack", "Crack along a cut (long, with forks)", n => {
    const a = n("sm_bolts", { count: 2, len: 0.49, lrand: 0.05, thick: 0.013, jag: 0.16, forks: 3, arand: 0.05, glow: 0.12, flick: 0, seed: 21 }, { uv: n("rotator", { turns: 0, angle: 90 }) }), b = n("sm_bolts", { count: 7, len: 0.24, lrand: 0.5, thick: 0.008, jag: 0.5, forks: 2, arand: 1, glow: 0.1, flick: 0, seed: 5 });
    n("output", MASK({ edge: 0 }), { value: max(n, a, mul(n, b, 0.8)) });
  });

  /* ======== ice storm ======== */
  // three clear arms with empty gaps: turned with Spin
  tex("stormArms", "Three arms of a snow storm (from above)", n => {
    const pol = n("polar", {}, { uv: n("warp", { strength: 0.03, wscale: 4, evolve: 0, seed: 6 }) }), a = xy(n, "x", pol), r = xy(n, "y", pol), tw = add(n, n("mul", { in_b: 3 }, { a }), mul(n, r, 1.5)), fr = n("frac", {}, { x: tw }), z = smooth(n, 5, 9, { oct: 4 }, n("ax_twirl", { rad: 0.5, in_amt: 0.4 }));
    const arm = mul(n, remap(n, fr, 0.0, 0.62, { curve: "in", pow: 1.8 }), remap(n, fr, 0.72, 0.62)), body = mul(n, arm, remap(n, z, 0.25, 0.7, { o0: 0.25 })), end = mul(n, remap(n, r, 0.92, 0.72), remap(n, r, 0.06, 0.3));
    n("output", MASK({ edge: 0 }), { value: mul(n, body, end) });
  });
  // rolled up around the center: one hard line, teeth of frost that point to the inside
  tex("frostTeeth", "Border of frost (one line, teeth inside, for Around the center)", n => {
    const y = xy(n, "y"), a = n("pt_tongues", { count: 24, height: 0.15, hrand: 0.8, width: 1.1, lean: 0.35, wave: 0, sharp: 1.1, seed: 5 }, { uv: n("append", {}, { x: xy(n, "x"), y: sub(n, y, k(n, 0.055)) }) }), line = remap(n, abs(n, sub(n, y, k(n, 0.05))), 0.009, 0.005), teeth = mul(n, max(n, remap(n, a, 0, 0.12, { o1: 0.3 }), mul(n, remap(n, a, 0, 0.16), remap(n, a, 0.5, 0.16))), remap(n, y, 0.045, 0.05)), halo = remap(n, abs(n, sub(n, y, k(n, 0.05))), 0.05, 0, { curve: "in", pow: 2, o1: 0.3 });
    n("output", MASK({ edge: 0 }), { value: max(n, max(n, line, mul(n, teeth, 0.75)), halo) });
  });
  tex("wispHoles", "Wisps (dissolve map for puffs of dust and cold)", n => n("output", MASK({ edge: 0 }), { value: remap(n, ridged(n, 3, 13, { oct: 4, warp: 0.9 }), 0.2, 0.95) }), WRAP);
  tex("snowStreaks", "Streaks of snow in the wind (seamless)", n => {
    const a = smooth(n, 2, 14, { oct: 2, warp: 0.15 }, uvn(n, 1, 6)), b = n("ax_streak", { dir: "right", count: 22, stretch: 2, speed: 0, wob: 0.1, thin: 0.75, seed: 6 }), c = smooth(n, 2, 3, { oct: 2 });
    n("output", MASK({ edge: 0 }), { value: add(n, mul(n, remap(n, a, 0.35, 0.8), 0.6), mul(n, b, remap(n, c, 0.3, 0.55))) });
  }, WRAP);
  tex("wallFade", "Wall fade (mask: soft foot, torn top)", n => { const y = xy(n, "y"), z = smooth(n, 3, 7); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, add(n, y, mul(n, sub(n, z, k(n, 0.5)), 0.5)), 0.95, 0.25), remap(n, y, 0, 0.06)) }); }, WRAP);

  /* ======== meshes ======== */
  const SPIKE = [[0, 0], [0.8, 0.01], [1, 0.42], [0.74, 0.72], [0, 1]], RAD = Math.PI / 180;
  // [distance, angle, height, radius, leaning outward]
  const crystals = (n, L, sides) => all(n, L.map(([d, a, h, r, lean], i) => move(n, gem(n, SPIKE, r, h, sides || 6, i * 29, { usx: 0.78 }), { ux: d * Math.cos(a * RAD), uy: d * Math.sin(a * RAD), uz: -10, pitch: -lean, yaw: a })));
  mesh("iceBloom", "Ice bloom (2 m crystals leaning outside)", n => crystals(n, [[0, 30, 235, 30, 7], [24, 75, 165, 22, 21], [26, 160, 178, 23, 18], [24, 245, 150, 21, 24], [26, 325, 172, 22, 20], [52, 20, 98, 16, 42], [50, 115, 88, 15, 45], [54, 205, 100, 16, 40], [50, 285, 84, 14, 47], [78, 60, 48, 10, 58], [76, 150, 44, 9, 60], [80, 248, 50, 10, 57], [76, 345, 46, 9, 60]]));
  // every crystal points along the shot (+X)
  mesh("iceRake", "Raked ice (crystals pointing along +X)", n => all(n, [[0, 0, 215, 27, 40, 4], [-30, -34, 150, 21, 46, -16], [-26, 36, 165, 22, 43, 17], [34, -26, 170, 21, 56, -14], [38, 30, 150, 19, 58, 16], [-70, 4, 105, 17, 38, 0], [62, 0, 130, 16, 68, 2], [10, -66, 92, 14, 56, -34], [14, 66, 98, 14, 55, 36], [-56, -48, 70, 12, 45, -26], [-54, 50, 64, 12, 44, 28]].map(([x, y, h, r, lean, a], i) => move(n, gem(n, SPIKE, r, h, 6, i * 31, { usx: 0.78 }), { ux: x, uy: y, uz: -10, pitch: -lean, yaw: a }))));
  mesh("crystalRampart", "Crystal rampart (tall fan, broken foot)", n => {
    const back = [[-116, 150, 25, -36], [-88, 205, 30, -25], [-52, 262, 34, -14], [-8, 318, 40, -3], [44, 282, 35, 11], [82, 220, 31, 23], [116, 158, 25, 35]].map(([y, h, r, l], i) => move(n, gem(n, SPIKE, r, h, 6, i * 37, { usx: 0.72 }), { ux: -26 + (i % 2) * 14, uy: y, uz: -12, roll: l, pitch: 5 }));
    const front = [[-134, 72, 17, -46], [-98, 104, 20, -28], [-62, 124, 22, -16], [-24, 146, 24, -5], [18, 118, 22, 7], [58, 138, 23, 15], [98, 100, 19, 30], [136, 70, 16, 47]].map(([y, h, r, l], i) => move(n, gem(n, SPIKE, r, h, 6, i * 23, { usx: 0.78 }), { ux: 34, uy: y, uz: -12, roll: l, pitch: -20 }));
    const foot = [[-112, 40, 13, -30], [-46, 50, 14, -14], [6, 42, 13, 6], [44, 54, 14, 12], [114, 38, 12, 34]].map(([y, h, r, l], i) => move(n, gem(n, SPIKE, r, h, 6, i * 41), { ux: 72, uy: y, uz: -10, roll: l, pitch: -42 })); return all(n, back.concat(front, foot));
  });
  // a big cut head, an open frame, a gem, a thin shaft and three feathers
  mesh("frostArrow", "Frost arrow (cut head, frame, feathers, along +X)", n => {
    const G = (pts, r, h, x, p) => gem(n, pts, r, h, 4, 0, Object.assign({ ux: x, pitch: -90 }, p)), D = [[0, 0], [1, 0.4], [0, 1]], fl = { usy: 1, usx: 0.5 };
    const head = G([[0, 0.16], [1, 0], [0, 1]], 36, 128, 46, fl), gemm = G(D, 13, 46, 18, { usx: 0.7 }), shaft = G([[0, 0], [1, 0.08], [0.7, 0.95], [0, 1]], 5.5, 240, -170), side = (s, x, r, h, a, y) => gem(n, [[0, 0], [1, 0.3], [0, 1]], r, h, 4, 0, { usx: 0.5, ux: x, uy: s * y, pitch: -90, yaw: s * a });
    return all(n, [head, gemm, shaft, side(1, -22, 7, 48, 33, 3), side(-1, -22, 7, 48, 33, 3), side(1, 58, 6, 44, 146, 28), side(-1, 58, 6, 44, 146, 28), side(1, -112, 9, 74, 158, 3), side(-1, -112, 9, 74, 158, 3), move(n, gem(n, D, 8, 60, 4, 0, { usx: 0.4 }), { ux: -112, uz: 2, pitch: 68 })]);
  });
  // two ribbons around the X axis, wide in front, thin behind
  mesh("arrowHelix", "Two spiral ribbons (around +X, thin tail)", n => {
    const S = (ua0, r, w) => sweep(n, n("mcspiral", { turns: 1.6, r0: r * 0.5, r1: r, h: 420, res: 48, dir: "ccw", ua0 }), RIB, { align: "center", width: w, segs: 160, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "inout", roll: 90 }); return move(n, merge(n, S(0, 34, 12), S(180, 30, 8)), { ux: -360, pitch: -90 });
  });
  mesh("cleaveArc", "Cleave (arc that ends on the ground)", n => move(n, sweep(n, K.arc(n, 128, 10, -124), RIB, { width: 74, segs: 128, wsegs: 6, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out", twist: 0.04 }), { uz: 100 }));
  mesh("snowWall", "Wall of wind (open cylinder, 2 m)", n => cyl(n, 292, 326, 215, { seg: 96, hseg: 8 }));
  // eight slabs of stone pushed up around a hole
  mesh("stoneCrater", "Crater of stone slabs (tilted outside)", n => fade(n, all(n, [[92, 8, 100, 50], [100, 55, 78, 40], [90, 98, 108, 56], [102, 148, 84, 44], [92, 190, 112, 52], [100, 236, 80, 42], [94, 278, 104, 55], [104, 322, 74, 38], [62, 32, 46, 64], [60, 170, 50, 66], [64, 300, 44, 62]].map(([d, a, s, lean], i) =>
    move(n, n("mdebchunk", { style: "stone", size: s, lx: 0.32, ly: 0.8, lz: 1.15, sdetail: 0, cuts: 13, depth: 0.42, rough: 0, seed: i * 3 + 2 }), { ux: d * Math.cos(a * RAD), uy: d * Math.sin(a * RAD), uz: s * 0.17, pitch: -lean, yaw: a + (i % 3 - 1) * 12 }))), 0, 0, 0, { write: "rgb", mult: false }));   // white vertex colors: the paint keeps its own
})();
