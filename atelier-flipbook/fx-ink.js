/* VFX All-in-One · fx-ink.js (v117, v118: Soft end) — ink.
 *   Ink Smoke (ik_smoke): ink that behaves like thin smoke. Threads of ink are carried by a swirling flow: a dash, a burst, a ring, or any shape plugged in.
 *   Ink Splat (ik_splat): an ink stain: lobes, needles, drops, drips, paper edge.
 *   Brush Stroke (ik_brush): one stroke of a sumi-e brush, wet at the start and dry at the end, that draws itself.
 *   Ink Bleed (ik_bleed): any mask drunk by wet paper.
 * Made to stay light on a phone: the flow is drawn once in a small 256 px picture, then every pixel only reads it (no noise computed per pixel, no long loop of shapes).
 * GLSL functions are prefixed ik_ and use as_h / fb_n of fx-motion.js. Axes: X right, Y up, 0° = right, 90° = up. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;
  (AF.fxGlsl = AF.fxGlsl || []).push(`
/* ---- fx-ink.js ---- */
/* the small flow picture: R, G = big and small swirls (stream functions), B, A = two grains used for the threads. Everything tiles on the frame */
vec2 ik_gr(vec2 p, float s){ float a=6.2831853*as_h(int(p.x)*157+int(p.y)*3571+20000, s, 9u).x; return vec2(cos(a),sin(a)); }
float ik_gn(vec2 p, float per, float s){ vec2 i=floor(p), f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.), a=mod(i,per), b=mod(i+1.,per);
  return mix(mix(dot(ik_gr(a,s),f),dot(ik_gr(vec2(b.x,a.y),s),f-vec2(1.,0.)),u.x),mix(dot(ik_gr(vec2(a.x,b.y),s),f-vec2(0.,1.)),dot(ik_gr(b,s),f-1.),u.x),u.y); }
vec4 ik_field(vec2 uv, float curls, float det, float t, float seed){ float f=max(floor(curls+0.5),1.), g=f*3., a=6.2831853*t;
  float b=ik_gn(uv*f,f,seed)*cos(a)+ik_gn(uv*f,f,seed+17.)*sin(a), s=ik_gn(uv*g,g,seed+31.)*cos(a+2.)+ik_gn(uv*g,g,seed+47.)*sin(a+2.);
  float n=0.5+ik_gn(uv*8.,8.,seed+61.)*0.85+ik_gn(uv*16.,16.,seed+67.)*0.4, m=0.5+ik_gn(uv*8.,8.,seed+71.)*0.85+ik_gn(uv*16.,16.,seed+79.)*0.4; return vec4(b,s*det,n,m); }
/* its curl: XY = big swirls, ZW = small ones, about -1..1 */
vec4 ik_curl(sampler2D s, vec2 uv, float curls){ float e=1./float(textureSize(s,0).x), f=max(floor(curls+0.5),1.);
  vec2 y=fxS(s,uv+vec2(0.,e),1.).rg-fxS(s,uv-vec2(0.,e),1.).rg, x=fxS(s,uv+vec2(e,0.),1.).rg-fxS(s,uv-vec2(e,0.),1.).rg;
  return vec4(y.x,-x.x,y.y,-x.y)/(2.*e*f)*vec4(1.,1.,0.5,0.5); }
/* goes back up the flow: where was the ink that is now at uv? */
/* st = the swirls are st times longer along the angle (M = turn to it) */
vec2 ik_back(sampler2D v, vec2 uv, vec2 off, float amp, mat2 M, float st, float small){ vec2 q=M*(uv-0.5); if(amp<=0.) return uv; for(int i=0;i<16;i++){ vec4 c=fxS(v,q/vec2(st,1.)+0.5+off,1.); q-=(c.xy+c.zw*small)*vec2(1.,1./st)*amp*0.0625; } return q*M+0.5; }
/* threads: x = body with soft streaks, y = thin lines. p = along, across */
/* calm (0..1) = old ink: only the big threads are left, wide and soft */
vec2 ik_thread(sampler2D n, vec2 p, float sharp, float calm){ sharp=mix(sharp,min(sharp,2.5),calm); float a=fxS(n,p,1.).b, b=fxS(n,p*2.+vec2(0.31,0.17),1.).a, c=fxS(n,p*vec2(1.,3.)+vec2(0.7,0.4),1.).b;
  vec3 g=vec3(a,b,c), w=fwidth(g)*sharp, l3=pow(max(1.-abs(g*2.-1.)*1.6,0.),vec3(sharp))/(1.+w*w*10.);   // a thread thinner than a pixel fades instead of breaking into dots
  float l=dot(l3,vec3(1.,0.7,0.45)*mix(vec3(1.),vec3(1.1,0.35,0.),calm));
  return vec2(smoothstep(0.25,0.8,a*0.6+b*0.4), l); }
/* old ink spreads: a disc blur whose radius follows the age (a), in uv. 2 rings, 16 reads */
vec4 ik_melt(sampler2D s, vec2 uv, float rad){ vec4 c=fxS(s,uv,0.); float r=rad*c.a, e=1./float(textureSize(s,0).x); if(r<e*0.5) return c; vec4 o=c*1.5; float n=1.5;
  for(int i=0;i<16;i++){ float a=2.3999632*float(i)+0.5, k=sqrt((float(i)+0.5)/16.); vec4 v=fxS(s,uv+vec2(cos(a),sin(a))*r*k,0.); float w=1.-0.6*k; o+=v*w; n+=w; } o/=n; o.a=c.a; return o; }
float ik_smin(float a, float b, float k){ float h=max(k-abs(a-b),0.)/max(k,1e-5); return min(a,b)-h*h*k*0.25; }
/* scattered drops: 3 sizes of cells, one drop at most per cell. amt = quantity, reach = how far, el = how long, V = direction (unit vector * amount). Distance in uv */
float ik_drops(vec2 p, float reach, float size, float amt, float el, vec2 V, float seed){ float d=1.; float ce=0.13*size;
  for(int l=0;l<3;l++){ vec2 g=floor(p/ce);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=g+vec2(float(i),float(j)); int id=int(c.x+64.)+int(c.y+64.)*131+l*40009; vec3 h=as_h(id,seed,21u), k=as_h(id,seed,22u);
      vec2 o=(c+0.2+0.6*h.xy)*ce; float r=length(o); vec2 dir=o/max(r,1e-5); float far=clamp(r/max(reach*(1.+0.4*dot(dir,V)),1e-4),0.,2.);
      if(h.z>amt*(1.-far)*(l==0?0.35:l==1?0.55:0.8)*mix(1.,2.2*pow(max(dot(dir,V)/max(length(V),1e-4),0.),5.),min(length(V),1.))) continue;
      vec2 q=p-o; q=vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x))); float s=ce*(0.08+0.3*k.x*k.x), e=1.+el*k.y*2.; q.x/=e; q.y*=1.+0.35*(q.x/s)*step(0.,-q.x)*min(el,1.); d=min(d,length(q)-s); }
    ce*=0.55; }
  return d; }
/* fibers of the paper, about -1..1 */
float ik_paper(vec2 uv, float s){ return ik_gn(uv*14.,14.,s)+0.7*ik_gn(uv*vec2(37.,31.),4096.,s+3.)+0.5*ik_gn(uv*83.,4096.,s+5.); }
`);

  AF.registerTextureNodes(H => {
    const { R, S, C, G } = H;
    return {
      ik_smoke: { title: "Ink Smoke", cat: "gen", anim: true, kw: "ink smoke wispy wisps wisp dash trail streak sumi-e tendrils threads fluid burst puff plume encre fumée filaments volutes traînée",
        desc: "Ink that behaves like thin smoke: threads of black ink carried by swirls, thick where it is fresh and torn into wisps where it is old. A dash, a burst, a ring, or any shape you plug in. Body and Threads are given apart, to color them separately or to pack them in two channels. For black ink in Unreal, use a Translucent material: Additive cannot darken.", inputs: [{ n: "x", t: "f", label: "Shape" }],
        outputs: [{ n: "out", t: "f", label: "" }, { n: "core", t: "f", label: "Body" }, { n: "wisps", t: "f", label: "Threads" }, { n: "age", t: "f", label: "Age" }],
        params: [G("Shape"),
          S("form", "Form", [["dash", "Dash"], ["burst", "Burst"], ["ring", "Ring"], ["in", "The plugged shape"]], "dash", "What the ink draws. Dash: a stroke that shoots along the angle, sharp in front and torn into wisps behind. Burst: a puff from the center. Ring: a circle that opens. The plugged shape: whatever is in Shape (a mask, a rune, a slash) turns into ink smoke."),
          S("play", "Life", [["once", "Appears, then dissolves"], ["flow", "Flows forever"]], "once", "Appears, then dissolves: one dash or one puff, for a One-shot flipbook. Flows forever: the head stays in place and the ink streams behind it, for a Loop flipbook (trail of a character or a projectile, plume)."),
          R("len", "Length", 0.05, 1.2, 0.01, 0.8, "Length of the dash, or diameter of the burst and of the ring. 1 = the whole frame.", { when: p => p.form !== "in" }), R("wid", "Thickness", 0.01, 0.6, 0.005, 0.1, "Thickness of the ink where it is fresh, as a part of the frame.", { when: p => p.form === "dash" || p.form === "ring" }),
          R("angle", "Angle°", -180, 180, 1, 0, "Direction of the dash: 0 = right, 90 = up. Also the direction of Stretch."), R("offX", "Position X", -0.5, 0.5, 0.005, 0, "Moves the ink. Positive = right."), R("offY", "Position Y", -0.5, 0.5, 0.005, 0, "Moves the ink. Positive = up."),
          G("Smoke"),
          R("curl", "Curl", 0, 1, 0.01, 0.3, "How far the swirls carry the ink. 0 = a clean brush line, 0.3 = smoke, 0.6 and more = chaos."), R("curls", "Curl size", 1, 12, 1, 3, "Number of big swirls across the frame. Low = long lazy wisps, high = nervous smoke."), R("det", "Small curls", 0, 2, 0.01, 0.35, "Adds swirls three times smaller on top of the big ones."), R("stretch", "Stretch", 0.5, 6, 0.05, 2.5, "Makes the swirls longer along the angle: 1 = round swirls (puff), 2 to 4 = long wisps left by speed (dash)."), R("evolve", "Evolution", 0, 4, 1, 1, "How much the swirls change during the animation. Whole numbers loop."),
          R("spread", "Spread", 0, 4, 0.01, 1.2, "How much the ink widens as it gets old."), R("dx", "Drift X", -1, 1, 0.01, 0, "The old ink slides right (positive) or left, like wind."), R("dy", "Drift Y", -1, 1, 0.01, 0, "The old ink rises (positive) or sinks."),
          G("Ink"),
          R("threads", "Threads", 1, 40, 1, 12, "How many threads the ink is made of."), R("sharp", "Fineness", 1, 16, 0.1, 6, "Low = soft folds of smoke, high = hair-thin threads."), R("wispy", "Wispy", 0, 1, 0.01, 0.7, "0 = full, soft smoke. 1 = the ink opens into separate threads as it gets old."), R("dens", "Density", 0.1, 8, 0.05, 4, "How black the ink is. Low = diluted, high = solid."),
          R("soft", "Soft end", 0, 1, 0.01, 0.7, "How the ink ends. 0 = it breaks into fine, sharp threads. 1 = the threads get wide, soft and pale, like ink melting in water."),
          R("draw", "Draw time", 0.02, 1, 0.01, 0.3, "Part of the animation the dash, the burst or the ring takes to shoot out. Short = fast.", { when: p => p.play === "once" && p.form !== "in" }), R("life", "Dissolve time", 0.05, 1, 0.01, 0.65, "How long the ink needs to dissolve once it is there, as a part of the animation. Draw time + Dissolve time = 1 or less leaves the last frame empty.", { when: p => p.play === "once" }), S("layers", "Layers", [["1", "1"], ["2", "2"], ["3", "3"]], "2", "Sheets of ink on top of each other. More = richer folds, slower to compute. 2 is enough on a phone.", { struct: true }), R("seed", "Seed", 0, 99, 1, 3, "Another random draw.")],
        fx: c => {
          const has = c.linked("x"), src = has ? c.input("x") : null, L = +c.val("layers") || 1, p = c.p;
          const F = c.stage([], `outC=ik_field(vUv,${p("curls")},${p("det")},floor(${p("evolve")}+0.5)*uT,${p("seed")});`, { size: () => 256 });
          const V = c.stage([F], `outC=ik_curl(${c.tx(F)},vUv,${p("curls")});`, { size: () => 256 });
          const D = c.stage([F, V].concat(has ? [src] : []), `float form=${p("form")}, flow=${p("play")}, t=flow>0.5?uT:uT+0.02, len=max(${p("len")},0.01), wid=max(${p("wid")},0.004), td=max(${p("draw")},0.01), life=max(${p("life")},0.02);
  vec2 off=vec2(${p("offX")},${p("offY")}), dr=vec2(${p("dx")},${p("dy")}); mat2 M=rot2(radians(${p("angle")}));
  vec2 P=M*(vUv-0.5-off); float u=clamp(t/td,0.,1.), go=1.-(1.-u)*(1.-u), a=0.;
  float x=P.x/len+0.5, r=length(P)/(0.5*len);
  if(form<0.5) a = flow>0.5 ? 1.-x : (t-td*(1.-sqrt(clamp(1.-x,0.,1.))))/life; else if(form<2.5) a = flow>0.5 ? r : t/life; else a = flow>0.5 ? 0.6 : t/life;
  vec2 bd=min(vUv,1.-vUv); float bm=smoothstep(0.,0.16,min(bd.x,bd.y));   // the flow dies near the border: the ink stays in the frame
  float A=clamp(a,0.,1.), calm=${p("soft")}*smoothstep(0.15,0.75,A), acc=0., cor=0., thr=0.;
  for(int k=0;k<${L};k++){ float fk=float(k);
    vec2 q=ik_back(${c.tx(V)},vUv-dr*A*A,vec2(0.37,0.21)*fk,${p("curl")}*pow(A,0.8)*(1.-0.4*calm)*(1.+0.35*fk)*bm,M,max(${p("stretch")},0.2),1.-calm*0.7);
    vec2 Q=M*(q-0.5-off); float X=Q.x/len+0.5, E=0., w=wid*0.5*(1.+${p("spread")}*A)*(1.-0.18*fk); vec2 T;
    if(form<0.5){ float h=flow>0.5?1.:go, tip=clamp((h-X)*len/(wid*2.5),0.,1.), tail=smoothstep(0.,0.25,X);
      w*=sqrt(tip)*(0.25+0.75*tail); E=X>h||X<0. ? 0. : exp(-pow(abs(Q.y)/max(w,1e-4),2.)*1.2)*smoothstep(0.,0.06,X);
      T=vec2(X*0.35+(flow>0.5?-t:0.)+fk*0.37, Q.y*${p("threads")}/8./(1.+${p("spread")}*A*0.6)+0.5+fk*0.23); }
    else { float rr=length(Q)/(0.5*len), g=flow>0.5?1.:1.-pow(1.-u,3.), th=atan(Q.y,Q.x)/6.2831853;
      T=vec2(rr*0.3-(flow>0.5?t:0.)+fk*0.37, th*max(floor(${p("threads")}/3.+0.5),1.)+fk*0.23);
      if(form<1.5){ float R=g*(0.75+0.5*fxS(${c.tx(F)},vec2(0.13+fk*0.2,th*2.),1.).b); E=1.-smoothstep(R*0.35,max(R,1e-3),rr); }
      else if(form<2.5){ float R=g*0.8; E=exp(-pow((rr-R)*0.5*len/max(w,1e-4),2.)*1.2); T=vec2(th*2.,rr*len*${p("threads")}/16.+fk*0.23); }
      else { E=${has ? `fxS(${c.tx(src)},q,0.).r*step(0.,min(q.x,q.y))*step(max(q.x,q.y),1.)` : "0."}; T=vec2(Q.x*0.35+fk*0.37,Q.y*${p("threads")}/8.); } }
    float J=length(fwidth(q))/max(length(fwidth(vUv)),1e-7); E/=1.+J*J*mix(0.025,0.05,calm);   // ink stretched too thin fades, like the real one
    vec2 s=ik_thread(${c.tx(F)},T,${p("sharp")},calm); float W=${p("wispy")}, m=clamp(W*(0.35+A*1.4),0.,1.), dis=A*A*A;
    float body=E*mix(1.,s.x,m)*(1.-m*0.75), line=E*s.y*m; body=max(body-dis*0.9,0.); line*=1.-clamp((A-0.45)/0.55,0.,1.);
    cor+=body; thr+=line; }
  float al=1.-exp(-(cor+thr)*${p("dens")}/${L}.*1.6); 
  outC=vec4(al,1.-exp(-cor*${p("dens")}),1.-exp(-thr*${p("dens")}),A);`);
          const Z = c.stage([D], `outC=ik_melt(${c.tx(D)},vUv,${p("soft")}*0.016);`);
          const o = `texture(${c.tx(Z)}, vUv)`; return c.out([Z], { out: `${o}.r`, core: `${o}.g`, wisps: `${o}.b`, age: `${o}.a` });
        } },

      ik_splat: { title: "Ink Splat", cat: "gen", anim: true, kw: "ink splat stain blot spot drop drops drip splatter sumi-e calligraphy paper tache encre goutte coulure éclaboussure",
        desc: "An ink stain on paper: an uneven blot, fine needles thrown around, drops of three sizes, and drips that run down if you want. The edge follows the fibers of the paper and the pigment gathers at the border, like real ink. Seed gives another stain: perfect for a Random atlas. For paint, blood or water with big rounded drops, see Splash.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }, { n: "mask", t: "f", label: "Mask" }, { n: "rim", t: "f", label: "Edge" }],
        params: [G("Blot"),
          R("size", "Size", 0, 0.45, 0.005, 0.17, "Radius of the blot. 0 = only the drops."), R("wob", "Uneven", 0, 1, 0.01, 0.6, "0 = a perfect disc, 1 = a torn stain."), R("lobes", "Lobes", 2, 16, 1, 5, "Number of bumps around the blot."),
          R("offX", "Position X", -0.5, 0.5, 0.005, 0, "Moves the stain. Positive = right."), R("offY", "Position Y", -0.5, 0.5, 0.005, 0, "Moves the stain. Positive = up."),
          G("Splatter"),
          R("needles", "Needles", 0, 48, 1, 16, "Number of thin points that shoot out of the blot."), R("nlen", "Needle length", 0, 2, 0.01, 0.8, "How far they reach, compared to the size of the blot."), R("nwid", "Needle width", 0.1, 3, 0.01, 1, "Thickness of a needle where it leaves the blot."),
          R("drops", "Drops", 0, 1, 0.01, 0.55, "Quantity of drops thrown around."), R("dsize", "Drop size", 0.3, 3, 0.01, 1, "Size of the drops."), R("reach", "Reach", 0.05, 0.7, 0.005, 0.42, "How far the drops fly, as a part of the frame."), R("el", "Drop length", 0, 2, 0.01, 0.5, "0 = round drops, 1 and more = drops stretched by speed."),
          R("angle", "Angle°", -180, 180, 1, 0, "Direction of the throw: 0 = right, 90 = up. Used when Throw is above 0."), R("damt", "Throw", 0, 1, 0.01, 0, "0 = all around (a drop falling straight down). 1 = everything flies along the angle (a brush flicked at a wall)."),
          G("Drips"),
          R("drips", "Drips", 0, 10, 1, 0, "Number of runs of ink going down, for a stain on a wall."), R("dlen", "Drip length", 0, 0.8, 0.005, 0.3, "Longest run, as a part of the frame.", { when: p => +p.drips > 0 }),
          G("Ink and paper"),
          R("rough", "Paper", 0, 1, 0.01, 0.3, "How much the edge follows the fibers of the paper. 0 = clean vector edge."), R("bleed", "Bleed", 0, 1, 0.01, 0.15, "Width of the pale halo of wet ink around the stain."), R("wash", "Wash", 0, 1, 0.01, 0.35, "0 = solid black. 1 = watery ink: pale in the middle, dark at the border, with grain."),
          G("Animation"),
          S("grow", "Growth", [["static", "Static"], ["life", "Over the life"]], "static", "Static: the finished stain (decal, Random atlas). Over the life: the drop hits, the ink bursts out, then the drips run."),
          R("gtime", "Burst time", 0.02, 1, 0.01, 0.2, "Part of the animation the burst takes. The halo and the drips keep going after it.", { when: p => p.grow === "life" }),
          R("seed", "Seed", 0, 99, 1, 4, "Another stain.")],
        fx: c => { const p = c.p;
          const D = c.stage([], `float live=${p("grow")}, seed=${p("seed")}, u=clamp((uT+0.03)/max(${p("gtime")},0.02),0.,1.), g=live>0.5?1.-pow(1.-u,3.):1., slow=live>0.5?1.-pow(1.-clamp(uT*1.15,0.,1.),2.):1.;
  float sz=${p("size")}, S=sz*(0.25+0.75*g); vec2 P=vUv-0.5-vec2(${p("offX")},${p("offY")}); float an=radians(${p("angle")}), am=${p("damt")}; vec2 dv=vec2(cos(an),sin(an));
  float pap=ik_paper(vUv,seed+9.), sd=1.; vec2 pb=P-dv*am*S*0.25; float r=length(pb), th=atan(pb.y,pb.x)/6.2831853+0.5, lb=floor(${p("lobes")}+0.5);
  if(sz>0.002){ float w=ik_gn(vec2(th*lb,0.5),lb,seed)*1.1+ik_gn(vec2(th*lb*3.,1.5),lb*3.,seed+2.)*0.45; sd=r-S*(0.92+${p("wob")}*w); }
  float K=floor(${p("needles")}+0.5);
  if(K>0.5&&sz>0.002) for(int l=0;l<2;l++) for(int i=-1;i<=1;i++){ float ci=floor(th*K+float(l)*0.5)+float(i), id=mod(ci,K); vec3 h=as_h(int(id)+l*977,seed,31u); float a=((ci+0.5-float(l)*0.5+(h.x-0.5)*0.7)/K-0.5)*6.2831853; vec2 d=vec2(cos(a),sin(a));
    float al=dot(pb,d), y=dot(pb,vec2(-d.y,d.x)), ln=S*(0.7+${p("nlen")}*(0.2+1.9*h.y*h.y*h.y)*max(1.+am*1.6*dot(d,dv),0.15)), q=clamp(al/max(ln,1e-4),0.,1.), wd=sz*${p("nwid")}*(0.05+0.1*h.z);
    y+=sin(al/max(sz,0.01)*3.+h.z*6.28)*sz*0.02*q; float tip=wd*pow(1.-q,1.3)+sz*0.012*step(q,0.999); sd=ik_smin(sd, max(abs(y)-tip, al-ln), sz*0.09);
    if(h.z>0.55) sd=min(sd,length(vec2((al-ln*1.09)/1.6,y))-sz*(0.02+0.035*h.x)*g); }
  if(${p("drops")}>0.) sd=min(sd,ik_drops(P/max(g,0.05),${p("reach")},${p("dsize")},${p("drops")},${p("el")},dv*am,seed)*max(g,0.05));
  float N=floor(${p("drips")}+0.5); if(N>0.5){ float W=max(sz*1.5,0.05), x=(P.x/W+0.5)*N; for(int i=-1;i<=1;i++){ float ci=floor(x)+float(i); if(ci<0.||ci>=N) continue; vec3 h=as_h(int(ci),seed,41u); float cx=((ci+0.25+0.5*h.x)/N-0.5)*W, L=${p("dlen")}*(0.25+0.75*h.y)*(live>0.5?slow*slow:1.), wd=0.0035+0.006*h.z, y=-P.y-S*0.45, yb=clamp(y,0.,L), xx=P.x-cx+sin(y*30.+h.z*6.)*0.0015;
    float cap=length(vec2(xx,y-yb))-wd*(1.-0.35*yb/max(L,1e-3)); cap=ik_smin(cap,length(vec2(xx,(y-L)*0.7))-wd*1.35,0.006); if(L>0.004) sd=ik_smin(sd,cap,0.02); } }
  sd+=pap*${p("rough")}*0.0085; float e=max(length(fwidth(vUv))*0.55,0.0008), m=1.-smoothstep(-e,e,sd), bw=${p("bleed")}*0.09*slow+1e-4;
  float halo=pow(clamp(1.-sd/(bw*(1.+pap*0.8)),0.,1.),2.)*step(1e-3,${p("bleed")}), rim=m*exp(min(sd,0.)/0.009), wa=${p("wash")};
  float tone=mix(1.,clamp(0.42+0.16*pap+0.75*exp(min(sd,0.)/0.014)+0.25*exp(min(sd,0.)/0.06),0.,1.),wa); outC=vec4(max(m*tone,halo*0.45),m,rim,1.);`);
          const o = `texture(${c.tx(D)}, vUv)`; return c.out([D], { out: `${o}.r`, mask: `${o}.g`, rim: `${o}.b` });
        } },

      ik_brush: { title: "Brush Stroke", cat: "gen", anim: true, kw: "brush stroke sumi-e calligraphy ink bristle dry brush slash paint swoosh pinceau trait encre calligraphie coup",
        desc: "One stroke of a big ink brush: loaded with ink at the start, dry and streaky at the end, straight or curved. It can draw itself and dissolve hair by hair, for an ink slash. Along and Across are the UVs of the stroke: use them to color it or to scroll a noise inside.",
        inputs: [], outputs: [{ n: "out", t: "f", label: "" }, { n: "u", t: "f", label: "Along" }, { n: "v", t: "f", label: "Across" }],
        params: [G("Stroke"),
          R("len", "Length", 0.05, 2.5, 0.01, 0.82, "Length of the stroke. 1 = the width of the frame.", { softMax: 1.5 }), R("wid", "Width", 0.01, 0.6, 0.005, 0.17, "Width of the brush."), R("bend", "Bend°", -340, 340, 1, 0, "Curves the stroke: 0 = straight, 120 = a slash, 330 = an ensō circle. Positive bulges up."),
          R("angle", "Angle°", -180, 180, 1, 0, "Direction of the stroke: 0 = to the right, 90 = up."), R("offX", "Position X", -0.5, 0.5, 0.005, 0, "Moves the stroke. Positive = right."), R("offY", "Position Y", -0.5, 0.5, 0.005, 0, "Moves the stroke. Positive = up."),
          R("t0", "Start taper", 0, 1, 0.01, 0.1, "Length over which the brush lands on the paper."), R("t1", "End taper", 0, 1, 0.01, 0.4, "Length over which the brush lifts off."), R("wob", "Hand shake", 0, 1, 0.01, 0.25, "Small changes of width and position, so it looks drawn by hand."),
          G("Bristles"),
          R("hairs", "Bristles", 2, 60, 1, 20, "Number of streaks across the brush."), R("dry", "Dryness", 0, 1, 0.01, 0.6, "0 = the brush never runs out of ink. 1 = only streaks are left at the end."), R("edge", "Rough edge", 0, 1, 0.01, 0.5, "How much the sides are torn."), R("spat", "Splatter", 0, 1, 0.01, 0.2, "Drops thrown along the stroke."),
          G("Animation"),
          S("grow", "Drawing", [["static", "Finished stroke"], ["life", "Draws itself, then dissolves"]], "static", "Finished stroke: a texture for a slash mesh or a decal. Draws itself: a One-shot flipbook."),
          R("draw", "Draw time", 0.02, 1, 0.01, 0.25, "Part of the animation the brush takes to cross the paper.", { when: p => p.grow === "life" }), R("hold", "Hold", 0, 1, 0.01, 0.35, "Moment when the ink starts to go away, from the start of the stroke to its end.", { when: p => p.grow === "life" }),
          R("seed", "Seed", 0, 99, 1, 2, "Another stroke.")],
        fx: c => { const p = c.p;
          const D = c.stage([], `float seed=${p("seed")}, len=max(${p("len")},0.01), wid=max(${p("wid")},0.004), b=radians(${p("bend")}), wb=${p("wob")}; vec2 P=rot2(radians(${p("angle")}))*(vUv-0.5-vec2(${p("offX")},${p("offY")}));
  float X, Y; if(abs(b)<0.02){ X=P.x/len+0.5; Y=P.y; } else { float R=len/b, sg=sign(R); vec2 c=vec2(P.x,P.y+R*(1.-0.5*(1.-cos(min(abs(b)*0.5,3.1415927))))); c*=sg; X=atan(c.x,c.y)*abs(R)/len+0.5; Y=(length(c)-abs(R))*sg; }
  float live=${p("grow")}, u=clamp((uT+0.03)/max(${p("draw")},0.02),0.,1.), h=live>0.5?1.02*(1.-(1.-u)*(1.-u)):2.;
  Y+=ik_gn(vec2(X*2.5+3.,0.5),4096.,seed)*wb*wid*0.35; float w=wid*0.5*(1.+wb*0.5*ik_gn(vec2(X*4.+9.,2.5),4096.,seed+1.));
  float cx=clamp(X,0.,1.), a0=max(${p("t0")},1e-3), a1=max(${p("t1")},1e-3); w*=pow(clamp(cx/a0,0.,1.),0.45)*pow(clamp((1.-cx)/a1,0.,1.),0.6)*0.96+0.04;
  float v=Y/w, hr=${p("hairs")}, vy=Y/wid; vec2 hq=vec2(X*len*5.,vy*hr+400.);
  float bz=0.5+0.75*ik_gn(hq,4096.,seed+4.)+0.45*ik_gn(hq*vec2(1.6,2.3),4096.,seed+5.)+0.3*ik_gn(vec2(X*len*60.,vy*hr*1.5+400.),4096.,seed+6.);
  float front=X-h-(bz-0.5)*0.12, dr=${p("dry")}, thr=-0.35+dr*(0.2+1.05*pow(cx,1.6))+${p("edge")}*(0.15+0.6*dr*cx)*v*v*v*v;
  if(live>0.5){ float e=clamp((uT-${p("hold")})/max(0.97-${p("hold")},0.02),0.,1.); thr+=smoothstep(0.,1.,clamp(e*2.2-cx*0.9,0.,1.3))*1.75; }
  float aw=max(fwidth(bz),0.06), ink=smoothstep(thr-aw,thr+aw,bz);
  float sd=abs(v)-1.+${p("edge")}*(0.5-bz)*0.45, es=max(fwidth(v)*0.8,0.01), in01=step(0.,X)*step(X,1.); ink*=(1.-smoothstep(-es,es,sd))*in01*(1.-smoothstep(-0.004,0.004,front));
  if(${p("spat")}>0.){ vec2 q=vec2((X-0.5)*len,Y); float d=ik_drops(q+vec2(0.031,0.017),len*0.75,0.75,${p("spat")}*0.9,1.,vec2(0.),seed+8.), nr=smoothstep(2.6,0.8,abs(Y)/(wid*0.5)); d+=(1.-nr)*0.02+0.03*(clamp(-X*12.,0.,1.)+clamp((X-1.)*12.,0.,1.)); if(live>0.5) d+=0.03*smoothstep(${p("hold")},0.92,uT); float k=1.-smoothstep(-0.001,0.001,d); k*=1.-smoothstep(h,h+0.01,X); ink=max(ink,k); }
  outC=vec4(ink,clamp(X,0.,1.),clamp(v*0.5+0.5,0.,1.),1.);`);
          const o = `texture(${c.tx(D)}, vUv)`; return c.out([D], { out: `${o}.r`, u: `${o}.g`, v: `${o}.b` });
        } },

      ik_bleed: { title: "Ink Bleed", cat: "fx", anim: true, kw: "ink bleed blotting paper wet watercolor diffusion capillary feather buvard bavure encre aquarelle papier diffusion",
        desc: "Any mask becomes ink on wet paper: it spreads along the fibers with a feathered edge, pale outside, dark at the border. Text, runes, slashes, stains. Over the life: the ink is slowly drunk by the paper.",
        inputs: [H.FXIN], outputs: [{ n: "out", t: "f", label: "" }, { n: "wet", t: "f", label: "Halo only" }],
        params: [R("radius", "Distance", 1, 96, 0.5, 26, "How far the ink can travel, in pixels of a 512 px frame."), R("amt", "Amount", 0, 1, 0.01, 0.8, "How much paper the ink takes. 0 = barely wet."), R("fib", "Fibers", 0, 1, 0.01, 0.6, "How torn the edge is. 0 = a round blur."),
          R("wash", "Halo strength", 0, 1, 0.01, 0.5, "How dark the ink is where it bled."), R("rim", "Dark border", 0, 1, 0.01, 0.4, "Pigment that dries at the border of the halo, like watercolor."), R("keep", "Keep the shape", 0, 1, 0.01, 1, "1 = the plugged shape stays sharp on top of its halo. 0 = only the halo."),
          S("grow", "Growth", [["static", "Static"], ["life", "Over the life"]], "static", "Over the life: the halo spreads during the animation."), R("seed", "Seed", 0, 99, 1, 1, "Another paper."), H.FX_TILE],
        fx: c => { const p = c.p, A = c.input("x"), k = X => Math.max(1, Math.min(8, Math.ceil((+c.val("radius") || 1) / 512 * X.base / 12))), size = X => Math.ceil(X.base / k(X)), t = p("tile");
          const B = c.stage([A], `outC=fxReduce(${c.tx(A)},vUv,${t});`, { size, iters: X => [[k(X), 0, 0, 0]] });
          const Hh = c.stage([B], `outC=fxGauss(${c.tx(B)},vUv,vec2(1.,0.),${p("radius")},1.,${t});`, { size }), V = c.stage([Hh], `outC=fxGauss(${c.tx(Hh)},vUv,vec2(0.,1.),${p("radius")},1.,${t});`, { size });
          const D = c.stage([A, V], `float g=${p("grow")}>0.5?sqrt(clamp(uT*1.05,0.,1.)):1., n=ik_paper(vUv,${p("seed")}), m=fxS(${c.tx(V)},vUv,${t}).r, x=clamp(fxS(${c.tx(A)},vUv,${t}).r,0.,1.);
  float th=mix(0.6,0.02,${p("amt")}*g), f=m*(1.+n*${p("fib")}*0.9)-th, w=0.02+0.05*th, wet=smoothstep(-w,w,f)*step(1e-3,m), rim=wet*exp(-max(f,0.)/(0.05+0.1*th));
  float ha=wet*(${p("wash")}*(0.75+0.25*n)*mix(0.55,1.,smoothstep(0.,0.5,m))+${p("rim")}*0.6*rim); ha=clamp(ha,0.,1.)*(g<=0.?0.:1.); outC=vec4(max(ha,x*${p("keep")}),ha,0.,1.);`);
          const o = `texture(${c.tx(D)}, vUv)`; return c.out([D], { out: `${o}.r`, wet: `${o}.g` });
        } }
    };
  });
})();
