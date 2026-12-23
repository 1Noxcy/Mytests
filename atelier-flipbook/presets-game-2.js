/* VFX All-in-One · presets-game-2.js (v138) — effects learned from game clips: shadow, magic and shields. Textures, flipbooks, meshes, nodes and effects.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Effects are added to AF.refEffects. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q || !AF.refEffects) return;

  /* ======== nodes: every GLSL function is prefixed g2_ ======== */
  AF.registerTextureGlsl(`
/* ---- presets-game-2.js ---- */
float g2_ss(float a, float b, float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
/* Comma flame: a round head and a tail that curls. A = head, length, curl, taper ; B = angle, random, seed. Returns (depth, along) */
vec2 g2_comma(vec2 uv, vec4 A, vec3 B){ vec3 h=hcell(vec3(1.,33.,3.),B.z)-0.5; float cu=A.z*(1.+1.6*B.y*h.x)*(h.y*B.y>0.25?-1.:1.), L=A.y*(1.+0.8*B.y*h.z), a=B.x*TAU/360., st=L/12., o=-1., al=0.; vec2 p=uv-0.5, c=-vec2(cos(a+cu*0.45),sin(a+cu*0.45))*L*0.44;
  for(int q=0;q<12;q++){ float t=float(q)/12., b=a+cu*t*t*1.5; vec2 v=vec2(cos(b),sin(b))*st; float s=clamp(dot(p-c,v)/dot(v,v),0.,1.), u=t+s/12., r=A.x*(q==0&&s<=0.?1.:pow(max(1.-u,0.),A.w)), d=r-length(p-c-v*s); if(d>o){ o=d; al=u; } c+=v; }
  return vec2(o/max(A.x,1e-3),al); }
/* Cartoon burst: a star with a hole that opens. A = spikes, radius at birth, radius at the end, spike length ; B = random, hole starts, hole at the end, seed. Returns the depth inside the band */
float g2_burst(vec2 uv, vec4 A, vec4 B){ vec2 p=uv-0.5; float n=max(3.,floor(A.x+0.5)), r=length(p), a=fract(atan(p.y,p.x)/TAU+1.)*n, i=floor(a), f=fract(a); vec3 h=hcell(vec3(i,31.,3.),B.w); float c=0.5+(h.x-0.5)*0.5*B.x, tr=f<c?f/c:(1.-f)/(1.-c), e=1.-pow(1.-uT,2.6);
  float R=mix(A.y,A.z,e), s=R*(1.-A.w+A.w*pow(tr,1.35)*(1.-B.x*h.y)*1.0), k=clamp((uT-B.y)/max(1.-B.y,1e-3),0.,1.), g=1.-pow(1.-k,1.8); float hl=g*B.z*R*(0.78+0.3*abs(sin(atan(p.y,p.x)*2.5+1.))+0.12*sin(atan(p.y,p.x)*3.+uT*2.));
  return k>0.?min(s-r,r-hl):s-r; }
/* Butterfly seen from above: wings that close and open. A = size, lower wings, closed width, flaps ; body. Depth from the border of the wings */
float g2_moth(vec2 uv, vec4 A, float body){ vec2 p=uv-0.5; float w=mix(A.z,1.,0.5+0.5*cos(uT*TAU*floor(A.w+0.5))), x=abs(p.x)/w, r=length(vec2(x,p.y)), a=atan(p.y,x);
  float up=A.x*1.1*pow(max(cos((a-0.62)*1.55),0.),0.75), lo=A.x*A.y*pow(max(cos((a+0.75)*1.9),0.),0.6), d=max(1.-r/max(up,1e-3),1.-r/max(lo,1e-3)); d=max(d,1.-length(vec2(abs(p.x),max(abs(p.y+0.02)-0.12,0.)))/max(body,1e-3)); return d; }
/* Standing figure. A = shoulders, arms open, legs open, thickness ; soft union. Distance inside, in frame units */
float g2_cap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 v=b-a; float t=clamp(dot(p-a,v)/dot(v,v),0.,1.); return length(p-a-v*t)-mix(ra,rb,t); }
float g2_un(float a, float b, float k){ float h=clamp(0.5+0.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float g2_man(vec2 uv, vec4 A){ vec2 p=vec2(abs(uv.x-0.5),uv.y); float w=A.w, s=A.x, d=length((p-vec2(0.,0.875))*vec2(1.12,0.92))-0.05*(0.7+0.3*w);
  d=g2_un(d,g2_cap(p,vec2(0.,0.8),vec2(0.,0.72),0.02*w,0.034*w),0.02); d=g2_un(d,g2_cap(p,vec2(s*0.55,0.715),vec2(0.028,0.5),0.044*w,0.032*w),0.035); d=g2_un(d,g2_cap(p,vec2(0.,0.7),vec2(0.,0.52),0.05*w,0.04*w),0.03);
  vec2 e=vec2(s+0.03+A.y*0.07,0.585), h=vec2(s+0.02+A.y*0.13,0.45); d=g2_un(d,g2_cap(p,vec2(s*0.95,0.72),e,0.03*w,0.021*w),0.02); d=min(d,g2_cap(p,e,h,0.021*w,0.012*w));
  vec2 k=vec2(0.045+A.z*0.045,0.27), f=vec2(0.045+A.z*0.08,0.045); d=g2_un(d,g2_cap(p,vec2(0.036,0.48),k,0.046*w,0.03*w),0.015); d=min(d,g2_cap(p,k,f,0.03*w,0.013*w)); return -d; }
/* Prism stars: six-pointed cells, zigzag lines nested around them, a small hexagon between two cells. A = cells across, lines, zigzag, line thickness ; B = small hexagon, seed. Returns (lines, depth of the star, random, hexagon) */
vec4 g2_cells(vec2 uv, vec4 A, vec2 B){ float n=max(1.,floor(A.x+0.5)), m=max(1.,floor(n/1.7320508+0.5)); vec2 q=vec2(uv.x*n,uv.y*m*1.7320508), S=vec2(1.,1.7320508), a=(fract(q/S+0.5)-0.5)*S, b=(fract(q/S)-0.5)*S; bool k=dot(a,a)<dot(b,b); vec2 l=k?a:b, id=floor((q-l)*2./S+0.5);
  float an=atan(l.x,l.y), se=TAU/6., w=abs(fract(an/se)-0.5)*2., r=length(l); float d=r/(1.+A.z*(g2_ss(0.25,0.75,w)-0.5))/0.5;
  float z=d*A.y, ln=abs(fract(z)-0.5), md=mod(floor(z),2.); float t=A.w*(md>0.5?1.:0.45), li=(1.-g2_ss(t,t+0.09,ln))*g2_ss(0.5,0.62,d);
  float av=(floor(an/se)+0.5)*se; vec2 v=l-vec2(sin(av),cos(av))*0.5; vec2 c=abs(v); float hx=max(c.x*0.8660254+c.y*0.5,c.y), h=1.-g2_ss(B.x,B.x+0.02,hx), hl=1.-g2_ss(0.012,0.03,abs(hx-B.x));
  return vec4(max(li*(1.-h),hl),clamp(1.-d,0.,1.),hcell(vec3(mod(id.x,n*2.),mod(id.y,m*2.),5.),B.y).x,h); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing.");
    const vk = (c, ...k) => `vec${k.length}(${k.map(q => c.p(q)).join(",")})`;
    return {
      g2_comma: { title: "Comma Flame", cat: "gen", kw: "comma flame wisp curl spirit fire shadow drop tail virgule flamme volute",
        desc: "A small flame shaped like a comma: a round head and a tail that curls to a point. Depth goes from 0 on the border to 1 in the head: a Remap near 0 gives a bright border. Good for a Random atlas of spirit flames, shreds of shadow, drops of magic.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth"), F("along", "Along")],
        params: [R("head", "Head size", 0.02, 0.4, 0.005, 0.15, "Radius of the round head."), R("len", "Length", 0.05, 1, 0.01, 0.6, "Length of the tail."), R("curl", "Curl", -3, 3, 0.05, 1.4, "How much the tail turns. Negative = to the other side."), R("belly", "Taper", 0.3, 3, 0.05, 1, "Low = a thick tail with a short tip. High = thin almost everywhere."), R("angle", "Angle °", -180, 180, 1, 60, "Where the tail goes: 0 = right, 90 = up."), R("rand", "Random", 0, 1, 0.01, 0, "Changes the length and the curl with the Seed: one flame per picture of a Random atlas."), SEED, R("soft", "Edge blur", 0.002, 0.3, 0.002, 0.03, "Softens the border.")],
        code: c => { const e = `g2_comma(${c.in("uv")}, ${vk(c, "head", "len", "curl", "belly")}, ${vk(c, "angle", "rand", "seed")})`; return { out: `g2_ss(0.,max(${c.p("soft")},0.002),${e}.x)`, depth: `clamp(${e}.x,0.,1.)`, along: `(${e}.y)` }; } },
      g2_burst: { title: "Cartoon Burst", cat: "gen", anim: true, kw: "burst explosion star spikes comic hollow hit magic flash explosion étoile pointes éclat",
        desc: "A drawn explosion, one shot: a star with uneven spikes that grows very fast, then a round hole opens in it and only the broken border is left. Depth is 0 on both borders and grows to the inside: a ramp on it gives the colored outlines (violet, pink, white, cyan).",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("count", "Spikes", 3, 32, 1, 11, "How many spikes."), R("r0", "Radius at birth", 0, 0.5, 0.005, 0.12, "Size on the first frame."), R("r1", "Radius at the end", 0.05, 0.5, 0.005, 0.46, "Size on the last frame. 0.5 = up to the border."), R("spike", "Spike length", 0, 0.9, 0.01, 0.45, "Length of the spikes, as a part of the radius."), R("rand", "Spike random", 0, 1, 0.01, 0.6, "0 = a perfect star."),
          R("hole", "Hole opens at", 0, 1, 0.01, 0.25, "Moment when the hole opens. 1 = never."), R("h1", "Hole at the end", 0, 1.5, 0.01, 0.95, "Size of the hole on the last frame, as a part of the radius. Above 0.6 the border breaks between the spikes."), R("band", "Outline width", 0.005, 0.5, 0.005, 0.12, "Distance from the border where Depth reaches 1."), SEED],
        code: c => { const e = `g2_burst(${c.in("uv")}, ${vk(c, "count", "r0", "r1", "spike")}, ${vk(c, "rand", "hole", "h1", "seed")})`; return { out: `g2_ss(0.,0.006,${e})`, depth: `clamp(${e}/max(${c.p("band")},0.005),0.,1.)` }; } },
      g2_moth: { title: "Butterfly", cat: "gen", anim: true, kw: "butterfly moth insect wings flap fairy spirit nature papillon ailes fée",
        desc: "A small butterfly seen from above: two large wings, two small ones, a thin body. The wings close and open over the animation: use Loop. Depth is 0 on the border of the wings: a ramp gives a bright outline and dark wings.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("size", "Size", 0.05, 0.5, 0.005, 0.44, "Length of the large wings."), R("low", "Lower wings", 0.1, 1, 0.01, 0.65, "Length of the small wings, compared with the large ones."), R("open", "Width when closed", 0.05, 1, 0.01, 0.3, "1 = the wings do not move."), R("flaps", "Flaps", 1, 8, 1, 1, "How many times the wings beat over the animation. Whole number: it loops."), R("body", "Body", 0.002, 0.05, 0.001, 0.012, "Thickness of the body.")],
        code: c => { const e = `g2_moth(${c.in("uv")}, ${vk(c, "size", "low", "open", "flaps")}, ${c.p("body")})`; return { out: `g2_ss(0.,0.04,${e})`, depth: `clamp(${e},0.,1.)` }; } },
      g2_man: { title: "Standing Figure", cat: "gen", kw: "figure human body silhouette person ghost clone hologram shadow man standing personnage corps silhouette double",
        desc: "The outline of a standing person, seen from the front, made of simple rounded shapes: a hologram, a ghost, a double, a shadow. Depth grows from the border to the inside: a Remap near 0 gives a line of light around the body. The feet are near the bottom of the frame, the head near the top.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("sh", "Shoulders", 0.03, 0.2, 0.005, 0.09, "Half width of the shoulders."), R("arms", "Arms open", 0, 1, 0.01, 0.35, "0 = along the body, 1 = away from it."), R("legs", "Legs open", 0, 1, 0.01, 0.35, "0 = feet together."), R("thick", "Thickness", 0.3, 2, 0.01, 1, "Low = thin and strange, high = heavy or in armor."), R("band", "Outline width", 0.002, 0.1, 0.001, 0.03, "Distance from the border where Depth reaches 1.")],
        code: c => { const e = `g2_man(${c.in("uv")}, ${vk(c, "sh", "arms", "legs", "thick")})`; return { out: `g2_ss(0.,0.004,${e})`, depth: `clamp(${e}/max(${c.p("band")},0.002),0.,1.)` }; } },
      g2_cells: { title: "Prism Stars", cat: "gen", kw: "hexagon star cells shield wall energy zigzag pattern kaleidoscope prism mosaic hexagone étoile bouclier mur motif",
        desc: "A mosaic of six-pointed stars with zigzag lines nested around them, and a small hexagon between two stars: energy walls and shields. Tiles in U and V (keep Cells at 4, 7 or 11 for regular stars).",
        inputs: [UVIN], outputs: [F("out", "Lines"), F("depth", "Star depth"), F("id", "Random"), F("hex", "Hexagons")],
        params: [R("count", "Cells", 1, 16, 1, 4, "How many stars across the frame."), R("lines", "Lines", 1, 8, 0.1, 5, "How many lines are nested between two stars."), R("zig", "Zigzag", 0, 0.8, 0.01, 0.34, "0 = circles, 0.4 = clear points."), R("thick", "Thickness", 0.02, 0.5, 0.01, 0.24, "Thickness of the lines, as a part of the space between two of them."), R("hexs", "Hexagon size", 0, 0.3, 0.005, 0.13, "Size of the small hexagon between two stars. 0 = none."), SEED],
        code: c => { const e = `g2_cells(${c.in("uv")}, ${vk(c, "count", "lines", "zig", "thick")}, ${vk(c, "hexs", "seed")})`; return { out: `(${e}.x)`, depth: `(${e}.y)`, id: `(${e}.z)`, hex: `(${e}.w)` }; } }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    g2_comma: "Shreds of shadow, spirit flames, drops of magic: a Random atlas 2×2, one curl per picture, on particles that turn.",
    g2_burst: "The first moment of a magic explosion, in 8 to 16 frames without blending: colored outlines with a ramp on Depth.",
    g2_moth: "Butterflies of light that leave a spell or fly around a healer: Particles of 20 to 40 cm, the sheet at its FPS.",
    g2_man: "A double, a ghost or a hologram without any character mesh: Depth on a ramp, a Distortion texture to make it live, a dissolve to assemble it.",
    g2_cells: "Energy walls and shields: Lines in white, Star depth for the deep color inside, Random in a dissolve texture so that the wall is built star by star."
  });

  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { move, merge, sweep, cyl, arc, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial, gem, all } = Q;
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), one = (n, x) => n("oneminus", {}, { x }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c];
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };
  const smooth = (n, freq, seed, p, uv) => n("ax_wnoise", Object.assign({ kind: "smooth", freq, oct: 3, warp: 0.6, evolve: 0, seed }, p), uv ? { uv } : {}), ridged = (n, freq, seed, p, uv) => smooth(n, freq, seed, Object.assign({ kind: "ridged" }, p), uv);
  const uvn = (n, tileX, tileY, uv) => uv ? n("append", {}, { x: mul(n, xy(n, "x", uv), tileX), y: mul(n, xy(n, "y", uv), tileY) }) : n("uv", { tileX, tileY }), abs = (n, x) => n("abs", {}, { x }), half = (n, a) => sub(n, a, k(n, 0.5)), vec = (n, x, y) => n("append", {}, { x, y }), warp = (n, strength, wscale, seed, uv) => n("warp", { strength, wscale, evolve: 0, seed }, uv ? { uv } : {});
  const shear = n => vec(n, xy(n, "x"), add(n, xy(n, "y"), xy(n, "x")));   // slanted and still seamless
  const ATLAS = { cols: 2, rows: 2, cell: 512, fps: 8, vary: true, stillT: 0.5 };

  /* ======== shadow sphere ======== */
  // long soft folds along U, 4 values: the paint of a ball of smoke
  tex("g2ShadowFolds", "Folds of shadow (long, soft, violet, seamless)", n => {
    const sh = shear(n), a = smooth(n, 1, 7, { oct: 2, warp: 0.55 }, uvn(n, 2, 4, sh)), b = smooth(n, 2, 19, { oct: 2, warp: 0.35 }, uvn(n, 1, 4, sh)), f = remap(n, add(n, mul(n, a, 0.65), mul(n, b, 0.35)), 0.3, 0.7), e = remap(n, ridged(n, 1, 3, { oct: 1, warp: 0.5 }, uvn(n, 2, 3, sh)), 0.72, 0.98, { o1: 0.32 });
    n("output", COLOR([[0, "#1c143a"], [0.4, "#292048"], [0.7, "#3a3062"], [0.9, "#4c427c"], [1, "#605696"]], { edge: 0 }), { value: add(n, mul(n, f, 0.72), mul(n, e, f)), alpha: k(n, 1) });
  }, WRAP);
  // brush strokes that turn around the ball: hard on one side, dry on the other
  tex("g2ShadowStrokes", "Strokes of shadow (dry brush along U, seamless)", n => {
    const sh = shear(n), z = smooth(n, 2, 31, { oct: 1, warp: 0.25 }, uvn(n, 1, 4, sh)), h = smooth(n, 2, 5, { oct: 2, warp: 0.1 }, uvn(n, 1, 8, sh));
    n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, z, 0.56, 0.62), remap(n, add(n, z, mul(n, half(n, h), 0.35)), 0.8, 0.6, { o0: 0.12, curve: "lin" })) });
  }, WRAP);
  // rolled up around the center: a soft border with torn tongues that lean
  tex("g2ShadowHalo", "Torn halo of shadow (for Around the center)", n => {
    const w = warp(n, 0.04, 3, 6), y = xy(n, "y", w), up = b => vec(n, add(n, xy(n, "x", w), mul(n, y, 0.35)), sub(n, k(n, b), y)), a = n("pt_tongues", { count: 11, height: 0.34, hrand: 0.75, width: 1.9, lean: 0.6, wave: 0.3, sharp: 0.7, seed: 3 }, { uv: up(0.36) }), b = n("pt_tongues", { count: 17, height: 0.24, hrand: 0.8, width: 1.4, lean: 0.8, wave: 0.4, sharp: 0.9, seed: 8 }, { uv: up(0.34) }), z = smooth(n, 2, 11, { oct: 2, warp: 0.3 }, uvn(n, 2, 3));
    n("output", MASK({ edge: 0 }), { value: mul(n, max(n, remap(n, a, 0, 0.75), mul(n, remap(n, b, 0, 0.8), 0.7), remap(n, y, 0.26, 0.38)), mul(n, remap(n, z, 0.25, 0.65, { o0: 0.45 }), remap(n, y, 0.03, 0.2))) });
  });
  // shreds: dark commas with a lighter back
  book("g2Shreds", "Shreds of shadow atlas 2×2 (dark commas, violet edge)", ATLAS, n => {
    const w = warp(n, 0.05, 4, 5), A = (p, uv) => n("g2_comma", Object.assign({ head: 0.13, len: 0.72, curl: 1.2, belly: 0.9, angle: 50, soft: 0.05 }, p), { uv: uv || w }), a = A({ rand: 0.7, seed: 2 }), b = A({ head: 0.06, len: 0.6, curl: 1.2, angle: 85, rand: 0.9, seed: 9 }), d = max(n, [a, "depth"], [b, "depth"]);
    n("output", COLOR([[0, "#7a62c0"], [0.1, "#503a92"], [0.25, "#2e1d58"], [1, "#180e30"]], { edge: 0 }), { value: d, alpha: max(n, a, b) });
  });
  book("g2ShadowPuffs", "Shadow puffs atlas 2×2 (painted, violet light from above)", ATLAS, n => {
    const w = warp(n, 0.012, 12, 8, warp(n, 0.04, 5, 2)), a = n("sm_puff", { count: 19, size: 0.21, stretch: 0.14, tail: 0.2, light: 100, soft: 0.03, seed: 4 }, { uv: w }), z = smooth(n, 5, 4);
    n("output", COLOR([[0, "#1a1034"], [0.4, "#291b4c"], [0.75, "#3e2c70"], [1, "#5a4796"]], { edge: 0 }), { value: add(n, [a, "shade"], mul(n, half(n, z), 0.3)), alpha: remap(n, add(n, a, mul(n, half(n, z), 0.4)), 0.3, 0.8) });
  });
  // the seed of the sphere: a cyan ball held by black bands
  tex("g2SeedOrb", "Cyan orb held by black bands", n => {
    const tw = n("ax_twirl", { rad: 0.36, in_amt: 0.35 }), r = radial(n), disc = n("shape", { shape: "circle", size: 0.24, soft: 0.006 }), band = remap(n, smooth(n, 1, 14, { oct: 1, warp: 0.5 }, uvn(n, 1, 5, tw)), 0.52, 0.56), lit = remap(n, add(n, r, mul(n, half(n, xy(n, "y")), 0.5)), 0.5, 1), halo = remap(n, r, 0.1, 0.6, { curve: "in", pow: 2.2, o1: 0.7 }), v = mul(n, add(n, mul(n, lit, 0.55), k(n, 0.45)), remap(n, band, 0, 1, { o0: 1, o1: 0.06 }));
    n("output", COLOR([[0, "#0a0620"], [0.2, "#0c4a78"], [0.5, "#18b8d8"], [0.8, "#7cf4f4"], [1, "#f0ffff"]], { edge: 0 }), { value: n("lerp", {}, { a: k(n, 0.42), b: v, alpha: disc }), alpha: max(n, disc, halo) });
  });
  mesh("g2Ball", "Ball on the ground (flat foot, very smooth)", n => move(n, n("msphere", { r: 100, seg: 96, rings: 48, cut: -24 }), { uz: 40 }));

  /* ======== shadow rush ======== */
  // torn crescent in flat tones: the round head is at U = 1, the outer edge at V = 1, the tail breaks into strands
  const claw = (key, name, ramp, seed) => tex(key, name, n => {
    const u = xy(n, "x"), e = xy(n, "y"), st = smooth(n, 2, seed, { oct: 2, warp: 0.2 }, uvn(n, 1, 4)), st2 = smooth(n, 1, seed + 6, { oct: 2, warp: 0.5 }, uvn(n, 2, 3)), z = half(n, st), i = one(n, e), w = mul(n, remap(n, u, 0, 0.62, { curve: "in", pow: 0.75 }), remap(n, u, 1, 0.86, { curve: "out", pow: 1.8 })), q = n("div", {}, { a: i, b: max(n, w, k(n, 0.004)) }), tear = remap(n, u, 0.9, 0.05, { o0: 0.3, o1: 2, curve: "lin" }), d = add(n, q, mul(n, z, tear));
    const slit = mul(n, remap(n, st2, 0.64, 0.68), remap(n, u, 0.75, 0.45)), body = mul(n, remap(n, d, 0.95, 0.91), one(n, slit)), t = add(n, q, mul(n, half(n, st2), 0.8));
    const v = add(n, add(n, mul(n, remap(n, t, 0.86, 0.8), 0.3), mul(n, remap(n, t, 0.52, 0.47), 0.3)), mul(n, remap(n, add(n, q, mul(n, z, 0.3)), 0.2, 0.15), 0.3));
    n("output", COLOR(ramp, { edge: 0 }), { value: v, alpha: mul(n, body, remap(n, w, 0.01, 0.05)) });
  });
  claw("g2ClawViolet", "Torn crescent, violet (flat tones, round head at U = 1)", [[0, "#281a5a"], [0.3, "#43309a"], [0.6, "#6a5ad0"], [0.9, "#a49af4"], [1, "#a49af4"]], 5);
  claw("g2ClawPink", "Torn crescent, pink (flat tones, round head at U = 1)", [[0, "#4a1a6a"], [0.3, "#8a2290"], [0.6, "#d43098"], [0.9, "#ff7cc0"], [1, "#ff7cc0"]], 9);
  // crescents around the X axis: every one is a piece of a cone that opens to the front
  const claws = (n, L) => all(n, L.map(([rad, a, len, w, x, roll]) => move(n, sweep(n, arc(n, rad, a, a - len, { plane: "xy", n: 64 }), RIB, { align: "center", up: "X", width: w, segs: 64, wsegs: 4, shape: "taper", wStart: 0.25, wEnd: 0.5, taperLen: 0.5, ease: "out", roll }), { ux: x })));
  mesh("g2Claws", "Five torn crescents around the X axis", n => claws(n, [[108, 200, 185, 104, 0, 50], [104, 20, 165, 92, -24, 58], [74, 285, 130, 58, 34, 38], [126, 100, 105, 54, -60, 66], [116, 300, 90, 40, 10, 44]]));
  mesh("g2ClawsFar", "Three thin crescents around the X axis, outside", n => claws(n, [[138, 150, 130, 44, -18, 62], [132, 330, 110, 36, 22, 50], [92, 60, 90, 28, 58, 40]]));
  mesh("g2Funnel", "Funnel of a rush (open cone, 560 cm behind, along X)", n => move(n, cyl(n, 34, 118, 560, { seg: 64, hseg: 24 }), { ux: -560, pitch: -90 }));
  // on the funnel: V = 1 is the mouth, strands go back and end one after the other
  tex("g2RushStrands", "Strands of a rush (from the mouth, tiles in U)", n => {
    const y = xy(n, "y"), u = add(n, xy(n, "x"), mul(n, y, 0.6)), uv = vec(n, u, one(n, y)), S = (count, height, width, seed) => n("pt_tongues", { count, height, hrand: 0.75, width, lean: 0.05, wave: 0.25, sharp: 0.6, seed }, { uv }), a = S(9, 1, 1.6, 3), b = S(17, 0.75, 1, 12), h = S(23, 0.9, 0.35, 7);
    n("output", COLOR([[0, "#140c2c"], [0.35, "#2a1c58"], [0.7, "#4f3ca4"], [1, "#8a7ce8"]], { edge: 0 }), { value: add(n, mul(n, remap(n, b, 0.05, 0.3), 0.35), mul(n, remap(n, h, 0.1, 0.5), 0.5)), alpha: mul(n, max(n, remap(n, a, 0.02, 0.2), remap(n, h, 0.1, 0.4)), remap(n, y, 1, 0.93)) });
  });
  // the heart of the rush: a white ball in a red light
  tex("g2HotOrb", "Hot orb (white ball, pink and red light)", n => {
    const r = n("gradient", { kind: "radial" }, { uv: warp(n, 0.012, 5, 3) }), b = remap(n, r, 0.68, 0.74), h = remap(n, r, 0.04, 0.74, { curve: "in", pow: 2.4 });
    n("output", COLOR([[0, "#8a0830"], [0.35, "#f01848"], [0.6, "#ff4a78"], [0.8, "#ffb0c8"], [1, "#fff4f8"]], { edge: 0 }), { value: max(n, mul(n, h, 0.62), b), alpha: max(n, mul(n, h, 0.95), b) });
  });
  book("g2HotLoops", "Hot loops atlas 2×2 (bent sharp strokes around an orb)", ATLAS, n => {
    const w = warp(n, 0.13, 4, 3), L = (rot, p) => n("ms_shape", Object.assign({ kind: "slash", size: 0.27, thick: 0.075, sweep: 150, rot }, p), { uv: w }), a = max(n, L(40), L(200, { size: 0.35, thick: 0.05, sweep: 110 }), L(-70, { size: 0.2, thick: 0.04, sweep: 120 }));
    n("output", COLOR([[0, "#ff2a64"], [0.4, "#ff7a9c"], [1, "#fff0f4"]], { edge: 0 }), { value: remap(n, a, 0.2, 1), alpha: remap(n, a, 0.02, 0.2) });
  });

  /* ======== decay bloom ======== */
  tex("g2DecayOrb", "Orb of decay (blue glass, magenta wave, horns)", n => {
    const w = warp(n, 0.02, 3, 4), horn = n("lt_rays", { count: 7, inner: 0.2, len: 0.2, width: 0.75, alt: 0.75, lrand: 0.35, bend: 1.4, soft: 0.006, seed: 5 }), hs = [horn, "side"], ball = n("shape", { shape: "circle", size: 0.29, soft: 0.006 }), r = radial(n), sh = remap(n, add(n, mul(n, xy(n, "y"), 0.8), mul(n, r, 0.35)), 0.35, 0.85), y = xy(n, "y", n("ax_twirl", { rad: 0.42, in_amt: 0.18 }, { uv: w })), band = mul(n, remap(n, y, 0.34, 0.352), remap(n, y, 0.56, 0.548)), bl = remap(n, y, 0.36, 0.56, { curve: "lin", o0: 0.32, o1: 0.5 }), glass = add(n, k(n, 0.62), mul(n, sh, 0.38)), edge = remap(n, r, 0.42, 0.56), body = n("lerp", {}, { a: n("lerp", {}, { a: glass, b: bl, alpha: band }), b: k(n, 0.16), alpha: one(n, edge) }), v = n("lerp", {}, { a: add(n, k(n, 0.1), mul(n, hs, 0.14)), b: body, alpha: ball }), h = remap(n, r, 0, 0.45, { curve: "in", pow: 2, o1: 0.4 });
    n("output", COLOR([[0, "#3a0c90"], [0.15, "#5a18c0"], [0.3, "#a018d0"], [0.45, "#d838f0"], [0.54, "#f090ff"], [0.62, "#4858f0"], [0.8, "#88b8ff"], [1, "#f0fcff"]], { edge: 0 }), { value: v, alpha: max(n, ball, horn, h) });
  });
  book("g2DecayBurst", "Burst of decay (cyan star, white and pink border, then hollow)", { cols: 4, rows: 3, cell: 512, fps: 36 }, n => {
    const b = n("g2_burst", { count: 13, r0: 0.12, r1: 0.45, spike: 0.42, rand: 0.75, hole: 0.3, h1: 0.96, band: 0.065, seed: 6 });
    n("output", COLOR([[0, "#8a20ff"], [0.16, "#ff30d8"], [0.34, "#ff9cf0"], [0.48, "#ffffff"], [0.6, "#d8ffff"], [0.74, "#28e8ff"], [1, "#10c0f8"]], { edge: 0 }), { value: [b, "depth"], alpha: b });
  });
  // round lobes: magenta matter, then a dark hole opens in each one
  book("g2DecayPuff", "Lobes of decay (magenta, dark holes open in them)", { cols: 4, rows: 4, cell: 384, fps: 24 }, n => {
    const t = n("time"), l = n("pt_lobes", { count: 4, reach: 0.25, size: 0.27, heart: 0.28, seed: 4 }, { uv: warp(n, 0.02, 3, 5) }), d = [l, "depth"], h = sub(n, d, remap(n, t, 0.36, 0.95, { o0: 1.1, o1: 0.06, curve: "lin" })), v = remap(n, h, -0.95, 0.14, { curve: "lin" }), inn = remap(n, h, 0.02, 0.1);
    n("output", COLOR([[0, "#4a10c0"], [0.3, "#8a20f0"], [0.6, "#e040ff"], [0.84, "#ff8cff"], [0.9, "#a020e0"], [1, "#22064c"]], { edge: 0 }), { value: v, alpha: mul(n, mul(n, remap(n, d, 0, 0.16), sub(n, k(n, 1), mul(n, inn, remap(n, t, 0.2, 0.75, { o0: 0.25 })))), remap(n, t, 0.86, 0.62)) });
  });
  // curtains of light in a glass dome: green, cyan, violet, with a hard lower edge
  tex("g2Aurora", "Curtains of light (green, cyan, violet, tiles in U)", n => {
    const y = xy(n, "y"), z = smooth(n, 1, 6, { oct: 2, warp: 0.5 }, uvn(n, 3, 1)), z2 = smooth(n, 1, 17, { oct: 2, warp: 0.4 }, uvn(n, 5, 1)), C = (a, lo, amp, seed) => { const f = sub(n, y, add(n, k(n, lo), mul(n, half(n, a), amp))); return mul(n, remap(n, f, 0, 0.05), remap(n, f, 0.6, 0, { curve: "in", pow: 1.7 })); }, a = C(z, 0.42, 1.1), b = C(z2, 0.18, 0.9), l = remap(n, smooth(n, 1, 9, { oct: 2, warp: 0.1 }, uvn(n, 8, 1)), 0.3, 0.65, { o0: 0.4 });
    n("output", COLOR([[0, "#1c0a60"], [0.15, "#3828c8"], [0.3, "#1890c0"], [0.45, "#28d898"], [1, "#a8ffd0"]], { edge: 0 }), { value: mul(n, max(n, a, mul(n, b, 0.85)), l), alpha: k(n, 1) });
  }, WRAP);
  tex("g2AuroraHoles", "Curtains that tear (dissolve map, tall holes, tiles in U)", n => n("output", MASK({ edge: 0 }), { value: remap(n, add(n, mul(n, smooth(n, 1, 6, { oct: 2, warp: 0.5 }, uvn(n, 6, 1)), 0.8), mul(n, smooth(n, 3, 2, { oct: 2 }), 0.2)), 0.25, 0.75) }), WRAP);
  // rolled up around the center: a hard line, light inside, flames that lean outside
  tex("g2DecayRing", "Border of decay (hot line, leaning flames, for Around the center)", n => {
    const y = xy(n, "y"), b = 0.2, x = xy(n, "x"), f = n("pt_tongues", { count: 15, height: 0.17, hrand: 0.8, width: 2, lean: 1.4, wave: 0.2, sharp: 1.2, seed: 4 }, { uv: vec(n, x, sub(n, k(n, b), y)) }), l = remap(n, abs(n, sub(n, y, k(n, b))), 0.022, 0.008), g = mul(n, remap(n, y, b, b + 0.35, { o0: 0.45, o1: 0, curve: "out", pow: 2 }), remap(n, y, b - 0.005, b + 0.005));
    n("output", MASK({ edge: 0 }), { value: max(n, l, mul(n, mul(n, remap(n, f, 0, 0.35), remap(n, y, b, b - 0.01)), 0.7), g) });
  });
  book("g2Moth", "Small butterfly, wings that flap 4×2 (loop)", { mode: "loop", cols: 4, rows: 2, cell: 256, fps: 14 }, n => {
    const m = n("g2_moth", { size: 0.44, low: 0.65, open: 0.3, flaps: 1, body: 0.012 });
    n("output", COLOR([[0, "#ffc0ff"], [0.18, "#c060ff"], [0.45, "#5a28f0"], [1, "#220c80"]], { edge: 0 }), { value: remap(n, [m, "depth"], 0, 0.6, { curve: "lin" }), alpha: m });
  });
  mesh("g2HalfBall", "Half ball (smooth, 1 m)", n => n("msphere", { r: 100, seg: 96, rings: 32, cut: 0 }));

  /* ======== prism wall ======== */
  // front face of the wall: U along it, V = height. Stars with nested zigzags, white at the foot, deep violet above
  const wallCells = (n, p) => n("g2_cells", Object.assign({ count: 4, lines: 4.6, zig: 0.36, thick: 0.25, hexs: 0.13, seed: 3 }, p), { uv: warp(n, 0.003, 9, 2) });
  tex("g2WallPaint", "Prism wall (star cells, zigzag lines, white foot)", n => {
    const c = wallCells(n), y = xy(n, "y"), st = remap(n, smooth(n, 1, 12, { oct: 2, warp: 0.1 }, uvn(n, 2, 8)), 0.3, 0.7, { o0: 0.65 }), up = remap(n, y, 0, 0.75, { o0: 0.22, o1: 0, curve: "out", pow: 1.6 }), body = add(n, remap(n, [c, "depth"], 0, 0.75, { o0: 0.42, o1: 0.2, curve: "lin" }), up), line = mul(n, mul(n, c, st), remap(n, y, 0, 1, { o0: 0.5, o1: 0.26, curve: "lin" })), foot = remap(n, add(n, y, mul(n, half(n, smooth(n, 2, 5, { oct: 3, warp: 0.4 }, uvn(n, 6, 1))), 0.16)), 0.075, -0.03, { o1: 0.55 });
    n("output", COLOR([[0, "#1c0c70"], [0.22, "#3a20b8"], [0.45, "#6a48f0"], [0.65, "#a888ff"], [0.82, "#e4c8ff"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, max(n, body, k(n, 0)), max(n, mul(n, line, one(n, [c, "hex"])), foot)), alpha: mul(n, remap(n, max(n, c, foot), 0, 1, { o0: 0.82 }), remap(n, sub(n, y, mul(n, abs(n, half(n, n("frac", {}, { x: mul(n, xy(n, "x"), 4) }))), -0.166)), 0.918, 0.912)) });
  });
  // a wall that is built star by star, from the foot
  tex("g2WallBuild", "Built star by star (dissolve map of the prism wall)", n => { const c = wallCells(n); n("output", MASK({ edge: 0 }), { value: add(n, mul(n, [c, "id"], 0.7), mul(n, [c, "depth"], 0.3)) }); });
  tex("g2WallFoot", "White fringe at the foot of a wall (tiles in U)", n => {
    const t = n("pt_tongues", { count: 34, height: 0.8, hrand: 0.8, width: 1.1, lean: 0.12, wave: 0.1, sharp: 0.7, seed: 6 }), y = xy(n, "y"); n("output", MASK({ edge: 0 }), { value: max(n, mul(n, remap(n, t, 0, 0.4), remap(n, y, 0.9, 0.1)), remap(n, y, 0.3, 0, { curve: "in", pow: 1.6 })) });
  }, WRAP);
  // three flat faces, bent like a screen, open to the back
  const screen = (n, h, x) => { const F = (w, uy, ux, yaw) => move(n, n("mplane", { w, h, sx: 8, sy: 8, orient: "front" }), { ux: ux + x, uy, uz: h / 2, yaw }); return [F(240, 0, 0, 0), F(120, 165, -39, 41), F(120, -165, -39, -41)]; };
  const wallUV = (n, h, x) => n("muvproj", { ch: "0", type: "planar", axis: "z", fit: "stretch" }, { mesh: merge(n, ...screen(n, h, x)) });
  mesh("g2Wall", "Prism wall (three faces, 330 × 320 cm)", n => wallUV(n, 320, 0));
  mesh("g2WallLow", "Foot of the prism wall (three faces, 60 cm)", n => wallUV(n, 60, 3));

  /* ======== mirror rift ======== */
  // a tall tear: distance to its torn border (positive inside)
  const rift = n => { const w = warp(n, 0.018, 7, 4), y = xy(n, "y", w), x = abs(n, sub(n, half(n, xy(n, "x", w)), mul(n, half(n, smooth(n, 1, 8, { oct: 2, warp: 0.2 }, uvn(n, 0.25, 2))), 0.09))), p = remap(n, y, 0.07, 0.93, { curve: "bump" }), z = ridged(n, 3, 15, { oct: 2, warp: 0.4 }, uvn(n, 2, 1)); return sub(n, add(n, mul(n, p, 0.205), mul(n, mul(n, half(n, z), p), 0.09)), x); };
  tex("g2RiftBody", "Tear in the air (dark blue, layers of depth inside)", n => {
    const d = rift(n), z = smooth(n, 2, 6, { oct: 3, warp: 0.8 }, uvn(n, 2, 1)), a = remap(n, add(n, d, mul(n, half(n, z), 0.05)), 0.05, 0.058), b = remap(n, add(n, d, mul(n, half(n, z), 0.07)), 0.1, 0.108);
    n("output", COLOR([[0, "#1420e8"], [0.3, "#0c12a0"], [0.6, "#080a58"], [1, "#04042a"]], { edge: 0 }), { value: add(n, mul(n, a, 0.4), mul(n, b, 0.45)), alpha: remap(n, d, 0, 0.008) });
  });
  tex("g2RiftEdge", "Tear in the air (electric border)", n => { const d = rift(n), l = remap(n, abs(n, d), 0.009, 0.003), h = remap(n, abs(n, d), 0.09, 0, { curve: "in", pow: 2.4, o1: 0.5 }); n("output", MASK({ edge: 0 }), { value: mul(n, max(n, l, h), mul(n, remap(n, xy(n, "y"), 0.02, 0.1), remap(n, xy(n, "y"), 0.98, 0.9))) }); });
  // the double: a dark blue body, a line of electric light around it, fire inside
  tex("g2RiftFigure", "Double (standing figure, dark blue, electric outline)", n => {
    const m = n("g2_man", { sh: 0.095, arms: 0.55, legs: 0.5, thick: 1.1, band: 0.04 }, { uv: warp(n, 0.01, 6, 9) }), d = [m, "depth"], z = remap(n, ridged(n, 3, 3, { oct: 2, warp: 0.7 }), 0.7, 0.95);
    n("output", COLOR([[0, "#d8f0ff"], [0.14, "#6a94ff"], [0.3, "#2030ff"], [0.55, "#0c1090"], [1, "#050630"]], { edge: 0 }), { value: sub(n, d, mul(n, z, 0.4)), alpha: m });
  });
  tex("g2RiftCracks", "Cracks in a mirror (thin white lines)", n => n("output", MASK({ edge: 0 }), { value: mul(n, max(n, n("sm_bolts", { count: 9, len: 0.48, lrand: 0.4, thick: 0.006, jag: 0.22, forks: 3, arand: 0.9, glow: 0.2, flick: 0, seed: 14 }), mul(n, n("ax_cells", { kind: "crack", freq: 6, jit: 1, thick: 0.02, soft: 0.02, seed: 4 }), 0.6)), remap(n, rift(n), 0, 0.02)) }));
  book("g2BlueCommas", "Blue spirit flames atlas 2×2 (dark commas, electric border)", ATLAS, n => {
    const w = warp(n, 0.06, 4, 5), a = n("g2_comma", { head: 0.17, len: 0.7, curl: 1.7, belly: 0.75, angle: 50, rand: 0.6, seed: 5, soft: 0.05 }, { uv: w }), d = [a, "depth"], v = add(n, d, mul(n, half(n, smooth(n, 4, 3)), 0.25));
    n("output", COLOR([[0, "#9ab8ff"], [0.1, "#3a50ff"], [0.24, "#1414f0"], [0.42, "#0a0c98"], [0.5, "#05062e"], [1, "#04041c"]], { edge: 0 }), { value: v, alpha: a });
  });
  tex("g2RiftPool", "Hole in the ground (dark blue, torn rim, folds inside)", n => {
    const w = warp(n, 0.02, 9, 5, warp(n, 0.02, 4, 2)), r = n("gradient", { kind: "radial" }, { uv: w }), pol = n("polar", {}, { uv: w }), z = smooth(n, 5, 7, { oct: 2 }, w), f = remap(n, smooth(n, 1, 13, { oct: 2, warp: 0.6 }, uvn(n, 4, 2, pol)), 0.45, 0.65), e = add(n, r, mul(n, half(n, z), 0.42)), m = remap(n, e, 0.17, 0.185), rim = remap(n, e, 0.27, 0.2), hot = remap(n, r, 0.55, 1, { curve: "in", pow: 1.8 });
    n("output", COLOR([[0, "#03031c"], [0.25, "#080c58"], [0.5, "#1418d0"], [0.75, "#3a6cff"], [1, "#a8e0ff"]], { edge: 0 }), { value: max(n, mul(n, rim, 0.72), add(n, mul(n, f, 0.4), mul(n, hot, 0.5))), alpha: m });
  });
  tex("g2RiftRays", "Blinding star (many long blue rays)", n => {
    const R = (count, width, len, lrand, seed, soft) => n("ax_rays", { count, width, wrand: 0.8, inner: 0, len, lrand, taper: 0.6, soft, flick: 0, seed }), r = radial(n), a = R(22, 0.95, 0.52, 0.3, 3, 1), b = R(38, 0.55, 0.5, 0.5, 8, 0.7), c = R(12, 0.4, 0.52, 0.15, 15, 0.7), core = remap(n, r, 0.68, 1, { curve: "in", pow: 2.2 }), fall = remap(n, r, 0, 0.8, { o0: 0, o1: 1, curve: "out", pow: 1.3 });
    n("output", COLOR([[0, "#000000"], [0.12, "#0c1470"], [0.35, "#3050e0"], [0.62, "#70b0ff"], [0.82, "#c0f0ff"], [1, "#ffffff"]], { edge: 0 }), { value: max(n, mul(n, add(n, mul(n, a, 0.5), add(n, mul(n, b, 0.3), mul(n, c, 0.4))), fall), core), alpha: k(n, 1) });
  });
  tex("g2MirrorGlass", "Glass of a mirror (blue facets, for MatCap)", n => {
    const d = add(n, mul(n, one(n, xy(n, "x")), 0.5), mul(n, xy(n, "y"), 0.5)), rim = remap(n, radial(n), 0.16, 0, { o1: 0.4 }); n("output", COLOR([[0, "#04062c"], [0.35, "#0c1490"], [0.55, "#2038f0"], [0.72, "#58a0ff"], [0.88, "#b8ecff"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, remap(n, d, 0.2, 0.9, { curve: "lin" }), rim), alpha: k(n, 1) });
  });
  // pieces of a mirror: flat, three or four sides, no two the same
  mesh("g2MirrorShards", "Piece of a mirror (thin, sharp)", n => gem(n, [[0, 0], [1, 0.34], [0, 1]], 26, 92, 4, 20, { usx: 0.16, uz: -40 }));

  const G = { align: "ground" };
  Object.assign(AF.refEffects, {
    shadowsphere: { name: "Shadow sphere", dur: 4, cam: { yaw: 0, pitch: -7, dist: 1080, tz: 140 }, layers: [
      { name: "Seed orb", tex: "tex:g2SeedOrb", life: 0.42, size: 165, s0: 0.35, s1: 1, ease: "pop", spin: 500, pz: 130, blend: "alpha", bright: 1.2, fin: 0.05, fout: 0.12 },
      { name: "Shreds that close in", tex: "g2Shreds", count: 14, life: 0.36, lifeVar: 0.2, size: 95, sizeVar: 0.4, s0: 1.1, s1: 0.3, ease: "in", pz: 130, shape: "sphere", radius: 190, vel: "radial", speed: -430, speedVar: 0.2, orbit: 160, rotRand: true, spin: 260, blend: "alpha", bright: 1.3, fin: 0.25, fout: 0.15 },
      { name: "Birth flash", tex: "tex:softGlow", delay: 0.32, life: 0.22, size: 620, s0: 0.3, s1: 1, pz: 130, bright: 0.7, c0: "#38c8f0", c1: "#5038d0", fout: 0.9 },
      { name: "Thin line inside", mesh: "mesh:g2Ball", tex: "tex:plainLight", dis: "tex:wispHoles", dtu: 3, dtv: 1.5, delay: 0.75, life: 2.55, mscale: 2.3, s0: 0.97, s1: 1, ease: "pop", face1: true, blend: "alpha", rim: true, rpow: 5, rhard: 0.9, rmin: 0, c0: "#8a80d8", c1: "#8a80d8", cr: "#9c92e4", alpha: 0.85, d0: 0.25, d1: 1, dfrom: 0.8, dsoft: 0.2, dtail: 0.3, dax: "v", fin: 0.2, fout: 0 },
      { name: "Strokes that swirl", mesh: "mesh:g2Ball", tex: "tex:g2ShadowStrokes", panX: 0.22, tileU: 2, dst: "tex:perlin", dsU: 0.05, dsV: 0.08, dsX: 0.05, dsY: 0.04, dis: "tex:wispHoles", dtu: 3, dtv: 1.5, delay: 0.55, life: 2.75, mscale: 2.31, face1: true, blend: "alpha", c0: "#5a4694", c1: "#5a4694", alpha: 0.6, rim: true, rpow: 1.6, rmin: 1, cr: "#241a50", d0: 0, d1: 1, dfrom: 0.82, dsoft: 0.1, dtail: 0.5, dax: "v", fin: 0.2, fout: 0 },
      { name: "Sphere", mesh: "mesh:g2Ball", tex: "tex:g2ShadowFolds", panX: 0.07, dst: "tex:perlin", dsU: 0.04, dsV: 0.07, dsX: 0.03, dsY: 0.05, dis: "tex:wispHoles", dtu: 3, dtv: 1.5, delay: 0.6, life: 2.8, mscale: 2.3, blend: "alpha", bright: 1.15, rim: true, rpow: 1.8, rmin: 1, cr: "#1a1240", d0: 0, d1: 1, dfrom: 0.8, dsoft: 0.08, dtail: 0.45, dax: "v", edge: 1.6, ce: "#6a5ce0", fout: 0 },
      { name: "Sphere, birth with holes", mesh: "mesh:g2Ball", tex: "tex:g2ShadowFolds", panX: 0.3, dis: "tex:wispHoles", dtu: 3, dtv: 1.5, delay: 0.36, life: 0.26, mscale: 2.3, s0: 0.35, s1: 1, blend: "alpha", bright: 1.4, rim: true, rpow: 1.8, rmin: 1, cr: "#3a2c80", d0: 0.6, d1: 0, dfrom: 0, dsoft: 0.1, dtail: 0, edge: 1.5, ce: "#6a5ce0", fout: 0 },
      { name: "Outer veil", mesh: "mesh:g2Ball", tex: "tex:g2ShadowStrokes", tex2: "tex:perlin", panX: 0.12, tileU: 3, delay: 0.6, life: 2.7, mscale: 2.58, blend: "alpha", c0: "#26174a", c1: "#26174a", alpha: 0.9, fin: 0.1, fout: 0.15 },
      { name: "Strokes thrown outside", tex: "tex:g2ShadowHalo", uvm: "polar", panX: 0.5, ptw: 0.35, delay: 0.4, life: 0.55, size: 900, s0: 0.55, s1: 1.08, pz: 150, blend: "alpha", c0: "#3a2468", c1: "#241548", fout: 0.7 },
      { name: "Halo", tex: "tex:g2ShadowHalo", uvm: "polar", panX: 0.035, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.04, dsY: 0.06, delay: 0.5, life: 2.9, size: 700, s0: 0.85, s1: 1, ease: "pop", pz: 145, blend: "alpha", c0: "#281848", c1: "#281848", fin: 0.08, fout: 0.2 },
      { name: "End, torn smoke", tex: "g2ShadowPuffs", dis: "tex:wispHoles", d0: 0.35, d1: 1, dfrom: 0, dsoft: 0.45, dtail: 0, delay: 2.85, count: 18, life: 1, lifeVar: 0.15, size: 260, sizeVar: 0.4, s0: 0.4, s1: 1.2, pz: 130, shape: "sphere", radius: 190, vel: "radial", flat: 0.3, speed: 110, speedVar: 0.5, drag: 1.2, grav: 60, blend: "alpha", bright: 1.1, alpha: 0.75, fin: 0.2, fout: 0.4 },
      { name: "End, shreds", tex: "g2Shreds", delay: 3.05, count: 18, life: 0.8, lifeVar: 0.25, size: 80, sizeVar: 0.5, s0: 0.7, s1: 0.2, ease: "lin", pz: 140, shape: "sphere", radius: 210, vel: "radial", speed: 160, speedVar: 0.5, grav: 120, orbit: 60, rotRand: true, spin: 160, blend: "alpha", bright: 1.4, fin: 0.1, fout: 0.3 },
      { name: "Mist on the ground", tex: "tex:creepMist", uvm: "polar", panX: 0.03, dst: "tex:perlin", dsU: 0.03, dsV: 0.06, dsX: 0.05, dsY: -0.2, dsT: 2, delay: 0.45, life: 3.3, size: 860, s0: 0.5, s1: 1, ease: "pop", pz: 4, ...G, blend: "alpha", duo: true, c0: "#503c88", c1: "#503c88", c2: "#1e1238", cmix: 1.1, alpha: 0.9, fin: 0.03, fout: 0.2 },
      { name: "Shadow on the ground", tex: "tex:softGlow", life: 3.8, size: 900, s0: 0.15, s1: 1, ease: "pop", pz: 2, ...G, blend: "alpha", c0: "#050210", c1: "#050210", alpha: 0.95, fin: 0.03, fout: 0.15 } ] },
    shadowrush: { name: "Shadow rush", dur: 1.9, cam: { yaw: -128, pitch: -6, dist: 960, tz: 150, tx: 60 }, layers: [
      { name: "Sparks", tex: "tex:softGlow", spawn: "rate", emit: 1.0, rate: 46, emx: 780, px: -430, pz: 165, shape: "sphere", radius: 60, life: 0.55, lifeVar: 0.4, size: 13, sizeVar: 0.6, s1: 0.3, ease: "lin", vel: "conex", cone: 70, speed: 420, speedVar: 0.5, drag: 1.5, turb: 14, bright: 3, c0: "#ff8ab0", c1: "#ff1848", fout: 0.4 },
      { name: "End, sparks", tex: "tex:softGlow", delay: 1.03, count: 40, life: 0.6, lifeVar: 0.4, size: 15, sizeVar: 0.6, s1: 0.2, ease: "lin", px: 390, pz: 165, shape: "sphere", radius: 25, vel: "radial", speed: 520, speedVar: 0.6, drag: 3, bright: 3, c0: "#ffa0c0", c1: "#ff1848", fout: 0.4 },
      { name: "End, star", tex: "tex:thinStar", delay: 1.0, life: 0.16, size: 420, s0: 0.5, s1: 1, px: 390, pz: 165, bright: 1.6, c0: "#ff8ab0", c1: "#ff1848", fout: 0.8 },
      { name: "Orb, loops", tex: "g2HotLoops", sub: "rand", spawn: "rate", emit: 1.0, rate: 13, emx: 780, px: -430, pz: 165, vel: "conex", cone: 0, speed: 780, speedVar: 0, life: 0.13, size: 135, sizeVar: 0.35, s0: 0.75, s1: 1.2, rotRand: true, spin: 200, blend: "alpha", bright: 1.5, fout: 0.3 },
      { name: "Orb", tex: "tex:g2HotOrb", life: 1.06, size: 150, s0: 0.5, s1: 1.05, px: -430, pz: 165, vel: "conex", cone: 0, speed: 780, speedVar: 0, blend: "alpha", bright: 1.4, fin: 0.06, fout: 0.05 },
      { name: "Red light", tex: "tex:softGlow", life: 1.06, size: 380, px: -430, pz: 165, vel: "conex", cone: 0, speed: 780, speedVar: 0, bright: 0.45, c0: "#ff1440", c1: "#ff1440", fin: 0.15, fout: 0.1 },
      ...[["Pink crescents", "g2ClawsFar", "g2ClawPink", 1.18, 330, 60, 0.75, 1.12], ["Violet crescents", "g2Claws", "g2ClawViolet", 1.3, 280, 0, 1, 1.08]].map(([name, m, t, sc, spin, roll, a, b]) => ({ name, mesh: "mesh:" + m, tex: "tex:" + t, dis: "tex:wispHoles", dtu: 2, d0: 0, d1: 1, dfrom: 0.74, dsoft: 0.12, dtail: 0.35, edge: 0.6, ce: "#8a7cf0", life: 1.35, mscale: sc, s0: 0.35, s1: b, ease: "out", px: -430, pz: 165, vel: "conex", cone: 0, speed: 780, speedVar: 0, roll, spin, spax: "x", blend: "alpha", bright: 1.2, fin: 0.06, fout: 0 })),
      { name: "Funnel, strands", mesh: "mesh:g2Funnel", tex: "tex:g2RushStrands", panX: 0.7, tileU: 2, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.2, dsY: 0.6, dis: "tex:wispHoles", d0: 0, d1: 1, dfrom: 0.65, dsoft: 0.2, dtail: 0.4, dax: "b", life: 1.3, mscale: 1.2, s0: 0.35, s1: 1.05, ease: "out", px: -440, pz: 165, vel: "conex", cone: 0, speed: 780, speedVar: 0, blend: "alpha", bright: 1.1, fin: 0.1, fout: 0 },
      { name: "Shreds left behind", tex: "g2Shreds", spawn: "rate", emit: 1.0, rate: 34, emx: 780, px: -450, pz: 160, shape: "sphere", radius: 105, life: 0.7, lifeVar: 0.3, size: 90, sizeVar: 0.5, s0: 0.8, s1: 0.3, ease: "lin", vel: "conex", cone: 40, speed: 260, speedVar: 0.5, drag: 1.2, rotRand: true, spin: 220, blend: "alpha", bright: 1.3, fin: 0.08, fout: 0.35 },
      { name: "Smoke left behind", tex: "g2ShadowPuffs", dis: "tex:wispHoles", d0: 0.25, d1: 1, dfrom: 0, dsoft: 0.4, dtail: 0, spawn: "rate", emit: 1.0, rate: 26, emx: 780, px: -520, pz: 120, shape: "sphere", radius: 70, life: 0.75, lifeVar: 0.2, size: 150, sizeVar: 0.4, s0: 0.6, s1: 1.4, vel: "conex", cone: 30, speed: 160, speedVar: 0.5, blend: "alpha", bright: 1, alpha: 0.8, fin: 0.12, fout: 0.3 },
      { name: "Red light on the ground", tex: "tex:softGlow", life: 1.06, size: 460, px: -430, pz: 3, ...G, vel: "conex", cone: 0, speed: 780, speedVar: 0, bright: 0.5, c0: "#ff1c50", c1: "#ff1c50", fin: 0.1, fout: 0.1 },
      { name: "Shadow on the ground", tex: "tex:softGlow", spawn: "rate", emit: 1.0, rate: 24, emx: 780, px: -430, pz: 2, ...G, life: 0.8, size: 330, blend: "alpha", c0: "#08031a", c1: "#120830", alpha: 0.4, fin: 0.05, fout: 0.7 } ] },
    decaybloom: { name: "Decay bloom", dur: 3.3, cam: { yaw: -62, pitch: -9, dist: 960, tz: 120, tx: -20 }, layers: [
      { name: "Orb, thrown", tex: "tex:g2DecayOrb", life: 0.46, size: 74, px: -322, pz: 130, vel: "conex", cone: 0, speed: 700, speedVar: 0, grav: -950, spin: -420, blend: "alpha", bright: 1.3, fin: 0.05, fout: 0 },
      { name: "Trail of the orb", tex: "tex:cometDrop", life: 0.46, size: 60, stretch: 4, px: -400, pz: 142, vel: "conex", cone: 0, speed: 700, speedVar: 0, grav: -950, align: "vel", bright: 1, c0: "#a050ff", c1: "#e040ff", fin: 0.15, fout: 0.2 },
      { name: "Orb, on the ground", tex: "tex:g2DecayOrb", delay: 0.46, life: 0.24, size: 84, s0: 1, s1: 0.45, ease: "in", pz: 32, spin: -160, blend: "alpha", bright: 1.4, fout: 0 },
      { name: "Light that gathers", tex: "tex:softGlow", delay: 0.46, life: 0.26, size: 260, s0: 1.3, s1: 0.3, ease: "in", pz: 40, bright: 1, c0: "#8a30ff", c1: "#ff50f0", fin: 0.4, fout: 0 },
      { name: "Butterflies", tex: "g2Moth", sub: "fps", delay: 0.95, count: 13, life: 2, lifeVar: 0.25, size: 44, sizeVar: 0.4, s0: 0.6, s1: 0.8, ease: "pop", pz: 95, shape: "sphere", radius: 200, vel: "radial", speed: 45, speedVar: 0.6, grav: 22, orbit: 14, turb: 34, bright: 1.5, blend: "alpha", fin: 0.1, fout: 0.25 },
      { name: "Burst", tex: "g2DecayBurst", step: true, delay: 0.7, life: 0.3, size: 760, s0: 0.7, s1: 1, pz: 60, blend: "alpha", bright: 1.25, fout: 0 },
      { name: "Burst, light", tex: "tex:softGlow", delay: 0.7, life: 0.3, size: 900, s0: 0.4, s1: 1, pz: 70, bright: 0.7, c0: "#5a40ff", c1: "#a020ff", fout: 0.8 },
      { name: "Dome, bright rim", mesh: "mesh:g2HalfBall", tex: "tex:plainLight", dis: "tex:g2AuroraHoles", delay: 0.76, life: 1.15, mscale: 2.95, s0: 0.45, s1: 1, ease: "pop", face1: true, rim: true, rpow: 4, rhard: 0.75, rmin: 0, c0: "#000000", c1: "#000000", cr: "#ffb0ff", bright: 1.1, d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.12, dtail: 0.6, dax: "v", fout: 0 },
      { name: "Dome, curtains", mesh: "mesh:g2HalfBall", tex: "tex:g2Aurora", tileU: 2, panX: 0.14, dst: "tex:perlin", dsU: 0.05, dsV: 0.1, dsX: 0.1, dsY: 0.15, dis: "tex:g2AuroraHoles", delay: 0.76, life: 1.15, mscale: 2.94, s0: 0.45, s1: 1, ease: "pop", face1: true, bright: 0.8, rim: true, rpow: 2, rmin: 0.6, cr: "#4068ff", d0: 0, d1: 1, dfrom: 0.38, dsoft: 0.1, dtail: 0.6, dax: "v", edge: 1.2, ce: "#ff40e0", fout: 0 },
      { name: "Lobes of decay", tex: "g2DecayPuff", delay: 0.84, life: 0.62, count: 1, size: 600, s0: 0.75, s1: 1.05, pz: 105, blend: "alpha", bright: 1, fin: 0.08, fout: 0 },
      { name: "Lobes of decay, second", tex: "g2DecayPuff", delay: 0.92, life: 0.62, count: 2, size: 330, sizeVar: 0.3, s0: 0.6, s1: 1.1, pz: 90, shape: "ring", radius: 130, rotRand: true, blend: "alpha", bright: 0.95, fin: 0.08, fout: 0 },
      { name: "Dome, violet glass", mesh: "mesh:g2HalfBall", tex: "tex:plainWhite", dis: "tex:g2AuroraHoles", delay: 0.76, life: 1.15, mscale: 2.93, s0: 0.45, s1: 1, ease: "pop", blend: "alpha", c0: "#2a10a0", c1: "#1c0660", alpha: 0.6, rim: true, rpow: 2, rmin: 0.55, cr: "#3a1cc8", d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.2, dtail: 0.6, dax: "v", fout: 0 },
      { name: "Border on the ground", tex: "tex:g2DecayRing", uvm: "polar", panX: 0.06, dis: "tex:wispHoles", delay: 0.76, life: 2.2, size: 735, s0: 0.45, s1: 1, ease: "pop", pz: 5, ...G, bright: 1.5, c0: "#ff48e8", c1: "#a030ff", d0: 0, d1: 1, dfrom: 0.35, dsoft: 0.25, dtail: 0, fout: 0 },
      { name: "Decay on the ground, veins", tex: "tex:poisonVeins", tileU: 1.5, tileV: 1.5, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.05, dsY: 0.08, msk: "tex:softDisc", dis: "tex:wispHoles", delay: 0.8, life: 2.4, size: 900, s0: 0.5, s1: 1, ease: "pop", pz: 4, ...G, bright: 0.9, c0: "#e040ff", c1: "#6a20e0", d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.3, dtail: 0, fin: 0.05, fout: 0.1 },
      { name: "Decay on the ground", tex: "tex:poolShape", dis: "tex:fromBorder", delay: 0.76, life: 2.5, size: 780, s0: 0.45, s1: 1, ease: "pop", pz: 3, ...G, blend: "alpha", c0: "#1c0644", c1: "#12042c", alpha: 0.95, d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.15, dtail: 0, edge: 0.8, ce: "#b030ff", fout: 0 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.7, life: 1.3, size: 1100, s0: 0.4, s1: 1, pz: 2, ...G, bright: 0.6, c0: "#9a40ff", c1: "#5a18c0", fout: 0.9 } ] },
    prismwall: { name: "Prism wall", dur: 3.6, cam: { yaw: 152, pitch: -7, dist: 900, tz: 145, tx: 0 }, layers: [
      { name: "Bright triangles, birth", tex: "tex:prismShard", spawn: "rate", delay: 0.3, emit: 0.75, rate: 60, emx: 170, px: -200, pz: 230, shape: "sphere", radius: 140, life: 0.5, lifeVar: 0.4, size: 13, sizeVar: 0.6, s1: 0.2, ease: "lin", vel: "cone", cone: 60, speed: 110, speedVar: 0.5, rotRand: true, spin: 300, bright: 1.7, c0: "#c8b0ff", c1: "#6a50ff", fin: 0.1, fout: 0.3 },
      { name: "Fringe at the foot", mesh: "mesh:g2WallLow", tex: "tex:g2WallFoot", tileU: 1, panX: 0.12, dst: "tex:perlin", dsU: 0.04, dsV: 0.12, dsX: 0.2, dsY: 0.4, delay: 0.12, life: 3, s0: 0.96, s1: 1, ease: "pop", px: -250, vel: "conex", cone: 0, speed: 170, speedVar: 0, bright: 0.7, c0: "#b8a0ff", c1: "#9078ff", fin: 0.05, fout: 0.12 },
      { name: "Wall, built from the foot", mesh: "mesh:g2Wall", tex: "tex:g2WallPaint", dis: "tex:g2WallBuild", delay: 0.25, life: 0.85, px: -228, vel: "conex", cone: 0, speed: 170, speedVar: 0, blend: "alpha", bright: 1.25, d0: 1, d1: 0, dfrom: 0, dsoft: 0.06, dtail: 0.72, dax: "v", edge: 2.4, ce: "#e0c8ff", fout: 0 },
      { name: "Wall", mesh: "mesh:g2Wall", tex: "tex:g2WallPaint", dis: "tex:g2WallBuild", delay: 1.1, life: 2.1, px: -84, vel: "conex", cone: 0, speed: 170, speedVar: 0, blend: "alpha", bright: 1.15, tex2: "tex:perlin", t2m: "mul", t2s: 0.45, t2b: 1.9, t2U: 1.5, t2V: 0.75, t2X: 0.12, t2Y: 0.3, d0: 0, d1: 1, dfrom: 0.74, dsoft: 0.06, dtail: 0.4, dax: "v", edge: 2.4, ce: "#e0c8ff", fout: 0 },
      { name: "End, triangles", tex: "tex:prismShard", delay: 2.75, count: 60, life: 0.7, lifeVar: 0.35, size: 17, sizeVar: 0.6, s1: 0.2, ease: "lin", px: 215, pz: 170, shape: "sphere", radius: 150, vel: "radial", speed: 170, speedVar: 0.6, grav: 60, drag: 1, rotRand: true, spin: 300, bright: 1.8, c0: "#c8b0ff", c1: "#6a50ff", fin: 0.2, fout: 0.3 },
      { name: "Line of light", tex: "tex:beamSoft", life: 0.4, size: 420, stretch: 0.12, s0: 0.2, s1: 1, px: -255, pz: 12, bright: 1.6, c0: "#e0d0ff", c1: "#8060ff", fout: 0.6 },
      { name: "Light behind", tex: "tex:softGlow", delay: 0.3, life: 2.9, size: 700, px: -260, pz: 130, vel: "conex", cone: 0, speed: 170, speedVar: 0, bright: 0.35, c0: "#7a50ff", c1: "#5a38f0", fin: 0.2, fout: 0.2 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.05, life: 3.2, size: 620, px: -240, pz: 3, ...G, vel: "conex", cone: 0, speed: 170, speedVar: 0, bright: 0.7, c0: "#8a60ff", c1: "#6a40ff", fin: 0.1, fout: 0.2 } ] },
    mirrorrift: { name: "Mirror rift", dur: 2.9, cam: { yaw: 0, pitch: -8, dist: 840, tz: 145 }, layers: [
      { name: "Flash", tex: "tex:softGlow", delay: 1.62, life: 0.16, size: 1100, s0: 0.5, s1: 1, pz: 150, bright: 1.3, c0: "#a0d8ff", c1: "#3050ff", fout: 0.9 },
      { name: "Blinding star", tex: "tex:g2RiftRays", delay: 1.63, life: 0.62, size: 1000, s0: 0.35, s1: 1, rot: 8, spin: 10, pz: 150, bright: 1.15, fout: 0.65 },
      { name: "Pieces of the mirror", mesh: "mesh:g2MirrorShards", tex: "tex:g2MirrorGlass", cap: true, blend: "alpha", delay: 1.62, count: 34, life: 1.05, lifeVar: 0.3, mscale: 0.75, sizeVar: 0.7, s1: 0.1, ease: "in", pz: 150, shape: "sphere", radius: 70, vel: "radial", speed: 620, speedVar: 0.6, drag: 1.6, grav: -520, rotRand: true, spin: 420, bright: 1.05, fout: 0.05 },
      { name: "Blue flames, thrown", tex: "g2BlueCommas", delay: 1.64, count: 22, life: 0.7, lifeVar: 0.3, size: 85, sizeVar: 0.5, s0: 1, s1: 0.3, pz: 140, shape: "sphere", radius: 60, vel: "radial", speed: 480, speedVar: 0.6, drag: 2.5, rotRand: true, spin: 260, blend: "alpha", bright: 1.4, fout: 0.3 },
      { name: "Sparks", tex: "tex:sparkStreak", align: "vel", delay: 1.62, count: 40, life: 0.5, lifeVar: 0.4, size: 9, stretch: 6, sizeVar: 0.5, s1: 0.2, pz: 150, shape: "sphere", radius: 30, vel: "radial", speed: 1100, speedVar: 0.6, drag: 3, bright: 3, c0: "#c8f0ff", c1: "#2a40ff", fout: 0.3 },
      { name: "Cracks", tex: "tex:g2RiftCracks", dis: "tex:growOut", delay: 1.34, life: 0.3, size: 330, pz: 162, bright: 2, c0: "#d8f4ff", c1: "#ffffff", d0: 1, d1: 0, dfrom: 0, dsoft: 0.1, dtail: 0, fout: 0 },
      { name: "Flames that gather", tex: "g2BlueCommas", spawn: "rate", delay: 0.12, emit: 0.4, rate: 60, life: 0.42, lifeVar: 0.2, size: 90, sizeVar: 0.4, s0: 1, s1: 0.4, pz: 45, shape: "disc", radius: 60, vel: "cone", cone: 40, speed: 300, speedVar: 0.6, orbit: 220, rotRand: true, spin: 240, blend: "alpha", bright: 1.4, fin: 0.12, fout: 0.25 },
      { name: "Tear, electric border", tex: "tex:g2RiftEdge", dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsT: 2, dsX: 0.1, dsY: 0.6, delay: 0.4, life: 1.24, size: 330, s0: 0.75, s1: 1, ease: "pop", pz: 162, bright: 1.3, c0: "#3a50ff", c1: "#5a80ff", fin: 0.08, fout: 0 },
      { name: "Double", tex: "tex:g2RiftFigure", dst: "tex:perlin", dsU: 0.025, dsV: 0.03, dsT: 2, dsY: 0.5, delay: 0.9, life: 0.74, size: 235, pz: 146, blend: "alpha", bright: 1.6, fout: 0 },
      { name: "Double, assembled from the feet", tex: "tex:g2RiftFigure", dst: "tex:perlin", dsU: 0.025, dsV: 0.03, dsT: 2, dsY: 0.5, dis: "tex:wispHoles", delay: 0.5, life: 0.4, size: 235, pz: 146, blend: "alpha", bright: 1.6, d0: 1, d1: 0, dfrom: 0, dsoft: 0.08, dtail: 0.6, dax: "v", edge: 2, ce: "#6a90ff", fout: 0 },
      { name: "Flames around the tear", tex: "g2BlueCommas", spawn: "rate", delay: 0.5, emit: 1.0, rate: 15, life: 0.5, lifeVar: 0.3, size: 58, sizeVar: 0.4, s0: 0.5, s1: 1, pz: 150, shape: "sphere", radius: 105, vel: "cone", cone: 50, speed: 90, orbit: 60, rotRand: true, spin: 120, blend: "alpha", bright: 1.4, fin: 0.2, fout: 0.35 },
      { name: "Tear", tex: "tex:g2RiftBody", dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsT: 2, dsX: 0.1, dsY: 0.6, delay: 0.4, life: 1.24, size: 330, s0: 0.75, s1: 1, ease: "pop", pz: 162, blend: "alpha", bright: 1.1, fin: 0.08, fout: 0 },
      { name: "Blue light", tex: "tex:softGlow", delay: 0.2, life: 1.46, size: 560, pz: 150, bright: 0.5, c0: "#1830ff", c1: "#3050ff", fin: 0.3, fout: 0 },
      { name: "Hole in the ground, light", tex: "tex:softGlow", life: 2.4, size: 560, s0: 0.3, s1: 1, ease: "pop", pz: 6, ...G, bright: 0.6, c0: "#2038ff", c1: "#1420c0", fin: 0.05, fout: 0.4 },
      { name: "Hole in the ground", tex: "tex:g2RiftPool", dis: "tex:fromBorder", life: 2.6, size: 330, s0: 0.15, s1: 1, ease: "pop", spin: 14, pz: 4, ...G, blend: "alpha", bright: 1.4, d0: 0, d1: 1, dfrom: 0.68, dsoft: 0.08, dtail: 0, edge: 2, ce: "#2a40ff", fout: 0 },
      { name: "Burst on the ground", tex: "tex:g2RiftRays", delay: 1.63, life: 0.8, size: 950, s0: 0.4, s1: 1, pz: 8, ...G, bright: 0.7, fout: 0.7 },
      { name: "Dark ground", tex: "tex:softGlow", life: 2.8, size: 620, s0: 0.3, s1: 1, ease: "pop", pz: 2, ...G, blend: "alpha", c0: "#020214", c1: "#020214", alpha: 0.9, fin: 0.05, fout: 0.25 } ] },
  });
})();
