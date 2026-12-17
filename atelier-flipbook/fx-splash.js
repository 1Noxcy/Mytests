/* VFX All-in-One · fx-splash.js — "Splash" generator: paint / ink / blood / water splatters.
 * A wobbly core blob + tapered spikes (with a drop at the tip) + flying droplets shaped like tears, all smooth-unioned
 * like a liquid. Optional direction (impact on a wall) and growth over the life (impact flipbook).
 * Also: a texture preset "Paint splat" and a flipbook preset "Splash impact 4×4". */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;

  AF.registerTextureGlsl(`
/* ---- fx-splash.js ---- */
float sp_smin(float a, float b, float k){ float h=clamp(0.5+0.5*(b-a)/max(k,1e-5),0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float sp_eout(float t){ t=clamp(t,0.,1.); return 1.-(1.-t)*(1.-t)*(1.-t); }
/* A = size, spikes, spike length, spike width ; B = drops, drop size, spread, wobble ;
   C = center x, center y, direction (deg), direction amount ; D = seed, softness, growth (0 static, 1 over the life), grow time
   E = wobble detail, spike wobble, spike length variation, spike thickness at the tip
   F = tip orbs (share 0..1), orb width, orb length, orb wobble ; G = droplet length, droplet wobble, orb distance, droplet size variation */
float sp_splash(vec2 uv, vec4 A, vec4 B, vec4 C, vec4 D, vec4 E, vec4 F, vec4 G){
  float g = D.z<0.5 ? 1. : sp_eout(uT/max(D.w,0.02));                  // core and spikes
  float gd = D.z<0.5 ? 1. : sp_eout(uT/max(D.w*1.6,0.02));              // droplets keep flying a bit longer
  if(g<=0.0005) return 0.;
  float seed=D.x, R0=max(A.x,0.005), R=R0*g;
  float da=radians(C.z), amt=clamp(C.w,0.,1.); vec2 dv=vec2(cos(da),sin(da));
  vec2 p=uv-0.5-C.xy+dv*amt*R0*0.9;   // a directional splash is pushed back so the whole spray stays inside the frame
  /* General form: off-center toward the impact direction, wobbly outline (Wobble detail = how many bumps) */
  vec2 pc=p-dv*amt*R*0.35; float th=atan(pc.y,pc.x); vec2 cs=vec2(cos(th),sin(th)); float wf=max(E.x,0.1);
  float wob=pnoise(vec3(cs*2.2*wf+11.,0.5),vec3(256.),seed)*0.8+pnoise(vec3(cs*5.5*wf+31.,1.5),vec3(256.),seed)*0.35;
  float sd=length(pc)-R*(1.+B.w*wob);
  float k=0.22*R0;
  /* Spikes, and the orb at their tip */
  for(int i=0;i<48;i++){ if(float(i)>=A.y) break;
    vec4 h=hpart(i,seed,11u), h2=hpart(i,seed,13u);
    float a=da+(h.x-0.5)*TAU*(1.-amt*0.8);
    vec2 dir=vec2(cos(a),sin(a)); vec2 q=vec2(dot(p,vec2(-dir.y,dir.x)),dot(p,dir)-R*0.55);
    float lv=mix(0.62,0.25+1.1*h.y*h.y,clamp(E.z,0.,1.));                                  // Length variation: 0 = all spikes the same length
    float L=(R*0.45+A.z*R0*lv*(1.+amt*0.6*max(dot(dir,dv),0.)))*g;
    float r1=A.w*R0*0.22*(0.45+0.8*h.z), r2=r1*clamp(E.w,0.02,1.);
    /* Spike wobble: the spike bends like a liquid jet (more toward its tip) */
    float bend=E.y*R0*0.16*(sin(q.y/R0*(4.+5.*h2.x)+h2.y*TAU)+0.5*sin(q.y/R0*(9.+7.*h2.z)+h2.w*TAU));
    float tL=clamp(q.y/max(L,1e-4),0.,1.);
    vec2 qb=vec2(q.x-bend*tL*tL,q.y);
    sd=sp_smin(sd,sdUnevenCapsule(qb,r1,r2,max(L,1e-4)),k*0.6);
    if(h.w<F.x){   // orb at the tip
      float rt=r1*(0.55+0.5*h2.x)*1.1, ow=max(F.y,0.05), ol=max(F.z,0.05);
      float yc=L+rt*(0.6+G.z*1.4)*ol, bc=E.y*R0*0.16*(sin(yc/R0*(4.+5.*h2.x)+h2.y*TAU)+0.5*sin(yc/R0*(9.+7.*h2.z)+h2.w*TAU));
      vec2 o=q-vec2(bc,yc); o/=vec2(ow,ol);
      float oa=atan(o.y,o.x), ow2=1.+F.w*0.45*(sin(oa*3.+h2.z*TAU)*0.6+sin(oa*5.+h2.w*TAU)*0.4);
      sd=sp_smin(sd,(length(o)-rt*ow2)*min(ow,ol),rt*0.9);
    }
  }
  /* Droplets: tears pointing back to the center */
  for(int j=0;j<96;j++){ if(float(j)>=B.x) break;
    vec4 h=hpart(j,seed,23u), h2=hpart(j,seed,29u);
    float a=da+(h.x-0.5)*TAU*(1.-amt*0.85)+G.y*(h2.x-0.5)*0.6;
    vec2 dir=vec2(cos(a),sin(a));
    float dist=R0*(1.1+B.z*(0.15+1.8*h.y))*gd*(1.+amt*0.5*max(dot(dir,dv),0.))*(1.+G.y*0.35*(h2.y-0.5));
    float sv=mix(0.65,0.2+1.8*h.z*h.z*h.z,clamp(G.w,0.,1.));                                      // Size variation: 0 = all drops the same size
    float s=B.y*R0*0.16*sv*(0.35+0.65*gd);
    vec2 q=vec2(dot(p,vec2(-dir.y,dir.x)),-(dot(p,dir)-dist));
    q.x+=G.y*s*0.6*sin(q.y/max(s,1e-4)*1.7+h2.z*TAU);                                            // Droplet wobble: bent, uneven drops
    float qa=atan(q.y,q.x), dw=1.+G.y*0.3*sin(qa*3.+h2.w*TAU);
    sd=sp_smin(sd,sdUnevenCapsule(q,s*dw,s*0.35,s*(0.6+2.4*h.w)*(0.5+B.z*0.4)*max(G.x,0.)),s*0.6);
  }
  float soft=max(D.y*0.04,0.0012);
  return 1.-smoothstep(-soft,soft,sd);
}
`);

  AF.registerTextureNodes(H => {
    const { R, S } = H, G = H.G || (label => ({ t: "group", label }));
    const LIFE = { when: p => p.grow === "life" };
    return {
      sp_splash: { title: "Splash", cat: "gen", anim: true, kw: "splash splatter splat paint ink blood water drops droplets impact éclaboussure tache goutte peinture sang encre",
        desc: "Generates splashes and splatters: a wobbly blob, sharp spikes with an orb at their tip, and droplets thrown around like tears. Settings come in groups: General form, Spikes, Tip orbs, Droplets, each with its own wobble. Paint, ink, blood or water impacts. Use Direction for a splash on a wall, and Growth = Over the life for an impact flipbook (then add an Erosion node to make it dry up / vanish).",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }],
        params: [
          G("General form"),
          R("size", "Size", 0.02, 0.45, 0.005, 0.16, "Radius of the central blob (the white part in the middle). 0.15 leaves room for the spikes and drops inside the frame."),
          R("wobble", "Wobble", 0, 1, 0.01, 0.35, "Irregular outline of the blob. 0 = perfect circle, 0.4 = natural liquid."),
          R("wdet", "Wobble detail", 0.3, 3, 0.01, 1, "How many bumps the outline has. 0.5 = a few big lobes, 2 = many small ripples."),
          R("spread", "Spread", 0, 2, 0.01, 0.9, "How far the droplets fly from the center."),
          R("cx", "Center X", -0.5, 0.5, 0.005, 0, "Moves the splash left (negative) or right (positive)."),
          R("cy", "Center Y", -0.5, 0.5, 0.005, 0, "Moves the splash down (negative) or up (positive)."),
          R("dir", "Direction°", -180, 180, 1, 90, "Direction the liquid is thrown toward, in degrees (0 = right, 90 = up). Only used when Direction amount > 0."),
          R("damt", "Direction amount", 0, 1, 0.01, 0, "0 = splashes all around (seen from above). 0.6 = most spikes and drops go one way, like a hit on a wall or a thrown liquid."),
          R("soft", "Softness", 0, 1, 0.01, 0.15, "Edge blur. 0 = crisp vector-like edge, 0.3 = soft."),
          R("seed", "Seed", 0, 99, 1, 3, "Changes the random layout. Make several variations by changing only the seed."),
          G("Spikes"),
          R("spikes", "Spikes", 0, 48, 1, 14, "Number of sharp spikes around the blob. 0 = a round puddle, 20+ = violent impact."),
          R("slen", "Spike length", 0, 2, 0.01, 0.8, "How far the spikes reach, compared to the blob size."),
          R("swid", "Spike width", 0.1, 2, 0.01, 0.8, "Thickness of the spikes at their base. Thin = fast splash, thick = heavy paint."),
          R("stip", "Tip thickness", 0.02, 1, 0.01, 0.28, "Thickness of a spike at its end, compared to its base. 0.1 = needle, 1 = straight jet."),
          R("svar", "Length variation", 0, 1, 0.01, 1, "0 = all spikes the same length (a star), 1 = short and long spikes mixed, like a real splash."),
          R("swob", "Spike wobble", 0, 1, 0.01, 0, "Bends the spikes like liquid jets (more toward their tip). 0 = straight."),
          G("Tip orbs"),
          R("tips", "Orbs", 0, 1, 0.01, 0.65, "Share of the spikes that end with a round drop (orb). 0 = no orb, 1 = every spike."),
          R("tw", "Orb width", 0.05, 3, 0.01, 1, "Width of the orbs (across the spike)."),
          R("tl", "Orb length", 0.05, 3, 0.01, 1, "Length of the orbs (along the spike). Above 1 = drops stretched outward."),
          R("tgap", "Orb distance", 0, 2, 0.01, 0.6, "How far the orb sits past the end of its spike. 0 = merged into the tip, 1 = almost detached."),
          R("twob", "Orb wobble", 0, 1, 0.01, 0, "Uneven orb outline. 0 = round drops."),
          G("Droplets"),
          R("drops", "Droplets", 0, 96, 1, 30, "Number of small drops thrown around."),
          R("dsize", "Droplet size", 0.1, 3, 0.01, 1, "Size of the droplets."),
          R("dvar", "Size variation", 0, 1, 0.01, 1, "0 = all drops the same size, 1 = a few big ones and many small ones, like real splatter."),
          R("dlen", "Droplet length", 0, 3, 0.01, 1, "Length of the tail of each drop. 0 = round dots, 2 = long streaks."),
          R("dwob", "Droplet wobble", 0, 1, 0.01, 0, "Bent, uneven drops, scattered a little more irregularly."),
          G("Animation"),
          S("grow", "Growth", [["static", "Static"], ["life", "Over the life"]], "static", "Static: the finished splash (a decal or a single texture). Over the life: it bursts out from nothing at the start of the animation, like an impact (droplets keep flying a bit longer)."),
          R("gtime", "Burst time", 0.02, 1, 0.01, 0.3, "Part of the animation the burst takes. 0.3 = fast impact, then it stays (add an Erosion node to make it vanish).", LIFE)
        ],
        code: c => `sp_splash(vUv, vec4(${c.p("size")},${c.p("spikes")},${c.p("slen")},${c.p("swid")}), vec4(${c.p("drops")},${c.p("dsize")},${c.p("spread")},${c.p("wobble")}), vec4(${c.p("cx")},${c.p("cy")},${c.p("dir")},${c.p("damt")}), vec4(${c.p("seed")},${c.p("soft")},${c.p("grow")},${c.p("gtime")}), vec4(${c.p("wdet")},${c.p("swob")},${c.p("svar")},${c.p("stip")}), vec4(${c.p("tips")},${c.p("tw")},${c.p("tl")},${c.p("twob")}), vec4(${c.p("dlen")},${c.p("dwob")},${c.p("tgap")},${c.p("dvar")}))` }
    };
  });

  /* curve on the node: the burst (fx-curves.js) */
  const addCurve = () => { if (AF.curves && AF.curves.SPECS && !AF.curves.SPECS.sp_splash) AF.curves.SPECS.sp_splash = n => n.p.grow !== "life" ? null :
    ({ label: "Burst", band: true, lo: 0, hi: 1, f: t => { const u = Math.max(0, Math.min(1, t / Math.max(+n.p.gtime || 0.3, 0.02))); return 1 - Math.pow(1 - u, 3); } }); };
  addCurve(); setTimeout(addCurve, 0);

  /* ---- presets ---- */
  const TP = AF.texturePresets = AF.texturePresets || {};
  TP.paintSplat = () => ({ name: "Paint splat (Splash)", cell: 1024, output: "image",
    nodes: [
      { id: 1, type: "sp_splash", x: 0, y: 0, preview: true, p: { size: 0.15, spikes: 16, slen: 0.9, swid: 0.8, drops: 34, dsize: 1, spread: 1, wobble: 0.35, soft: 0.08, seed: 3 } },
      { id: 2, type: "output", x: 300, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0.02, alphaMode: "gray", ramp: [[0, "#000000"], [1, "#ffffff"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });

  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.splashImpact = () => ({ name: "Splash impact 4×4 (bursts, then dries up)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 16, quality: 2,
    nodes: [
      { id: 1, type: "sp_splash", x: 0, y: 0, preview: true, p: { size: 0.13, spikes: 18, slen: 1, swid: 0.75, drops: 36, dsize: 1.1, spread: 1.1, wobble: 0.4, soft: 0.1, seed: 7, grow: "life", gtime: 0.3 } },
      { id: 2, type: "noise", x: 0, y: 360, preview: true, p: { kind: "fbm", freq: 5, oct: 3, evolve: 0, seed: 4 } },
      { id: 3, type: "ero_node", x: 260, y: 360, preview: true, p: { mode: "life", e0: 0, e1: 1, curve: 3, soft: 0.2, edgeW: 0.08, inv: false } },
      { id: 4, type: "mul", x: 520, y: 120, preview: true, p: {} },
      { id: 5, type: "output", x: 780, y: 120, preview: true, p: { lo: 0.02, hi: 0.6, gamma: 1, poster: 0, edge: 0.03, alphaMode: "color", acut: 0, ramp: [[0, "#3a0508"], [0.55, "#8e0f14"], [1, "#d8323a"]] } }
    ],
    links: [{ from: 2, fo: "out", to: 3, ti: "mask" }, { from: 1, fo: "out", to: 4, ti: "a" }, { from: 3, fo: "out", to: 4, ti: "b" }, { from: 4, fo: "out", to: 5, ti: "value" }] });
})();
