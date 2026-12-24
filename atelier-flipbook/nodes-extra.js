/* VFX All-in-One · nodes-extra.js — extension module (see mesh-core.js for the contract).
 * Owner: texture nodes. Extra single-pass texture nodes (no neighbor sampling).
 * Every GLSL function is prefixed ax_. Time terms use whole numbers in Loop mode (ax_ri) so the last frame joins the first. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureGlsl || !AF.registerTextureNodes) return;

  AF.registerTextureGlsl(`
/* ---- nodes-extra.js ---- */
float ax_ri(float x){ return uLoop>0.5 ? floor(x+0.5) : x; }
float ax_n(float x){ return max(1.,floor(x+0.5)); }
/* Twirl: A = radius, center x, center y */
vec2 ax_twirl(vec2 uv, vec3 A, float amt){ vec2 c=0.5+A.yz, q=uv-c; float k=clamp(1.-length(q)/max(A.x,1e-3),0.,1.); k=k*k*(3.-2.*k); return rot2(amt*TAU*k)*q+c; }
/* Kaleidoscope: A = segments, rotation deg, spin turns, mirror */
vec2 ax_kaleido(vec2 uv, vec4 A, vec2 c){ vec2 q=uv-0.5-c; float r=length(q); float n=ax_n(A.x), seg=TAU/n, ro=radians(A.y);
  float a=atan(q.y,q.x)-ro-ax_ri(A.z)*TAU*uT; a=mod(a+0.5*seg,seg)-0.5*seg; if(A.w>0.5) a=abs(a); a+=ro;
  return 0.5+c+r*vec2(cos(a),sin(a)); }
/* Tile & Offset: A = tiles x, tiles y, row shift, row slide speed */
vec2 ax_tileP(vec2 uv, vec4 A, out vec2 per){ per=vec2(ax_n(A.x),ax_n(A.y)); vec2 p=uv*per; float alt=mod(floor(p.y),2.);
  p.x+=A.z*alt+ax_ri(A.w)*uT*per.x*(alt>0.5?-1.:1.); return p; }
vec2 ax_tileUV(vec2 uv, vec4 A){ vec2 per; return fract(ax_tileP(uv,A,per)); }
float ax_tileID(vec2 uv, vec4 A, float seed){ vec2 per; vec2 c=floor(ax_tileP(uv,A,per)); return hcell(vec3(mod(c,per),3.),seed).x; }
/* Bulge / Pinch: A = radius, center x, center y. Smooth at the border (same slope inside and outside). */
vec2 ax_bulge(vec2 uv, vec3 A, float amt){ vec2 c=0.5+A.yz, q=uv-c; float R=max(A.x,1e-3), r=length(q); if(r>=R||r<1e-6) return uv;
  float t=r/R, e=exp2(clamp(amt,-2.,2.)*1.5); float t2=mix(pow(t,e),t,t*t); return c+q*(t2/t); }
/* Grid pattern: returns (look value, cell random). A = type, look, count, thickness ; B = softness, scroll, twinkle, seed */
vec4 ax_gridCell(vec2 uv, float type, float n, float seed){
  if(type<0.5||type>2.5){ vec2 p=uv*n, c=floor(p), f=fract(p)-0.5; float e=type<0.5 ? 1.-2.*max(abs(f.x),abs(f.y)) : 1.-2.*length(f);
    return vec4(e, hcell(vec3(mod(c,vec2(n)),5.),seed).x, mod(c.x+c.y,2.), 0.); }
  const float S3=1.7320508; float m=max(1.,floor(n/S3+0.5)); vec2 p=uv*vec2(n,m*S3);
  if(type<1.5){ const vec2 s=vec2(1.,S3); vec2 a=mod(p,s)-0.5*s, b=mod(p+0.5*s,s)-0.5*s; vec2 ia=floor(p/s), ib=floor((p+0.5*s)/s);
    bool A=dot(a,a)<dot(b,b); vec2 h=A?a:b; vec2 id=mod(A?ia:ib,vec2(n,m));
    float hd=max(abs(h.x),dot(abs(h),vec2(0.5,0.8660254)));
    return vec4(1.-2.*hd, hcell(vec3(id,A?7.:9.),seed).x, A?0.:1., 0.); }
  vec2 sk=vec2(p.x-p.y/S3, p.y*2./S3); vec2 c=floor(sk), f=fract(sk); float up=step(1.,f.x+f.y);
  vec3 bc=up>0.5 ? vec3(1.-f.x,1.-f.y,f.x+f.y-1.) : vec3(f.x,f.y,1.-f.x-f.y);
  float k=floor(c.y/(2.*m)); c.y-=2.*m*k; c.x=mod(c.x+m*k,n);
  return vec4(3.*min(bc.x,min(bc.y,bc.z)), hcell(vec3(c,11.+up),seed).x, up, 0.); }
vec2 ax_grid(vec2 uv, vec4 A, vec4 B){ uv.y-=ax_ri(B.y)*uT; vec4 g=ax_gridCell(uv,A.x,ax_n(A.z),B.w);
  float id=g.y; if(B.z>0.5) id=0.5+0.5*sin(TAU*(g.y+ax_ri(B.z)*uT));
  float e=g.x, s=max(B.x,fwidth(e)*0.75), th=A.w, lk=A.y, v;
  if(lk<0.5) v=1.-smoothstep(th-s,th+s,e); else if(lk<1.5) v=smoothstep(th-s,th+s,e); else if(lk<2.5) v=clamp(e,0.,1.); else if(lk<3.5) v=mix(0.5,g.z,clamp(e/max(fwidth(e)*1.5,1e-4),0.,1.)); else v=id;
  return vec2(v,id); }
/* Wave pattern: A = direction, waveform, count, speed ; B = width, softness, wobble, wobble freq ; C = arms, center x, center y */
float ax_wave(vec2 uv, vec4 A, vec4 B, vec3 C){ vec2 q=uv-0.5-C.yz; float n=A.z, d=A.x, wf=ax_n(B.w), wb=B.z, ph, pw;
  if(d<0.5) ph=uv.y*n+wb*sin(TAU*wf*uv.x);
  else if(d<1.5) ph=uv.x*n+wb*sin(TAU*wf*uv.y);
  else if(d<2.5) ph=(uv.x+uv.y)*n+wb*sin(TAU*wf*(uv.x-uv.y));
  else { float r=length(q), a=atan(q.y,q.x)/TAU+0.5, a2=atan(-q.y,-q.x)/TAU+0.5; float arms=d>3.5?ax_n(C.x):0.;
    ph=r*2.*n+a*arms+wb*sin(TAU*wf*a); float ph2=r*2.*n+a2*arms+wb*sin(TAU*wf*a2); pw=min(fwidth(ph),fwidth(ph2)); }
  if(d<2.5) pw=fwidth(ph);
  ph-=ax_ri(A.w)*uT; float f=fract(ph), dd=abs(f-0.5), w=A.y;
  if(w<0.5) return 0.5-0.5*cos(TAU*f);
  if(w<1.5) return 1.-2.*dd;
  if(w<2.5){ float s=max(B.y,pw*0.75); return 1.-smoothstep(B.x*0.5-s,B.x*0.5+s,dd); }
  return f; }
/* Rays: A = count, width, width random, inner radius ; B = length, length random, taper, softness ; C = spin, flicker, seed ; c = center */
float ax_rays(vec2 uv, vec4 A, vec4 B, vec3 C, vec2 c){ vec2 q=uv-0.5-c; float r=length(q), n=ax_n(A.x);
  float a=fract(atan(q.y,q.x)/TAU+ax_ri(C.x)*uT)*n; float px=fwidth(r)*n/(TAU*max(r,1e-3)), acc=0.;
  for(int k=-1;k<=1;k++){ float i=floor(a)+float(k), im=mod(i,n); vec3 h=hcell(vec3(im,7.,0.),C.z), h2=hcell(vec3(im,13.,0.),C.z);
    float len=max(B.x*(1.-B.y*h.y),1e-3); if(C.y>0.5) len*=0.35+0.65*(0.5+0.5*sin(TAU*(ax_ri(C.y)*uT+h2.x)));
    float t=(r-A.w)/len; if(t<0.||t>1.) continue;
    float w=0.5*A.y*(1.-A.z*h.x)*mix(1.,1.-t,B.z); float da=abs(a-(i+0.5+(h.z-0.5)*0.5));
    float sw=max(B.w*w,px);
    float across=1.-smoothstep(w-sw,w+px,da);
    float ends=smoothstep(0.,0.04+0.4*B.w,t)*(1.-smoothstep(1.-0.04-0.5*B.w,1.,t));
    acc=max(acc,across*ends*(0.6+0.4*h2.y)); }
  return acc; }
/* Cells (Voronoi) with exact distance to the cell edge. Returns (F1, edge distance, cell random) */
vec3 ax_vor(vec2 x, vec2 per, float jit, float ph, float seed){ vec2 n=floor(x), f=fract(x), mg=vec2(0.), mr=vec2(0.); float md=8., id=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec3 h=hcell(vec3(mod(n+g,per),0.),seed);
    vec2 o=0.5+jit*0.45*sin(ph*TAU+h.xy*TAU); vec2 r=g+o-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; id=h.z; } }
  float ed=8.;
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(float(i),float(j)); vec3 h=hcell(vec3(mod(n+g,per),0.),seed);
    vec2 o=0.5+jit*0.45*sin(ph*TAU+h.xy*TAU); vec2 r=g+o-f; vec2 dr=r-mr; if(dot(dr,dr)>1e-6) ed=min(ed,dot(0.5*(mr+r),normalize(dr))); }
  return vec3(sqrt(md),ed,id); }
/* v133: light on water. Distances to the 3 nearest points: a soft line between 2 cells, a bright knot where 3 cells meet */
float ax_web(vec2 x, vec2 per, float jit, float ph, float sd, float w){ vec2 c=floor(x), f=fract(x); float a=9., b=9., d=9.;
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=vec2(float(i),float(j)); vec3 h=hcell(vec3(mod(c+g,per),0.),sd); vec2 o=vec2(0.5)+(h.xy-0.5)*jit*0.72+0.13*jit*vec2(sin(TAU*(h.y+ph)),cos(TAU*(h.x+ph))); float l=length(g+o-f);
    if(l<a){ d=b; b=a; a=l; } else if(l<b){ d=b; b=l; } else if(l<d) d=l; }
  float k=0.68/max(w,0.004); return clamp(exp(-(b-a)*k)*0.55+exp(-(d-a)*k*0.44)*0.45,0.,1.); }
/* A = kind, frequency, jitter, evolution ; B = thickness, softness, seed */
vec2 ax_cells(vec2 uv, vec4 A, vec3 B){ float fr=ax_n(A.y); vec3 v=ax_vor(uv*fr,vec2(fr),A.z,uT*ax_ri(A.w),B.z); float k=A.x, o;
  if(k<0.5) o=clamp(v.y*2.,0.,1.);
  else if(k<1.5){ float s=max(B.y,fwidth(v.y)*0.75); o=1.-smoothstep(B.x-s,B.x+s,v.y); }
  else if(k<2.5) o=clamp(1.-v.x*1.25,0.,1.);
  else if(k<3.5) o=v.z;
  else o=ax_web(uv*fr,vec2(fr),A.z,uT*ax_ri(A.w),B.z,B.x);
  return vec2(o,v.z); }
/* Warped noise: A = frequency, octaves, warp, evolution ; B = kind, seed */
float ax_wnoise(vec2 uv, vec4 A, vec2 B){ float fr=ax_n(A.x); vec2 x=uv*fr; vec3 per=vec3(fr,fr,4.); float z=uT*ax_ri(A.w)*4.+0.37, sd=B.y;
  vec2 w=vec2(fbm(vec3(x+vec2(0.31,0.73),z),per,2.,sd), fbm(vec3(x+vec2(5.17,1.29),z+1.7),per,2.,sd));
  vec3 p=vec3(x+w*A.z*3.+vec2(0.13,0.57),z+2.9); vec3 pp=per; float s=0., a=0.5, nn=0.;
  for(int i=0;i<6;i++){ if(float(i)>=A.y) break; float v=pnoise(p,pp,sd);
    if(B.x<0.5) s+=a*v; else if(B.x<1.5) s+=a*abs(v); else { float r=1.-abs(v)*2.; s+=a*r*r; }
    nn+=a; p.xy=p.xy*2.+vec2(0.37,0.61); pp.xy*=2.; a*=0.5; }
  s/=max(nn,1e-4);
  if(B.x<0.5) return clamp(0.5+s*1.3,0.,1.); if(B.x<1.5) return clamp(s*2.4,0.,1.); return clamp(s*1.2,0.,1.); }
/* Streaks: A = direction, count, stretch, speed ; B = wobble, thinness, seed */
float ax_streak(vec2 uv, vec4 A, vec3 B){ vec2 q=uv-0.5; float n=ax_n(A.y), L=ax_n(A.z), sp=ax_ri(A.w)*uT; vec2 st;
  if(A.x<0.5) st=vec2(uv.x,uv.y-sp); else if(A.x<1.5) st=vec2(uv.y,uv.x-sp);
  else if(A.x<2.5) st=vec2(atan(q.y,q.x)/TAU+0.5,length(q)*2.-sp); else st=vec2(length(q)*2.,atan(q.y,q.x)/TAU+0.5-sp);
  st.x+=B.x*(3./n)*pnoise(vec3(st*2.,0.5),vec3(2.,2.,4.),B.z+7.);
  float v=clamp(0.5+1.4*fbm(vec3(st.x*n,st.y*L,0.37),vec3(n,L,4.),3.,B.z),0.,1.);
  v=clamp((v-B.y)/max(1.-B.y,1e-3),0.,1.); return v*v*(3.-2.*v); }
/* Arc mask: A = start deg, inner, outer, softness ; B = clockwise, round caps, spin ; c = center. Returns (mask, along) */
vec2 ax_arc(vec2 uv, vec4 A, vec3 B, vec2 c, float fill){ vec2 q=uv-0.5-c; float r=length(q), sg=B.x>0.5?-1.:1.;
  float st=radians(A.x)+sg*ax_ri(B.z)*TAU*uT, a=atan(q.y,q.x); float a01=fract(sg*(a-st)/TAU); fill=clamp(fill,0.,1.);
  float s=a01<=fill ? min(a01,fill-a01) : -min(a01-fill,1.-a01); float aw=fwidth(r)*0.75+A.w;
  float ang=fill>=0.9999 ? 1. : (fill<=1e-4 ? 0. : smoothstep(-aw,aw,s*TAU*r));
  float m=ang*smoothstep(-aw,aw,min(r-A.y,A.z-r));
  if(B.y>0.5&&fill>1e-4&&fill<0.9999){ float rc=0.5*(A.y+A.z), cr=0.5*abs(A.z-A.y), e2=st+sg*fill*TAU;
    float d=min(length(q-rc*vec2(cos(st),sin(st))),length(q-rc*vec2(cos(e2),sin(e2))))-cr; m=max(m,1.-smoothstep(-aw,aw,d)); }
  return vec2(m,clamp(a01/max(fill,1e-4),0.,1.)); }
/* Remap range: A = in min, in max, out min, out max ; B = curve, power, clamp */
float ax_remap(float x, vec4 A, vec3 B){ float den=A.y-A.x; den=abs(den)<1e-5?1e-5:den; float t=(x-A.x)/den, cv=B.x, p=max(B.y,0.05);
  if(B.z>0.5||cv>0.5) t=clamp(t,0.,1.);
  if(cv>0.5&&cv<1.5) t=t*t*(3.-2.*t); else if(cv>1.5&&cv<2.5) t=pow(t,p); else if(cv>2.5&&cv<3.5) t=1.-pow(1.-t,p);
  else if(cv>3.5&&cv<4.5) t=t<0.5?0.5*pow(2.*t,p):1.-0.5*pow(2.-2.*t,p); else if(cv>4.5) t=sin(3.14159265*t);
  return mix(A.z,A.w,t); }
/* Cycle time: A = cycles, shape, offset, duty */
float ax_cycle(vec4 A){ float x=uT*ax_ri(A.x)+A.z, f=fract(x); if(uLoop<0.5&&uT>=1.&&f<1e-4) f=1.;
  float s=A.y; if(s<0.5) return f; if(s<1.5) return 1.-abs(2.*f-1.); if(s<2.5) return 0.5-0.5*cos(TAU*f); return f<A.w?1.:0.; }
`);

  AF.registerTextureNodes(H => {
    const { R, S, C, UVIN, LOOP_TIP } = H;
    /* vec4/vec3/vec2 from param keys; 0 = literal zero */
    const vk = (c, ...ks) => `vec${ks.length}(${ks.map(k => k === 0 ? "0." : c.p(k)).join(",")})`;
    const F = (n, label) => ({ n, t: "f", label });
    const OUT_F = [{ n: "out", t: "f", label: "" }], OUT_V = [{ n: "out", t: "v", label: "UV" }];
    const CX = R("cx", "Center X", -0.5, 0.5, 0.005, 0, "Moves the center left (negative) or right (positive). 0 = middle of the frame.");
    const CY = R("cy", "Center Y", -0.5, 0.5, 0.005, 0, "Moves the center down (negative) or up (positive). 0 = middle of the frame.");
    const SEED = R("seed", "Seed", 0, 99, 1, 1, "Changes the random pattern. Use a different seed on each copy so they don't look the same.");
    const SPIN = (label, tip) => R("spin", label || "Spin (turns)", -4, 4, 1, 0, (tip || "Full turns over the whole animation. Negative = clockwise. 0 = still.") + LOOP_TIP);

    return {
      /* ---------------- Coordinates ---------------- */
      ax_twirl: { title: "Twirl", cat: "coord", kw: "twirl swirl vortex spiral twist tourbillon",
        desc: "Twists the UVs around a center, strongest in the middle and fading to nothing at the radius. Put a Rotator before it to make a spinning vortex.",
        inputs: [UVIN, { n: "amt", t: "f", label: "Strength", def: 0.5 }], outputs: OUT_V,
        params: [R("rad", "Radius", 0.05, 1.5, 0.005, 0.5, "How far the twist reaches from the center. 0.5 touches the frame edges. Outside it, the UVs are untouched."), CX, CY],
        code: c => `ax_twirl(${c.in("uv")}, ${vk(c, "rad", "cx", "cy")}, ${c.in("amt")})` },

      ax_kaleido: { title: "Kaleidoscope", cat: "coord", anim: true, kw: "kaleidoscope mirror symmetry radial repeat polar array mandala magic circle miroir",
        desc: "Repeats one slice of the frame around the center, mirrored or not. Place a shape to the right of the center (Position X above 0) to see it copied around: magic circles, flowers, snowflakes.",
        inputs: [UVIN], outputs: OUT_V,
        params: [R("seg", "Segments", 1, 24, 1, 6, "How many copies around the center. 1 with Mirror on = a simple mirror (rotate 90° for left / right)."),
          C("mirror", "Mirror", true, "On: every other copy is flipped, so the edges always match (true kaleidoscope). Off: plain copies, like a radial array."),
          R("rot", "Rotation°", -180, 180, 1, 0, "Turns the slice that gets copied, in degrees. 0 = the slice pointing right."),
          SPIN(null, "Turns the whole pattern over the animation. Negative = clockwise."), CX, CY],
        code: c => `ax_kaleido(${c.in("uv")}, ${vk(c, "seg", "rot", "spin", "mirror")}, ${vk(c, "cx", "cy")})` },

      ax_tile: { title: "Tile & Offset", cat: "coord", anim: true, kw: "tile offset brick grid repeat cells random per tile carreaux briques",
        desc: "Splits the frame into a grid of tiles. UV goes 0 to 1 inside every tile (plug a Shape into it), and Random gives each tile its own value.",
        inputs: [UVIN], outputs: [{ n: "uv", t: "v", label: "UV" }, F("id", "Random")],
        params: [R("nx", "Tiles X", 1, 16, 1, 4, "Number of tiles across the frame."),
          R("ny", "Tiles Y", 1, 16, 1, 4, "Number of tiles down the frame. Keep it even when Row shift is used, so the top and bottom still tile."),
          R("shift", "Row shift", 0, 1, 0.01, 0, "Slides every other row sideways, in tiles. 0.5 = brick wall."),
          R("slide", "Row slide", -4, 4, 1, 0, "Makes the rows slide in opposite directions, in frame widths over the animation. 0 = still." + LOOP_TIP),
          SEED],
        code: c => ({ uv: `ax_tileUV(${c.in("uv")}, ${vk(c, "nx", "ny", "shift", "slide")})`, id: `ax_tileID(${c.in("uv")}, ${vk(c, "nx", "ny", "shift", "slide")}, ${c.p("seed")})` }) },

      ax_bulge: { title: "Bulge / Pinch", cat: "coord", kw: "bulge pinch spherize fisheye lens magnify loupe",
        desc: "Magnifies (positive strength) or squeezes (negative) the UVs inside a circle, like a lens. Plug a Pulse into Strength for a throbbing effect.",
        inputs: [UVIN, { n: "amt", t: "f", label: "Strength", def: 0.6 }], outputs: OUT_V,
        params: [R("rad", "Radius", 0.05, 1, 0.005, 0.4, "Size of the lens. Outside it, the UVs are untouched. 0.5 touches the frame edges."), CX, CY],
        code: c => `ax_bulge(${c.in("uv")}, ${vk(c, "rad", "cx", "cy")}, ${c.in("amt")})` },

      /* ---------------- Generators ---------------- */
      ax_grid: { title: "Grid Pattern", cat: "gen", anim: true, kw: "grid hexagon hex triangle checker dots honeycomb shield pattern tiles damier",
        desc: "Squares, hexagons, triangles or dots in a seamless grid: lines, filled cells, bevels, checker or a random value per cell. Great for energy shields and sci-fi panels.",
        inputs: [UVIN], outputs: [F("out", "Value"), F("id", "Random")],
        params: [S("type", "Cells", [["sq", "Squares"], ["hex", "Hexagons"], ["tri", "Triangles"], ["dot", "Dots"]], "hex", "The cell shape. Hexagons and triangles are slightly stretched so they tile perfectly in the frame."),
          S("look", "Look", [["lines", "Lines"], ["cells", "Filled cells"], ["bevel", "Bevel (edge → center)"], ["checker", "Checker"], ["rand", "Random per cell"]], "lines", "Lines: the borders. Filled cells: cells with a gap. Bevel: dark edges, bright centers. Checker: every other cell (rows on hexagons). Random: one gray per cell."),
          R("count", "Count", 1, 32, 1, 8, "Number of cells across the frame. Whole numbers so it tiles."),
          R("thick", "Thickness", 0, 1, 0.005, 0.08, "Line width (Lines) or gap width (Filled cells), as a part of the cell. 0.05 to 0.15 looks good.", { when: p => p.look === "lines" || p.look === "cells" }),
          R("soft", "Edge blur", 0, 0.5, 0.002, 0, "Softens the lines or cell edges. 0 = crisp (still anti-aliased).", { when: p => p.look === "lines" || p.look === "cells" }),
          R("scroll", "Scroll Y", -4, 4, 1, 0, "Moves the grid up (positive) or down, in frame heights over the animation." + LOOP_TIP),
          R("twinkle", "Twinkle", 0, 8, 1, 0, "Makes the Random value of every cell pulse over time, each at its own moment. Number of pulses per animation. 0 = still." + LOOP_TIP),
          SEED],
        code: c => { const e = `ax_grid(${c.in("uv")}, ${vk(c, "type", "look", "count", "thick")}, ${vk(c, "soft", "scroll", "twinkle", "seed")})`; return { out: `${e}.x`, id: `${e}.y` }; } },

      ax_wave: { title: "Wave Pattern", cat: "gen", anim: true, kw: "wave sine stripes bands rings spiral scanlines ripple shockwave ondes rayures",
        desc: "Repeating stripes: bands, diagonal lines, rings or a spiral, with a sine, triangle, sharp or saw profile. Scroll them for scanlines, ripples and portal spirals.",
        inputs: [UVIN], outputs: OUT_F,
        params: [S("dir", "Direction", [["h", "Horizontal bands"], ["v", "Vertical bands"], ["d", "Diagonal"], ["rings", "Rings"], ["spiral", "Spiral"]], "rings", "The layout of the stripes. Rings and Spiral start at the center."),
          S("form", "Profile", [["sine", "Sine (soft)"], ["tri", "Triangle"], ["sq", "Sharp bands"], ["saw", "Saw (ramp)"]], "sine", "The shape across one stripe: soft sine, linear triangle, crisp bands with a width, or a ramp that drops at each stripe."),
          R("count", "Count", 1, 32, 1, 6, "Number of stripes across the frame (Rings / Spiral: from the center to the edge). Whole numbers so the bands tile."),
          R("width", "Band width", 0.02, 0.98, 0.01, 0.4, "Sharp bands only: part of each stripe that is white.", { when: p => p.form === "sq" }),
          R("soft", "Edge blur", 0, 0.5, 0.002, 0, "Sharp bands only: softens the band edges.", { when: p => p.form === "sq" }),
          R("speed", "Speed", -8, 8, 1, 1, "How many stripes pass by over the animation. Positive = up / right / outward." + LOOP_TIP),
          R("arms", "Spiral arms", 1, 12, 1, 3, "Number of arms of the spiral.", { when: p => p.dir === "spiral" }),
          R("wob", "Wobble", 0, 1, 0.01, 0, "Bends the stripes into waves. 0 = straight, 0.2 = gentle waves."),
          R("wobF", "Wobble freq.", 1, 12, 1, 3, "Wobble only: how many waves along each stripe (around the circle for Rings / Spiral)."),
          CX, CY],
        code: c => `ax_wave(${c.in("uv")}, ${vk(c, "dir", "form", "count", "speed")}, ${vk(c, "width", "soft", "wob", "wobF")}, ${vk(c, "arms", "cx", "cy")})` },

      ax_rays: { title: "Rays (Burst)", cat: "gen", anim: true, kw: "rays burst star sunburst speed lines god rays anime flash impact rayons",
        desc: "Random rays shooting from a center: impact flashes, sunbursts and anime speed lines (raise Inner radius so the middle stays empty).",
        inputs: [UVIN], outputs: OUT_F,
        params: [R("count", "Count", 3, 64, 1, 24, "Number of rays around the center."),
          R("width", "Width", 0.02, 1, 0.01, 0.35, "Thickness of each ray, as a part of the space between two rays."),
          R("wrand", "Width random", 0, 1, 0.01, 0.5, "Random thickness difference between rays. 0 = all the same."),
          R("inner", "Inner radius", 0, 0.5, 0.005, 0.06, "Where the rays start, from the center. 0.25 to 0.35 = speed lines that leave the middle empty."),
          R("len", "Length", 0.02, 1, 0.005, 0.42, "Length of the longest rays. 0.5 reaches the frame edges from the center."),
          R("lrand", "Length random", 0, 1, 0.01, 0.6, "Random length difference between rays. 0 = all the same."),
          R("taper", "Taper", 0, 1, 0.01, 1, "1 = rays end in a sharp point, 0 = they keep the same width."),
          R("soft", "Softness", 0, 1, 0.01, 0.25, "Blurs the sides of the rays and fades their ends."),
          SPIN(), R("flick", "Flicker", 0, 8, 1, 2, "How many times each ray grows and shrinks over the animation, each at its own moment. 0 = still." + LOOP_TIP),
          SEED, CX, CY],
        code: c => `ax_rays(${c.in("uv")}, ${vk(c, "count", "width", "wrand", "inner")}, ${vk(c, "len", "lrand", "taper", "soft")}, ${vk(c, "spin", "flick", "seed")}, ${vk(c, "cx", "cy")})` },

      ax_cells: { title: "Voronoi Cells", cat: "gen", anim: true, kw: "voronoi cells crackle cracks shards worley cellular distance edge cellules fissures",
        desc: "Seamless Voronoi cells with the true distance to the cell edge: clean bevels, cracks of an even thickness, glowing centers or one random value per cell (shards).",
        inputs: [UVIN], outputs: [F("out", "Value"), F("id", "Random")],
        params: [S("kind", "Output", [["edge", "Bevel (distance to edge)"], ["crack", "Cracks (lines)"], ["blob", "Glowing centers"], ["flat", "Random per cell"], ["web", "Light on water (lines, bright knots)"]], "edge", "Bevel: black on the borders, bright inside. Cracks: lines of an even thickness. Glowing centers: soft spots. Random: flat gray shards. Light on water: soft lines, thicker and brighter where three cells meet, like the bottom of a pool."),
          R("freq", "Frequency", 1, 16, 1, 5, "How many cells fit across the frame. Whole numbers so it tiles."),
          R("jit", "Randomness", 0, 1, 0.01, 1, "0 = a regular square grid, 1 = fully random cells."),
          R("thick", "Line width", 0, 0.3, 0.002, 0.04, "Thickness of the cracks, as a part of a cell.", { when: p => p.kind === "crack" || p.kind === "web" }),
          R("soft", "Edge blur", 0, 0.3, 0.002, 0, "Softens the cracks. 0 = crisp (still anti-aliased).", { when: p => p.kind === "crack" }),
          R("evolve", "Evolution", 0, 4, 1, 0, "How many times the cells wander and come back over the animation. 0 = frozen." + LOOP_TIP),
          SEED],
        code: c => { const e = `ax_cells(${c.in("uv")}, ${vk(c, "kind", "freq", "jit", "evolve")}, ${vk(c, "thick", "soft", "seed")})`; return { out: `${e}.x`, id: `${e}.y` }; } },

      ax_wnoise: { title: "Warped Noise", cat: "gen", anim: true, kw: "warped noise domain warp turbulence billow plasma smoke marble fluid bruit",
        desc: "Noise pushed around by another noise: swirly smoke, marble, plasma and electric veins. Seamless; a Panner with whole-number speed loops it.",
        inputs: [UVIN], outputs: OUT_F,
        params: [S("kind", "Type", [["smooth", "Smooth (fBm)"], ["turb", "Turbulence (billowy)"], ["ridged", "Ridged (veins)"]], "smooth", "Smooth: soft clouds. Turbulence: puffy, billowing smoke. Ridged: thin bright veins, like electricity."),
          R("freq", "Frequency", 1, 12, 1, 3, "How many noise cells fit across the frame. Higher = smaller details."),
          R("oct", "Octaves", 1, 6, 1, 4, "Layers of finer detail. More = richer but busier."),
          R("warp", "Warp", 0, 2, 0.01, 0.6, "How much the noise gets swirled. 0 = plain noise, 1 = strong swirls."),
          R("evolve", "Evolution", 0, 4, 1, 1, "How many times the noise changes shape over the animation. 0 = frozen." + LOOP_TIP),
          SEED],
        code: c => `ax_wnoise(${c.in("uv")}, ${vk(c, "freq", "oct", "warp", "evolve")}, ${vk(c, "kind", "seed")})` },

      ax_streak: { title: "Streaks (Flow)", cat: "gen", anim: true, kw: "streaks flow lines energy stream wind speed trails rain magic flux trainées",
        desc: "Long noisy streaks flowing in one direction: rising energy, wind, rain, a flow running outward or around the center. Seamless.",
        inputs: [UVIN], outputs: OUT_F,
        params: [S("dir", "Direction", [["up", "Up"], ["right", "Right"], ["out", "Outward (from center)"], ["around", "Around the center"]], "up", "Which way the streaks run. Use a negative Speed to reverse it (down, left, inward, clockwise)."),
          R("count", "Count", 1, 32, 1, 10, "How many streaks fit across the frame (around the circle for Outward)."),
          R("stretch", "Detail along", 1, 8, 1, 1, "Breaks the streaks along their length. 1 = long streaks, higher = shorter dashes."),
          R("speed", "Speed", -8, 8, 1, 1, "How many frames the streaks travel over the animation. Negative = reverse direction." + LOOP_TIP),
          R("wob", "Wobble", 0, 2, 0.01, 0.4, "Bends the streaks, like a curly flow. 0 = straight."),
          R("thin", "Thinness", 0, 0.95, 0.01, 0.35, "Removes the dim parts so only the brightest streaks stay. Higher = fewer, thinner streaks."),
          SEED],
        code: c => `ax_streak(${c.in("uv")}, ${vk(c, "dir", "count", "stretch", "speed")}, ${vk(c, "wob", "thin", "seed")})` },

      ax_arc: { title: "Arc / Radial Mask", cat: "gen", anim: true, kw: "arc ring sector pie radial wipe cooldown progress slash mask secteur anneau",
        desc: "A ring cut to an arc that fills from a start angle: cooldown wipes, slash arcs, sector masks. Plug Time into Fill for a radial wipe. Along goes 0 → 1 from start to end (fade a slash tail with it).",
        inputs: [UVIN, { n: "fill", t: "f", label: "Fill", def: 0.75 }], outputs: [F("out", "Mask"), F("along", "Along")],
        params: [R("start", "Start angle°", -180, 180, 1, 90, "Where the arc starts, in degrees. 90 = top, 0 = right."),
          C("cw", "Clockwise", true, "On: the arc fills clockwise (like a cooldown). Off: counter-clockwise."),
          R("inner", "Inner radius", 0, 0.7, 0.002, 0.28, "Inside edge of the ring. 0 = a full pie slice."),
          R("outer", "Outer radius", 0, 0.7, 0.002, 0.36, "Outside edge of the ring. 0.5 touches the frame edges."),
          R("soft", "Edge blur", 0, 0.1, 0.001, 0, "Softens every edge, in frame units. 0 = crisp (still anti-aliased)."),
          C("caps", "Round ends", false, "Rounds both ends of the arc, like a brush stroke."),
          SPIN(null, "Turns the arc around the center over the animation, in its fill direction."), CX, CY],
        code: c => { const e = `ax_arc(${c.in("uv")}, ${vk(c, "start", "inner", "outer", "soft")}, ${vk(c, "cw", "caps", "spin")}, ${vk(c, "cx", "cy")}, ${c.in("fill")})`; return { out: `${e}.x`, along: `${e}.y` }; } },

      /* ---------------- Math ---------------- */
      ax_remap: { title: "Remap Range", cat: "math", kw: "remap range map value curve ease falloff bias remapvaluerange courbe",
        desc: "Maps a value from one range to another, through a curve. Like Unreal's RemapValueRange, plus easing to shape falloffs and gradients.",
        inputs: [{ n: "x", t: "f", label: "X", def: 0 }], outputs: OUT_F,
        params: [R("i0", "In min", -2, 2, 0.01, 0, "This input value becomes Out min."),
          R("i1", "In max", -2, 2, 0.01, 1, "This input value becomes Out max."),
          R("o0", "Out min", -2, 2, 0.01, 0, "Value given for In min."),
          R("o1", "Out max", -2, 2, 0.01, 1, "Value given for In max. Swap with Out min to invert."),
          S("curve", "Curve", [["lin", "Linear"], ["smooth", "Smooth (S-curve)"], ["in", "Ease in"], ["out", "Ease out"], ["inout", "Ease in-out"], ["bump", "Bump (0 → 1 → 0)"]], "lin", "How the value travels between the two ends. Ease in keeps it low longer (tighter glow), Ease out rises fast (wider glow), Bump peaks in the middle (makes a ring out of a gradient)."),
          R("pow", "Strength", 1, 8, 0.05, 2, "How strong the ease is. 2 = gentle, 4 and more = strong.", { when: p => p.curve === "in" || p.curve === "out" || p.curve === "inout" }),
          C("clamp", "Clamp", true, "Keeps the result between Out min and Out max. Off lets Linear go past the ends.", { when: p => p.curve === "lin" })],
        code: c => `ax_remap(${c.in("x")}, ${vk(c, "i0", "i1", "o0", "o1")}, ${vk(c, "curve", "pow", "clamp")})` },

      ax_clamp: { title: "Clamp", cat: "math", kw: "clamp min max limit borner",
        desc: "Keeps X between Min and Max. Min and Max are pins, so another node can drive them.",
        inputs: [{ n: "x", t: "f", label: "X", def: 0 }, { n: "lo", t: "f", label: "Min", def: 0 }, { n: "hi", t: "f", label: "Max", def: 1 }], outputs: OUT_F, params: [],
        code: c => `min(max(${c.in("x")},${c.in("lo")}),${c.in("hi")})` },

      /* ---------------- Time ---------------- */
      ax_cycle: { title: "Cycle Time", cat: "time", anim: true, kw: "cycle repeat saw sawtooth triangle square loop time frac ping pong boucle",
        desc: "A repeating 0 → 1 signal: saw, triangle, smooth or on / off. Plug it into Fill, Strength or Lerp Alpha to repeat an effect several times per loop.",
        inputs: [], outputs: OUT_F,
        params: [R("cycles", "Cycles", 1, 16, 1, 2, "How many repeats over the animation." + LOOP_TIP),
          S("shape", "Shape", [["saw", "Saw (0 → 1, then jump)"], ["tri", "Triangle (0 → 1 → 0)"], ["smooth", "Smooth (eased 0 → 1 → 0)"], ["sq", "On / off"]], "saw", "The shape of each repeat."),
          R("offset", "Offset", 0, 1, 0.01, 0, "Shifts the cycle in time, as a part of one cycle."),
          R("duty", "On part", 0.01, 0.99, 0.01, 0.5, "Part of each cycle spent on (1).", { when: p => p.shape === "sq" })],
        code: c => `ax_cycle(${vk(c, "cycles", "shape", "offset", "duty")})` }
    };
  });
})();
