/* VFX All-in-One · fx-volume.js (v125) — Volume Smoke (vl_smoke): a small cloud in 3D, seen from the front.
 * Every pixel walks through the cloud (28 steps at most) and adds up its thickness, its light, its own shadow and its fire: smoke, dust and fireballs with real volume.
 * To stay light: the 3D noise is read in one small 256 px picture drawn once (one read per octave, no noise computed per step),
 * a pixel outside the cloud stops at once, and the walk stops as soon as nothing is visible behind.
 * GLSL functions are prefixed vl_ and use as_h of fx-motion.js. X right, Y up. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* ---- fx-volume.js ---- */
/* the noise picture: R = one slice, G = the next one (shifted by 37, 17). It repeats every 255 texels, so a read never crosses a border */
vec4 vl_pic(vec2 uv){ vec2 i=floor(uv*256.), a=mod(i,255.), b=mod(i+vec2(37.,17.),255.); return vec4(as_h(int(a.x)+int(a.y)*256,3.,11u).x, as_h(int(b.x)+int(b.y)*256,3.,11u).x, 0., 1.); }
/* smooth 3D noise, 0..1, one texture read */
float vl_n(sampler2D s, vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f); vec2 r=textureLod(s,(mod(i.xy+vec2(37.,17.)*i.z,255.)+f.xy+0.5)/256.,0.).rg; return mix(r.x,r.y,f.z); }
const mat3 VL_M=mat3(0.,0.8,0.6,-0.8,0.36,-0.48,-0.6,-0.48,0.64);   // turns the noise between two octaves: no visible grid
/* the cloud at q (1 = its radius): x = density, y = how deep in a fold. N = billow size, octaves, turbulence, erosion ; O = offset of the noise */
vec2 vl_d(sampler2D s, vec3 q, vec4 N, vec3 O, int oct){ float d=length(q); if(d>1.5) return vec2(0.);
  d+=(vl_n(s,q*1.4+O.zxy)-0.5)*0.55*N.z; vec3 w=VL_M*q*N.x+O; w.xy+=(vl_n(s,w*0.7+9.)-0.5)*0.7; float n=0., a=0.5, k=0.;
  for(int i=0;i<5;i++){ if(i>=oct) break; n+=a*abs(2.*vl_n(s,w)-1.); k+=a; a*=0.52; w=VL_M*w*2.03+vec3(1.7,9.2,4.1); } n/=k;   // rounded lumps with sharp folds between them
  return vec2(clamp((0.82-d+(n-0.42)*1.15*N.z-N.w*(1.55-1.7*n))*4.5,0.,1.), n); }
/* A = radius, height ratio, density, detail ; N as above ; L = to the light ; H = heat now, how deep it goes, shadow, ambient. out: light, heat, opacity */
vec4 vl_march(sampler2D s, vec2 p, vec4 A, vec4 N, vec3 O, vec3 L, vec4 H){
  vec2 q=p/max(A.x,1e-3); q.y/=max(A.y,0.05); float b=2.-dot(q,q); if(b<=0.) return vec4(0.);
  float z1=sqrt(b), st=2.6/28., tr=1., li=0., he=0.; int oct=int(A.w+0.5);
  for(int i=0;i<28;i++){ float z=1.3-(float(i)+0.5)*st; if(abs(z)>z1) continue; vec3 r=vec3(q,z); vec2 d=vl_d(s,r,N,O,oct); if(d.x<=0.004) continue;
    float sh=0.; for(int j=1;j<=3;j++) sh+=vl_d(s,r+L*0.16*float(j),N,O,2).x;
    float a=1.-exp(-d.x*A.z*st*7.), up=0.5+0.5*clamp(r.y,-1.,1.), l=exp(-sh*H.z)*0.72+H.w*(0.35+0.65*up);
    float h=clamp(H.x*1.9-length(r)*H.y+(0.4-d.y)*1.5,0.,1.);
    li+=tr*a*l; he+=tr*a*h; tr*=1.-a; if(tr<0.02) break; }
  float al=1.-tr; return vec4(clamp(li/max(al,1e-3),0.,1.), clamp(he/max(al,1e-3),0.,1.), clamp(al*1.03,0.,1.), 1.); }
`);
  AF.registerTextureNodes(H => {
    const { R, G } = H;
    return {
      vl_smoke: { title: "Volume Smoke", cat: "gen", anim: true, kw: "volume volumetric smoke cloud dust explosion fireball puff poof billow 3d pyro fire raymarch simulation fumée nuage poussière explosion volumique",
        desc: "A real 3D cloud with its own light and shadow: smoke, dust, explosion. It swells fast, then breaks into wisps, for a One-shot flipbook or a Random atlas. Light shades the smoke, Heat is the fire inside, Fire + smoke is both in one value: plug it in Value with a ramp that goes from smoke colors (left third) to fire colors, and plug Opacity in Alpha.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "Fire + smoke" }, { n: "light", t: "f", label: "Light" }, { n: "heat", t: "f", label: "Heat" }, { n: "alpha", t: "f", label: "Opacity" }],
        params: [G("Cloud"),
          R("r0", "Start size", 0.01, 0.5, 0.005, 0.08, "Radius at the start, as a part of the frame."), R("r1", "End size", 0.05, 0.5, 0.005, 0.33, "Radius at the end. Above 0.36 the cloud can touch the border of the frame."),
          R("punch", "Punch", 1, 8, 0.1, 3.5, "How fast it swells at the start: 1 = steady, 4 and more = an explosion."), R("tall", "Height", 0.2, 2, 0.01, 1, "Height compared with the width: 0.5 = a low cloud of dust, 1.4 = a tall plume."),
          R("rise", "Rise", -0.3, 0.5, 0.005, 0.05, "How far it drifts up during the animation."), R("dens", "Density", 0.2, 8, 0.05, 3.5, "Low = haze, high = thick smoke with a sharp outline."),
          G("Relief"),
          R("bil", "Billow size", 1, 8, 0.1, 2.6, "Low = a few big lumps, high = many small ones."), R("det", "Detail", 1, 5, 1, 4, "Number of layers of smaller and smaller lumps. Each one costs a little time."), R("turb", "Turbulence", 0, 1.5, 0.01, 0.75, "How far the lumps stick out. 0 = a smooth ball."),
          R("roll", "Roll", 0, 4, 0.01, 1, "How much the lumps churn during the animation."), R("seed", "Seed", 0, 99, 1, 1, "Another cloud."),
          G("Light"),
          R("az", "Light angle°", -180, 180, 1, 120, "Where the light comes from: 0 = right, 90 = above, 180 = left."), R("el", "Light height°", -90, 90, 1, 35, "0 = from the side (strong relief), 90 = from the camera (flat)."),
          R("shad", "Shadow", 0, 4, 0.05, 1.1, "How dark the smoke is on the side away from the light."), R("amb", "Ambient", 0, 1, 0.01, 0.28, "Light that comes from everywhere: lifts the shadows."),
          G("Fire"),
          R("fire", "Heat", 0, 1.5, 0.01, 1, "Fire at the start. 0 = only smoke."), R("cool", "Cool down", 0.05, 1, 0.01, 0.5, "When the fire has gone out, as a part of the animation."), R("core", "Fire inside", 0, 2, 0.01, 0.75, "Low = the whole cloud burns, high = the fire stays in the middle and in the folds."),
          G("End"),
          R("fade", "Fade from", 0, 1, 0.01, 0.4, "When the cloud starts to break into wisps. 1 = never (for a still or a Random atlas).")],
        fx: c => { const p = c.p;
          const N = c.stage([], "outC=vl_pic(vUv);", { size: () => 256 });
          const D = c.stage([N], `float t=clamp(uT,0.,1.), e=1.-pow(1.-t,${p("punch")}), R=mix(${p("r0")},${p("r1")},e), f=${p("fade")}, x=f>=1.?0.:clamp((t-f)/(1.-f),0.,1.), z=radians(${p("az")}), y=radians(${p("el")}), sd=${p("seed")};
  outC=vl_march(${c.tx(N)}, vUv-0.5-vec2(0.,(t-0.5)*${p("rise")}), vec4(R,${p("tall")},${p("dens")}*(1.-0.75*x),${p("det")}), vec4(${p("bil")},0.,${p("turb")},x*1.25), vec3(sd*7.3+3.,sd*3.1+40.-t*${p("roll")},sd*5.7+20.+t*${p("roll")}*0.6), vec3(cos(y)*cos(z),cos(y)*sin(z),sin(y)), vec4(${p("fire")}*(1.-smoothstep(0.,max(${p("cool")},0.02),t)),${p("core")},${p("shad")},${p("amb")}));
  outC.b*=1.-smoothstep(0.8,0.97,x); outC.a=mix(outC.r*0.33,1.,outC.g*outC.g)*step(0.001,outC.b);`);
          const o = `texture(${c.tx(D)}, vUv)`; return c.out([D], { out: `${o}.a`, light: `${o}.r`, heat: `${o}.g`, alpha: `${o}.b` }); } }
    };
  });
})();
