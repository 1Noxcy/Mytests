/* Atelier Flipbook · fx-tools.js — texture tools borrowed from Substance Designer and IlluGen, for VFX textures:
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
        params: [R("amount", "Intensity", -128, 128, 0.5, 24, "How far the smear travels, in pixels of a 512 px frame. Negative = the other way (uphill)."), MODE,
          R("angle", "Angle°", -180, 180, 1, 0, "Turns the smear direction. 0 = straight down the slopes. 90 = around the bumps (that is the Curl Flow node)."), SAMPLES, TILE],
        fx: slopeFx },
      st_curl: { title: "Curl Flow", cat: "fx", kw: "curl noise flow swirl vortex smoke fluid advect illugen tourbillon fumée fluide",
        desc: "Swirls In around the bumps of a noise (Flow map), like smoke carried by a fluid. This is the curl noise trick from IlluGen: the slope of the noise, turned 90°, used as the direction of a blur. Animate Intensity (stopwatch) or use an evolving noise for moving smoke.",
        inputs: [IN2[0], { n: "slope", t: "f", label: "Flow (noise)" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("amount", "Intensity", -128, 128, 0.5, 40, "How far the swirl carries the pixels, in pixels of a 512 px frame. Negative = turns the other way."), MODE,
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
