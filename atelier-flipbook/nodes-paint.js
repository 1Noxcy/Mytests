/* VFX All-in-One · nodes-paint.js (v133) — extension module (see mesh-core.js for the contract).
 * Painted shapes for stylised effects: what used to need a Custom Code node is now a node with settings.
 * Every GLSL function is prefixed pt_. Everything tiles in U when it says so, so a still texture can flow in a material (Panner). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureGlsl || !AF.registerTextureNodes) return;

  AF.registerTextureGlsl(`
/* ---- nodes-paint.js ---- */
float pt_h(float i, float s){ return hcell(vec3(i,s,3.),s).x; }
/* Wave crest: A = count, height, height random, lean ; B = base, width, wisps, seed. Returns (depth under the border, wisps) */
vec2 pt_crest(vec2 uv, vec4 A, vec4 B){ float n=max(1.,floor(A.x+0.5)), x=uv.x*n, c=floor(x), d=B.x-uv.y, w=0.;
  for(int j=-2;j<=2;j++){ float i=mod(c+float(j),n); vec3 h=hcell(vec3(i,1.,3.),B.w), g=hcell(vec3(i,2.,3.),B.w);
    float hh=max(A.y*(1.-A.z*h.y),1e-3), cx=c+float(j)+0.5+(h.x-0.5)*0.7, y=clamp((uv.y-B.x)/hh,0.,1.2), wd=B.y*(0.6+0.8*h.z);
    float dx=x-cx-A.w*y*y*wd; float s=dx*sign(A.w+1e-4); float k=clamp(1.-abs(dx)/(wd*(s>0.?0.55:1.35)),0.,1.);
    d=max(d,B.x+hh*k*k*(s>0.?1.:mix(1.,k,0.5))-uv.y);
    float u=(cx-x+A.w*wd*0.6)*sign(A.w+1e-4)/(wd*(1.4+1.4*g.x)); if(u>0.&&u<1.){ float yc=B.x+hh*(0.98+0.5*g.y*sin(u*3.1)-0.55*u*u); w=max(w,(1.-u)*smoothstep(0.,0.12,u)*(1.-smoothstep(0.3,1.,abs(uv.y-yc)/(0.05*A.y*(1.-u)+0.002)))); } }
  return vec2(d,w*step(0.001,B.z)*clamp(B.z*(0.4+w),0.,1.)); }
/* Curved strokes: A = count, length, length random, thickness ; B = bend, waves, low, high ; C = glow, dots, seed, pairs */
float pt_strokes(vec2 uv, vec4 A, vec4 B, vec4 C){ float n=max(1.,floor(A.x+0.5)), o=0.;
  for(int q=0;q<24;q++){ float i=float(q); if(i>=n) break; float c=C.w>0.5?floor(i*0.5):i, m=C.w>0.5?ceil(n*0.5):n; vec3 h=hcell(vec3(c,3.,3.),C.z), g=hcell(vec3(i,4.,3.),C.z);
    float dir=C.w>0.5 ? (mod(i,2.)>0.5?1.:-1.) : (g.z>0.5?1.:-1.); float x=(fract(uv.x-(c+0.7*h.x)/m+0.5)-0.5)*dir, len=A.y*(1.-A.z*g.x), u=x/len, su=clamp(u,0.,1.);
    float f=B.y*(0.6+0.8*h.y), am=B.x*(0.4+0.6*g.y)*(h.z>0.5?1.:-1.)*dir, y=uv.y-mix(B.z,B.w,h.y*h.y)-am*sin(su*f)-0.02*g.x*u;
    float d=abs(y)/sqrt(1.+pow(am*f*cos(u*f)/len*0.8,2.)), th=A.w*mix(1.,0.18,pow(su,0.6)), k=smoothstep(-0.03,0.05,u)*smoothstep(1.,0.5,u)*mix(1.,0.4,su);
    o+=(exp(-pow(d/max(th,1e-4),2.))+0.4*C.x*exp(-d/(th*2.+0.002)))*k; }
  for(int q=0;q<24;q++){ float i=float(q); if(i>=C.y) break; vec3 h=hcell(vec3(i,6.,3.),C.z); vec2 z=vec2(fract(uv.x-h.x+0.5)-0.5,uv.y-mix(B.z,B.w,h.y)); o+=smoothstep(0.006,0.002,length(z)*(1.+h.z)); }
  return clamp(o,0.,1.); }
/* Random bars: A = count, width, width random, soft ; seed. Returns (mask, random number of the bar on top) */
vec2 pt_bars(vec2 uv, vec4 A, float seed){ float n=max(1.,floor(A.x+0.5)), m=0., id=0., aa=max(A.w*A.y/n,0.0008);
  for(int q=0;q<32;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,8.,3.),seed); float w=0.5*A.y/n*mix(1.,2.*h.y*h.y,A.z), d=abs(fract(uv.x-(i+0.9*h.x)/n+0.5)-0.5), k=1.-smoothstep(w-aa,w+aa,d); if(k>m){ m=k; } if(k>0.5) id=h.z; }
  return vec2(m,id); }
/* Tongues: strokes that leave the bottom. A = count, height, height random, width ; B = lean, wave, sharp, seed. 1 in the heart of a stroke, 0 outside */
float pt_tongues(vec2 uv, vec4 A, vec4 B){ float n=max(1.,floor(A.x+0.5)), o=0.;
  for(int q=0;q<48;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,9.,3.),B.w), g=hcell(vec3(i,10.,3.),B.w);
    float hh=max(A.y*(1.-A.z*(1.-h.y*h.y)),1e-3), y=uv.y/hh; if(y>=1.) continue; float bx=B.x*(g.x*2.-1.)*hh*y*y+B.y*0.12*hh*sin(y*(3.+3.*g.y)+6.28*g.z)*y;
    float d=abs(fract(uv.x-(i+0.9*h.x)/n-bx+0.5)-0.5), w=0.5*A.w/n*(0.5+h.z)*pow(1.-y,B.z); o=max(o,clamp((w-d)/max(w*0.9,0.0015),0.,1.)*smoothstep(1.,0.97,y)); }
  return o; }
`);

  AF.registerTextureNodes(H => {
    const { R, S, C } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing.");
    const vk = (c, ...k) => k.length === 1 ? c.p(k[0]) : `vec${k.length}(${k.map(q => c.p(q)).join(",")})`;
    return {
      pt_crest: { title: "Wave Crest", cat: "gen", kw: "wave crest foam water border shore edge froth hook manga vague écume crête",
        desc: "The border of a wave: solid below, crests that lean and hook on top, thin wisps behind them. Tiles in U: put it on a strip of mesh and let it flow with Speed X.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("count", "Crests", 1, 16, 1, 4, "How many crests across the frame. Whole number: it tiles."), R("base", "Base height", 0, 1, 0.01, 0.3, "Everything under this height is solid."), R("height", "Crest height", 0, 1, 0.01, 0.35, "How high the tallest crest rises above the base."),
          R("hrand", "Height random", 0, 1, 0.01, 0.6, "0 = all the same height."), R("width", "Crest width", 0.1, 1.5, 0.01, 0.8, "Width of a crest, as a part of the space between two of them."), R("lean", "Lean", -2, 2, 0.01, 0.8, "Bends the tips: a hook that is about to break. Negative = to the left."),
          R("wisp", "Wisps", 0, 2, 0.01, 1, "Thin strokes of foam that leave the tips."), R("soft", "Edge blur", 0, 0.3, 0.002, 0.01, "Softens the border."), SEED],
        code: c => { const e = `pt_crest(${c.in("uv")}, ${vk(c, "count", "height", "hrand", "lean")}, ${vk(c, "base", "width", "wisp", "seed")})`; return { out: `(max(smoothstep(0.,max(${c.p("soft")},1e-3),${e}.x),smoothstep(0.25,0.5,${e}.y)))`, depth: `clamp(${e}.x,0.,1.)` }; } },
      pt_strokes: { title: "Curved Strokes", cat: "gen", kw: "strokes threads lines calligraphy gold swirl curl hook energy brush traits filaments",
        desc: "Threads thrown across the picture: a thick start, a long thin tail that bends. Magic lines, threads of gold in water, wind. Tiles in U.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Strokes", 1, 24, 1, 12, "How many threads."), C("pairs", "In pairs", true, "Two threads leave the same point, one to each side."), R("len", "Length", 0.02, 0.8, 0.005, 0.22, "Length of the longest thread. 1 = the whole width."), R("lrand", "Length random", 0, 1, 0.01, 0.7, "0 = all the same length."),
          R("thick", "Thickness", 0.0005, 0.05, 0.0005, 0.0065, "Thickness at the start of the thread. It gets thinner to its tail."), R("bend", "Bend", 0, 0.4, 0.005, 0.1, "How far the thread goes up and down."), R("waves", "Curls", 0, 12, 0.1, 3.5, "How many times it turns. 2 = a simple curve, 6 = a snake."),
          R("low", "Lowest", 0, 1, 0.01, 0.12, "The lowest place where a thread can start."), R("high", "Highest", 0, 1, 0.01, 0.6, "The highest place where a thread can start."), R("glow", "Glow", 0, 2, 0.01, 0.4, "A soft light around the threads."), R("dots", "Dots", 0, 24, 1, 9, "Small points of light between the threads."), SEED],
        code: c => `pt_strokes(${c.in("uv")}, ${vk(c, "count", "len", "lrand", "thick")}, ${vk(c, "bend", "waves", "low", "high")}, ${vk(c, "glow", "dots", "seed", "pairs")})` },
      pt_bars: { title: "Random Bars", cat: "gen", kw: "bars stripes vertical lines barcode laser beam column speed barres rayures",
        desc: "Vertical bars of every width, at random places: the light inside a laser column, a hologram, a barcode. Tiles in U: put it on a cylinder and let it turn with Speed X. Plug a Rotator into UV for bars that lie down.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("id", "Random")],
        params: [R("count", "Bars", 1, 32, 1, 12, "How many bars across the frame."), R("width", "Width", 0.02, 1, 0.01, 0.4, "Width of a bar, as a part of the space between two of them."), R("wrand", "Width random", 0, 1, 0.01, 0.8, "0 = all the same. 1 = hairlines next to wide bands."), R("soft", "Edge blur", 0, 1, 0.01, 0, "Softens both sides of each bar."), SEED],
        code: c => { const e = `pt_bars(${c.in("uv")}, ${vk(c, "count", "width", "wrand", "soft")}, ${c.p("seed")})`; return { out: `(${e}.x)`, id: `(${e}.y)` }; } },
      pt_tongues: { title: "Tongues", cat: "gen", kw: "tongues flames grass blades spikes strokes foot of a beam roots fire herbe langues flammes",
        desc: "Strokes that leave the bottom of the picture and end in a thin tip: flames at the foot of a beam, grass, spikes, roots. Tiles in U. The value is 1 in the heart of a stroke, 0 outside.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Strokes", 1, 48, 1, 20, "How many strokes across the frame."), R("height", "Height", 0.02, 1, 0.01, 0.8, "Height of the tallest one."), R("hrand", "Height random", 0, 1, 0.01, 0.8, "0 = all the same height."), R("width", "Width", 0.05, 3, 0.01, 0.9, "Width at the foot, as a part of the space between two of them."),
          R("lean", "Lean", 0, 1.5, 0.01, 0.15, "Bends the tips to the left or to the right, at random."), R("wave", "Wave", 0, 2, 0.01, 0.2, "Makes the strokes snake, like roots or burnt branches."), R("sharp", "Taper", 0.2, 3, 0.05, 0.9, "Low = a wide stroke with a short tip. High = thin almost everywhere."), SEED],
        code: c => `pt_tongues(${c.in("uv")}, ${vk(c, "count", "height", "hrand", "width")}, ${vk(c, "lean", "wave", "sharp", "seed")})` }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    pt_crest: "The white border of a wave, of a wall of water or of a puddle: put it on a strip of mesh along the edge and let it flow with Speed X in the Effect workspace.",
    pt_strokes: "Threads of gold in water, magic calligraphy, gusts of wind: a still texture that flows (Speed X), with a dissolve to make the threads appear one after the other.",
    pt_bars: "The bars of light of a laser, of a hologram or of a scan: use the Random output to give each bar its own color, and two layers with two Speed X so that they cross.",
    pt_tongues: "The flames at the foot of a beam or of a wall of fire, grass, roots: put it on a short cylinder with an upward distortion and the flames live without a flipbook."
  });
})();
