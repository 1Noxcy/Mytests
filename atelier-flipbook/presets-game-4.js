/* VFX All-in-One · presets-game-4.js (v139) — effects learned from game clips. Textures, flipbooks, meshes, nodes and effects.
 * Nothing comes from a game: no picture, no file, only what can be learned by looking (shapes, timing, colors). Effects are added to AF.refEffects. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q || !AF.refEffects) return;
  const { MASK, WRAP } = T, tex = T.add, mesh = K.add, { move, merge, sweep, cyl, arc, RIB } = K, { COLOR, remap, mul, max, ring, glow, radial, gem, all } = Q;
  const k = (n, value) => n("constant", { value }), add = (n, a, b) => n("add", {}, { a, b }), sub = (n, a, b) => n("sub", {}, { a, b }), one = (n, x) => n("oneminus", {}, { x }), xy = (n, c, uv) => [n("split", {}, uv ? { uv } : {}), c];
  const book = (key, name, o, fn) => { AF.flipbookPresets[key] = AF.presetGraph(key, Object.assign({ name, mode: "oneshot", cols: 4, rows: 4, cell: 384, fps: 24, quality: 2 }, o), fn); };
  const smooth = (n, freq, seed, p, uv) => n("ax_wnoise", Object.assign({ kind: "smooth", freq, oct: 3, warp: 0.6, evolve: 0, seed }, p), uv ? { uv } : {}), ridged = (n, freq, seed, p, uv) => smooth(n, freq, seed, Object.assign({ kind: "ridged" }, p), uv);
  const vec = (n, x, y) => n("append", {}, { x, y }), uvn = (n, tileX, tileY, uv) => uv ? vec(n, mul(n, xy(n, "x", uv), tileX), mul(n, xy(n, "y", uv), tileY)) : n("uv", { tileX, tileY }), abs = (n, x) => n("abs", {}, { x }), half = (n, a) => sub(n, a, k(n, 0.5)), warp = (n, strength, wscale, seed, uv) => n("warp", { strength, wscale, evolve: 0, seed }, uv ? { uv } : {});
  const ATLAS = { cols: 2, rows: 2, cell: 512, fps: 8, vary: true, stillT: 0.5 }, G = { align: "ground" };
  // a flat ribbon along X
  const line = (n, x0, x1, p, y, z) => sweep(n, n("mcline", { ux0: x0, uy0: y || 0, uz0: z || 0, ux1: x1, uy1: y || 0, uz1: z || 0, n: 2 }), RIB, Object.assign({ align: "center", width: 100, segs: 48, wsegs: 2, shape: "const", ease: "inout" }, p));

  /* ======== volt corridor ======== */
  // the paint of the wall: V is the height. Licks of pale yellow climb from the foot, the top is deep blue and torn
  const wallPaint = (key, name, seed) => tex(key, name, n => {
    const y = xy(n, "y"), w = warp(n, 0.05, 4, seed), a = smooth(n, 2, seed + 7, { oct: 2, warp: 1 }, uvn(n, 3, 1, w)), b = ridged(n, 2, seed + 21, { oct: 1, warp: 1.3 }, uvn(n, 3, 1, w)), c = smooth(n, 1, seed + 33, { oct: 2, warp: 0.5 }, uvn(n, 5, 1)), low = remap(n, y, 0.75, 0);
    // height, pushed up and down by the folds ; thin crests of light on them
    const lick = mul(n, remap(n, b, 0.7, 1, { curve: "in", pow: 1.5 }), remap(n, y, 0.8, 0.05, { o0: 0.1 })), h = sub(n, add(n, add(n, mul(n, y, 0.8), k(n, 0.13)), mul(n, half(n, a), 0.42)), mul(n, lick, 0.27)), foot = remap(n, y, 0.1, 0, { o1: 0.3 });
    const top = sub(n, y, mul(n, half(n, add(n, mul(n, c, 0.6), mul(n, a, 0.4))), 0.6));
    n("output", COLOR([[0, "#fffff0"], [0.06, "#f8fc9c"], [0.14, "#d0ea60"], [0.22, "#74d68c"], [0.31, "#2cb4c8"], [0.44, "#148ad4"], [0.64, "#0a56bc"], [0.84, "#0a2a98"], [1, "#081c78"]], { edge: 0 }), { value: sub(n, h, foot), alpha: remap(n, top, 0.86, 0.81) });
  }, WRAP);
  wallPaint("g4WallPaint", "Wall of electricity (yellow foot, blue top, tiles in U)", 4); wallPaint("g4WallPaintB", "Wall of electricity, second drawing", 61);
  tex("g4WallEnds", "Torn ends of a wall (mask)", n => { const z = half(n, smooth(n, 4, 6, { oct: 2, warp: 0.8 })), x = sub(n, abs(n, half(n, xy(n, "x"))), mul(n, z, 0.09)); n("output", MASK({ edge: 0 }), { value: remap(n, x, 0.484, 0.474) }); });
  tex("g4WallThreads", "Threads of light on a wall (seamless)", n => { const a = ridged(n, 3, 9, { oct: 1, warp: 1.4 }, uvn(n, 2, 1)), z = smooth(n, 3, 17, { oct: 1 }); n("output", COLOR([[0, "#000000"], [0.5, "#083c60"], [1, "#2c94b0"]], { edge: 0 }), { value: mul(n, remap(n, a, 0.8, 1, { curve: "in", pow: 2 }), remap(n, z, 0.35, 0.65)), alpha: k(n, 1) }); }, WRAP);
  // rises from the foot, and runs from the start (U = 1 far end)
  tex("g4WallRise", "Rises and runs forward (dissolve map of a wall)", n => { const z = smooth(n, 5, 12, { oct: 2, warp: 0.8 }); n("output", MASK({ edge: 0 }), { value: mul(n, add(n, mul(n, one(n, xy(n, "x")), 0.8), mul(n, z, 0.2)), remap(n, xy(n, "x"), 0, 0.025)) }); });
  tex("g4WallGone", "Large torn holes (dissolve map of a wall)", n => { const z = smooth(n, 3, 5, { oct: 2, warp: 1.1 }, uvn(n, 3, 1)); n("output", MASK({ edge: 0 }), { value: remap(n, z, 0.25, 0.75, { curve: "lin" }) }); }, WRAP);
  // on the ground: a hot torn line, U along it
  tex("g4FootLine", "Hot torn line on the ground (tiles in U)", n => {
    const z = ridged(n, 2, 3, { oct: 2, warp: 0.6 }, uvn(n, 3, 1)), y = abs(n, half(n, add(n, xy(n, "y"), mul(n, half(n, smooth(n, 2, 8, { oct: 2 }, uvn(n, 3, 1))), 0.16)))), e = add(n, remap(n, y, 0.07, 0.02), mul(n, remap(n, z, 0.72, 0.95), remap(n, y, 0.34, 0.05))), h = remap(n, y, 0.5, 0, { curve: "in", pow: 2.6, o1: 0.45 });
    n("output", COLOR([[0, "#0a30c0"], [0.3, "#2c8cf0"], [0.55, "#c8e860"], [0.8, "#fdffa8"], [1, "#fffff4"]], { edge: 0 }), { value: max(n, e, h), alpha: remap(n, max(n, e, h), 0, 0.3) });
  }, WRAP);
  const wall = (n, x0, x1, h, y) => move(n, n("mplane", { w: x1 - x0, h, sx: 32, sy: 8, orient: "front" }), { ux: (x0 + x1) / 2, uy: y, uz: h / 2, yaw: 90 });
  mesh("g4WallR", "Wall along X, right (10 m)", n => wall(n, 40, 1040, 340, 170)); mesh("g4WallL", "Wall along X, left (10 m)", n => wall(n, 40, 1040, 340, -170));
  mesh("g4WallLight", "Light at the foot of two walls (10 m)", n => merge(n, line(n, 0, 1080, { width: 420 }, 170), line(n, 0, 1080, { width: 420 }, -170)));
  mesh("g4WallFeet", "Two lines on the ground along X (10 m)", n => merge(n, line(n, 40, 1040, { width: 90 }, 170), line(n, 40, 1040, { width: 90 }, -170)));
  /* ---- v142: the same corridor, made of real lightning: a thin veil, bolts that change 14 times a second, arcs from one wall to the other ---- */
  const VOLTB = [[0, "#000000"], [0.14, "#0a1c8c"], [0.32, "#1656e8"], [0.54, "#2cb0f8"], [0.76, "#a4f0ff"], [0.92, "#fbffd8"], [1, "#ffffff"]];
  tex("g4VoltVeil", "Veil of electricity (thin blue light, tiles in U, for Additive)", n => {
    const y = xy(n, "y"), a = ridged(n, 2, 7, { oct: 2, warp: 0.7 }, uvn(n, 6, 1)), b = smooth(n, 2, 19, { oct: 2, warp: 0.4 }, uvn(n, 9, 0.5)), low = remap(n, y, 1, 0, { curve: "in", pow: 1.3 }), foot = remap(n, y, 0.09, 0, { curve: "in", pow: 1.6 });
    const v = add(n, mul(n, low, add(n, k(n, 0.2), mul(n, remap(n, b, 0.3, 0.8), 0.5))), add(n, mul(n, remap(n, a, 0.72, 0.98), mul(n, low, 0.45)), mul(n, foot, 0.55)));
    n("output", COLOR([[0, "#000000"], [0.2, "#06185c"], [0.45, "#1048b8"], [0.7, "#28a0e8"], [1, "#d8fcff"]], { edge: 0 }), { value: v, alpha: k(n, 1) });
  }, WRAP);
  const wallBolts = (key, name, seed) => book(key, name, { cols: 2, rows: 4, cell: 1024, fps: 14 }, n => {
    const L = p => n("lg_bolt", Object.assign({ rough: 0.6, thick: 0.004, glowW: 0.02, glowA: 0.45, flick: 8, taper: true }, p));
    // tall ones from the foot, a long one that runs near the top and tiles, a low one that links the feet
    const tall = [[0.18, 0.3, 0.9, 0.02], [0.46, 0.36, 0.66, 0.009], [0.72, 0.6, 0.88, 0.016], [0.88, 0.94, 0.5, 0.008]].map(([ax, bx, by, thick], i) => L({ ax, ay: 0.01, bx, by, amp: 0.17, freq: 4.5, thick, glowW: 0.05, glowA: 0.6, branches: 5, blen: 0.5, seed: seed + i * 7 }));
    const run = L({ ax: -0.02, ay: 0.72, bx: 1.02, by: 0.72, amp: 0.15, freq: 5, thick: 0.006, branches: 6, blen: 0.25, seed: seed + 40, taper: false }), low = L({ ax: -0.02, ay: 0.24, bx: 1.02, by: 0.24, amp: 0.13, freq: 9, thick: 0.0025, branches: 3, blen: 0.25, seed: seed + 51, taper: false });
    n("output", COLOR(VOLTB, { edge: 0 }), { value: max(n, max(n, ...tall), run, mul(n, low, 0.75)), alpha: k(n, 1) });
  });
  wallBolts("g4WallBolts", "Bolts on a wall 2×4 (8 drawings, tile in U, for Additive)", 3); wallBolts("g4WallBoltsB", "Bolts on a wall 2×4, second set", 29);
  book("g4SpanBolts", "Arcs from left to right 2×4 (8 drawings, for Additive)", { cols: 2, rows: 4, cell: 768, fps: 14 }, n => {
    const L = p => n("lg_bolt", Object.assign({ ax: 0, ay: 0.4, bx: 1, by: 0.4, amp: 0.16, freq: 5, rough: 0.6, thick: 0.009, glowW: 0.035, glowA: 0.5, branches: 3, blen: 0.3, seed: 5, flick: 8, taper: false }, p));
    n("output", COLOR(VOLTB, { edge: 0 }), { value: max(n, L({}), mul(n, L({ ay: 0.55, by: 0.3, amp: 0.22, freq: 7, thick: 0.004, seed: 23 }), 0.8)), alpha: k(n, 1) });
  });
  mesh("g4SpanCard", "Card between two walls (3.4 m, across X)", n => move(n, n("mplane", { w: 340, h: 200, sx: 1, sy: 1, orient: "front" }), {}));

  /* ======== lantern spirit ======== */
  AF.registerTextureGlsl(`
/* ---- presets-game-4.js ---- */
float g4_ss(float a, float b, float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
float g4_cap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 v=b-a; float t=clamp(dot(p-a,v)/dot(v,v),0.,1.); return mix(ra,rb,t)-length(p-a-v*t); }
float g4_sm(float a, float b, float k){ float h=clamp(0.5+0.5*(a-b)/k,0.,1.); return mix(b,a,h)+k*h*(1.-h); }
/* Hooded ghost that flies to the right. A = cloak width, wave, strands, arms ; seed. Returns (depth, folds, face, eyes) */
vec4 g4_ghost(vec2 uv, vec4 A, float seed){ vec2 p=uv-0.5; float t=clamp((0.27-p.x)/0.74,0.,1.), cy=0.02+A.y*0.55*sin(t*4.6+seed)*t, y=p.y-cy, d=-1., f=0.; float W=A.x*(0.55+1.1*t)*pow(max(1.-t,0.),0.35)*g4_ss(-0.02,0.16,t+0.02);
  float s=clamp(y/max(W,1e-3)*0.5+0.5,0.,1.)*A.z, i=floor(s), q=abs(fract(s)-0.5)*2.; vec3 h=hcell(vec3(i,71.,3.),seed); float cut=0.5+0.5*h.x, gap=g4_ss(cut-0.42,cut+0.05,t); d=min(W-abs(y),(1.-gap*1.25-q*gap)*0.05+0.012*(1.-gap)); d=min(d,(cut+0.02-t)*0.3); f=(0.5+0.5*sin(s*3.1416*2.+h.y*3.+t*5.))*g4_ss(0.03,0.3,t);
  vec2 k=p-vec2(0.27,0.075); float a=0.25; k=mat2(cos(a),-sin(a),sin(a),cos(a))*k; float hd=0.098-length(vec2(k.x<0.?k.x*mix(1.,0.42,clamp(-k.x*7.,0.,1.)):k.x,k.y*(1.+max(-k.x,0.)*3.2))); d=g4_sm(d,hd,0.03);
  float ar=-1.; if(A.w>0.){ ar=g4_cap(p,vec2(0.17,0.),vec2(0.27,-0.12*A.w),0.036,0.022); ar=max(ar,g4_cap(p,vec2(0.27,-0.12*A.w),vec2(0.4,-0.06),0.022,0.012)); ar=max(ar,g4_cap(p,vec2(0.19,0.02),vec2(0.36,0.0),0.026,0.013)); for(int j=0;j<3;j++){ float g=float(j)-1.; ar=max(ar,g4_cap(p,vec2(0.395,-0.06),vec2(0.455,-0.055+g*0.028),0.009,0.001)); ar=max(ar,g4_cap(p,vec2(0.355,0.),vec2(0.415,0.008+g*0.026),0.009,0.001)); } } d=max(d,ar);
  vec2 e=p-vec2(0.305,0.07); float fc=g4_ss(0.,0.012,0.056-length(e*vec2(1.25,0.95))), ey=max(g4_ss(0.,0.006,0.015-length((e-vec2(0.022,0.012))*vec2(0.7,1.5))),g4_ss(0.,0.006,0.012-length((e-vec2(-0.016,0.008))*vec2(0.7,1.5)))); return vec4(d,clamp(max(f,g4_ss(0.,0.02,ar)*0.8),0.,1.),fc,ey); }
/* Flat star with straight or hollow sides, one shot. A = points, radius, inner radius, random ; B = hollow, tear, seed. Returns (depth, tone) */
vec2 g4_flare(vec2 uv, vec4 A, vec3 B){ vec2 p=uv-0.5; float T=uT, g=1.-pow(1.-clamp(T/0.16+0.35,0.,1.),2.), r=length(p), n=max(3.,floor(A.x+0.5)), a=fract(atan(p.y,p.x)/TAU+1.)*n, i=floor(a), f=fract(a); vec3 h=hcell(vec3(i,75.,3.),B.z); float c=0.32+0.36*h.x, tr=f<c?f/c:(1.-f)/(1.-c), R=max(A.y*(1.-A.w*h.y),A.z+0.01)*g, ri=max(A.z*g,0.005);
  float d=1./mix(1./ri,1./R,pow(tr,B.x))-r, z=pnoise(vec3(p*7.,T*2.),vec3(64.),B.z), eat=g4_ss(0.15,1.,T)*B.y; d=min(d,(r*1.7+0.25*z+0.14-eat)*0.3+0.2*(1.-g4_ss(0.,0.06,eat))); return vec2(d,z); }
/* Ragged star with a skull inside, one shot. A = spikes, radius, spike length, random ; B = skull size, break, seed. Returns (depth, skull, inner tone) */
vec3 g4_skull(vec2 uv, vec4 A, vec3 B){ vec2 p=uv-0.5; float T=uT, g=1.-pow(1.-clamp(T/0.22+0.25,0.,1.),2.), r=length(p), n=max(3.,floor(A.x+0.5)), a=fract(atan(p.y,p.x)/TAU+1.)*n, i=floor(a), f=fract(a), R=0.; vec3 h=hcell(vec3(i,73.,3.),B.z); float c=0.3+0.4*h.x, tr=f<c?f/c:(1.-f)/(1.-c);
  float a2=fract(a*2.3+0.37), t2=1.-abs(a2-0.5)*2.; float sp=1.-A.w*h.y; R=A.y*g*(1.-A.z+A.z*max(pow(tr,2.1)*sp,0.34*pow(t2,1.6)*(0.4+h.z))); float d=R-r;
  float k=g4_ss(0.02,0.2,T)*B.x*(1.+0.8*g4_ss(0.35,1.,T)); vec2 q=p/max(k,1e-3); q.x+=0.12*q.y; vec2 m=vec2(abs(q.x),q.y); vec2 e=m-vec2(0.2,0.1); float ca=0.45; e=mat2(cos(ca),-sin(ca),sin(ca),cos(ca))*e; float sk=0.145-length(e*vec2(0.86,1.25)); sk=max(sk,0.06-length((m-vec2(0.035,-0.09))*vec2(1.7,0.85)));
  float tt=abs(fract(q.x*7.)-0.5)*2., my=q.y+0.27-0.5*q.x*q.x; sk=max(sk,min(0.24-abs(q.x),0.085*(1.-0.75*tt)-abs(my)+0.01)); float z=pnoise(vec3(p*9.,T*2.),vec3(64.),B.z), eat=g4_ss(0.2,1.,T)*B.y; d=min(d,(r*1.7+0.25*z+0.14-eat*1.0)*0.3+0.2*(1.-g4_ss(0.,0.06,eat)));
  return vec3(d,sk*k,z); }
`);
  AF.registerTextureNodes(H => {
    const { R } = H, UVIN = { n: "uv", t: "v", label: "UV", def: "vUv" }, F = (n, label) => ({ n, t: "f", label }), SEED = R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."), vk = (c, ...q) => `vec${q.length}(${q.map(x => c.p(x)).join(",")})`;
    return {
      g4_ghost: { title: "Flying Ghost", cat: "gen", kw: "ghost spirit specter wraith hood cloak soul fly phantom undead fantôme esprit spectre capuche",
        desc: "A hooded ghost that flies to the right: two arms with claws in front, a dark hood with two eyes, a cloak torn into strands behind. Depth is 0 on the border: a Remap near 0 draws the outline. Folds are the light parts of the cloak.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth"), F("folds", "Folds"), F("face", "Face"), F("eyes", "Eyes")],
        params: [R("wide", "Cloak width", 0.02, 0.3, 0.005, 0.12, "Half width of the cloak."), R("wave", "Wave", -0.5, 0.5, 0.01, 0.18, "Bends the cloak behind the head."), R("str", "Strands", 1, 12, 1, 5, "How many strands at the end of the cloak."), R("arms", "Arms", 0, 1.5, 0.01, 1, "How low the elbow goes. 0 = no arms."), SEED],
        code: c => { const e = `g4_ghost(${c.in("uv")}, ${vk(c, "wide", "wave", "str", "arms")}, ${c.p("seed")})`; return { out: `g4_ss(0.,0.006,${e}.x)`, depth: `clamp(${e}.x/0.06,0.,1.)`, folds: `(${e}.y)`, face: `(${e}.z)`, eyes: `(${e}.w)` }; } },
      g4_flare: { title: "Flat Star Burst", cat: "gen", anim: true, kw: "star burst hit flash impact flare comic anime points spikes toon étoile éclat impact pointes flash",
        desc: "The flash of a drawn hit: a flat star with a wide heart and long points of random length. It opens in two frames, then it is torn from the center. One shot, best without blending. Depth is 0 on the border: color it from the border to the heart.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth")],
        params: [R("count", "Points", 3, 24, 1, 8, "How many points."), R("rad", "Radius", 0.1, 0.5, 0.005, 0.48, "Length of the longest point. 0.5 = up to the border."), R("inner", "Heart", 0.01, 0.4, 0.005, 0.12, "Radius between two points."), R("rand", "Random", 0, 0.95, 0.01, 0.6, "0 = all the points have the same length."), R("hollow", "Hollow sides", 0.4, 4, 0.05, 1.2, "1 = straight sides. More = the sides are hollow and the points thinner."), R("tear", "Tear", 0, 1, 0.01, 0.8, "How much is gone at the end."), SEED],
        code: c => { const e = `g4_flare(${c.in("uv")}, ${vk(c, "count", "rad", "inner", "rand")}, ${vk(c, "hollow", "tear", "seed")})`; return { out: `g4_ss(0.,0.005,${e}.x)`, depth: `clamp(${e}.x/0.1,0.,1.)` }; } },
      g4_skull: { title: "Skull Burst", cat: "gen", anim: true, kw: "skull burst star death comic toon explosion hollow soul curse hit crâne étoile mort éclat",
        desc: "A drawn explosion with a face in it: a ragged star that opens in two frames, a skull (eyes, nose, teeth) cut in its middle, then everything is torn from the center. One shot, best without blending. Skull is the hollow part: give it a darker flat color.",
        inputs: [UVIN], outputs: [F("out", "Mask"), F("depth", "Depth"), F("skull", "Skull")],
        params: [R("count", "Spikes", 3, 32, 1, 13, "How many spikes."), R("rad", "Radius", 0.1, 0.5, 0.005, 0.48, "Length of the longest spike. 0.5 = up to the border."), R("spike", "Spike length", 0, 0.9, 0.01, 0.58, "Length of the spikes, as a part of the radius."), R("rand", "Random", 0, 1, 0.01, 0.65, "0 = all the spikes have the same length."), R("size", "Skull size", 0, 1, 0.01, 0.62, "0 = no skull."), R("tear", "Tear", 0, 1, 0.01, 1, "How much is gone at the end."), SEED],
        code: c => { const e = `g4_skull(${c.in("uv")}, ${vk(c, "count", "rad", "spike", "rand")}, ${vk(c, "size", "tear", "seed")})`; return { out: `g4_ss(0.,0.005,${e}.x)`, depth: `clamp(${e}.x/0.1,0.,1.)`, skull: `g4_ss(0.,0.005,${e}.y)` }; } }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    g4_ghost: "A spirit thrown by a spell: a card that moves along X, a Distortion texture for the cloak, a trail behind it.",
    g4_flare: "The first frames of any hit in a drawn style: one card that faces the camera and one flat on the ground, 0.2 to 0.3 s, Translucent.",
    g4_skull: "The hit of a curse or of a dead soul: 8 to 12 frames without blending, a dark ball behind it so that the flat color stands out."
  });
  const TEAL = [[0, "#032a30"], [0.3, "#0a5c5c"], [0.55, "#1cb496"], [0.8, "#5cf0c4"], [1, "#d8fff2"]];
  tex("g4Ghost", "Flying ghost (teal, flat tones)", n => {
    const g = n("g4_ghost", { seed: 2, wide: 0.13, wave: 0.2 }), d = [g, "depth"], fo = [g, "folds"], base = add(n, k(n, 0.5), mul(n, remap(n, fo, 0.55, 0.62), 0.24)), rim = remap(n, d, 0.32, 0.2, { o1: 0.45 }), v = n("lerp", {}, { a: add(n, base, mul(n, rim, 0.6)), b: k(n, 0.06), alpha: [g, "face"] });
    n("output", COLOR(TEAL, { edge: 0 }), { value: max(n, v, [g, "eyes"]), alpha: g });
  });
  // the same spirit, drawn: dark border, torn cloak whose points curl, hot light on the folds
  tex("g4GhostInk", "Flying ghost (dark border, torn curling cloak)", n => {
    const x = xy(n, "x"), back = remap(n, x, 0.62, 0.05), y = add(n, xy(n, "y"), mul(n, half(n, smooth(n, 2, 31, { oct: 2, warp: 0.6 })), mul(n, back, 0.34))), uv = warp(n, 0.012, 9, 4, vec(n, x, y));
    const g = n("g4_ghost", { seed: 5, wide: 0.17, wave: 0.24, str: 6 }, { uv }), d = [g, "depth"], z = smooth(n, 2, 14, { oct: 2, warp: 0.4 }, vec(n, mul(n, x, 0.8), mul(n, y, 3))), fo = add(n, mul(n, [g, "folds"], 0.8), mul(n, half(n, z), 0.9)), tone = add(n, add(n, k(n, 0.26), mul(n, remap(n, fo, 0.3, 0.34), 0.24)), mul(n, remap(n, fo, 0.52, 0.56), 0.32));
    const lit = n("lerp", {}, { a: tone, b: k(n, 0.05), alpha: [g, "face"] }), hole = mul(n, remap(n, z, 0.7, 0.74), back);
    n("output", COLOR([[0, "#043036"], [0.08, "#06444a"], [0.4, "#14a884"], [0.62, "#30e4aa"], [0.86, "#90ffdc"], [1, "#e4fff6"]], { edge: 0 }), { value: max(n, mul(n, lit, remap(n, d, 0.1, 0.2, { o0: 0.12 })), [g, "eyes"]), alpha: mul(n, g, one(n, hole)) });
  });
  tex("g4SpiritTails", "Tails of a spirit (threads that curl, head at U = 1)", n => {
    const uv = vec(n, xy(n, "y"), xy(n, "x")), A = p => n("pt_trail", Object.assign({ count: 5, spread: 0.6, wave: 0.3, curls: 3.4, thick: 0.05, lrand: 0.4, glow: 0 }, p), { uv }), a = A({ seed: 4 }), b = A({ seed: 11, thick: 0.03, curls: 5 });
    n("output", COLOR([[0, "#06545a"], [0.45, "#0c8a78"], [0.6, "#2ce0aa"], [1, "#b0ffe6"]], { edge: 0 }), { value: max(n, mul(n, a, 0.9), mul(n, b, 0.5)), alpha: mul(n, remap(n, max(n, a, b), 0.2, 0.32), remap(n, xy(n, "x"), 1, 0.9)) });
  });
  book("g4MintFlare", "Mint star (flat, few wide points, pale heart, green border)", { cols: 4, rows: 3, cell: 512, fps: 40 }, n => {
    const g = n("g4_flare", { seed: 9, tear: 0.8, count: 7, inner: 0.15, rand: 0.6, hollow: 1.25 }, { uv: warp(n, 0.012, 4, 3) }); n("output", COLOR([[0, "#0c9a68"], [0.18, "#1ce08c"], [0.4, "#44fcc0"], [0.62, "#8cfff0"], [1, "#ccfff8"]], { edge: 0 }), { value: [g, "depth"], alpha: g });
  });
  tex("g4BlueBall", "Swollen ball of soul (blue, glossy)", n => {
    const c = n("shape", { shape: "circle", size: 0.42, soft: 0.01 }), x = half(n, xy(n, "x")), y = half(n, xy(n, "y")), l = sub(n, add(n, k(n, 0.5), mul(n, y, 1.1)), mul(n, x, 0.7)), z = smooth(n, 2, 5, { oct: 2, warp: 0.8 }), r = radial(n);
    n("output", COLOR([[0, "#1c4c7c"], [0.35, "#3c84b8"], [0.65, "#66b8e0"], [0.85, "#a4ecfc"], [1, "#dcffff"]], { edge: 0 }), { value: add(n, add(n, mul(n, l, 0.75), mul(n, half(n, z), 0.5)), mul(n, remap(n, r, 0.3, 0.17), 0.35)), alpha: c });
  });
  tex("g4GhostTrail", "Trail of a ghost (light and dark threads, head at U = 1)", n => {
    const x = xy(n, "x"), y = xy(n, "y"), yy = add(n, half(n, y), mul(n, half(n, smooth(n, 1, 5, { oct: 1 }, uvn(n, 1, 0.4))), mul(n, one(n, x), 1.1))), w = remap(n, x, 0, 0.9, { curve: "in", pow: 1.3 }), z = smooth(n, 2, 9, { oct: 2, warp: 0.2 }, vec(n, mul(n, x, 0.5), mul(n, yy, 4))), d = sub(n, mul(n, w, 0.36), abs(n, yy)), l = remap(n, z, 0.5, 0.56);
    n("output", COLOR(TEAL, { edge: 0 }), { value: add(n, mul(n, l, 0.62), k(n, 0.1)), alpha: mul(n, mul(n, remap(n, d, 0, 0.02), remap(n, sub(n, z, mul(n, one(n, x), 0.22)), 0.3, 0.36)), remap(n, x, 1, 0.9)) });
  });
  book("g4SkullBurst", "Skull burst (flat teal, 12 frames)", { cols: 4, rows: 3, cell: 512, fps: 30 }, n => {
    const s = n("g4_skull", { seed: 7, count: 11, spike: 0.66, rand: 0.85, size: 0.52 }, { uv: warp(n, 0.012, 9, 2) }), d = [s, "depth"]; n("output", COLOR([[0, "#0c8c92"], [0.35, "#10989c"], [0.4, "#30e4d4"], [0.65, "#3cf4e2"], [0.8, "#6cfff0"], [1, "#c0fff8"]], { edge: 0 }), { value: n("lerp", {}, { a: remap(n, d, 0, 1, { o0: 0.62, o1: 0.8 }), b: k(n, 0.1), alpha: [s, "skull"] }), alpha: s });
  });
  tex("g4DarkBall", "Dark ragged ball (flat, two tones)", n => {
    const w = warp(n, 0.03, 4, 6), r = n("lt_rays", { count: 17, inner: 0.3, len: 0.15, width: 1.3, alt: 0.5, lrand: 0.6, bend: 1.6, soft: 0.004, seed: 8 }, { uv: w }), c = n("shape", { shape: "circle", size: 0.33, soft: 0.004 }), z = smooth(n, 2, 12, { oct: 2, warp: 0.8 }), l = mul(n, remap(n, add(n, z, mul(n, half(n, xy(n, "y")), 0.7)), 0.6, 0.62), remap(n, radial(n), 0.2, 0.3));
    n("output", COLOR([[0, "#02181e"], [0.5, "#043038"], [1, "#0a5458"]], { edge: 0 }), { value: add(n, k(n, 0.15), mul(n, l, 0.6)), alpha: max(n, r, c) });
  });
  book("g4Tatters", "Tatters of a cloak atlas 2×2 (dark teal, light inside)", ATLAS, n => {
    const w = warp(n, 0.13, 7, 9, warp(n, 0.1, 3, 5)), A = p => n("g2_comma", Object.assign({ head: 0.11, len: 0.85, curl: 0.8, belly: 0.55, angle: 60, rand: 0.7, soft: 0.03 }, p), { uv: w }), a = A({ seed: 3 }), b = A({ seed: 12, head: 0.08, angle: 95, curl: -0.6 }), d = max(n, [a, "depth"], [b, "depth"]);
    n("output", COLOR([[0, "#0a5a5c"], [0.24, "#0c6060"], [0.27, "#04323a"], [0.6, "#032830"], [1, "#021a20"]], { edge: 0 }), { value: d, alpha: max(n, a, b) });
  });
  tex("g4SoulFlame", "Flame of a soul (sprite, drawn, foot at the bottom)", n => {
    const w = warp(n, 0.05, 3, 7), y = xy(n, "y"), x = abs(n, half(n, xy(n, "x", w))), body = mul(n, remap(n, y, 0.04, 0.3, { curve: "out", pow: 2 }), remap(n, y, 0.97, 0.25, { curve: "lin" })), d = sub(n, mul(n, body, 0.3), x);
    n("output", COLOR([[0, "#0a8a7c"], [0.3, "#1cd0a8"], [0.6, "#7cffdc"], [1, "#f0fffa"]], { edge: 0 }), { value: remap(n, d, 0, 0.17, { curve: "lin" }), alpha: remap(n, d, 0, 0.015) });
  });
  tex("g4Shard", "Pointed splinter (flat, two tones)", n => { const y = xy(n, "y"), x = half(n, xy(n, "x")), w = mul(n, mul(n, remap(n, y, 0, 0.72, { curve: "lin" }), remap(n, y, 1, 0.72, { curve: "lin" })), 0.4); n("output", MASK({ edge: 0 }), { value: mul(n, remap(n, sub(n, w, abs(n, x)), 0, 0.02), remap(n, x, -0.01, 0.01, { o0: 1, o1: 0.62 })) }); });
  // a small iron lantern, its foot is a point: 60 cm
  mesh("g4Lantern", "Lantern (iron cage, 60 cm)", n => {
    const g = (pts, r, h, uz, turn) => gem(n, pts, r, h, 6, turn || 0, { uz }), bar = a => { const x = Math.cos(a), y = Math.sin(a); return sweep(n, n("mcline", { ux0: x * 11, uy0: y * 11, uz0: -13, ux1: x * 14, uy1: y * 14, uz1: 13, n: 2 }), { profile: "tube", facing: "follow", up: "Z" }, { radius: 1.5, sides: 5, segs: 2, shape: "const" }); };
    const horn = a => gem(n, [[0, 0], [1, 0.2], [0, 1]], 2.6, 15, 4, 0, { ux: Math.cos(a) * 16, uy: Math.sin(a) * 16, uz: 14, roll: 0 });
    return all(n, [g([[0, 0], [1, 0.75], [0.8, 1], [0, 1]], 15, 17, -30), g([[0, 0], [0.8, 0], [1, 0.22], [0.42, 0.55], [0.34, 0.8], [0, 1]], 19, 24, 12), move(n, n("mtorus", { R: 5.5, r: 1.1, seg: 20, sides: 6, sweep: 360 }), { uz: 40, pitch: 90 }), ...[0, 1, 2, 3, 4, 5].map(i => bar(i * Math.PI / 3)), ...[0, 1, 2, 3, 4, 5].map(i => horn(i * Math.PI / 3))]);
  });
  const cardX = (n, w, h, x) => move(n, n("mplane", { w, h, sx: 12, sy: 2, orient: "front" }), { ux: x || 0, yaw: 90 });
  mesh("g4GhostCard", "Card along X (1 m × 1 m)", n => cardX(n, 100, 100)); mesh("g4TrailCard", "Card along X, behind (3 m × 0.6 m)", n => cardX(n, 300, 60, -150));

  /* ======== molten rift ======== */
  // plates of ground, 3 × 1: U along the rift. The lines are wide here and thin there
  const plates = n => { const w = warp(n, 0.012, 8, 3), u = uvn(n, 3, 1, w), z = smooth(n, 3, 14, { oct: 2 }, uvn(n, 2, 1)), e = n("ax_cells", { kind: "edge", freq: 3, jit: 1 }, { uv: u }), e2 = n("ax_cells", { kind: "edge", freq: 5, jit: 1 }, { uv: u }), y = abs(n, half(n, xy(n, "y"))), x = abs(n, half(n, xy(n, "x"))), edge = add(n, max(n, y, sub(n, x, k(n, 0.02))), mul(n, half(n, smooth(n, 2, 7, { oct: 2 }, uvn(n, 4, 1))), 0.34));
    // how much the ground is open: most in the middle
    const open = mul(n, remap(n, edge, 0.56, 0.2), remap(n, z, 0.2, 0.7, { o0: 0.4 })), big = sub(n, mul(n, open, 0.2), e), thin = sub(n, mul(n, open, 0.08), e2); return { big, thin, open, edge, id: [e, "id"] }; };
  tex("g4RiftCracks", "Broken ground of a rift (black, 3 × 1)", n => { const c = plates(n), d = max(n, remap(n, c.big, -0.004, 0.012), mul(n, remap(n, c.thin, -0.004, 0.012), 0.8)), dirt = mul(n, remap(n, c.edge, 0.5, 0.15), 0.42); n("output", COLOR([[0, "#020202"], [1, "#16100c"]], { edge: 0 }), { value: one(n, d), alpha: max(n, d, dirt) }); });
  tex("g4RiftHeat", "Heat in the cracks of a rift (3 × 1)", n => { const c = plates(n), d = max(n, remap(n, c.big, 0, 0.05, { o0: 0 }), mul(n, remap(n, c.thin, 0, 0.02), 0.6)), halo = mul(n, remap(n, max(n, c.big, c.thin), -0.12, 0.01, { curve: "in", pow: 2.2, o1: 0.3 }), c.open); n("output", MASK({ edge: 0 }), { value: max(n, d, halo) }); });
  tex("g4RiftTime", "When the rift opens (dissolve map, from the start to the end)", n => { const c = n("ax_cells", { kind: "flat", freq: 3 }, { uv: uvn(n, 3, 1) }), z = smooth(n, 4, 6); n("output", MASK({ edge: 0 }), { value: add(n, mul(n, one(n, xy(n, "x")), 0.78), add(n, mul(n, c, 0.1), mul(n, z, 0.12))) }); });
  tex("g4FacetLine", "Broken straps of energy (runs along U)", n => {
    const uv = vec(n, xy(n, "y"), mul(n, xy(n, "x"), 0.72)), J = (count, sway, thick, seed) => n("pt_jag", { count, sway, thick, lean: 0, seed }, { uv }), v = max(n, max(n, J(9, 0.75, 0.05, 3), J(13, 0.95, 0.03, 8)), J(7, 0.5, 0.035, 15)), x = xy(n, "x"), m = mul(n, v, remap(n, x, 0.1, 0.9));
    n("output", COLOR([[0, "#5a0c02"], [0.3, "#e03a08"], [0.55, "#ff8410"], [0.8, "#ffd030"], [1, "#fff8a0"]], { edge: 0 }), { value: m, alpha: remap(n, m, 0.05, 0.4) });
  });
  // V is the height of a blade: a white yellow foot, an orange tip, one side darker than the other
  tex("g4MoltenBlade", "Molten blade (yellow foot, orange tip, flat sides)", n => { const y = xy(n, "y"), f = n("frac", {}, { x: mul(n, xy(n, "x"), 4) }), side = remap(n, n("frac", {}, { x: mul(n, xy(n, "x"), 2) }), 0.49, 0.51, { o0: 0.18, o1: -0.05, clamp: false }), v = add(n, remap(n, y, 0, 1, { o0: 0.86, o1: 0.02, curve: "out", pow: 1.2 }), side); n("output", COLOR([[0, "#8a1802"], [0.22, "#d8400a"], [0.45, "#ff7c10"], [0.68, "#ffb424"], [0.86, "#ffe450"], [1, "#fffbb0"]], { edge: 0 }), { value: v, alpha: k(n, 1) }); }, WRAP);
  // v142: more distance between the tones, so that one blade reads in front of another: pale foot, orange body, dark red tip, one side in shadow
  tex("g4LavaBlade", "Lava blade (pale foot, dark red tip, one side in shadow)", n => { const y = xy(n, "y"), side = remap(n, n("frac", {}, { x: mul(n, xy(n, "x"), 2) }), 0.49, 0.51, { o0: 0.06, o1: -0.24, clamp: false }), z = half(n, smooth(n, 3, 5, { oct: 2, warp: 0.6 })), v = add(n, add(n, remap(n, y, 0, 0.92, { o0: 0.98, o1: 0.08, curve: "out", pow: 1.5 }), side), mul(n, z, 0.16)); n("output", COLOR([[0, "#2c0408"], [0.16, "#64060a"], [0.32, "#b01a08"], [0.5, "#f0500c"], [0.68, "#ff981c"], [0.84, "#ffd850"], [1, "#fff6c0"]], { edge: 0 }), { value: v, alpha: k(n, 1) }); }, WRAP);
  const blades = (n, L) => all(n, L.map(([x, y, h, r, tilt, a, sides]) => gem(n, [[0, 0], [1, 0.12], [0.72, 0.5], [0, 1]], r, h, sides || 4, 20 + a, { ux: x, uy: y, uz: -14, roll: tilt * Math.sin(a), pitch: tilt * Math.cos(a), usx: 0.55 })));
  mesh("g4BladesA", "Molten blades, tuft (1.4 m)", n => blades(n, [[0, 0, 150, 17, 8, 0.4], [34, 22, 104, 14, 26, 5.4], [-30, 30, 88, 13, 30, 3.9], [24, -36, 118, 12, 24, 1.1], [-38, -20, 70, 12, 38, 2.4], [60, -8, 56, 10, 44, 0.2]]));
  mesh("g4BladesB", "Molten blades, tuft, second", n => blades(n, [[-6, 8, 112, 20, 14, 2.8, 3], [40, -14, 78, 13, 34, 0.6, 3], [-26, -34, 128, 11, 20, 1.9], [12, 44, 62, 12, 42, 4.8, 3], [-56, 16, 52, 10, 46, 3.4]]));
  mesh("g4Slab", "Slab of ground (thin, broken, 80 cm)", n => gem(n, [[0, 0], [0.8, 0], [1, 0.5], [0.94, 1], [0, 1]], 42, 15, 5, 12, { usy: 0.72, uz: -7 }));
  mesh("g4RiftFloor", "Strip on the ground along X (10.4 m × 3.6 m)", n => line(n, 20, 1060, { width: 360 }));
  mesh("g4RiftWide", "Wide strip on the ground along X (light)", n => line(n, -60, 1140, { width: 760 }));

  /* ======== axe slam ======== */
  // the paint of a heavy swing: U = 1 is the head, V = 0 the outer edge. White with gray brush marks outside, a thick body of black ink inside; the tail breaks into points
  tex("g4SwingInk", "Painted swing (white and gray outside, black ink inside, head at U = 1, outer edge at V = 0)", n => {
    const u = xy(n, "x"), v = xy(n, "y"), h1 = smooth(n, 1, 5, { oct: 2, warp: 0.12 }, uvn(n, 1.4, 7)), h2 = smooth(n, 1, 17, { oct: 2, warp: 0.25 }, uvn(n, 1.6, 4)), z = half(n, h1), b = add(n, v, mul(n, z, 0.34));
    const ink = remap(n, b, 0.5, 0.515), gray = mul(n, remap(n, add(n, h2, mul(n, u, -0.1)), 0.4, 0.415), mul(n, remap(n, b, 0.1, 0.115), remap(n, u, 0.985, 0.8))), edge = remap(n, v, 0.05, 0.035), sheen = mul(n, remap(n, h2, 0.56, 0.575), remap(n, b, 0.74, 0.7));
    const tone = n("lerp", {}, { a: sub(n, k(n, 1), mul(n, max(n, gray, edge), 0.36)), b: mul(n, sheen, 0.24), alpha: ink }), tail = remap(n, u, 0.55, 0.02, { curve: "lin" });
    const body = sub(n, add(n, k(n, 0.98), mul(n, z, 0.1)), add(n, v, mul(n, tail, 0.1))), hair = sub(n, add(n, h1, mul(n, sub(n, k(n, 0.5), abs(n, half(n, v))), 0.3)), mul(n, tail, 0.86)), m = mul(n, mul(n, remap(n, body, 0, 0.012), remap(n, hair, 0, 0.015)), mul(n, remap(n, sub(n, v, mul(n, tail, mul(n, h2, 0.4))), 0, 0.012), remap(n, add(n, u, mul(n, z, 0.2)), 0.985, 0.97)));
    n("output", COLOR([[0, "#15131a"], [0.2, "#393643"], [0.3, "#4a4852"], [0.6, "#93919b"], [0.68, "#aeacb6"], [0.9, "#eeeef4"], [1, "#fbfbff"]], { edge: 0 }), { value: tone, alpha: m });
  });
  tex("g4HairCut", "Hairs along a stroke (dissolve map)", n => n("output", MASK({ edge: 0 }), { value: remap(n, smooth(n, 1, 8, { oct: 3, warp: 0.15 }, uvn(n, 1, 8)), 0.2, 0.8, { curve: "lin" }) }), WRAP);
  tex("g4BrushCut", "Brush marks along a stroke (dissolve map)", n => n("output", MASK({ edge: 0 }), { value: remap(n, smooth(n, 1, 8, { oct: 3, warp: 0.4 }, uvn(n, 1.5, 4)), 0.2, 0.8, { curve: "lin" }) }));
  tex("g4ThinAir", "Thin gray stroke of air (head at U = 1)", n => { const u = xy(n, "x"), v = abs(n, half(n, xy(n, "y"))), h = smooth(n, 1, 4, { oct: 2 }, uvn(n, 2, 3)), w = mul(n, mul(n, remap(n, u, 0, 0.6), remap(n, u, 1, 0.8, { curve: "out", pow: 2 })), 0.42); n("output", MASK({ edge: 0 }), { value: remap(n, sub(n, w, add(n, v, mul(n, half(n, h), 0.12))), 0, 0.02) }); });
  // black ink with a thin pale border: it stays readable on a dark scene
  tex("g4InkBlade", "Torn blade of ink (black, pale border)", n => {
    const u = xy(n, "x"), v = xy(n, "y"), h = smooth(n, 2, 11, { oct: 3, warp: 0.5 }, uvn(n, 3, 1)), z = mul(n, half(n, h), 0.34), w = mul(n, remap(n, u, 0, 0.3, { curve: "out", pow: 1.6 }), remap(n, u, 1, 0.25, { curve: "lin" })), d = sub(n, mul(n, w, 0.46), abs(n, add(n, half(n, v), mul(n, z, 0.5)))), low = remap(n, u, 0.3, 0, { o1: 0.4 });
    n("output", COLOR([[0, "#050406"], [0.35, "#1c0c08"], [0.6, "#6a2410"], [0.8, "#c8b8a8"], [1, "#fff4e4"]], { edge: 0 }), { value: max(n, low, remap(n, d, 0.034, 0.022, { o1: 0.9 })), alpha: remap(n, d, 0, 0.012) });
  });
  const hitStar = (key, name, seed, p) => tex(key, name, n => {
    const A = q => n("lt_rays", Object.assign({ inner: 0.05, soft: 0.004 }, q)), a = A(Object.assign({ count: 15, len: 0.44, width: 1.2, alt: 0.45, lrand: 0.75, seed }, p)), b = A({ count: 9, len: 0.4, width: 0.5, alt: 0.6, lrand: 0.8, seed: seed + 6 }), r = radial(n), m = max(n, a, b), al = max(n, [a, "along"], [b, "along"]);
    n("output", COLOR([[0, "#ff4a04"], [0.25, "#ff7c10"], [0.5, "#ffb428"], [0.78, "#ffe45c"], [1, "#fffbc0"]], { edge: 0 }), { value: max(n, remap(n, r, 0.12, 0.62, { curve: "lin" }), mul(n, one(n, al), 0.3)), alpha: max(n, m, remap(n, r, 0.78, 0.82)) });
  });
  hitStar("g4HitStar", "Hit star (flat, white yellow heart, orange tips)", 5);
  book("g4GrayPuffs", "Drawn puffs atlas 2×2 (three flat gray tones, broken border)", ATLAS, n => {
    const w = warp(n, 0.03, 11, 6, warp(n, 0.08, 4, 2)), a = n("sm_puff", { count: 18, size: 0.24, stretch: 0.02, tail: 0.1, light: 110, soft: 0.1, seed: 6 }, { uv: w }), z = smooth(n, 4, 9, { oct: 2, warp: 0.6 }), t = add(n, [a, "shade"], mul(n, half(n, z), 0.35)), tone = add(n, add(n, k(n, 0.1), mul(n, remap(n, t, 0.4, 0.42), 0.35)), mul(n, remap(n, t, 0.68, 0.7), 0.45));
    n("output", COLOR([[0, "#3a3832"], [0.1, "#4a4840"], [0.45, "#6f6d61"], [0.9, "#a3a08f"], [1, "#b4b19e"]], { edge: 0 }), { value: tone, alpha: remap(n, sub(n, a, mul(n, half(n, z), 0.5)), 0.3, 0.36) });
  });
  // flat fire with curved, very pointed spikes (the star of g4_skull, without its skull): a heart that empties from the middle
  const FLAT = [[0, "#d83806"], [0.16, "#ff6a0c"], [0.34, "#ff9a1c"], [0.5, "#ffc83a"], [0.68, "#ffe978"], [1, "#fff9cc"]];
  const jag = (key, name, seed, p, wp, uv) => book(key, name, { cols: 4, rows: 3, cell: 512, fps: 30 }, n => {
    const g = n("g4_skull", Object.assign({ seed, size: 0, tear: 1, rad: 0.49 }, p), { uv: warp(n, wp, 5, seed + 2, uv && uv(n)) }), z = smooth(n, 4, seed + 9, { oct: 2, warp: 0.6 });
    n("output", COLOR(FLAT, { edge: 0 }), { value: sub(n, add(n, remap(n, [g, "depth"], 0, 1, { curve: "out", pow: 1.4 }), mul(n, half(n, z), 0.22)), mul(n, remap(n, n("time"), 0.15, 0.9), 0.4)), alpha: uv ? mul(n, g, remap(n, sub(n, xy(n, "y"), mul(n, mul(n, half(n, xy(n, "x")), half(n, xy(n, "x"))), 1.1)), 0.0, 0.05)) : g });
  });
  book("g4FireFlare", "Fire star (flat, long pointed spikes, 12 frames)", { cols: 4, rows: 3, cell: 512, fps: 30 }, n => {
    const g = n("g4_flare", { seed: 3, count: 11, inner: 0.1, rand: 0.72, hollow: 1.15, tear: 0.85 }, { uv: warp(n, 0.012, 5, 4) }), z = smooth(n, 4, 18, { oct: 2, warp: 0.6 });
    n("output", COLOR(FLAT, { edge: 0 }), { value: sub(n, add(n, remap(n, [g, "depth"], 0, 1, { curve: "out", pow: 1.4 }), mul(n, half(n, z), 0.22)), mul(n, remap(n, n("time"), 0.15, 0.9), 0.4)), alpha: g });
  });
  jag("g4FlameFan", "Fire thrown up (flat, curved points from the ground, 12 frames)", 23, { count: 12, spike: 0.68, rand: 0.6, tear: 0.8 }, 0.07, n => vec(n, xy(n, "x"), add(n, mul(n, xy(n, "y"), 0.5), k(n, 0.5))));
  tex("g4FireSpike", "Flat spike of fire (white yellow heart, orange border)", n => {
    const y = xy(n, "y"), x = half(n, xy(n, "x")), z = half(n, smooth(n, 3, 7, { oct: 2, warp: 0.5 }, uvn(n, 1, 1))), w = mul(n, mul(n, remap(n, y, 0, 0.45, { curve: "in", pow: 1.4 }), remap(n, y, 1, 0.4, { curve: "in", pow: 1.4 })), 0.42), d = sub(n, w, abs(n, add(n, x, mul(n, z, 0.24))));
    n("output", COLOR(FLAT, { edge: 0 }), { value: remap(n, d, 0, 0.2), alpha: remap(n, d, 0, 0.012) });
  });
  // arcs that stand in the plane of X and Z
  const swing = (n, r, a, b, width, x, z, p) => move(n, sweep(n, arc(n, r, a, b, { plane: "xy", n: 96 }), RIB, Object.assign({ align: "center", up: "X", width, segs: 96, wsegs: 4, shape: "taper", wStart: 0.25, wEnd: 0.62, taperLen: 0.5, ease: "out" }, p)), { ux: x, uz: z, yaw: -90 });
  mesh("g4Swing", "Swing over the head (arc in X Z, 4.6 m)", n => swing(n, 210, 172, -14, 215, 62, 55, { wStart: 0.12, wEnd: 0.8, taperLen: 0.62 }));
  mesh("g4SwingAir", "Air around a swing (thin arc)", n => swing(n, 345, 132, 8, 62, 50, 50, { wStart: 0, wEnd: 0 }));
  mesh("g4InkHook", "Blade that stands, bent back at the top (3.6 m)", n => swing(n, 330, -12, 74, 150, 88, 60, { wStart: 1, wEnd: 0.6 }));

  /* ======== soul siphon ======== */
  // U = 0 at the orb, 1 at the one who drinks. One long ribbon: black violet with a thin border of light, a magenta thread in its heart, wide and purple only at its end
  tex("g4SiphonRibbon", "Ribbon of stolen life (black violet, magenta thread, opens at the end, along U)", n => {
    const u = xy(n, "x"), v = half(n, xy(n, "y")), z = smooth(n, 1, 4, { oct: 1, warp: 0.2 }, uvn(n, 2.4, 0.3)), z2 = smooth(n, 1, 19, { oct: 2, warp: 0.2 }, uvn(n, 3, 2)), end = remap(n, u, 0.62, 1, { curve: "in", pow: 1.4 }), sway = mul(n, half(n, z), 0.42);
    const w = add(n, mul(n, add(n, k(n, 0.085), mul(n, z2, 0.06)), remap(n, u, 0, 0.05, { o0: 0.4 })), mul(n, end, 0.16)), c = add(n, v, sway), nd = n("div", {}, { a: sub(n, w, abs(n, add(n, c, mul(n, mul(n, half(n, z2), end), 0.14)))), b: w });
    const thread = mul(n, remap(n, nd, 0.72, 0.98), remap(n, u, 0.12, 0.42)), body = mul(n, remap(n, u, 0.4, 0.9), 0.36), rim = mul(n, mul(n, remap(n, nd, 0.02, 0.1), remap(n, nd, 0.3, 0.12)), 0.27);
    // a second strand, thinner, turns around the first one
    const c2 = sub(n, v, mul(n, sway, 1.1)), w2 = mul(n, mul(n, remap(n, u, 0.18, 0.5), remap(n, u, 1, 0.7)), 0.028), n2 = remap(n, sub(n, w2, abs(n, c2)), 0, 0.012);
    n("output", COLOR([[0, "#0c0020"], [0.14, "#1c0442"], [0.28, "#5a14c0"], [0.45, "#8a18f4"], [0.62, "#cc2cf8"], [0.8, "#ff5cec"], [1, "#ffc4f8"]], { edge: 0 }), { value: max(n, add(n, add(n, k(n, 0.05), body), mul(n, thread, mul(n, remap(n, u, 0.2, 0.9, { o0: 0.55, o1: 0.95 }), 0.5))), max(n, rim, mul(n, n2, 0.3))), alpha: mul(n, max(n, remap(n, nd, 0, 0.09), n2), remap(n, add(n, u, mul(n, half(n, smooth(n, 1, 27, { oct: 2 }, uvn(n, 1, 7))), 0.6)), 0.99, 0.66)) });
  });
  // the hand that closes: hot pink, broken by black cracks
  tex("g4HandBurst", "Burst of a hand (pink ball, black cracks)", n => {
    const w = warp(n, 0.05, 4, 3), r = n("gradient", { kind: "radial" }, { uv: w }), e = n("ax_cells", { kind: "edge", freq: 5, jit: 1, seed: 3 }, { uv: w }), z = smooth(n, 3, 9, { oct: 2 }), crack = remap(n, sub(n, e, mul(n, remap(n, z, 0.35, 0.7), 0.24)), 0, 0.02), halo = mul(n, remap(n, r, 0.02, 0.4, { curve: "in", pow: 1.5 }), 0.5), heat = remap(n, r, 0.3, 0.9, { o0: 0.5 });
    n("output", COLOR([[0, "#12001c"], [0.15, "#2c0440"], [0.4, "#b010b0"], [0.6, "#ff2ce0"], [0.82, "#ff8cf0"], [1, "#ffe4ff"]], { edge: 0 }), { value: mul(n, heat, add(n, mul(n, crack, 0.88), k(n, 0.1))), alpha: max(n, remap(n, add(n, r, mul(n, half(n, z), 0.5)), 0.36, 0.42), halo) });
  });
  tex("g4SiphonStreaks", "Streaks that run along a stream (seamless)", n => n("output", MASK({ edge: 0 }), { value: remap(n, smooth(n, 2, 9, { oct: 2, warp: 0.25 }, uvn(n, 1, 4)), 0.3, 0.7, { o0: 0.35 }) }), WRAP);
  tex("g4OrbHoop", "Thin hoop of shadow (tapered, along U)", n => { const u = xy(n, "x"), v = abs(n, half(n, xy(n, "y"))), w = mul(n, mul(n, remap(n, u, 0, 0.7), remap(n, u, 1, 0.8, { curve: "out", pow: 2 })), 0.46), d = sub(n, w, v); n("output", MASK({ edge: 0 }), { value: remap(n, d, 0, 0.3), alpha: remap(n, d, 0, 0.05) }); });
  tex("g4OrbSmoke", "Dark violet smoke in a ball (strands that turn)", n => {
    const t = n("ax_twirl", { rad: 0.5, in_amt: 0.55 }), z = smooth(n, 3, 7, { oct: 3, warp: 0.9 }, t), r = radial(n), l = remap(n, abs(n, half(n, z)), 0.06, 0.01); n("output", COLOR([[0, "#07000f"], [0.35, "#1c0436"], [0.7, "#4c0a80"], [1, "#a020d0"]], { edge: 0 }), { value: add(n, mul(n, remap(n, z, 0.3, 0.75), 0.5), mul(n, l, 0.3)), alpha: mul(n, remap(n, add(n, r, mul(n, half(n, z), 0.5)), 0.12, 0.42), 0.9) });
  });
  // the end: a web of pink light that is thrown outside, then breaks
  book("g4OrbBreak", "Orb that breaks (web of pink light, 4×4)", { cols: 4, rows: 4, cell: 384, fps: 32 }, n => {
    const t = n("time"), w = warp(n, 0.05, 7, 3, warp(n, 0.05, 4, 8)), r = n("gradient", { kind: "radial" }, { uv: w }), at = remap(n, t, 0, 1, { curve: "out", pow: 2, o0: 0.95, o1: 0.2 }), d = abs(n, sub(n, r, at)), web = n("ax_cells", { kind: "crack", freq: 7, thick: 0.13, soft: 0.1 }, { uv: w }), z = smooth(n, 5, 6, { oct: 2 });
    const band = remap(n, d, 0.24, 0.02), heart = mul(n, remap(n, r, 0.6, 1), remap(n, t, 0.5, 0.1)), m = max(n, mul(n, band, add(n, mul(n, web, 0.75), k(n, 0.4))), heart), v = sub(n, m, mul(n, remap(n, t, 0.25, 1), add(n, mul(n, z, 0.8), k(n, 0.35))));
    n("output", COLOR([[0, "#4a0670"], [0.25, "#b010d0"], [0.5, "#ff28e8"], [0.75, "#ff8cf4"], [1, "#fff4ff"]], { edge: 0 }), { value: v, alpha: remap(n, v, 0.02, 0.14) });
  });
  tex("g4Wisp", "Wisp of shadow (a thin wave, head at the top)", n => { const y = xy(n, "y"), c = add(n, half(n, xy(n, "x")), mul(n, half(n, smooth(n, 2, 21, { oct: 1, warp: 0.5 }, uvn(n, 0.2, 1))), 0.8)), w = mul(n, mul(n, remap(n, y, 0.02, 0.75), remap(n, y, 0.97, 0.75, { curve: "out", pow: 2 })), 0.13), d = sub(n, w, abs(n, c)); n("output", COLOR([[0, "#7a20d0"], [0.3, "#3a0a78"], [1, "#0c0018"]], { edge: 0 }), { value: remap(n, d, 0, 0.09), alpha: remap(n, d, 0, 0.02) }); });
  mesh("g4Siphon", "Stream from the orb to the caster (bent ribbon, 6 m)", n => { const P = [[300, 0], [215, -52], [95, -22], [-50, -66], [-180, -26], [-292, 22]], kk = 640, c = () => n("mcedit", { pts: P.map(([x, y]) => [x * 2 / kk, y * 2 / kk, 1]), mode: "smooth", size: kk, plane: "yz", uePlane: true, closed: false, res: 24 }), S = roll => sweep(n, c(), RIB, { align: "center", up: "Y", width: 150, segs: 80, wsegs: 4, shape: "ramp", wStart: 0.5, wEnd: 1, ease: "in", roll }); return move(n, merge(n, S(0), S(90)), { ux: 320 }); });
  mesh("g4Hoops", "Hoops around an orb (three thin arcs)", n => { const H = (r, a, len, w, roll, pitch) => move(n, sweep(n, arc(n, r, a, a + len, { n: 64 }), RIB, { align: "center", width: w, segs: 72, wsegs: 2, shape: "const", roll: 70 }), { roll, pitch }); return merge(n, H(62, 0, 300, 13, 70, 10), H(58, 120, 280, 10, -40, 50), H(66, 220, 250, 8, 20, -65)); });

  Object.assign(AF.refEffects, {
    voltcorridor: { name: "Volt corridor", fam: "Lightning", dur: 3.8, cam: { yaw: 157, pitch: -15, dist: 1420, tz: 125, tx: 470 }, layers: [
      { name: "Sparks of the start", tex: "g1RibbonsThin", count: 7, life: 0.2, lifeVar: 0.4, size: 90, sizeVar: 0.4, px: 40, pz: 40, shape: "ring", radius: 150, rotRand: true, bright: 1, c0: "#ffffff", c1: "#a0e0ff", fout: 0.3 },
      { name: "Flash of the start", tex: "tex:g1BlueStar", life: 0.18, size: 420, s0: 0.5, s1: 1, px: 40, pz: 30, bright: 0.8, fout: 0.8 },
      ...[158, -158].map((py, i) => ({ name: i ? "Arcs, left" : "Arcs, right", tex: "g1RibbonsThin", spawn: "rate", delay: 0.7, emit: 2.2, rate: 5, emx: 400, px: 90, py, pz: 70, shape: "sphere", radius: 60, life: 0.22, lifeVar: 0.3, size: 110, sizeVar: 0.4, rotRand: true, blend: "alpha", bright: 1.5, c0: "#ffffff", c1: "#e8ffc0", fout: 0.2 })),
      { name: "Sparks", tex: "tex:sparkStreak", align: "vel", spawn: "rate", delay: 0.12, emit: 0.55, rate: 120, emx: 1800, px: 40, pz: 10, shape: "disc", radius: 180, life: 0.5, lifeVar: 0.4, size: 7, stretch: 5, sizeVar: 0.5, s1: 0.2, vel: "cone", cone: 70, speed: 480, speedVar: 0.5, grav: -700, bright: 2, c0: "#fdffb0", c1: "#38a0ff", fout: 0.3 },
      ...[170, -170].map((py, i) => ({ name: i ? "Stones, left" : "Stones, right", mesh: "mesh:rockChunk", blend: "lit", spawn: "rate", delay: 0.32 , emit: 0.5, rate: 34, emx: 1900, px: 60, py, pz: 5, shape: "disc", radius: 36, life: 0.75, lifeVar: 0.25, mscale: 0.5, sizeVar: 0.6, s0: 1, s1: 0.4, ease: "in", vel: "cone", cone: 40, speed: 330, speedVar: 0.4, grav: -800, rotRand: true, spin: 300, c0: "#6c6a74", c1: "#6c6a74" })),
      ...[["right", "g4WallR", "g4WallBolts"], ["left", "g4WallL", "g4WallBoltsB"]].flatMap(([side, m, t]) => {
        const RISE = { mesh: "mesh:" + m, msk: "tex:g4WallEnds", dis: "tex:g4WallRise", delay: 0.3, life: 0.45, d0: 1, d1: 0, dfrom: 0, dsoft: 0.04, dtail: 0.5, dax: "v", fout: 0 }, STAY = { mesh: "mesh:" + m, msk: "tex:g4WallEnds", dis: "tex:g4WallGone", delay: 0.75, life: 2.75, d0: 0, d1: 1, dfrom: 0.8, dsoft: 0.03, dtail: 0.72, dax: "u", fout: 0 };
        const VEIL = { tex: "tex:g4VoltVeil", tileU: 2, panX: 0.25, dst: "tex:perlin", dsU: 0.03, dsV: 0.05, dsX: 0.2, dsY: 0.6, bright: 1 }, BOLT = { tex: t, tileU: 2.5, sub: "fps", step: true, bright: 1.4 };
        return [{ name: "Veil that rises, " + side, ...RISE, ...VEIL, edge: 1, ce: "#2060ff" }, { name: "Veil, " + side, ...STAY, ...VEIL }, { name: "Bolts that rise, " + side, ...RISE, ...BOLT }, { name: "Bolts, " + side, ...STAY, ...BOLT }]; }),
      { name: "Arcs from wall to wall", mesh: "mesh:g4SpanCard", tex: "g4SpanBolts", step: true, sub: "life", spawn: "rate", delay: 0.75, emit: 2.2, rate: 6, emx: 400, px: 110, pz: 190, life: 0.24, lifeVar: 0.3, sizeVar: 0, bright: 1.1, fout: 0.2 },
      { name: "Lines that race", mesh: "mesh:g4WallFeet", tex: "tex:g4FootLine", msk: "tex:g4WallEnds", dis: "tex:g4WallRise", delay: 0.06, life: 0.3, pz: 4, blend: "alpha", bright: 1.2, d0: 1, d1: 0, dfrom: 0, dsoft: 0.05, dtail: 0, fout: 0 },
      { name: "Lines on the ground", mesh: "mesh:g4WallFeet", tex: "tex:g4FootLine", msk: "tex:g4WallEnds", panX: 0.2, dis: "tex:g4WallGone", dst: "tex:perlin", dsU: 0.02, dsV: 0.1, dsY: 0.6, delay: 0.36, life: 3.14, pz: 4, blend: "alpha", bright: 1.1, d0: 0, d1: 1, dfrom: 0.82, dsoft: 0.05, dtail: 0.72, dax: "u", fout: 0 },
      { name: "Light on the ground", mesh: "mesh:g4WallLight", tex: "tex:g1FloorGlow", delay: 0.3, life: 3.1, pz: 2, bright: 0.32, c0: "#48b0e8", c1: "#2c80e0", fin: 0.12, fout: 0.22 } ] },
    lanternspirit: { name: "Lantern spirit", fam: "Shadow & magic", dur: 2.4, cam: { yaw: -76, pitch: -7, dist: 800, tz: 135, tx: 225 }, layers: [
      { name: "Hit, splinters", tex: "tex:g4Shard", align: "vel", delay: 1.2, count: 18, life: 0.42, lifeVar: 0.4, size: 26, stretch: 3.6, sizeVar: 0.6, s0: 1, s1: 0.2, ease: "in", px: 400, pz: 130, shape: "sphere", radius: 40, vel: "radial", speed: 760, speedVar: 0.5, drag: 3, blend: "alpha", bright: 1.2, c0: "#7afff2", c1: "#28d8c8", fout: 0.05 },
      { name: "Hit, heart", tex: "tex:softGlow", delay: 1.2, life: 0.14, size: 210, s0: 0.6, s1: 1.1, ease: "out", px: 400, pz: 135, bright: 1.2, c0: "#70fff0", c1: "#40f0d0", fout: 0.9 },
      { name: "Skull burst", tex: "g4SkullBurst", step: true, delay: 0.93, life: 0.6, size: 460, s0: 0.92, s1: 1.05, px: 400, pz: 150, rot: -8, blend: "alpha", bright: 1, fout: 0 },
      { name: "Splinters pulled in", tex: "tex:g4Shard", align: "vel", delay: 0.8, count: 22, life: 0.17, lifeVar: 0.25, size: 20, sizeVar: 0.5, stretch: 5, s0: 1, s1: 0.5, ease: "lin", px: 400, pz: 140, shape: "sphere", radius: 210, vel: "radial", speed: -1100, speedVar: 0.2, blend: "alpha", bright: 1.2, c0: "#28d8c8", c1: "#a0fff0", fin: 0.2, fout: 0 },
      { name: "Light that gathers", tex: "tex:softGlow", delay: 0.8, life: 0.17, size: 330, s0: 0.2, s1: 1, ease: "in", px: 400, pz: 140, bright: 1.1, c0: "#1cc8a0", c1: "#a0fff0", fin: 0.1, fout: 0 },
      { name: "Hit, light", tex: "tex:softGlow", delay: 0.94, life: 0.45, size: 760, s0: 0.5, s1: 1, px: 400, pz: 140, bright: 0.32, c0: "#30ffd8", c1: "#0a8078", fout: 0.8 },
      { name: "Hit, dark ball", tex: "tex:g4DarkBall", dis: "tex:wispHoles", delay: 0.95, life: 0.95, size: 430, s0: 0.6, s1: 1.1, px: 385, pz: 130, spin: 40, blend: "alpha", d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.05, dtail: 0, edge: 2, ce: "#1cc8b0", fout: 0 },
      { name: "Hit, tatters", tex: "g4Tatters", delay: 1.1, count: 16, life: 0.85, lifeVar: 0.35, size: 95, sizeVar: 0.5, s0: 1, s1: 0.35, ease: "in", px: 400, pz: 130, shape: "sphere", radius: 60, vel: "radial", speed: 330, speedVar: 0.6, drag: 2.2, grav: -160, rotRand: true, spin: 200, blend: "alpha", bright: 1.2, fout: 0.15 },
      { name: "Release, star", tex: "g4MintFlare", step: true, delay: 0.46, life: 0.28, size: 440, s0: 0.8, s1: 1.05, px: 110, pz: 165, rot: 20, blend: "alpha", bright: 1, fout: 0 },
      { name: "Release, dark strokes", tex: "tex:g4Shard", align: "vel", delay: 0.47, count: 9, life: 0.26, lifeVar: 0.3, size: 30, stretch: 7, sizeVar: 0.5, s0: 1, s1: 0.2, ease: "in", px: 150, pz: 165, vel: "conex", cone: 80, speed: 700, speedVar: 0.4, drag: 4, blend: "alpha", c0: "#0a4a44", c1: "#083834", fout: 0 },
      { name: "Hoops of shadow", mesh: "mesh:g4Hoops", tex: "tex:g4OrbHoop", dis: "tex:wispHoles", delay: 0.52, life: 0.45, mscale: 1.7, s0: 0.6, s1: 1.1, px: 110, pz: 160, vel: "conex", cone: 0, speed: 560, speedVar: 0, grav: -110, yaw: 20, spin: 300, roll: 62, blend: "alpha", duo: true, c0: "#063c3a", c1: "#063c3a", c2: "#14a088", cmix: 1.4, d0: 0, d1: 1, dfrom: 0.4, dsoft: 0.15, dtail: 0.4, fin: 0.1, fout: 0 },
      { name: "Spirit", mesh: "mesh:g4GhostCard", tex: "tex:g4GhostInk", dst: "tex:perlin", dsU: 0.03, dsV: 0.05, dsX: -0.8, dsY: 0.1, delay: 0.5, life: 0.48, mscale: 4.1, s0: 0.12, s1: 1.05, ease: "out", px: 60, pz: 178, vel: "conex", cone: 0, speed: 640, speedVar: 0, grav: -110, blend: "alpha", bright: 1.25, fin: 0.05, fout: 0 },
      { name: "Trail of the spirit", mesh: "mesh:g4TrailCard", tex: "tex:g4SpiritTails", dst: "tex:perlin", dsU: 0.05, dsV: 0.12, dsX: -0.9, dis: "tex:wispHoles", delay: 0.52, life: 0.56, mscale: 1.15, s0: 0.05, s1: 1, ease: "out", px: 40, pz: 180, vel: "conex", cone: 0, speed: 640, speedVar: 0, grav: -110, blend: "alpha", bright: 1, d0: 0, d1: 1, dfrom: 0.5, dsoft: 0.08, dtail: 0.7, dax: "u", fout: 0 },
      { name: "Light of the spirit", tex: "tex:softGlow", delay: 0.5, life: 0.48, size: 330, px: 95, pz: 165, vel: "conex", cone: 0, speed: 560, speedVar: 0, grav: -110, bright: 0.45, c0: "#20e8b8", c1: "#20e8b8", fin: 0.1, fout: 0.1 },
      { name: "Wisps", tex: "g4Tatters", spawn: "rate", delay: 0.05, emit: 1.7, rate: 9, px: 80, pz: 165, shape: "sphere", radius: 18, life: 0.6, lifeVar: 0.3, size: 26, sizeVar: 0.5, s0: 1, s1: 0.2, vel: "cone", cone: 50, speed: 70, orbit: 60, rotRand: true, spin: 120, blend: "alpha", bright: 1.6, fin: 0.15, fout: 0.3 },
      { name: "Flame in the lantern", tex: "tex:g4SoulFlame", dst: "tex:perlin", dsU: 0.08, dsV: 0.05, dsY: -0.9, life: 2.1, size: 36, stretch: 1.5, s0: 0.5, s1: 1, ease: "pop", bottom: true, px: 80, pz: 141, blend: "alpha", bright: 1.3, fin: 0.05, fout: 0.12 },
      { name: "Lantern", mesh: "mesh:g4Lantern", blend: "lit", life: 2.35, mscale: 1.3, px: 80, pz: 160, spin: 24, s0: 1, s1: 1, c0: "#2c4048", c1: "#2c4048" },
      { name: "Light of the lantern", tex: "tex:softGlow", life: 2.15, size: 260, s0: 0.5, s1: 1, ease: "pop", px: 80, pz: 158, bright: 0.6, c0: "#20f0b8", c1: "#18b090", fin: 0.15, fout: 0.25 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.96, life: 0.8, size: 700, s0: 0.5, s1: 1, px: 400, pz: 3, ...G, bright: 0.5, c0: "#28f0d0", c1: "#0a8078", fout: 0.8 },
      { name: "Shadow on the ground", tex: "tex:softGlow", delay: 0.98, life: 1.3, size: 420, s0: 0.6, s1: 1, px: 400, pz: 2, ...G, blend: "alpha", c0: "#02181e", c1: "#02181e", alpha: 0.85, fout: 0.5 } ] },
    moltenrift: { name: "Molten rift", fam: "Fire & explosions", dur: 3.7, cam: { yaw: 152, pitch: -16, dist: 1300, tz: 90, tx: 490 }, layers: [
      { name: "Embers", tex: "tex:sparkStreak", align: "vel", spawn: "rate", delay: 0.65, emit: 0.5, rate: 170, emx: 1950, px: 60, pz: 15, shape: "disc", radius: 120, life: 0.9, lifeVar: 0.5, size: 7, stretch: 5, sizeVar: 0.5, s1: 0.1, ease: "lin", vel: "cone", cone: 60, speed: 760, speedVar: 0.6, drag: 1, grav: -700, bright: 3, c0: "#ffe070", c1: "#ff4a08", fout: 0.3 },
      { name: "Fist, straps of energy", tex: "g1ShardsFire", life: 0.28, size: 260, bottom: true, px: 30, bright: 1.1, blend: "alpha", fout: 0.1 },
      { name: "Fire of shards", tex: "g1ShardsFire", spawn: "rate", delay: 0.65, emit: 0.5, rate: 18, emx: 1950, px: 60, shape: "disc", radius: 135, life: 0.7, lifeVar: 0.3, size: 135, sizeVar: 0.4, stretch: 1.2, s0: 0.7, s1: 1.1, bottom: true, blend: "alpha", bright: 1, c0: "#ff9a60", c1: "#d83818", fout: 0.15 },
      ...[["g4BladesA", 0, 20, 1.75], ["g4BladesB", 70, 26, 1.15]].map(([m, yaw, rate, sc], i) => ({ name: "Molten blades" + (i ? ", second" : ""), mesh: "mesh:" + m, tex: "tex:g4LavaBlade", dis: "tex:wispHoles", spawn: "rate", delay: 0.65, emit: 0.5, rate, emx: 1950, px: 60, shape: "disc", radius: 125, yaw, life: 0.66, lifeVar: 0.25, mscale: sc, sizeVar: 0.4, s0: 0.15, s1: 1, ease: "pop", blend: "alpha", bright: 1, c1: "#ff9a70", d0: 0, d1: 1, dfrom: 0.45, dsoft: 0.06, dtail: 0.6, dax: "v", edge: 1.5, ce: "#ff5a10", fout: 0 })),
      { name: "Red flames behind", tex: "g4FlameFan", spawn: "rate", delay: 0.63, emit: 0.5, rate: 20, emx: 1950, px: 60, shape: "disc", radius: 90, life: 0.5, lifeVar: 0.25, size: 300, sizeVar: 0.35, stretch: 1.25, s0: 0.5, s1: 1.1, ease: "pop", bottom: true, pz: -10, blend: "alpha", bright: 0.8, c0: "#ff7040", c1: "#a01410", fout: 0.2 },
      { name: "Slabs thrown", mesh: "mesh:g4Slab", spawn: "rate", delay: 0.65, emit: 0.5, rate: 44, emx: 1950, px: 60, pz: 10, shape: "disc", radius: 120, life: 1.15, lifeVar: 0.2, mscale: 0.75, sizeVar: 0.6, s0: 1, s1: 0.6, ease: "in", vel: "cone", cone: 36, speed: 560, speedVar: 0.4, grav: -1200, rotRand: true, spin: 260, blend: "lit", c0: "#645650", c1: "#645650" },
      { name: "Straps that race", tex: "tex:g4FacetLine", spawn: "rate", delay: 0.06, emit: 0.55, rate: 38, emx: 1750, px: 40, pz: 45, shape: "disc", radius: 45, life: 0.17, lifeVar: 0.3, size: 190, sizeVar: 0.4, s0: 0.7, s1: 1.1, rotRand: true, blend: "alpha", bright: 1.3, c1: "#ff8030", fout: 0.4 },
      { name: "Slabs that stay", mesh: "mesh:g4Slab", spawn: "rate", delay: 0.67, emit: 0.5, rate: 40, emx: 1950, px: 60, pz: 8, shape: "disc", radius: 150, life: 2.4, lifeVar: 0.12, mscale: 0.85, sizeVar: 0.45, s0: 0.2, s1: 1, ease: "pop", rotRand: true, blend: "lit", c0: "#5c4e48", c1: "#5c4e48" },
      { name: "Stones that jump", mesh: "mesh:rockChunk", spawn: "rate", delay: 0.12, emit: 0.6, rate: 40, emx: 1400, px: 60, pz: 4, shape: "disc", radius: 130, life: 0.45, lifeVar: 0.3, mscale: 0.2, sizeVar: 0.6, vel: "cone", cone: 30, speed: 190, speedVar: 0.4, grav: -900, rotRand: true, spin: 300, blend: "lit", c0: "#5a524c", c1: "#5a524c" },
      { name: "Dust", tex: "fl2SoftDust", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.6, dtail: 0, spawn: "rate", delay: 0.69, emit: 0.5, rate: 64, emx: 1950, px: 60, pz: 40, shape: "disc", radius: 130, life: 1.6, lifeVar: 0.3, size: 260, sizeVar: 0.35, s0: 0.4, s1: 1.4, vel: "cone", cone: 80, speed: 260, speedVar: 0.5, drag: 2, blend: "alpha", c0: "#e0803c", c1: "#6a5a54", alpha: 0.6, fin: 0.12, fout: 0.5 },
      { name: "Heat, before", mesh: "mesh:g4RiftFloor", tex: "tex:g4RiftHeat", dis: "tex:g4RiftTime", delay: 0.06, life: 0.56, pz: 5, bright: 1.4, duo: true, c0: "#ff7a20", c1: "#ff5010", c2: "#a81000", d0: 1, d1: 0, dfrom: 0, dsoft: 0.12, dtail: 0, fout: 0 },
      { name: "Heat, rumble", mesh: "mesh:g4RiftFloor", tex: "tex:g4RiftHeat", tex2: "tex:perlin", t2m: "mul", t2s: 0.7, t2b: 2.2, t2U: 3, t2X: 0.6, t2Y: 0.5, delay: 0.62, life: 0.13, pz: 5, bright: 1.5, duo: true, c0: "#ff5010", c1: "#ff9a30", c2: "#a81000", fout: 0 },
      { name: "Heat, after", mesh: "mesh:g4RiftFloor", tex: "tex:g4RiftHeat", tex2: "tex:perlin", t2m: "mul", t2s: 0.6, t2b: 2.1, t2U: 3, t2X: 0.15, t2Y: 0.2, dis: "tex:wispHoles", dtu: 3, delay: 0.75, life: 2.85, pz: 5, bright: 1.6, duo: true, c0: "#ffb830", c1: "#ff5008", c2: "#d02800", d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.5, dtail: 0, fout: 0.3 },
      { name: "Light on the ground", mesh: "mesh:g4RiftWide", tex: "tex:g1FloorGlow", delay: 0.67, life: 1.4, pz: 3, bright: 0.55, c0: "#ff5a18", c1: "#a81808", fin: 0.3, fout: 0.8 },
      { name: "Broken ground, opens", mesh: "mesh:g4RiftFloor", tex: "tex:g4RiftCracks", dis: "tex:g4RiftTime", delay: 0.04, life: 0.56, pz: 4, blend: "alpha", d0: 1, d1: 0, dfrom: 0, dsoft: 0.08, dtail: 0, fout: 0 },
      { name: "Broken ground", mesh: "mesh:g4RiftFloor", tex: "tex:g4RiftCracks", delay: 0.6, life: 3.05, pz: 4, blend: "alpha", fout: 0.2 } ] },
    axeslam: { name: "Axe slam", fam: "Slashes & weapons", dur: 2, cam: { yaw: -72, pitch: -8, dist: 860, tz: 150, tx: 170 }, layers: [
      { name: "Ink splinters", tex: "tex:g4Shard", align: "vel", delay: 0.2, count: 14, life: 0.45, lifeVar: 0.4, size: 20, stretch: 5, sizeVar: 0.6, s1: 0.2, ease: "in", px: 275, pz: 15, vel: "cone", cone: 130, speed: 900, speedVar: 0.5, drag: 2.5, blend: "alpha", c0: "#0a080a", c1: "#2a2224", fout: 0 },
      { name: "Fire star on the ground", tex: "tex:g4HitStar", delay: 0.2, life: 0.22, size: 760, s0: 0.7, s1: 1.1, px: 275, pz: 6, ...G, blend: "alpha", bright: 1, fout: 0 },
      { name: "Fire star", tex: "g4FireFlare", step: true, delay: 0.18, life: 0.3, size: 760, stretch: 0.62, s0: 0.85, s1: 1.1, px: 275, pz: 52, rot: 4, blend: "alpha", bright: 1, fout: 0 },
      { name: "Fire thrown up", tex: "g4FlameFan", step: true, delay: 0.21, life: 0.42, size: 580, stretch: 0.84, s0: 0.8, s1: 1.08, bottom: true, px: 285, blend: "alpha", bright: 1, fout: 0 },
      { name: "Spikes of fire along the ground", tex: "tex:g4FireSpike", align: "vel", delay: 0.21, count: 18, life: 0.36, lifeVar: 0.4, size: 30, stretch: 9, sizeVar: 0.5, s0: 1, s1: 0.25, ease: "in", px: 275, pz: 16, vel: "radial", shape: "disc", radius: 60, flat: 0.85, speed: 900, speedVar: 0.5, drag: 4, blend: "alpha", bright: 1, c1: "#ff9a40", fout: 0 },
      { name: "Embers", tex: "tex:sparkStreak", align: "vel", delay: 0.2, count: 60, life: 1.1, lifeVar: 0.5, size: 10, stretch: 3, sizeVar: 0.5, s1: 0.2, ease: "lin", px: 275, pz: 15, vel: "cone", cone: 120, speed: 720, speedVar: 0.7, drag: 1.6, grav: -420, bright: 2, c0: "#ffe080", c1: "#ff5a10", fout: 0.3 },
      { name: "Swing", mesh: "mesh:g4Swing", tex: "tex:g4SwingInk", dis: "tex:g4BrushCut", delay: 0.17, life: 0.58, blend: "alpha", d0: 0, d1: 1, dfrom: 0.42, dsoft: 0.03, dtail: 0.5, dax: "u", fout: 0 },
      { name: "Swing, comes down", mesh: "mesh:g4Swing", tex: "tex:g4SwingInk", dis: "tex:g4BrushCut", delay: 0.1, life: 0.07, blend: "alpha", d0: 1, d1: 0, dfrom: 0, dsoft: 0.03, dtail: 0.9, dax: "u", fout: 0 },
      { name: "Air around the swing", mesh: "mesh:g4SwingAir", tex: "tex:g4ThinAir", dis: "tex:g4BrushCut", delay: 0.12, life: 0.6, blend: "alpha", c0: "#c8ccd0", c1: "#8a9098", alpha: 0.42, d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.04, dtail: 0.6, dax: "u", fout: 0 },
      { name: "Blade of ink", mesh: "mesh:g4InkHook", tex: "tex:g4InkBlade", dis: "tex:g4BrushCut", delay: 0.2, life: 0.7, s0: 0.85, s1: 1.04, blend: "alpha", bright: 1, d0: 0, d1: 1, dfrom: 0.12, dsoft: 0.02, dtail: 0.65, dax: "b", fout: 0 },
      { name: "Slabs", mesh: "mesh:g4Slab", delay: 0.24, count: 20, life: 1.1, lifeVar: 0.2, mscale: 0.85, sizeVar: 0.6, s1: 0.6, ease: "in", px: 275, pz: 10, shape: "disc", radius: 110, vel: "cone", cone: 70, speed: 680, speedVar: 0.45, grav: -1250, rotRand: true, spin: 320, blend: "lit", c0: "#34322f", c1: "#34322f" },
      { name: "Smoke, front", tex: "g4GrayPuffs", dis: "tex:wispHoles", delay: 0.2, count: 13, life: 1, lifeVar: 0.3, size: 115, sizeVar: 0.4, s0: 0.35, s1: 1.15, px: 275, pz: 30, shape: "ring", radius: 60, vel: "radial", flat: 1, speed: 460, speedVar: 0.4, drag: 3.6, grav: 30, rotRand: true, spin: 24, blend: "alpha", d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.04, dtail: 0, fout: 0, alpha: 0.6 },
      { name: "Smoke, thrown up", tex: "g4GrayPuffs", dis: "tex:wispHoles", delay: 0.21, count: 8, life: 1.0, lifeVar: 0.3, size: 130, sizeVar: 0.4, s0: 0.3, s1: 1.2, px: 285, pz: 30, shape: "disc", radius: 40, vel: "cone", cone: 150, speed: 260, speedVar: 0.5, drag: 3, rotRand: true, spin: 24, blend: "alpha", bright: 0.8, d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.04, dtail: 0, fout: 0, alpha: 0.55 },
      { name: "Dust of the step", tex: "g4GrayPuffs", dis: "tex:wispHoles", count: 6, life: 0.6, lifeVar: 0.3, size: 65, sizeVar: 0.4, s0: 0.4, s1: 1.1, px: -30, pz: 16, shape: "disc", radius: 20, vel: "conex", cone: 50, speed: -330, speedVar: 0.5, drag: 3, rotRand: true, blend: "alpha", d0: 0, d1: 1, dfrom: 0.25, dsoft: 0.04, dtail: 0, fout: 0, alpha: 0.7 },
      { name: "Orange light", tex: "tex:softGlow", delay: 0.18, life: 0.4, size: 900, px: 275, pz: 60, bright: 0.6, c0: "#ff9a30", c1: "#c83808", fout: 0.9 },
      { name: "Embers in the cracks", tex: "tex:blastEmbers", delay: 0.2, life: 1.6, size: 480, px: 275, pz: 4, align: "ground", bright: 1.3, duo: true, c0: "#ffb040", c1: "#ff5a18", c2: "#a01400", cmix: 1.3, fout: 0.8 },
      { name: "Broken ground", tex: "tex:stoneCracks", delay: 0.19, life: 1.8, size: 520, s0: 0.6, s1: 1, ease: "pop", px: 275, pz: 3, ...G, blend: "alpha", fout: 0.25 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.18, life: 0.6, size: 760, px: 275, pz: 2, ...G, bright: 0.9, c0: "#ff9a30", c1: "#c83808", fout: 0.9 } ] },
    soulsiphon: { name: "Soul siphon", fam: "Shadow & magic", dur: 3.4, cam: { yaw: -52, pitch: -11, dist: 860, tz: 110, tx: 300 }, layers: [
      { name: "Hand, ring", tex: "tex:thinRing", delay: 0.36, life: 0.26, size: 150, s0: 0.6, s1: 1.15, px: 30, py: 0, pz: 122, bright: 1.2, c0: "#ff80f0", c1: "#ff30d0", fout: 0.5 },
      { name: "Hand, burst", tex: "tex:g4HandBurst", delay: 0.26, life: 0.22, size: 125, s0: 0.45, s1: 1, ease: "pop", spin: 90, px: 30, py: 0, pz: 122, blend: "alpha", bright: 1.1, fout: 0.3 },
      { name: "Hand, dark smoke", tex: "tex:g4OrbSmoke", delay: 0.22, life: 0.5, size: 230, s0: 0.4, s1: 1.1, spin: 120, px: 30, py: 0, pz: 122, blend: "alpha", bright: 1.2, fin: 0.1, fout: 0.5 },
      { name: "Heart, star", tex: "tex:thinStar", delay: 0.12, life: 2.43, size: 175, s0: 0.4, s1: 1, ease: "pop", rot: 12, spin: 14, px: 620, pz: 125, bright: 1.3, c0: "#ff70e8", c1: "#ff70e8", fin: 0.05, fout: 0.05 },
      { name: "Heart, light", tex: "tex:softGlow", delay: 0.05, life: 2.5, size: 120, px: 620, pz: 125, bright: 1.1, c0: "#e020c0", c1: "#e020c0", fin: 0.1, fout: 0.05 },
      { name: "End, web of light", tex: "g4OrbBreak", delay: 2.62, life: 0.42, size: 260, s0: 0.8, s1: 1.25, px: 620, pz: 125, rot: 30, blend: "alpha", bright: 1.25, fout: 0 },
      { name: "End, flash", tex: "tex:softGlow", delay: 2.58, life: 0.24, size: 320, s0: 0.4, s1: 1, px: 620, pz: 125, bright: 1.2, c0: "#ff80f0", c1: "#c010e0", fout: 0.8 },
      { name: "End, sparks", tex: "tex:softGlow", delay: 2.62, count: 26, life: 0.6, lifeVar: 0.4, size: 9, sizeVar: 0.5, s1: 0.2, ease: "lin", px: 620, pz: 125, vel: "radial", shape: "sphere", radius: 20, speed: 330, speedVar: 0.6, drag: 2.5, bright: 2.5, c0: "#ff90f4", c1: "#a010ff", fout: 0.4 },
      ...[["Hoops of shadow", 0, 150, 1.25, "#10001e", "#2a0650"], ["Hoop of light", 100, -210, 1, "#ff50e0", "#7a10a0"]].map(([name, yaw, spin, sc, c0, c2]) => ({ name, mesh: "mesh:g4Hoops", tex: "tex:g4OrbHoop", dis: "tex:wispHoles", delay: 0.1, life: 2.5, mscale: sc, s0: 0.5, s1: 1, ease: "pop", px: 620, pz: 125, yaw, spin, roll: yaw / 2, blend: "alpha", duo: true, c0, c1: c0, c2, cmix: 1.4, d0: 0, d1: 1, dfrom: 0.93, dsoft: 0.2, dtail: 0.3, fin: 0.05, fout: 0 })),
      { name: "Ball of smoke", tex: "tex:g4OrbSmoke", dst: "tex:perlin", dsU: 0.05, dsV: 0.05, dsX: 0.2, dsY: 0.25, life: 2.6, size: 205, s0: 0.3, s1: 1, ease: "pop", spin: 60, px: 620, pz: 125, blend: "alpha", bright: 1.1, fin: 0.05, fout: 0.04 },
      { name: "Smoke that gathers", tex: "tex:g4Wisp", align: "vel", count: 18, life: 0.36, lifeVar: 0.2, size: 34, stretch: 3.4, sizeVar: 0.4, s0: 1, s1: 0.3, ease: "in", px: 620, pz: 125, shape: "sphere", radius: 130, vel: "radial", speed: -300, speedVar: 0.2, orbit: 160, blend: "alpha", bright: 1.3, fin: 0.25, fout: 0.1 },
      { name: "Sparks of the orb", tex: "tex:softGlow", spawn: "rate", delay: 0.2, emit: 2.3, rate: 16, life: 0.6, lifeVar: 0.4, size: 7, sizeVar: 0.5, s1: 0.2, px: 620, pz: 125, shape: "sphere", radius: 60, vel: "radial", speed: -50, orbit: 90, bright: 2.5, c0: "#ff80f0", c1: "#9020ff", fin: 0.2, fout: 0.3 },
      { name: "Stream, runs to the caster", mesh: "mesh:g4Siphon", tex: "tex:g4SiphonRibbon", tex2: "tex:g4SiphonStreaks", t2X: -1.3, t2b: 1.6, dst: "tex:perlin", dsU: 0.04, dsV: 0.06, dsX: -0.9, dsY: 0.15, dis: "tex:g4WallRise", delay: 0.38, life: 0.32, pz: 122, blend: "alpha", bright: 1.1, c0: "#a070d0", c1: "#ffffff", d0: 1, d1: 0, dfrom: 0, dsoft: 0.06, dtail: 0, fout: 0 },
      { name: "Stream", mesh: "mesh:g4Siphon", tex: "tex:g4SiphonRibbon", tex2: "tex:g4SiphonStreaks", t2X: -1.3, t2b: 1.7, dst: "tex:perlin", dsU: 0.04, dsV: 0.06, dsX: -0.9, dsY: 0.15, dis: "tex:g4WallGone", delay: 0.7, life: 2.05, pz: 122, blend: "alpha", bright: 1.1, d0: 0, d1: 1, dfrom: 0.84, dsoft: 0.06, dtail: 0.8, dax: "u", fout: 0 },
      { name: "Wisps along the stream", tex: "tex:g4Wisp", align: "vel", spawn: "rate", delay: 0.6, emit: 1.8, rate: 16, px: 560, pz: 92, shape: "sphere", radius: 24, life: 0.8, lifeVar: 0.2, size: 34, stretch: 4, sizeVar: 0.5, s0: 0.5, s1: 1.1, ease: "lin", vel: "conex", cone: 14, speed: -620, speedVar: 0.2, blend: "alpha", bright: 1.6, fin: 0.2, fout: 0.4 },
      { name: "Drops of light", tex: "tex:softGlow", spawn: "rate", delay: 0.6, emit: 1.9, rate: 26, px: 560, pz: 95, shape: "sphere", radius: 20, life: 0.75, lifeVar: 0.2, size: 9, stretch: 1, sizeVar: 0.5, vel: "conex", cone: 8, speed: -680, speedVar: 0.25, turb: 14, bright: 2.4, c0: "#c030ff", c1: "#ff90f0", fin: 0.15, fout: 0.3 },
      { name: "Light on the caster", tex: "tex:softGlow", delay: 0.65, life: 2.2, size: 230, px: 30, pz: 115, bright: 0.3, c0: "#b030ff", c1: "#ff50f0", fin: 0.2, fout: 0.3 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.65, life: 2.2, size: 320, px: 40, pz: 3, ...G, bright: 0.35, c0: "#a020ff", c1: "#e040ff", fin: 0.2, fout: 0.3 },
      { name: "Shadow under the orb", tex: "tex:softGlow", life: 3, size: 330, px: 620, pz: 2, ...G, blend: "alpha", c0: "#0a0014", c1: "#0a0014", alpha: 0.9, fin: 0.1, fout: 0.2 } ] }
  });
})();
