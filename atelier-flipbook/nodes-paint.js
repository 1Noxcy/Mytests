/* VFX All-in-One · nodes-paint.js (v133, v135) — extension module (see mesh-core.js for the contract).
 * Painted shapes for stylised effects: what used to need a Custom Code node is now a node with settings.
 * Every GLSL function is prefixed pt_. Everything tiles in U when it says so, so a still texture can flow in a material (Panner). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureGlsl || !AF.registerTextureNodes) return;

  AF.registerTextureGlsl(`
/* ---- nodes-paint.js ---- */
float pt_ss(float a, float b, float x){ float t=clamp((x-a)/(abs(b-a)<1e-6?1e-6:b-a),0.,1.); return t*t*(3.-2.*t); }
float pt_h(float i, float s){ return hcell(vec3(i,s,3.),s).x; }
/* Wave crest: A = count, height, height random, lean ; B = base, width, wisps, seed. Returns (depth under the border, wisps) */
vec2 pt_crest(vec2 uv, vec4 A, vec4 B){ float n=max(1.,floor(A.x+0.5)), x=uv.x*n, c=floor(x), d=B.x-uv.y, w=0.;
  for(int j=-2;j<=2;j++){ float i=mod(c+float(j),n); vec3 h=hcell(vec3(i,1.,3.),B.w), g=hcell(vec3(i,2.,3.),B.w);
    float hh=max(A.y*(1.-A.z*h.y),1e-3), cx=c+float(j)+0.5+(h.x-0.5)*0.7, y=clamp((uv.y-B.x)/hh,0.,1.2), wd=B.y*(0.6+0.8*h.z);
    float dx=x-cx-A.w*y*y*wd; float s=dx*sign(A.w+1e-4); float k=clamp(1.-abs(dx)/(wd*(s>0.?0.55:1.35)),0.,1.);
    d=max(d,B.x+hh*k*k*(s>0.?1.:mix(1.,k,0.5))-uv.y);
    float u=(cx-x+A.w*wd*0.6)*sign(A.w+1e-4)/(wd*(1.4+1.4*g.x)); if(u>0.&&u<1.){ float yc=B.x+hh*(0.98+0.5*g.y*sin(u*3.1)-0.55*u*u); w=max(w,(1.-u)*pt_ss(0.,0.12,u)*(1.-pt_ss(0.3,1.,abs(uv.y-yc)/(0.05*A.y*(1.-u)+0.002)))); } }
  return vec2(d,w*step(0.001,B.z)*clamp(B.z*(0.4+w),0.,1.)); }
/* Curved strokes: A = count, length, length random, thickness ; B = bend, waves, low, high ; C = glow, dots, seed, pairs */
float pt_strokes(vec2 uv, vec4 A, vec4 B, vec4 C){ float n=max(1.,floor(A.x+0.5)), o=0.;
  for(int q=0;q<24;q++){ float i=float(q); if(i>=n) break; float c=C.w>0.5?floor(i*0.5):i, m=C.w>0.5?ceil(n*0.5):n; vec3 h=hcell(vec3(c,3.,3.),C.z), g=hcell(vec3(i,4.,3.),C.z);
    float dir=C.w>0.5 ? (mod(i,2.)>0.5?1.:-1.) : (g.z>0.5?1.:-1.); float x=(fract(uv.x-(c+0.7*h.x)/m+0.5)-0.5)*dir, len=A.y*(1.-A.z*g.x), u=x/len, su=clamp(u,0.,1.);
    float f=B.y*(0.6+0.8*h.y), am=B.x*(0.4+0.6*g.y)*(h.z>0.5?1.:-1.)*dir, y=uv.y-mix(B.z,B.w,h.y*h.y)-am*sin(su*f)-0.02*g.x*u;
    float d=abs(y)/sqrt(1.+pow(am*f*cos(u*f)/len*0.8,2.)), th=A.w*mix(1.,0.18,pow(su,0.6)), k=pt_ss(-0.03,0.05,u)*pt_ss(1.,0.5,u)*mix(1.,0.4,su);
    o+=(exp(-pow(d/max(th,1e-4),2.))+0.4*C.x*exp(-d/(th*2.+0.002)))*k; }
  for(int q=0;q<24;q++){ float i=float(q); if(i>=C.y) break; vec3 h=hcell(vec3(i,6.,3.),C.z); vec2 z=vec2(fract(uv.x-h.x+0.5)-0.5,uv.y-mix(B.z,B.w,h.y)); o+=pt_ss(0.006,0.002,length(z)*(1.+h.z)); }
  return clamp(o,0.,1.); }
/* Random bars: A = count, width, width random, soft ; seed. Returns (mask, random number of the bar on top) */
vec2 pt_bars(vec2 uv, vec4 A, float seed){ float n=max(1.,floor(A.x+0.5)), m=0., id=0., aa=max(A.w*A.y/n,0.0008);
  for(int q=0;q<32;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,8.,3.),seed); float w=0.5*A.y/n*mix(1.,2.*h.y*h.y,A.z), d=abs(fract(uv.x-(i+0.9*h.x)/n+0.5)-0.5), k=1.-pt_ss(w-aa,w+aa,d); if(k>m){ m=k; } if(k>0.5) id=h.z; }
  return vec2(m,id); }
/* Tongues: strokes that leave the bottom. A = count, height, height random, width ; B = lean, wave, sharp, seed. 1 in the heart of a stroke, 0 outside */
float pt_tongues(vec2 uv, vec4 A, vec4 B){ float n=max(1.,floor(A.x+0.5)), o=0.;
  for(int q=0;q<48;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,9.,3.),B.w), g=hcell(vec3(i,10.,3.),B.w);
    float hh=max(A.y*(1.-A.z*(1.-h.y*h.y)),1e-3), y=uv.y/hh; if(y>=1.) continue; float bx=B.x*(g.x*2.-1.)*hh*y*y+B.y*0.12*hh*sin(y*(3.+3.*g.y)+6.28*g.z)*y;
    float d=abs(fract(uv.x-(i+0.9*h.x)/n-bx+0.5)-0.5), w=0.5*A.w/n*(0.5+h.z)*pow(1.-y,B.z); o=max(o,clamp((w-d)/max(w*0.9,0.0015),0.,1.)*pt_ss(1.,0.97,y)); }
  return o; }
/* ---- v135: what the League of Legends effects used to write in Custom Code ---- */
/* Prism rays: A = count, length, length random, width ; B = split, core, seed. Returns (color, mask) */
vec3 pt_sq(vec3 x){ return exp(-x*x); }
vec4 pt_rays(vec2 uv, vec4 A, vec3 B){ vec2 p=uv-0.5; vec3 o=vec3(0.); float n=max(1.,floor(A.x+0.5));
  for(int q=0;q<24;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,11.,3.),B.z); float a=(i+0.7*h.x)*TAU/n; vec2 d=vec2(cos(a),sin(a)); float al=dot(p,d), sd=dot(p,vec2(-d.y,d.x)), len=max(A.y*(1.-A.z*h.y),1e-3), w=0.004+A.w*max(al,0.);
    float k=step(0.,al)*pt_ss(len,len*0.25,al)*(0.35+0.65*h.z), x=sd/w; o+=k*pt_sq((vec3(x)+vec3(0.5,0.,-0.5)*B.x)*2.4); }
  o+=vec3(B.y*exp(-dot(p,p)/0.0012)); o=clamp(o,0.,1.); return vec4(o,max(o.x,max(o.y,o.z))); }
/* Painted arrow that points to the right: A = head length, head width, ring, wings ; rod. Returns (inside, shade) */
vec2 pt_arrow(vec2 uv, vec4 A, float rod){ float x=uv.x*370., h=(uv.y-0.5)*78., y=abs(h), hl=A.x*370., b=366.-hl;
  float head=min((366.-x)*A.y*39./hl-y,(y-(b-x)*0.95)*0.7), rx=b-66., ring=-99., gem=-99., wing=-99., barb=-99.;
  if(A.z>0.5){ ring=min(27.-y-abs(x-rx)*0.55,y+abs(x-rx)*0.5-11.); gem=7.-y*0.8-abs(x-rx)*0.35; barb=min(min(13.-y-abs(x-rx-42.)*0.4,x-rx-20.),30.); }
  if(A.w>0.5) wing=min(min(min(4.+(96.-x)*0.5,20.)-y,(x-8.-30.*(1.-y/20.))*0.7),104.-x);
  float d=max(max(max(head,ring),max(gem,barb)),max(wing,min(rod*39.-y,min(x-30.,b+8.-x))));
  float f=step(0.,h)*0.26+0.2*step(y,(366.-x)*0.14)*step(b,x)+0.22*step(rx,x)*step(0.,ring)+0.14*step(y,14.)*step(0.,wing);
  return vec2(pt_ss(-0.4,0.6,d),clamp(0.1+1.25*f+0.3*pt_ss(210.,370.,x)*step(0.,h)+0.2*pt_ss(4.5,1.,d),0.,1.)); }
/* Threads behind a head (the head is at the top): A = count, spread, wave, thickness ; B = curls, length random, glow, seed */
float pt_trail(vec2 uv, vec4 A, vec4 B){ float n=max(1.,floor(A.x+0.5)), k=1.-uv.y, o=0.;
  for(int q=0;q<24;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,12.,3.),B.w); float x=0.5+(i/max(n-1.,1.)-0.5)*A.y*(0.07+k)+A.z*k*sin(k*B.x*(0.6+0.8*h.x)+i*2.1), w=max(A.w*mix(1.,0.27,k)*(0.6+h.y),0.0006), d=abs(uv.x-x), len=1.-B.y*h.z;
    o+=(exp(-pow(d/w,2.))+B.z*exp(-d/0.03))*pt_ss(len,len*0.3,k)*(0.4+0.6*h.y); }
  return clamp(o,0.,1.)*pt_ss(1.,0.88,uv.y)*pt_ss(0.,0.08,uv.y); }
/* Ribbons on ovals, drawn by a head that runs: A = count, radius, flat, thickness ; B = turns, tail, glow, seed */
float pt_ribbons(vec2 uv, vec4 A, vec4 B){ float n=max(1.,floor(A.x+0.5)), o=0.; vec2 p=uv-0.5;
  for(int q=0;q<16;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,13.,3.),B.w); float t=i*1.6+h.x, R=A.y*(0.5+0.5*h.x)*mix(0.75,1.05,uT); vec2 v=vec2(p.x*cos(t)-p.y*sin(t),p.x*sin(t)+p.y*cos(t));
    v.y=(v.y-0.08*(h.y-0.5))/max(mix(1.,0.35+0.35*h.y,A.z),0.05); float a=fract(atan(v.y,v.x)/TAU+0.5), tl=fract(uT*B.x+h.z-a)/max(B.y,0.02), b=pt_ss(1.,0.33,tl)*pt_ss(0.,0.39,tl), d=abs(length(v)-R), w=A.w*(0.15+0.85*b);
    o+=(exp(-pow(d/w,2.))+B.z*exp(-d/0.016))*b; }
  return clamp(o,0.,1.)*pt_ss(0.,0.1,uT)*pt_ss(1.,0.6,uT)*pt_ss(0.5,0.42,length(p)); }
/* Splash seen from above: A = count, reach, reach random, width ; B = heart, rough, melt, seed. Distance inside the liquid */
float pt_splash(vec2 uv, float nz, vec4 A, vec4 B){ vec2 p=uv-0.5; float n=max(1.,floor(A.x+0.5)), g=1.-pow(1.-uT,3.), o=B.x*g*(1.-0.8*uT)+0.02-length(p)+B.y*(nz-0.5);
  for(int q=0;q<24;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,14.,3.),B.w); float a=(i+0.8*h.x)*TAU/n+0.35*uT*(h.x-0.5), len=max(g*A.y*(1.-A.z*h.y),1e-3); vec2 d=vec2(cos(a),sin(a)); float t=dot(p,d)/len;
    if(t<0.||t>1.) continue; o=max(o,A.w*(1.-t)*(0.5+h.z)*(0.6+0.8*nz)-abs(dot(p,vec2(-d.y,d.x))+0.16*(h.y-0.5)*t*t)); }
  return o-B.z*pt_ss(0.25,1.,uT)*nz; }
/* Ring of mist that opens, hollows out and tears: A = radius at birth, at the end, thickness, rough ; tear */
float pt_puffring(vec2 uv, float nz, vec4 A, float tear){ float r=length(uv-0.5), g=1.-pow(1.-uT,3.), R=mix(A.x,A.y,g), q=r+A.w*(nz-0.5);
  float hole=mix(1.,pt_ss(R-A.z,R-A.z*0.2,q),pt_ss(0.,0.2,uT)); return pt_ss(R+0.05,R-0.05,q)*mix(0.1,1.,hole)*pt_ss(uT*tear-0.12,uT*tear+0.25,nz)*pt_ss(0.5,0.46,r); }
/* Beam in 8 drawings, like a cartoon: wide with split colors, dark, then thinner and thinner. The beam goes up. A = width, split, wobble, tip */
float pt_bd(float x, float l, float r){ return pt_ss(l-0.04,l+0.02,x)*pt_ss(r+0.04,r-0.02,x); }
float pt_ln(float x, float w){ x/=w; return exp(-x*x); }
vec4 pt_split(vec2 uv, float nz, vec4 A){ float f=floor(uT*7.99), x=(0.5-uv.x+A.z*(nz-0.5))/max(A.x,0.02), m; vec3 c;
  if(f<0.5){ c=vec3(pt_bd(x,-0.27,0.34),pt_bd(x,-0.3,0.3),pt_bd(x,-0.2,0.44)); m=pt_bd(x,-0.33,0.45); }
  else if(f<1.5){ c=vec3(pt_bd(x,-0.36,0.22),pt_bd(x,-0.27,0.36),max(pt_bd(x,-0.13,0.13),pt_bd(x,0.25,0.36))); m=pt_bd(x,-0.38,0.38); }
  else if(f<2.5){ float a=pt_bd(x,0.12,0.3), b=pt_bd(x,-0.2,-0.15); c=vec3(max(0.04,max(a,b)),max(a,0.75*b),max(0.06,b)); m=pt_bd(x,-0.28,0.28); }
  else if(f<3.5){ c=vec3(1.3*pt_ln(x,0.12),1.25*pt_ln(x,0.11),pt_ln(x,0.025)); m=pt_ln(x,0.2); }
  else if(f<4.5){ c=vec3(1.2*pt_ln(x,0.07),1.05*pt_ln(x,0.06),0.4*pt_ln(x,0.012)); m=pt_ln(x,0.13); }
  else if(f<5.5){ c=vec3(1.2*pt_ln(x,0.035),pt_ln(x,0.03),0.05); m=pt_ln(x,0.07); }
  else if(f<6.5){ c=vec3(pt_ln(x,0.018),0.65*pt_ln(x,0.016),0.05); m=pt_ln(x,0.035); }
  else { c=vec3(0.); m=0.; }
  c=mix(vec3((c.x+c.y+c.z)/3.),c,A.y); float xx=0.5-uv.x; return vec4(clamp(c,0.,1.),clamp(m,0.,1.)*pt_ss(0.,max(A.w,0.001),uv.y-0.12*xx*xx+0.07*(nz-0.5))*pt_ss(1.,0.95,uv.y)); }
/* ---- v135: what the Valorant effects used to write in Custom Code ---- */
float pt_r(float i, float s){ return fract(sin(i*12.99+s)*43758.5453); }
/* Curling splash: arms along a hook that come off. A = arms, reach, hook, thickness ; B = eaten, seed. Distance inside */
float pt_curls(vec2 uv, vec4 A, vec2 B){ vec2 p=uv-0.5; float g=1.-pow(1.-uT,2.6), o=0., n=max(1.,floor(A.x+0.5));
  for(int q=0;q<12;q++){ float i=float(q); if(i>=n) break; float r1=pt_r(i,2.3+(B.y-1.)*3.7), r2=fract(r1*57.3), an=(i+0.5*r1)/n*TAU, sd=r2>0.5?1.:-1.; vec2 l=vec2(0.);
    for(int k=1;k<11;k++){ float t=float(k)/10., b=an+sd*t*t*t*A.z*(0.9+1.3*r2)*g; vec2 c=vec2(cos(b),sin(b))*t*A.y*(0.73+0.27*r1)*g, v=c-l; float h=clamp(dot(p-l,v)/max(dot(v,v),1e-6),0.,1.), z=t-0.1+0.1*h;
      float th=A.w*mix(1.,0.235+0.647*sin(z*3.),clamp(z*4.,0.,1.))*clamp(uT*9.+0.35,0.,1.); th*=1.-clamp(B.x*pt_ss(0.35,1.,uT)*(0.3+1.6*exp(-pow((z-0.42)/0.17,2.))),0.,1.); o=max(o,1.-length(p-l-v*h)/max(th,0.0005)); l=c; } }
  return o; }
/* Growing lobes: round puffs that leave the middle. A = lobes, reach, size, heart ; seed. Distance inside the nearest */
float pt_lobes(vec2 uv, vec4 A, float seed){ vec2 p=uv-vec2(0.5,0.44); float n=max(1.,floor(A.x+0.5)), o=1.-length(p)/max(A.w*mix(0.41,1.,pow(uT,0.6)),1e-3);
  for(int q=0;q<24;q++){ float i=float(q); if(i>=n) break; float r=pt_r(i,5.1+(seed-1.)*3.7), r2=fract(r*91.7), an=i*2.4+r, t=clamp(uT*1.25-0.25*r2,0.,1.), g=1.-pow(1.-t,2.2); vec2 c=vec2(cos(an)*0.85,0.7*sin(an)+0.28)*A.y*(0.41+0.59*r)*g; o=max(o,1.-length(p-c)/max(A.z*(0.5+0.5*r2)*(0.35+0.65*g),1e-3)); }
  return o; }
/* Torn sheets: wide bent sheets and thin hooks around a body. A = sheets, hooks, bend, reach ; B = body, width, seed */
float pt_sheets(vec2 uv, vec4 A, vec3 B){ vec2 p=uv-vec2(0.5,0.42); float r=length(p), an=atan(p.y,p.x), n1=max(1.,floor(A.x+0.5)), n2=floor(A.y+0.5), o=mix(0.06*B.x,B.x,pow(uT,1.1))*(1.+0.12*sin(an*2.+1.))-r;
  for(int q=0;q<24;q++){ float i=float(q); if(i>=n1+n2) break; float r1=pt_r(i,8.2+(B.z-1.)*3.7), r2=fract(r1*57.3); bool big=i<n1; float c=big?(i+0.7*r1)/n1*TAU:(i-n1+r1)/max(n2,1.)*TAU, b=(r2>0.45?1.:-1.)*A.z*(1.2+2.6*r1)*r, x=abs(fract((an-c-b)/TAU+0.5)-0.5)*TAU*r;
    float len=A.w*(big?mix(0.1,0.755+0.245*r2,pow(uT,0.8)):mix(0.327,0.816,r2)*mix(0.8,1.,uT)), u=clamp(r/max(len,1e-3),0.,1.), th=big?B.y*mix(0.15,1.,uT)*pow(1.-u,1.15)*(1.+0.9*u):0.02*(1.-u); o=max(o,min(th-x,len-r)); }
  return o; }
/* Splash crown: a wall of liquid with thin tips. A = tips, height, spread, wall ; B = flare, drops, seed. Returns (depth, drops) */
vec2 pt_crown(vec2 uv, vec4 A, vec3 B){ float y=uv.y-0.06, x=(uv.x-0.5)/(1.+B.x*(0.8*y+3.6*y*y)), h=0.05, dr=0., n=max(1.,floor(A.x+0.5));
  for(int q=0;q<20;q++){ float i=float(q); if(i>=n) break; float r=fract(sin(i*12.9898+4.1+(B.z-1.)*3.7)*43758.5453), r2=fract(r*91.7), px=((i+0.5)/n-0.5)*A.z+(r2-0.5)*0.05, t=A.y*(0.217+0.783*r*r)*(1.-1.5*px*px)*pt_ss(0.,0.22+0.1*r2,uT+0.06), dx=abs(x-px);
    h=max(h,t*exp(-dx*mix(34.,20.,r2))+A.w*exp(-dx*9.)); vec2 v=vec2(dx*1.3,y-t-0.05-0.3*uT*r2); dr=max(dr,pt_ss(0.016,0.01,length(v))*step(1.-B.y,r2)*step(0.1,uT)); }
  return vec2(h*clamp(1.-pow(abs(x)/max(A.z*0.58,0.01),4.),0.,1.)-y,dr); }
/* Energy pillar: a bell on the ground, a column tied with a dark ribbon, then a funnel that closes. A = bell, funnel, ribbon, turns ; sway. Returns (heat, mask) */
vec2 pt_pillar(vec2 uv, float nz, vec4 A, float sway){ float T=uT, y=uv.y, w=mix(0.18+A.x*(1.-pt_ss(0.04,0.44,y))*pt_ss(0.,0.1,T)*(1.-pt_ss(0.24,0.38,T)),0.085+A.y*pt_ss(0.22,0.84,y),pt_ss(0.4,0.58,T));
  w=mix(w,0.3*sqrt(clamp(1.-pow((y-0.55)/0.27,2.),0.,1.)),pt_ss(0.88,0.98,T)); float x=clamp((uv.x-0.5-sway*sin(y*8.-T*10.)*pt_ss(0.3,0.45,T)*(1.-pt_ss(0.6,0.75,T)))/max(w,1e-3),-4.,4.), n5=nz-0.5;
  float a=asin(clamp(x,-1.,1.)), s=sin(y*11.+a*0.75-0.9*cos(a)+n5*4.5-T*A.w*TAU), lim=-0.05-0.85*abs(sin(a*0.7+y*5.+0.9+T*2.))+2.2*pt_ss(0.56,0.76,T), rb=pt_ss(lim,lim+0.16,s)*pt_ss(0.03,0.14,T);
  rb=max(rb,pt_ss(0.4,0.33,y+0.05*x*x-0.12*pt_ss(0.1,0.2,T)+0.15*n5)*pt_ss(0.06,0.13,T)*(1.-pt_ss(0.3,0.42,T)))*A.z;
  float r=length(vec2(x*0.8,(y-0.4)/0.34)), st=mix(0.58,0.32,pt_ss(0.7,0.94,T)), pour=0.3+0.54*pt_ss(st,st+0.36,y+n5*0.7+0.05*sin(y*14.+x*3.-T*14.)); pour=max(pour,0.85*pt_ss(0.075,0.055,length(vec2((x+0.15)*0.3,(y-0.4)/0.9)))*(1.-pt_ss(0.74,0.84,T)));
  float v=mix(0.42+(0.24+0.2*pt_ss(0.12,0.3,T))*exp(-r*r*1.3)+n5*0.3,pour,pt_ss(0.5,0.68,T))*mix(1.,0.3,pt_ss(0.55,0.95,abs(x))); v=clamp(mix(v,0.02+0.12*nz,rb),0.,1.);
  float lo=mix(0.,0.17,pt_ss(0.26,0.38,T))+0.05*pt_ss(0.45,0.7,T), k=pt_ss(0.,0.14,T), m=pt_ss(0.,mix(0.1,0.36,pt_ss(0.45,0.8,T)),1.-abs(x))*pt_ss(lo,lo+mix(0.03,0.15,pt_ss(0.3,0.6,T)),y-0.03*x-0.09*x*x*(1.-pt_ss(0.3,0.45,T))+n5*0.1*pt_ss(0.2,0.4,T));
  vec2 q=vec2((uv.x-0.66)/0.15,(y-0.12-0.1*(uv.x-0.66))/0.035); m*=1.-pt_ss(1.2,0.8,dot(q,q))*pt_ss(0.12,0.18,T)*(1.-pt_ss(0.26,0.34,T)); return vec2(v,m*pt_ss(mix(0.3,1.,k),mix(0.05,0.8,k),y)*pt_ss(0.,0.05,T)*(1.-pt_ss(0.96,1.,T*1.03))); }
/* Opening arch: A = radius at birth, at the end, thickness, tear ; foot */
float pt_arch(vec2 uv, float nz, vec4 A, float foot){ float x=uv.x-0.5, y=uv.y, T=uT, op=mix(A.x,A.y,1.-pow(1.-T,2.)), d=length(vec2(x,y*0.95)), ar=exp(-pow((d-op)/max(A.z*mix(1.,0.39,T),1e-3),2.))*mix(0.72,0.5,T), fi=pt_ss(op+0.04,op-0.08,d)*0.5*(1.-pt_ss(0.05,0.35,T));
  float te=mix(1.,pt_ss(mix(0.05,0.5,pt_ss(0.1,0.6,T)),mix(0.4,0.7,T),nz),A.w), ft=foot*exp(-pow(x/(0.035+0.1*exp(-y*16.)),2.))*pt_ss(mix(0.3,0.2,T),0.,y)*1.25; return clamp(max(max(ar,fi)*te,ft*(0.75+0.5*nz))*pt_ss(0.,0.05,y+0.04*nz)*(1.-pt_ss(0.6,1.,T)),0.,1.); }
/* Thin star: A = length across, length up, thickness, heart */
float pt_star(vec2 uv, vec4 A){ vec2 p=abs(uv-0.5); float k=clamp(1.-p.x/max(A.x,1e-3),0.,1.), j=clamp(1.-p.y/max(A.y,1e-3),0.,1.), r=length(p); return clamp(max(exp(-p.y/(0.001+A.z*k))*k*k,exp(-p.x/(0.001+A.z*j))*j*j)+A.w*(exp(-r*45.)+0.03*exp(-r*14.)),0.,1.); }
/* Spikes from the ground: A = spikes, length, spread, width ; heart, seed */
float pt_fan(vec2 uv, vec4 A, vec2 B){ vec2 p=vec2(uv.x-0.5,uv.y); float o=0., n=max(1.,floor(A.x+0.5)), T=uT;
  for(int q=0;q<32;q++){ float i=float(q); if(i>=n) break; float r=pt_r(i,6.1+(B.y-1.)*3.7), a=((i+0.6*r)/n-0.52)*A.z*2.9; vec2 d=vec2(sin(a),cos(a)); float len=A.y*(0.22+0.78*r*r)*mix(0.45,1.,T)*mix(1.,0.5,min(abs(a)/1.6,1.)), u=dot(p,d)/max(len,1e-3); o=max(o,step(0.,u)*(A.w*(0.375+0.625*T)*(1.-u)-abs(p.x*d.y-p.y*d.x))/0.02); }
  return clamp(max(o,B.x*(0.1+0.16*T-length(p*vec2(0.7,1.4)))/0.03),0.,1.); }
/* Slanted water blades: A = blades, slant, fingers, what (0 close, 1 strokes, 2 break). Returns (depth, foam). Tiles in U */
float pt_fing(vec2 uv){ vec2 q=vec2(24.+uv.x*24.-uv.y*9.,uv.y*5.), i=floor(q), f=fract(q); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(mod(i.x,24.),mod(i.x+1.,24.),mod(i.x,24.),mod(i.x+1.,24.))*12.99+vec4(i.y,i.y,i.y+1.,i.y+1.)*78.23)*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-0.5; }
vec2 pt_blades(vec2 uv, float nz, vec4 A){ float n=max(1.,floor(A.x+0.5)), y=uv.y, s=n+uv.x*n-y*A.y, id=mod(floor(s),n), fg=pt_fing(uv)*A.z, r=fract(sin(id*17.3+2.1)*4375.85), T=uT;
  if(A.w<0.5){ float t=clamp(T*1.45-r*0.45,0.,1.), x=fract(s)-0.5, tp=mix(-0.05,1.7,t)-abs(x-0.12)*1.2*(1.-t), d=min(mix(0.02,0.66,t*t*t)*clamp((tp-y)*2.2,0.,1.)-abs(x-0.12)+fg*0.1*t,(tp-y)*0.5); return vec2(d,max(pt_ss(0.035,0.02,d),pt_ss(0.02,0.05,x-0.05*y)*pt_ss(0.4,0.62,T))); }
  if(A.w<1.5){ float x=fract(s)-0.62, t=clamp(T*1.15-0.12+r*0.12,0.,1.), w=mix(0.27,0.1,t)*clamp((mix(1.15,0.25,t*t)-y)*2.6,0.,1.)*(1.-pt_ss(0.9,1.,T)), m=w-abs(x)+fg*mix(0.1,0.16,t), x2=fract(s+0.42)-0.5, m2=0.05*(1.-t)*clamp((0.75-y)*4.,0.,1.)*clamp((y-0.2)*6.,0.,1.)-abs(x2)+fg*0.07; return vec2(w>0.02?max(m,m2):-1.,1.); }
  float x=fract(s)-0.5, t=clamp(T*1.06-id*0.06,0.,1.), op=0.5*pow(t,0.72)*(0.55+0.45*pt_ss(0.,0.3,t)), ln=mix(clamp(1.-pow(abs(y-0.5)/mix(0.12,0.9,clamp(t*3.5,0.,1.)),2.),0.,1.),1.,pt_ss(0.25,0.4,t)), d=min(abs(x)-op*ln+(fg*0.32+(nz-0.5)*0.13)*(1.-pt_ss(0.3,0.6,t))*step(0.02,t),(1.25-0.75*pt_ss(0.45,1.,t)-y)*0.35), e=mix(0.1,0.018,pt_ss(0.2,0.55,T))*pt_ss(0.,0.06,T);
  return vec2(d,pt_ss(e,e*0.75-1e-4,d)); }
/* Slanted threads with curls: A = threads, slant, thickness, curl ; seed. Tiles in U */
float pt_vines(vec2 uv, vec4 A, float seed){ float o=0., n=max(1.,floor(A.x+0.5)), y=uv.y;
  for(int q=0;q<16;q++){ float i=float(q); if(i>=n) break; float r=pt_r(i,3.7+(seed-1.)*3.7), r2=fract(r*57.31), x=fract(uv.x-y*A.y*(1.+0.13*sin(i*2.))-(i+0.5*r)/n+0.5)-0.5+0.008*sin(y*9.+i*2.1), th=A.z*(0.375+0.625*pow(abs(sin(y*4.+i*1.7)),2.));
    o+=pt_ss(0.,0.12,y+0.1*r2)*pt_ss(1.05,0.6+0.3*r2,y)*(exp(-pow(x/th,2.))+0.22*exp(-abs(x)/0.012)); vec2 c=vec2(x-0.035,(y-0.2-0.5*r2)*0.5); float a=atan(c.y,c.x)/TAU+0.5; o+=0.55*A.w*exp(-pow((length(c)-0.034+0.024*a)/0.0022,2.))*pt_ss(0.,0.2,a); }
  return clamp(o,0.,1.); }
/* Jagged line that goes up: A = pieces, sway, thickness, lean ; seed */
float pt_jag(vec2 uv, vec4 A, float seed){ float y=uv.y*max(1.,floor(A.x+0.5)), i=floor(y), s=1.3+(seed-1.)*3.7, a=fract(sin(i*41.3+s)*437.58)-0.5, b=fract(sin((i+1.)*41.3+s)*437.58)-0.5, x=abs(uv.x-0.5+A.w*(0.8-uv.y)-mix(a,b,fract(y))*A.y+0.006*sin(uv.y*90.)); return clamp(exp(-pow(x/max(A.z,1e-4),2.))+0.3*exp(-x/(A.z*2.9+1e-4)),0.,1.)*pt_ss(0.92,0.75,uv.y); }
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
        code: c => `pt_tongues(${c.in("uv")}, ${vk(c, "count", "height", "hrand", "width")}, ${vk(c, "lean", "wave", "sharp", "seed")})` },
      pt_rays: { title: "Prism Rays", cat: "gen", kw: "rays prism rainbow star hit impact burst split chromatic light arc en ciel rayons prisme",
        desc: "Rays of light that leave the center, each one split into colors as behind a prism. Plug Color into Packed RGBA for the colors, or Mask into Value for white rays.",
        inputs: [UVIN], outputs: [{ n: "rgba", t: "c4", label: "Color" }, F("out", "Mask")],
        params: [R("count", "Rays", 1, 24, 1, 5, "How many rays."), R("len", "Length", 0.05, 0.5, 0.005, 0.48, "Length of the longest ray. 0.5 = up to the border."), R("lrand", "Length random", 0, 1, 0.01, 0.5, "0 = all the same length."), R("width", "Width", 0.005, 0.4, 0.005, 0.07, "How much a ray opens from the center."),
          R("split", "Color split", 0, 2, 0.01, 1, "0 = white rays. 1 = red on one side, blue on the other."), R("core", "Heart", 0, 2, 0.01, 1, "White point in the middle."), SEED],
        code: c => { const e = `pt_rays(${c.in("uv")}, ${vk(c, "count", "len", "lrand", "width")}, ${vk(c, "split", "core", "seed")})`; return { rgba: e, out: `(${e}.w)` }; } },
      pt_arrow: { title: "Painted Arrow", cat: "gen", kw: "arrow projectile bow spear weapon dart lance painted facets flèche javelot",
        desc: "An arrow or a spear that points to the right, in flat facets with bright borders, like a hand painted texture. Mask is the shape, Shade goes from the dark facets to the bright ones: plug it into Value and color it with the ramp of the Output.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("shade", "Shade")],
        params: [R("head", "Head length", 0.05, 0.6, 0.01, 0.2, "Length of the tip, as a part of the arrow."), R("hw", "Head width", 0.1, 1, 0.01, 0.59, "Width of the tip, as a part of the height of the picture."), R("rod", "Rod", 0.02, 0.5, 0.005, 0.115, "Thickness of the rod."), C("ring", "Ring and gem", true, "The ornament behind the tip."), C("wing", "Feathers", true, "The feathers at the back.")],
        code: c => { const e = `pt_arrow(${c.in("uv")}, ${vk(c, "head", "hw", "ring", "wing")}, ${c.p("rod")})`; return { out: `(${e}.x)`, shade: `(${e}.y)` }; } },
      pt_trail: { title: "Trail Threads", cat: "gen", kw: "trail threads tail projectile spirit soul comet streaks ribbons traînée fils",
        desc: "Thin threads that leave a head at the top of the picture, wave and fade toward the bottom: the trail of a spirit or of a magic projectile. Still: let a Distortion texture move it in the Effect workspace.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Threads", 1, 24, 1, 6, "How many threads."), R("spread", "Spread", 0, 1, 0.01, 0.55, "How far apart they are at the back."), R("wave", "Wave", 0, 0.5, 0.005, 0.18, "How far they go to the sides."), R("curls", "Curls", 0, 20, 0.1, 5, "How many times they turn."), R("thick", "Thickness", 0.001, 0.05, 0.0005, 0.011, "Thickness near the head."), R("lrand", "Length random", 0, 0.9, 0.01, 0.45, "0 = all the same length."), R("glow", "Glow", 0, 2, 0.01, 0.3, "A soft light around the threads."), SEED],
        code: c => `pt_trail(${c.in("uv")}, ${vk(c, "count", "spread", "wave", "thick")}, ${vk(c, "curls", "lrand", "glow", "seed")})` },
      pt_ribbons: { title: "Orbit Ribbons", cat: "gen", kw: "ribbons orbit swirl circle spin energy atom turn rubans orbite tourbillon", anim: true,
        desc: "Ribbons of light that run along ovals around the center, with a thin tail: a spell that gathers, a projectile that turns back. One shot: they appear, run, then fade.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Ribbons", 1, 16, 1, 4, "How many ribbons."), R("rad", "Radius", 0.05, 0.48, 0.005, 0.4, "Size of the largest oval."), R("flat", "Flatten", 0, 1, 0.01, 1, "0 = circles, 1 = ovals seen from the side."), R("thick", "Thickness", 0.0005, 0.03, 0.0005, 0.0053, "Thickness of the ribbon."), R("turns", "Turns", 0, 4, 0.05, 0.9, "How many times a ribbon goes around during the animation."), R("tail", "Tail", 0.05, 1, 0.01, 0.36, "Length of a ribbon, as a part of a full turn."), R("glow", "Glow", 0, 2, 0.01, 0.22, "A soft light around the ribbons."), SEED],
        code: c => `pt_ribbons(${c.in("uv")}, ${vk(c, "count", "rad", "flat", "thick")}, ${vk(c, "turns", "tail", "glow", "seed")})` },
      pt_splash: { title: "Splash Tongues", cat: "gen", kw: "splash water liquid burst drops acid blood impact star from above éclaboussure eau", anim: true,
        desc: "A splash seen from above: pointed tongues of liquid that leave the center, bend and melt. Depth is the distance inside the liquid: a Remap near 0 gives the bright border.",
        inputs: [UVIN, { n: "noise", t: "f", label: "Noise", def: 0.5 }], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("count", "Tongues", 1, 24, 1, 9, "How many tongues."), R("reach", "Reach", 0.05, 0.5, 0.005, 0.46, "Length of the longest tongue. 0.5 = up to the border."), R("rrand", "Reach random", 0, 1, 0.01, 0.55, "0 = all the same length."), R("width", "Width", 0.005, 0.2, 0.001, 0.05, "Width at the foot of a tongue."), R("heart", "Heart", 0, 0.4, 0.005, 0.07, "Size of the liquid in the middle."), R("rough", "Roughness", 0, 0.5, 0.005, 0.14, "How much the Noise input bends the border."), R("melt", "Melt", 0, 0.4, 0.005, 0.09, "How much of it is gone at the end."), SEED],
        code: c => { const e = `pt_splash(${c.in("uv")}, ${c.in("noise")}, ${vk(c, "count", "reach", "rrand", "width")}, ${vk(c, "heart", "rough", "melt", "seed")})`; return { out: `smoothstep(0.,0.006,${e})`, depth: `(${e})` }; } },
      pt_puffring: { title: "Opening Ring", cat: "gen", kw: "ring mist smoke frost dust shockwave open burst impact anneau brume givre", anim: true,
        desc: "A ball of mist that opens into a ring, then tears and melts. Plug a noise into Noise: it gives the torn border. For frost, dust or smoke pushed outside by a hit.",
        inputs: [UVIN, { n: "noise", t: "f", label: "Noise", def: 0.5 }], outputs: [F("out", "")],
        params: [R("r0", "Radius at birth", 0.02, 0.5, 0.005, 0.27, "Size at the start."), R("r1", "Radius at the end", 0.02, 0.5, 0.005, 0.4, "Size at the end. It opens fast, then slows down."), R("thick", "Thickness", 0.02, 0.4, 0.005, 0.14, "Thickness of the ring."), R("rough", "Roughness", 0, 0.6, 0.01, 0.2, "How much the Noise input bends the border."), R("tear", "Tear", 0, 1, 0.01, 0.62, "How much the Noise input makes holes in it with time.")],
        code: c => `pt_puffring(${c.in("uv")}, ${c.in("noise")}, ${vk(c, "r0", "r1", "thick", "rough")}, ${c.p("tear")})` },
      pt_split: { title: "Cartoon Beam", cat: "gen", kw: "beam laser prism split chromatic cartoon anime frames shot rayon laser dessin animé", anim: true,
        desc: "The whole life of a laser shot in 8 drawings, as in a cartoon: wide and white with split colors, one dark drawing, then a line that gets thinner. It goes up in the picture. Use it as a flipbook of 8 frames, with Frames without blending.",
        inputs: [UVIN, { n: "noise", t: "f", label: "Noise", def: 0.5 }], outputs: [{ n: "rgba", t: "c4", label: "Color" }, F("out", "Mask")],
        params: [R("width", "Width", 0.1, 1.2, 0.01, 1, "Width of the beam."), R("split", "Color split", 0, 1, 0.01, 1, "0 = white and gray. 1 = red, green and blue have different widths."), R("wobble", "Wobble", 0, 0.2, 0.001, 0.012, "How much the Noise input bends the borders."), R("tip", "Fade of the start", 0, 0.5, 0.01, 0.16, "Length of the fade at the bottom.")],
        code: c => { const e = `pt_split(${c.in("uv")}, ${c.in("noise")}, ${vk(c, "width", "split", "wobble", "tip")})`; return { rgba: e, out: `(${e}.w)` }; } },
      pt_curls: { title: "Curling Splash", cat: "gen", kw: "splash arms hooks curl ink acid poison blot éclaboussure bras", anim: true,
        desc: "A flat splash seen from above: thick arms that leave the center, curl like hooks, then come off and shrink. One shot.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("count", "Arms", 1, 12, 1, 6, "How many arms."), R("reach", "Reach", 0.05, 0.5, 0.005, 0.44, "Length of the longest arm."), R("hook", "Hook", 0, 3, 0.01, 1, "How much the tips curl. 0 = straight."), R("thick", "Thickness", 0.01, 0.2, 0.001, 0.085, "Thickness near the center."), R("eat", "Come off", 0, 1, 0.01, 1, "How much the middle of the arms is eaten at the end: the tips stay alone."), SEED],
        code: c => { const e = `pt_curls(${c.in("uv")}, ${vk(c, "count", "reach", "hook", "thick")}, ${vk(c, "eat", "seed")})`; return { out: `smoothstep(0.,0.12,${e})`, depth: `(${e})` }; } },
      pt_lobes: { title: "Growing Lobes", cat: "gen", kw: "lobes puff cloud smoke gas burst toon lobe nuage fumée bourgeon", anim: true,
        desc: "A toon cloud that grows: round lobes leave the middle one after the other. Depth is the distance inside the nearest lobe. One shot.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("count", "Lobes", 1, 24, 1, 10, "How many lobes around the middle."), R("reach", "Reach", 0, 0.5, 0.005, 0.34, "How far they go."), R("size", "Size", 0.02, 0.4, 0.005, 0.15, "Size of the largest lobe."), R("heart", "Heart", 0.01, 0.5, 0.005, 0.17, "Size of the middle one."), SEED],
        code: c => { const e = `pt_lobes(${c.in("uv")}, ${vk(c, "count", "reach", "size", "heart")}, ${c.p("seed")})`; return { out: `smoothstep(0.,0.1,${e})`, depth: `(${e})` }; } },
      pt_sheets: { title: "Torn Sheets", cat: "gen", kw: "sheets burst shock hooks gas flame toon star voiles déchirés onde", anim: true,
        desc: "The shock before an explosion: thin hooks, then wide bent sheets that join into one body. One shot, very fast.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("count", "Sheets", 1, 12, 1, 6, "How many wide sheets."), R("hooks", "Hooks", 0, 12, 1, 5, "How many thin hooks."), R("bend", "Bend", 0, 2, 0.01, 1, "How much they turn around the center."), R("reach", "Reach", 0.05, 0.6, 0.005, 0.49, "Length of the longest one."), R("body", "Body", 0, 0.5, 0.005, 0.33, "Size of the middle at the end."), R("width", "Width", 0.01, 0.3, 0.005, 0.135, "Width of the sheets at the end."), SEED],
        code: c => { const e = `pt_sheets(${c.in("uv")}, ${vk(c, "count", "hooks", "bend", "reach")}, ${vk(c, "body", "width", "seed")})`; return { out: `smoothstep(0.,0.007,${e})`, depth: `(${e})` }; } },
      pt_crown: { title: "Splash Crown", cat: "gen", kw: "crown splash water acid milk drop side view couronne éclaboussure goutte", anim: true,
        desc: "A splash seen from the side: a wall of liquid that rises, with thin tips and a few drops above them. One shot: it stands up in the first third.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("tips", "Tips", 1, 20, 1, 9, "How many tips."), R("height", "Height", 0.05, 0.9, 0.01, 0.46, "Height of the tallest tip."), R("spread", "Width", 0.1, 0.95, 0.01, 0.62, "Width of the crown at the foot."), R("wall", "Wall", 0, 0.4, 0.005, 0.1, "Height of the liquid between the tips."), R("flare", "Flare", 0, 2, 0.01, 1, "How much the crown opens toward the top."), R("drops", "Drops", 0, 1, 0.01, 0.25, "Part of the tips that throw a drop."), SEED],
        code: c => { const e = `pt_crown(${c.in("uv")}, ${vk(c, "tips", "height", "spread", "wall")}, ${vk(c, "flare", "drops", "seed")})`; return { out: `max(smoothstep(0.,0.02,${e}.x),${e}.y)`, depth: `(${e}.x)` }; } },
      pt_pillar: { title: "Energy Pillar", cat: "gen", kw: "pillar column beam ribbon funnel bell ultimate energy pilier colonne énergie", anim: true,
        desc: "The whole life of a pillar of energy: a wide bell on the ground, a column tied with one dark ribbon, then a funnel that pours light and closes. Heat goes from the dark ribbon to the white heart: plug it into Value and color it with the ramp. One shot.",
        inputs: [UVIN, { n: "noise", t: "f", label: "Noise", def: 0.5 }], outputs: [F("out", "Heat"), F("mask", "Mask")],
        params: [R("bell", "Bell", 0, 0.4, 0.005, 0.28, "Width of the bell on the ground at the start."), R("funnel", "Funnel", 0, 0.45, 0.005, 0.25, "Width of the funnel at the top."), R("ribbon", "Ribbon", 0, 1, 0.01, 1, "Strength of the dark ribbon around the column."), R("turns", "Turns", 0, 4, 0.01, 1.27, "How fast the ribbon climbs."), R("sway", "Sway", 0, 0.15, 0.001, 0.03, "How much the column moves from side to side.")],
        code: c => { const e = `pt_pillar(${c.in("uv")}, ${c.in("noise")}, ${vk(c, "bell", "funnel", "ribbon", "turns")}, ${c.p("sway")})`; return { out: `(${e}.x)`, mask: `(${e}.y)` }; } },
      pt_arch: { title: "Opening Arch", cat: "gen", kw: "arch dome shockwave fire burst explosion side view arche explosion souffle", anim: true,
        desc: "An arch of fire or light that opens from the ground and tears, with a hot flame at its foot. For an explosion seen from the side. One shot.",
        inputs: [UVIN, { n: "noise", t: "f", label: "Noise", def: 0.5 }], outputs: [F("out", "")],
        params: [R("r0", "Radius at birth", 0.02, 0.5, 0.005, 0.12, "Size at the start."), R("r1", "Radius at the end", 0.02, 0.5, 0.005, 0.34, "Size at the end."), R("thick", "Thickness", 0.005, 0.3, 0.005, 0.09, "Thickness of the arch at the start. It gets thinner."), R("tear", "Tear", 0, 1, 0.01, 1, "How much the Noise input makes holes in it."), R("foot", "Flame at the foot", 0, 2, 0.01, 1, "Strength of the flame in the middle.")],
        code: c => `pt_arch(${c.in("uv")}, ${c.in("noise")}, ${vk(c, "r0", "r1", "thick", "tear")}, ${c.p("foot")})` },
      pt_star: { title: "Thin Star", cat: "gen", kw: "star glint cross flare lens sparkle anamorphic étoile reflet éclat",
        desc: "A razor-thin star: a long line across, a shorter one up, a small white heart. For a glint, a flash or a lens flare.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("lx", "Length across", 0.02, 0.5, 0.005, 0.49, "Half of the long line."), R("ly", "Length up", 0.02, 0.5, 0.005, 0.3, "Half of the vertical line."), R("thick", "Thickness", 0.0005, 0.05, 0.0005, 0.006, "Thickness near the center."), R("heart", "Heart", 0, 3, 0.01, 1, "Light in the middle.")],
        code: c => `pt_star(${c.in("uv")}, ${vk(c, "lx", "ly", "thick", "heart")})` },
      pt_fan: { title: "Spikes from the Ground", cat: "gen", kw: "spikes fan burst impact rays ground crown light pointes éventail impact", anim: true,
        desc: "Spikes of light that leave one point at the bottom of the picture and grow: the first frames of an impact on the ground. One shot.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Spikes", 1, 32, 1, 13, "How many spikes."), R("len", "Length", 0.1, 1, 0.01, 0.9, "Length of the longest one."), R("spread", "Spread", 0.1, 1.1, 0.01, 1, "0.1 = a narrow jet, 1 = a half circle."), R("width", "Width", 0.005, 0.2, 0.001, 0.08, "Width at the foot, at the end."), R("heart", "Heart", 0, 1, 0.01, 1, "A ball of light at the foot."), SEED],
        code: c => `pt_fan(${c.in("uv")}, ${vk(c, "count", "len", "spread", "width")}, ${vk(c, "heart", "seed")})` },
      pt_blades: { title: "Water Blades", cat: "gen", kw: "water blades dome close break ribbons strokes cuts torn lames eau rubans", anim: true,
        desc: "Slanted blades of water on a dome or a wall. Close: they climb and join until everything is covered. Strokes: white strokes that get thinner. Break: cuts open and only ribbons stay. Foam is the white border. Tiles in U. One shot.",
        inputs: [UVIN, { n: "noise", t: "f", label: "Noise", def: 0.5 }], outputs: [F("out", "Mask"), F("foam", "Foam"), F("depth", "Depth")],
        params: [S("what", "What", [["close", "Close"], ["strokes", "Strokes"], ["break", "Break"]], "close", "What the blades do during the animation."), R("count", "Blades", 1, 12, 1, 3, "How many blades across the frame. Whole number: it tiles."), R("slant", "Slant", -3, 3, 0.05, 0.75, "How much they lean."), R("fing", "Torn borders", 0, 2, 0.01, 1, "Fingers of water on the borders.")],
        code: c => { const e = `pt_blades(${c.in("uv")}, ${c.in("noise")}, vec4(${c.p("count")},${c.p("slant")},${c.p("fing")},${c.p("what")}))`; return { out: `smoothstep(0.,0.012,${e}.x)`, foam: `(${e}.y)`, depth: `(${e}.x)` }; } },
      pt_vines: { title: "Slanted Threads", cat: "gen", kw: "threads gold lines curls vines swirl dome calligraphy fils or volutes",
        desc: "Thin threads that climb and lean, each with a small curl: lines of gold on a dome or around a column. Tiles in U.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Threads", 1, 16, 1, 5, "How many threads."), R("slant", "Slant", -1, 1, 0.01, 0.23, "How much they lean."), R("thick", "Thickness", 0.0005, 0.03, 0.0005, 0.0064, "Thickness at the widest place."), R("curl", "Curls", 0, 2, 0.01, 1, "Strength of the small spirals."), SEED],
        code: c => `pt_vines(${c.in("uv")}, ${vk(c, "count", "slant", "thick", "curl")}, ${c.p("seed")})` },
      pt_jag: { title: "Jagged Line", cat: "gen", kw: "crack lightning fissure broken line bolt fêlure éclair cassure",
        desc: "One broken line that goes up the picture, with a soft light: a crack in a shield, a simple bolt.",
        inputs: [UVIN], outputs: [F("out", "")],
        params: [R("count", "Pieces", 1, 24, 1, 6, "How many straight pieces."), R("sway", "Sway", 0, 1, 0.01, 0.22, "How far it goes to the sides."), R("thick", "Thickness", 0.0005, 0.05, 0.0005, 0.007, "Thickness of the line."), R("lean", "Lean", -0.5, 0.5, 0.01, 0.1, "Leans the whole line."), SEED],
        code: c => `pt_jag(${c.in("uv")}, ${vk(c, "count", "sway", "thick", "lean")}, ${c.p("seed")})` }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    pt_crest: "The white border of a wave, of a wall of water or of a puddle: put it on a strip of mesh along the edge and let it flow with Speed X in the Effect workspace.",
    pt_strokes: "Threads of gold in water, magic calligraphy, gusts of wind: a still texture that flows (Speed X), with a dissolve to make the threads appear one after the other.",
    pt_bars: "The bars of light of a laser, of a hologram or of a scan: use the Random output to give each bar its own color, and two layers with two Speed X so that they cross.",
    pt_rays: "The colored star of a hit, of a crystal or of a prism: one still texture on a sprite that lives 0.3 second.",
    pt_arrow: "The projectile of an archer: put it on a thin card along X (two crossed cards for a view from the side) and let a trail follow it.",
    pt_trail: "The threads behind a spirit or a magic orb: a sprite with Facing set to Velocity, and a Distortion that flows toward the back.",
    pt_ribbons: "A spell that gathers its strength or a projectile that turns back: flat on the ground, additive, half a second.",
    pt_splash: "The birth of a wave, a drop of acid, blood: plug a Warp Noise into Noise, and use Depth for the border and the veins.",
    pt_puffring: "Frost, dust or smoke after a hit, on two or three sprites with a random rotation.",
    pt_curls: "The first drop of a poison or ink spell, flat on the ground, during a quarter of a second.",
    pt_lobes: "A toon cloud of gas: use Depth with a noise to cut the lobes at the end.",
    pt_sheets: "The two or three frames just before a big shape appears: it hides the change.",
    pt_crown: "A drop that hits a pool: a sprite that stands on the ground, 0.6 second. Two seeds on two layers look like many splashes.",
    pt_pillar: "The heart of an ultimate: a tall sprite, with a Warp Noise in Noise and a hot ramp on the Output.",
    pt_arch: "The breath of an explosion behind a character: a wide sprite that stands on the ground, half a second.",
    pt_star: "The glint of a hit, of a sword or of an eye: one sprite that lives 0.2 second.",
    pt_fan: "The impact of a beam or of a strike from the sky: a sprite with Bottom of the sprite on its position.",
    pt_blades: "A dome or a wall of water that closes, then breaks: three flipbooks, one for each choice of What.",
    pt_vines: "Threads of gold on a dome: a still texture with a dissolve from the bottom, so that they climb.",
    pt_jag: "The crack of a shield: a still texture on the dome, with a dissolve that runs along it.",
    pt_split: "The shot of a prism laser: a sprite with Facing set to Velocity, a large Stretch, and Frames without blending.",
    pt_tongues: "The flames at the foot of a beam or of a wall of fire, grass, roots: put it on a short cylinder with an upward distortion and the flames live without a flipbook."
  });
})();
