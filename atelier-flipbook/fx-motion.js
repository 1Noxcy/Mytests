/* VFX All-in-One · fx-motion.js (v113) — nodes that live in time.
 *   Animated Scatter (as_scatter): one shape stamped many times, every copy with its own birth, life, path, size and spin.
 *   Feedback (fb_feedback): the previous image goes back into the next one (trails, ink, frost). The past is played again for every frame
 *   (runFeedback in index.html), so scrubbing, export and atlas cells always give the same image.
 * GLSL functions are prefixed as_ / fb_. Axes: X right, Y up, 0° = right, 90° = up. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* ---- fx-motion.js ---- */
uvec3 as_pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 as_h(int i, float seed, uint k){ return vec3(as_pcg(uvec3(uint(i)+1u, uint(max(seed,0.)+0.5), k))&uvec3(0xffffffu))/16777215.; }
/* birth of copy i. T = window, life, cycles, random life. Returns (age 0..1 or -1 when not alive, life) */
vec2 as_age(int i, float n, float seed, vec4 T, float order){ vec3 h=as_h(i,seed,1u); float b=(order>0.5 ? (float(i)+0.5)/n : h.x)*T.x, life=max(T.y*(1.-T.w*h.y),1e-3), cy=max(floor(T.z+0.5),1.);
  float ph=uT*cy-b; if(uLoop>0.5){ ph=fract(ph); } else { if(ph<0.) return vec2(-1.,life); if(cy>1.5&&ph+b<cy) ph=fract(ph); }
  float a=ph/life; return vec2(a>=1.||a<0.?-1.:a, life); }
/* where a copy is born, -0.5..0.5 around the center. E = shape, width, height, 0 */
vec2 as_spawn(int i, float n, float seed, vec4 E){ vec3 h=as_h(i,seed,2u); float a=h.x*6.2831853;
  if(E.x<0.5) return vec2(0.); if(E.x<1.5) return vec2(cos(a),sin(a))*sqrt(h.y)*E.yz*0.5; if(E.x<2.5) return vec2(cos(a),sin(a))*E.yz*0.5;
  if(E.x<3.5) return (h.xy-0.5)*E.yz; return vec2((h.x-0.5)*E.y,0.); }
/* path: V = angle, spread (deg), speed, random speed ; W = gravity, drag, sway, sway turns. s = age * life scale. Returns position, velocity */
vec4 as_path(int i, float seed, vec2 p0, vec4 V, vec4 W, float outward, float s){ vec3 h=as_h(i,seed,3u), g=as_h(i,seed,4u);
  float a=radians(V.x+(h.x-0.5)*V.y); if(outward>0.5){ a+=dot(p0,p0)>1e-8 ? atan(p0.y,p0.x)-radians(V.x) : (h.z-0.5)*6.2831853; }
  vec2 d=vec2(cos(a),sin(a)); float sp=V.z*(1.-V.w*h.y), k=max(W.y,0.), e=k<1e-3 ? s : (1.-exp(-k*s))/k, ed=k<1e-3 ? 1. : exp(-k*s);
  float w=6.2831853*(W.w*s+g.x); vec2 q=vec2(-d.y,d.x)*W.z*(0.6+0.8*g.y);
  return vec4(p0+d*sp*e+vec2(0.,-0.5*W.x*s*s)+q*(sin(w)-sin(6.2831853*g.x))*min(s*4.,1.), d*sp*ed+vec2(0.,-W.x*s)+q*cos(w)*6.2831853*W.w); }
float as_ease(float t, float m){ return m<0.5 ? t : (m<1.5 ? t*t : 1.-(1.-t)*(1.-t)); }
/* smooth moving noise, looping on itself (C = cos, sin of the loop) */
float fb_h(vec2 p, float s){ return as_h(int(p.x)*157+int(p.y)*3571+20000, s, 9u).x; }
float fb_n(vec2 p, float per, float s){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per), b=mod(i+1.,per);
  return mix(mix(fb_h(a,s),fb_h(vec2(b.x,a.y),s),f.x),mix(fb_h(vec2(a.x,b.y),s),fb_h(b,s),f.x),f.y); }
float fb_pot(vec2 p, float per, float s, float t){ float a=6.2831853*t; return fb_n(p,per,s)*cos(a)+fb_n(p,per,s+17.)*sin(a)+0.5*(fb_n(p*2.,per*2.,s+31.)*cos(a+2.)+fb_n(p*2.,per*2.,s+47.)*sin(a+2.)); }
vec2 fb_curl(vec2 uv, float sc, float s, float t){ float per=max(floor(sc+0.5),1.), e=0.02; vec2 p=uv*per; return vec2(fb_pot(p+vec2(0.,e),per,s,t)-fb_pot(p-vec2(0.,e),per,s,t), fb_pot(p-vec2(e,0.),per,s,t)-fb_pot(p+vec2(e,0.),per,s,t))/(2.*e); }
`);

  AF.registerTextureNodes(H => {
    const { R, S, C, G, FX_TILE } = H;
    return {
      as_scatter: { title: "Animated Scatter", cat: "gen", anim: true, kw: "animated scatter tile sampler particles sparks bubbles shards debris emitter spawn copies shape burst splatter niagara éparpiller étincelles bulles",
        desc: "A Tile Sampler that moves: stamps the shape you plug in many times, and every copy has its own birth, life, path, size and spin. One small shape becomes sparks, bubbles, shards, leaves or embers. Nothing plugged = a soft dot.",
        inputs: [{ n: "x", t: "f", label: "Shape" }],
        outputs: [{ n: "out", t: "f", label: "" }, { n: "rnd", t: "f", label: "Random" }, { n: "age", t: "f", label: "Age" }],
        params: [G("Copies"),
          R("count", "Count", 1, 128, 1, 24, "How many copies live during the animation. More = slower.", { softMax: 64 }),
          R("seed", "Seed", 0, 99, 1, 3, "Another random draw: births, paths and sizes."),
          S("shape", "Born from", [["0", "A point"], ["1", "A disc"], ["2", "A ring"], ["3", "A box"], ["4", "A line"]], "0", "Where the copies appear."),
          R("areaW", "Area width", 0, 1.5, 0.01, 0.3, "Width of the birth area. 1 = the whole frame.", { when: p => p.shape !== "0" }),
          R("areaH", "Area height", 0, 1.5, 0.01, 0.3, "Height of the birth area. 1 = the whole frame.", { when: p => p.shape !== "0" && p.shape !== "4" }),
          R("offX", "Position X", -0.5, 0.5, 0.005, 0, "Moves the emitter. Positive = right."), R("offY", "Position Y", -0.5, 0.5, 0.005, 0, "Moves the emitter. Positive = up."),
          G("Timing"),
          R("window", "Birth spread", 0, 1, 0.01, 0.6, "0 = every copy is born at the same time (a burst). 1 = born all along the animation (a continuous stream)."),
          S("order", "Birth order", [["0", "Random"], ["1", "One after the other"]], "0", "One after the other: copies are born at regular intervals, in order."),
          R("life", "Life", 0.02, 1, 0.01, 0.6, "How long a copy lives, as a part of the animation. In One-shot, Birth spread + Life = 1 or less keeps the last frame empty."),
          R("lifeR", "Random life", 0, 1, 0.01, 0.3, "Some copies die earlier. 0 = same life for all."),
          R("cycles", "Repeats", 1, 8, 1, 1, "How many times the whole emission plays during the animation. In Loop mode, always seamless."),
          G("Motion"),
          S("dir", "Direction", [["0", "Along the angle"], ["1", "Outward"]], "1", "Outward: away from the emitter's center, in every direction from a point. Along the angle: like a jet."),
          R("angle", "Angle°", -180, 180, 1, 90, "Direction of the jet: 0 = right, 90 = up. With Outward, turns every path by this angle.", { when: p => p.dir === "0" }),
          R("spread", "Spread°", 0, 360, 1, 40, "Random opening around the direction."),
          R("speed", "Speed", 0, 3, 0.01, 0.6, "Distance covered during one life without drag. 1 = the width of the frame.", { softMax: 1.5 }),
          R("speedR", "Random speed", 0, 1, 0.01, 0.5, "Some copies go slower."),
          R("grav", "Gravity", -3, 3, 0.01, 0.4, "Pulls the copies down (positive) or up (negative: bubbles, embers).", { softMin: -1.5, softMax: 1.5 }),
          R("drag", "Drag", 0, 12, 0.1, 2, "Air resistance: fast at first, then slows down. 0 = constant speed."),
          R("sway", "Sway", 0, 0.3, 0.002, 0, "Side to side movement along the path: bubbles, leaves, embers."), R("swayN", "Sway turns", 0, 8, 0.1, 2, "How many swings during one life.", { when: p => +p.sway > 0 }),
          G("Shape of a copy"),
          R("s0", "Size at birth", 0, 1, 0.002, 0.12, "Size of a copy when it appears, as a part of the frame."), R("s1", "Size at death", 0, 1, 0.002, 0.03, "Size of a copy when it dies."),
          S("ease", "Size curve", [["0", "Straight"], ["1", "Slow then fast"], ["2", "Fast then slow"]], "0", "How the size goes from birth to death."),
          R("sizeR", "Random size", 0, 1, 0.01, 0.5, "Some copies are smaller."),
          R("rot", "Turn°", -180, 180, 1, 0, "Starting angle of every copy."), R("rotR", "Random turn", 0, 1, 0.01, 1, "Random starting angle: 1 = any angle."), R("spin", "Spin°", -1440, 1440, 5, 0, "How much a copy turns during its life, half of them the other way.", { softMin: -720, softMax: 720 }),
          C("align", "Follow the path", false, "Turns the copy along its movement (its right side goes first): sparks, arrows, fish."),
          R("stretch", "Stretch", 0, 8, 0.05, 0, "Stretches the copy along its movement, more when it goes fast: streaks of sparks. Turns Follow the path on.", { softMax: 4 }),
          G("Look over life"),
          R("fin", "Fade in", 0, 1, 0.01, 0.05, "Part of the life used to appear."), R("fout", "Fade out", 0, 1, 0.01, 0.4, "Part of the life used to disappear."),
          R("erode", "Erode", 0, 1, 0.01, 0, "Eats the copy from its dark parts while it ages, instead of fading: plug a shape with an inner gradient."),
          R("valR", "Random brightness", 0, 1, 0.01, 0, "Some copies are darker."),
          S("comb", "Combine", [["0", "Maximum"], ["1", "Add (glow)"], ["2", "Over (hides what is behind)"]], "0", "How overlapping copies mix."),
          S("play", "Play the shape", [["0", "Same moment for all"], ["4", "Over each life, 4 images"], ["8", "Over each life, 8 images"]], "0", "When the plugged shape is itself animated: Over each life makes every copy play it from its own birth to its own death (a bubble that pops, a leaf that curls).", { struct: true }), FX_TILE],
        fx: c => {
          const has = c.linked("x"), sl = has ? +c.val("play") || 0 : 0, n = Math.max(1, sl), reads = [];
          const big = () => Math.max(0.02, +c.val("s0") || 0, +c.val("s1") || 0), k = () => Math.max(1, Math.min(12, Math.floor(0.7 / big()))), size = X => Math.max(16, Math.ceil(X.base / k()));
          if (has) for (let j = 0; j < n; j++) { const A = sl ? c.inputAt("x", () => c.time() - (j + 0.5) / n, "life" + j) : c.input("x");
            reads.push(c.stage([A], `outC = fxReduce(${c.tx(A)}, vUv, 0.);`, { size, iters: () => [[k(), 0, 0, 0]] })); }
          const smp = j => `textureLod(${c.tx(reads[j])}, u, 0.).r`;
          let pick = has ? smp(0) : "smoothstep(1.,0.,length(u-0.5)*2.)";
          if (sl) { pick = smp(n - 1); for (let j = n - 2; j >= 0; j--) pick = `(sl<${j + 1}. ? ${smp(j)} : ${pick})`; }
          const D = c.stage(reads, `float seed=${c.p("seed")}, N=clamp(floor(${c.p("count")}+0.5),1.,128.), acc=0., best=-1., rr=0., aa=0.;
  vec4 E=vec4(${c.p("shape")},${c.p("areaW")},${c.p("areaH")},0.), T=vec4(${c.p("window")},${c.p("life")},${c.p("cycles")},${c.p("lifeR")}), V=vec4(${c.p("angle")},${c.p("spread")},${c.p("speed")},${c.p("speedR")}), W=vec4(${c.p("grav")},${c.p("drag")},${c.p("sway")},${c.p("swayN")});
  for(int i=0;i<128;i++){ if(float(i)>=N) break;
    vec2 AL=as_age(i,N,seed,T,${c.p("order")}); float t=AL.x; if(t<0.) continue;
    vec3 h=as_h(i,seed,5u), g=as_h(i,seed,6u); vec4 M=as_path(i,seed,as_spawn(i,N,seed,E),V,W,${c.p("dir")},t);
    float sz=mix(${c.p("s0")},${c.p("s1")},as_ease(t,${c.p("ease")}))*(1.-${c.p("sizeR")}*h.x); if(sz<1e-4) continue;
    vec2 d=vUv-0.5-vec2(${c.p("offX")},${c.p("offY")})-M.xy; if(${c.p("tile")}>0.5) d=fract(d+0.5)-0.5;
    float v=length(M.zw), st=1.+${c.p("stretch")}*v; if(dot(d,d)>sz*sz*st*st*0.5) continue;
    float a=radians(${c.p("rot")}+${c.p("spin")}*t*(h.y<0.5?-1.:1.))+(h.z-0.5)*6.2831853*${c.p("rotR")};
    vec2 q=(${c.p("align")}>0.5||${c.p("stretch")}>0.) && v>1e-5 ? rot2(atan(M.w,M.z)+radians(${c.p("rot")}))*d : rot2(a)*d; q.x/=st; vec2 u=q/sz+0.5;
    if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue; float sl=t*${n}.;
    float s=${pick}; float er=${c.p("erode")}*t; s=clamp((s-er)/max(1.-er,1e-3),0.,1.);
    float al=smoothstep(0.,max(${c.p("fin")},1e-4),t)*(1.-smoothstep(1.-max(${c.p("fout")},1e-4),1.,t)), b=1.-${c.p("valR")}*g.x;
    float w=s*al; if(${c.p("comb")}<0.5) acc=max(acc,w*b); else if(${c.p("comb")}<1.5) acc+=w*b; else acc=mix(acc,b,w);
    if(w>0.02&&(w>best||${c.p("comb")}>1.5)){ best=w; rr=g.y; aa=t; } }
  outC=vec4(min(acc,4.),rr,aa,1.);`);
          const o = `texture(${c.tx(D)}, vUv)`; return c.out([D], { out: `${o}.r`, rnd: `${o}.g`, age: `${o}.b` });
        } },

      fb_feedback: { title: "Feedback", cat: "fx", anim: true, kw: "feedback loop trail trails ink diffuse frost grow growth reaction smear advect previous frame recursive simulation curl traînée encre givre rétroaction",
        desc: "The previous image goes back into the next one: at every step the picture fades, spreads, drifts and swirls a little, then the input is drawn on top. Light trails behind a slash, ink that diffuses in water, frost that grows. Only useful when time passes (Flipbook tab). Guide slows it down where it is dark: plug a noise or veins, and the growth follows them.",
        inputs: [{ n: "x", t: "f", label: "In" }, { n: "g", t: "f", label: "Guide" }],
        outputs: [{ n: "out", t: "f", label: "" }, { n: "trail", t: "f", label: "Trail only" }, { n: "age", t: "f", label: "Age" }],
        params: [G("Memory"),
          R("fade", "Trail length", 0.02, 4, 0.01, 0.5, "How long the picture stays, as a part of the animation. 0.5 = almost gone after half of it. At 4 it practically stays: ink, frost.", { softMax: 1 }),
          S("comb", "Combine", [["0", "Maximum (clean)"], ["1", "Add (glow)"], ["2", "Screen (soft)"]], "0", "How the input is drawn on top of the trail."),
          R("amt", "Input strength", 0, 1, 0.01, 1, "Brightness of the input when it enters the trail."),
          G("Movement"),
          R("dx", "Drift X", -2, 2, 0.01, 0, "The trail slides right (positive) or left, in frames per animation.", { softMin: -1, softMax: 1 }), R("dy", "Drift Y", -2, 2, 0.01, 0, "The trail rises (positive) or falls, in frames per animation.", { softMin: -1, softMax: 1 }),
          R("zoom", "Zoom", -3, 3, 0.01, 0, "The trail grows away from the center (positive) or falls into it (negative).", { softMin: -1.5, softMax: 1.5 }), R("turn", "Turn°", -720, 720, 1, 0, "The trail turns around the center. Positive = counterclockwise.", { softMin: -360, softMax: 360 }),
          R("swirl", "Swirl", 0, 2, 0.01, 0.15, "Curls the trail like smoke or ink (curl noise).", { softMax: 1 }), R("sscale", "Swirl size", 1, 16, 1, 4, "Number of curls across the frame. Higher = smaller curls."), R("sevo", "Swirl evolution", 0, 4, 1, 1, "How much the curls change during the animation. Whole numbers loop."), R("seed", "Seed", 0, 99, 1, 2, "Another set of curls."),
          G("Spread"),
          R("blur", "Diffuse", 0, 64, 0.5, 4, "The trail gets blurry with time, in pixels of a 512 px frame, over the whole animation.", { softMax: 32 }),
          R("grow", "Grow", 0, 1.5, 0.01, 0, "The edge moves outward, in frames per animation: frost, burning paper, a stain. Use it with a long Trail length and a Guide.", { softMax: 0.8 }),
          G("Quality"),
          S("steps", "Steps", [["16", "16"], ["32", "32"], ["64", "64"], ["96", "96"]], "32", "How many images of the past are replayed over the whole animation. A fast shape needs more steps, or its trail looks like separate copies. Slower to compute."),
          S("res", "Resolution", [["1", "Full"], ["2", "Half (faster)"], ["4", "Quarter (draft)"]], "2", "Size of the trail picture. The input itself stays sharp on the main output."), FX_TILE],
        fx: c => {
          const guided = c.linked("g"), names = guided ? ["x", "g"] : ["x"], A = c.input("x"), t = c.p("tile");
          const F = c.feedback(names, (src, prev) => `float dt=uArg.z; vec2 e=1./vec2(textureSize(${prev},0)), c=vUv-0.5; float s=max(1.+${c.p("zoom")}*dt,0.2); vec2 q=rot2(radians(${c.p("turn")}*dt))*c/s+0.5-vec2(${c.p("dx")},${c.p("dy")})*dt;
  float gd=${guided ? `clamp(fxS(${src[1]},vUv,${t}).r,0.,1.)` : "1."};
  if(${c.p("swirl")}>0.) q-=fb_curl(vUv,${c.p("sscale")},${c.p("seed")},floor(${c.p("sevo")}+0.5)*uT)*${c.p("swirl")}*dt*gd;
  float in01=${t}>0.5||(q.x>=0.&&q.y>=0.&&q.x<=1.&&q.y<=1.) ? 1. : 0.;
  vec4 p=fxS(${prev},q,${t});
  float br=${c.p("blur")}/512.*sqrt(dt); if(br>0.){ vec2 r=vec2(max(br,e.x)); float w=min(br*br/(e.x*e.x),1.)*0.5; float b=0.; for(int i=0;i<8;i++){ float a=0.7853982*float(i)+uArg.x*0.4; b+=fxS(${prev},q+vec2(cos(a),sin(a))*r,${t}).r; } p.r=mix(p.r,b/8.,w); }
  float gr=${c.p("grow")}*dt*gd; if(gr>0.){ float r=max(gr,e.x), k=min(gr/e.x,1.), m=p.r; for(int i=0;i<12;i++){ float a=0.5235988*float(i)+uArg.x*0.3; m=max(m,fxS(${prev},q+vec2(cos(a),sin(a))*r,${t}).r); } p.r=mix(p.r,m,k); }
  p.r*=in01*pow(0.05,dt/max(${c.p("fade")},1e-3)); if(uArg.x<0.5) p=vec4(0.);
  float x=clamp(fxS(${src[0]},vUv,${t}).r,0.,4.)*${c.p("amt")}, v=${c.p("comb")}<0.5 ? max(p.r,x) : ${c.p("comb")}<1.5 ? min(p.r+x*min(dt*16.,1.),4.) : 1.-(1.-min(p.r,1.))*(1.-min(x,1.)*min(dt*32.,1.));
  float age=v>0.08 ? (p.r>0.05 ? p.g+dt : 0.) : 0.; outC=vec4(v,min(age,4.),p.r,1.);`,
          { size: X => Math.max(32, Math.ceil(X.base / (+c.val("res") || 1))), steps: loop => ({ steps: Math.max(4, Math.min(96, +c.val("steps") || 32)), warm: loop ? Math.min(2, Math.max(0.25, (+c.val("fade") || 0) * 1.5)) : 0 }) });
          const o = `fxS(${c.tx(F)}, vUv, ${t})`, a = `fxS(${c.tx(A)}, vUv, ${t}).r`;
          return c.out([A, F], { out: `(${c.p("comb")}<0.5 ? max(${o}.r, ${a}*${c.p("amt")}) : ${o}.r)`, trail: `${o}.b`, age: `clamp(${o}.g,0.,1.)` });
        } }
    };
  });
})();
