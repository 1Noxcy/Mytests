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
float g2_man(vec2 uv, vec4 A, vec3 B){ vec2 P=vec2(uv.x-0.5,uv.y); float w=A.w, s=A.x, d=length((P-vec2(0.,0.875))*vec2(1.15,0.92))-0.046*(0.7+0.3*w);
  if(B.y>0.){ for(int q=0;q<5;q++){ float f=float(q)-2.; d=g2_un(d,g2_cap(P,vec2(f*0.014,0.9),vec2(f*0.021+0.012,0.9+B.y*(0.085-0.012*f*f+(q==1?0.022:0.))),0.02,0.001),0.008); } }
  d=g2_un(d,g2_cap(P,vec2(0.,0.8),vec2(0.,0.72),0.02*w,0.034*w),0.02);
  for(int q=0;q<2;q++){ float g=q==0?1.:-1.; vec2 p=vec2(P.x*g,P.y); d=g2_un(d,g2_cap(p,vec2(s*0.55,0.715),vec2(0.028+0.012*B.z,0.5),(0.044+0.008*B.z)*w,(0.032+0.02*B.z)*w),0.03); d=g2_un(d,g2_cap(p,vec2(0.,0.7),vec2(0.,0.52),0.05*w,0.04*w),0.03); if(B.z>0.) d=min(d,g2_cap(p,vec2(0.03,0.765),vec2(0.052,0.765+0.05*B.z),0.022*w,0.004));
  vec2 e=mix(vec2(s+0.03+A.y*0.07,0.585),vec2(s+0.055,0.6+0.01*g),B.x), h=mix(vec2(s+0.02+A.y*0.13,0.45),vec2(s+0.05-0.035*g,0.49+0.03*g),B.x); d=g2_un(d,g2_cap(p,vec2(s*0.95,0.72),e,(0.03+0.006*B.z)*w,(0.021+0.009*B.z)*w),0.02); d=min(d,g2_cap(p,e,h,(0.021+0.008*B.z)*w,(0.012+0.008*B.z)*w));
  vec2 k=mix(vec2(0.045+A.z*0.045,0.27),vec2(0.05,0.275+0.01*g),B.x), f=mix(vec2(0.045+A.z*0.08,0.045),q==0?vec2(0.062,0.03):vec2(0.018,0.12),B.x); d=g2_un(d,g2_cap(p,vec2(0.036,0.48),k,0.046*w,0.03*w),0.015); d=min(d,g2_cap(p,k,f,0.03*w,0.015*w)); d=g2_un(d,g2_cap(p,f,f+vec2(0.012,-0.012),0.018*w,0.014*w),0.01); }
  return -d; }
/* Prism stars: six-pointed cells, zigzag lines nested around them, a small hexagon between two cells of a row. A = cells across, lines, zigzag, line thickness ; B = small hexagon, seed. Returns (lines, depth of the star, random, hexagon) */
vec4 g2_cells(vec2 uv, vec4 A, vec2 B){ float n=max(1.,floor(A.x+0.5)), m=max(1.,floor(n/1.7320508+0.5)); vec2 q=vec2(uv.x*n,uv.y*m*1.7320508), S=vec2(1.,1.7320508), a=(fract(q/S+0.5)-0.5)*S, b=(fract(q/S)-0.5)*S; bool k=dot(a,a)<dot(b,b); vec2 l=k?a:b, id=floor((q-l)*2./S+0.5);
  vec3 t=vec3(l.y,-0.5*l.y+0.8660254*l.x,-0.5*l.y-0.8660254*l.x); float t1=max(t.x,max(t.y,t.z)), t2=max(-t.x,max(-t.y,-t.z)), d=max(min(t1,t2)/0.4330127,max(t1,t2)/(0.4330127*(1.+A.z*1.4)));
  float z=max(d-0.46,0.)/0.54*A.y, f=fract(z), g=fract(z*3.), aa=0.05*A.y/3.; float li=max(1.-g2_ss(A.w*0.5,A.w*0.5+aa,abs(f-A.w*0.5)),0.55*(1.-g2_ss(0.14,0.14+aa*3.,abs(g-0.5)))+0.3*(1.-f))*g2_ss(0.45,0.47,d);
  float an=atan(l.x,l.y), se=TAU/6., av=(floor(an/se)+0.5)*se; vec2 v=l-vec2(sin(av),cos(av))*0.5; vec2 c=abs(v); float hx=max(c.x*0.8660254+c.y*0.5,c.y)+(abs(sin(av))<0.9?9.:0.), h=1.-g2_ss(B.x,B.x+0.008,hx), hl=max(1.-g2_ss(0.006,0.014,abs(hx-B.x)),0.6*(1.-g2_ss(0.003,0.01,abs(hx-B.x*0.8))));
  return vec4(max(li*(1.-h),B.x>0.?hl:0.),clamp(1.-d,0.,1.),hcell(vec3(mod(id.x,n*2.),mod(id.y,m*2.),5.),B.y).x,h); }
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
        params: [R("sh", "Shoulders", 0.03, 0.2, 0.005, 0.09, "Half width of the shoulders."), R("arms", "Arms open", 0, 1, 0.01, 0.35, "0 = along the body, 1 = away from it."), R("legs", "Legs open", 0, 1, 0.01, 0.35, "0 = feet together."), R("thick", "Thickness", 0.3, 2, 0.01, 1, "Low = thin and strange, high = heavy or in armor."), R("step", "Walking", 0, 1, 0.01, 0, "0 = standing, 1 = one foot in front, elbows bent."), R("hair", "Spiky hair", 0, 1.5, 0.01, 0, "Height of the hair. 0 = none."), R("coat", "Jacket", 0, 1.5, 0.01, 0, "A large jacket with a collar. 0 = none."), R("band", "Outline width", 0.002, 0.1, 0.001, 0.03, "Distance from the border where Depth reaches 1.")],
        code: c => { const e = `g2_man(${c.in("uv")}, ${vk(c, "sh", "arms", "legs", "thick")}, ${vk(c, "step", "hair", "coat")})`; return { out: `g2_ss(0.,0.004,${e})`, depth: `clamp(${e}/max(${c.p("band")},0.002),0.,1.)` }; } },
      g2_cells: { title: "Prism Stars", cat: "gen", kw: "hexagon star cells shield wall energy zigzag pattern kaleidoscope prism mosaic hexagone étoile bouclier mur motif",
        desc: "A mosaic of six-pointed stars with zigzag lines nested around them, and a small hexagon between two stars: energy walls and shields. Tiles in U and V (keep Cells at 4, 7 or 11 for regular stars).",
        inputs: [UVIN], outputs: [F("out", "Lines"), F("depth", "Star depth"), F("id", "Random"), F("hex", "Hexagons")],
        params: [R("count", "Cells", 1, 16, 1, 4, "How many stars across the frame."), R("lines", "Lines", 1, 8, 0.1, 5, "How many bands are nested around a star. Each one has a bright line and thin folds."), R("zig", "Zigzag", 0, 0.8, 0.01, 0.34, "Length of the points: 0 = hexagons, 0.4 = clear points."), R("thick", "Thickness", 0.02, 0.5, 0.01, 0.24, "Thickness of the bright line, as a part of its band."), R("hexs", "Hexagon size", 0, 0.3, 0.005, 0.13, "Size of the small hexagon between two stars of a row. 0 = none."), SEED],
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
  const ATLAS = { cols: 2, rows: 2, cell: 512, fps: 8, vary: true, stillT: 0.5 };

  /* ======== shadow sphere ======== */
  // long soft folds along U, 4 values: the paint of a ball of smoke
  tex("g2ShadowFolds", "Folds of shadow (broad, blurred, almost flat, seamless)", n => {
    const a = smooth(n, 3, 7, { oct: 1, warp: 0.5 }, uvn(n, 1, 2)), b = smooth(n, 4, 19, { oct: 2, warp: 0.4 }, uvn(n, 1, 3)), c = smooth(n, 2, 41, { oct: 1, warp: 0.5 }, uvn(n, 1, 2)), back = mul(n, remap(n, a, 0.5, 0.56), remap(n, a, 0.8, 0.52, { curve: "lin" }));
    n("output", COLOR([[0, "#1d1732"], [0.35, "#282042"], [0.65, "#322950"], [0.85, "#3c325e"], [1, "#473d6c"]], { edge: 0 }), { value: add(n, mul(n, remap(n, c, 0.3, 0.7), 0.4), add(n, mul(n, remap(n, b, 0.3, 0.7), 0.26), mul(n, back, 0.36))), alpha: k(n, 1) });
  }, WRAP);
  // seen by the camera (MatCap): the pale line inside the border, thicker on the sides
  tex("g2ShadowLine", "Pale line inside a ball (for MatCap)", n => {
    const w = warp(n, 0.012, 3, 4), r = n("gradient", { kind: "radial" }, { uv: w }), side = remap(n, abs(n, half(n, xy(n, "x"))), 0.05, 0.36), z = remap(n, smooth(n, 3, 9, { oct: 1, warp: 0.4 }), 0.3, 0.55, { o0: 0.55 }), d = sub(n, r, k(n, 0.115)), l = mul(n, remap(n, d, -0.032, -0.012), remap(n, d, 0.06, 0.016, { curve: "in", pow: 1.5 })), h = mul(n, remap(n, d, -0.05, 0), remap(n, d, 0.24, 0, { curve: "in", pow: 1.8, o1: 0.22 }));
    n("output", MASK({ edge: 0 }), { value: mul(n, max(n, l, h), mul(n, z, add(n, mul(n, side, 0.7), k(n, 0.3)))) });
  });
  // rolled up around the center, over the border of the ball: no hard silhouette, the smoke goes a little beyond
  tex("g2ShadowRim", "Soft border of a ball of smoke (for Around the center)", n => {
    const y = xy(n, "y"), a = smooth(n, 1, 5, { oct: 2, warp: 0.5 }, uvn(n, 7, 3)), b = smooth(n, 1, 14, { oct: 2, warp: 0.4 }, uvn(n, 16, 5)), t = add(n, y, add(n, mul(n, half(n, a), 0.2), mul(n, half(n, b), 0.07)));
    n("output", MASK({ edge: 0 }), { value: mul(n, mul(n, remap(n, t, 0.14, 0.32), remap(n, y, 0.03, 0.12)), remap(n, y, 0.47, 0.335)) });
  }, WRAP);
  tex("g2SoftNoise", "Soft noise (seamless, for Distortion)", n => n("output", MASK({ edge: 0 }), { value: smooth(n, 4, 27, { oct: 2, warp: 0.2 }) }), WRAP);
  // brush strokes that turn around the ball: hard on one side, dry on the other
  tex("g2ShadowStrokes", "Strokes of shadow (dry brush along U, seamless)", n => {
    const z = smooth(n, 3, 31, { oct: 1, warp: 0.4 }, uvn(n, 1, 2)), h = smooth(n, 2, 5, { oct: 2, warp: 0.1 }, uvn(n, 1, 8));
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
    n("output", COLOR([[0, "#1c1432"], [0.4, "#2c2248"], [0.75, "#423668"], [1, "#5e528c"]], { edge: 0 }), { value: add(n, [a, "shade"], mul(n, half(n, z), 0.3)), alpha: remap(n, add(n, a, mul(n, half(n, z), 0.4)), 0.3, 0.8) });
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
    const u = xy(n, "x"), e = xy(n, "y"), st = smooth(n, 2, seed, { oct: 2, warp: 0.2 }, uvn(n, 1, 4)), st2 = smooth(n, 1, seed + 6, { oct: 2, warp: 0.5 }, uvn(n, 2, 3)), z = half(n, st), i = one(n, e), w = mul(n, remap(n, u, 0, 0.62, { curve: "in", pow: 0.75 }), remap(n, u, 1, 0.66, { curve: "out", pow: 1.5 })), q = n("div", {}, { a: i, b: max(n, w, k(n, 0.004)) }), tear = remap(n, u, 0.9, 0.05, { o0: 0.3, o1: 2, curve: "lin" }), d = add(n, q, mul(n, z, tear));
    const slit = mul(n, remap(n, st2, 0.64, 0.68), remap(n, u, 0.75, 0.45)), body = mul(n, remap(n, d, 0.95, 0.91), one(n, slit)), t = add(n, q, mul(n, half(n, st2), 0.8));
    const v = add(n, add(n, mul(n, remap(n, t, 0.86, 0.8), 0.3), mul(n, remap(n, t, 0.52, 0.47), 0.3)), mul(n, remap(n, add(n, q, mul(n, z, 0.3)), 0.2, 0.15), 0.3));
    n("output", COLOR(ramp, { edge: 0 }), { value: v, alpha: mul(n, body, remap(n, w, 0.01, 0.05)) });
  });
  claw("g2ClawViolet", "Torn crescent, violet (flat tones, round head at U = 1)", [[0, "#2c1e58"], [0.3, "#443394"], [0.6, "#6658c0"], [0.9, "#8a7ee0"], [1, "#8a7ee0"]], 5);
  claw("g2ClawPink", "Torn crescent, pink (flat tones, round head at U = 1)", [[0, "#472068"], [0.3, "#7c2a90"], [0.6, "#c0389a"], [0.9, "#e85cb0"], [1, "#e85cb0"]], 9);
  // crescents around the X axis: every one is a piece of a cone that opens to the front
  const claws = (n, L) => all(n, L.map(([rad, a, len, w, x, roll]) => move(n, sweep(n, arc(n, rad, a, a - len, { plane: "xy", n: 64 }), RIB, { align: "center", up: "X", width: w, segs: 64, wsegs: 4, shape: "taper", wStart: 0.25, wEnd: 0.5, taperLen: 0.5, ease: "out", roll }), { ux: x })));
  mesh("g2Claws", "Four torn crescents around the X axis, open tunnel", n => claws(n, [[132, 195, 170, 86, 10, 34], [128, 12, 150, 78, -46, 44], [120, 285, 105, 62, 62, 24], [142, 92, 100, 54, -108, 52]]));
  mesh("g2ClawsFar", "Three crescents around the X axis, outside", n => claws(n, [[160, 150, 125, 62, -30, 40], [156, 325, 95, 48, 40, 30], [112, 55, 70, 30, 88, 20]]));
  mesh("g2Funnel", "Funnel of a rush (open cone, 560 cm behind, along X)", n => move(n, cyl(n, 34, 118, 560, { seg: 64, hseg: 24 }), { ux: -560, pitch: -90 }));
  // on the funnel: V = 1 is the mouth, strands go back and end one after the other
  tex("g2RushStrands", "Strands of a rush (from the mouth, tiles in U)", n => {
    const y = xy(n, "y"), u = add(n, add(n, xy(n, "x"), mul(n, y, 1.1)), mul(n, half(n, smooth(n, 2, 4, { oct: 1 }, uvn(n, 1, 1))), 0.3)), uv = vec(n, u, one(n, y)), S = (count, height, width, seed) => n("pt_tongues", { count, height, hrand: 0.75, width, lean: 0.05, wave: 0.25, sharp: 0.6, seed }, { uv }), a = S(6, 1, 1.5, 3), b = S(11, 0.75, 1, 12), h = S(9, 0.9, 0.3, 7);
    n("output", COLOR([[0, "#140c2c"], [0.35, "#2a1c58"], [0.7, "#4f3ca4"], [1, "#8a7ce8"]], { edge: 0 }), { value: add(n, mul(n, remap(n, b, 0.05, 0.3), 0.35), mul(n, remap(n, h, 0.1, 0.5), 0.5)), alpha: mul(n, max(n, remap(n, a, 0.02, 0.2), remap(n, h, 0.1, 0.4)), remap(n, y, 1, 0.93)) });
  });
  // the heart of the rush: a white ball in a red light
  tex("g2HotOrb", "Hot orb (white ball, pink and red light)", n => {
    const r = n("gradient", { kind: "radial" }, { uv: warp(n, 0.012, 5, 3) }), b = remap(n, r, 0.68, 0.74), h = remap(n, r, 0.04, 0.74, { curve: "in", pow: 2.4 });
    n("output", COLOR([[0, "#8a0830"], [0.35, "#f01848"], [0.6, "#ff4a78"], [0.8, "#ffb0c8"], [1, "#fff4f8"]], { edge: 0 }), { value: max(n, mul(n, h, 0.62), b), alpha: max(n, mul(n, h, 0.95), b) });
  });
  // a broken ribbon: a dark pink band, then a white-pink one, with sharp corners
  book("g2HotLoops", "Hot shards atlas 2×2 (broken ribbons, white and pink)", ATLAS, n => {
    const w = warp(n, 0.07, 8, 3, warp(n, 0.1, 4, 8)), H = p => n("g2_comma", Object.assign({ head: 0.055, len: 0.8, curl: 1.9, belly: 0.6, angle: 40, rand: 0.8, seed: 3 }, p), { uv: w }), a = max(n, [H(), "depth"], [H({ angle: 205, len: 0.5, head: 0.045, seed: 11 }), "depth"]), b = add(n, a, mul(n, half(n, smooth(n, 5, 6, { oct: 1 })), 0.5));
    n("output", COLOR([[0, "#f01850"], [0.28, "#ff3a6a"], [0.36, "#ff90a8"], [0.5, "#ffb8c8"], [0.58, "#fff0f4"], [1, "#fff6f8"]], { edge: 0 }), { value: b, alpha: remap(n, a, 0.02, 0.1) });
  });

  /* ======== decay bloom ======== */
  tex("g2DecayOrb", "Orb of decay (blue glass, magenta wave, horns)", n => {
    const w = warp(n, 0.02, 3, 4), horn = n("lt_rays", { count: 7, inner: 0.2, len: 0.2, width: 0.75, alt: 0.75, lrand: 0.35, bend: 1.4, soft: 0.006, seed: 5 }), hs = [horn, "side"], ball = n("shape", { shape: "circle", size: 0.29, soft: 0.006 }), r = radial(n), sh = remap(n, add(n, mul(n, xy(n, "y"), 0.8), mul(n, r, 0.35)), 0.35, 0.85), y = xy(n, "y", n("ax_twirl", { rad: 0.42, in_amt: 0.18 }, { uv: w })), band = mul(n, remap(n, y, 0.34, 0.352), remap(n, y, 0.56, 0.548)), bl = remap(n, y, 0.36, 0.56, { curve: "lin", o0: 0.32, o1: 0.5 }), glass = add(n, k(n, 0.62), mul(n, sh, 0.38)), edge = remap(n, r, 0.42, 0.56), body = n("lerp", {}, { a: n("lerp", {}, { a: glass, b: bl, alpha: band }), b: k(n, 0.16), alpha: one(n, edge) }), v = n("lerp", {}, { a: add(n, k(n, 0.1), mul(n, hs, 0.14)), b: body, alpha: ball }), h = remap(n, r, 0, 0.45, { curve: "in", pow: 2, o1: 0.4 });
    n("output", COLOR([[0, "#3a0c90"], [0.15, "#5a18c0"], [0.3, "#a018d0"], [0.45, "#d838f0"], [0.54, "#f090ff"], [0.62, "#4858f0"], [0.8, "#88b8ff"], [1, "#f0fcff"]], { edge: 0 }), { value: v, alpha: max(n, ball, horn, h) });
  });
  book("g2DecayBurst", "Burst of decay (cyan star, white and pink border, then hollow)", { cols: 4, rows: 3, cell: 512, fps: 36 }, n => {
    const b = n("g2_burst", { count: 10, r0: 0.13, r1: 0.46, spike: 0.46, rand: 0.85, hole: 0.26, h1: 0.93, band: 0.075, seed: 6 });
    n("output", COLOR([[0, "#8a20ff"], [0.18, "#ff30d8"], [0.36, "#ffa8f4"], [0.48, "#ffffff"], [0.62, "#d8ffff"], [0.76, "#20e8ff"], [1, "#10c8f8"]], { edge: 0 }), { value: [b, "depth"], alpha: b });
  });
  // round lobes: magenta matter, then a dark hole opens in each one
  book("g2DecayPuff", "Lobes of decay (magenta mass, large dark holes open in it)", { cols: 4, rows: 4, cell: 384, fps: 24 }, n => {
    const t = n("time"), l = n("pt_lobes", { count: 3, reach: 0.2, size: 0.3, heart: 0.24, seed: 4 }, { uv: warp(n, 0.035, 3, 5) }), d = [l, "depth"], h = sub(n, d, remap(n, t, 0.34, 0.95, { o0: 1.1, o1: 0.06, curve: "lin" })), v = remap(n, h, -0.95, 0.14, { curve: "lin" }), inn = remap(n, h, 0.02, 0.12);
    n("output", COLOR([[0, "#3a0cb8"], [0.3, "#6a14e0"], [0.6, "#b820ff"], [0.82, "#e858ff"], [0.89, "#a018e8"], [1, "#1c0648"]], { edge: 0 }), { value: v, alpha: mul(n, mul(n, mul(n, remap(n, d, 0, 0.3), remap(n, xy(n, "y"), 0.3, 0.46)), sub(n, k(n, 1), mul(n, inn, remap(n, t, 0.45, 0.85, { o0: 0.12, o1: 0.9 })))), remap(n, t, 0.98, 0.7)) });
  });
  // curtains of light in a glass dome: green, cyan, violet, with a hard lower edge
  tex("g2Aurora", "Curtains of light (green, cyan, violet, thin vertical folds, tiles in U)", n => {
    const y = xy(n, "y"), wx = vec(n, add(n, xy(n, "x"), mul(n, half(n, smooth(n, 2, 31, { oct: 1, warp: 0.3 })), 0.12)), y), z = smooth(n, 1, 6, { oct: 2, warp: 0.4 }, uvn(n, 4, 1, wx)), z2 = smooth(n, 1, 17, { oct: 2, warp: 0.3 }, uvn(n, 7, 1, wx)), C = (a, lo, amp, up) => { const f = sub(n, y, add(n, k(n, lo), mul(n, half(n, a), amp))); return mul(n, remap(n, f, 0, 0.07), remap(n, f, up, 0, { curve: "in", pow: 1.8 })); }, a = C(z, 0.4, 1.3, 0.75), b = C(z2, 0.08, 0.8, 0.5), l = remap(n, smooth(n, 3, 9, { oct: 2, warp: 0.05 }, uvn(n, 6, 0.4, wx)), 0.36, 0.68, { o0: 0.22 });
    n("output", COLOR([[0, "#140640"], [0.12, "#2c1e80"], [0.26, "#2c5cac"], [0.42, "#1c9c80"], [0.7, "#30d090"], [1, "#90f8c8"]], { edge: 0 }), { value: mul(n, max(n, a, mul(n, b, 0.45)), l), alpha: k(n, 1) });
  }, WRAP);
  tex("g2AuroraHoles", "Curtains that tear (dissolve map, tall holes, tiles in U)", n => n("output", MASK({ edge: 0 }), { value: remap(n, add(n, mul(n, smooth(n, 1, 6, { oct: 2, warp: 0.5 }, uvn(n, 6, 1)), 0.8), mul(n, smooth(n, 3, 2, { oct: 2 }), 0.2)), 0.25, 0.75) }), WRAP);
  // rolled up around the center: a hard line, light inside, flames that lean outside
  tex("g2DecayRing", "Border of decay (one hot line, light inside, for Around the center)", n => {
    const y = xy(n, "y"), b = 0.2, z = half(n, smooth(n, 1, 6, { oct: 2 }, uvn(n, 9, 1))), yy = add(n, y, mul(n, z, 0.02)), l = remap(n, abs(n, sub(n, yy, k(n, b))), 0.024, 0.008), h = remap(n, abs(n, sub(n, y, k(n, b))), 0.1, 0, { o1: 0.35, curve: "in", pow: 2 }), g = mul(n, remap(n, y, b, b + 0.3, { o0: 0.35, o1: 0, curve: "out", pow: 2 }), remap(n, yy, b - 0.005, b + 0.005));
    n("output", MASK({ edge: 0 }), { value: max(n, l, max(n, h, g)) });
  }, WRAP);
  book("g2Moth", "Small butterfly, wings that flap 4×2 (loop)", { mode: "loop", cols: 4, rows: 2, cell: 256, fps: 14 }, n => {
    const m = n("g2_moth", { size: 0.46, low: 0.75, open: 0.35, flaps: 1, body: 0.012 });
    n("output", COLOR([[0, "#e8c0ff"], [0.16, "#8a60ff"], [0.32, "#4a20e0"], [0.5, "#1c0a70"], [1, "#10063c"]], { edge: 0 }), { value: remap(n, [m, "depth"], 0, 0.6, { curve: "lin" }), alpha: m });
  });
  mesh("g2HalfBall", "Half ball (smooth, 1 m)", n => n("msphere", { r: 100, seg: 96, rings: 32, cut: 0 }));

  /* ======== prism wall ======== */
  // front face of the wall: U along it, V = height. Stars with nested zigzags, white at the foot, deep violet above
  const wallCells = (n, p) => n("g2_cells", Object.assign({ count: 4, lines: 2, zig: 0.4, thick: 0.13, hexs: 0.16, seed: 3 }, p), { uv: warp(n, 0.002, 9, 2) });
  tex("g2WallPaint", "Prism wall (star cells, folded zigzag lines, white foot, torn top)", n => {
    const c = wallCells(n), y = xy(n, "y"), st = remap(n, smooth(n, 2, 12, { oct: 2, warp: 0.05 }, uvn(n, 1, 14)), 0.35, 0.65, { o0: 0.75 }), star = remap(n, [c, "depth"], 0.53, 0.55), flat = max(n, star, [c, "hex"]), glass = remap(n, smooth(n, 2, 33, { oct: 1, warp: 0.6 }, uvn(n, 2, 5)), 0.48, 0.54), up = remap(n, y, 0, 0.95, { o0: 1, o1: 0, curve: "lin" });
    const body = add(n, add(n, k(n, 0.13), mul(n, up, 0.28)), mul(n, one(n, flat), 0.12)), refl = mul(n, mul(n, flat, glass), 0.06), line = mul(n, mul(n, c, st), add(n, mul(n, up, 0.24), k(n, 0.26))), low = remap(n, y, 0.3, 0, { curve: "in", pow: 1.5, o1: 0.07 }), foot = remap(n, add(n, y, mul(n, half(n, smooth(n, 2, 5, { oct: 3, warp: 0.4 }, uvn(n, 6, 1))), 0.16)), 0.075, -0.03, { o1: 0.5 });
    const chip = n("ax_cells", { kind: "cell", freq: 11, jit: 1, seed: 6 }), cut = add(n, y, mul(n, half(n, [chip, "id"]), 0.13)), top = remap(n, cut, 0.925, 0.92), thin = remap(n, y, 0.98, 0.74, { o0: 0.5 });
    n("output", COLOR([[0, "#2a0c64"], [0.16, "#41209c"], [0.3, "#5436c4"], [0.46, "#6e58ec"], [0.62, "#9c80ff"], [0.78, "#d8b4ff"], [0.9, "#f4e4ff"], [1, "#ffffff"]], { edge: 0 }), { value: add(n, add(n, body, refl), max(n, add(n, line, low), foot)), alpha: mul(n, mul(n, top, thin), remap(n, max(n, c, foot), 0, 0.5, { o0: 0.86 })) });
  }, WRAP);
  // moves behind the stars: thin level streaks
  tex("g2WallStreaks", "Level streaks (for the glass of a wall, seamless)", n => n("output", MASK({ edge: 0 }), { value: remap(n, smooth(n, 3, 8, { oct: 2, warp: 0.1 }, uvn(n, 1, 4)), 0.35, 0.68, { o0: 0.3 }) }), WRAP);
  // a wall that is built star by star, from the foot
  tex("g2WallBuild", "Built star by star (dissolve map of the prism wall)", n => { const c = wallCells(n); n("output", MASK({ edge: 0 }), { value: add(n, mul(n, [c, "id"], 0.7), mul(n, [c, "depth"], 0.3)) }); });
  tex("g2WallFoot", "White fringe at the foot of a wall (tiles in U)", n => {
    const t = n("pt_tongues", { count: 34, height: 0.8, hrand: 0.8, width: 1.1, lean: 0.12, wave: 0.1, sharp: 0.7, seed: 6 }), y = xy(n, "y"); n("output", MASK({ edge: 0 }), { value: max(n, mul(n, remap(n, t, 0, 0.4), remap(n, y, 0.9, 0.1)), remap(n, y, 0.3, 0, { curve: "in", pow: 1.6 })) });
  }, WRAP);
  // three flat faces, bent like a screen, open to the back
  const screen = (n, h, x) => { const F = (w, uy, ux, yaw, tu, ou) => n("muvxform", { tu, ou, pu: 0 }, { mesh: move(n, n("mplane", { w, h, sx: 8, sy: 8, orient: "front" }), { ux: ux + x, uy, uz: h / 2, yaw }) }); return [F(240, 0, 0, 0, 0.65, 0.325), F(120, 165, -39, 41, 0.325, 0), F(120, -165, -39, -41, 0.325, 0.975)]; };
  const wallUV = (n, h, x) => merge(n, ...screen(n, h, x));
  mesh("g2Wall", "Prism wall (three faces, 330 × 320 cm)", n => wallUV(n, 320, 0));
  mesh("g2WallLow", "Foot of the prism wall (three faces, 60 cm)", n => wallUV(n, 60, 3));

  /* ======== mirror rift ======== */
  const double = (n, uv, band) => n("g2_man", { sh: 0.092, arms: 0.55, legs: 0.5, thick: 1.12, step: 1, hair: 1, coat: 1, band }, { uv });
  // the double: a body almost black, blue folds, electric light that runs on some parts of its border
  tex("g2RiftFigure", "Double (walking figure, dark blue, electric lines)", n => {
    const w = warp(n, 0.012, 7, 9), m = double(n, w, 0.05), d = [m, "depth"], y = xy(n, "y"), spot = remap(n, smooth(n, 4, 12, { oct: 1, warp: 0.4 }), 0.5, 0.62), z = smooth(n, 4, 3, { oct: 2, warp: 1 }), l = mul(n, remap(n, abs(n, half(n, z)), 0.035, 0.008), remap(n, y, 0.8, 0.74)), rim = remap(n, d, 0.42, 0.1), fold = remap(n, smooth(n, 7, 6, { oct: 2, warp: 0.6 }, uvn(n, 1.4, 0.5)), 0.4, 0.62), body = mul(n, mul(n, fold, remap(n, d, 0.3, 1)), remap(n, y, 0.1, 0.75, { o0: 0.12, o1: 0.42 }));
    n("output", COLOR([[0, "#02030e"], [0.2, "#0a1a4c"], [0.42, "#1c4490"], [0.5, "#1414e0"], [0.7, "#2c38ff"], [0.86, "#7a9cff"], [1, "#e8f6ff"]], { edge: 0 }), { value: max(n, body, mul(n, max(n, mul(n, l, 0.95), rim), add(n, mul(n, spot, 0.5), k(n, 0.4)))), alpha: m });
  });
  // the same body pulled up in tongues: the flames that leave the head, the shoulders and the arms
  tex("g2RiftFlames", "Flames of a double (ragged, licking up from the body)", n => {
    const x = xy(n, "x"), y = xy(n, "y"), big = vec(n, add(n, mul(n, half(n, x), 1.35), k(n, 0.5)), mul(n, y, 1.35)), F = (h, freq, seed) => { const a = ridged(n, freq, seed, { oct: 2, warp: 0.5 }, uvn(n, 1, 0.35)), sw = half(n, smooth(n, 3, seed + 4, { oct: 2 })); return double(n, vec(n, add(n, xy(n, "x", big), mul(n, sw, 0.3)), sub(n, xy(n, "y", big), mul(n, remap(n, a, 0.3, 0.95), h))), 0.06); }, a = F(0.27, 7, 3), b = F(0.2, 11, 11), d = max(n, [a, "depth"], [b, "depth"]);
    n("output", COLOR([[0, "#6a90ff"], [0.14, "#2a34ff"], [0.34, "#1212c8"], [0.6, "#080a5c"], [1, "#03041e"]], { edge: 0 }), { value: d, alpha: mul(n, remap(n, d, 0, 0.1), remap(n, y, 0.03, 0.2)) });
  });
  // rounded pieces: the body is made of drops with a border of light
  tex("g2RiftPieces", "Rounded pieces (dissolve map, seamless)", n => { const z = smooth(n, 5, 21, { oct: 2, warp: 0.7 }); n("output", MASK({ edge: 0 }), { value: remap(n, z, 0.28, 0.72, { curve: "lin" }) }); }, WRAP);
  tex("g2RiftCracks", "Cracks in a mirror (few, thick, white)", n => n("output", MASK({ edge: 0 }), { value: max(n, n("sm_bolts", { count: 5, len: 0.46, lrand: 0.35, thick: 0.02, jag: 0.2, forks: 2, arand: 0.7, glow: 0.12, flick: 0, seed: 14 }), remap(n, radial(n), 0.86, 0.97)) }));
  book("g2BlueCommas", "Blue spirit flames atlas 2×2 (dark commas, electric border)", ATLAS, n => {
    const w = warp(n, 0.06, 4, 5), a = n("g2_comma", { head: 0.12, len: 0.75, curl: 2.4, belly: 0.9, angle: 50, rand: 0.7, seed: 5, soft: 0.05 }, { uv: w }), d = [a, "depth"], v = add(n, d, mul(n, half(n, smooth(n, 4, 3)), 0.25));
    n("output", COLOR([[0, "#9ab8ff"], [0.08, "#4a5cff"], [0.17, "#1616f0"], [0.27, "#0a0c80"], [0.36, "#05062e"], [1, "#030316"]], { edge: 0 }), { value: v, alpha: a });
  });
  tex("g2RiftPool", "Hole in the ground (almost black, blue waves, holes in the rim)", n => {
    const w = warp(n, 0.03, 8, 5, warp(n, 0.02, 4, 2)), r = n("gradient", { kind: "radial" }, { uv: w }), z = smooth(n, 7, 7, { oct: 2, warp: 0.5 }, w), e = add(n, r, mul(n, half(n, z), 0.3)), hole = mul(n, remap(n, z, 0.64, 0.66), remap(n, r, 0.42, 0.3)), m = mul(n, remap(n, e, 0.15, 0.165), one(n, hole)), wave = remap(n, abs(n, half(n, smooth(n, 2, 13, { oct: 2, warp: 0.9 }))), 0.06, 0, { curve: "in", pow: 1.6 }), rim = remap(n, e, 0.21, 0.165), hot = remap(n, r, 0.5, 1, { curve: "in", pow: 2 }), belt = mul(n, remap(n, r, 0.12, 0.3), remap(n, r, 0.62, 0.35));
    n("output", COLOR([[0, "#01010c"], [0.2, "#05083a"], [0.45, "#1014b0"], [0.65, "#2430ff"], [0.85, "#5c8cff"], [1, "#c8ecff"]], { edge: 0 }), { value: max(n, mul(n, rim, 0.66), max(n, mul(n, hot, 0.8), max(n, mul(n, belt, 0.24), mul(n, mul(n, wave, belt), 0.52)))), alpha: m });
  });
  // the light that blinds: rays side by side on a blue veil, the core is wide
  tex("g2RiftRays", "Blinding star (dense rays on a blue veil, white core)", n => {
    const pol = n("polar"), r = radial(n), A = (tile, seed, lo, hi) => remap(n, smooth(n, 4, seed, { oct: 2, warp: 0.05 }, uvn(n, tile, 0.12, pol)), lo, hi), a = A(5, 3, 0.45, 0.72), b = A(11, 8, 0.42, 0.75), c = A(4, 15, 0.35, 0.65), thin = A(14, 23, 0.6, 0.74), ray = add(n, mul(n, a, 0.4), add(n, mul(n, b, 0.35), mul(n, thin, 0.25))), len = add(n, r, mul(n, half(n, add(n, mul(n, ray, 0.7), mul(n, c, 0.4))), 0.55)), v = add(n, add(n, k(n, 0.06), mul(n, ray, remap(n, r, 0, 0.7, { o0: 0.45, o1: 0.95 }))), remap(n, r, 0.6, 0.98, { curve: "in", pow: 1.6 }));
    n("output", COLOR([[0, "#1c2878"], [0.16, "#3044a4"], [0.4, "#5a78dc"], [0.62, "#8fb8ff"], [0.82, "#ccf2ff"], [1, "#ffffff"]], { edge: 0 }), { value: v, alpha: mul(n, remap(n, len, 0.06, 0.62, { curve: "out", pow: 1.3 }), remap(n, r, 0, 0.1)) });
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
      { name: "Pale line inside", mesh: "mesh:g2Ball", tex: "tex:g2ShadowLine", cap: true, face1: true, dis: "tex:wispHoles", dtu: 3, dtv: 1.5, delay: 0.66, life: 2.6, mscale: 2.3, blend: "alpha", c0: "#8c86c8", c1: "#8c86c8", d0: 0.35, d1: 1, dfrom: 0.8, dsoft: 0.3, dtail: 0.3, dax: "v", fin: 0.16, fout: 0 },
      { name: "Soft border", tex: "tex:g2ShadowRim", uvm: "polar", panX: 0.05, dst: "tex:perlin", dsU: 0.03, dsV: 0.05, dsX: 0.04, dsY: 0.08, delay: 0.52, life: 2.75, size: 720, s0: 0.85, s1: 1, ease: "pop", px: 5, pz: 93, blend: "alpha", c0: "#292044", c1: "#292044", fin: 0.1, fout: 0.14 },
      { name: "Strokes that swirl", mesh: "mesh:g2Ball", tex: "tex:g2ShadowStrokes", panX: 0.12, panY: 0.01, dst: "tex:g2SoftNoise", dsU: 0.04, dsV: 0.05, dsX: 0.05, dsY: 0.04, dis: "tex:wispHoles", dtu: 3, dtv: 1.5, delay: 0.55, life: 2.75, mscale: 2.31, face1: true, blend: "alpha", c0: "#524878", c1: "#524878", alpha: 0.3, d0: 0, d1: 1, dfrom: 0.82, dsoft: 0.1, dtail: 0.5, dax: "v", fin: 0.2, fout: 0 },
      { name: "Sphere", mesh: "mesh:g2Ball", face1: true, tex: "tex:g2ShadowFolds", panX: 0.07, panY: 0.01, dst: "tex:g2SoftNoise", dsU: 0.04, dsV: 0.05, dsX: 0.03, dsY: 0.05, dis: "tex:wispHoles", dtu: 3, dtv: 1.5, delay: 0.6, life: 2.8, mscale: 2.3, blend: "alpha", bright: 1.1, rim: true, rpow: 2.4, rmin: 1, cr: "#261e40", d0: 0, d1: 1, dfrom: 0.8, dsoft: 0.08, dtail: 0.45, dax: "v", edge: 1.2, ce: "#6a60a8", fout: 0 },
      { name: "Sphere, birth with holes", mesh: "mesh:g2Ball", tex: "tex:g2ShadowFolds", panX: 0.3, dis: "tex:wispHoles", dtu: 2, dtv: 1, delay: 0.36, life: 0.26, mscale: 2.3, s0: 0.35, s1: 1, blend: "alpha", bright: 1.1, rim: true, rpow: 2.4, rmin: 1, cr: "#2e264e", d0: 0.6, d1: 0, dfrom: 0, dsoft: 0.1, dtail: 0, edge: 1, ce: "#6a60a8", fout: 0 },
      { name: "Strokes thrown outside", tex: "tex:g2ShadowHalo", uvm: "polar", panX: 0.5, ptw: 0.35, delay: 0.38, life: 0.5, size: 880, s0: 0.4, s1: 1, pz: 100, blend: "alpha", c0: "#3c3262", c1: "#282042", alpha: 0.8, fout: 0.7 },
      { name: "Halo, torn shell", tex: "tex:g2ShadowHalo", uvm: "polar", panX: 0.035, dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.04, dsY: 0.06, delay: 0.5, life: 2.9, size: 740, s0: 0.85, s1: 1, ease: "pop", pz: 96, blend: "alpha", c0: "#292044", c1: "#292044", alpha: 0.75, fin: 0.08, fout: 0.2 },
      { name: "End, torn smoke", tex: "g2ShadowPuffs", dis: "tex:wispHoles", d0: 0.35, d1: 1, dfrom: 0, dsoft: 0.45, dtail: 0, delay: 2.85, count: 18, life: 1, lifeVar: 0.15, size: 260, sizeVar: 0.4, s0: 0.4, s1: 1.2, pz: 130, shape: "sphere", radius: 190, vel: "radial", flat: 0.3, speed: 110, speedVar: 0.5, drag: 1.2, grav: 60, blend: "alpha", bright: 0.85, alpha: 0.7, fin: 0.2, fout: 0.4 },
      { name: "End, shreds", tex: "g2Shreds", delay: 3.05, count: 18, life: 0.8, lifeVar: 0.25, size: 80, sizeVar: 0.5, s0: 0.7, s1: 0.2, ease: "lin", pz: 140, shape: "sphere", radius: 210, vel: "radial", speed: 160, speedVar: 0.5, grav: 120, orbit: 60, rotRand: true, spin: 160, blend: "alpha", bright: 1.4, fin: 0.1, fout: 0.3 },
      { name: "Mist on the ground", tex: "tex:creepMist", uvm: "polar", panX: 0.03, dst: "tex:perlin", dsU: 0.03, dsV: 0.06, dsX: 0.05, dsY: -0.2, dsT: 2, delay: 0.45, life: 3.3, size: 860, s0: 0.5, s1: 1, ease: "pop", pz: 4, ...G, blend: "alpha", duo: true, c0: "#3a2c68", c1: "#3a2c68", c2: "#1e1238", cmix: 1.1, alpha: 0.9, fin: 0.03, fout: 0.2 },
      { name: "Shadow on the ground", tex: "tex:softGlow", life: 3.8, size: 900, s0: 0.15, s1: 1, ease: "pop", pz: 2, ...G, blend: "alpha", c0: "#050210", c1: "#050210", alpha: 0.95, fin: 0.03, fout: 0.15 } ] },
    shadowrush: { name: "Shadow rush", dur: 1.9, cam: { yaw: -142, pitch: -6, dist: 960, tz: 165, tx: 80 }, layers: [
      { name: "Sparks", tex: "tex:softGlow", spawn: "rate", emit: 1.0, rate: 46, emx: 780, px: -430, pz: 165, shape: "sphere", radius: 60, life: 0.55, lifeVar: 0.4, size: 13, sizeVar: 0.6, s1: 0.3, ease: "lin", vel: "conex", cone: 70, speed: 420, speedVar: 0.5, drag: 1.5, turb: 14, bright: 3, c0: "#ff8ab0", c1: "#ff1848", fout: 0.4 },
      { name: "End, sparks", tex: "tex:softGlow", delay: 1.03, count: 40, life: 0.6, lifeVar: 0.4, size: 15, sizeVar: 0.6, s1: 0.2, ease: "lin", px: 390, pz: 165, shape: "sphere", radius: 25, vel: "radial", speed: 520, speedVar: 0.6, drag: 3, bright: 3, c0: "#ffa0c0", c1: "#ff1848", fout: 0.4 },
      { name: "End, star", tex: "tex:thinStar", delay: 1.0, life: 0.16, size: 420, s0: 0.5, s1: 1, px: 390, pz: 165, bright: 1.6, c0: "#ff8ab0", c1: "#ff1848", fout: 0.8 },
      { name: "Orb, loops", tex: "g2HotLoops", sub: "rand", spawn: "rate", emit: 1.0, rate: 13, emx: 780, px: -425, pz: 165, vel: "conex", cone: 0, speed: 780, speedVar: 0, life: 0.15, size: 145, sizeVar: 0.35, s0: 0.7, s1: 1.2, rotRand: true, spin: 200, blend: "alpha", bright: 1.4, fout: 0.15 },
      { name: "Orb", tex: "tex:g2HotOrb", life: 1.06, size: 128, s0: 0.5, s1: 1.05, px: -430, pz: 165, vel: "conex", cone: 0, speed: 780, speedVar: 0, blend: "alpha", bright: 1.4, fin: 0.06, fout: 0.05 },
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
      { name: "Butterflies", tex: "g2Moth", sub: "fps", delay: 1.15, count: 9, life: 1.9, lifeVar: 0.25, size: 46, sizeVar: 0.4, s0: 0.6, s1: 0.8, ease: "pop", pz: 95, shape: "sphere", radius: 200, vel: "radial", speed: 45, speedVar: 0.6, grav: 22, orbit: 14, turb: 34, bright: 1.6, blend: "alpha", fin: 0.1, fout: 0.25 },
      { name: "Burst", tex: "g2DecayBurst", step: true, delay: 0.7, life: 0.32, size: 590, s0: 0.75, s1: 1, ease: "pop", pz: 40, blend: "alpha", bright: 1.15, fout: 0 },
      { name: "Burst, light", tex: "tex:softGlow", delay: 0.7, life: 0.3, size: 760, s0: 0.4, s1: 1, pz: 60, bright: 0.7, c0: "#5a40ff", c1: "#a020ff", fout: 0.8 },
      { name: "Dome, bright rim", mesh: "mesh:g2HalfBall", tex: "tex:plainLight", dis: "tex:g2AuroraHoles", delay: 0.76, life: 1.2, mscale: 2.95, s0: 0.45, s1: 1, ease: "pop", face1: true, rim: true, rpow: 5, rhard: 0.45, rmin: 0, c0: "#000000", c1: "#000000", cr: "#ffa8f4", bright: 1, d0: 0, d1: 1, dfrom: 0.42, dsoft: 0.12, dtail: 0.6, dax: "v", fout: 0 },
      { name: "Dome, blue light on the border", mesh: "mesh:g2HalfBall", tex: "tex:plainLight", dis: "tex:g2AuroraHoles", delay: 0.76, life: 1.2, mscale: 2.94, s0: 0.45, s1: 1, ease: "pop", face1: true, rim: true, rpow: 2.2, rmin: 0, c0: "#000000", c1: "#000000", cr: "#4890ff", bright: 0.75, d0: 0, d1: 1, dfrom: 0.42, dsoft: 0.12, dtail: 0.6, dax: "v", fout: 0 },
      { name: "Lobes of decay", tex: "g2DecayPuff", delay: 0.78, life: 0.84, size: 660, s0: 0.75, s1: 0.92, pz: 95, blend: "alpha", bright: 1.05, fin: 0.06, fout: 0 },
      { name: "Lobes of decay, second", tex: "g2DecayPuff", delay: 0.88, life: 0.76, size: 400, s0: 0.7, s1: 1, py: 150, px: 60, pz: 62, blend: "alpha", bright: 0.95, fin: 0.08, fout: 0 },
      { name: "Dome, curtains", mesh: "mesh:g2HalfBall", tex: "tex:g2Aurora", tileU: 2, panX: 0.1, dst: "tex:g2SoftNoise", dsU: 0.04, dsV: 0.1, dsX: 0.1, dsY: 0.15, dis: "tex:g2AuroraHoles", delay: 0.76, life: 1.2, mscale: 2.94, s0: 0.45, s1: 1, ease: "pop", bright: 0.62, d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.1, dtail: 0.6, dax: "v", edge: 1.2, ce: "#ff40e0", fout: 0 },
      { name: "Dome, violet glass", mesh: "mesh:g2HalfBall", tex: "tex:plainWhite", dis: "tex:g2AuroraHoles", delay: 0.76, life: 1.2, mscale: 2.93, s0: 0.45, s1: 1, ease: "pop", face1: true, blend: "alpha", c0: "#2c1490", c1: "#1c0850", alpha: 0.7, rim: true, rpow: 2, rmin: 0.6, cr: "#3a20b0", d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.2, dtail: 0.6, dax: "v", fout: 0 },
      { name: "Border on the ground", tex: "tex:g2DecayRing", uvm: "polar", panX: 0.06, dis: "tex:wispHoles", delay: 0.76, life: 2.2, size: 740, s0: 0.45, s1: 1, ease: "pop", pz: 5, ...G, bright: 1.4, c0: "#ff48e8", c1: "#a040ff", d0: 0, d1: 1, dfrom: 0.45, dsoft: 0.35, dtail: 0, fout: 0.2 },
      { name: "Violet veil on the ground", tex: "tex:softDisc", delay: 0.76, life: 1.7, size: 620, s0: 0.45, s1: 1, ease: "pop", pz: 3, ...G, blend: "alpha", c0: "#24085c", c1: "#160638", alpha: 0.85, fout: 0.5 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.7, life: 1.3, size: 1100, s0: 0.4, s1: 1, pz: 2, ...G, bright: 0.6, c0: "#9a40ff", c1: "#5a18c0", fout: 0.9 } ] },
    prismwall: { name: "Prism wall", dur: 3.6, cam: { yaw: 152, pitch: -7, dist: 900, tz: 145, tx: 0 }, layers: [
      { name: "Bright triangles, birth", tex: "tex:prismShard", spawn: "rate", delay: 0.3, emit: 0.75, rate: 60, emx: 170, px: -200, pz: 230, shape: "sphere", radius: 140, life: 0.5, lifeVar: 0.4, size: 13, sizeVar: 0.6, s1: 0.2, ease: "lin", vel: "cone", cone: 60, speed: 110, speedVar: 0.5, rotRand: true, spin: 300, bright: 1.7, c0: "#c8b0ff", c1: "#6a50ff", fin: 0.1, fout: 0.3 },
      { name: "Fringe at the foot", mesh: "mesh:g2WallLow", tex: "tex:g2WallFoot", tileU: 1, panX: 0.12, dst: "tex:perlin", dsU: 0.04, dsV: 0.12, dsX: 0.2, dsY: 0.4, delay: 0.12, life: 3, s0: 0.96, s1: 1, ease: "pop", px: -250, vel: "conex", cone: 0, speed: 170, speedVar: 0, bright: 0.7, c0: "#b8a0ff", c1: "#9078ff", fin: 0.05, fout: 0.12 },
      { name: "Wall, built from the foot", mesh: "mesh:g2Wall", tex: "tex:g2WallPaint", dis: "tex:g2WallBuild", delay: 0.25, life: 0.85, px: -228, vel: "conex", cone: 0, speed: 170, speedVar: 0, blend: "alpha", bright: 1, d0: 1, d1: 0, dfrom: 0, dsoft: 0.06, dtail: 0.72, dax: "v", edge: 2.4, ce: "#e0c8ff", fout: 0 },
      { name: "Wall", mesh: "mesh:g2Wall", tex: "tex:g2WallPaint", dis: "tex:g2WallBuild", delay: 1.1, life: 2.1, px: -84, vel: "conex", cone: 0, speed: 170, speedVar: 0, blend: "alpha", bright: 1, tex2: "tex:g2WallStreaks", t2m: "mul", t2s: 0.45, t2b: 1.7, t2U: 1, t2V: 1, t2X: 0.25, t2Y: 0.12, d0: 0, d1: 1, dfrom: 0.74, dsoft: 0.06, dtail: 0.4, dax: "v", edge: 2.4, ce: "#e0c8ff", fout: 0 },
      { name: "End, triangles", tex: "tex:prismShard", delay: 2.75, count: 60, life: 0.7, lifeVar: 0.35, size: 17, sizeVar: 0.6, s1: 0.2, ease: "lin", px: 215, pz: 170, shape: "sphere", radius: 150, vel: "radial", speed: 170, speedVar: 0.6, grav: 60, drag: 1, rotRand: true, spin: 300, bright: 1.8, c0: "#c8b0ff", c1: "#6a50ff", fin: 0.2, fout: 0.3 },
      { name: "Line of light", tex: "tex:beamSoft", life: 0.4, size: 420, stretch: 0.12, s0: 0.2, s1: 1, px: -255, pz: 12, bright: 1.6, c0: "#e0d0ff", c1: "#8060ff", fout: 0.6 },
      { name: "Light behind", tex: "tex:softGlow", delay: 0.3, life: 2.9, size: 700, px: -260, pz: 130, vel: "conex", cone: 0, speed: 170, speedVar: 0, bright: 0.35, c0: "#7a50ff", c1: "#5a38f0", fin: 0.2, fout: 0.2 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.05, life: 3.2, size: 620, px: -240, pz: 3, ...G, vel: "conex", cone: 0, speed: 170, speedVar: 0, bright: 0.7, c0: "#8a60ff", c1: "#6a40ff", fin: 0.1, fout: 0.2 } ] },
    mirrorrift: { name: "Mirror rift", dur: 2.9, cam: { yaw: 0, pitch: -8, dist: 740, tz: 150 }, layers: [
      { name: "Pieces of the mirror", mesh: "mesh:g2MirrorShards", tex: "tex:g2MirrorGlass", cap: true, blend: "alpha", delay: 1.62, count: 30, life: 1.05, lifeVar: 0.3, mscale: 0.55, sizeVar: 0.75, s1: 0.1, ease: "in", px: 20, pz: 150, shape: "sphere", radius: 130, vel: "radial", speed: 640, speedVar: 0.6, drag: 1.6, grav: -520, rotRand: true, spin: 420, bright: 1.05, fout: 0.05 },
      { name: "Sparks", tex: "tex:sparkStreak", align: "vel", delay: 1.62, count: 40, life: 0.6, lifeVar: 0.4, size: 9, stretch: 6, sizeVar: 0.5, s1: 0.2, pz: 150, shape: "sphere", radius: 30, vel: "radial", speed: 1200, speedVar: 0.6, drag: 3, bright: 2.5, c0: "#c8f0ff", c1: "#2a40ff", fout: 0.3 },
      { name: "Flash", tex: "tex:softGlow", delay: 1.62, life: 0.12, size: 1300, s0: 0.6, s1: 1, pz: 150, bright: 1.1, c0: "#c8ecff", c1: "#5a80ff", fout: 0.9 },
      { name: "Blinding star", tex: "tex:g2RiftRays", delay: 1.63, life: 0.9, size: 1000, s0: 0.4, s1: 1, ease: "pop", rot: 8, spin: 5, pz: 160, blend: "alpha", bright: 1, c0: "#ffffff", c1: "#3a5cff", fout: 0.5 },
      { name: "Black flames, thrown", tex: "g2BlueCommas", delay: 1.7, count: 22, life: 0.9, lifeVar: 0.3, size: 85, sizeVar: 0.5, s0: 1, s1: 0.3, pz: 140, shape: "sphere", radius: 90, vel: "radial", speed: 560, speedVar: 0.6, drag: 2.5, rotRand: true, spin: 260, blend: "alpha", bright: 1.2, fout: 0.3 },
      { name: "Cracks", tex: "tex:g2RiftCracks", dis: "tex:growOut", delay: 1.3, life: 0.34, size: 290, px: 6, pz: 165, bright: 1.6, c0: "#a8d8ff", c1: "#ffffff", d0: 1, d1: 0, dfrom: 0, dsoft: 0.1, dtail: 0, fout: 0 },
      { name: "Flames that gather", tex: "g2BlueCommas", spawn: "rate", delay: 0.16, emit: 0.42, rate: 42, life: 0.44, lifeVar: 0.3, size: 90, sizeVar: 0.65, s0: 0.5, s1: 1, pz: 20, shape: "disc", radius: 42, vel: "cone", cone: 16, speed: 330, speedVar: 0.65, orbit: 200, rotRand: true, spin: 240, blend: "alpha", bright: 1.4, fin: 0.12, fout: 0.2 },
      { name: "Double", tex: "tex:g2RiftFigure", dst: "tex:perlin", dsU: 0.012, dsV: 0.015, dsT: 2, dsY: 0.6, delay: 0.82, life: 0.82, size: 290, pz: 143, blend: "alpha", bright: 1.5, fout: 0 },
      { name: "Double, assembled from pieces", tex: "tex:g2RiftFigure", dst: "tex:perlin", dsU: 0.03, dsV: 0.03, dsT: 2, dsY: 0.6, dis: "tex:g2RiftPieces", delay: 0.38, life: 0.44, size: 290, pz: 143, blend: "alpha", bright: 1.6, d0: 0.95, d1: 0, dfrom: 0, dsoft: 0.08, dtail: 0.35, dax: "v", edge: 3, ce: "#3a48ff", fout: 0 },
      { name: "Flames of the body", tex: "tex:g2RiftFlames", dst: "tex:perlin", dsU: 0.05, dsV: 0.09, dsT: 2, dsX: 0.1, dsY: -1.1, dis: "tex:g2RiftPieces", delay: 0.42, life: 1.22, size: 392, pz: 188, px: -3, py: 24, blend: "alpha", bright: 1.3, d0: 0.35, d1: 0.1, dfrom: 0, dpY: -0.8, dsoft: 0.15, dtail: 0, fin: 0.15, fout: 0 },
      { name: "Black wisps around the body", tex: "g2BlueCommas", spawn: "rate", delay: 0.55, emit: 0.95, rate: 22, life: 0.45, lifeVar: 0.3, size: 52, sizeVar: 0.5, s0: 1, s1: 0.4, px: -8, pz: 130, shape: "sphere", radius: 78, vel: "cone", cone: 50, speed: 110, orbit: 80, rotRand: true, spin: 160, blend: "alpha", bright: 0.9, fin: 0.15, fout: 0.3 },
      { name: "Blue light", tex: "tex:softGlow", delay: 0.2, life: 1.46, size: 480, px: -20, pz: 130, bright: 0.55, c0: "#1420ff", c1: "#2038ff", fin: 0.3, fout: 0 },
      { name: "Beam at birth", tex: "tex:beamSoft", life: 0.34, size: 300, stretch: 0.4, rot: 90, pz: 140, bright: 0.8, c0: "#4040ff", c1: "#2020ff", fin: 0.1, fout: 0.7 },
      { name: "Hole in the ground, light", tex: "tex:softGlow", life: 2.4, size: 480, s0: 0.3, s1: 1, ease: "pop", pz: 6, ...G, bright: 0.3, c0: "#2038ff", c1: "#1420c0", fin: 0.05, fout: 0.4 },
      { name: "Hole in the ground", tex: "tex:g2RiftPool", dis: "tex:fromBorder", life: 2.6, size: 300, s0: 0.15, s1: 1, ease: "pop", spin: 14, pz: 4, ...G, blend: "alpha", bright: 1.4, d0: 0, d1: 1, dfrom: 0.68, dsoft: 0.08, dtail: 0, edge: 2, ce: "#2a40ff", fout: 0 },
      { name: "Burst on the ground", tex: "tex:g2RiftRays", delay: 1.63, life: 0.9, size: 1000, s0: 0.4, s1: 1, ease: "pop", pz: 8, ...G, blend: "alpha", alpha: 0.75, bright: 0.9, c1: "#3a5cff", fout: 0.5 },
      { name: "Dark ground", tex: "tex:softGlow", life: 2.8, size: 620, s0: 0.3, s1: 1, ease: "pop", pz: 2, ...G, blend: "alpha", c0: "#020214", c1: "#020214", alpha: 0.9, fin: 0.05, fout: 0.25 } ] },
  });
})();
