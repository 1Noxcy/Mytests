/* VFX All-in-One · fx-tools.js — texture tools borrowed from Substance Designer and IlluGen, for VFX textures:
 *   Slope Blur      smears a texture along the slopes of another one (wispy smoke, flames, cracks that melt, ink)
 *   Curl Flow       the same smear, turned 90° so it swirls around the bumps (curl noise look, IlluGen's UV from Derivative + directional blur)
 *   Tile Sampler    scatters a shape on a grid with random position, size, rotation, value and holes (always tileable)
 *   Round Corners   rounds the corners of a mask (IlluGen's Edge Rounding)
 *   Flow Map        turns a height (noise) into a flowmap for Unreal (RG = direction, 0.5 = still)
 *   Mirror UV       mirrors the UVs (symmetric shapes, wings, slashes)
 *   Histogram Scan  Substance's contrast tool: Position + Contrast
 * Two examples: texture "Wispy smoke (Slope Blur)" and "Flowmap (curl noise)". */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;

  /* GLSL used by the filter passes AND the main shader (fx prelude, see FX_GLSL in index.html) */
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* ---- fx-tools.js ---- */
vec2 st_grad(sampler2D m, vec2 p, vec2 e, float tile){ return vec2(fxS(m,p+vec2(e.x,0.),tile).r-fxS(m,p-vec2(e.x,0.),tile).r, fxS(m,p+vec2(0.,e.y),tile).r-fxS(m,p-vec2(0.,e.y),tile).r); }
/* P = intensity (px of a 512 px frame), angle (deg), mode (0 blur, 1 min, 2 max), samples (index: 8 << i) ; selects arrive as their option index */
float st_slope(sampler2D s, sampler2D m, vec2 uv, vec4 P, float tile){
  int N=8<<int(P.w+0.5); float stp=P.x/512./float(max(N,1)); mat2 R=rot2(radians(P.y)); vec2 e=1.5/vec2(textureSize(m,0));
  vec2 p=uv; float v0=fxS(s,p,tile).r, acc=v0, ws=1., mn=v0, mx=v0;
  for(int i=0;i<64;i++){ if(i>=N) break;
    vec2 g=st_grad(m,p,e,tile); float gl=length(g); if(gl<1e-5) break;
    p+=R*(g/gl)*stp; float v=fxS(s,p,tile).r, w=1.-0.6*float(i)/float(N);
    acc+=v*w; ws+=w; mn=min(mn,v); mx=max(mx,v); }
  return P.z<0.5 ? acc/ws : (P.z<1.5 ? mn : mx); }
/* separable gaussian, radius in px of a 512 px frame */
float st_blur(sampler2D s, vec2 uv, vec2 dir, float rad, float tile){
  vec2 px=dir/vec2(textureSize(s,0)); float r=max(rad/512.*float(textureSize(s,0).x),0.01), sig=max(r*0.5,0.3); int n=int(min(ceil(r),48.));
  float acc=fxS(s,uv,tile).r, ws=1.; for(int i=1;i<=48;i++){ if(i>n) break; float w=exp(-float(i*i)/(2.*sig*sig)); acc+=w*(fxS(s,uv+px*float(i),tile).r+fxS(s,uv-px*float(i),tile).r); ws+=2.*w; }
  return acc/ws; }
vec4 st_hash(vec2 c, float seed){ uvec3 v=uvec3(uint(int(c.x)+4096), uint(int(c.y)+4096), uint(seed*977.+13.));
  v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
  return vec4(vec3(v)/4294967295., fract(float((v.x^v.y)>>8u)/16777216.*7.13)); }
/* A = count X, count Y, scale, scale random ; B = rotation random (deg), position random, fill (keep), value random ; C = seed, blend (0 max, 1 add), rotation (deg), 0 */
float st_tiles(sampler2D s, vec2 uv, vec4 A, vec4 B, vec4 C){
  vec2 n=max(floor(A.xy+0.5),vec2(1.)); vec2 g=uv*n; vec2 c0=floor(g); float res=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=c0+vec2(i,j); vec2 cw=mod(c,n); vec4 h=st_hash(cw,C.x);
    if(h.z>B.z) continue;
    vec2 ctr=c+0.5+(h.xy-0.5)*B.y; float sc=max(A.z*(1.-A.w*h.w),1e-3); float a=radians(C.z+(fract(h.x*5.17+h.w)*2.-1.)*B.x);
    vec2 q=rot2(a)*(g-ctr)/sc+0.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue;
    float v=texture(s,q).r*(1.-B.w*fract(h.y*7.31+h.w*3.1));
    res = C.y<0.5 ? max(res,v) : res+v; }
  return clamp(res,0.,1.); }
/* flowmap: P = angle (deg), gain, flip green, keep speed */
vec4 st_flow(sampler2D m, vec2 uv, vec4 P, float tile){ vec2 e=2./vec2(textureSize(m,0)); vec2 g=rot2(radians(P.x))*st_grad(m,uv,e,tile)*(-1.);
  float sp=length(g)*P.y*40.; vec2 d=sp>1e-5 ? g/length(g) : vec2(0.); d*= P.w>0.5 ? clamp(sp,0.,1.) : (sp>1e-5 ? 1. : 0.);
  if(P.z>0.5) d.y=-d.y; return vec4(d*0.5+0.5, 0., 1.); }
float st_speed(sampler2D m, vec2 uv, vec4 P, float tile){ vec2 e=2./vec2(textureSize(m,0)); return clamp(length(st_grad(m,uv,e,tile))*P.y*40.,0.,1.); }
`);
  AF.registerTextureGlsl(`
vec2 st_mirror(vec2 uv, vec4 P){ vec2 m=uv, c=P.zw; if(P.x<0.5||P.x>1.5){ m.x = P.y<0.5 ? c.x-abs(uv.x-c.x) : c.x+abs(uv.x-c.x); }
  if(P.x>0.5){ m.y = P.y<0.5 ? c.y-abs(uv.y-c.y) : c.y+abs(uv.y-c.y); } return m; }
float st_hscan(float x, float pos, float con){ float w=max(1.-con,0.002)*0.5; return smoothstep(pos-w,pos+w,x); }
`);

  AF.registerTextureNodes(H => {
    const { R, S, C, FXIN, FX_TILE } = H;
    const TILE = FX_TILE || C("tile", "Tileable", false, "Wraps around the frame edges, for seamless textures.");
    const SAMPLES = S("samples", "Samples", [["8", "8 (fast)"], ["16", "16"], ["32", "32 (smooth)"], ["64", "64 (best)"]], "16", "How many steps along the slope. More = smoother, longer smears, a bit slower.");
    const slopeFx = c => {
      const A = c.input("x"), M = c.input("slope");
      const st = c.stage([A, M], `outC = vec4(st_slope(${c.tx(A)}, ${c.tx(M)}, vUv, vec4(${c.p("amount")}, ${c.p("angle")}, ${c.p("mode")}, ${c.p("samples")}), ${c.p("tile")}));`);
      return c.out([st], `fxS(${c.tx(st)}, vUv, ${c.p("tile")}).r`);
    };
    const MODE = S("mode", "Mode", [["0", "Blur (smear)"], ["1", "Min (eat away)"], ["2", "Max (grow along)"]], "0", "Blur: averages along the path, the classic smoky smear. Min: keeps the darkest value met, it eats the shape along the slopes (melting, erosion). Max: keeps the brightest, the shape grows along the slopes (licks of flame, drips).");
    const IN2 = [Object.assign({}, FXIN || { n: "x", t: "f", label: "In" }, { label: "In" }), { n: "slope", t: "f", label: "Slope (map)" }];
    return {
      st_slope: { title: "Slope Blur", cat: "fx", kw: "slope blur smear smoke wispy flame ink melt substance warp directional flou pente fumée",
        desc: "Substance Designer's favorite: smears In along the slopes of another texture (Slope). Plug a noise into Slope and a shape into In for wispy smoke, licking flames, ink or melting cracks. Mode Min eats the shape, Max grows it along the slopes.",
        inputs: IN2, outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("amount", "Intensity", -128, 128, 0.5, 24, "How far the smear travels, in pixels of a 512 px frame. Negative = the other way (uphill).", { softMin: -64, softMax: 64 }), MODE,
          R("angle", "Angle°", -180, 180, 1, 0, "Turns the smear direction. 0 = straight down the slopes. 90 = around the bumps (that is the Curl Flow node)."), SAMPLES, TILE],
        fx: slopeFx },
      st_curl: { title: "Curl Flow", cat: "fx", kw: "curl noise flow swirl vortex smoke fluid advect illugen tourbillon fumée fluide",
        desc: "Swirls In around the bumps of a noise (Flow map), like smoke carried by a fluid. This is the curl noise trick from IlluGen: the slope of the noise, turned 90°, used as the direction of a blur. Animate Intensity (stopwatch) or use an evolving noise for moving smoke.",
        inputs: [IN2[0], { n: "slope", t: "f", label: "Flow (noise)" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("amount", "Intensity", -128, 128, 0.5, 40, "How far the swirl carries the pixels, in pixels of a 512 px frame. Negative = turns the other way.", { softMin: -64, softMax: 64 }), MODE,
          R("angle", "Angle°", -180, 180, 1, 90, "90 = pure swirl (curl, no gathering). Between 60 and 120 = swirls that also gather or spread out."), SAMPLES, TILE],
        fx: slopeFx },
      st_tiles: { title: "Tile Sampler", cat: "gen", kw: "tile sampler scatter splatter pattern grid random instances bubbles rocks stones dots substance répartir motif",
        desc: "Scatters the shape plugged into Pattern on a grid, each copy with its own random position, size, rotation, brightness, and holes. Plug a Shape (circle, star, drop…) or a Splash. Always tileable. Great for bubbles, sparks, debris, stones or dots.",
        inputs: [{ n: "x", t: "f", label: "Pattern" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("nx", "Count X", 1, 32, 1, 6, "How many cells across."), R("ny", "Count Y", 1, 32, 1, 6, "How many cells down."),
          R("scale", "Scale", 0.05, 3, 0.01, 1, "Size of each copy compared to its cell. 1 = the pattern's full frame fills one cell."),
          R("scaleRand", "Scale random", 0, 1, 0.01, 0.4, "Random size difference. 0 = all the same size."),
          R("posRand", "Position random", 0, 2, 0.01, 0.6, "How far each copy can move away from its cell center. Above 1 they overlap neighbours."),
          R("rot", "Rotation°", -180, 180, 1, 0, "Rotation of every copy."), R("rotRand", "Rotation random°", 0, 180, 1, 180, "Random extra rotation, in degrees."),
          R("fill", "Fill", 0, 1, 0.01, 1, "Part of the cells that get a copy. 0.5 = half of them stay empty."),
          R("valRand", "Value random", 0, 1, 0.01, 0.3, "Random brightness difference between copies."),
          S("blend", "Overlap", [["0", "Maximum (clean)"], ["1", "Add (glow)"]], "0", "How overlapping copies mix."),
          R("seed", "Seed", 0, 99, 1, 1, "Changes the random layout.")],
        fx: c => {
          const A = c.input("x");
          return c.out([A], `st_tiles(${c.tx(A)}, vUv, vec4(${c.p("nx")},${c.p("ny")},${c.p("scale")},${c.p("scaleRand")}), vec4(${c.p("rotRand")},${c.p("posRand")},${c.p("fill")},${c.p("valRand")}), vec4(${c.p("seed")},${c.p("blend")},${c.p("rot")},0.))`);
        } },
      st_round: { title: "Round Corners", cat: "fx", kw: "round corners edge rounding smooth mask bevel shape clean illugen arrondir coins",
        desc: "Rounds the sharp corners of a mask and cleans its outline, like IlluGen's Edge Rounding. Blurs the shape and cuts it again at the threshold.",
        inputs: [FXIN || { n: "x", t: "f", label: "In" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("radius", "Radius", 0.5, 48, 0.5, 8, "How round the corners get, in pixels of a 512 px frame."),
          R("thr", "Threshold", 0.05, 0.95, 0.01, 0.5, "Where the outline is cut again. Below 0.5 the shape gets fatter, above it gets thinner."),
          R("soft", "Softness", 0, 0.3, 0.005, 0.02, "Edge softness after the cut. 0 = crisp."), TILE],
        fx: c => {
          const A = c.input("x"), t = c.p("tile"), r = c.p("radius");
          const Hh = c.stage([A], `outC = vec4(st_blur(${c.tx(A)}, vUv, vec2(1.,0.), ${r}, ${t}));`);
          const V = c.stage([Hh], `outC = vec4(st_blur(${c.tx(Hh)}, vUv, vec2(0.,1.), ${r}, ${t}));`);
          return c.out([V], `smoothstep(${c.p("thr")}-${c.p("soft")}-1e-3, ${c.p("thr")}+${c.p("soft")}+1e-3, fxS(${c.tx(V)}, vUv, ${t}).r)`);
        } },
      st_flow: { title: "Flow Map", cat: "out", kw: "flowmap flow map vector direction rg niagara unreal water lava curl illugen",
        desc: "Turns a height (a noise) into a flowmap for Unreal: red = left/right, green = up/down, 0.5 = still. Plug Flow into the Packed RGBA pin of the Output (Mode Grayscale) and export: in Unreal use it with a flowmap material (FlowMaps / Panner by two phases). Angle 90 = swirling curl flow, 0 = flows downhill.",
        inputs: [{ n: "x", t: "f", label: "Height" }], outputs: [{ n: "out", t: "c4", label: "Flow (RG)" }, { n: "speed", t: "f", label: "Speed" }],
        params: [R("angle", "Angle°", -180, 180, 1, 90, "0 = flows down the slopes (water running off). 90 = swirls around the bumps (curl, lava, magic). 180 = flows uphill."),
          R("gain", "Strength", 0.05, 8, 0.05, 1, "How fast the flow is where the slope is gentle. With Keep speed off, every pixel has full speed."),
          C("keep", "Keep speed", true, "On: flat areas flow slowly (speed follows the slope). Off: same speed everywhere, only the direction changes."),
          C("flipG", "Unreal green (Y down)", true, "Unreal's texture V goes down: keep it on for Unreal. Turn it off for engines where V goes up."), TILE],
        fx: c => {
          const A = c.input("x"), P = `vec4(${c.p("angle")}, ${c.p("gain")}, ${c.p("flipG")}, ${c.p("keep")})`;
          return c.out([A], { out: `st_flow(${c.tx(A)}, vUv, ${P}, ${c.p("tile")})`, speed: `st_speed(${c.tx(A)}, vUv, ${P}, ${c.p("tile")})` });
        } },
      st_mirror: { title: "Mirror UV", cat: "coord", kw: "mirror symmetry symmetric flip miroir symétrie",
        desc: "Mirrors the UVs: one half of the frame is copied onto the other. For symmetric shapes, wings, slashes and emblems.",
        inputs: [{ n: "uv", t: "v", label: "UV" }], outputs: [{ n: "out", t: "v", label: "UV" }],
        params: [S("axis", "Axis", [["x", "Left ↔ right"], ["y", "Top ↔ bottom"], ["xy", "Both (4 quarters)"]], "x", "Which way the mirror works."),
          S("side", "Keep", [["0", "Left / bottom half"], ["1", "Right / top half"]], "0", "Which half is kept and copied onto the other."),
          R("cx", "Center X", 0, 1, 0.005, 0.5, "Where the vertical mirror line is."), R("cy", "Center Y", 0, 1, 0.005, 0.5, "Where the horizontal mirror line is.")],
        code: c => `st_mirror(${c.in("uv")}, vec4(${c.p("axis")}, ${c.p("side")}, ${c.p("cx")}, ${c.p("cy")}))` },
      st_hscan: { title: "Histogram Scan", cat: "math", kw: "histogram scan contrast position threshold substance levels seuil",
        desc: "Substance Designer's way to cut a grayscale: Position slides the cut, Contrast makes it sharper. Perfect to turn a noise into a mask you can erode by animating Position.",
        inputs: [{ n: "x", t: "f", label: "X", def: 0 }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("pos", "Position", 0, 1, 0.005, 0.5, "Where the cut is. Animate it (stopwatch) to grow or erode the mask over time."),
          R("con", "Contrast", 0, 1, 0.005, 0.5, "0 = soft gradient, 1 = razor-sharp cut.")],
        code: c => `st_hscan(${c.in("x")}, ${c.p("pos")}, ${c.p("con")})` }
    };
  });

  /* ---- examples ---- */
  const TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  TP.wispySmoke = () => ({ name: "Wispy smoke (Slope Blur)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "shape", x: 0, y: 0, preview: true, p: { shape: "circle", size: 0.24, soft: 0.06, inner: 0.6 } },
      { id: 2, type: "noise", x: 0, y: 300, preview: true, p: { kind: "fbm", freq: 4, oct: 5, evolve: 0, seed: 12 } },
      { id: 3, type: "st_slope", x: 260, y: 120, preview: true, p: { amount: 46, mode: "0", angle: 0, samples: "32" } },
      { id: 4, type: "st_curl", x: 520, y: 120, preview: true, p: { amount: 30, mode: "2", angle: 90, samples: "32" } },
      { id: 5, type: "output", x: 780, y: 120, preview: true, p: { lo: 0.02, hi: 0.8, gamma: 1.1, poster: 0, edge: 0.03, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 3, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "slope" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 2, fo: "out", to: 4, ti: "slope" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
  TP.curlFlowmap = () => ({ name: "Flowmap (curl noise, tileable)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "noise", x: 0, y: 0, preview: true, p: { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 5 } },
      { id: 2, type: "gblur", x: 260, y: 0, preview: true, p: { radius: 6, quality: "1", tile: true } },
      { id: 3, type: "st_flow", x: 520, y: 0, preview: true, p: { angle: 90, gain: 1.5, keep: true, flipG: true, tile: true } },
      { id: 4, type: "output", x: 780, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "gray", ramp: GRAY, oname: "Flow" } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "x" }, { from: 3, fo: "out", to: 4, ti: "rgba" }] });
  TP.scatterBubbles = () => ({ name: "Bubbles (Tile Sampler)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "shape", x: 0, y: 0, preview: true, p: { shape: "ring", size: 0.38, thick: 0.06, soft: 0.02, inner: 0 } },
      { id: 2, type: "st_tiles", x: 260, y: 0, preview: true, p: { nx: 7, ny: 7, scale: 0.9, scaleRand: 0.7, posRand: 0.8, rot: 0, rotRand: 0, fill: 0.7, valRand: 0, blend: "0", seed: 4 } },
      { id: 3, type: "st_round", x: 520, y: 0, preview: true, p: { radius: 3, thr: 0.5, soft: 0.03 } },
      { id: 4, type: "output", x: 780, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "x" }, { from: 3, fo: "out", to: 4, ti: "value" }] });
})();

/* ---- v31: Lightning generator + Curve node (editable curve, like Photoshop / Substance curves) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* lightning: offset of the bolt at t along its length (0 at both ends) */
float lg_off(float t, float freq, float seed, float rough){ vec3 per=vec3(256.); float o=pnoise(vec3(t*freq,seed*1.37,0.5),per,seed)+0.5*pnoise(vec3(t*freq*2.3,seed*0.71,3.5),per,seed);
  o+=rough*0.35*pnoise(vec3(t*freq*6.1,seed*2.1,7.5),per,seed); return o*sin(3.14159265*t); }
float lg_dist(vec2 uv, vec2 a, vec2 b, float amp, float freq, float seed, float rough, int N, float taper, out float along){
  vec2 d=b-a; float L=max(length(d),1e-4); vec2 nrm=vec2(-d.y,d.x)/L; vec2 prev=a; float best=1e9; along=0.;
  for(int i=1;i<=32;i++){ if(i>N) break; float t=float(i)/float(N); vec2 p=a+d*t+nrm*lg_off(t,freq,seed,rough)*amp*L;
    vec2 pa=uv-prev, ba=p-prev; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.); float dd=length(pa-ba*h);
    if(dd<best){ best=dd; along=(float(i-1)+h)/float(N); } prev=p; }
  return best; }
/* A = start xy, end xy ; B = amplitude, frequency, roughness, thickness ; C = glow width, glow amount, branches, branch length ; D = seed, flicker, taper, 0 */
float lg_bolt(vec2 uv, vec4 A, vec4 B, vec4 C, vec4 D){
  float seed=D.x+floor(uT*max(D.y,0.)+1e-4)*17.;   // Flicker: a new bolt this many times over the animation
  vec2 a=A.xy, b=A.zw; float al; float dm=lg_dist(uv,a,b,B.x,B.y,seed,B.z,28,D.z,al);
  float th=B.w*mix(1.,1.-0.75*al,D.z), aa=max(fwidth(dm),1e-4);
  float core=1.-smoothstep(th*0.5-aa,th*0.5+aa,dm), glow=exp(-dm/max(C.x,1e-4))*C.y*mix(1.,1.-0.6*al,D.z);
  vec2 d=b-a; float L=length(d); vec2 nrm=vec2(-d.y,d.x)/max(L,1e-4);
  for(int k=0;k<8;k++){ if(float(k)>=C.z) break; vec4 h=hpart(k,seed,41u);
    float t0=0.15+0.6*h.x; vec2 s=a+d*t0+nrm*lg_off(t0,B.y,seed,B.z)*B.x*L;
    float ang=(h.y<0.5?-1.:1.)*radians(20.+40.*h.z); vec2 e=s+rot2(ang)*d*(1.-t0)*C.w*(0.5+0.8*h.w);
    float ab; float db=lg_dist(uv,s,e,B.x*0.8,B.y*1.4,seed+float(k)*3.1+1.,B.z,14,D.z,ab);
    float tb=th*0.55*(1.-0.8*ab), ab2=max(fwidth(db),1e-4);
    core=max(core,1.-smoothstep(tb*0.5-ab2,tb*0.5+ab2,db)); glow=max(glow,exp(-db/max(C.x*0.7,1e-4))*C.y*0.7*(1.-ab)); }
  return clamp(max(core,glow),0.,1.); }
/* curve: 5 points (ends at x = 0 and x = 1), smooth (monotone Hermite) or linear */
float cv_eval(float x, vec4 A, vec4 B, float lin){
  vec2 P0=vec2(0.,A.x), P1=vec2(A.y,A.z), P2=vec2(A.w,B.x), P3=vec2(B.y,B.z), P4=vec2(1.,B.w);
  if(P1.x>P2.x){ vec2 t=P1; P1=P2; P2=t; } if(P2.x>P3.x){ vec2 t=P2; P2=P3; P3=t; } if(P1.x>P2.x){ vec2 t=P1; P1=P2; P2=t; }
  x=clamp(x,0.,1.); vec2 a,b,pa,pb;
  if(x<=P1.x){ pa=P0; a=P0; b=P1; pb=P2; } else if(x<=P2.x){ pa=P0; a=P1; b=P2; pb=P3; } else if(x<=P3.x){ pa=P1; a=P2; b=P3; pb=P4; } else { pa=P2; a=P3; b=P4; pb=P4; }
  float h=max(b.x-a.x,1e-5), t=clamp((x-a.x)/h,0.,1.); if(lin>0.5) return mix(a.y,b.y,t);
  float s=(b.y-a.y)/h, m0=(b.y-pa.y)/max(b.x-pa.x,1e-5), m1=(pb.y-a.y)/max(pb.x-a.x,1e-5);
  if(a.x<=0.) m0=s; if(b.x>=1.) m1=s; if(abs(s)<1e-6){ m0=0.; m1=0.; } else { m0=sign(s)==sign(m0)?min(abs(m0),3.*abs(s))*sign(s):0.; m1=sign(s)==sign(m1)?min(abs(m1),3.*abs(s))*sign(s):0.; }
  float t2=t*t, t3=t2*t; return (2.*t3-3.*t2+1.)*a.y+(t3-2.*t2+t)*h*m0+(-2.*t3+3.*t2)*b.y+(t3-t2)*h*m1; }
`);
  /* same curve in JS, for the editor */
  function cvEval(x, p) {
    let P = [[0, p.y0], [p.x1, p.y1], [p.x2, p.y2], [p.x3, p.y3], [1, p.y4]];
    const mid = P.slice(1, 4).sort((a, b) => a[0] - b[0]); P = [P[0], ...mid, P[4]];
    x = Math.max(0, Math.min(1, x)); let i = x <= P[1][0] ? 0 : x <= P[2][0] ? 1 : x <= P[3][0] ? 2 : 3;
    const a = P[i], b = P[i + 1], pa = P[Math.max(0, i - 1)], pb = P[Math.min(4, i + 2)], h = Math.max(b[0] - a[0], 1e-5), t = Math.max(0, Math.min(1, (x - a[0]) / h));
    if (p.lin) return a[1] + (b[1] - a[1]) * t;
    const s = (b[1] - a[1]) / h; let m0 = (b[1] - pa[1]) / Math.max(b[0] - pa[0], 1e-5), m1 = (pb[1] - a[1]) / Math.max(pb[0] - a[0], 1e-5);
    if (a[0] <= 0) m0 = s; if (b[0] >= 1) m1 = s;
    if (Math.abs(s) < 1e-6) m0 = m1 = 0; else { m0 = Math.sign(s) === Math.sign(m0) ? Math.min(Math.abs(m0), 3 * Math.abs(s)) * Math.sign(s) : 0; m1 = Math.sign(s) === Math.sign(m1) ? Math.min(Math.abs(m1), 3 * Math.abs(s)) * Math.sign(s) : 0; }
    const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * m1;
  }
  const CV_PRESETS = { Linear: [0, .25, .25, .5, .5, .75, .75, 1], "Ease in": [0, .3, .09, .55, .3, .8, .64, 1], "Ease out": [0, .2, .36, .45, .7, .7, .91, 1],
    "S-curve": [0, .25, .1, .5, .5, .75, .9, 1], Invert: [1, .25, .75, .5, .5, .75, .25, 0], Bump: [0, .3, .85, .5, 1, .7, .85, 0] };
  const KEYS = ["y0", "x1", "y1", "x2", "y2", "x3", "y3", "y4"];
  function curveEditor({ node, p, onChange, beginEdit }) {
    const wrap = document.createElement("div"); wrap.style.cssText = "display:grid;gap:8px;padding:4px 14px 10px";
    wrap.dataset.tip = "Drag the dots to shape the curve: input on the horizontal axis, output on the vertical one. The two end dots only move up and down. Double-click resets to linear.";
    const cv = document.createElement("canvas"), CSS = 240; cv.style.cssText = `width:100%;max-width:${CSS}px;aspect-ratio:1/0.75;border-radius:12px;box-shadow:0 0 0 1px var(--line-2);cursor:crosshair;touch-action:none;display:block;justify-self:center`;
    cv.setAttribute("aria-label", "Curve editor");
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(CSS * dpr); cv.height = Math.round(CSS * 0.75 * dpr);
    const g = cv.getContext("2d"), PAD = 12 * dpr, W = () => cv.width - PAD * 2, H = () => cv.height - PAD * 2;
    const toX = x => PAD + x * W(), toY = y => PAD + (1 - y) * H();
    const pts = () => [[0, p.y0], [p.x1, p.y1], [p.x2, p.y2], [p.x3, p.y3], [1, p.y4]];
    function draw() {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.fillStyle = "#111113"; g.fillRect(0, 0, cv.width, cv.height);
      g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = dpr; g.beginPath();
      for (let i = 0; i <= 4; i++) { g.moveTo(toX(i / 4), PAD); g.lineTo(toX(i / 4), PAD + H()); g.moveTo(PAD, toY(i / 4)); g.lineTo(PAD + W(), toY(i / 4)); } g.stroke();
      g.strokeStyle = "rgba(255,255,255,.18)"; g.setLineDash([4 * dpr, 4 * dpr]); g.beginPath(); g.moveTo(toX(0), toY(0)); g.lineTo(toX(1), toY(1)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = "#5fe0c4"; g.lineWidth = 2.2 * dpr; g.beginPath();
      for (let i = 0; i <= 120; i++) { const x = i / 120, y = cvEval(x, p); i ? g.lineTo(toX(x), toY(y)) : g.moveTo(toX(x), toY(y)); } g.stroke();
      pts().forEach(([x, y], i) => { g.beginPath(); g.arc(toX(x), toY(y), (i === hot ? 6 : 4.5) * dpr, 0, 6.283); g.fillStyle = i === hot ? window.AF.acc() : "#ececef"; g.fill(); });
    }
    let hot = -1, dragI = -1;
    const pos = e => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * cv.width / r.width - PAD) / W(), 1 - ((e.clientY - r.top) * cv.height / r.height - PAD) / H()]; };
    const near = e => { const [x, y] = pos(e); let best = -1, bd = 0.08; pts().forEach(([px, py], i) => { const d = Math.hypot(px - x, (py - y) * 0.75); if (d < bd) { bd = d; best = i; } }); return best; };
    cv.addEventListener("pointerdown", e => { dragI = near(e); if (dragI < 0) return; beginEdit(); cv.setPointerCapture(e.pointerId); e.preventDefault(); });
    cv.addEventListener("pointermove", e => {
      if (dragI < 0) { const h = near(e); if (h !== hot) { hot = h; draw(); } return; }
      let [x, y] = pos(e); y = Math.max(0, Math.min(1, Math.round(y * 200) / 200)); x = Math.max(0.01, Math.min(0.99, Math.round(x * 200) / 200));
      if (dragI === 0) p.y0 = y; else if (dragI === 4) p.y4 = y; else { p["x" + dragI] = x; p["y" + dragI] = y; }
      hot = dragI; draw(); onChange(false);
    });
    const end = () => { dragI = -1; }; cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("dblclick", () => { beginEdit(); CV_PRESETS.Linear.forEach((v, i) => p[KEYS[i]] = v); draw(); onChange(false); });
    const bar = document.createElement("div"); bar.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;justify-content:center";
    Object.keys(CV_PRESETS).forEach(k => { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.style.cssText = "padding:3px 9px;font-size:11.5px"; b.textContent = k;
      b.onclick = () => { beginEdit(); CV_PRESETS[k].forEach((v, i) => p[KEYS[i]] = v); draw(); onChange(false); }; bar.appendChild(b); });
    wrap.appendChild(cv); wrap.appendChild(bar); draw();
    return wrap;
  }

  AF.registerTextureNodes(H => {
    const { R, S, C } = H, HIDE = { when: () => false };
    return {
      lg_bolt: { title: "Lightning", cat: "gen", anim: true, kw: "lightning bolt electric electricity thunder zap arc spark tesla éclair foudre électrique",
        desc: "A lightning bolt from Start to End, with a jagged path, branches, a bright core and a glow. Flicker gives a new bolt several times over the animation (electric flipbooks). Taper makes it thinner toward the End.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("ax", "Start X", -0.5, 1.5, 0.005, 0.5, "Where the bolt starts (0 = left, 1 = right)."), R("ay", "Start Y", -0.5, 1.5, 0.005, 0.95, "Where the bolt starts (0 = bottom, 1 = top)."),
          R("bx", "End X", -0.5, 1.5, 0.005, 0.5, "Where the bolt ends."), R("by", "End Y", -0.5, 1.5, 0.005, 0.05, "Where the bolt ends."),
          R("amp", "Jaggedness", 0, 0.5, 0.005, 0.12, "How far the path wanders away from the straight line, as a part of its length."),
          R("freq", "Kinks", 1, 16, 0.5, 5, "How many big bends along the bolt."), R("rough", "Roughness", 0, 1, 0.01, 0.5, "Small zigzags on top of the big bends."),
          R("thick", "Core thickness", 0.001, 0.05, 0.001, 0.008, "Width of the bright core, as a part of the frame."),
          R("glowW", "Glow width", 0.001, 0.2, 0.001, 0.025, "How far the glow spreads around the core."), R("glowA", "Glow amount", 0, 1, 0.01, 0.55, "Brightness of the glow. 0 = core only (clean mask)."),
          R("branches", "Branches", 0, 8, 1, 3, "Number of side branches."), R("blen", "Branch length", 0.05, 1, 0.01, 0.35, "Length of the branches, compared to the rest of the bolt."),
          R("seed", "Seed", 0, 99, 1, 1, "Changes the bolt's shape."), R("flick", "Flicker", 0, 32, 1, 0, "How many different bolts over the animation. 0 = the same bolt on every frame. 8 on a 4×4 flipbook = a new bolt every 2 frames."),
          C("taper", "Taper", true, "Thinner and dimmer toward the End, like a real discharge.")],
        code: c => `lg_bolt(vUv, vec4(${c.p("ax")},${c.p("ay")},${c.p("bx")},${c.p("by")}), vec4(${c.p("amp")},${c.p("freq")},${c.p("rough")},${c.p("thick")}), vec4(${c.p("glowW")},${c.p("glowA")},${c.p("branches")},${c.p("blen")}), vec4(${c.p("seed")},${c.p("flick")},${c.p("taper")},0.))` },
      cv_curve: { title: "Curve", cat: "math", kw: "curve curves remap tone contrast gradient photoshop substance courbe",
        desc: "Reshapes the values with a curve you draw, like Curves in Photoshop or Substance: input on the horizontal axis, output on the vertical one. Quick shapes: Ease in, Ease out, S-curve, Invert, Bump.",
        inputs: [{ n: "x", t: "f", label: "X", def: 0 }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [{ t: "custom", label: "Curve", tip: "Drag the dots to shape the curve.", render: curveEditor },
          C("lin", "Straight lines", false, "Straight segments between the dots instead of a smooth curve."),
          R("y0", "Start", 0, 1, 0.005, 0, "", HIDE), R("x1", "P1 x", 0, 1, 0.005, 0.25, "", HIDE), R("y1", "P1 y", 0, 1, 0.005, 0.25, "", HIDE),
          R("x2", "P2 x", 0, 1, 0.005, 0.5, "", HIDE), R("y2", "P2 y", 0, 1, 0.005, 0.5, "", HIDE), R("x3", "P3 x", 0, 1, 0.005, 0.75, "", HIDE),
          R("y3", "P3 y", 0, 1, 0.005, 0.75, "", HIDE), R("y4", "End", 0, 1, 0.005, 1, "", HIDE)],
        code: c => `cv_eval(${c.in("x")}, vec4(${c.p("y0")},${c.p("x1")},${c.p("y1")},${c.p("x2")}), vec4(${c.p("y2")},${c.p("x3")},${c.p("y3")},${c.p("y4")}), ${c.p("lin")})` }
    };
  });

  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.lightning = () => ({ name: "Lightning strike 4×4 (flicker)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "lg_bolt", x: 0, y: 0, preview: true, p: { ax: 0.5, ay: 0.97, bx: 0.47, by: 0.05, amp: 0.13, freq: 5, rough: 0.6, thick: 0.01, glowW: 0.03, glowA: 0.6, branches: 4, blen: 0.4, seed: 3, flick: 8, taper: true } },
      { id: 2, type: "cv_curve", x: 260, y: 0, preview: true, p: { y0: 0, x1: 0.3, y1: 0.09, x2: 0.55, y2: 0.3, x3: 0.8, y3: 0.64, y4: 1, lin: false } },
      { id: 3, type: "output", x: 520, y: 0, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.35, "#3b2aa8"], [0.7, "#8fb6ff"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "value" }] });
})();

/* ---- v31: Echo (time trail): the input rendered again a little earlier in time, several times, fading — motion trails and ghosting
   for flipbooks (like IlluGen's Cache / Recall with progressive decay, without the feedback loop) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  AF.registerTextureNodes(H => {
    const { R, S } = H;
    return {
      st_echo: { title: "Echo (Time Trail)", cat: "fx", anim: true, kw: "echo trail ghost motion trail afterimage time delay recall cache decay traînée fantôme écho",
        desc: "Draws its input again at earlier moments of the animation, each copy dimmer: motion trails behind a slash, a projectile or a spark, ghosting, smeared impacts. Only useful when something moves (Flipbook tab). In One-shot, no copy exists before the start.",
        inputs: [{ n: "x", t: "f", label: "In" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [S("copies", "Copies", [["2", "2"], ["3", "3"], ["4", "4"], ["6", "6"], ["8", "8"], ["12", "12"]], "4", "How many earlier copies are drawn. More = smoother trail, a bit slower.", { struct: true }),
          R("spacing", "Spacing", 0, 0.25, 0.002, 0.03, "Time between two copies, as a part of the whole animation. 1 / number of frames = one copy per frame (0.016 for 64 frames, 0.0625 for 16)."),
          R("decay", "Fade", 0, 1, 0.01, 0.6, "Brightness kept from one copy to the next. 1 = all equal, 0.3 = short trail."),
          S("mode", "Combine", [["0", "Maximum (clean)"], ["1", "Add (glow)"]], "0", "Maximum keeps clean shapes; Add makes overlaps brighter, like light trails.")],
        fx: c => {
          const n = Math.max(2, Math.min(12, +c.val("copies") || 4)), sp = c.p("spacing"), dc = c.p("decay"), add = c.p("mode");
          const A = c.input("x"), reads = [A], terms = [];
          for (let k = 1; k < n; k++) {
            const B = c.inputAt("x", () => k * (+c.val("spacing") || 0), k); reads.push(B);
            terms.push(`fxS(${c.tx(B)}, vUv, 0.).r*pow(${dc},${k}.)*((uLoop>0.5||uT>=${k}.*${sp}-1e-5)?1.:0.)`);
          }
          const v0 = `fxS(${c.tx(A)}, vUv, 0.).r`;
          const mx = terms.reduce((s, t) => `max(${s},${t})`, v0), sum = terms.reduce((s, t) => `${s}+${t}`, v0);
          return c.out(reads, `(${add}<0.5 ? ${mx} : clamp(${sum},0.,1.))`);
        } }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.cometTrail = () => ({ name: "Comet trail 4×4 (Echo)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "uv", x: 0, y: 0, preview: true, p: {} },
      { id: 2, type: "rotator", x: 220, y: 0, preview: true, p: { turns: 1, angle: 0 } },
      { id: 3, type: "shape", x: 440, y: 0, preview: true, p: { shape: "circle", size: 0.06, soft: 0.02, inner: 0.8, offX: 0.3 } },
      { id: 4, type: "st_echo", x: 660, y: 0, preview: true, p: { copies: "8", spacing: 0.02, decay: 0.75, mode: "1" } },
      { id: 5, type: "output", x: 880, y: 0, preview: true, p: { lo: 0.02, hi: 0.9, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.4, "#1d5bd8"], [0.75, "#7fd0ff"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "uv" }, { from: 2, fo: "out", to: 3, ti: "uv" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
})();

/* ---- v32: More Shapes (slash crescent, polygon, cross, spiral, heart) + Lighting (bakes light on a height: lit smoke, embossed shapes) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
float ms_poly(vec2 p, float r, float n){ float an=3.14159265/n; float a=atan(p.x,p.y); float bn=mod(a+an,2.*an)-an; return length(p)*cos(bn)-r*cos(an); }
float ms_heart(vec2 p){ p.x=abs(p.x); p.y+=0.6; if(p.y+p.x>1.) return sqrt(dot(p-vec2(0.25,0.75),p-vec2(0.25,0.75)))-sqrt(2.)/4.;
  return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-0.5*max(p.x+p.y,0.),p-0.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
/* A = kind, size, thick, soft ; B = inner, sides, span (deg), taper ; C = turns, round, 0, 0 ; T = transform */
float ms_shape(vec2 uv, vec4 A, vec4 B, vec4 C, vec4 T){
  vec2 q=xform(uv,T); float k=A.x, r=A.y, th=max(A.z,1e-4), d;
  if(k<0.5){   // slash / crescent: an arc of a ring, thick in the middle and pointed at both ends
    float span=radians(clamp(B.z,1.,359.)); float a=atan(q.y,q.x); float t=a/span+0.5; float rr=length(q);
    float w=th*(B.w>0. ? pow(max(sin(3.14159265*clamp(t,0.,1.)),0.),B.w) : 1.);
    d = (t>=0.&&t<=1.) ? abs(rr-r)-w*0.5 : min(length(q-r*vec2(cos(span*0.5),sin(span*0.5))), length(q-r*vec2(cos(-span*0.5),sin(-span*0.5))))+1e-3;
  } else if(k<1.5){ d=ms_poly(q,r*(1.-C.y),max(floor(B.y+0.5),3.))-r*C.y; }
  else if(k<2.5){ vec2 p=abs(q); if(p.y>p.x) p=p.yx; vec2 b=vec2(r,th*0.5); d=length(max(p-b,0.))+min(max(p.x-b.x,p.y-b.y),0.)-C.y*th*0.5; }
  else if(k<3.5){ float rr=length(q), a=atan(q.y,q.x)/6.2831853+0.5; float turns=max(C.x,0.25); float sp=r/turns;
    float u=rr/sp-a; float f=abs(fract(u)-0.5)*sp; d=max(f-th*0.5, rr-r); }
  else { d=ms_heart(q/max(r,1e-3)*1.25)*max(r,1e-3)/1.25; }
  return fillSD(d, r, A.w, B.x); }
`);
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* lighting: P = azimuth (deg), elevation (deg), bump strength, mode (0 lambert, 1 half-lambert) ; Q = ambient, mask by height, 0, 0 */
float st_light(sampler2D h, vec2 uv, vec4 P, vec4 Q, float tile){ vec2 e=1.5/vec2(textureSize(h,0)); vec2 g=st_grad(h,uv,e,tile)/(2.*e.x)*P.z/512.;
  vec3 n=normalize(vec3(-g,1.)); float az=radians(P.x), el=radians(P.y); vec3 L=vec3(cos(el)*cos(az),cos(el)*sin(az),sin(el));
  float d=dot(n,L); d = P.w<0.5 ? max(d,0.) : pow(d*0.5+0.5,2.); float v=Q.x+(1.-Q.x)*d; float hv=fxS(h,uv,tile).r; return Q.y>0.5 ? v*clamp(hv*4.,0.,1.) : v; }
`);
  AF.registerTextureNodes(H => {
    const { R, S, C, XFORM, FX_TILE } = H;
    const K = p => p.kind;
    return {
      ms_shape: { title: "More Shapes", cat: "gen", kw: "slash crescent arc moon polygon triangle hexagon cross plus spiral heart shape forme croissant lune spirale coeur",
        desc: "Extra shapes for VFX: Slash (a crescent arc, thick in the middle and pointed at the ends: sword slashes, claw marks, moons), Polygon (triangle, hexagon…), Cross, Spiral and Heart.",
        inputs: [{ n: "uv", t: "v", label: "UV" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [S("kind", "Shape", [["slash", "Slash (crescent)"], ["poly", "Polygon"], ["cross", "Cross"], ["spiral", "Spiral"], ["heart", "Heart"]], "slash", "Which shape to draw."),
          R("size", "Size", 0, 0.8, 0.005, 0.32, "Radius of the shape. 0.5 touches the edges of the frame."),
          R("thick", "Thickness", 0.002, 0.4, 0.002, 0.08, "Width of the slash, the cross arms or the spiral line.", { when: p => K(p) === "slash" || K(p) === "cross" || K(p) === "spiral" }),
          R("span", "Arc°", 10, 350, 1, 150, "How far the slash goes around, in degrees.", { when: p => K(p) === "slash" }),
          R("taper", "Pointed ends", 0, 3, 0.05, 1, "0 = same width everywhere, 1 = pointed ends like a blade, higher = thinner tips.", { when: p => K(p) === "slash" }),
          R("sides", "Sides", 3, 12, 1, 6, "Number of sides. 3 = triangle, 6 = hexagon.", { when: p => K(p) === "poly" }),
          R("round", "Round corners", 0, 0.9, 0.01, 0, "Rounds the corners.", { when: p => K(p) === "poly" || K(p) === "cross" }),
          R("turns", "Turns", 0.25, 12, 0.25, 3, "Number of turns of the spiral.", { when: p => K(p) === "spiral" }),
          R("soft", "Edge blur", 0, 0.3, 0.002, 0.004, "Softens the outline."),
          R("inner", "Inner gradient", 0, 2, 0.01, 0, "Fades the shape from its center line to its edge. 0 = flat fill."), ...XFORM],
        code: c => `ms_shape(${c.in("uv")}, vec4(${c.p("kind")},${c.p("size")},${c.p("thick")},${c.p("soft")}), vec4(${c.p("inner")},${c.p("sides")},${c.p("span")},${c.p("taper")}), vec4(${c.p("turns")},${c.p("round")},0.,0.), vec4(${c.p("offX")},${c.p("offY")},${c.p("scale")},${c.p("rot")}))` },
      st_light: { title: "Lighting", cat: "fx", kw: "light lighting shade shading emboss bevel lit smoke normal bake lambert relief éclairage ombre",
        desc: "Bakes a light onto a height (a noise, a blurred shape): plug a smoke puff to get lit, volume-looking smoke, or a mask to get an embossed relief. The light comes from Direction at a given Elevation. Half-Lambert gives the soft wrap-around light used for stylized smoke.",
        inputs: [{ n: "x", t: "f", label: "Height" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("az", "Direction°", -180, 180, 1, 120, "Where the light comes from, in degrees. 90 = from the top, 0 = from the right."),
          R("el", "Elevation°", 0, 90, 1, 35, "How high the light is. Low = long, dramatic shading; 90 = straight from the front."),
          R("bump", "Bump strength", 0, 64, 0.5, 12, "How strong the relief looks.", { softMax: 32 }),
          S("mode", "Light", [["0", "Lambert (hard)"], ["1", "Half-Lambert (soft, stylized)"]], "1", "Lambert: realistic, black on the shadow side. Half-Lambert: wraps around, soft shadows (Valve's trick, great for cartoon smoke)."),
          R("amb", "Ambient", 0, 1, 0.01, 0.15, "Minimum brightness of the shadow side."),
          C("mask", "Keep the shape", true, "Multiplies the result by the height, so empty areas stay black (for smoke puffs and shapes). Off for full-frame textures."), FX_TILE],
        fx: c => {
          const A = c.input("x");
          return c.out([A], `st_light(${c.tx(A)}, vUv, vec4(${c.p("az")},${c.p("el")},${c.p("bump")},${c.p("mode")}), vec4(${c.p("amb")},${c.p("mask")},0.,0.), ${c.p("tile")})`);
        } }
    };
  });
  const TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  TP.swordSlash = () => ({ name: "Sword slash (More Shapes)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "ms_shape", x: 0, y: 0, preview: true, p: { kind: "slash", size: 0.34, thick: 0.12, span: 160, taper: 1.2, soft: 0.01, inner: 0.9, rot: 20 } },
      { id: 2, type: "noise", x: 0, y: 320, preview: true, p: { kind: "ridged", freq: 6, oct: 3, evolve: 0, seed: 9 } },
      { id: 3, type: "dblur", x: 260, y: 320, preview: true, p: { len: 40, angle: 110, oneSide: false } },
      { id: 4, type: "mul", x: 520, y: 120, preview: true, p: {} },
      { id: 5, type: "output", x: 780, y: 120, preview: true, p: { lo: 0.03, hi: 0.8, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 2, fo: "out", to: 3, ti: "x" }, { from: 1, fo: "out", to: 4, ti: "a" }, { from: 3, fo: "out", to: 4, ti: "b" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
  TP.litSmoke = () => ({ name: "Lit smoke puff (Lighting)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "shape", x: 0, y: 0, preview: true, p: { shape: "circle", size: 0.3, soft: 0.12, inner: 1 } },
      { id: 2, type: "noise", x: 0, y: 320, preview: true, p: { kind: "cells", freq: 5, oct: 1, evolve: 0, seed: 6 } },
      { id: 3, type: "mul", x: 260, y: 120, preview: true, p: {} },
      { id: 4, type: "gblur", x: 520, y: 120, preview: true, p: { radius: 3 } },
      { id: 5, type: "st_light", x: 780, y: 120, preview: true, p: { az: 120, el: 35, bump: 14, mode: "1", amb: 0.15, mask: true } },
      { id: 6, type: "output", x: 1040, y: 120, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 2, fo: "out", to: 3, ti: "b" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 4, fo: "out", to: 5, ti: "x" }, { from: 5, fo: "out", to: 6, ti: "value" }] });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.sparkVariations = () => ({ name: "Lightning variations 4×2 (Random atlas)", cols: 4, rows: 2, cell: 256, mode: "loop", vary: true, stillT: 0.5, fps: 12, quality: 2,
    nodes: [
      { id: 1, type: "lg_bolt", x: 0, y: 0, preview: true, p: { ax: 0.5, ay: 0.9, bx: 0.5, by: 0.1, amp: 0.15, freq: 4, rough: 0.6, thick: 0.012, glowW: 0.03, glowA: 0.5, branches: 3, blen: 0.4, seed: 1, flick: 0, taper: true } },
      { id: 2, type: "output", x: 280, y: 0, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.03, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 5 (v34): Glow, Pixelate, Smooth Union, Wave ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* masks are treated as metaball fields: Smoothness blends the hard operation (max / min) with the field one (sum / product), so empty stays empty */
float st_sop(float a, float b, float m, float k){ k=clamp(k,0.,1.); return m<0.5 ? mix(max(a,b), a+b, k) : m<1.5 ? max(mix(min(a,1.-b), a*(1.-b)*(1.-b), k),0.) : mix(min(a,b), a*b, k); }
/* A = type (0 sine, 1 triangle, 2 square, 3 saw), frequency, phase, speed (cycles per loop) ; B = sharpness (square) */
float st_wave(float x, vec4 A, float sharp){ float t=x*A.y+A.z+A.w*uT; float f=fract(t);
  if(A.x<0.5) return 0.5+0.5*sin(6.2831853*t);
  if(A.x<1.5) return 1.-abs(f*2.-1.);
  if(A.x<2.5){ float s=max(sharp,1e-3); return smoothstep(0.5-s,0.5+s,abs(f-0.5)*-2.+1.); }
  return f; }
`);
  AF.registerTextureNodes(H => {
    const { R, S, FX_Q, FX_TILE } = H;
    return {
      st_glow: { title: "Glow (Bloom)", cat: "fx", kw: "glow bloom halo shine bright light emissive energy lueur halo",
        desc: "Adds a soft halo around the bright parts, like the bloom of an emissive material. Threshold picks what glows, Radius sets the halo size, Intensity its strength. The core stays sharp: the energy look of magic, lasers and sparks.",
        inputs: [{ n: "x", t: "f", label: "In" }], outputs: [{ n: "out", t: "f", label: "" }, { n: "glow", t: "f", label: "Glow only" }],
        params: [R("thr", "Threshold", 0, 0.99, 0.01, 0.4, "Only values above this glow. 0 = everything glows."),
          R("radius", "Radius", 0.5, 128, 0.5, 16, "Size of the halo, in pixels of a 512 px frame. The slider stops at 64: type a bigger value if you need it.", { softMax: 64 }),
          R("amt", "Intensity", 0, 8, 0.05, 1.5, "Strength of the halo."),
          R("core", "Keep the input", 0, 1, 0.01, 1, "1 = input + halo. 0 = halo only on the main output."), FX_Q, FX_TILE],
        fx: c => {
          const A = c.input("x"), N = () => 8 << (+c.val("quality") || 0), t = c.p("tile");
          const k = R => Math.max(1, Math.min(8, Math.ceil(Math.max(0, +c.val("radius") || 0) / 512 * R.base / N())));
          const size = R => Math.ceil(R.base / k(R));
          const BP = c.stage([A], `float v=fxS(${c.tx(A)}, vUv, ${t}).r; float b=max(v-${c.p("thr")},0.)/max(1.-${c.p("thr")},1e-3); outC=vec4(b,b,b,1.);`);
          const B = c.stage([BP], `outC = fxReduce(${c.tx(BP)}, vUv, ${t});`, { size, iters: R => [[k(R), 0, 0, 0]] });
          const Hh = c.stage([B], `outC = fxGauss(${c.tx(B)}, vUv, vec2(1.,0.), ${c.p("radius")}, ${c.p("quality")}, ${t});`, { size });
          const V = c.stage([Hh], `outC = fxGauss(${c.tx(Hh)}, vUv, vec2(0.,1.), ${c.p("radius")}, ${c.p("quality")}, ${t});`, { size });
          const g = `(fxS(${c.tx(V)}, vUv, ${t}).r*${c.p("amt")})`;
          return c.out([A, V], { out: `(fxS(${c.tx(A)}, vUv, ${t}).r*${c.p("core")}+${g})`, glow: g });
        } },
      st_pixel: { title: "Pixelate", cat: "coord", kw: "pixelate pixel mosaic quantize retro 8bit low res steps pixels",
        desc: "Snaps the UVs to a grid of big pixels: retro / pixel-art VFX, or a stepped look. Put it before the nodes you want pixelated.",
        inputs: [{ n: "uv", t: "v", label: "UV" }], outputs: [{ n: "out", t: "v", label: "UV" }],
        params: [R("nx", "Pixels X", 2, 256, 1, 32, "Number of pixels across.", { softMax: 128 }), R("ny", "Pixels Y", 2, 256, 1, 32, "Number of pixels down.", { softMax: 128 })],
        code: c => `((floor(${c.in("uv")}*vec2(${c.p("nx")},${c.p("ny")}))+0.5)/vec2(${c.p("nx")},${c.p("ny")}))` },
      st_smooth: { title: "Smooth Union", cat: "blend", kw: "smooth union merge metaball blob liquid melt subtract intersect combine fusion douce",
        desc: "Merges two masks with a soft, liquid joint, like metaballs: two drops that touch melt into one. Also Subtract and Intersect with a rounded seam. Smoothness 0 = plain Max / Min.",
        inputs: [{ n: "a", t: "f", label: "A", def: 0 }, { n: "b", t: "f", label: "B", def: 0 }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [S("mode", "Operation", [["0", "Union (A + B)"], ["1", "Subtract (A − B)"], ["2", "Intersect (A ∩ B)"]], "0", "How the two masks are combined."),
          R("k", "Smoothness", 0, 1, 0.01, 0.3, "0 = plain Max / Min. 1 = the masks add up like metaball fields, so close blobs grow a liquid bridge. Works best on soft masks (Edge blur on the shapes), followed by a Histogram Scan or Threshold to get a clean edge.")],
        code: c => `st_sop(${c.in("a")}, ${c.in("b")}, ${c.p("mode")}, ${c.p("k")})` },
      st_wave: { title: "Wave (Sine)", cat: "math", kw: "sine sin wave triangle square saw oscillate pulse stripes repeat onde",
        desc: "Turns a value into a repeating wave: Sine, Triangle, Square or Saw. Plug a gradient or a UV channel for stripes and rings; Speed makes it move, whole numbers loop perfectly.",
        inputs: [{ n: "x", t: "f", label: "X", def: 0 }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [S("kind", "Wave", [["0", "Sine"], ["1", "Triangle"], ["2", "Square"], ["3", "Saw"]], "0", "Shape of the wave."),
          R("freq", "Frequency", 0, 64, 0.1, 4, "Number of repeats for X going from 0 to 1.", { softMax: 32 }),
          R("phase", "Phase", -1, 1, 0.01, 0, "Slides the wave."),
          R("speed", "Speed", -8, 8, 1, 0, "Cycles per loop of the flipbook. Whole numbers loop seamlessly."),
          R("sharp", "Edge softness", 0.001, 0.5, 0.001, 0.02, "Softness of the square wave edges.", { when: p => p.kind === "2" })],
        code: c => `st_wave(${c.in("x")}, vec4(${c.p("kind")},${c.p("freq")},${c.p("phase")},${c.p("speed")}), ${c.p("sharp")})` }
    };
  });
  const TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  TP.metaballs = () => ({ name: "Liquid blobs (Smooth Union)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "shape", x: 0, y: 0, preview: true, p: { shape: "circle", size: 0.17, soft: 0.22, inner: 0, offX: -0.13, offY: 0.06 } },
      { id: 2, type: "shape", x: 0, y: 300, preview: true, p: { shape: "circle", size: 0.12, soft: 0.22, inner: 0, offX: 0.19, offY: -0.1 } },
      { id: 3, type: "st_smooth", x: 280, y: 140, preview: true, p: { mode: "0", k: 1 } },
      { id: 4, type: "st_hscan", x: 540, y: 140, preview: true, p: { pos: 0.5, con: 0.9 } },
      { id: 5, type: "output", x: 800, y: 140, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 2, fo: "out", to: 3, ti: "b" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.energyRings = () => ({ name: "Energy rings 4×4 (Wave + Glow)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "gradient", x: 0, y: 0, preview: true, p: { kind: "radial" } },
      { id: 2, type: "st_wave", x: 260, y: 0, preview: true, p: { kind: "2", freq: 5, phase: 0, speed: -1, sharp: 0.08 } },
      { id: 3, type: "shape", x: 260, y: 300, preview: true, p: { shape: "circle", size: 0.42, soft: 0.25, inner: 0 } },
      { id: 4, type: "mul", x: 520, y: 120, preview: true, p: {} },
      { id: 5, type: "st_glow", x: 760, y: 120, preview: true, p: { thr: 0.3, radius: 14, amt: 1.6, core: 1 } },
      { id: 6, type: "output", x: 1020, y: 120, preview: true, p: { lo: 0.02, hi: 1.2, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#06102a"], [0.35, "#1e5bff"], [0.7, "#7fe8ff"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 4, ti: "a" }, { from: 3, fo: "out", to: 4, ti: "b" }, { from: 4, fo: "out", to: 5, ti: "x" }, { from: 5, fo: "out", to: 6, ti: "value" }] });
})();

/* ---- block 6 (v37): color inside the graph — Colorize (gradient map) and Color Blend, into the Output's Packed RGBA pin ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
vec3 cz_eval(float x, vec4 P, vec3 c0, vec3 c1, vec3 c2, vec3 c3){ x=clamp(x,0.,1.);
  if(x<=P.x) return c0; if(x<=P.y) return mix(c0,c1,(x-P.x)/max(P.y-P.x,1e-5));
  if(x<=P.z) return mix(c1,c2,(x-P.y)/max(P.z-P.y,1e-5)); if(x<=P.w) return mix(c2,c3,(x-P.z)/max(P.w-P.z,1e-5)); return c3; }
vec4 cz_blend(vec4 b, vec4 t, float m, float o){ float k=clamp(t.a*o,0.,1.);
  if(m<0.5) return vec4(mix(b.rgb,t.rgb,k), k+b.a*(1.-k));
  if(m<1.5) return vec4(b.rgb+t.rgb*k, max(b.a,k));
  if(m<2.5) return vec4(mix(b.rgb,b.rgb*t.rgb,k), b.a);
  return vec4(1.-(1.-b.rgb)*(1.-t.rgb*k), max(b.a,k)); }
`);
  const PRE = { Fire: ["#2a0600", "#c2330a", "#ff9a2a", "#fff3c4"], Ice: ["#06122a", "#1f5fa8", "#7fd3ff", "#f2fbff"], Arcane: ["#12062a", "#5a2bd6", "#c07bff", "#fbeaff"],
    Toxic: ["#061a06", "#2f8a12", "#a6ff3a", "#f4ffd6"], Blood: ["#1a0003", "#6e0010", "#c4102a", "#ff6a6a"], Gold: ["#1e1202", "#8a5a10", "#f2c04a", "#fff6d8"], Gray: ["#000000", "#555555", "#aaaaaa", "#ffffff"] };
  const KEYS = [0, 1, 2, 3];
  const hex = (r, g, b) => "#" + [r, g, b].map(v => Math.round(Math.max(0, Math.min(1, +v || 0)) * 255).toString(16).padStart(2, "0")).join("");
  const unhex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  function rampField({ p, onChange, beginEdit }) {
    const wrap = document.createElement("div"); wrap.style.cssText = "display:grid;gap:7px;padding:4px 14px 10px";
    const bar = document.createElement("div"); bar.className = "ramp-bar"; wrap.appendChild(bar);
    const paint = () => { bar.style.background = "linear-gradient(90deg," + KEYS.map(i => `${hex(p["r" + i], p["g" + i], p["b" + i])} ${(+p["p" + i] * 100).toFixed(1)}%`).join(",") + ")"; };
    KEYS.forEach(i => { const r = document.createElement("div"); r.className = "stop";
      r.innerHTML = `<input type="color" aria-label="Color ${i + 1}"><input type="range" aria-label="Position ${i + 1}" min="0" max="1" step="0.01"><input type="number" aria-label="Position ${i + 1}" min="0" max="1" step="0.01">`;
      const [c, rg, num] = r.querySelectorAll("input"); c.value = hex(p["r" + i], p["g" + i], p["b" + i]); rg.value = num.value = p["p" + i];
      const setPos = v => { v = Math.max(0, Math.min(1, +v || 0)); p["p" + i] = v; rg.value = num.value = v; paint(); onChange(false); };
      c.onfocus = () => beginEdit(); c.oninput = () => { const [R, G, B] = unhex(c.value); p["r" + i] = R; p["g" + i] = G; p["b" + i] = B; paint(); onChange(false); };
      rg.onpointerdown = () => beginEdit(); rg.oninput = () => setPos(rg.value); num.onchange = () => { beginEdit(); setPos(num.value); };
      num.onkeydown = e => e.stopPropagation(); wrap.appendChild(r); });
    const pr = document.createElement("div"); pr.className = "ramp-presets";
    Object.entries(PRE).forEach(([k, cols]) => { const b = document.createElement("button"); b.type = "button"; b.title = k; b.setAttribute("aria-label", k + " colors");
      b.style.background = `linear-gradient(90deg,${cols.join(",")})`;
      b.onclick = () => { beginEdit(); cols.forEach((h, i) => { const [R, G, B] = unhex(h); p["r" + i] = R; p["g" + i] = G; p["b" + i] = B; }); onChange(true); }; pr.appendChild(b); });
    wrap.appendChild(pr); paint(); return wrap;
  }
  AF.colorNodeTypes = Object.assign(AF.colorNodeTypes || {}, { st_colorize: 1, st_cblend: 1 });
  AF.registerTextureNodes(H => {
    const { R, S, C } = H, HIDE = { when: () => false };
    const stops = [];
    PRE.Fire.forEach((h, i) => { const [r, g, b] = unhex(h); stops.push(R("p" + i, "Pos " + i, 0, 1, 0.01, [0, 0.35, 0.7, 1][i], "", HIDE), R("r" + i, "R" + i, 0, 1, 0.001, r, "", HIDE), R("g" + i, "G" + i, 0, 1, 0.001, g, "", HIDE), R("b" + i, "B" + i, 0, 1, 0.001, b, "", HIDE)); });
    const P = c => `vec4(${c.p("p0")},${c.p("p1")},${c.p("p2")},${c.p("p3")})`, CC = (c, i) => `vec3(${c.p("r" + i)},${c.p("g" + i)},${c.p("b" + i)})`;
    const c4in = (c, n) => { const e = c.in(n); return e === "0." ? "vec4(0.)" : e; };
    return {
      st_colorize: { title: "Colorize (Gradient Map)", cat: "blend", kw: "colorize color gradient map ramp tint couleur colorer palette rgb",
        desc: "Colors a grayscale with a 4-color gradient, inside the graph: color each part of the effect differently (a hot core and a cool glow), then merge them with Color Blend and plug the result into Packed RGBA on the Output. The texture is then exported in color (sRGB).",
        inputs: [{ n: "x", t: "f", label: "Value", def: 0 }, { n: "a", t: "f", label: "Alpha", def: 1 }], outputs: [{ n: "out", t: "c4", label: "Color" }],
        params: [{ t: "custom", label: "Colors", tip: "Four colors along the gradient; drag the positions.", render: rampField },
          S("amode", "Alpha", [["value", "From the value"], ["pin", "From the Alpha pin"], ["one", "Opaque"]], "value", "Where the transparency comes from. From the value: dark = transparent, like a mask. Alpha pin: plug your own mask."), ...stops],
        code: c => `vec4(cz_eval(${c.in("x")}, ${P(c)}, ${CC(c, 0)}, ${CC(c, 1)}, ${CC(c, 2)}, ${CC(c, 3)}), clamp(${c.p("amode")}<0.5 ? ${c.in("x")} : ${c.p("amode")}<1.5 ? ${c.in("a")} : 1.,0.,1.))` },
      st_cblend: { title: "Color Blend", cat: "blend", kw: "color blend layer over add screen multiply rgba composite couleur mélange",
        desc: "Layers two colors (from Colorize) like After Effects: Over, Add, Multiply or Screen, with an opacity and an optional mask. Plug the result into Packed RGBA on the Output.",
        inputs: [{ n: "b", t: "c4", label: "Bottom" }, { n: "t", t: "c4", label: "Top" }, { n: "m", t: "f", label: "Mask", def: 1 }], outputs: [{ n: "out", t: "c4", label: "Color" }],
        params: [S("mode", "Mode", [["0", "Over (normal)"], ["1", "Add (glow)"], ["2", "Multiply"], ["3", "Screen"]], "0", "How Top goes on Bottom."),
          R("op", "Opacity", 0, 1, 0.01, 1, "Strength of the top layer.")],
        code: c => `cz_blend(${c4in(c, "b")}, ${c4in(c, "t")}, ${c.p("mode")}, ${c.p("op")}*clamp(${c.in("m")},0.,1.))` }
    };
  });
  const TP = AF.texturePresets = AF.texturePresets || {};
  const st = (cols, pos) => { const o = {}; cols.forEach((h, i) => { const [r, g, b] = unhex(h); Object.assign(o, { ["p" + i]: pos[i], ["r" + i]: r, ["g" + i]: g, ["b" + i]: b }); }); return o; };
  TP.colorOrb = () => ({ name: "Magic orb in color (Colorize + Color Blend)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "shape", x: 0, y: 0, preview: true, p: { shape: "circle", size: 0.3, soft: 0.25, inner: 1.2 } },
      { id: 2, type: "noise", x: 0, y: 300, preview: true, p: { kind: "fbm", freq: 5, oct: 4, evolve: 0, seed: 4 } },
      { id: 3, type: "mul", x: 260, y: 140, preview: true, p: {} },
      { id: 9, type: "remap", x: 260, y: 420, preview: true, p: { lo: 0.02, hi: 0.5 } },
      { id: 4, type: "st_glow", x: 520, y: 300, preview: true, p: { thr: 0.05, radius: 36, amt: 1.6, core: 0 } },
      { id: 5, type: "st_colorize", x: 520, y: 0, preview: true, p: Object.assign({ amode: "value" }, st(["#1a0838", "#7b3cff", "#d6a8ff", "#ffffff"], [0, 0.35, 0.7, 1])) },
      { id: 6, type: "st_colorize", x: 780, y: 300, preview: true, p: Object.assign({ amode: "value" }, st(["#000814", "#0a4bd6", "#36d8ff", "#c8f6ff"], [0, 0.4, 0.8, 1])) },
      { id: 7, type: "st_cblend", x: 1040, y: 140, preview: true, p: { mode: "0", op: 1 } },
      { id: 8, type: "output", x: 1300, y: 140, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", ramp: [[0, "#000000"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 2, fo: "out", to: 3, ti: "b" }, { from: 3, fo: "out", to: 9, ti: "x" }, { from: 9, fo: "out", to: 5, ti: "x" }, { from: 9, fo: "out", to: 4, ti: "x" },
      { from: 4, fo: "glow", to: 6, ti: "x" }, { from: 6, fo: "out", to: 7, ti: "b" }, { from: 5, fo: "out", to: 7, ti: "t" }, { from: 7, fo: "out", to: 8, ti: "rgba" }] });
})();

/* ---- block 7 (v38): 6-way lighting lightmaps for Niagara smoke (Unreal 5) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* 6-way: the density is read as a height; light from each side with a wrapped (soft) Lambert. P = bump, wrap, absorption, 0 */
float sw_f(float d, float w){ return clamp((d+w)/(1.+w),0.,1.); }
vec3 sw_n(sampler2D h, vec2 uv, float bump, float tile){ vec2 e=1.5/vec2(textureSize(h,0)); vec2 g=st_grad(h,uv,e,tile)/(2.*e.x)*bump/512.; return normalize(vec3(-g,1.)); }
vec4 sw_rlta(sampler2D h, vec2 uv, vec4 P, float tile){ vec3 n=sw_n(h,uv,P.x,tile); float a=clamp(fxS(h,uv,tile).r,0.,1.); return vec4(sw_f(n.x,P.y), sw_f(-n.x,P.y), sw_f(n.y,P.y), a); }
vec4 sw_bbfe(sampler2D h, sampler2D em, vec2 uv, vec4 P, float tile){ vec3 n=sw_n(h,uv,P.x,tile); float d=clamp(fxS(h,uv,tile).r,0.,1.);
  return vec4(sw_f(-n.y,P.y), exp(-d*P.z), sw_f(n.z*2.-1.,P.y), clamp(fxS(em,uv,tile).r,0.,1.)); }
`);
  AF.registerTextureNodes(H => {
    const { R, FX_TILE } = H;
    return {
      st_sixway: { title: "6-Way Lightmaps", cat: "out", kw: "6 way six way lighting smoke niagara unreal ue5 lightmap rlt bbf volumetric fumée éclairage",
        desc: "Makes the two lightmap textures of Unreal 5's 6-way lighting for smoke: RLT+A (light from the Right, Left, Top + alpha) and BBF+E (Bottom, Back, Front + emissive). The smoke then reacts to the real lights of your level. Plug each into the Packed RGBA pin of its own Output (two Outputs, named RLTA and BBFE), Mode Grayscale.",
        inputs: [{ n: "x", t: "f", label: "Density" }, { n: "e", t: "f", label: "Emissive", def: 0 }],
        outputs: [{ n: "rlta", t: "c4", label: "RLT + A" }, { n: "bbfe", t: "c4", label: "BBF + E" }],
        params: [R("bump", "Volume", 0, 64, 0.5, 14, "How strongly the density bulges: more = deeper shading between the light directions.", { softMax: 40 }),
          R("wrap", "Softness", 0, 1, 0.01, 0.45, "Wraps the light around the smoke. 0 = hard shading, 1 = very soft."),
          R("absorb", "Back light absorption", 0, 8, 0.05, 2.5, "How dense the smoke is for light coming from behind: thin areas glow when lit from the back."), FX_TILE],
        fx: c => {
          const A = c.input("x"), E = c.input("e"), t = c.p("tile"), P = `vec4(${c.p("bump")},${c.p("wrap")},${c.p("absorb")},0.)`;
          return c.out([A, E], { rlta: `sw_rlta(${c.tx(A)}, vUv, ${P}, ${t})`, bbfe: `sw_bbfe(${c.tx(A)}, ${c.tx(E)}, vUv, ${P}, ${t})` });
        } }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  FP.sixWaySmoke = () => ({ name: "Smoke puff 4×4 · 6-way lightmaps (2 outputs)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 16, quality: 2,
    nodes: [
      { id: 1, type: "particles", x: 0, y: 0, preview: true, p: { mode: "zone", count: 10, areaW: 0.2, areaH: 0.08, offY: -0.3, vx: 0, vy: 0.55, spread: 0.22, grav: 0, s0: 0.12, s1: 0.3, sizeRand: 0.35, soft: 0.14, inner: 0.5, fadeIn: 0, fadeOut: 0.45, wobA: 0.01, wobF: 1, window: 0.04, life: 1, cycles: 1, seed: 7 } },
      { id: 2, type: "panner", x: 0, y: 380, preview: true, p: { sx: 0, sy: -0.5 } },
      { id: 3, type: "noise", x: 240, y: 380, preview: true, p: { kind: "fbm", freq: 4, oct: 4, evolve: 1, seed: 2 } },
      { id: 4, type: "remap", x: 480, y: 380, preview: true, p: { lo: 0.2, hi: 0.85 } },
      { id: 5, type: "mul", x: 700, y: 120, preview: true, p: {} },
      { id: 9, type: "remap", x: 700, y: 420, preview: true, p: { lo: 0, hi: 0.45 } },
      { id: 6, type: "st_sixway", x: 940, y: 120, preview: true, p: { bump: 16, wrap: 0.45, absorb: 2.5 } },
      { id: 7, type: "output", x: 1200, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: GRAY, oname: "RLTA" } },
      { id: 8, type: "output", x: 1200, y: 360, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: GRAY, oname: "BBFE" } }
    ],
    links: [{ from: 2, fo: "out", to: 3, ti: "uv" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 1, fo: "out", to: 5, ti: "a" }, { from: 4, fo: "out", to: 5, ti: "b" },
      { from: 5, fo: "out", to: 9, ti: "x" }, { from: 9, fo: "out", to: 6, ti: "x" }, { from: 6, fo: "rlta", to: 7, ti: "rgba" }, { from: 6, fo: "bbfe", to: 8, ti: "rgba" }] });
})();

/* ---- block 8 (v42): Cracks (radial ground cracks) and Radial Repeat ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* one crack from the origin of p along angle a0: wobbly, tapering. W = thick, taper, wobble (rad), detail ; returns coverage */
float ck_seg(vec2 p, float a0, float len, vec4 W, float seed, float k, float soft){
  float r=length(p); if(r>len+W.x) return 0.;
  float t=clamp(r/max(len,1e-4),0.,1.);
  float aw=a0+W.z*(pnoise(vec3(r*W.w,k*3.17,0.5),vec3(1e4),seed)+0.5*pnoise(vec3(r*W.w*2.7,k*1.3,2.5),vec3(1e4),seed));
  vec2 dir=vec2(cos(aw),sin(aw)); if(dot(p,dir)<0.) return 0.;
  float d=abs(dir.x*p.y-dir.y*p.x), w=max(W.x*pow(max(1.-t,0.),W.y),1e-4);
  return (1.-smoothstep(w*(1.-soft),w+1e-4,d))*step(r,len); }
/* A = count, length, thick, taper ; B = wobble, detail, branches, branch length ; C = crater, seed, soft, growth */
float ck_cracks(vec2 uv, vec4 A, vec4 B, vec4 C){
  vec2 p=uv-0.5; float v=0., n=clamp(floor(A.x+0.5),1.,16.), len=A.y*clamp(C.w,0.,1.);
  vec4 W=vec4(A.z,A.w,B.x,B.y);
  for(int i=0;i<16;i++){ if(float(i)>=n) break;
    vec4 h=hpart(i,C.y,17u); float a0=(float(i)+0.5*h.x)/n*TAU, li=len*(0.65+0.35*h.y);
    v=max(v,ck_seg(p,a0,li,W,C.y,float(i),C.z));
    for(int j=0;j<3;j++){ if(float(j)>=B.z) break;
      vec4 g=hpart(i*3+j,C.y,29u); float rb=li*(0.25+0.5*g.x);
      float aw=a0+W.z*(pnoise(vec3(rb*W.w,float(i)*3.17,0.5),vec3(1e4),C.y)+0.5*pnoise(vec3(rb*W.w*2.7,float(i)*1.3,2.5),vec3(1e4),C.y));
      vec2 o=rb*vec2(cos(aw),sin(aw)); float tb=1.-rb/max(li,1e-4);
      vec4 Wb=vec4(W.x*pow(max(tb,0.),W.y)*0.8,W.y,W.z,W.w);
      v=max(v,ck_seg(p-o,aw+(g.y<0.5?-1.:1.)*(0.35+0.5*g.z),li*B.w*tb,Wb,C.y,float(i*3+j)+40.,C.z)); } }
  if(C.x>0.){ float r=length(p); v=max(v,1.-smoothstep(C.x*(1.-C.z*0.5),C.x+1e-4,r+0.012*pnoise(vec3(atan(p.y,p.x)*3.,0.,0.),vec3(1e4),C.y))); }
  return v; }
vec2 rr_uv(vec2 uv, float n, float rad, float sc){ vec2 p=uv-0.5; float r=length(p), a=atan(p.y,p.x), s=TAU/max(floor(n+0.5),1.);
  float af=mod(a+s*0.5,s)-s*0.5; vec2 q=vec2(r*cos(af),r*sin(af)); return 0.5+vec2(q.y,q.x-rad)/max(sc,1e-3); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      ck_cracks: { title: "Cracks (Ground Impact)", cat: "gen", kw: "cracks crack fracture ground impact break shatter decal split fissure sol impact",
        desc: "Radial cracks from the center, like the ground after an impact: wobbly, tapering lines with side branches and an optional crater. Animate Growth (◇) to make them spread. Great as a decal or an erosion mask.",
        inputs: [{ n: "uv", t: "v", label: "UV" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("count", "Cracks", 1, 16, 1, 7, "Number of main cracks."), R("len", "Length", 0.05, 0.75, 0.005, 0.42, "How far the cracks reach. 0.5 = the edge of the frame."),
          R("thick", "Thickness", 0.001, 0.06, 0.001, 0.012, "Width at the center."), R("taper", "Taper", 0, 3, 0.05, 1, "How quickly the cracks get thinner toward their end."),
          R("wob", "Wobble", 0, 1.5, 0.01, 0.35, "How much the cracks zigzag."), R("det", "Detail", 1, 60, 0.5, 14, "Size of the zigzags: higher = smaller, more jagged steps."),
          R("br", "Branches", 0, 3, 1, 2, "Side branches per crack."), R("blen", "Branch length", 0.05, 1, 0.01, 0.4, "Length of the branches compared with their crack."),
          R("crater", "Crater", 0, 0.25, 0.005, 0.04, "A broken hole in the center. 0 = none."), R("grow", "Growth", 0, 1, 0.01, 1, "How far the cracks have spread: animate it from 0 to 1 for an impact."),
          R("soft", "Edge softness", 0, 1, 0.01, 0.3, "Softens the edges of the lines."), R("seed", "Seed", 0, 99, 1, 3, "Another pattern.")],
        code: c => `ck_cracks(${c.in("uv")}, vec4(${c.p("count")},${c.p("len")},${c.p("thick")},${c.p("taper")}), vec4(${c.p("wob")},${c.p("det")},${c.p("br")},${c.p("blen")}), vec4(${c.p("crater")},${c.p("seed")},${c.p("soft")},${c.p("grow")}))` },
      rr_repeat: { title: "Radial Repeat", cat: "coord", kw: "radial repeat array circular copies around petals shuriken flower magic circle symmetry rotate copies",
        desc: "Repeats whatever is plugged after it around the center, like a circular array: put it before a shape to get petals, blades, a shuriken or the runes of a magic circle. The shape's top points outward.",
        inputs: [{ n: "uv", t: "v", label: "UV" }], outputs: [{ n: "out", t: "v", label: "UV" }],
        params: [R("n", "Copies", 1, 32, 1, 6, "Number of copies around the circle."), R("rad", "Radius", -0.5, 0.5, 0.005, 0.22, "Distance of the copies from the center."),
          R("sc", "Copy scale", 0.1, 4, 0.01, 1, "Size of each copy (1 = unchanged).")],
        code: c => `rr_uv(${c.in("uv")}, ${c.p("n")}, ${c.p("rad")}, ${c.p("sc")})` }
    };
  });
  const TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  TP.groundCracks = () => ({ name: "Ground impact cracks (decal)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "ck_cracks", x: 0, y: 0, preview: true, p: { count: 8, len: 0.44, thick: 0.014, taper: 1, wob: 0.4, det: 14, br: 2, blen: 0.45, crater: 0.06, grow: 1, soft: 0.3, seed: 3 } },
      { id: 2, type: "output", x: 280, y: 0, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  TP.shuriken = () => ({ name: "Petals (Radial Repeat)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "rr_repeat", x: 0, y: 0, preview: true, p: { n: 6, rad: 0.24, sc: 1 } },
      { id: 2, type: "shape", x: 260, y: 0, preview: true, p: { shape: "drop", size: 0.085, soft: 0.006, inner: 0.35, tip: 2.6 } },
      { id: 3, type: "output", x: 520, y: 0, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "uv" }, { from: 2, fo: "out", to: 3, ti: "value" }] });
})();

/* ---- block 9 (v43): ready-to-use VFX examples (distortion, cracks spreading) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const FP = AF.flipbookPresets = AF.flipbookPresets || {}, TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  FP.shockDistort = () => ({ name: "Shockwave distortion 4×4 (normal map)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "ax_arc", x: 0, y: 0, preview: true, p: { start: 90, cw: true, inner: 0.02, outer: 0.08, soft: 0.04, caps: false, in_fill: 1 },
        anim: { inner: { mode: "linear", a: 0.0, b: 0.42, ease: "out" }, outer: { mode: "linear", a: 0.06, b: 0.48, ease: "out" } } },
      { id: 2, type: "time", x: 0, y: 320, preview: true, p: {} },
      { id: 3, type: "oneminus", x: 240, y: 320, preview: true, p: {} },
      { id: 4, type: "mul", x: 300, y: 60, preview: true, p: {} },
      { id: 5, type: "gblur", x: 540, y: 60, preview: true, p: { radius: 3 } },
      { id: 6, type: "output", x: 800, y: 60, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.03, alphaMode: "normal", nstr: 14, ngreen: "dx", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 4, ti: "a" }, { from: 2, fo: "out", to: 3, ti: "x" }, { from: 3, fo: "out", to: 4, ti: "b" }, { from: 4, fo: "out", to: 5, ti: "x" }, { from: 5, fo: "out", to: 6, ti: "value" }] });
  FP.cracksSpread = () => ({ name: "Ground cracks spreading 4×4 (decal)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "ck_cracks", x: 0, y: 0, preview: true, p: { count: 8, len: 0.44, thick: 0.014, taper: 1, wob: 0.4, det: 14, br: 2, blen: 0.45, crater: 0.05, grow: 1, soft: 0.3, seed: 5 },
        anim: { grow: { mode: "linear", a: 0.05, b: 1, ease: "out" } } },
      { id: 2, type: "output", x: 280, y: 0, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#000000"], [0.5, "#ff5a1a"], [1, "#fff1c2"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  TP.heatHaze = () => ({ name: "Heat haze distortion (tileable normal)", cell: 512, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "noise", x: 0, y: 0, preview: true, p: { kind: "fbm", freq: 4, oct: 4, evolve: 0, seed: 11 } },
      { id: 2, type: "output", x: 280, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "normal", nstr: 10, ngreen: "dx", ramp: GRAY } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 10 (v47): Flipbook Sample — read an existing flipbook sheet (EmberGen, Houdini, a stock pack) and replay it ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* A = columns, rows, frames used (0 = all), first frame ; B = plays per loop, blend, has image, hold ; returns the straight RGBA of the frame at uT */
vec4 fbs_cell(sampler2D s, vec2 uv, float i, vec2 g){ i=floor(i+0.5); float c=mod(i,g.x), r=floor(i/g.x);
  vec2 p=(vec2(c, g.y-1.-r)+clamp(uv,0.0005,0.9995))/g; return textureLod(s,p,0.); }
vec4 fbs_sample(sampler2D s, vec2 uv, vec4 A, vec4 B){
  if(B.z<0.5) return vec4(0.); vec2 g=max(floor(A.xy+0.5),1.); float tot=g.x*g.y, n=A.z>0.5 ? min(floor(A.z+0.5),tot) : tot;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) return vec4(0.);
  float fp=uT*n*max(B.x,0.)+A.w, i0, i1, k;
  if(B.w>0.5){ fp=min(fp,n-1.); i0=floor(fp); i1=min(i0+1.,n-1.); } else { fp=mod(fp,n); i0=floor(fp); i1=mod(i0+1.,n); }
  k = B.y>0.5 ? fract(fp) : 0.;
  return mix(fbs_cell(s,uv,i0,g), fbs_cell(s,uv,i1,g), k); }
float fbs_chan(vec4 c, float ch){ if(ch>0.5&&ch<1.5) return c.a; if(ch>1.5&&ch<2.5) return c.r; if(ch>2.5&&ch<3.5) return c.g; if(ch>3.5) return c.b; return dot(c.rgb,vec3(0.2126,0.7152,0.0722))*c.a; }
`);
  AF.registerTextureNodes(H => {
    const { R, S, C, UVIN } = H;
    return {
      fbs_sample: { title: "Flipbook Sample (import a sheet)", cat: "gen", usesImage: true, kw: "flipbook sample import sheet spritesheet subuv embergen houdini retime replay existing atlas planche importer",
        desc: "Reads a flipbook sheet you already have (EmberGen, Houdini, a stock pack) and replays it over the animation: retime it (more or fewer frames, faster or slower), recolor it, add glow or erosion, make motion vectors for it… Set its columns and rows like Sub Image Size in Niagara. Color gives the original RGBA (plug it into Packed RGBA for a color sheet).",
        inputs: [UVIN || { n: "uv", t: "v", label: "UV" }], outputs: [{ n: "out", t: "f", label: "Value" }, { n: "color", t: "c4", label: "Color" }],
        params: [{ t: "file", tip: "Pick the sheet (PNG with alpha, or JPG). It stays inside your project file." },
          R("cols", "Columns", 1, 32, 1, 8, "Number of frames across the sheet (Sub Image Size X)."), R("rows", "Rows", 1, 32, 1, 8, "Number of frames down the sheet (Sub Image Size Y)."),
          R("frames", "Frames used", 0, 1024, 1, 0, "How many frames of the sheet are used (sheets with empty cells at the end). 0 = all.", { softMax: 256 }),
          R("start", "First frame", 0, 1023, 1, 0, "Offset: the frame shown at the start.", { softMax: 255 }),
          R("plays", "Plays per loop", 0, 8, 0.05, 1, "How many times the source sheet plays during your animation. 1 = exactly once (retime to your grid), 2 = twice as fast, 0.5 = half of it."),
          C("blend", "Blend frames", true, "Cross-fades between source frames (smooth retime when your grid has more frames than the source)."),
          C("hold", "Hold last frame", false, "One-shot sources: stop on the last frame instead of looping."),
          S("chan", "Value from", [["lum", "Luminance × alpha"], ["a", "Alpha"], ["r", "Red"], ["g", "Green"], ["b", "Blue"]], "lum", "Which part of the sheet becomes the grayscale Value output.")],
        code: c => { const e = `fbs_sample(uImg${c.id}, ${c.in("uv")}, vec4(${c.p("cols")},${c.p("rows")},${c.p("frames")},${c.p("start")}), vec4(${c.p("plays")},${c.p("blend")},${c.hasImg ? "1." : "0."},${c.p("hold")}))`;
          return { out: `fbs_chan(${e}, ${c.p("chan")})`, color: e }; } }
    };
  });
  AF.colorNodeTypes = Object.assign(AF.colorNodeTypes || {}, { fbs_sample: 1 });   // its Color output is a color sheet, not packed masks
})();

/* ---- block 11 (v49): one-node VFX generators — Stylized Flame, Smoke Puff, Sparkles ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* flame: A = width, height, taper, turbulence ; B = detail (whole number), speed (whole number = seamless loop), softness, seed ; C = base y, sway, 0, 0 */
vec2 vg_flame(vec2 uv, vec4 A, vec4 B, vec4 C){
  float F=max(floor(B.x+0.5),1.), y=(uv.y-C.x)/max(A.y,1e-3), x=uv.x-0.5;
  if(y<-0.3||y>1.4) return vec2(0.);
  float n=fbm(vec3(x*F*2., (uv.y-uT*floor(B.y+0.5))*F, 0.3), vec3(1e4, F, 1e4), 3., B.w);
  float sway=C.y*sin(TAU*(uT+y*0.5))*y; x+=sway+n*A.w*y;
  float r=A.x*pow(clamp(1.-y,0.,1.),A.z)*smoothstep(-0.3,0.15,y), d=abs(x)/max(r,1e-4);
  float body=1.-smoothstep(1.-B.z,1.+1e-3,d+max(n,0.)*A.w*1.5);
  float core=body*(1.-smoothstep(0.,0.9,d))*(1.-smoothstep(0.2,0.95,y));
  return vec2(clamp(body*(0.3+0.4*(1.-y))+core*0.4,0.,1.), core); }
/* smoke puff over the life: A = start size, end size, detail, turbulence ; B = fade start, ease out, seed, swirl ; C = rise, 0, 0, 0 */
float vg_smoke(vec2 uv, vec4 A, vec4 B, vec4 C){
  float t=clamp(uT,0.,1.), e=1.-pow(1.-t,1.+B.y*3.), r=mix(A.x,A.y,e);
  vec2 p=uv-vec2(0.5,0.5+C.x*e); float F=max(A.z,1.);
  vec2 w=vec2(fbm(vec3(p*F,t*B.w+0.1),vec3(1e4),3.,B.z), fbm(vec3(p*F+7.3,t*B.w+0.7),vec3(1e4),3.,B.z));
  float d=length(p+w*A.w*r*1.5)/max(r,1e-4);
  float dens=1.-smoothstep(0.35,1.,d); float det=0.55+0.9*fbm(vec3(p*F*2.+w*1.5,t*0.6),vec3(1e4),4.,B.z+3.);
  float fade=1.-smoothstep(B.x,1.,t);
  return clamp(dens*det*fade,0.,1.); }
/* sparkles: A = count, size, twinkle speed (whole = loops), sharpness ; B = seed, glow, ray length, area */
float vg_sparkles(vec2 uv, vec4 A, vec4 B){
  float v=0., n=clamp(floor(A.x+0.5),1.,64.);
  for(int i=0;i<64;i++){ if(float(i)>=n) break; vec4 h=hpart(i,B.x,53u);
    vec2 c=0.5+(h.xy-0.5)*B.w; float s=A.y*(0.5+h.z), ph=h.w;
    float tw=pow(max(sin(TAU*(uT*floor(A.z+0.5)+ph)),0.),A.w);
    vec2 q=(uv-c)/max(s,1e-4); float ray=exp(-abs(q.y)*8.)*max(1.-abs(q.x)/B.z,0.)+exp(-abs(q.x)*8.)*max(1.-abs(q.y)/B.z,0.);
    float core=exp(-dot(q,q)*6.)+B.y*exp(-dot(q,q)*0.8)*0.4;
    v+=(ray*0.8+core)*tw; }
  return clamp(v,0.,1.5); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      vg_flame: { title: "Stylized Flame", cat: "gen", anim: true, kw: "flame fire candle torch burn stylized toon feu flamme bougie torche",
        desc: "A whole stylized flame in one node: a teardrop body that licks upward with noise, sways, and a bright core (second output). Detail and Speed are whole numbers so the flipbook loops perfectly. Color it on the Output ramp, or split the core with Colorize.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Flame" }, { n: "core", t: "f", label: "Core" }],
        params: [R("w", "Width", 0.02, 0.5, 0.005, 0.16, "Half-width at the base."), R("h", "Height", 0.1, 1.2, 0.01, 0.7, "Height of the flame."),
          R("taper", "Taper", 0.2, 3, 0.05, 0.9, "How fast it narrows toward the tip."), R("turb", "Turbulence", 0, 1, 0.01, 0.35, "How much the noise tears the edges."),
          R("det", "Detail", 1, 12, 1, 4, "Size of the licks (whole number)."), R("speed", "Speed", 0, 8, 1, 2, "How many times the noise rises per loop (whole number)."),
          R("soft", "Softness", 0, 0.9, 0.01, 0.15, "Edge softness. 0 = toon cut."), R("base", "Base", 0, 0.5, 0.005, 0.12, "Height of the base in the frame."),
          R("sway", "Sway", 0, 0.2, 0.005, 0.03, "Gentle left / right sway."), R("seed", "Seed", 0, 99, 1, 1, "Another flame.")],
        code: c => { const e = `vg_flame(vUv, vec4(${c.p("w")},${c.p("h")},${c.p("taper")},${c.p("turb")}), vec4(${c.p("det")},${c.p("speed")},${c.p("soft")},${c.p("seed")}), vec4(${c.p("base")},${c.p("sway")},0.,0.))`;
          return { out: `${e}.x`, core: `${e}.y` }; } },
      vg_smoke: { title: "Smoke Puff", cat: "gen", anim: true, kw: "smoke puff cloud dust poof explosion dissipate fumée nuage poussière",
        desc: "A puff of smoke over the life of the flipbook: it grows (Start → End size), swirls, rises and fades out. Made for One-shot flipbooks: dust hits, poofs, explosion smoke. Plug it into Lighting for volume, or into 6-Way Lightmaps.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("r0", "Start size", 0.01, 0.5, 0.005, 0.12, "Radius at the start."), R("r1", "End size", 0.05, 0.6, 0.005, 0.38, "Radius at the end."),
          R("det", "Detail", 1, 16, 0.5, 4, "Size of the billows."), R("turb", "Turbulence", 0, 1.5, 0.01, 0.5, "How much the outline is torn."),
          R("fade", "Fade from", 0, 1, 0.01, 0.45, "When it starts to vanish (part of the life)."), R("ease", "Burst", 0, 1, 0.01, 0.6, "0 = grows evenly, 1 = fast burst that slows down."),
          R("swirl", "Swirl", 0, 4, 0.05, 1, "How much the noise moves over the life."), R("rise", "Rise", -0.3, 0.5, 0.005, 0.1, "How far it drifts upward."),
          R("seed", "Seed", 0, 99, 1, 2, "Another puff.")],
        code: c => `vg_smoke(vUv, vec4(${c.p("r0")},${c.p("r1")},${c.p("det")},${c.p("turb")}), vec4(${c.p("fade")},${c.p("ease")},${c.p("seed")},${c.p("swirl")}), vec4(${c.p("rise")},0.,0.,0.))` },
      vg_sparkles: { title: "Sparkles", cat: "gen", anim: true, kw: "sparkles glitter twinkle stars glint magic shine paillettes étincelles scintillement",
        desc: "Scattered four-point glints that twinkle over the animation (whole-number speed = seamless loop): magic dust, treasure shine, fairy trails.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Count", 1, 64, 1, 18, "Number of glints."), R("size", "Size", 0.005, 0.2, 0.001, 0.035, "Size of the glints."),
          R("speed", "Twinkle speed", 0, 8, 1, 2, "Twinkles per loop (whole number)."), R("sharp", "Sharpness", 1, 16, 0.5, 4, "Higher = short flashes, lower = soft pulsing."),
          R("rays", "Ray length", 1, 12, 0.1, 5, "Length of the four rays compared with the core."), R("glow", "Glow", 0, 2, 0.01, 0.6, "Soft halo around each glint."),
          R("area", "Area", 0.1, 1, 0.01, 0.8, "Part of the frame they are scattered in."), R("seed", "Seed", 0, 99, 1, 4, "Another layout.")],
        code: c => `vg_sparkles(vUv, vec4(${c.p("n")},${c.p("size")},${c.p("speed")},${c.p("sharp")}), vec4(${c.p("seed")},${c.p("glow")},${c.p("rays")},${c.p("area")}))` }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.torchFlame = () => ({ name: "Torch flame 4×4 (Stylized Flame)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "vg_flame", x: 0, y: 0, preview: true, p: { w: 0.16, h: 0.72, taper: 0.9, turb: 0.35, det: 4, speed: 2, soft: 0.12, base: 0.1, sway: 0.03, seed: 1 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0.05, hi: 0.95, gamma: 1, poster: 3, edge: 0.03, alphaMode: "color", acut: 0.1, ramp: [[0, "#4a0a02"], [0.35, "#d1380c"], [0.7, "#ff9a2a"], [1, "#fff4c8"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.dustPoof = () => ({ name: "Dust poof 4×4 (Smoke Puff + Lighting)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "vg_smoke", x: 0, y: 0, preview: true, p: { r0: 0.1, r1: 0.4, det: 4, turb: 0.55, fade: 0.4, ease: 0.7, swirl: 1, rise: 0.06, seed: 2 } },
      { id: 2, type: "st_light", x: 280, y: 0, preview: true, p: { az: 120, el: 40, bump: 12, mode: "1", amb: 0.25, mask: true } },
      { id: 3, type: "output", x: 560, y: 0, preview: true, p: { lo: 0.02, hi: 0.85, gamma: 1, poster: 0, edge: 0.03, alphaMode: "color", acut: 0, ramp: [[0, "#3b3026"], [0.6, "#9c8a72"], [1, "#efe4d0"]] } },
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "value" }, { from: 1, fo: "out", to: 3, ti: "alpha" }] });
  FP.magicSparkles = () => ({ name: "Magic sparkles 4×4 (loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "vg_sparkles", x: 0, y: 0, preview: true, p: { n: 18, size: 0.035, speed: 2, sharp: 4, rays: 5, glow: 0.6, area: 0.8, seed: 4 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.4, "#6a3cff"], [0.75, "#ffd27a"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 12 (v51): Caustics, Vortex, Fireball ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* caustics: A = scale (whole = tiles), speed (whole = loops), line width, sharpness ; B = warp, seed, layers (1-2), 0 */
float vg_caustics(vec2 uv, vec4 A, vec4 B){
  float S=max(floor(A.x+0.5),1.), sp=floor(A.y+0.5), v=0.;
  for(int l=0;l<2;l++){ if(float(l)>=B.z) break; float fl=float(l), Sl=S;
    vec2 w=vec2(fbm(vec3(uv*Sl*0.75,uT*sp+fl*0.3),vec3(Sl*0.75,Sl*0.75,max(sp,1.)),3.,B.y+fl), fbm(vec3(uv*Sl*0.75+5.2,uT*sp+fl*0.3+0.5),vec3(Sl*0.75,Sl*0.75,max(sp,1.)),3.,B.y+fl+7.));
    vec2 F=voronoi(uv*Sl+w*B.x, vec2(Sl), uT*sp+fl*0.5, B.y+fl*13.);
    float e=1.-smoothstep(0., A.z, F.y-F.x); v+=pow(e,A.w)*(l==0?0.8:0.45); }
  return clamp(v,0.,1.); }
/* vortex: A = arms (whole), twist, speed (whole = loops), arm width ; B = inner, outer, noise, seed ; C = softness, 0,0,0 */
float vg_vortex(vec2 uv, vec4 A, vec4 B, vec4 C){
  vec2 p=uv-0.5; float r=length(p)*2., a=atan(p.y,p.x);
  float arms=max(floor(A.x+0.5),1.), n=fbm(vec3(r*4.-uT*floor(A.z+0.5)*2., a/TAU*arms*2., 0.5), vec3(1e4, arms*2., 1e4), 3., B.w);
  float s=fract((a/TAU)*arms + A.y*log(max(r,1e-3)) + uT*floor(A.z+0.5) + n*B.z);
  float arm=1.-smoothstep(A.w*0.5, A.w*0.5+C.x+1e-3, abs(s-0.5));
  float ring=smoothstep(B.x, B.x+C.x*2.+0.02, r)*(1.-smoothstep(B.y-0.25, B.y, r));
  return clamp(arm*ring*(0.6+0.4*(1.-r)),0.,1.); }
/* fireball over the life: A = start size, end size, detail, turbulence ; B = cool down, fade from, seed, rise ; out: x = heat (for the ramp), y = alpha */
vec2 vg_fireball(vec2 uv, vec4 A, vec4 B){
  float t=clamp(uT,0.,1.), e=1.-pow(1.-t,3.), r=mix(A.x,A.y,e);
  vec2 p=uv-vec2(0.5,0.5+B.w*t); float F=max(A.z,1.);
  float n=fbm(vec3(p*F/max(r*2.,0.05),t*1.5),vec3(1e4),4.,B.z), d=length(p)/max(r,1e-4)+n*A.w*0.8;
  float dens=1.-smoothstep(0.78,1.,d);
  float heat=dens*clamp(1.15-d*0.65+n*0.4,0.,1.)*(1.-smoothstep(0.,B.x,t)*0.85)+dens*0.1;
  float alpha=dens*(1.-smoothstep(B.y,1.,t));
  return vec2(clamp(heat,0.,1.), clamp(alpha,0.,1.)); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      vg_caustics: { title: "Caustics", cat: "gen", anim: true, kw: "caustics water pool light underwater ripple caustiques eau piscine",
        desc: "Underwater light network that tiles and loops (Scale and Speed are whole numbers). Two layers with different sizes give the classic shimmering pattern. Great on water decals, pools, magic floors.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("scale", "Scale", 1, 16, 1, 3, "Number of cells across (whole number, keeps the tiling)."), R("speed", "Speed", 0, 6, 1, 1, "Movement per loop (whole number)."),
          R("width", "Line width", 0.02, 0.8, 0.005, 0.32, "Thickness of the bright lines."), R("sharp", "Sharpness", 0.5, 8, 0.1, 1.8, "Higher = thinner, crisper lines."),
          R("warp", "Warp", 0, 1.5, 0.01, 0.45, "How wobbly the lines are."), R("layers", "Layers", 1, 2, 1, 2, "One or two overlapping networks."), R("seed", "Seed", 0, 99, 1, 3, "Another pattern.")],
        code: c => `vg_caustics(vUv, vec4(${c.p("scale")},${c.p("speed")},${c.p("width")},${c.p("sharp")}), vec4(${c.p("warp")},${c.p("seed")},${c.p("layers")},0.))` },
      vg_vortex: { title: "Vortex (Portal Swirl)", cat: "gen", anim: true, kw: "vortex portal swirl spiral whirlpool black hole tornado tourbillon spirale",
        desc: "Spiral arms that turn around the center and fall in: portals, whirlpools, summoning circles, black holes. Arms and Speed are whole numbers so it loops.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("arms", "Arms", 1, 12, 1, 4, "Number of spiral arms."), R("twist", "Twist", -4, 4, 0.05, 1.2, "How tightly the arms curl. Negative = the other way."),
          R("speed", "Speed", -6, 6, 1, 1, "Turns per loop (whole number)."), R("aw", "Arm width", 0.05, 1, 0.01, 0.45, "Width of each arm."),
          R("soft", "Softness", 0, 0.5, 0.005, 0.12, "Edge softness of the arms and the ring."), R("inner", "Inner hole", 0, 0.8, 0.005, 0.12, "Empty center."),
          R("outer", "Outer edge", 0.3, 1.4, 0.01, 1, "Where it fades out."), R("noise", "Noise", 0, 1, 0.01, 0.25, "Breaks up the arms."), R("seed", "Seed", 0, 99, 1, 1, "Another noise.")],
        code: c => `vg_vortex(vUv, vec4(${c.p("arms")},${c.p("twist")},${c.p("speed")},${c.p("aw")}), vec4(${c.p("inner")},${c.p("outer")},${c.p("noise")},${c.p("seed")}), vec4(${c.p("soft")},0.,0.,0.))` },
      vg_fireball: { title: "Fireball (Explosion)", cat: "gen", anim: true, kw: "fireball explosion blast boom fire burst explosion boule de feu",
        desc: "A one-shot explosion over the life of the flipbook: a burst that swells, cools from hot to dark (Heat, for the Output ramp) and fades (Alpha). Plug Heat in Value and Alpha in Alpha.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Heat" }, { n: "alpha", t: "f", label: "Alpha" }],
        params: [R("r0", "Start size", 0.01, 0.4, 0.005, 0.08, "Radius at the start."), R("r1", "End size", 0.1, 0.6, 0.005, 0.42, "Radius at the end."),
          R("det", "Detail", 1, 12, 0.5, 3, "Size of the billows."), R("turb", "Turbulence", 0, 1.5, 0.01, 0.6, "How torn the outline is."),
          R("cool", "Cool down", 0.1, 1, 0.01, 0.75, "When the fire has turned to smoke (part of the life)."), R("fade", "Fade from", 0, 1, 0.01, 0.55, "When it starts to vanish."),
          R("rise", "Rise", -0.2, 0.4, 0.005, 0.08, "How far it drifts up."), R("seed", "Seed", 0, 99, 1, 5, "Another explosion.")],
        code: c => { const e = `vg_fireball(vUv, vec4(${c.p("r0")},${c.p("r1")},${c.p("det")},${c.p("turb")}), vec4(${c.p("cool")},${c.p("fade")},${c.p("seed")},${c.p("rise")}))`; return { out: `${e}.x`, alpha: `${e}.y` }; } }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.waterCaustics = () => ({ name: "Water caustics 4×4 (loop, tiles)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 15, quality: 2,
    nodes: [
      { id: 1, type: "vg_caustics", x: 0, y: 0, preview: true, p: { scale: 3, speed: 1, width: 0.32, sharp: 1.8, warp: 0.45, layers: 2, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: [[0, "#000000"], [0.5, "#2a8fb0"], [1, "#e8fbff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.portalVortex = () => ({ name: "Portal vortex 4×4 (loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "vg_vortex", x: 0, y: 0, preview: true, p: { arms: 4, twist: 1.2, speed: 1, aw: 0.45, soft: 0.12, inner: 0.12, outer: 1, noise: 0.25, seed: 1 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.45, "#4b1fb0"], [0.8, "#3fe0c8"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.fireballBlast = () => ({ name: "Fireball explosion 4×4 (one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "vg_fireball", x: 0, y: 0, preview: true, p: { r0: 0.08, r1: 0.42, det: 3, turb: 0.6, cool: 0.75, fade: 0.55, rise: 0.08, seed: 5 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 0.9, gamma: 1, poster: 0, edge: 0.03, alphaMode: "color", acut: 0, ramp: [[0, "#1a1512"], [0.25, "#4a2a18"], [0.55, "#e0420e"], [0.8, "#ffb03a"], [1, "#fff6d8"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }, { from: 1, fo: "alpha", to: 2, ti: "alpha" }] });
})();

/* ---- block 13 (v52): Make It Tile (Substance "Make It Tile Patch" style) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* edge weight along one axis: 0 in the middle, 1 at the borders; the border is wobbled by Breakup */
float mit_w(float x, float o, float w, float br, float sd){
  float wob=br*w*0.6*(sin(o*12.566+sd)*0.6+sin(o*31.416+sd*2.3)*0.4);
  return smoothstep(0.5-w+wob, 0.5+wob*0.3, abs(x-0.5)); }
float st_mit(sampler2D s, vec2 uv, vec4 P){
  vec2 u=fract(uv); float w=P.x, br=P.y, sd=P.z;
  float ex=mit_w(u.x,u.y,w,br,sd), ey=mit_w(u.y,u.x,w,br,sd+3.7);
  float a=texture(s,u).r, b=texture(s,fract(u+vec2(0.5,0.))).r, c=texture(s,fract(u+vec2(0.,0.5))).r, d=texture(s,fract(u+vec2(0.5,0.5))).r;
  float cx0=mix(a,b,ex), cx1=mix(c,d,ex);
  return mix(cx0,cx1,ey); }
`);
  AF.registerTextureNodes(H => {
    const { R, FXIN } = H;
    return {
      st_mit: { title: "Make It Tile", cat: "fx", kw: "make it tile seamless tileable wrap offset patch seam raccord répétable sans couture",
        desc: "Turns any texture into a seamless one, like Substance's Make It Tile: the borders are replaced by the middle of the image (shifted by half), blended in with a soft, wobbly seam. Use it on scanned or imported images, or on a graph that is not tileable yet. Check the result with the 2×2 tiled preview.",
        inputs: [FXIN || { n: "x", t: "f", label: "In" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("w", "Blend width", 0.02, 0.5, 0.005, 0.18, "Width of the band near the borders that is replaced. Wider = smoother, but more of the middle repeats."),
          R("br", "Breakup", 0, 1, 0.01, 0.5, "Wobbles the seam so it does not read as a straight line."),
          R("seed", "Seed", 0, 99, 1, 0, "Another wobble.")],
        fx: c => { const A = c.input("x"); return c.out([A], `st_mit(${c.tx(A)}, vUv, vec4(${c.p("w")},${c.p("br")},${c.p("seed")},0.))`); } }
    };
  });
})();
(function () {
  const AF = window.AF; if (!AF || !AF.texturePresets) return;
  AF.texturePresets.makeItTile = () => ({ name: "Make It Tile (seamless from a non-tiling graph)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "gradient", x: 0, y: 0, preview: true, p: { kind: "radial", offX: 0.18, offY: -0.12, scale: 0.8, rot: 0 } },
      { id: 2, type: "noise", x: 0, y: 300, preview: true, p: { kind: "fbm", freq: 5, oct: 5, evolve: 0, seed: 7 } },
      { id: 3, type: "mul", x: 260, y: 120, preview: true, p: {} },
      { id: 4, type: "st_mit", x: 520, y: 120, preview: true, p: { w: 0.2, br: 0.5, seed: 0 } },
      { id: 5, type: "output", x: 780, y: 120, preview: true, p: { lo: 0, hi: 0.8, gamma: 1, poster: 0, edge: 0, alphaMode: "gray", ramp: [[0, "#000000"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 2, fo: "out", to: 3, ti: "b" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
})();

/* ---- block 14 (v53): Beam / Trail strip, Shockwave Ring ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* beam: A = core width, glow width, strands (whole), wobble ; B = scroll speed (whole = loops), detail (whole), end fade, seed ; C = breakup, 0,0,0 */
vec2 vg_beam(vec2 uv, vec4 A, vec4 B, vec4 C){
  float sp=floor(B.x+0.5), D=max(floor(B.y+0.5),1.), y=uv.y-0.5, core=0., glow=0.;
  for(int i=0;i<6;i++){ if(float(i)>=max(A.z,1.)) break; float fi=float(i);
    float off=(fbm(vec3(uv.x*D-uT*sp, fi*3.1, 0.2), vec3(D, 1e4, 1e4), 3., B.w+fi)-0.5)*A.w*2.;
    float d=abs(y-off*(0.3+0.7*fi/max(A.z-1.,1.)));
    core=max(core, 1.-smoothstep(0., A.x*(fi==0.?1.:0.5), d)); glow+=exp(-d*d/max(A.y*A.y,1e-5))*(fi==0.?1.:0.4); }
  float br=fbm(vec3(uv.x*D*2.-uT*sp*2., y*6., 0.7), vec3(D*2., 1e4, 1e4), 4., B.w+9.);
  float m=mix(1., smoothstep(0.25,0.75,br), C.x);
  float ends=smoothstep(0., B.z+1e-4, uv.x)*smoothstep(0., B.z+1e-4, 1.-uv.x);
  return vec2(clamp((core+glow*0.6)*m*ends,0.,1.), clamp(core*ends,0.,1.)); }
/* shockwave ring over the life: A = start radius, end radius, start width, end width ; B = noise, detail, seed, softness ; C = fade from, 0,0,0 ; out x = ring, y = distortion (signed, centered at 0.5) */
vec2 vg_shock(vec2 uv, vec4 A, vec4 B, vec4 C){
  float t=clamp(uT,0.,1.), e=1.-pow(1.-t,2.5), r=mix(A.x,A.y,e), w=mix(A.z,A.w,t);
  vec2 p=uv-0.5; float a=atan(p.y,p.x), d=length(p);
  float n=fbm(vec3(cos(a)*B.y, sin(a)*B.y, t*2.), vec3(1e4), 3., B.z)-0.5;
  float x=(d-r-n*B.x*w*2.)/max(w,1e-4);
  float ring=(1.-smoothstep(1.-B.w-1e-3, 1., abs(x)))*(1.-smoothstep(C.x,1.,t));
  float dist=0.5+0.5*clamp(-x,-1.,1.)*ring;
  return vec2(clamp(ring,0.,1.), dist); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      vg_beam: { title: "Beam / Trail Strip", cat: "gen", anim: true, kw: "beam laser trail ribbon strip electric energy ray tileable rayon laser traînée",
        desc: "A horizontal energy beam that tiles left to right (for ribbon / beam emitters in Niagara): a bright core, a glow, extra wobbly strands and breakup. Speed and Detail are whole numbers so it scrolls in a perfect loop. Second output: the core alone.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Beam" }, { n: "core", t: "f", label: "Core" }],
        params: [R("cw", "Core width", 0.002, 0.2, 0.001, 0.025, "Half-thickness of the bright core."), R("gw", "Glow width", 0.005, 0.4, 0.001, 0.08, "Size of the soft glow."),
          R("strands", "Strands", 1, 6, 1, 3, "Number of wobbly lines."), R("wob", "Wobble", 0, 0.5, 0.005, 0.12, "How far the strands snake up and down."),
          R("speed", "Scroll speed", -8, 8, 1, 2, "Scrolls per loop (whole number)."), R("det", "Detail", 1, 12, 1, 3, "Waves along the strip (whole number keeps the tiling)."),
          R("brk", "Breakup", 0, 1, 0.01, 0.3, "Gaps along the beam."), R("ends", "End fade", 0, 0.5, 0.005, 0, "Fade at the left and right ends. Keep 0 for a tiling ribbon."),
          R("seed", "Seed", 0, 99, 1, 2, "Another beam.")],
        code: c => { const e = `vg_beam(vUv, vec4(${c.p("cw")},${c.p("gw")},${c.p("strands")},${c.p("wob")}), vec4(${c.p("speed")},${c.p("det")},${c.p("ends")},${c.p("seed")}), vec4(${c.p("brk")},0.,0.,0.))`;
          return { out: `${e}.x`, core: `${e}.y` }; } },
      vg_shock: { title: "Shockwave Ring", cat: "gen", anim: true, kw: "shockwave ring wave impact blast pulse distortion onde de choc anneau",
        desc: "A ring that bursts outward over the life (one-shot), gets thinner and fades. The Distortion output is a signed push (0.5 = none) to feed a refraction / UV offset in Unreal.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Ring" }, { n: "dist", t: "f", label: "Distortion" }],
        params: [R("r0", "Start radius", 0, 0.4, 0.005, 0.04, "Radius at the start."), R("r1", "End radius", 0.1, 0.7, 0.005, 0.46, "Radius at the end."),
          R("w0", "Start width", 0.005, 0.3, 0.001, 0.08, "Ring thickness at the start."), R("w1", "End width", 0.001, 0.3, 0.001, 0.01, "Ring thickness at the end."),
          R("noise", "Noise", 0, 1, 0.01, 0.35, "Wobbles the ring."), R("det", "Detail", 1, 16, 0.5, 5, "Number of wobbles around."),
          R("soft", "Softness", 0, 1, 0.01, 0.7, "0 = hard ring, 1 = soft glow."), R("fade", "Fade from", 0, 1, 0.01, 0.5, "When it starts to vanish."),
          R("seed", "Seed", 0, 99, 1, 1, "Another wobble.")],
        code: c => { const e = `vg_shock(vUv, vec4(${c.p("r0")},${c.p("r1")},${c.p("w0")},${c.p("w1")}), vec4(${c.p("noise")},${c.p("det")},${c.p("seed")},${c.p("soft")}), vec4(${c.p("fade")},0.,0.,0.))`;
          return { out: `${e}.x`, dist: `${e}.y` }; } }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.laserBeam = () => ({ name: "Laser beam strip 4×4 (tiles in U, loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "vg_beam", x: 0, y: 0, preview: true, p: { cw: 0.025, gw: 0.08, strands: 3, wob: 0.12, speed: 2, det: 3, brk: 0.3, ends: 0, seed: 2 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: [[0, "#000000"], [0.4, "#1d4fff"], [0.8, "#7fe8ff"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.shockRing = () => ({ name: "Shockwave ring 4×4 (one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "vg_shock", x: 0, y: 0, preview: true, p: { r0: 0.04, r1: 0.46, w0: 0.08, w1: 0.01, noise: 0.35, det: 5, soft: 0.7, fade: 0.5, seed: 1 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.5, "#ff8a3c"], [1, "#fff2d6"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 15 (v54): Flood Fill to Random Grayscale, Ambient Occlusion (from height) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* flood fill: every island of the mask takes the id (pixel coords) of its first pixel; propagation only walks through the mask */
vec4 ff_init(sampler2D s, vec2 uv, float thr){ ivec2 sz=textureSize(s,0); float m=texture(s,uv).r;
  vec2 px=floor(uv*vec2(sz)); return m>thr ? vec4(px,1.,0.) : vec4(-1.,-1.,0.,0.); }
vec4 ff_step(sampler2D s, vec2 uv, float tile){ ivec2 sz=textureSize(s,0); ivec2 p=ivec2(uv*vec2(sz)); vec4 c=texelFetch(s,p,0);
  if(c.b<0.5) return c; vec2 best=c.xy; int st=int(uArg.x+0.5);
  for(int d=0;d<4;d++){ ivec2 dir = d==0?ivec2(1,0):d==1?ivec2(-1,0):d==2?ivec2(0,1):ivec2(0,-1);
    for(int k=1;k<=16;k++){ if(k>st) break; ivec2 q=p+dir*k;
      if(tile>0.5) q=(q%sz+sz)%sz; else if(q.x<0||q.y<0||q.x>=sz.x||q.y>=sz.y) break;
      vec4 o=texelFetch(s,q,0); if(o.b<0.5) break;
      if(o.y<best.y||(o.y==best.y&&o.x<best.x)) best=o.xy; } }
  return vec4(best,1.,0.); }
float ff_out(sampler2D s, vec2 uv, vec4 P){ ivec2 sz=textureSize(s,0); vec4 c=texelFetch(s,ivec2(uv*vec2(sz)),0);
  if(c.b<0.5) return 0.; float h=fract(sin(dot(c.xy,vec2(12.9898,78.233))+P.z*17.13)*43758.5453);
  return mix(P.x,P.y,h); }
/* ambient occlusion from a height map: A = radius (uv), depth, strength, samples */
float st_ao(sampler2D s, vec2 uv, vec4 A, float tile){
  float h0=fxS(s,uv,tile).r, occ=0., n=0.; int N=int(A.w);
  for(int i=0;i<24;i++){ if(i>=N) break; float a=(float(i)+0.5)/float(N)*6.2831853;
    vec2 d=vec2(cos(a),sin(a));
    for(int j=1;j<=4;j++){ float r=A.x*float(j)/4.; float hs=fxS(s,uv+d*r,tile).r;
      occ+=clamp((hs-h0)*A.y/(float(j)/4.),0.,1.)*(1.-float(j-1)*0.15); n+=1.; } }
  return clamp(1.-occ/max(n,1.)*A.z*2.,0.,1.); }
`);
  AF.registerTextureNodes(H => {
    const { R, C, FXIN, FX_TILE } = H;
    return {
      st_flood: { title: "Flood Fill to Random Grayscale", cat: "fx", kw: "flood fill random grayscale island cell id per shape cracks tiles substance remplissage aléatoire",
        desc: "Gives every separate island of a mask its own random gray, like Substance's Flood Fill → Random Grayscale. Feed it the cells between cracks, tiles, stones or splashes, then use the result to vary height, color or timing per piece. Islands are pieces of the mask (above Threshold) that touch each other.",
        inputs: [FXIN || { n: "x", t: "f", label: "In" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("thr", "Threshold", 0.01, 0.99, 0.01, 0.5, "What counts as inside an island."),
          R("size", "Max island size", 16, 1024, 1, 160, "The biggest island, in pixels of a 512 px frame. Bigger = slower. If a big island shows several grays, raise it.", { softMax: 512 }),
          R("lo", "Min", 0, 1, 0.01, 0.1, "Darkest random value."), R("hi", "Max", 0, 1, 0.01, 1, "Brightest random value."),
          R("seed", "Seed", 0, 99, 1, 0, "Another random draw."), FX_TILE],
        fx: c => {
          const A = c.input("x"), sz = R => Math.min(R.base, 1024);
          const I = c.stage([A], `outC = ff_init(${c.tx(A)}, vUv, ${c.p("thr")});`, { size: sz, fmt: "float" });
          const J = c.stage([I], `outC = ff_step(${c.tx(I)}, vUv, ${c.p("tile")});`, { size: sz, fmt: "float", iters: R => {
            const px = Math.max(16, (+c.val("size") || 160) / 512 * sz(R)), rounds = Math.min(40, Math.ceil(px * 1.5 / 31) + 1), out = [];
            for (let r = 0; r < rounds; r++) for (const s of [16, 8, 4, 2, 1]) out.push([s, 0, 0, 0]); return out; } });
          return c.out([J], `ff_out(${c.tx(J)}, vUv, vec4(${c.p("lo")},${c.p("hi")},${c.p("seed")},0.))`);
        } },
      st_ao: { title: "Ambient Occlusion", cat: "fx", kw: "ambient occlusion ao cavity height shadow crevice occlusion ambiante creux",
        desc: "Darkens the creases and the foot of every bump of a height map, like a baked AO. Multiply it on your color, or pack it in a channel of an ORM texture.",
        inputs: [FXIN || { n: "x", t: "f", label: "Height" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("radius", "Radius", 1, 128, 0.5, 16, "How far it looks for higher ground, in pixels of a 512 px frame.", { softMax: 64 }),
          R("depth", "Height depth", 0.1, 20, 0.1, 4, "How tall the height map is. Higher = deeper shadows."),
          R("amt", "Strength", 0, 2, 0.01, 1, "Darkness of the occlusion."),
          R("n", "Samples", 4, 24, 1, 12, "Directions tested. More = smoother."), FX_TILE],
        fx: c => { const A = c.input("x");
          return c.out([A], `st_ao(${c.tx(A)}, vUv, vec4(${c.p("radius")}/512., ${c.p("depth")}, ${c.p("amt")}, ${c.p("n")}), ${c.p("tile")})`); } }
    };
  });
  const TP = AF.texturePresets = AF.texturePresets || {};
  TP.floodStones = () => ({ name: "Stones: Flood Fill (random gray per stone) × AO", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "ax_cells", x: -280, y: 0, preview: true, p: { kind: "edge", freq: 6, jit: 1 } },
      { id: 7, type: "smooth", x: 0, y: 0, preview: true, p: { edge: 0.12, soft: 0.01 } },
      { id: 2, type: "st_flood", x: 280, y: 0, preview: true, p: { thr: 0.5, size: 200, lo: 0.25, hi: 1, seed: 0, tile: true } },
      { id: 3, type: "st_ao", x: 280, y: 320, preview: true, p: { radius: 24, depth: 1.2, amt: 0.9, n: 12, tile: true } },
      { id: 4, type: "mul", x: 820, y: 0, preview: true, p: {} },
      { id: 5, type: "output", x: 1080, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "gray", ramp: [[0, "#000000"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 7, ti: "x" }, { from: 7, fo: "out", to: 2, ti: "x" }, { from: 1, fo: "out", to: 3, ti: "x" }, { from: 2, fo: "out", to: 4, ti: "a" }, { from: 3, fo: "out", to: 4, ti: "b" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
})();

/* ---- block 16 (v56): Magic Circle, Embers, Rising Aura ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
float mc_ring(float r, float R, float w){ return 1.-smoothstep(w*0.5, w*0.5+0.004, abs(r-R)); }
/* magic circle: A = rings, glyphs, spin (whole = loops), line width ; B = seed, star points, inner radius, glyph size */
float vg_magic(vec2 uv, vec4 A, vec4 B){
  vec2 p=(uv-0.5)*2.; float r=length(p), a=atan(p.y,p.x), w=A.w, v=0.;
  float sp=floor(A.z+0.5)*TAU*uT;
  v=max(v, mc_ring(r,0.92,w*1.6)); v=max(v, mc_ring(r,0.8,w));
  float nr=max(floor(A.x+0.5),0.);
  for(int i=0;i<4;i++){ if(float(i)>=nr) break; v=max(v, mc_ring(r, B.z+ (0.62-B.z)*float(i)/max(nr-1.,1.), w)); }
  /* glyph band between 0.8 and 0.92, turning */
  float G=max(floor(A.y+0.5),3.), ag=a+sp/G, cell=floor(ag/TAU*G), fa=fract(ag/TAU*G)-0.5;
  vec4 h=hpart(int(mod(cell,G)), B.x, 71u); vec2 q=vec2(fa*TAU/G*0.86, r-0.86)/max(B.w,1e-3);
  float g=0.;
  if(h.x<0.33) g=1.-smoothstep(0.08,0.12,abs(q.x))*1.; else if(h.x<0.66) g=mc_ring(length(q),0.32,0.12); else g=1.-smoothstep(0.05,0.1,min(abs(q.x-q.y*0.6),abs(q.x+q.y*0.6)));
  g*=step(abs(q.y),0.45)*step(abs(q.x),0.45);
  v=max(v, g*step(abs(r-0.86),0.06));
  /* star polygon, turning the other way */
  float n=max(floor(B.y+0.5),3.), as=a-sp/n*0.5, k=TAU/n;
  float sd=1e9; for(int i=0;i<12;i++){ if(float(i)>=n) break; float a0=float(i)*k+as*0., a1=a0+k*floor((n-1.)/2.);
    vec2 P0=0.8*vec2(cos(a0-sp/n*0.5),sin(a0-sp/n*0.5)), P1=0.8*vec2(cos(a1-sp/n*0.5),sin(a1-sp/n*0.5));
    vec2 pa=p-P0, ba=P1-P0; float t=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); sd=min(sd,length(pa-ba*t)); }
  v=max(v, 1.-smoothstep(w*0.5, w*0.5+0.004, sd));
  return clamp(v,0.,1.); }
/* embers rising: A = count, size, rise (whole = loops), drift ; B = seed, flicker, spread, fade height */
float vg_embers(vec2 uv, vec4 A, vec4 B){
  float v=0., n=clamp(floor(A.x+0.5),1.,96.), rs=max(floor(A.z+0.5),1.);
  for(int i=0;i<96;i++){ if(float(i)>=n) break; vec4 h=hpart(i,B.x,37u);
    float t=fract(uT*max(floor(rs*(0.5+h.w)+0.5),1.)+h.y);
    float y=t*1.1-0.05, x=0.5+(h.x-0.5)*B.z+sin(t*TAU*(1.+h.z*2.)+h.w*TAU)*A.w*0.1;
    float s=A.y*(0.5+h.z)*(1.-t*0.6);
    float fl=1.-B.y*0.5*(1.+sin(TAU*(uT*7.+h.w*13.)));
    float fade=(1.-smoothstep(B.w*0.6,B.w,y))*smoothstep(0.,0.08,t);
    vec2 d=(uv-vec2(x,y))/max(s,1e-4); d.y*=0.7;
    v+=(exp(-dot(d,d)*3.)*1.4+exp(-dot(d,d)*0.6)*0.25)*fl*fade; }
  return clamp(v,0.,1.5); }
/* rising aura: A = streak count (whole), width, speed (whole = loops), height ; B = seed, base glow, softness, 0 */
float vg_aura(vec2 uv, vec4 A, vec4 B){
  float N=max(floor(A.x+0.5),1.), x=uv.x*N, id=floor(x), fx=fract(x)-0.5, v=0.;
  for(int k=-1;k<=1;k++){ float c=id+float(k); vec4 h=hpart(int(mod(c,N)+N), B.x, 19u);
    float lx=fx-float(k)-(h.x-0.5)*0.6, ww=A.y*(0.5+h.y)*N*0.5;
    float y=fract(uv.y/max(A.w,0.05)*0.5 - uT*floor(A.z+0.5)*(h.z>0.5?2.:1.) + h.w);
    float s=smoothstep(0.,0.15,y)*(1.-smoothstep(0.2,0.55,y))*(0.5+0.5*h.y);
    v=max(v, (1.-smoothstep(ww*(1.-B.z), ww+1e-3, abs(lx)))*s); }
  float hmask=1.-smoothstep(A.w*0.5, A.w, uv.y);
  float base=B.y*exp(-uv.y*uv.y*40.)*(1.-smoothstep(0.35,0.5,abs(uv.x-0.5)));
  return clamp(v*hmask+base,0.,1.); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      vg_magic: { title: "Magic Circle", cat: "gen", anim: true, kw: "magic circle rune glyph summoning seal pentagram sigil cercle magique runes invocation",
        desc: "A summoning circle in one node: outer rings, a band of glyphs that turns, inner rings and a star polygon that turns the other way. Spin is a whole number so it loops. Great as a ground decal or behind a spell.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("rings", "Inner rings", 0, 4, 1, 2, "Extra rings inside the star."), R("glyphs", "Glyphs", 3, 48, 1, 18, "Number of glyphs in the band."),
          R("spin", "Spin", -4, 4, 1, 1, "Turns per loop (whole number). 0 = still."), R("w", "Line width", 0.002, 0.06, 0.001, 0.012, "Thickness of every line."),
          R("star", "Star points", 3, 12, 1, 6, "Points of the star polygon."), R("inner", "Inner radius", 0.05, 0.6, 0.005, 0.2, "Radius of the smallest inner ring."),
          R("gs", "Glyph size", 0.02, 0.2, 0.001, 0.06, "Size of the glyphs."), R("seed", "Seed", 0, 99, 1, 3, "Other glyphs.")],
        code: c => `vg_magic(vUv, vec4(${c.p("rings")},${c.p("glyphs")},${c.p("spin")},${c.p("w")}), vec4(${c.p("seed")},${c.p("star")},${c.p("inner")},${c.p("gs")}))` },
      vg_embers: { title: "Embers (rising)", cat: "gen", anim: true, kw: "embers sparks rising fire cinders ash float braises étincelles cendres",
        desc: "Glowing embers that float up, sway, flicker and fade near the top: the bed of a campfire, burning ground, ash in the air. Rise is a whole number so it loops.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Count", 1, 96, 1, 30, "Number of embers."), R("size", "Size", 0.003, 0.08, 0.001, 0.028, "Size of the embers."),
          R("rise", "Rise speed", 1, 6, 1, 1, "Trips up per loop (whole number)."), R("drift", "Sway", 0, 1, 0.01, 0.35, "Side to side wobble."),
          R("spread", "Spread", 0.05, 1, 0.01, 0.6, "Width of the area they rise from."), R("flick", "Flicker", 0, 1, 0.01, 0.5, "Brightness flicker."),
          R("fade", "Fade height", 0.2, 1.2, 0.01, 0.9, "Height where they burn out."), R("seed", "Seed", 0, 99, 1, 1, "Another layout.")],
        code: c => `vg_embers(vUv, vec4(${c.p("n")},${c.p("size")},${c.p("rise")},${c.p("drift")}), vec4(${c.p("seed")},${c.p("flick")},${c.p("spread")},${c.p("fade")}))` },
      vg_aura: { title: "Rising Aura", cat: "gen", anim: true, kw: "aura rising heal buff power up streaks light pillar soin aura montée",
        desc: "Vertical streaks of light that rise from the bottom and fade, with a glow at the base: heal, buff, power-up, level-up. Wrap it on a cylinder mesh or use it as a sprite. Speed is a whole number so it loops.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Streaks", 1, 32, 1, 10, "Number of columns of streaks across."), R("w", "Width", 0.01, 0.5, 0.005, 0.05, "Width of the streaks."),
          R("speed", "Speed", 1, 6, 1, 1, "Rises per loop (whole number)."), R("h", "Height", 0.2, 1.2, 0.01, 0.9, "How high they go."),
          R("soft", "Softness", 0, 1, 0.01, 0.6, "Edge softness of the streaks."), R("base", "Base glow", 0, 1.5, 0.01, 0.6, "Glow along the bottom."),
          R("seed", "Seed", 0, 99, 1, 2, "Another layout.")],
        code: c => `vg_aura(vUv, vec4(${c.p("n")},${c.p("w")},${c.p("speed")},${c.p("h")}), vec4(${c.p("seed")},${c.p("base")},${c.p("soft")},0.))` }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  const out = (ramp, extra) => Object.assign({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp }, extra || {});
  FP.magicCircle = () => ({ name: "Magic circle 4×4 (loop, decal)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [{ id: 1, type: "vg_magic", x: 0, y: 0, preview: true, p: { rings: 2, glyphs: 18, spin: 1, w: 0.012, star: 6, inner: 0.2, gs: 0.06, seed: 3 } },
      { id: 2, type: "st_glow", x: 280, y: 0, preview: true, p: { thr: 0.2, radius: 10, amt: 1.2, core: 1 } },
      { id: 3, type: "output", x: 560, y: 0, preview: true, p: out([[0, "#000000"], [0.4, "#ff6a1a"], [0.8, "#ffd36b"], [1, "#ffffff"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "value" }] });
  FP.campEmbers = () => ({ name: "Embers rising 4×4 (loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [{ id: 1, type: "vg_embers", x: 0, y: 0, preview: true, p: { n: 30, size: 0.028, rise: 1, drift: 0.35, spread: 0.6, flick: 0.5, fade: 0.9, seed: 1 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: out([[0, "#000000"], [0.4, "#c2300a"], [0.8, "#ffae3d"], [1, "#fff3c8"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.healAura = () => ({ name: "Heal aura 4×4 (loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [{ id: 1, type: "vg_aura", x: 0, y: 0, preview: true, p: { n: 10, w: 0.05, speed: 1, h: 0.9, soft: 0.6, base: 0.6, seed: 2 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: out([[0, "#000000"], [0.45, "#1f9e5a"], [0.85, "#9dffb8"], [1, "#ffffff"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 17 (v57): Dissolve (burn edge) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* dissolve: A = progress, edge width, softness, noise scale ; B = direction (0 none, 1 up, 2 down, 3 out, 4 in), direction weight, seed, use map (0/1) ; m = map value */
vec2 vg_dissolve(vec2 uv, float x, float m, vec4 A, vec4 B){
  float n = B.w>0.5 ? m : clamp(fbm(vec3(uv*A.w, 0.5), vec3(A.w, A.w, 1e4), 5., B.z)*2.2+0.5, 0., 1.);
  int dm=int(B.x+0.5); float dt = dm==1 ? uv.y : dm==2 ? 1.-uv.y : dm==3 ? 1.-clamp(length(uv-0.5)*1.41,0.,1.) : dm==4 ? clamp(length(uv-0.5)*1.41,0.,1.) : n;
  float d = mix(n, dt, dm==0 ? 0. : B.y);
  float th = A.x*(1.+A.y+A.z*2.)-A.y-A.z;
  float vis = smoothstep(th-A.z, th+A.z+1e-4, d);
  float edge = vis*(1.-smoothstep(th+A.z, th+A.z+A.y+1e-4, d));
  return vec2(x*vis, x*edge); }
`);
  AF.registerTextureNodes(H => {
    const { R, S } = H;
    return {
      vg_dissolve: { title: "Dissolve (Burn Edge)", cat: "fx", anim: true, kw: "dissolve burn edge disintegrate fade erode paper ash vanish dissoudre brûler désintégrer",
        desc: "Eats a mask away with noise, with a glowing burning edge on a second output: disintegration, burning paper, teleport, a spell fading out. Progress follows the life of the flipbook (animate it with ◆ or keep Over the life). Plug your own noise in Map to control the pattern.",
        inputs: [{ n: "x", t: "f", label: "Mask", def: 1 }, { n: "map", t: "f", label: "Map (optional)" }],
        outputs: [{ n: "out", t: "f", label: "Mask" }, { n: "edge", t: "f", label: "Edge" }],
        params: [S("mode", "Progress", [["life", "Over the life"], ["manual", "Manual"]], "life", "Over the life: 0 at the first frame, fully gone at the last. Manual: use the Amount slider (animate it with ◆)."),
          R("amt", "Amount", 0, 1, 0.005, 0.5, "How much is eaten away (Manual)."),
          R("edge", "Edge width", 0, 0.3, 0.002, 0.06, "Width of the burning edge."), R("soft", "Softness", 0, 0.2, 0.002, 0.01, "Soft cut. 0 = crisp."),
          R("scale", "Noise scale", 1, 32, 1, 5, "Size of the noise (whole number keeps it tileable)."),
          S("dir", "Direction", [["0", "None (noise only)"], ["1", "Bottom → top"], ["2", "Top → bottom"], ["3", "Outside → in"], ["4", "Center → out"]], "0", "Makes it eat from one side."),
          R("dw", "Direction weight", 0, 1, 0.01, 0.6, "How much the direction wins over the noise."), R("seed", "Seed", 0, 99, 1, 4, "Another noise.")],
        code: c => {
          const map = c.in("map"), useMap = map !== "0.";
          const prog = `(${c.p("mode")}<0.5?clamp(uT,0.,1.):${c.p("amt")})`;
          const e = `vg_dissolve(vUv, ${c.in("x")}, ${useMap ? map : "0."}, vec4(${prog},${c.p("edge")},${c.p("soft")},${c.p("scale")}), vec4(${c.p("dir")},${c.p("dw")},${c.p("seed")},${useMap ? "1." : "0."}))`;
          return { out: `${e}.x`, edge: `${e}.y` };
        } }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.burnAway = () => ({ name: "Burn away 4×4 (Dissolve, one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "shape", x: 0, y: 0, preview: true, p: { shape: "circle", size: 0.4, soft: 0.02, inner: 0 } },
      { id: 2, type: "vg_dissolve", x: 260, y: 0, preview: true, p: { mode: "life", amt: 0.5, edge: 0.07, soft: 0.01, scale: 5, dir: "1", dw: 0.45, seed: 4 } },
      { id: 3, type: "st_glow", x: 520, y: 160, preview: true, p: { thr: 0.1, radius: 8, amt: 1.4, core: 1 } },
      { id: 4, type: "add", x: 780, y: 0, preview: true, p: {} },
      { id: 5, type: "mul", x: 520, y: -120, preview: true, p: {} },
      { id: 7, type: "constant", x: 260, y: -200, preview: false, p: { value: 0.3 } },
      { id: 6, type: "output", x: 1040, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.2, "#3a2a26"], [0.35, "#6b5a50"], [0.6, "#ff5a10"], [0.85, "#ffc14a"], [1, "#fff6dc"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 5, ti: "a" }, { from: 7, fo: "out", to: 5, ti: "b" }, { from: 2, fo: "edge", to: 3, ti: "x" }, { from: 5, fo: "out", to: 4, ti: "a" }, { from: 3, fo: "out", to: 4, ti: "b" }, { from: 4, fo: "out", to: 6, ti: "value" }] });
})();

/* ---- block 18 (v60): Slash Arc, Rain / Snow, Bubbles ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* slash arc over the life: A = radius, thickness, arc length (deg), start angle (deg) ; B = streaks, streak detail, fade tail, seed ; C = sweep end (part of life), 0,0,0 */
vec2 vg_slash(vec2 uv, vec4 A, vec4 B, vec4 C){
  float t=clamp(uT,0.,1.); vec2 p=uv-0.5; float r=length(p)*2., a=atan(p.y,p.x);
  float span=radians(A.z), a0=radians(A.w), sw=clamp(t/max(C.x,0.05),0.,1.); sw=1.-pow(1.-sw,3.);
  float rel=mod(a-a0+TAU*4.,TAU)/max(span,1e-3);          /* 0 at the start of the arc, 1 at the end */
  float head=sw, tail=max(sw-B.z,0.)+smoothstep(C.x,1.,t)*(1.+B.z);
  float along=clamp((rel-tail)/max(head-tail,1e-3),0.,1.);
  float inArc=step(tail,rel)*step(rel,head)*step(rel,1.);
  float th=A.y*pow(along,0.7)*(1.-smoothstep(0.85,1.,along)*0.6);   /* thin tail, thick near the head */
  float d=abs(r-A.x)/max(th,1e-4);
  float body=(1.-smoothstep(0.6,1.,d))*inArc;
  float st=fbm(vec3(rel*B.y*4., r*B.x*3., 0.3), vec3(1e4), 3., B.w)*2.+0.5;
  float v=body*mix(1., clamp(st,0.,1.), 0.35)*(0.55+0.45*along)*1.15;
  float core=(1.-smoothstep(0.,0.35,d))*inArc*along;
  return vec2(clamp(v,0.,1.), clamp(core,0.,1.)); }
/* rain / snow falling: A = count, size, speed (whole = loops), wind ; B = seed, stretch (rain=long), twinkle, depth layers */
float vg_fall(vec2 uv, vec4 A, vec4 B){
  float v=0., n=clamp(floor(A.x+0.5),1.,128.), sp=max(floor(A.z+0.5),1.);
  for(int i=0;i<128;i++){ if(float(i)>=n) break; vec4 h=hpart(i,B.x,91u);
    float layer=floor(h.w*max(B.w,1.))/max(B.w,1.); float sc=1.-layer*0.6;
    float y=fract(h.y-uT*sp*(layer<0.5?1.:1.)); float x=fract(h.x+A.w*(1.-y)*0.3+0.02*sin(TAU*(uT*sp+h.z))*(1.-B.y));
    vec2 d=uv-vec2(x,y); d=d-floor(d+0.5);
    d.y/=1.+B.y*20.*sc; float s=A.y*sc;
    float k=exp(-dot(d,d)/(s*s)*2.); v+=k*(0.4+0.6*sc)*(1.-B.z*0.5*(1.+sin(TAU*(uT*3.+h.z*7.)))); }
  return clamp(v,0.,1.); }
/* bubbles rising: A = count, size, speed (whole), wobble ; B = seed, rim, highlight, spread */
float vg_bubbles(vec2 uv, vec4 A, vec4 B){
  float v=0., n=clamp(floor(A.x+0.5),1.,64.), sp=max(floor(A.z+0.5),1.);
  for(int i=0;i<64;i++){ if(float(i)>=n) break; vec4 h=hpart(i,B.x,47u);
    float t=fract(uT*sp+h.y), y=t*1.15-0.08, x=0.5+(h.x-0.5)*B.w+sin(TAU*(t*2.+h.z))*A.w*0.05;
    float s=A.y*(0.5+h.z)*(0.7+0.3*t); vec2 d=(uv-vec2(x,y))/max(s,1e-4); float r=length(d);
    float rim=smoothstep(1.-B.y,1.,r)*(1.-smoothstep(1.,1.06,r));
    float hl=exp(-dot(d-vec2(-0.35,0.35),d-vec2(-0.35,0.35))*30.)*B.z;
    float fade=smoothstep(0.,0.1,t)*(1.-smoothstep(0.85,1.,t));
    v=max(v,(rim+hl+0.08*(1.-step(1.,r)))*fade); }
  return clamp(v,0.,1.); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      vg_slash: { title: "Slash Arc", cat: "gen", anim: true, kw: "slash arc swoosh sword swing melee trail cut crescent coup d'épée arc",
        desc: "A sword swing in one node: an arc that sweeps in fast, thick at the head and thin at the tail, with streaks, then fades. One-shot. The Core output is the bright edge only, for an extra additive layer.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Slash" }, { n: "core", t: "f", label: "Core" }],
        params: [R("rad", "Radius", 0.2, 0.95, 0.005, 0.7, "Radius of the arc."), R("th", "Thickness", 0.01, 0.4, 0.002, 0.2, "Thickness near the head."),
          R("arc", "Arc length°", 30, 360, 1, 200, "How far it sweeps around."), R("start", "Start angle°", -180, 180, 1, 160, "Where the swing starts (0 = right, 90 = top)."),
          R("sweep", "Sweep time", 0.05, 0.9, 0.01, 0.35, "Part of the life the swing takes. The rest fades out."),
          R("tail", "Tail length", 0.1, 1, 0.01, 0.8, "Length of the trail behind the head."),
          R("streaks", "Streaks", 0, 8, 0.1, 2, "Lines along the swing."), R("sdet", "Streak detail", 1, 12, 0.5, 4, "Number of streaks along the arc."), R("seed", "Seed", 0, 99, 1, 3, "Another pattern.")],
        code: c => { const e = `vg_slash(vUv, vec4(${c.p("rad")},${c.p("th")},${c.p("arc")},${c.p("start")}), vec4(${c.p("streaks")},${c.p("sdet")},${c.p("tail")},${c.p("seed")}), vec4(${c.p("sweep")},0.,0.,0.))`;
          return { out: `${e}.x`, core: `${e}.y` }; } },
      vg_fall: { title: "Rain / Snow", cat: "gen", anim: true, kw: "rain snow falling weather drops flakes storm pluie neige chute",
        desc: "Falling rain streaks or snow flakes that tile and loop (Speed is a whole number). Stretch 1 = rain, 0 = snow. Depth layers make far drops smaller and slower-looking.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Count", 1, 128, 1, 60, "Number of drops or flakes."), R("size", "Size", 0.001, 0.05, 0.0005, 0.006, "Size of each."),
          R("speed", "Speed", 1, 8, 1, 2, "Falls per loop (whole number)."), R("wind", "Wind", -1, 1, 0.01, 0.15, "Slant."),
          R("stretch", "Stretch", 0, 1, 0.01, 1, "1 = long rain streaks, 0 = round snow flakes."), R("tw", "Twinkle", 0, 1, 0.01, 0, "Brightness flicker (snow sparkle)."),
          R("layers", "Depth layers", 1, 4, 1, 3, "Near and far drops."), R("seed", "Seed", 0, 99, 1, 1, "Another layout.")],
        code: c => `vg_fall(vUv, vec4(${c.p("n")},${c.p("size")},${c.p("speed")},${c.p("wind")}), vec4(${c.p("seed")},${c.p("stretch")},${c.p("tw")},${c.p("layers")}))` },
      vg_bubbles: { title: "Bubbles (rising)", cat: "gen", anim: true, kw: "bubbles rising underwater foam soap poison potion bulles mousse",
        desc: "Hollow bubbles with a bright rim and a highlight that rise and wobble: underwater, potions, poison, boiling. Speed is a whole number so it loops.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Count", 1, 64, 1, 16, "Number of bubbles."), R("size", "Size", 0.005, 0.15, 0.001, 0.04, "Size of the bubbles."),
          R("speed", "Speed", 1, 6, 1, 1, "Rises per loop (whole number)."), R("wob", "Wobble", 0, 2, 0.01, 0.6, "Side to side wobble."),
          R("rim", "Rim width", 0.02, 0.6, 0.005, 0.18, "Thickness of the bright edge."), R("hl", "Highlight", 0, 1.5, 0.01, 0.9, "Bright spot on each bubble."),
          R("spread", "Spread", 0.1, 1, 0.01, 0.7, "Width of the area."), R("seed", "Seed", 0, 99, 1, 2, "Another layout.")],
        code: c => `vg_bubbles(vUv, vec4(${c.p("n")},${c.p("size")},${c.p("speed")},${c.p("wob")}), vec4(${c.p("seed")},${c.p("rim")},${c.p("hl")},${c.p("spread")}))` }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  const out = (ramp) => ({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp });
  FP.slashArc = () => ({ name: "Sword slash arc 4×4 (one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 30, quality: 2,
    nodes: [{ id: 1, type: "vg_slash", x: 0, y: 0, preview: true, p: { rad: 0.7, th: 0.2, arc: 200, start: 160, sweep: 0.35, tail: 0.8, streaks: 2, sdet: 4, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: out([[0, "#000000"], [0.4, "#2f6bff"], [0.8, "#9fd8ff"], [1, "#ffffff"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.rainLoop = () => ({ name: "Rain 4×4 (loop, tiles)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [{ id: 1, type: "vg_fall", x: 0, y: 0, preview: true, p: { n: 60, size: 0.006, speed: 2, wind: 0.15, stretch: 1, tw: 0, layers: 3, seed: 1 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: out([[0, "#000000"], [1, "#cfe3ff"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.poisonBubbles = () => ({ name: "Poison bubbles 4×4 (loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [{ id: 1, type: "vg_bubbles", x: 0, y: 0, preview: true, p: { n: 16, size: 0.04, speed: 1, wob: 0.6, rim: 0.18, hl: 0.9, spread: 0.7, seed: 2 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: out([[0, "#000000"], [0.5, "#4fd13a"], [1, "#eaffd0"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 19 (v65): Shield Impact (hex), Clock Wipe (cooldown) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* distance to the nearest hex edge (0 on the edge, 0.5 in the center) */
float sh_hexEdge(vec2 p){ const vec2 s=vec2(1.,1.7320508); vec2 a=mod(p,s)-s*0.5, b=mod(p-s*0.5,s)-s*0.5; vec2 g=dot(a,a)<dot(b,b)?a:b;
  g=abs(g); return 0.5-max(dot(g,normalize(s)),g.x); }
/* shield impact over the life: A = hex count, line width, rim width, ripple speed ; B = impact x, impact y, ripple width, fade from ; C = base hex, flash, 0, 0 */
vec2 vg_shield(vec2 uv, vec4 A, vec4 B, vec4 C){
  float t=clamp(uT,0.,1.); vec2 p=(uv-0.5)*2.; float r=length(p); if(r>1.) return vec2(0.);
  float disc=1.-smoothstep(0.97,1.,r);
  float fres=pow(r,1./max(A.z,0.02))*disc;                     /* bright toward the edge, like a fresnel */
  vec2 q=p/sqrt(max(1.-r*r*0.85,0.05))*A.x*0.5;               /* hexes bend over the dome */
  float e=sh_hexEdge(q), hex=1.-smoothstep(A.y*0.5, A.y*0.5+0.03, e);
  vec2 ip=vec2(B.x,B.y)*2.-1.; float di=length(p-ip), rr=t*A.w*2.4;
  float ring=exp(-pow((di-rr)/max(B.z,1e-3),2.))*(1.-smoothstep(B.w,1.,t));
  float flash=C.y*exp(-di*di*18.)*exp(-t*14.);
  float reveal=clamp(ring*1.6+exp(-di*3.)*exp(-t*4.)*0.6,0.,1.);
  float v=disc*(fres*0.35*(1.-smoothstep(B.w,1.,t)*0.5)+hex*(C.x+reveal)*(0.3+0.7*fres*0.5+0.5)+ring*0.5+flash);
  return vec2(clamp(v,0.,1.), clamp(ring+flash,0.,1.)); }
/* clock wipe: A = progress, start angle, edge glow, softness ; B = inner radius, outer radius, direction (1 cw, -1 ccw), ticks */
vec2 vg_clock(vec2 uv, vec4 A, vec4 B){
  vec2 p=uv-0.5; float r=length(p)*2.; float a=atan(p.x,p.y); a=a-radians(A.y); a=mod(a*B.z+TAU*8.,TAU)/TAU;   /* 0 at the start angle, going around */
  float ringM=smoothstep(B.x-0.01,B.x+0.01,r)*(1.-smoothstep(B.y-0.01,B.y+0.01,r));
  float filled=1.-smoothstep(A.x-A.w-1e-4,A.x+1e-4,a);
  float edge=exp(-pow((a-A.x)*TAU*mix(1.,r,0.5)/max(A.z*0.1,1e-3),2.))*step(0.001,A.x)*step(A.x,0.999);
  float tick=B.w>0.5?(1.-smoothstep(0.004,0.01,abs(fract(a*B.w+0.5)-0.5)/B.w))*0.35:0.;
  return vec2(clamp((filled+tick*(1.-filled))*ringM,0.,1.), clamp(edge*ringM,0.,1.)); }
`);
  AF.registerTextureNodes(H => {
    const { R, S } = H;
    return {
      vg_shield: { title: "Shield Impact (Hex)", cat: "gen", anim: true, kw: "shield impact hex hexagon barrier force field bubble hit ripple bouclier impact hexagone barrière",
        desc: "An energy shield hit, one-shot: a dome with a fresnel rim and hexagons bent over it; an impact flashes and sends a ripple that lights the hexes as it passes. Second output: the ripple and flash only.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Shield" }, { n: "hit", t: "f", label: "Ripple" }],
        params: [R("hexes", "Hex count", 2, 40, 0.5, 12, "Number of hexagons across."), R("lw", "Line width", 0.01, 0.4, 0.005, 0.08, "Hex line thickness."),
          R("rim", "Rim width", 0.05, 1, 0.01, 0.25, "Size of the bright fresnel rim."), R("speed", "Ripple speed", 0.2, 3, 0.01, 1, "How far the ripple travels over the life."),
          R("ix", "Impact X", 0, 1, 0.005, 0.62, "Where it was hit (0 left, 1 right)."), R("iy", "Impact Y", 0, 1, 0.005, 0.6, "Where it was hit (0 bottom, 1 top)."),
          R("rw", "Ripple width", 0.02, 0.6, 0.005, 0.14, "Width of the ripple ring."), R("fade", "Fade from", 0, 1, 0.01, 0.55, "When the hit fades out."),
          R("base", "Idle hexes", 0, 1, 0.01, 0.12, "Brightness of the hexes away from the hit."), R("flash", "Flash", 0, 3, 0.01, 1.4, "Bright flash at the impact.")],
        code: c => { const e = `vg_shield(vUv, vec4(${c.p("hexes")},${c.p("lw")},${c.p("rim")},${c.p("speed")}), vec4(${c.p("ix")},${c.p("iy")},${c.p("rw")},${c.p("fade")}), vec4(${c.p("base")},${c.p("flash")},0.,0.))`;
          return { out: `${e}.x`, hit: `${e}.y` }; } },
      vg_clock: { title: "Clock Wipe (Cooldown)", cat: "gen", anim: true, kw: "clock wipe cooldown radial progress timer pie ring charge ui hud recharge chargement",
        desc: "A radial wipe that fills around a ring or a disc: ability cooldowns, charge-up rings, timers. Progress follows the life (Over the life) or the slider. The Edge output is the bright line at the front.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Fill" }, { n: "edge", t: "f", label: "Edge" }],
        params: [S("mode", "Progress", [["life", "Over the life"], ["manual", "Manual"]], "life", "Over the life: empty at the first frame, full at the last."),
          R("amt", "Amount", 0, 1, 0.005, 0.6, "Fill amount (Manual)."), R("ustart", "Start angle°", -180, 180, 1, 90, "Where it starts, in degrees, like every angle of the app: 0 = right, 90 = top (12 o'clock), 180 = left."),
          S("dir", "Direction", [["1", "Clockwise"], ["-1", "Counter-clockwise"]], "1", "Which way it fills."),
          R("glow", "Edge glow", 0.01, 2, 0.01, 0.4, "Width of the bright edge."), R("soft", "Softness", 0, 0.1, 0.001, 0.004, "Soft front edge."),
          R("inner", "Inner radius", 0, 0.95, 0.005, 0.7, "0 = a full disc (pie)."), R("outer", "Outer radius", 0.1, 1, 0.005, 0.92, "Outer edge."),
          R("ticks", "Ticks", 0, 60, 1, 0, "Segment marks around the ring. 0 = none.")],
        code: c => { const prog = `(${c.p("mode")}<0.5?clamp(uT,0.,1.):${c.p("amt")})`, dir = `(${c.p("dir")}<0.5?1.:-1.)`;
          const e = `vg_clock(vUv, vec4(${prog},(90.-${c.p("ustart")}),${c.p("glow")},${c.p("soft")}), vec4(${c.p("inner")},${c.p("outer")},${dir},${c.p("ticks")}))`;
          return { out: `${e}.x`, edge: `${e}.y` }; } }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.shieldHit = () => ({ name: "Shield impact hex 4×4 (one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [{ id: 1, type: "vg_shield", x: 0, y: 0, preview: true, p: { hexes: 12, lw: 0.08, rim: 0.25, speed: 1, ix: 0.62, iy: 0.6, rw: 0.14, fade: 0.55, base: 0.12, flash: 1.4 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.35, "#0f5fbf"], [0.75, "#59d6ff"], [1, "#ffffff"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.cooldownRing = () => ({ name: "Cooldown ring 4×4 (UI)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 15, quality: 2,
    nodes: [{ id: 1, type: "vg_clock", x: 0, y: 0, preview: true, p: { mode: "life", amt: 0.6, start: 0, dir: "1", glow: 0.4, soft: 0.004, inner: 0.7, outer: 0.92, ticks: 12 } },
      { id: 3, type: "add", x: 280, y: 0, preview: true, p: {} },
      { id: 2, type: "output", x: 540, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: [[0, "#000000"], [0.5, "#c9a227"], [1, "#fff6cf"]] } }],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 1, fo: "edge", to: 3, ti: "b" }, { from: 3, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 20 (v67): Texture presets that use the new nodes ---- */
(function () {
  const AF = window.AF; if (!AF) return;
  const TP = AF.texturePresets = AF.texturePresets || {};
  const RAMP = (r) => ({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: r });
  TP.lavaCracks = () => ({ name: "Lava cracks (tileable, glow)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "ax_cells", x: 0, y: 0, preview: true, p: { kind: "crack", freq: 5, jit: 1 } },
      { id: 2, type: "noise", x: 0, y: 300, preview: true, p: { kind: "fbm", freq: 6, oct: 4, evolve: 0, seed: 11 } },
      { id: 3, type: "distort", x: 280, y: 120, preview: true, p: { strength: 0.025, mode: "center", angle: 90, tile: true } },
      { id: 4, type: "st_glow", x: 560, y: 120, preview: true, p: { thr: 0.2, radius: 18, amt: 1.6, core: 1, tile: true } },
      { id: 5, type: "output", x: 840, y: 120, preview: true, p: RAMP([[0, "#0b0605"], [0.25, "#4a0d04"], [0.55, "#e0400c"], [0.8, "#ffb028"], [1, "#fff4c0"]]) }
    ],
    links: [{ from: 1, fo: "out", to: 3, ti: "src" }, { from: 2, fo: "out", to: 3, ti: "map" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
  TP.causticsTex = () => ({ name: "Caustics (tileable texture)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "vg_caustics", x: 0, y: 0, preview: true, p: { scale: 5, speed: 1, width: 0.22, sharp: 1.6, warp: 0.45, layers: 2, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: RAMP([[0, "#000000"], [1, "#ffffff"]]) }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  TP.magicCircleTex = () => ({ name: "Magic circle decal (glow)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "vg_magic", x: 0, y: 0, preview: true, p: { rings: 2, glyphs: 24, spin: 0, w: 0.008, star: 7, inner: 0.22, gs: 0.05, seed: 8 } },
      { id: 2, type: "st_glow", x: 280, y: 0, preview: true, p: { thr: 0.2, radius: 8, amt: 1.2, core: 1 } },
      { id: 3, type: "output", x: 560, y: 0, preview: true, p: RAMP([[0, "#000000"], [0.4, "#6a2cff"], [0.8, "#c9b6ff"], [1, "#ffffff"]]) }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "value" }] });
})();

/* ---- block 21 (v70): Speed Lines, Dust Ring (landing), Impact Star (anime hit) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* speed lines: A = count, inner radius, length jitter, thickness ; B = flicker speed (whole), seed, softness, 0 */
float vg_speed(vec2 uv, vec4 A, vec4 B){
  vec2 p=uv-0.5; float r=length(p)*2., a=atan(p.y,p.x)/TAU+0.5, n=max(floor(A.x+0.5),3.);
  float id=floor(a*n), f=fract(a*n)-0.5; float fr=floor(uT*max(floor(B.x+0.5),1.)*4.);
  vec4 h=st_hash(vec2(id,fr), B.y);
  float inner=A.y+h.x*A.z, w=A.w*(0.3+h.y)*r*smoothstep(inner, inner+0.5, r);
  float line=(1.-smoothstep(w*(1.-B.z), w+1e-4, abs(f)/n*TAU*r*0.5))*smoothstep(inner, inner+0.15, r)*step(0.5,h.z);
  return clamp(line,0.,1.); }
/* dust ring (landing, top-down or side): A = end radius, thickness, detail, turbulence ; B = fade from, seed, height (0 = flat ring, 1 = side view), 0 */
float vg_dust(vec2 uv, vec4 A, vec4 B){
  float t=clamp(uT,0.,1.), e=1.-pow(1.-t,3.); vec2 p=uv-vec2(0.5, mix(0.5,0.25,B.z)); p.y/=mix(1.,0.55,B.z);
  float r=length(p), a=atan(p.y,p.x), R=A.x*e, th=A.y*(0.4+0.6*e);
  float n=fbm(vec3(cos(a)*A.z, sin(a)*A.z, r*A.z*2.-t*2.), vec3(1e4), 4., B.y);
  float d=abs(r-R-n*A.w*th*2.)/max(th*(1.+B.z*smoothstep(0.,0.3,p.y)*2.),1e-4);
  float puff=(1.-smoothstep(0.3,1.,d))*(0.6+0.8*n)*(1.-smoothstep(B.x,1.,t));
  if(B.z>0.5) puff*=smoothstep(-0.05,0.05,p.y+0.02);   /* side view: the front half rolls on the ground */
  return clamp(puff,0.,1.); }
/* impact star (anime hit): A = points, inner radius, outer radius, sharpness ; B = seed, flash time, ring, 0 */
vec2 vg_star(vec2 uv, vec4 A, vec4 B){
  float t=clamp(uT,0.,1.); vec2 p=uv-0.5; float r=length(p)*2., a=atan(p.y,p.x);
  float n=max(floor(A.x+0.5),3.), s=fract(a/TAU*n+0.5)-0.5; vec4 h=st_hash(vec2(floor(a/TAU*n+0.5),3.), B.x);
  float grow=smoothstep(0.,B.y,t), fade=1.-smoothstep(B.y,1.,t);
  float tip=mix(A.y, A.z*(0.6+0.4*h.x), pow(1.-abs(s)*2., A.w))*grow;
  float star=(1.-smoothstep(tip-0.02, tip, r))*fade;
  float core=(1.-smoothstep(0., A.y*0.8*grow+1e-3, r))*fade;
  float ring=B.z*exp(-pow((r-t*A.z*1.3)/0.03,2.))*(1.-t)*(1.-t);
  return vec2(clamp(star+ring,0.,1.), clamp(core,0.,1.)); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      vg_speed: { title: "Speed Lines (Anime)", cat: "gen", anim: true, kw: "speed lines anime manga radial focus lines dash zoom lignes de vitesse",
        desc: "Manga speed lines toward the center that flicker: dashes, charges, focus moments, screen-space overlays.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Lines", 8, 240, 1, 90, "Number of possible lines around."), R("inner", "Inner radius", 0, 1.2, 0.01, 0.55, "Empty center."),
          R("jit", "Length jitter", 0, 1, 0.01, 0.35, "Random start of each line."), R("th", "Thickness", 0.002, 0.2, 0.001, 0.012, "Width of the lines (they get wider outward)."),
          R("speed", "Flicker", 1, 8, 1, 2, "New random lines per loop × 4 (whole number)."), R("soft", "Softness", 0, 1, 0.01, 0.3, "Edge softness."), R("seed", "Seed", 0, 99, 1, 1, "Another pattern.")],
        code: c => `vg_speed(vUv, vec4(${c.p("n")},${c.p("inner")},${c.p("jit")},${c.p("th")}), vec4(${c.p("speed")},${c.p("seed")},${c.p("soft")},0.))` },
      vg_dust: { title: "Dust Ring (landing)", cat: "gen", anim: true, kw: "dust ring landing ground impact stomp shockwave dirt puff poussière atterrissage",
        desc: "A ring of dust that bursts out along the ground and fades, one-shot: landings, stomps, ground slams. Height 0 = seen from above (a decal), 1 = seen from the side.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("rad", "End radius", 0.1, 0.6, 0.005, 0.38, "How far it spreads."), R("th", "Thickness", 0.01, 0.3, 0.002, 0.15, "Thickness of the dust ring."),
          R("det", "Detail", 1, 16, 0.5, 5, "Size of the billows."), R("turb", "Turbulence", 0, 2, 0.01, 0.8, "How lumpy the ring is."),
          R("fade", "Fade from", 0, 1, 0.01, 0.35, "When it starts to vanish."), R("h", "View", 0, 1, 1, 1, "0 = from above, 1 = from the side."), R("seed", "Seed", 0, 99, 1, 2, "Another ring.")],
        code: c => `vg_dust(vUv, vec4(${c.p("rad")},${c.p("th")},${c.p("det")},${c.p("turb")}), vec4(${c.p("fade")},${c.p("seed")},${c.p("h")},0.))` },
      vg_star: { title: "Impact Star (Anime Hit)", cat: "gen", anim: true, kw: "impact star hit spark anime burst flash punch comic étoile impact coup",
        desc: "A spiky hit star that pops and fades, one-shot, with a ring: punches, sword hits, critical hits. Core output: the white center.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Star" }, { n: "core", t: "f", label: "Core" }],
        params: [R("n", "Points", 3, 24, 1, 9, "Number of spikes."), R("inner", "Inner radius", 0.02, 0.6, 0.005, 0.18, "Size of the body."),
          R("outer", "Spike length", 0.1, 1, 0.005, 0.8, "How far the spikes reach."), R("sharp", "Sharpness", 0.5, 8, 0.1, 3, "Thin pointy spikes (high) or fat ones (low)."),
          R("flash", "Pop time", 0.02, 0.6, 0.01, 0.15, "How fast it pops out (part of the life)."), R("ring", "Ring", 0, 1.5, 0.01, 0.8, "Brightness of the expanding ring."), R("seed", "Seed", 0, 99, 1, 2, "Other spike lengths.")],
        code: c => { const e = `vg_star(vUv, vec4(${c.p("n")},${c.p("inner")},${c.p("outer")},${c.p("sharp")}), vec4(${c.p("seed")},${c.p("flash")},${c.p("ring")},0.))`; return { out: `${e}.x`, core: `${e}.y` }; } }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  const out = r => ({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "black", ramp: r });
  FP.speedLines = () => ({ name: "Speed lines 4×4 (anime, loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 12, quality: 2,
    nodes: [{ id: 1, type: "vg_speed", x: 0, y: 0, preview: true, p: { n: 90, inner: 0.55, jit: 0.35, th: 0.012, speed: 2, soft: 0.3, seed: 1 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: out([[0, "#000000"], [1, "#ffffff"]]) }], links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.dustLanding = () => ({ name: "Dust ring landing 4×4 (side view)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [{ id: 1, type: "vg_dust", x: 0, y: 0, preview: true, p: { rad: 0.38, th: 0.15, det: 4, turb: 1, fade: 0.35, h: 1, seed: 2 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 0.9, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#3a3026"], [0.6, "#9c8a72"], [1, "#efe4d0"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
  FP.animeHit = () => ({ name: "Anime hit star 4×4 (one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [{ id: 1, type: "vg_star", x: 0, y: 0, preview: true, p: { n: 9, inner: 0.18, outer: 0.8, sharp: 3, flash: 0.15, ring: 0.8, seed: 2 } },
      { id: 3, type: "add", x: 280, y: 0, preview: true, p: {} },
      { id: 2, type: "output", x: 540, y: 0, preview: true, p: out([[0, "#000000"], [0.45, "#ff7a00"], [0.8, "#ffe14d"], [1, "#ffffff"]]) }],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 1, fo: "core", to: 3, ti: "b" }, { from: 3, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 22 (v71): Tornado, Frost Spread, Ripples ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* tornado (side view, loops): A = base width, top width, flare, wobble ; B = spin turns per loop (whole), detail, seed, streak contrast */
float vg_tornado(vec2 uv, vec4 A, vec4 B){
  float y=uv.y, w=mix(A.x, A.y, pow(clamp(y,0.,1.), A.z))*0.5;
  float cx=0.5+sin(y*4.+uT*TAU)*A.w*y*0.5;
  float x=(uv.x-cx)/max(w,1e-3); if(abs(x)>1.) return 0.;
  float th=asin(clamp(x,-1.,1.)), ph=th+uT*TAU*max(floor(B.x+0.5),1.)+y*6.;
  float n=fbm(vec3(cos(ph)*B.y, sin(ph)*B.y, y*B.y*2.5), vec3(1e4), 4., B.z);
  float streak=clamp(0.5+n*B.w,0.,1.);
  float body=sqrt(1.-x*x)*(1.-smoothstep(0.75,1.,abs(x)+n*0.25));
  float ends=smoothstep(0.,0.06,y)*(1.-smoothstep(0.88,1.,y));
  return clamp(body*streak*ends*1.4,0.,1.); }
/* frost spread (one-shot): A = end radius, roughness, crystal scale, edge glow ; B = seed, start at edge (0/1), sharpness, 0 */
vec2 vg_frost(vec2 uv, vec4 A, vec4 B){
  float t=clamp(uT,0.,1.), e=1.-pow(1.-t,2.); vec2 p=uv-0.5;
  float r=B.y>0.5 ? 0.5-min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)) : length(p);
  float d=B.y>0.5 ? 0.5-r : r;
  float a=atan(p.y,p.x);
  float front=fbm(vec3(cos(a)*3.,sin(a)*3.,d*6.)*A.y*2., vec3(1e4), 4., B.x)*A.y*0.25;
  float reach=e*A.x;
  float inside=1.-smoothstep(reach-0.01, reach+0.01, d+front);
  float rid=1.-abs(fbm(vec3(uv*A.z, 1.7), vec3(1e4), 5., B.x+3.));
  rid=pow(clamp(rid,0.,1.), B.z);
  float glow=A.w*exp(-pow((d+front-reach)/0.02,2.));
  return vec2(clamp(inside*(0.3+0.7*rid)+glow,0.,1.), inside); }
/* ripples (loops): A = drops, end radius, ring width, wave count ; B = seed, strength, 0, 0 */
float vg_ripple(vec2 uv, vec4 A, vec4 B){
  float h=0.; int N=int(clamp(floor(A.x+0.5),1.,12.));
  for(int i=0;i<12;i++){ if(i>=N) break;
    vec4 k=st_hash(vec2(float(i),7.), B.x);
    vec2 c=k.xy; float age=fract(uT+k.z);
    vec2 d=uv-c; d-=floor(d+0.5);   /* tiles */
    float r=length(d), R=age*A.y, x=(r-R)/max(A.z,1e-3);
    h+=sin(x*A.w*3.14159)*exp(-x*x*0.5)*(1.-age)*smoothstep(0.,0.08,age); }
  return clamp(0.5+h*0.5*B.y,0.,1.); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H;
    return {
      vg_tornado: { title: "Tornado (Funnel)", cat: "gen", anim: true, kw: "tornado twister funnel whirlwind wind cyclone tornade tourbillon",
        desc: "A spinning funnel seen from the side, with streaks that wrap around it and a wobbling spine, looping: tornados, whirlwinds, wind spells.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("base", "Base width", 0.02, 0.6, 0.005, 0.1, "Width at the bottom."), R("top", "Top width", 0.1, 1, 0.005, 0.75, "Width at the top."),
          R("flare", "Flare", 0.3, 4, 0.05, 1.6, "How the funnel opens (high = opens late)."), R("wob", "Wobble", 0, 0.6, 0.01, 0.18, "Sway of the spine."),
          R("spin", "Spin", 1, 6, 1, 2, "Turns per loop (whole number)."), R("det", "Detail", 1, 8, 0.1, 3, "Size of the streaks."),
          R("con", "Streak contrast", 0, 4, 0.05, 1.8, "How strong the streaks are."), R("seed", "Seed", 0, 99, 1, 3, "Other streaks.")],
        code: c => `vg_tornado(vUv, vec4(${c.p("base")},${c.p("top")},${c.p("flare")},${c.p("wob")}), vec4(${c.p("spin")},${c.p("det")},${c.p("seed")},${c.p("con")}))` },
      vg_frost: { title: "Frost Spread", cat: "gen", anim: true, kw: "frost ice freeze spread crystal cold givre glace gel",
        desc: "Ice crystals that spread out over the surface, one-shot, from the center or in from the edges, with a bright front: freeze spells, frozen decals. Mask output: the frozen area.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Frost" }, { n: "mask", t: "f", label: "Mask" }],
        params: [R("rad", "End radius", 0.1, 0.8, 0.005, 0.55, "How far it reaches."), R("rough", "Front roughness", 0, 3, 0.01, 1.2, "How ragged the edge is."),
          R("scale", "Crystal scale", 1, 30, 0.5, 9, "Size of the ice veins."), R("sharp", "Sharpness", 0.5, 12, 0.1, 4, "Thin sharp veins (high) or soft frost (low)."),
          R("glow", "Front glow", 0, 1.5, 0.01, 0.6, "Bright line at the growing edge."), R("edge", "From the edges", 0, 1, 1, 0, "0 = from the center, 1 = in from the edges."),
          R("seed", "Seed", 0, 99, 1, 4, "Another frost.")],
        code: c => { const e = `vg_frost(vUv, vec4(${c.p("rad")},${c.p("rough")},${c.p("scale")},${c.p("glow")}), vec4(${c.p("seed")},${c.p("edge")},${c.p("sharp")},0.))`; return { out: `${e}.x`, mask: `${e}.y` }; } },
      vg_ripple: { title: "Ripples (Rain Drops)", cat: "gen", anim: true, kw: "ripples rain drops water puddle rings height ondes gouttes flaque",
        desc: "Rings that spread from drops on water, looping and tiling. A height map centered on 0.5: plug it in a normal node for puddles in the rain.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Drops", 1, 12, 1, 6, "Drops per loop."), R("rad", "End radius", 0.05, 0.6, 0.005, 0.3, "How far a ring travels."),
          R("w", "Ring width", 0.005, 0.15, 0.001, 0.05, "Width of the wave packet."), R("waves", "Waves", 0.5, 6, 0.1, 2, "Rings per drop."),
          R("str", "Strength", 0, 2, 0.01, 1, "Height of the waves."), R("seed", "Seed", 0, 99, 1, 5, "Other drop places.")],
        code: c => `vg_ripple(vUv, vec4(${c.p("n")},${c.p("rad")},${c.p("w")},${c.p("waves")}), vec4(${c.p("seed")},${c.p("str")},0.,0.))` }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.tornadoLoop = () => ({ name: "Tornado 4×4 (loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 16, quality: 2,
    nodes: [{ id: 1, type: "vg_tornado", x: 0, y: 0, preview: true, p: { base: 0.1, top: 0.75, flare: 1.6, wob: 0.18, spin: 2, det: 3, con: 1.8, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 0.9, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#2a2f3a"], [0.6, "#8f9aac"], [1, "#e8eef7"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
  FP.frostSpread = () => ({ name: "Frost spread 4×4 (one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 16, quality: 2,
    nodes: [{ id: 1, type: "vg_frost", x: 0, y: 0, preview: true, p: { rad: 0.55, rough: 1.2, scale: 9, sharp: 4, glow: 0.6, edge: 0, seed: 4 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#0b2440"], [0.5, "#4fb3e8"], [1, "#f2fbff"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }, { from: 1, fo: "mask", to: 2, ti: "alpha" }] });
  FP.rainRipples = () => ({ name: "Rain ripples 4×4 (height, loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 16, quality: 2,
    nodes: [{ id: 1, type: "vg_ripple", x: 0, y: 0, preview: true, p: { n: 6, rad: 0.3, w: 0.05, waves: 2, str: 1, seed: 5 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: [[0, "#000000"], [1, "#ffffff"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 23 (v73): Substance-style Height Blend, Bricks / Tiles, Scratches ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* height blend: B is laid over A where it is taller (B + offset > A); returns (height, mask) */
vec2 st_hblend(float a, float b, float op, float off, float con){
  float d=(b+off)-a, w=max(1.-con,0.002)*0.5;
  float m=smoothstep(-w,w,d)*clamp(op,0.,1.);
  return vec2(mix(a,b+off,m), m); }
/* bricks: A = columns, rows, row offset, gap ; B = bevel, height variation, seed, mode (0 height, 1 random gray) */
vec3 st_bricks(vec2 uv, vec4 A, vec4 B){
  float cols=max(floor(A.x+0.5),1.), rows=max(floor(A.y+0.5),1.);
  vec2 p=fract(uv)*vec2(cols,rows); float row=floor(p.y); p.x+=A.z*mod(row,2.);
  vec2 id=floor(p); id.x=mod(id.x,cols); vec2 f=fract(p);
  float d=min(min(f.x,1.-f.x)/cols, min(f.y,1.-f.y)/rows);
  float body=smoothstep(A.w*0.5, A.w*0.5+B.x+1e-4, d);
  vec4 h=st_hash(id+vec2(3.,7.), B.z);
  float hgt=body*(1.-B.y*h.x);
  return vec3(hgt, h.y, step(1e-4,body)); }
/* scratches: A = count, length, width, angle (deg) ; B = angle spread (deg), seed, intensity variation, softness */
float st_scratch(vec2 uv, vec4 A, vec4 B){
  float v=0.; int N=int(clamp(floor(A.x+0.5),1.,96.));
  for(int i=0;i<96;i++){ if(i>=N) break;
    vec4 h=st_hash(vec2(float(i),11.), B.y), g=st_hash(vec2(float(i),29.), B.y);
    float an=radians(A.w+(h.z-0.5)*B.x); vec2 dir=vec2(cos(an),sin(an));
    vec2 c=h.xy, d=uv-c; d-=floor(d+0.5);   /* tiles */
    float len=A.y*(0.4+0.6*g.x), t=clamp(dot(d,dir),-len*0.5,len*0.5);
    float dist=length(d-dir*t), w=A.z*(0.5+g.y);
    float taper=1.-pow(abs(t)/(len*0.5+1e-5),2.);
    float s=(1.-smoothstep(w*(1.-B.w), w+1e-5, dist))*taper*(1.-B.z*g.z);
    v=max(v,s); }
  return clamp(v,0.,1.); }
`);
  AF.registerTextureNodes(H => {
    const { R, S } = H;
    return {
      st_hblend: { title: "Height Blend", cat: "blend", kw: "height blend merge layer substance mix heightmap combine mélange hauteur",
        desc: "Substance's Height Blend: lays height B over height A only where B (plus Offset) is taller, with a soft or sharp seam. Mask output: where B wins, to blend the colors the same way.",
        inputs: [{ n: "a", t: "f", label: "Height A", def: 0 }, { n: "b", t: "f", label: "Height B", def: 0 }, { n: "op", t: "f", label: "Opacity", def: 1 }],
        outputs: [{ n: "out", t: "f", label: "Height" }, { n: "mask", t: "f", label: "Mask" }],
        params: [R("off", "Height offset", -1, 1, 0.005, 0, "Raises or lowers B before the blend: more or less of B shows."),
          R("con", "Contrast", 0, 1, 0.005, 0.9, "Sharpness of the seam between A and B.")],
        code: c => { const e = `st_hblend(${c.in("a")}, ${c.in("b")}, ${c.in("op")}, ${c.p("off")}, ${c.p("con")})`; return { out: `${e}.x`, mask: `${e}.y` }; } },
      st_bricks: { title: "Bricks / Tiles", cat: "gen", kw: "bricks tiles pavers floor wall stones grid pattern dalles briques carrelage substance tile generator",
        desc: "Tileable bricks or floor tiles with a bevel, an offset every other row and random heights. Random output: one gray per tile, for colors or a Flood-Fill-like variation. Mask: the tiles without the joints.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Height" }, { n: "rnd", t: "f", label: "Random" }, { n: "mask", t: "f", label: "Mask" }],
        params: [R("cols", "Columns", 1, 32, 1, 4, "Tiles across (whole number, so it tiles)."), R("rows", "Rows", 1, 64, 1, 8, "Tiles down."),
          R("off", "Row offset", 0, 1, 0.01, 0.5, "Shift of every other row: 0.5 for bricks, 0 for a grid."), R("gap", "Gap", 0, 0.1, 0.001, 0.012, "Width of the joints."),
          R("bev", "Bevel", 0, 0.1, 0.001, 0.02, "Rounded edge of each tile."), R("hvar", "Height variation", 0, 1, 0.01, 0.3, "Random height per tile."),
          R("seed", "Seed", 0, 99, 1, 1, "Other random heights.")],
        code: c => { const e = `st_bricks(vUv, vec4(${c.p("cols")},${c.p("rows")},${c.p("off")},${c.p("gap")}), vec4(${c.p("bev")},${c.p("hvar")},${c.p("seed")},0.))`; return { out: `${e}.x`, rnd: `${e}.y`, mask: `${e}.z` }; } },
      st_scratch: { title: "Scratches", cat: "gen", kw: "scratches scratch fibers lines wear ice skate marks rayures usure glace patin",
        desc: "Thin tileable scratches with tapered ends, mostly in one direction: wear on metal, skate marks on ice, worn floors. Plug it into the roughness or subtract it from a height.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("n", "Count", 1, 96, 1, 40, "How many scratches."), R("len", "Length", 0.02, 1, 0.005, 0.35, "Length of the longest ones."),
          R("w", "Width", 0.0005, 0.02, 0.0005, 0.002, "Thickness."), R("ang", "Angle", -180, 180, 1, 20, "Main direction, in degrees."),
          R("spread", "Angle spread", 0, 180, 1, 40, "How much the directions vary."), R("ivar", "Intensity variation", 0, 1, 0.01, 0.6, "Some scratches fainter than others."),
          R("soft", "Softness", 0, 1, 0.01, 0.4, "Soft or crisp edges."), R("seed", "Seed", 0, 99, 1, 6, "Other scratches.")],
        code: c => `st_scratch(vUv, vec4(${c.p("n")},${c.p("len")},${c.p("w")},${c.p("ang")}), vec4(${c.p("spread")},${c.p("seed")},${c.p("ivar")},${c.p("soft")}))` }
    };
  });
  const TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  const OUT = (mode, ramp) => ({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: mode, ramp: ramp || GRAY, nstr: 6, ngreen: "dx", ntile: true });
  TP.pavers = () => ({ name: "Stone pavers (height + scratches, tileable)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "st_bricks", x: 0, y: 0, preview: true, p: { cols: 4, rows: 8, off: 0.5, gap: 0.012, bev: 0.02, hvar: 0.3, seed: 1 } },
      { id: 2, type: "st_scratch", x: 0, y: 260, preview: true, p: { n: 40, len: 0.35, w: 0.002, ang: 20, spread: 40, ivar: 0.6, soft: 0.4, seed: 6 } },
      { id: 3, type: "sub", x: 280, y: 100, preview: true, p: {} },
      { id: 4, type: "output", x: 540, y: 100, preview: true, p: OUT("gray") }],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 2, fo: "out", to: 3, ti: "b" }, { from: 3, fo: "out", to: 4, ti: "value" }] });
  TP.scratchedIce = () => ({ name: "Scratched ice (skate marks, tileable)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "st_scratch", x: 0, y: 0, preview: true, p: { n: 80, len: 0.6, w: 0.0015, ang: 10, spread: 25, ivar: 0.7, soft: 0.5, seed: 9 } },
      { id: 3, type: "noise", x: 0, y: 260, preview: true, p: { kind: "fbm", freq: 3, oct: 5, evolve: 0, seed: 4 } },
      { id: 6, type: "constant", x: 0, y: 480, preview: false, p: { value: 0.6 } },
      { id: 4, type: "mul", x: 280, y: 260, preview: true, p: {} },
      { id: 5, type: "max", x: 540, y: 100, preview: true, p: {} },
      { id: 2, type: "output", x: 800, y: 100, preview: true, p: OUT("black", [[0, "#0d2a44"], [0.4, "#5aa9d6"], [1, "#f4fbff"]]) }],
    links: [{ from: 3, fo: "out", to: 4, ti: "a" }, { from: 6, fo: "out", to: 4, ti: "b" }, { from: 1, fo: "out", to: 5, ti: "a" }, { from: 4, fo: "out", to: 5, ti: "b" }, { from: 5, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 24 (v74): ready-to-use normal map presets from the new generators ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const FP = AF.flipbookPresets = AF.flipbookPresets || {}, TP = AF.texturePresets = AF.texturePresets || {};
  const NRM = s => ({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "normal", nstr: s, ngreen: "dx", ntile: true, ramp: [[0, "#000000"], [1, "#ffffff"]] });
  FP.rainRipplesNormal = () => ({ name: "Rain ripples normal map 4×4 (puddles, loop, tileable)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 16, quality: 2,
    nodes: [{ id: 1, type: "vg_ripple", x: 0, y: 0, preview: true, p: { n: 8, rad: 0.3, w: 0.05, waves: 2, str: 1, seed: 5 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: NRM(10) }], links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  TP.paversNormal = () => ({ name: "Stone pavers normal map (tileable)", cell: 1024, output: "image", seam: "wrap",
    nodes: [{ id: 1, type: "st_bricks", x: 0, y: 0, preview: true, p: { cols: 4, rows: 8, off: 0.5, gap: 0.012, bev: 0.02, hvar: 0.3, seed: 1 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: NRM(8) }], links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  TP.iceScratchNormal = () => ({ name: "Ice scratches normal map (tileable)", cell: 1024, output: "image", seam: "wrap",
    nodes: [{ id: 1, type: "st_scratch", x: 0, y: 0, preview: true, p: { n: 80, len: 0.6, w: 0.0015, ang: 10, spread: 25, ivar: 0.7, soft: 0.5, seed: 9 } },
      { id: 3, type: "oneminus", x: 280, y: 0, preview: true, p: {} },
      { id: 2, type: "output", x: 540, y: 0, preview: true, p: NRM(3) }], links: [{ from: 1, fo: "out", to: 3, ti: "x" }, { from: 3, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 25 (v76): Ice Shards burst, Plasma Orb, Rising Symbols (heal / buff) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* ice shards (one-shot): A = count, length, width, reach ; B = seed, spin, gravity, fade from */
vec2 vg_shards(vec2 uv, vec4 A, vec4 B){
  float t=clamp(uT,0.,1.), v=0., edge=0.; int N=int(clamp(floor(A.x+0.5),1.,40.));
  for(int i=0;i<40;i++){ if(i>=N) break;
    vec4 h=st_hash(vec2(float(i),17.), B.x);
    float an=h.x*TAU, sp=A.w*(0.5+0.5*h.y), e=1.-pow(1.-t,2.2);
    vec2 dir=vec2(cos(an),sin(an)); vec2 c=0.5+dir*sp*e-vec2(0.,B.z*t*t*0.4);
    float rot=an+(h.z-0.5)*B.y*t*6.;
    vec2 d=uv-c; d=vec2(dot(d,vec2(cos(rot),sin(rot))), dot(d,vec2(-sin(rot),cos(rot))));
    float L=A.y*(0.5+0.7*h.w)*(1.-0.3*t), W=A.z*(0.5+0.6*h.y);
    float x=d.x/L; if(abs(x)>1.) continue;
    float halfw=W*(1.-abs(x));                                /* a diamond: thick in the middle, sharp ends */
    float s=1.-smoothstep(halfw*0.7, halfw+0.002, abs(d.y));
    float facet=d.y>0.? 1. : 0.55;                            /* two faces lit differently */
    v=max(v,s*facet); edge=max(edge, s*(1.-smoothstep(0.,halfw*0.6,abs(abs(d.y)-halfw*0.8))));
  }
  float fade=1.-smoothstep(B.w,1.,t);
  return vec2(clamp(v*fade,0.,1.), clamp(edge*fade,0.,1.)); }
/* plasma orb (loops): A = radius, arcs, arc width, rim ; B = speed (whole), seed, core, 0 */
vec2 vg_orb(vec2 uv, vec4 A, vec4 B){
  vec2 p=uv-0.5; float r=length(p), a=atan(p.y,p.x), R=A.x;
  float sp=max(floor(B.x+0.5),1.), ph=uT*TAU*sp;
  float arcs=0.;
  for(int i=0;i<8;i++){ if(float(i)>=A.y) break;
    vec4 h=st_hash(vec2(float(i),5.), B.y);
    float base=h.x*TAU+ph*(h.y-0.5)*0.5;
    float wig=fbm(vec3(r*9., cos(ph+h.z*TAU)*1.5, sin(ph+h.z*TAU)*1.5+float(i)*3.), vec3(1e4), 3., B.y)*0.9;
    float da=abs(mod(a-base-wig+TAU*0.5,TAU)-TAU*0.5)*r;
    arcs=max(arcs,(1.-smoothstep(0.,A.z,da))*smoothstep(0.02,0.08,r)*(1.-smoothstep(R*0.85,R,r)));
  }
  float rim=A.w*smoothstep(R-0.06,R,r)*(1.-smoothstep(R,R+0.012,r));
  float body=(1.-smoothstep(R-0.01,R+0.005,r))*0.18;
  float core=B.z*exp(-r*r/(R*R*0.03));
  return vec2(clamp(arcs+rim+body+core,0.,1.), clamp(core+arcs*0.5,0.,1.)); }
/* rising symbols (loops): A = count, size, rise, sway ; B = seed, shape (0 plus, 1 diamond, 2 chevron up, 3 heart), thickness, 0 */
float vg_symbols(vec2 uv, vec4 A, vec4 B){
  float v=0.; int N=int(clamp(floor(A.x+0.5),1.,24.));
  for(int i=0;i<24;i++){ if(i>=N) break;
    vec4 h=st_hash(vec2(float(i),23.), B.x);
    float age=fract(uT+h.z);
    vec2 c=vec2(0.2+0.6*h.x+sin(age*TAU+h.y*6.)*A.w*0.05, 0.12+age*A.z);
    float s=A.y*(0.6+0.6*h.w)*sin(clamp(age,0.,1.)*TAU*0.5);
    vec2 d=(uv-c)/max(s,1e-4); float th=B.z, k=0.;
    if(B.y<0.5) k=min(max(abs(d.x)-th,abs(d.y)-1.), max(abs(d.y)-th,abs(d.x)-1.));           /* plus */
    else if(B.y<1.5) k=abs(d.x)+abs(d.y)-1.;                                                    /* diamond */
    else if(B.y<2.5) k=abs(d.y+abs(d.x)*0.9-0.3)-th;                                            /* chevron */
    else { vec2 q=vec2(abs(d.x),d.y+0.25); k=length(q-vec2(0.38,0.32))-0.45; k=min(k, max(abs(d.x)+(d.y+0.25)*0.9-0.75, -d.y-1.05)); }  /* heart */
    float fade=smoothstep(0.,0.15,age)*(1.-smoothstep(0.7,1.,age));
    v=max(v,(1.-smoothstep(-0.05,0.05,k))*fade);
  }
  return clamp(v,0.,1.); }
`);
  AF.registerTextureNodes(H => {
    const { R, S } = H;
    return {
      vg_shards: { title: "Ice Shards (burst)", cat: "gen", anim: true, kw: "ice shards crystal burst shatter glass break fragments éclats glace verre",
        desc: "Sharp diamond-shaped shards that fly out, spin and fall, one-shot: ice spells breaking, glass shattering, crystal hits. Edge output: the bright edges.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Shards" }, { n: "edge", t: "f", label: "Edge" }],
        params: [R("n", "Count", 1, 40, 1, 14, "How many shards."), R("len", "Length", 0.01, 0.3, 0.002, 0.09, "Length of a shard."),
          R("w", "Width", 0.003, 0.1, 0.001, 0.025, "Thickness of a shard."), R("reach", "Reach", 0.05, 0.6, 0.005, 0.38, "How far they fly."),
          R("spin", "Spin", 0, 3, 0.01, 0.6, "How much they turn while flying."), R("grav", "Gravity", 0, 2, 0.01, 0.4, "Falling at the end."),
          R("fade", "Fade from", 0, 1, 0.01, 0.55, "When they start to vanish."), R("seed", "Seed", 0, 99, 1, 7, "Other shards.")],
        code: c => { const e = `vg_shards(vUv, vec4(${c.p("n")},${c.p("len")},${c.p("w")},${c.p("reach")}), vec4(${c.p("seed")},${c.p("spin")},${c.p("grav")},${c.p("fade")}))`; return { out: `${e}.x`, edge: `${e}.y` }; } },
      vg_orb: { title: "Plasma Orb", cat: "gen", anim: true, kw: "plasma orb electric ball energy sphere tesla arcs lightning boule énergie",
        desc: "A ball of energy with electric arcs crawling inside, a bright rim and a hot core, looping: charged projectiles, power-ups, tesla balls. Core output: the center glow.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Orb" }, { n: "core", t: "f", label: "Core" }],
        params: [R("rad", "Radius", 0.1, 0.5, 0.005, 0.4, "Size of the orb."), R("arcs", "Arcs", 0, 8, 1, 5, "Number of electric arcs."),
          R("aw", "Arc width", 0.002, 0.05, 0.001, 0.008, "Thickness of the arcs."), R("rim", "Rim", 0, 1.5, 0.01, 0.6, "Brightness of the edge."),
          R("core", "Core", 0, 2, 0.01, 0.9, "Brightness of the center."), R("speed", "Speed", 1, 6, 1, 1, "Loops of motion per cycle (whole number)."), R("seed", "Seed", 0, 99, 1, 3, "Other arcs.")],
        code: c => { const e = `vg_orb(vUv, vec4(${c.p("rad")},${c.p("arcs")},${c.p("aw")},${c.p("rim")}), vec4(${c.p("speed")},${c.p("seed")},${c.p("core")},0.))`; return { out: `${e}.x`, core: `${e}.y` }; } },
      vg_symbols: { title: "Rising Symbols (heal / buff)", cat: "gen", anim: true, kw: "heal plus cross buff symbols hearts rising icons soin coeurs bonus",
        desc: "Small symbols (plus, diamond, chevron, heart) that pop up, float and fade, looping: healing, buffs, level-up, charm.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [S("shape", "Symbol", [["0", "Plus (heal)"], ["1", "Diamond"], ["2", "Chevron up (buff)"], ["3", "Heart"]], "0", "Which symbol."),
          R("n", "Count", 1, 24, 1, 8, "How many at once."), R("size", "Size", 0.01, 0.15, 0.001, 0.075, "Size of a symbol."),
          R("rise", "Rise", 0.2, 1, 0.01, 0.75, "How high they float."), R("sway", "Sway", 0, 1, 0.01, 0.4, "Side to side drift."),
          R("th", "Thickness", 0.1, 0.6, 0.01, 0.3, "Thickness of the plus and chevron."), R("seed", "Seed", 0, 99, 1, 2, "Other places.")],
        code: c => `vg_symbols(vUv, vec4(${c.p("n")},${c.p("size")},${c.p("rise")},${c.p("sway")}), vec4(${c.p("seed")},${c.p("shape")},${c.p("th")},0.))` }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  const O = (ramp, mode) => ({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: mode || "black", acut: 0, ramp });
  FP.iceShatter = () => ({ name: "Ice shatter 4×4 (shards, one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [{ id: 1, type: "vg_shards", x: 0, y: 0, preview: true, p: { n: 14, len: 0.09, w: 0.025, reach: 0.38, spin: 0.6, grav: 0.4, fade: 0.55, seed: 7 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: O([[0, "#06223a"], [0.5, "#4fb3e8"], [1, "#f2fbff"]], "color") }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
  FP.plasmaOrb = () => ({ name: "Plasma orb 4×4 (loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 16, quality: 2,
    nodes: [{ id: 1, type: "vg_orb", x: 0, y: 0, preview: true, p: { rad: 0.4, arcs: 5, aw: 0.008, rim: 0.6, core: 0.9, speed: 1, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: O([[0, "#000000"], [0.4, "#3a2cff"], [0.75, "#58d6ff"], [1, "#ffffff"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.healPlus = () => ({ name: "Heal crosses 4×4 (rising, loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 16, quality: 2,
    nodes: [{ id: 1, type: "vg_symbols", x: 0, y: 0, preview: true, p: { shape: "0", n: 8, size: 0.075, rise: 0.75, sway: 0.4, th: 0.3, seed: 2 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: O([[0, "#000000"], [0.5, "#2fd47a"], [1, "#eaffd9"]]) }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 26 (v77): Curvature, Highpass, Edge Wear (Substance-style height tools) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* curvature from a height map: A = radius (uv), strength, mode (0 both, 1 convex, 2 concave), 0 */
float st_curv(sampler2D s, vec2 uv, vec4 A, float tile){
  float h0=fxS(s,uv,tile).r, sum=0.;
  for(int i=0;i<8;i++){ float a=float(i)/8.*6.2831853; vec2 d=vec2(cos(a),sin(a))*A.x;
    sum+=fxS(s,uv+d,tile).r+fxS(s,uv+d*0.5,tile).r; }
  float c=(h0-sum/16.)*A.y*8.;
  if(A.z>1.5) return clamp(-c,0.,1.); if(A.z>0.5) return clamp(c,0.,1.);
  return clamp(0.5+c*0.5,0.,1.); }
/* highpass: the detail left once the large shapes are removed; A = radius (uv), contrast */
float st_hpass(sampler2D s, vec2 uv, vec4 A, float tile){
  float h0=fxS(s,uv,tile).r, sum=0., n=0.;
  for(int i=0;i<12;i++){ float a=float(i)/12.*6.2831853; vec2 d=vec2(cos(a),sin(a));
    for(int j=1;j<=3;j++){ sum+=fxS(s,uv+d*A.x*float(j)/3.,tile).r; n+=1.; } }
  return clamp(0.5+(h0-sum/n)*A.y,0.,1.); }
/* edge wear: convex edges of a height map, broken up by noise; A = radius (uv), amount, noise scale, breakup ; seed in A2 */
float st_wear(sampler2D s, vec2 uv, vec4 A, float seed, float tile){
  float c=clamp(st_curv(s,uv,vec4(A.x,4.,1.,0.),tile),0.,1.);
  vec2 q=uv*A.z; vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);
  float per=max(floor(A.z+0.5),1.);
  #define WH(o) fract(sin(dot(mod(i+o,per),vec2(127.1,311.7))+seed*13.7)*43758.5453)
  float n=mix(mix(WH(vec2(0.,0.)),WH(vec2(1.,0.)),f.x),mix(WH(vec2(0.,1.)),WH(vec2(1.,1.)),f.x),f.y);
  #undef WH
  return clamp(smoothstep(1.-A.y, 1.-A.y+0.25, c+(n-0.5)*A.w), 0., 1.); }
`);
  AF.registerTextureNodes(H => {
    const { R, S, FXIN, FX_TILE } = H;
    const IN = FXIN || { n: "x", t: "f", label: "Height" };
    return {
      st_curv: { title: "Curvature", cat: "fx", kw: "curvature convex concave edges cavity height substance courbure arêtes creux",
        desc: "Finds the bumps and the hollows of a height map, like Substance's Curvature: convex edges light up, creases go dark. Use it for edge highlights, dirt in the cracks, or wear.",
        inputs: [IN], outputs: [{ n: "out", t: "f", label: "" }],
        params: [S("mode", "Output", [["0", "Both (0.5 = flat)"], ["1", "Convex (edges)"], ["2", "Concave (cavities)"]], "0", "Which part to keep."),
          R("radius", "Radius", 0.5, 32, 0.5, 3, "Size of the details it reacts to, in pixels of a 512 px frame."),
          R("str", "Strength", 0, 40, 0.1, 8, "Contrast of the result."), FX_TILE],
        fx: c => { const A = c.input("x"); return c.out([A], `st_curv(${c.tx(A)}, vUv, vec4(${c.p("radius")}/512., ${c.p("str")}, ${c.p("mode")}, 0.), ${c.p("tile")})`); } },
      st_hpass: { title: "Highpass", cat: "fx", kw: "highpass high pass detail local contrast flatten remove large shapes passe-haut",
        desc: "Keeps only the small details of a texture and flattens the large shapes (gray = flat). Good to even out a photo-like height, or to sharpen details before a normal map.",
        inputs: [IN], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("radius", "Radius", 1, 64, 0.5, 8, "Details bigger than this are removed, in pixels of a 512 px frame."),
          R("con", "Contrast", 0.1, 20, 0.1, 2, "How strong the details come out."), FX_TILE],
        fx: c => { const A = c.input("x"); return c.out([A], `st_hpass(${c.tx(A)}, vUv, vec4(${c.p("radius")}/512., ${c.p("con")}, 0., 0.), ${c.p("tile")})`); } },
      st_wear: { title: "Edge Wear", cat: "fx", kw: "edge wear damage chipped worn edges mask substance usure arêtes abîmées",
        desc: "A mask of worn, chipped edges from a height map: the convex edges, broken up by noise. Lerp a lighter color or a metal over your base with it.",
        inputs: [IN], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("radius", "Radius", 0.5, 16, 0.5, 2.5, "Width of the worn band, in pixels of a 512 px frame."),
          R("amt", "Amount", 0, 1, 0.01, 0.55, "How much of the edges is worn."),
          R("scale", "Noise scale", 2, 128, 1, 48, "Size of the chips (whole number, it tiles)."),
          R("brk", "Breakup", 0, 2, 0.01, 0.9, "How broken the worn band is."), R("seed", "Seed", 0, 99, 1, 2, "Another breakup."), FX_TILE],
        fx: c => { const A = c.input("x"); return c.out([A], `st_wear(${c.tx(A)}, vUv, vec4(${c.p("radius")}/512., ${c.p("amt")}, ${c.p("scale")}, ${c.p("brk")}), ${c.p("seed")}, ${c.p("tile")})`); } }
    };
  });
  const TP = AF.texturePresets = AF.texturePresets || {};
  TP.paversWear = () => ({ name: "Pavers: curvature + edge wear (tileable)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "st_bricks", x: 0, y: 0, preview: true, p: { cols: 4, rows: 8, off: 0.5, gap: 0.012, bev: 0.02, hvar: 0.3, seed: 1 } },
      { id: 2, type: "st_wear", x: 280, y: 0, preview: true, p: { radius: 2.5, amt: 0.55, scale: 48, brk: 0.9, seed: 2, tile: true } },
      { id: 3, type: "st_curv", x: 280, y: 260, preview: true, p: { mode: "2", radius: 3, str: 8, tile: true } },
      { id: 4, type: "sub", x: 800, y: 120, preview: true, p: {} },
      { id: 5, type: "output", x: 1060, y: 120, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: [[0, "#1c1712"], [0.45, "#6d6152"], [0.8, "#b9ab95"], [1, "#efe6d6"]] } },
      { id: 6, type: "add", x: 540, y: -120, preview: true, p: {} },
      { id: 7, type: "constant", x: 280, y: -200, preview: false, p: { value: 0.55 } },
      { id: 8, type: "mul", x: 800, y: -120, preview: true, p: {} }],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 1, fo: "out", to: 3, ti: "x" }, { from: 1, fo: "out", to: 6, ti: "a" }, { from: 2, fo: "out", to: 6, ti: "b" },
      { from: 6, fo: "out", to: 8, ti: "a" }, { from: 7, fo: "out", to: 8, ti: "b" }, { from: 8, fo: "out", to: 4, ti: "a" }, { from: 3, fo: "out", to: 4, ti: "b" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
})();

/* ---- block 27 (v78): Frozen lake, a full texture set (color + normal + roughness) in one graph ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const TP = AF.texturePresets = AF.texturePresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  TP.frozenLake = () => ({ name: "Frozen lake floor: color + normal + roughness + height (tileable set)", cell: 1024, output: "image", seam: "wrap",
    nodes: [
      { id: 1, type: "ax_cells", x: 0, y: 0, preview: true, p: { kind: "crack", freq: 4, jit: 1, thick: 0.015, soft: 0.01, evolve: 0, seed: 3 } },
      { id: 2, type: "st_scratch", x: 0, y: 280, preview: true, p: { n: 70, len: 0.6, w: 0.0018, ang: 15, spread: 30, ivar: 0.7, soft: 0.5, seed: 9 } },
      { id: 3, type: "noise", x: 0, y: 560, preview: true, p: { kind: "fbm", freq: 3, oct: 5, evolve: 0, seed: 4 } },
      { id: 4, type: "max", x: 280, y: 140, preview: true, p: {} },
      { id: 5, type: "constant", x: 0, y: 820, preview: false, p: { value: 0.55 } },
      { id: 6, type: "mul", x: 280, y: 560, preview: true, p: {} },
      { id: 7, type: "add", x: 560, y: 300, preview: true, p: {} },
      { id: 8, type: "oneminus", x: 560, y: 60, preview: true, p: {} },
      { id: 9, type: "output", x: 840, y: 470, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: [[0, "#071c30"], [0.35, "#1f6f9e"], [0.7, "#8fd3f0"], [1, "#f4fcff"]], oname: "BaseColor" } },
      { id: 10, type: "output", x: 840, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "normal", nstr: 4, ngreen: "dx", ntile: true, ramp: GRAY, oname: "N" } },
      { id: 11, type: "output", x: 840, y: 940, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "gray", ramp: GRAY, oname: "R" } },
      { id: 12, type: "output", x: 1120, y: 470, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "gray", ramp: GRAY, oname: "H" } }],
    links: [{ from: 1, fo: "out", to: 4, ti: "a" }, { from: 2, fo: "out", to: 4, ti: "b" }, { from: 3, fo: "out", to: 6, ti: "a" }, { from: 5, fo: "out", to: 6, ti: "b" },
      { from: 6, fo: "out", to: 7, ti: "a" }, { from: 4, fo: "out", to: 7, ti: "b" }, { from: 4, fo: "out", to: 8, ti: "x" },
      { from: 7, fo: "out", to: 9, ti: "value" }, { from: 8, fo: "out", to: 10, ti: "value" }, { from: 4, fo: "out", to: 11, ti: "value" }, { from: 7, fo: "out", to: 12, ti: "value" }] });
})();

/* ---- block 28 (v79): Scorch Mark (decal), Falling Leaves / Petals ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* scorch mark: A = radius, roughness, detail, ember rim ; B = seed, streaks, burn-in (0 = static decal, 1 = grows over the life), 0 ; returns (soot, embers) */
vec2 vg_scorch(vec2 uv, vec4 A, vec4 B){
  vec2 p=uv-0.5; float r=length(p), a=atan(p.y,p.x);
  float g=B.z>0.5 ? 1.-pow(1.-clamp(uT*1.4,0.,1.),2.) : 1.;
  float n=fbm(vec3(p*A.z,1.3), vec3(1e4), 5., B.x);
  float st=B.y*pow(abs(sin(a*7.+n*3.)),6.)*0.25;
  float R=A.x*g*(1.+n*A.y*0.6+st);
  float soot=1.-smoothstep(R*0.6,R,r);
  soot*=0.75+0.25*fbm(vec3(p*A.z*3.,4.1), vec3(1e4), 3., B.x+1.);
  float rim=exp(-pow((r-R*0.85)/(R*0.1+1e-3),2.))*A.w*clamp(0.6+n*1.5,0.,1.5);
  float cool=B.z>0.5 ? 1.-smoothstep(0.5,1.,uT) : 1.;
  return vec2(clamp(soot,0.,1.), clamp(rim*cool,0.,1.)); }
/* falling leaves / petals (loops): A = count, size, fall, sway ; B = seed, flutter, shape (0 leaf, 1 petal, 2 square confetti), 0 */
float vg_leaves(vec2 uv, vec4 A, vec4 B){
  float v=0.; int N=int(clamp(floor(A.x+0.5),1.,40.));
  for(int i=0;i<40;i++){ if(i>=N) break;
    vec4 h=st_hash(vec2(float(i),31.), B.x);
    float age=fract(uT+h.z);
    vec2 c=vec2(h.x+sin(age*TAU*(1.+floor(h.w*2.))+h.y*6.)*A.w*0.1, 1.08-age*A.z*1.16);
    c.x=fract(c.x);
    vec2 d=uv-c; d.x-=floor(d.x+0.5);
    float an=h.y*TAU+age*TAU*B.y*(h.w>0.5?1.:-1.);
    float flip=abs(cos(age*TAU*B.y*1.5+h.x*6.));                 /* turning in 3D: the leaf gets thin */
    d=vec2(dot(d,vec2(cos(an),sin(an))), dot(d,vec2(-sin(an),cos(an))));
    float s=A.y*(0.6+0.6*h.w); d/=s; d.y/=max(flip,0.15);
    float k;
    if(B.z<0.5) k=length(vec2(d.x*0.55,d.y))-0.5+abs(d.x)*0.08;        /* leaf: long ellipse */
    else if(B.z<1.5) k=length(vec2(d.x*0.8,d.y*1.1+0.15*d.x*d.x))-0.45; /* petal */
    else k=max(abs(d.x),abs(d.y))-0.4;                                   /* confetti */
    float shade=0.55+0.45*flip;
    v=max(v,(1.-smoothstep(-0.06,0.06,k))*shade);
  }
  return clamp(v,0.,1.); }
`);
  AF.registerTextureNodes(H => {
    const { R, S } = H;
    return {
      vg_scorch: { title: "Scorch Mark (decal)", cat: "gen", anim: true, kw: "scorch burn mark decal soot burnt ground explosion fire brûlure suie trace",
        desc: "A burnt mark on the ground with soot and glowing embers on its rim: decals under explosions, fire spells and impacts. Burn-in 1 makes it spread then cool over the life. Embers output: the glowing rim.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Soot" }, { n: "embers", t: "f", label: "Embers" }],
        params: [R("rad", "Radius", 0.1, 0.5, 0.005, 0.38, "Size of the mark."), R("rough", "Roughness", 0, 1.5, 0.01, 0.6, "How ragged the edge is."),
          R("det", "Detail", 1, 16, 0.1, 5, "Size of the blotches."), R("streak", "Streaks", 0, 2, 0.01, 0.8, "Spikes of soot thrown outward."),
          R("rim", "Ember rim", 0, 2, 0.01, 1.3, "Glow along the burning edge."), R("burn", "Burn-in", 0, 1, 1, 0, "0 = static decal, 1 = spreads then cools over the animation."),
          R("seed", "Seed", 0, 99, 1, 3, "Another mark.")],
        code: c => { const e = `vg_scorch(vUv, vec4(${c.p("rad")},${c.p("rough")},${c.p("det")},${c.p("rim")}), vec4(${c.p("seed")},${c.p("streak")},${c.p("burn")},0.))`; return { out: `${e}.x`, embers: `${e}.y` }; } },
      vg_leaves: { title: "Falling Leaves / Petals", cat: "gen", anim: true, kw: "leaves petals falling confetti sakura autumn wind feuilles pétales confettis",
        desc: "Leaves, petals or confetti that fall, sway and flip over, looping and wrapping left-right: autumn wind, cherry blossoms, celebrations.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [S("shape", "Shape", [["0", "Leaf"], ["1", "Petal"], ["2", "Confetti"]], "1", "What falls."),
          R("n", "Count", 1, 40, 1, 14, "How many at once."), R("size", "Size", 0.01, 0.25, 0.001, 0.09, "Size of one."),
          R("fall", "Fall", 0.3, 1, 0.01, 1, "How far they fall per loop."), R("sway", "Sway", 0, 2, 0.01, 0.8, "Side to side drift."),
          R("flut", "Flutter", 0, 4, 1, 1, "Turns per loop (whole number)."), R("seed", "Seed", 0, 99, 1, 2, "Other places.")],
        code: c => `vg_leaves(vUv, vec4(${c.p("n")},${c.p("size")},${c.p("fall")},${c.p("sway")}), vec4(${c.p("seed")},${c.p("flut")},${c.p("shape")},0.))` }
    };
  });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {}, TP = AF.texturePresets = AF.texturePresets || {};
  FP.scorchBurn = () => ({ name: "Scorch mark burn-in 4×4 (decal, one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 12, quality: 2,
    nodes: [{ id: 1, type: "vg_scorch", x: 0, y: 0, preview: true, p: { rad: 0.42, rough: 0.6, det: 5, streak: 0.8, rim: 1.3, burn: 1, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#0a0806"], [0.4, "#7a1d00"], [0.75, "#ff7a1a"], [1, "#ffe07a"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "alpha" }, { from: 1, fo: "embers", to: 2, ti: "value" }] });
  FP.sakuraPetals = () => ({ name: "Falling petals 4×4 (loop, wraps)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 16, quality: 2,
    nodes: [{ id: 1, type: "vg_leaves", x: 0, y: 0, preview: true, p: { shape: "1", n: 14, size: 0.09, fall: 1, sway: 0.8, flut: 1, seed: 2 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "color", acut: 0, ramp: [[0, "#c4457a"], [0.6, "#ff9fc4"], [1, "#fff0f6"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
  TP.scorchDecal = () => ({ name: "Scorch mark decal (soot alpha)", cell: 1024, output: "image",
    nodes: [{ id: 1, type: "vg_scorch", x: 0, y: 0, preview: true, p: { rad: 0.38, rough: 0.6, det: 5, streak: 0.8, rim: 0, burn: 0, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "color", acut: 0, ramp: [[0, "#0d0a08"], [1, "#2a2018"]] } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "alpha" }, { from: 1, fo: "out", to: 2, ti: "value" }] });
})();

/* ---- block 29 (v83): Random atlas examples (2×2 like hand-made smoke / electricity sheets: any cell, any order) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]];
  FP.smokeAtlas = () => ({ name: "Smoke puffs atlas 2×2 (Random atlas)", cols: 2, rows: 2, cell: 256, mode: "oneshot", vary: true, stillT: 0.42, varyMoment: 0.25, fps: 8, quality: 2,
    nodes: [{ id: 1, type: "vg_smoke", x: 0, y: 0, preview: true, p: { r0: 0.12, r1: 0.42, det: 3, turb: 0.7, fade: 0.9, ease: 0.6, swirl: 0.6, rise: 0, seed: 2 } },
      { id: 2, type: "gblur", x: 280, y: 0, preview: true, p: {} },
      { id: 3, type: "output", x: 560, y: 0, preview: true, p: { lo: 0.05, hi: 0.6, gamma: 1, poster: 0, edge: 0.04, alphaMode: "gray", ramp: GRAY } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "value" }] });
  FP.electricAtlas = () => ({ name: "Electric arcs atlas 2×2 (Random atlas)", cols: 2, rows: 2, cell: 256, mode: "loop", vary: true, stillT: 0.5, varyMoment: 0, varyTurn: true, fps: 12, quality: 2,
    nodes: [{ id: 1, type: "lg_bolt", x: 0, y: 0, preview: true, p: { ax: 0.2, ay: 0.75, bx: 0.8, by: 0.25, amp: 0.32, freq: 3, rough: 0.75, thick: 0.01, glowW: 0.02, glowA: 0.35, branches: 3, blen: 0.45, seed: 4, flick: 0, taper: true } },
      { id: 2, type: "output", x: 280, y: 0, preview: true, p: { lo: 0.02, hi: 1, gamma: 1, poster: 0, edge: 0.04, alphaMode: "gray", ramp: GRAY } }],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
})();
