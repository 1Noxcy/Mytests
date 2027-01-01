/* VFX All-in-One · fx-water.js (v145) — extension module (see mesh-core.js for the contract). Real water that falls, and the rock around it.
 * Texture nodes: wf_fall (Falling Water: clumps, threads and holes, seamless both ways), wf_spray (Water Spray: drops and mist thrown up, for a flipbook).
 * Mesh nodes: mwfall (Falling Water Sheet: V counts the seconds of the fall), mcliff (Rock Cliff with a river bed), mrocks (Boulders).
 * GLSL functions are prefixed wf_. Mesh parameters speak Unreal axes (X forward, Y right, Z up, cm); the computation runs in the internal Y-up space. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureGlsl || !AF.registerTextureNodes || !AF.registerMeshNodes) return;

  AF.registerTextureGlsl(`
/* ---- fx-water.js ---- */
float wf_ss(float a, float b, float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
/* One layer of falling clumps: a ragged head at the bottom, a long tail that thins out above. n = cells across, down ; L = length, in cells */
float wf_clumps(vec2 uv, vec2 n, float L, float seed){ vec2 p=uv*n, i=floor(p); float o=0.;
  for(int y=-3;y<=0;y++) for(int x=-1;x<=1;x++){ vec2 g=i+vec2(float(x),float(y)); vec3 h=hcell(vec3(mod(g,n),31.),seed), k=hcell(vec3(mod(g,n),32.),seed);
    vec2 c=g+vec2(0.5+(h.x-0.5)*0.9,h.y); float len=L*(0.55+0.9*h.z), t=(p.y-c.y)/len; if(t<-0.12||t>1.) continue;
    float w=(0.16+0.42*k.x)*mix(1.,0.45,clamp(t,0.,1.)), d=abs(p.x-c.x-0.12*sin(t*5.+k.y*6.28))/w; if(d>1.) continue;
    o=max(o,(1.-d*d)*wf_ss(-0.12,0.05,t-0.07*d)*pow(1.-clamp(t,0.,1.),1.15)*(0.55+0.45*k.z)); }
  return o; }
/* thickness of the falling water. A = clumps across, clumps down, length, threads ; B = holes, fine detail, seed */
float wf_thick(vec2 uv, vec4 A, vec3 B){ vec2 n=max(vec2(1.),floor(A.xy+0.5)); float s=B.z;
  vec2 w=uv+vec2(0.16/n.x*fbm(vec3(uv*vec2(n.x,n.y*1.)*2.,1.),vec3(n*2.,4.),3.,s+3.), 0.10/n.y*fbm(vec3(uv*n*vec2(4.,2.),2.),vec3(n*vec2(4.,2.),4.),3.,s+4.));
  float c=max(wf_clumps(w,n,A.z,s), max(0.8*wf_clumps(w,n*2.,A.z,s+11.), 0.55*wf_clumps(w,n*vec2(5.,3.),A.z*1.2,s+23.)));
  float th=0.5+0.5*fbm(vec3(w*n*vec2(9.,1.),3.),vec3(n*vec2(9.,1.),4.),3.,s+5.);
  float dt=0.5+0.5*fbm(vec3(w*n*vec2(12.,7.),5.),vec3(n*vec2(12.,7.),4.),4.,s+6.), body=0.5+0.5*fbm(vec3(uv*n,6.),vec3(n,4.),2.,s+7.);
  float h=c*0.95+A.w*(th-0.5)*(0.5+c)+B.y*(dt-0.5)*(0.35+c)+(body-0.5)*0.55; return h+0.28-B.x*0.6; }
/* (light on the water, opacity, thickness). C = light angle, relief, softness */
vec3 wf_fall(vec2 uv, vec4 A, vec3 B, vec3 C){ float h=wf_thick(uv,A,B), a=radians(C.x); vec2 e=vec2(cos(a),sin(a))*0.006; float h2=wf_thick(uv+e,A,B), h3=wf_thick(uv+e*3.5,A,B);
  float op=wf_ss(0.,max(C.z,0.01),h), l=0.42+0.42*clamp(h,0.,1.2)+C.y*((h-h2)*0.9+(h-h3)*0.55); return vec3(clamp(l,0.,1.),op,clamp(h,0.,1.)); }
/* Aerated water: a thick, soft, white mass seen from far: wide soft masses with feathered heads, long soft strands, a fine fuzz on the borders. A = masses across, down, strands, fuzz ; B = gaps, softness, seed */
float wf_mass(vec2 uv, vec4 A, vec3 B){ vec2 n=max(vec2(1.),floor(A.xy+0.5)); float s=B.z;
  vec2 w=uv+vec2(0.10/n.x*fbm(vec3(uv*n*vec2(2.,1.),1.),vec3(n*vec2(2.,1.),4.),3.,s+3.), 0.22/n.y*fbm(vec3(uv*n*vec2(3.,1.),2.),vec3(n*vec2(3.,1.),4.),3.,s+4.));
  float f1=fbm(vec3(uv*n*vec2(8.,10.),7.),vec3(n*vec2(8.,10.),4.),5.,s+8.), f2=fbm(vec3(uv*n*vec2(20.,9.),8.),vec3(n*vec2(20.,9.),4.),4.,s+9.);
  w+=A.w*vec2(0.035/n.x*f2,0.075/n.y*f1);
  float big=0.5+0.5*fbm(vec3(w*n,3.),vec3(n,4.),3.,s+5.), mid=0.5+0.5*fbm(vec3(w*n*vec2(4.,2.),4.),vec3(n*vec2(4.,2.),4.),4.,s+6.), str=0.5+0.5*fbm(vec3(w*n*vec2(11.,1.),5.),vec3(n*vec2(11.,1.),4.),4.,s+7.), th=0.5+0.5*fbm(vec3(w*n*vec2(30.,2.),6.),vec3(n*vec2(30.,2.),4.),3.,s+12.);
  float c=max(wf_clumps(w,n*vec2(2.,1.),1.3,s+21.),0.75*wf_clumps(w,n*vec2(4.,2.),1.1,s+31.));
  return 0.5+(big-0.5)*0.95+(mid-0.5)*1.25+A.z*((str-0.5)*0.9+(th-0.5)*0.35)+c*0.62+A.w*0.16*(f1+f2)-B.x*0.8; }
vec3 wf_veil(vec2 uv, vec4 A, vec3 B, vec2 C){ float h=wf_mass(uv,A,B), a=radians(C.x); vec2 e=vec2(cos(a),sin(a)); float h2=wf_mass(uv+e*0.008,A,B), h3=wf_mass(uv+e*0.035,A,B);
  float op=wf_ss(0.,1.,(h+0.12)/max(B.y,0.05)), l=0.2+0.27*clamp(h,0.,1.8)+C.y*((h-h2)*0.55+(h-h3)*0.42); return vec3(clamp(l,0.,1.),op,clamp(h,0.,1.)); }
/* Broken rock: flat tilted facets, one size in another, with cracks between the big ones, then a fine grain. A = blocks across, blocks up, depth of the small ones, cracks ; B = grain, seed */
vec2 wf_facet(vec2 x, vec2 per, float tilt, float seed){ vec2 i=floor(x), f=x-i; float a=9., b=9., h=0.; for(int y=-1;y<=1;y++) for(int q=-1;q<=1;q++){ vec2 g=vec2(float(q),float(y)); vec3 r=hcell(vec3(mod(i+g,per),51.),seed), t=hcell(vec3(mod(i+g,per),52.),seed); vec2 d=f-g-0.12-0.76*r.xy; float l=dot(d,d); if(l<a){ b=a; a=l; h=r.z+tilt*dot(t.xy-0.5,d); } else if(l<b) b=l; } return vec2(h,sqrt(b)-sqrt(a)); }
float wf_rock(vec2 uv, vec4 A, vec2 B){ vec2 n=max(vec2(1.),floor(A.xy+0.5)); vec2 w=uv+0.05/n.x*vec2(fbm(vec3(uv*n*2.,1.),vec3(n*2.,4.),3.,B.y+3.),fbm(vec3(uv*n*2.,2.),vec3(n*2.,4.),3.,B.y+4.)); float h=0., a=0.5, s=0.;
  for(int k=0;k<4;k++){ vec2 m=n*(k==0?1.:k==1?2.:k==2?5.:11.); vec2 c=wf_facet(w*m,m,1.3,B.y+float(k)*7.); h+=a*c.x; if(k<2) h-=A.w*a*0.55*(1.-wf_ss(0.,0.07,c.y))*step(0.35,hcell(vec3(floor(w*m),5.),B.y).x); s+=a; a*=mix(0.3,0.75,A.z); }
  return clamp(h/s*0.85+0.08+B.x*0.35*fbm(vec3(uv*n*12.,3.),vec3(n*12.,4.),4.,B.y+9.),0.,1.); }
/* Spray thrown up from the bottom of the frame: drops that fly as thrown stones, each one drawn as a short streak. A = drops, height, spread, drop size ; B = mist, seed. Returns (light, opacity) */
vec2 wf_spray(vec2 uv, vec4 A, vec2 B){ float t=uT, o=0., n=min(A.x,160.); vec2 f=vec2(0.5,0.06); float g=2.*A.y*4.;
  for(int q=0;q<160;q++){ float i=float(q); if(i>=n) break; vec3 h=hcell(vec3(i,41.,3.),B.y), k=hcell(vec3(i,42.,3.),B.y); float t0=0.22*h.z, s=(t-t0)/(1.-t0); if(s<=0.||s>=1.) continue;
    float an=(h.x-0.5)*A.z*2.4, v=(0.35+0.65*k.x)*A.y*4.; vec2 V=vec2(sin(an)*v*0.6,cos(an)*v), p=f+vec2((k.y-0.5)*0.22,0.)+V*s*0.96-vec2(0.,0.5*g*1.9*s*s), d=V-vec2(0.,g*1.9*s); float sp=length(d); d/=max(sp,1e-4);
    vec2 r=uv-p; float al=dot(r,d), ac=dot(r,vec2(-d.y,d.x)), sz=A.w*(0.35+0.9*k.z*k.z)*(1.-0.45*s), ln=sz*(1.2+sp*1.1); float m=exp(-pow(ac/sz,2.)-pow(al/ln,2.)); o+=m*(1.-wf_ss(0.7,1.,s))*(0.5+0.5*k.z); }
  float z=0.5+0.5*fbm(vec3(uv*5.+vec2(0.,-t*1.6),t*1.2),vec3(64.,64.,64.),4.,B.y+2.), R=mix(0.05,0.34,1.-pow(1.-t,2.2)); vec2 c=uv-f-vec2(0.,A.y*0.52*sin(min(t*1.9,1.57))); c.y*=0.8; float ms=wf_ss(0.2,1.3,z*2.2+0.35-length(c)/max(R,1e-3)*1.15)*B.x*(1.-wf_ss(0.25,1.,t))*wf_ss(0.,0.06,t);
  float a=clamp(o+ms*(0.35+0.65*z),0.,1.)*wf_ss(0.,0.03,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y))); return vec2(clamp(0.62+0.3*o+0.35*(z-0.5)+0.3*c.y,0.,1.),a); }
`);

  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing.");
    const vk = (c, ...k) => `vec${k.length}(${k.map(q => c.p(q)).join(",")})`;
    return {
      wf_fall: { title: "Falling Water", cat: "gen", kw: "waterfall water fall cascade river stream rapids whitewater clumps foam flow chute eau rivière torrent écume",
        desc: "Real water that falls: clumps with a ragged head at the bottom and a long tail above, threads, holes where the rock shows. Seamless both ways: one still picture that flows down for ever with Speed Y (negative = down). Water is the light on it, Opacity its holes.",
        inputs: [UVIN], outputs: [F("out", "Water"), F("alpha", "Opacity"), F("thick", "Thickness")],
        params: [R("nx", "Clumps across", 1, 12, 1, 4, "How many big clumps across the frame. Smaller ones are added by themselves. Whole number: it tiles."), R("ny", "Clumps down", 1, 8, 1, 2, "How many rows of big clumps from the top to the bottom."), R("len", "Tail length", 0.5, 2.6, 0.05, 1.7, "Long tails = fast water."),
          R("thr", "Threads", 0, 1.5, 0.01, 0.55, "Thin vertical threads, as in a smooth sheet of water."), R("holes", "Holes", 0, 1.5, 0.01, 0.5, "0 = a full sheet of water, 1 = torn strips, the rock shows between them."), R("fine", "Fine detail", 0, 1.5, 0.01, 0.6, "Small ragged detail: drops and froth."),
          R("ang", "Light angle °", -180, 180, 1, 125, "Where the light comes from: 0 = right, 90 = above, 180 = left."), R("rel", "Relief", 0, 3, 0.01, 1, "How much the light shows the bumps of the water."), R("soft", "Softness", 0.01, 1, 0.01, 0.35, "Low = cut out, high = thin water fades slowly."), SEED],
        code: c => { const e = `wf_fall(${c.in("uv")}, ${vk(c, "nx", "ny", "len", "thr")}, ${vk(c, "holes", "fine", "seed")}, ${vk(c, "ang", "rel", "soft")})`; return { out: `(${e}.x)`, alpha: `(${e}.y)`, thick: `(${e}.z)` }; } },
      wf_veil: { title: "Aerated Water", cat: "gen", kw: "waterfall water white aerated curtain veil mass foam soft big tall distance cascade chute eau rideau voile blanche",
        desc: "The white water of a tall waterfall seen from some distance: soft thick masses with feathered heads, long strands and a fine fuzz, full of air. Seamless both ways: one still picture that flows down for ever with Speed Y (negative = down). For a small fall seen from near, take Falling Water.",
        inputs: [UVIN], outputs: [F("out", "Water"), F("alpha", "Opacity"), F("thick", "Thickness")],
        params: [R("nx", "Masses across", 1, 12, 1, 3, "How many big masses across the frame."), R("ny", "Masses down", 1, 12, 1, 2, "How many down. Fewer = longer."), R("str", "Strands", 0, 2, 0.01, 0.8, "Long vertical strands."), R("fuzz", "Fuzz", 0, 2, 0.01, 1, "Fine torn detail on every border: water broken into drops."),
          R("gap", "Gaps", 0, 1, 0.01, 0.25, "How much the veil opens and lets what is behind show."), R("soft", "Softness", 0.05, 2, 0.01, 0.8, "How slowly the opacity rises from a gap to a thick mass."), R("la", "Light angle°", -180, 180, 1, 110, "Where the light comes from: 90 = above."), R("rel", "Relief", 0, 3, 0.01, 1, "Light and shadow on the masses."), SEED],
        code: c => { const e = `wf_veil(${c.in("uv")}, ${vk(c, "nx", "ny", "str", "fuzz")}, ${vk(c, "gap", "soft", "seed")}, ${vk(c, "la", "rel")})`; return { out: `(${e}.x)`, alpha: `(${e}.y)`, thick: `(${e}.z)` }; } },
      wf_rock: { title: "Broken Rock", cat: "gen", kw: "rock stone cliff facets fracture broken granite basalt strata height roche pierre falaise cassée",
        desc: "The height of a broken stone: flat tilted facets, one size in another, cracks and a fine grain. Seamless. Use it as the texture and the relief of a cliff, or plug it into a Normal map.",
        inputs: [UVIN], outputs: [F("out", "Height")],
        params: [R("nx", "Blocks across", 1, 12, 1, 3, "How many big blocks across the frame."), R("ny", "Blocks up", 1, 12, 1, 4, "More blocks up than across = wide layers (strata); the other way = columns."), R("small", "Small facets", 0, 1, 0.01, 0.55, "How much the small facets stand out."), R("crack", "Cracks", 0, 2, 0.01, 0.8, "Dark joints between the blocks."), R("grain", "Grain", 0, 2, 0.01, 0.6, "Fine rough grain."), SEED],
        code: c => `wf_rock(${c.in("uv")}, ${vk(c, "nx", "ny", "small", "crack")}, ${vk(c, "grain", "seed")})` },
      wf_spray: { title: "Water Spray", cat: "gen", anim: true, kw: "spray splash drops droplets water impact waterfall foot mist burst gouttes éclaboussure embruns",
        desc: "What jumps where water hits water: drops thrown up that fall back, each one a short streak along its path, in a puff of mist. For a One-shot flipbook; the spray leaves the bottom of the frame.",
        inputs: [UVIN], outputs: [F("out", "Water"), F("alpha", "Opacity")],
        params: [R("drops", "Drops", 0, 160, 1, 90, "How many drops."), R("high", "Height", 0.1, 1, 0.01, 0.6, "How high the fastest drops go, as a part of the frame."), R("spread", "Spread", 0, 1, 0.01, 0.5, "0 = straight up, 1 = to all sides."), R("size", "Drop size", 0.001, 0.03, 0.0005, 0.006, "Size of the biggest drops."), R("mist", "Mist", 0, 1, 0.01, 0.6, "The white puff behind the drops."), SEED],
        code: c => { const e = `wf_spray(${c.in("uv")}, ${vk(c, "drops", "high", "spread", "size")}, ${vk(c, "mist", "seed")})`; return { out: `(${e}.x)`, alpha: `(${e}.y)` }; } }
    };
  });

  /* ---------- noise on the CPU ---------- */
  const hash = (x, y, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177) ^ Math.imul(s | 0, 1103515245); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1e-9), 0, 1); return t * t * (3 - 2 * t); };
  const noise = (x, y, z, s) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), q = (u, v, w) => hash(i + u, j + v, k + w, s); return mix(mix(mix(q(0, 0, 0), q(1, 0, 0), a), mix(q(0, 1, 0), q(1, 1, 0), a), b), mix(mix(q(0, 0, 1), q(1, 0, 1), a), mix(q(0, 1, 1), q(1, 1, 1), a), b), c); };
  const fbm = (x, y, z, o, s) => { let r = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { r += a * noise(x, y, z, s + i); n += a; a *= 0.5; x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 4.1; } return r / n; };
  /* broken rock: every cell is a flat facet with its own height and its own slope. Returns [height 0..1 about, distance to the joint] */
  const facets = (x, y, s, tilt) => { const i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, h = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = i + u, b = j + v, px = a + 0.12 + 0.76 * hash(a, b, 1, s), py = b + 0.12 + 0.76 * hash(a, b, 2, s), dx = x - px, dy = y - py, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; h = hash(a, b, 3, s) + tilt * ((hash(a, b, 4, s) - 0.5) * dx + (hash(a, b, 5, s) - 0.5) * dy); } else if (d < d2) d2 = d; } return [h, Math.sqrt(d2) - Math.sqrt(d1)]; };
  const num = (v, d) => Number.isFinite(+v) && v !== null && v !== "" ? +v : d, int = (v, a, b) => clamp(Math.round(+v || 0), a, b);
  const toIn = (X, Y, Z) => [-Y, Z, X];   // Unreal axes -> internal Y-up

  AF.registerMeshNodes(H => {
    const { R, S } = H, MESH = [{ n: "out", t: "m", label: "Mesh" }], LOOK = [R("moss", "Moss", 0, 1, 0.01, 0.5, "Green on what looks up, in the Vertex Color. 0 = bare rock."), R("tone", "Brightness of the rock", 0.1, 2, 0.01, 1, "Multiplies the Vertex Color.")];
    /* color of a point of rock (linear): n = normal (Unreal axes), ao = 0 in a hollow, dry = 0 in the spray */
    const paint = (x, y, z, n, ao, dry, moss, tone, s) => { const v = fbm(x / 130, y / 130, z / 60, 4, s + 50), f = fbm(x / 22, y / 22, z / 22, 3, s + 60), warm = fbm(x / 260, y / 260, z / 200, 2, s + 70);
      let k = (0.45 + 0.9 * v) * (0.75 + 0.5 * f) * mix(0.16, 1, ao) * mix(0.42, 1, dry) * tone; let c = [0.2 * mix(0.92, 1.12, warm) * k, 0.195 * k, 0.185 * mix(1.12, 0.86, warm) * k];
      const g = ss(0.42, 0.66, n[2] * 0.9 + (fbm(x / 46, y / 46, z / 46, 4, s + 80) - 0.5) * 1.3) * ss(0, 0.35, moss * 1.5 - 0.35 * (1 - f)) * mix(0.25, 1, ao) * mix(0.25, 1, dry), q = (0.5 + 0.9 * f) * mix(0.35, 1, ao), m = [mix(0.05, 0.16, warm) * q, mix(0.1, 0.17, warm) * q, 0.022 * q];
      return c.map((a, i) => mix(a, m[i], g)); };
    return {
      mwfall: { title: "Falling Water Sheet", cat: "mprim", kw: "waterfall water fall cascade sheet curtain river lip stream chute eau rideau rivière",
        desc: "A sheet of water that runs to the edge of a rock, tips over and falls along the true curve of gravity, toward +X. V counts seconds: a texture with Tiling V 1 and Speed Y -1 falls at the real speed and stretches as it accelerates. For Tiling V 0.5, Speed Y is -0.5. Vertex alpha: soft sides, clear at the start. The origin is on the ground, right under the edge.",
        inputs: [], outputs: MESH,
        params: [R("w", "Width at the edge", 10, 2000, 1, 240, "Width of the water at the edge, in cm."), R("h", "Height of the fall", 20, 5000, 1, 800, "From the edge down to the ground, in cm."), R("run", "River before the edge", 0, 1000, 1, 120, "Length of the flat water before it falls, in cm."), R("v0", "Speed of the river cm/s", 10, 1000, 1, 150, "Speed of the water when it leaves the edge: fast water falls further from the rock."),
          R("g", "Gravity cm/s²", 100, 2000, 10, 980, "980 = the Earth."), R("wide", "Widens at the foot", -0.9, 2, 0.01, 0.35, "0.35 = 35 % wider at the foot than at the edge. Negative = it gathers."), R("fold", "Folds cm", 0, 200, 1, 26, "Depth of the folds of the sheet: thick strands in front, thin water behind."), R("nf", "Number of folds", 1, 20, 1, 5, "How many strands across the width."),
          R("clear", "Clear at the edge", 0, 1, 0.01, 0.6, "The water is still smooth, dark and clear where it tips over, then it whitens (Vertex Color)."), R("lip", "Uneven edge cm", 0, 100, 1, 14, "The edge of the rock is not level: the water bends over it here higher, here lower."), R("side", "Soft sides", 0, 0.5, 0.01, 0.14, "Part of the width that fades on each side."), R("head", "Soft start", 0, 1, 0.01, 0, "How softly the water appears: 0 = the river shows, 1 = the water only shows once it tips over the edge."), R("foot", "Soft foot", 0, 0.5, 0.01, 0, "Part of the fall that fades near the ground."), R("su", "Segments across", 2, 128, 1, 40, "Divisions of the width."), R("sv", "Segments down", 4, 200, 1, 60, "Divisions of the fall."), R("seed", "Seed", 0, 999, 1, 1, "Other folds.")],
        eval: c => { const p = k => num(c.p(k), 0), w = p("w"), h = Math.max(1, p("h")), run = p("run"), v0 = Math.max(1, p("v0")), g = Math.max(1, p("g")), nu = int(p("su"), 2, 128), nv = int(p("sv"), 4, 200), T0 = run / v0, T = Math.sqrt(2 * h / g), s = int(p("seed"), 0, 9999), P = [], U = [], C = [], I = [];
          for (let j = 0; j <= nv; j++) { const t = -T0 + (T0 + T) * j / nv, q = Math.max(0, t), fall = 0.5 * g * q * q, k = fall / h, X0 = v0 * t, Z0 = h - fall;
            for (let i = 0; i <= nu; i++) { const u = i / nu, a = u - 0.5, y = a * w * (1 + p("wide") * Math.pow(k, 0.7)) + (fbm(k * 2.2, u * p("nf") * 1.5, 7, 2, s) - 0.5) * p("fold") * 1.2 * k, d = (fbm(u * p("nf") * 1.6, t * 0.5, 3, 2, s + 9) - 0.5) * 2 * p("fold") * ss(-0.15, 0.55, t), bed = t < 0 ? (fbm(u * 5, t * 9, 1, 2, s + 4) - 0.5) * 5 : 0;
              const lp = (fbm(u * 4.3, 1, 8, 2, s + 31) - 0.5) * 2 * p("lip") * (1 - ss(0, 0.5, t)), cl = 1 - p("clear") * (1 - ss(0.02, 0.5, t + (fbm(u * 9, 2, 3, 2, s + 41) - 0.5) * 0.5)); P.push(...toIn(X0 + d, y, Z0 + bed + lp)); U.push(u, -t); const sd = Math.min(u, 1 - u), al = (p("side") > 0 ? ss(0, p("side"), sd + (fbm(k * 7, u < 0.5 ? 1 : 9, 2, 3, s + 20) - 0.5) * p("side") * 1.1 * ss(0, 0.2, k)) : 1) * (j === 0 ? 0 : 1) * (p("head") > 0 ? ss(0.04 - T0 * (1 - p("head")), 0.34 * p("head"), t) : 1) * (p("foot") > 0 ? ss(0, p("foot"), 1 - k) : 1); C.push(mix(0.5, 1, cl), mix(0.65, 1, cl), mix(0.69, 1, cl), al * mix(0.55, 1, cl)); } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; I.push(a, b, d, b, e, d); }
          const m = AF.mesh.create(P, I, U); m.colors = Float32Array.from(C); return m; } },
      mcliff: { title: "Rock Cliff", cat: "mprim", kw: "cliff rock wall mountain stone canyon ledge river bed waterfall falaise roche paroi rocher montagne",
        desc: "A wall of broken rock that faces +X, with flat ground on top and a river bed cut in the middle: the set of a waterfall, a canyon, a cave. Color, moss and shadow in the hollows are written in the Vertex Color: in Effect, use Lit and tick Vertex colors. The origin is on the ground, under the edge of the river bed. UVs in meters.",
        inputs: [], outputs: MESH,
        params: [R("w", "Width", 100, 6000, 10, 2600, "Total width, in cm."), R("h", "Height of the river bed", 50, 4000, 10, 800, "Height of the edge where the water falls, in cm."), R("up", "Banks above the bed", 0, 1500, 10, 170, "How much higher the rock is on both sides of the river."), R("bed", "Width of the bed", 0, 2000, 10, 260, "Width of the gap for the water."),
          R("back", "Depth of the top", 50, 3000, 10, 700, "How far the top goes back."), R("size", "Size of the blocks", 20, 800, 1, 170, "Average size of the big blocks, in cm."), R("rough", "Depth of the blocks", 0, 400, 1, 85, "How much the blocks stand out."), R("flat", "Flat blocks (strata)", 0.2, 5, 0.05, 1.5, "1 = as wide as high, 3 = wide layers, 0.3 = tall columns."),
          R("curve", "Closes around", 0, 1500, 10, 420, "How far both ends come forward: a hollow around the pool."), R("under", "Hollow under the edge", 0, 600, 5, 110, "The rock goes back behind the falling water: a dark hollow."), R("su", "Segments across", 20, 400, 1, 240, "Divisions of the width."), R("sv", "Segments up", 20, 300, 1, 130, "Divisions of the height."), R("seed", "Seed", 0, 999, 1, 1, "Another cliff."), ...LOOK],
        eval: c => { const p = k => num(c.p(k), 0), W = p("w"), Hh = p("h"), nu = int(p("su"), 20, 400), nv = int(p("sv"), 20, 300), nb = Math.max(6, Math.round(nv * 0.3)), N = nv + nb, sz = Math.max(5, p("size")), fl = Math.max(0.1, p("flat")), rf = p("rough"), s = int(p("seed"), 0, 9999), P = [], U = [], I = [], hol = [];
          const wall = (y, z) => { const wy = y + (fbm(y / 300, z / 300, 1, 3, s + 1) - 0.5) * 160, wz = z + (fbm(y / 260, z / 260, 5, 3, s + 2) - 0.5) * 110 + y * 0.06, a = facets(wy / (sz * fl), wz / sz, s + 3, 0.9), b = facets(wy / (sz * fl * 0.42) + 7, wz / (sz * 0.4) + 3, s + 4, 1), d = facets(wy / (sz * fl * 0.17) + 5, wz / (sz * 0.16) + 9, s + 5, 1.1);
            const joint = 0.22 * (1 - ss(0, 0.09, a[1])) + 0.1 * (1 - ss(0, 0.1, b[1])); return { d: (a[0] * 1.15 + b[0] * 0.5 + d[0] * 0.2 - 0.9 - joint) * rf + (fbm(y / 40, z / 40, 3, 3, s + 6) - 0.5) * rf * 0.16 + (fbm(y / 620, z / 620, 2, 2, s + 8) - 0.5) * rf * 1.6, ao: clamp(0.25 + 0.42 * a[0] + 0.25 * b[0] + 0.14 * d[0], 0, 1) * (1 - 0.65 * (1 - ss(0, 0.1, a[1]))) * (1 - 0.35 * (1 - ss(0, 0.12, b[1]))) }; };
          for (let j = 0; j <= N; j++) for (let i = 0; i <= nu; i++) { const q = i / nu * 2 - 1, y = Math.sign(q) * Math.pow(Math.abs(q), 1.25) * W / 2, ay = Math.abs(y), gap = ss(p("bed") / 2 - 8, p("bed") / 2 + 130, ay + (fbm(y / 90, 3, 1, 2, s + 12) - 0.5) * 50), top = Hh + gap * p("up") * (0.55 + 0.75 * fbm(y / 240, 1, 4, 3, s + 13)) - (1 - gap) * 14, k = Math.min(1, j / nv), z = k * top - (k < 0.02 ? 30 : 0), rim = ss(0.9, 1, k);
            const r = wall(y, z), cur = p("curve") * Math.pow(ay / (W / 2), 2.1), in0 = p("under") * Math.exp(-Math.pow(ay / (p("bed") * 0.95 + 30), 2)) * ss(1, 0.86, k) * ss(-0.35, 0.5, k), mouth = (1 - gap) * ss(0.8, 1, k); let x = (r.d * mix(1, 0.3, rim) - 20 - in0 + cur) * (1 - mouth) + mouth * -4 - gap * rim * 26, zz = z, ao = r.ao * mix(1, 0.32, clamp(in0 / 130, 0, 1)) * mix(0.55, 1, ss(0, 0.16, k));
            if (j > nv) { const b = (j - nv) / nb; x -= Math.pow(b, 1.5) * p("back"); const hill = facets((y + 900) / (sz * 1.3), b * 5, s + 15, 0.8); zz += gap * (Math.pow(b, 0.8) * p("up") * 0.55 * (0.4 + 1.1 * fbm(y / 260, b * 3, 9, 3, s + 14)) + (hill[0] - 0.4) * 46 * ss(0, 0.2, b)) - (1 - gap) * 10; ao = mix(ao, 0.85, ss(0, 0.25, b)); }
            P.push(...toIn(x, y, zz)); U.push((y + Math.sign(y) * (top - Hh) * 0.8 * gap) / 300, ((j > nv ? top + (j - nv) * 30 : z) + x * 0.75 * (j > nv ? 0 : 1)) / 300); hol.push(ao); }
          for (let j = 0; j < N; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; I.push(a, d, b, b, d, e); }
          const m = AF.mesh.create(P, I, U), C = new Float32Array(hol.length * 4);
          for (let i = 0; i < hol.length; i++) { const x = P[i * 3 + 2], y = -P[i * 3], z = P[i * 3 + 1], n = [m.normals[i * 3 + 2], -m.normals[i * 3], m.normals[i * 3 + 1]], wet = Math.exp(-Math.pow(y / (p("bed") * 1.1 + 40), 2)); const wk = Math.max(wet * ss(1.15, 0.7, z / Hh), 0.8 * ss(110, 10, z + 60 * (fbm(x / 80, y / 80, 1, 2, s + 91) - 0.5))); C.set(paint(x, y, z, n, hol[i], 1 - 0.85 * wk, p("moss"), p("tone"), s), i * 4); C[i * 4 + 3] = 1 - wk; }
          m.colors = C; return m; } },
      mrocks: { title: "Boulders", cat: "mprim", kw: "boulders rocks stones river bank shore pebbles scatter ring rochers galets berge rivière",
        desc: "Rounded or broken boulders, half in the ground, scattered in a ring: the bank of a river, the foot of a cliff, a circle of stones. Leave a gap for what flows out. Color, moss and the shadow of the foot are in the Vertex Color: in Effect, use Lit and tick Vertex colors. UVs in meters.",
        inputs: [], outputs: MESH,
        params: [R("n", "Count", 1, 120, 1, 26, "How many boulders."), R("r0", "Ring, inside cm", 0, 3000, 5, 330, "No boulder closer to the center."), R("r1", "Ring, outside cm", 0, 4000, 5, 560, "No boulder further than this."), R("size", "Size cm", 5, 800, 1, 95, "Average radius."), R("var", "Size random", 0, 0.95, 0.01, 0.6, "0 = all the same, 0.9 = pebbles next to big blocks."),
          R("low", "Flattened", 0.2, 1.5, 0.01, 0.68, "Height compared with the width."), R("cut", "Broken faces", 0, 1, 0.01, 0.55, "0 = round pebbles, 1 = sharp blocks."), R("dir", "Gap, direction °", -180, 180, 1, 180, "Middle of the gap: 0 = +X, 90 = +Y."), R("gap", "Gap °", 0, 360, 1, 70, "Angle without any boulder."), R("sink", "In the ground", 0, 0.9, 0.01, 0.35, "Part of the boulder that is under the ground."), R("det", "Detail", 1, 5, 1, 4, "Each step makes 4 times more triangles."), R("seed", "Seed", 0, 999, 1, 1, "Other boulders."), ...LOOK],
        eval: c => { const p = k => num(c.p(k), 0), s = int(p("seed"), 0, 9999), n = int(p("n"), 1, 120), lv = int(p("det"), 1, 5), t = (1 + Math.sqrt(5)) / 2, norm = v => { const l = Math.hypot(...v); return v.map(a => a / l); };
          let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
          for (let q = 1; q < lv; q++) { const M = new Map(), G = [], mid = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; let r = M.get(k); if (r === undefined) { r = V.length; V.push(norm([0, 1, 2].map(i => V[a][i] + V[b][i]))); M.set(k, r); } return r; }; F.forEach(([a, b, d]) => { const x = mid(a, b), y = mid(b, d), z = mid(d, a); G.push([a, x, z], [b, y, x], [d, z, y], [x, y, z]); }); F = G; }
          const P = [], I = [], U = [], info = []; for (let k = 0; k < n; k++) { const h = j => hash(k, j, 77, s), an = (p("dir") + p("gap") / 2 + (k + 0.15 + 0.7 * h(1)) / n * (360 - p("gap"))) * Math.PI / 180, rad = mix(p("r0"), p("r1"), h(2)), sz = p("size") * (1 + (Math.pow(h(3), 1.6) * 2 - 1) * p("var")), cx = Math.cos(an) * rad, cy = Math.sin(an) * rad, ya = h(4) * 6.283, ax = 0.8 + 0.5 * h(5), cut = []; for (let q = 0; q < 12; q++) { const z = hash(k, q, 78, s) * 2 - 1, a = hash(k, q, 79, s) * 6.283, l = Math.sqrt(1 - z * z); cut.push([l * Math.cos(a), l * Math.sin(a), z, mix(1, 0.62 + 0.26 * hash(k, q, 80, s), p("cut"))]); }
            const o = P.length / 3, dz = sz * p("low") * (1 - 2 * p("sink")); V.forEach(v => { let r = 1 + (fbm(v[0] * 1.3 + k * 9, v[1] * 1.3, v[2] * 1.3, 2, s + 30) - 0.5) * 0.7; const q = v.map(a => a * r); for (const C of cut) { const e = q[0] * C[0] + q[1] * C[1] + q[2] * C[2] - C[3]; if (e > 0) for (let i = 0; i < 3; i++) q[i] -= C[i] * e * 0.92; }
              const f = 1 + (fbm(q[0] * 5 + k * 5, q[1] * 5, q[2] * 5, 3, s + 31) - 0.5) * 0.12, x0 = q[0] * f * sz * ax, y0 = q[1] * f * sz, x = cx + x0 * Math.cos(ya) - y0 * Math.sin(ya), y = cy + x0 * Math.sin(ya) + y0 * Math.cos(ya), z = dz + q[2] * f * sz * p("low"); P.push(...toIn(x, y, z)); U.push((x + z * 0.6) / 300, (y + z * 0.8) / 300); info.push(z); }); F.forEach(([a, b, d]) => I.push(o + a, o + d, o + b)); }
          const m = AF.mesh.create(P, I, U);
          const C = new Float32Array(info.length * 4); for (let i = 0; i < info.length; i++) { const x = P[i * 3 + 2], y = -P[i * 3], z = P[i * 3 + 1], nn = [m.normals[i * 3 + 2], -m.normals[i * 3], m.normals[i * 3 + 1]]; C.set(paint(x, y, z, nn, ss(-10, 55, z) * 0.75 + 0.25 * (0.5 + 0.5 * nn[2]), ss(0, 45, z + 22 * (fbm(x / 60, y / 60, 1, 2, s + 90) - 0.5)) * 0.75 + 0.25, p("moss"), p("tone"), s), i * 4); C[i * 4 + 3] = ss(0, 50, z); }
          m.colors = C; return m; } }
    };
  });
  if (AF.nodeGuide) Object.assign(AF.nodeGuide, {
    wf_fall: "A waterfall, a dam, rapids: one seamless picture on a Falling Water Sheet, that flows down with Speed Y. Two layers with different seeds, one in front of the other, hide the repetition.",
    wf_spray: "The foot of a waterfall: a flipbook of drops that jump and fall back, on sprites anchored at the bottom.",
    mwfall: "The water of a waterfall: put Falling Water on it in Effect, Tiling V 0.7 and Speed Y -0.7 give the true speed of the fall.",
    mcliff: "The set behind a waterfall or a canyon wall. Lit, Vertex colors ticked, and Wet shine 0.5 for stone in the spray.",
    wf_veil: "A tall waterfall: put it on a Falling Water Sheet with a Panner, two or three sheets with other seeds and speeds give the depth.",
    wf_rock: "Stone for a cliff, a cave, boulders: plug it into the Output as a gray texture, then in Effect use it on a Lit mesh with Relief of the texture.",
    mrocks: "The bank of a river or the foot of a cliff: a ring of half buried boulders with a gap where the water leaves."
  });
})();
