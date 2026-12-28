/* VFX All-in-One · fx-ermap.js (v143) — extension module (see mesh-core.js for the contract).
 * Erosion Map: the gray texture that a material eats away. Its value is the moment when each point disappears (black first, white last).
 *   Liquid = a film that opens round holes, stretches into threads, then ends in round drops, because every level line of the picture is round.
 *   The node measures its own pattern (table of quantiles, made on the CPU by the same sums as the shader), so that an Erosion of 0.3 removes 30 % of it.
 * Erosion preview: the Texture Output shows the picture being eaten, with the same sums as the exported material (materialPy below).
 * GLSL functions are prefixed er_. Any change to er_film, er_beads, er_shards or er_field must also be made in FIELD (JavaScript). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureGlsl || !AF.registerTextureNodes) return;
  const NQ = 33;   // quantiles in the table

  AF.registerTextureGlsl(`
/* ---- fx-ermap.js ---- */
/* thickness of a film with a hole in every cell: thin near a hole, thick between them. k low = everything melts together */
float er_film(vec2 x, vec2 per, float k, float vr, float seed){ vec2 i=floor(x), f=fract(x); float s=0.;
  for(int y=-2;y<=2;y++) for(int q=-2;q<=2;q++){ vec2 g=vec2(float(q),float(y)); vec3 h=hcell(vec3(mod(i+g,per),21.),seed); vec2 d=g+0.5+(h.xy-0.5)*0.9-f; s+=exp(vr*(h.z*2.-1.)-k*dot(d,d)); }
  return -log(max(s,1e-20))/k; }
/* round bumps of random height: what is left at the end */
float er_beads(vec2 x, vec2 per, float seed){ vec2 i=floor(x), f=fract(x); float s=0.;
  for(int y=-1;y<=1;y++) for(int q=-1;q<=1;q++){ vec2 g=vec2(float(q),float(y)); vec3 h=hcell(vec3(mod(i+g,per),22.),seed); vec2 d=g+0.5+(h.xy-0.5)*0.8-f; s+=(0.25+0.75*h.z)*exp(-7.*dot(d,d)); }
  return s; }
/* straight pieces: each one has its own moment, and is eaten from its border */
float er_shards(vec2 x, vec2 per, float vr, float seed){ vec2 i=floor(x), f=fract(x); float a=9., b=9., id=0.;
  for(int y=-1;y<=1;y++) for(int q=-1;q<=1;q++){ vec2 g=vec2(float(q),float(y)); vec3 h=hcell(vec3(mod(i+g,per),23.),seed); vec2 d=g+0.5+(h.xy-0.5)*0.9-f; float l=dot(d,d); if(l<a){ b=a; a=l; id=h.z; } else if(l<b) b=l; }
  return id*vr+(sqrt(b)-sqrt(a))*0.7; }
/* A = kind, holes, stretch, flow ; B = roundness, size random, drops, small holes ; C = wobble, wobble size, detail, seed */
float er_field(vec2 uv, vec4 A, vec4 B, vec4 C){ float st=sqrt(max(A.z,1.)), wf=max(1.,floor(C.y+0.5)); vec2 n=A.w<0.5?vec2(A.y/st,A.y*st):vec2(A.y*st,A.y/st), p=uv; n=max(floor(n+0.5),1.);
  if(C.x>0.){ vec3 w=vec3(uv*wf,0.37), q=vec3(wf,wf,4.); p+=C.x*vec2(pnoise(w,q,C.w+40.),pnoise(w,q,C.w+41.)); }
  if(A.x>1.5) return er_shards(p*n,n,B.y,C.w);
  if(A.x>0.5) return fbm(vec3(p*n,0.),vec3(n,4.),C.z,C.w);
  vec2 bn=max(floor(n*(A.w<0.5?vec2(st,1.):vec2(1.,st))*1.5+0.5),1.);
  float v=er_film(p*n,n,mix(12.,3.,B.x),B.y*1.5,C.w); if(B.z>0.) v+=B.z*er_beads(p*bn,bn,C.w+1.); if(B.w>0.) v+=B.w*er_film(p*n*2.,n*2.,mix(12.,4.,B.x),1.,C.w+2.); return v; }
/* place of v among the quantiles of row y (0 = smallest value of the pattern, 1 = largest) */
float er_rank(highp sampler2D q, float v, float even, float y){ int r=int(y); float lo=texelFetch(q,ivec2(0,r),0).x, hi=texelFetch(q,ivec2(${NQ - 1},r),0).x; if(even<0.5) return clamp((v-lo)/max(hi-lo,1e-6),0.,1.);
  int a=0, b=${NQ - 1}; for(int i=0;i<6;i++){ if(b-a<2) break; int m=(a+b)/2; if(texelFetch(q,ivec2(m,r),0).x<=v) a=m; else b=m; }
  float x=texelFetch(q,ivec2(a,r),0).x, z=texelFetch(q,ivec2(b,r),0).x; return clamp((float(a)+clamp((v-x)/max(z-x,1e-6),0.,1.))/${(NQ - 1).toFixed(1)},0.,1.); }
/* what goes last, by place: 0 everywhere 1 left first 2 right first 3 bottom first 4 top first 5 center first 6 border first */
float er_side(vec2 uv, float d){ float r=min(length(uv-0.5)*2.,1.); return d<0.5?0.:d<1.5?uv.x:d<2.5?1.-uv.x:d<3.5?uv.y:d<4.5?1.-uv.y:d<5.5?r:1.-r; }
/* D = side, side weight, even speed, first value ; shape, thin borders first */
float er_map(highp sampler2D q, vec2 uv, vec4 A, vec4 B, vec4 C, vec4 D, float shape, float rim){ float v=er_rank(q,er_field(uv,A,B,C),D.z,0.), w=D.x<0.5?0.:D.y; if(w>0.) v=er_rank(q,mix(v,er_side(uv,D.x),w),D.z,1.);
  return mix(D.w,1.,v)*smoothstep(0.,max(rim,0.004),shape); }
`);

  /* ---------------- the same sums in JavaScript, to measure the pattern ---------------- */
  const M32 = Math.imul, mod = (a, b) => a - b * Math.floor(a / b), mix = (a, b, t) => a + (b - a) * t;
  function hash(x, y, z, seed) {   // hcell + pcg3d of the engine
    let a = (Math.floor(x + 0.5) + 4096 + M32(Math.floor(Math.max(seed, 0) + 0.5), 2654435761 | 0)) | 0, b = (Math.floor(y + 0.5) + 4096) | 0, c = (Math.floor(z + 0.5) + 4096) | 0;
    const k = v => (M32(v, 1664525) + 1013904223) | 0; a = k(a); b = k(b); c = k(c);
    a = (a + M32(b, c)) | 0; b = (b + M32(c, a)) | 0; c = (c + M32(a, b)) | 0; a ^= a >>> 16; b ^= b >>> 16; c ^= c >>> 16; a = (a + M32(b, c)) | 0; b = (b + M32(c, a)) | 0; c = (c + M32(a, b)) | 0;
    return [(a & 0xffffff) / 16777215, (b & 0xffffff) / 16777215, (c & 0xffffff) / 16777215];
  }
  const FIELD = (() => {
    const cells = (x, y, nx, ny, z, seed, R, jit, f) => { const i = Math.floor(x), j = Math.floor(y); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const h = hash(mod(i + a, nx), mod(j + b, ny), z, seed), dx = a + 0.5 + (h[0] - 0.5) * jit - (x - i), dy = b + 0.5 + (h[1] - 0.5) * jit - (y - j); f(dx * dx + dy * dy, h[2]); } };
    const film = (x, y, nx, ny, k, vr, seed) => { let s = 0; cells(x, y, nx, ny, 21, seed, 2, 0.9, (d, r) => { s += Math.exp(vr * (r * 2 - 1) - k * d); }); return -Math.log(Math.max(s, 1e-20)) / k; };
    const beads = (x, y, nx, ny, seed) => { let s = 0; cells(x, y, nx, ny, 22, seed, 1, 0.8, (d, r) => { s += (0.25 + 0.75 * r) * Math.exp(-7 * d); }); return s; };
    const shards = (x, y, nx, ny, vr, seed) => { let a = 9, b = 9, id = 0; cells(x, y, nx, ny, 23, seed, 1, 0.9, (d, r) => { if (d < a) { b = a; a = d; id = r; } else if (d < b) b = d; }); return id * vr + (Math.sqrt(b) - Math.sqrt(a)) * 0.7; };
    const fade = f => f * f * f * (f * (f * 6 - 15) + 10);
    const pn = (x, y, z, px, py, pz, seed) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, e = z - k, u = fade(f), v = fade(g), w = fade(e);
      const G = (a, b, c) => { const h = hash(mod(i + a, px), mod(j + b, py), mod(k + c, pz), seed); return (h[0] * 2 - 1) * (f - a) + (h[1] * 2 - 1) * (g - b) + (h[2] * 2 - 1) * (e - c); };
      return mix(mix(mix(G(0, 0, 0), G(1, 0, 0), u), mix(G(0, 1, 0), G(1, 1, 0), u), v), mix(mix(G(0, 0, 1), G(1, 0, 1), u), mix(G(0, 1, 1), G(1, 1, 1), u), v), w); };
    const fbm = (x, y, z, px, py, pz, oct, seed) => { let s = 0, a = 0.5, n = 0; z += 0.37; for (let i = 0; i < 8 && i < oct; i++) { s += a * pn(x, y, z, px, py, pz, seed); n += a; x = x * 2 + 0.37; y = y * 2 + 0.61; px *= 2; py *= 2; a *= 0.5; } return s / Math.max(n, 1e-4); };
    return (u, v, p) => { const st = Math.sqrt(Math.max(p.stretch, 1)), wf = Math.max(1, Math.floor(p.wsize + 0.5)), R = x => Math.max(1, Math.floor(x + 0.5)), across = p.flow < 0.5, nx = R(across ? p.holes / st : p.holes * st), ny = R(across ? p.holes * st : p.holes / st); let x = u, y = v;
      if (p.warp > 0) { x += p.warp * pn(u * wf, v * wf, 0.37, wf, wf, 4, p.seed + 40); y += p.warp * pn(u * wf, v * wf, 0.37, wf, wf, 4, p.seed + 41); }
      if (p.kind > 1.5) return shards(x * nx, y * ny, nx, ny, p.vr, p.seed);
      if (p.kind > 0.5) return fbm(x * nx, y * ny, 0, nx, ny, 4, p.oct, p.seed);
      const bx = R(nx * (across ? st : 1) * 1.5), by = R(ny * (across ? 1 : st) * 1.5);
      let r = film(x * nx, y * ny, nx, ny, mix(12, 3, p.round), p.vr * 1.5, p.seed); if (p.drops > 0) r += p.drops * beads(x * bx, y * by, bx, by, p.seed + 1); if (p.fine > 0) r += p.fine * film(x * nx * 2, y * ny * 2, nx * 2, ny * 2, mix(12, 4, p.round), 1, p.seed + 2); return r; };
  })();
  const side = (u, v, d) => { const r = Math.min(Math.hypot(u - 0.5, v - 0.5) * 2, 1); return d < 0.5 ? 0 : d < 1.5 ? u : d < 2.5 ? 1 - u : d < 3.5 ? v : d < 4.5 ? 1 - v : d < 5.5 ? r : 1 - r; };
  const KEYS = ["kind", "holes", "stretch", "flow", "round", "vr", "drops", "fine", "warp", "wsize", "oct", "seed", "from", "fromw", "even"];
  function quantiles(a) {   // sorted values -> NQ steps ; the two ends leave a little room, so that no plateau disappears in one go
    const s = Float64Array.from(a).sort(), n = s.length - 1, pad = Math.max((s[n] - s[0]) * 0.02, 1e-5), q = []; for (let i = 0; i < NQ; i++) { const x = i / (NQ - 1) * n, k = Math.min(n - 1, Math.floor(x)); q.push(mix(s[k], s[k + 1], x - k)); } q[0] -= pad; q[NQ - 1] += pad; return q;
  }
  const rank = (q, v, even) => { if (!even) return Math.max(0, Math.min(1, (v - q[0]) / Math.max(q[NQ - 1] - q[0], 1e-6))); let a = 0, b = NQ - 1; while (b - a > 1) { const m = (a + b) >> 1; if (q[m] <= v) a = m; else b = m; } return (a + Math.max(0, Math.min(1, (v - q[a]) / Math.max(q[b] - q[a], 1e-6)))) / (NQ - 1); };
  function bake(val) {
    const p = {}, N = 44, f = [], out = new Float32Array(NQ * 2 * 4); KEYS.forEach(k => p[k] = +val(k) || 0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) f.push(FIELD((i + 0.5) / N, (j + 0.5) / N, p));
    const q0 = quantiles(f), g = p.from > 0.5 && p.fromw > 0 ? f.map((v, k) => mix(rank(q0, v, p.even > 0.5), side((k % N + 0.5) / N, (Math.floor(k / N) + 0.5) / N, p.from), p.fromw)) : [0, 1], q1 = quantiles(g);
    q0.forEach((v, i) => out[i * 4] = v); q1.forEach((v, i) => out[(NQ + i) * 4] = v); return out;
  }

  AF.registerTextureNodes(H => {
    const { R, S, C, G, UVIN } = H, LIQ = { when: p => p.kind === "0" }, SMO = { when: p => p.kind === "1" }, NOS = { when: p => p.kind !== "1" };
    const v4 = (c, ...k) => `vec4(${k.map(q => c.p(q)).join(",")})`;
    return {
      er_map: { title: "Erosion Map", cat: "gen", dataTex: { w: NQ, h: 2, keys: KEYS, bake }, kw: "erosion map erode dissolve liquid water splash film drops threads viscous melt alpha smoke burn shards érosion liquide eau gouttes dissolution",
        desc: "The gray texture that your material eats away: black goes first, white goes last. Liquid opens round holes, leaves threads, then drops, so the picture moves like water while the erosion goes from 0 to 1. Tiles in both directions. Plug it into Value of a Texture Output in Grayscale, then set Erosion on this Output to see it being eaten.",
        inputs: [UVIN, { n: "shape", t: "f", label: "Shape", def: 1 }], outputs: [{ n: "out", t: "f", label: "Erosion map" }],
        params: [
          S("kind", "Matter", [["0", "Liquid"], ["1", "Smoke"], ["2", "Shards"]], "0", "Liquid: round holes, threads and drops. Smoke: soft torn borders, also good for paper and fire. Shards: straight pieces that go one after the other (ice, glass, stone)."),
          G("Pattern"),
          R("holes", "Holes", 1, 16, 1, 5, "How many holes (or pieces) across the picture. Low = big sheets of water, high = foam. Whole number: it tiles."),
          R("stretch", "Stretch", 1, 12, 0.1, 1, "1 = the same in every direction. 4 and more = long threads that follow the movement, for a splash, a slash or a waterfall."),
          S("flow", "Direction", [["0", "Left and right"], ["1", "Up and down"]], "0", "Which way the threads are stretched. Left and right (U): along a slash or a trail. Up and down (V): drips, a waterfall."),
          R("round", "Roundness", 0, 1, 0.01, 0.75, "Surface tension. High = thick and round, like syrup. Low = thin threads with sharp corners between the holes.", LIQ),
          R("vr", "Random", 0, 1, 0.01, 0.55, "0 = everything opens at the same time. 1 = some holes (or pieces) open long before the others.", NOS),
          R("drops", "Drops", 0, 1, 0.01, 0.3, "Round drops that stay on their own at the end.", LIQ),
          R("fine", "Small holes", 0, 1, 0.01, 0, "Adds holes that are twice smaller: foam, bubbles.", LIQ),
          R("oct", "Detail", 1, 6, 1, 4, "Low = soft clouds. High = finely torn borders.", SMO),
          R("warp", "Wobble", 0, 0.4, 0.005, 0.08, "Bends the pattern, so that nothing is straight or regular."),
          R("wsize", "Wobble size", 1, 8, 1, 2, "Low = large slow curves. High = small ones. Whole number: it tiles."),
          R("seed", "Seed", 0, 999, 1, 1, "Another random drawing."),
          G("Order"),
          S("from", "Starts from", [["0", "Everywhere"], ["1", "Left"], ["2", "Right"], ["3", "Bottom"], ["4", "Top"], ["5", "Center"], ["6", "Border"]], "0", "Which side is eaten first. Left: a slash that vanishes behind the blade. Center: a ring that opens. With a side, the texture no longer tiles in that direction."),
          R("fromw", "Side strength", 0, 1, 0.01, 0.5, "0 = no side. 1 = a clean wipe, without holes.", { when: p => p.from !== "0" }),
          C("even", "Even speed", true, "An erosion of 0.3 removes 30 % of the pattern, 0.6 removes 60 %. Off: the raw heights, most of the picture goes away in the middle."),
          R("lo", "First value", 0, 0.5, 0.01, 0.15, "Gray of the points that go first. Keep it at least as large as the Softness and the Edge width of your material: at an erosion of 0 the picture is then whole."),
          R("rim", "Thin borders first", 0, 1, 0.01, 0.35, "Only with something in Shape: its soft border is eaten before its heart, so the shape shrinks like a drop.")
        ],
        code: c => `er_map(uImg${c.id}, ${c.in("uv")}, ${v4(c, "kind", "holes", "stretch", "flow")}, ${v4(c, "round", "vr", "drops", "fine")}, ${v4(c, "warp", "wsize", "oct", "seed")}, ${v4(c, "from", "fromw", "even", "lo")}, ${c.in("shape")}, ${c.p("rim")})` }
    };
  });
  Object.assign(AF.nodeGuide || (AF.nodeGuide = {}), {
    er_map: "Water that breaks up without a flipbook: one gray texture, eaten by the Dynamic Parameter of the material. Plug a splash, a slash or a drop into Shape. In the Effect workspace, choose it as the Dissolve texture of a layer. Turn on Erosion on the Texture Output to watch it."
  });

  /* ---------------- Erosion preview of the Texture Output ---------------- */
  const LOOKS = { white: ["White", "#ffffff", "#ffffff"], water: ["Water", "#1478d8", "#e8fbff"], acid: ["Acid", "#4cb810", "#f0ffb0"], blood: ["Blood", "#8a0410", "#ff6a5a"], lava: ["Lava", "#e03a06", "#fff0a0"] };
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), num = (v, a, b, d) => Number.isFinite(+v) && v !== null ? Math.max(a, Math.min(b, +v)) : d;
  const P = () => AF.app && AF.app.P;
  const gray = () => { const p = P(); if (!p || p.kind === "mesh" || p.output !== "image" || !AF.app.outputNode) return false; const o = AF.app.outputNode(); return !!o && o.p.alphaMode === "gray" && !(AF.pack && AF.pack.isPacked && AF.pack.isPacked()); };
  const on = () => { const p = P(); return !!p && p.pve !== "off" && !!p.pve && gray(); };
  let clock = 0, last = 0, G = null;
  const LIFE = 2600;   // ms: whole for a moment, eaten, then empty for a moment
  const amount = () => { const p = P(); return p.pve === "hand" ? p.pva : num((clock - 0.1) / 0.8, 0, 1, 0); };
  function tick() { const t = performance.now(), dt = Math.min(100, t - last); last = t; if (AF.app.playing === undefined || AF.app.playing) clock = (clock + dt / LIFE) % 1; }
  const FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D T; uniform vec4 e; uniform vec3 a, b;
void main(){ float m = texture(T, v).r - e.x; vec3 c = mix(b, a, clamp(m * e.z, 0., 1.)); o = vec4(pow(c, vec3(1. / 2.2)), 1.) * clamp(m / e.y, 0., 1.); }`;
  const VS = `#version 300 es
in vec2 q; out vec2 v; void main(){ v = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`;
  function init() {
    if (G) return !G.lost; const cv = document.createElement("canvas"), gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true }); G = { cv, gl, lost: !gl }; if (!gl) return false;
    cv.addEventListener("webglcontextlost", () => { G = null; });
    const p = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error("erosion preview: " + gl.getProgramInfoLog(p)); G.lost = true; return false; }
    gl.useProgram(p); G.u = k => gl.getUniformLocation(p, k); const b = gl.createBuffer(), l = gl.getAttribLocation(p, "q"); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); return true;
  }
  const matOn = () => { try { return AF.preview.matprev.state.mode === "material"; } catch (e) { return false; } };
  AF.preview = AF.preview || {}; (AF.preview.postFx = AF.preview.postFx || []).push({
    id: "erosion",
    key() { if (!on()) return ""; const p = P(); if (p.pve === "play") tick(); return ["e", amount().toFixed(3), p.pvs, p.pvw, p.pvc].join(":"); },
    active: c => c ? on() && !c.previewing && !matOn() && init() : on() && P().pve === "play",
    draw(c) {
      const p = P(), { gl, cv, u } = G, w = c.canvas.width, h = c.canvas.height, k = LOOKS[p.pvc] || LOOKS.water; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); gl.uniform4f(u("e"), amount(), p.pvs, 1 / p.pvw, 0); gl.uniform3fv(u("a"), lin(k[1])); gl.uniform3fv(u("b"), lin(k[2])); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const x = c.ctx; x.fillStyle = "#0b0d12"; x.fillRect(0, 0, w, h); x.drawImage(cv, 0, 0);
      x.fillStyle = "rgba(255,255,255,.75)"; x.font = Math.round(h / 42 + 6) + "px Inter, sans-serif"; x.fillText("Erosion " + amount().toFixed(2), h / 50, h - h / 50);
    }
  });

  /* ---------------- export: material that erodes ---------------- */
  const n3 = v => String(Math.round(v * 1000) / 1000), col = h => lin(h).map(n3).join(", ");
  function materialPy(name, file) {
    const p = P(), k = LOOKS[p.pvc] || LOOKS.water, pan = !!(p.pvx || p.pvy), J = JSON.stringify;
    return ["", "# ---------------- Material that erodes (VFX All-in-One v143) ----------------",
      "# Opacity = Saturate((mask - Param1) / ErosionSoftness) x Particle Color.A. Color = EdgeColor on the border being eaten, LiquidColor inside.",
      "# In Niagara: add Dynamic Material Parameters and drive Param1 from 0 (whole) to 1 (gone) with a curve over Normalized Age.",
      "BUILD_MATERIAL = True", "MAT_DEST = DEST", `MAT_NAME = ${J(name)}`, `MAIN_FILE = ${J(file)}`, "",
      ...AF.unreal.wiringDef(),
      "def build_material():",
      "    tex = IMPORTED.get(MAIN_FILE)", "    if tex is None:", "        problem(MAIN_FILE + \" was not imported, no material made.\")", "        return",
      "    mel = unreal.MaterialEditingLibrary", "    tools = unreal.AssetToolsHelpers.get_asset_tools()", "    path = MAT_DEST + \"/\" + MAT_NAME",
      "    if unreal.EditorAssetLibrary.does_asset_exist(path):", "        mat = unreal.EditorAssetLibrary.load_asset(path)", "        mel.delete_all_material_expressions(mat)",
      "    else:", "        mat = tools.create_asset(MAT_NAME, MAT_DEST, unreal.Material, unreal.MaterialFactoryNew())",
      "    mat.set_editor_property(\"blend_mode\", unreal.BlendMode.BLEND_TRANSLUCENT)", "    mat.set_editor_property(\"shading_model\", unreal.MaterialShadingModel.MSM_UNLIT)", "    mat.set_editor_property(\"used_with_niagara_sprites\", True)", "    mat.set_editor_property(\"used_with_niagara_mesh_particles\", True)",
      "    def node(cls, x, y):", "        return mel.create_material_expression(mat, cls, x, y)",
      "    def param(cls, name, value, x, y):", "        s = node(cls, x, y)", "        s.set_editor_property(\"parameter_name\", name)", "        s.set_editor_property(\"default_value\", value)", "        return s",
      "    def note(expr, text):", "        try:", "            expr.set_editor_property(\"desc\", text)", "        except Exception:", "            pass",
      "    link, pin = wiring(mel, MAT_NAME)", "",
      "    # erosion map" + (pan ? " that flows" : ""),
      "    tc = node(unreal.MaterialExpressionTextureCoordinate, -2700, 0)   # UTiling / VTiling: repeats the map",
      ...(pan ? ["    pn = node(unreal.MaterialExpressionPanner, -2400, 0)", `    pn.set_editor_property("speed_x", ${n3(p.pvx)})`, `    pn.set_editor_property("speed_y", ${n3(p.pvy)})`, "    link(tc, \"\", pn, \"Coordinate\")"] : []),
      "    ts = node(unreal.MaterialExpressionTextureSample, -2100, 0)", "    ts.set_editor_property(\"texture\", tex)", "    ts.set_editor_property(\"sampler_type\", unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_GRAYSCALE)",
      `    link(${pan ? "pn" : "tc"}, "", ts, "UVs")`,
      "    dp = node(unreal.MaterialExpressionDynamicParameter, -2100, 300)", "    note(dp, \"Param1 = erosion: 0 = whole, 1 = gone\")", "    try:", "        dp.set_editor_property(\"default_value\", unreal.LinearColor(0.4, 0.0, 0.0, 0.0))   # seen without Niagara", "    except Exception:", "        pass",
      "    sub = node(unreal.MaterialExpressionSubtract, -1800, 60)", "    link(ts, \"R\", sub, \"A\")", "    link(dp, \"\", sub, \"B\")   # first output = Param1", "",
      "    # border: EdgeSharpness high = a thin line of foam",
      `    sharp = param(unreal.MaterialExpressionScalarParameter, "EdgeSharpness", ${n3(1 / p.pvw)}, -1800, -200)`,
      "    me = node(unreal.MaterialExpressionMultiply, -1500, -120)", "    link(sharp, \"\", me, \"A\")", "    link(sub, \"\", me, \"B\")",
      "    se = node(unreal.MaterialExpressionSaturate, -1250, -120)", "    link(me, \"\", se, \"\")",
      `    ce = param(unreal.MaterialExpressionVectorParameter, "EdgeColor", unreal.LinearColor(${col(k[2])}, 1.0), -1250, -540)`,
      `    cl = param(unreal.MaterialExpressionVectorParameter, "LiquidColor", unreal.LinearColor(${col(k[1])}, 1.0), -1250, -330)`,
      "    lp = node(unreal.MaterialExpressionLinearInterpolate, -950, -300)", "    link(ce, \"\", lp, \"A\")", "    link(cl, \"\", lp, \"B\")", "    link(se, \"\", lp, \"Alpha\")",
      "    pc = node(unreal.MaterialExpressionParticleColor, -950, -520)", "    mc = node(unreal.MaterialExpressionMultiply, -650, -380)", "    link(pc, \"RGB\", mc, \"A\")", "    link(lp, \"\", mc, \"B\")",
      "    es = param(unreal.MaterialExpressionScalarParameter, \"EmissiveStrength\", 1.0, -650, -560)", "    ms = node(unreal.MaterialExpressionMultiply, -400, -440)", "    link(es, \"\", ms, \"A\")", "    link(mc, \"\", ms, \"B\")", "    note(ms, \"Emissive Color\")", "    pin(ms, \"\", unreal.MaterialProperty.MP_EMISSIVE_COLOR)", "",
      "    # opacity",
      "    dv = node(unreal.MaterialExpressionDivide, -1500, 140)", `    sf = param(unreal.MaterialExpressionScalarParameter, "ErosionSoftness", ${n3(p.pvs)}, -1800, 320)`, "    link(sub, \"\", dv, \"A\")", "    link(sf, \"\", dv, \"B\")",
      "    so = node(unreal.MaterialExpressionSaturate, -1250, 140)", "    link(dv, \"\", so, \"\")", "    pa = node(unreal.MaterialExpressionParticleColor, -1250, 320)", "    mo = node(unreal.MaterialExpressionMultiply, -650, 160)", "    link(so, \"\", mo, \"A\")", "    link(pa, \"A\", mo, \"B\")", "    note(mo, \"Opacity\")", "    pin(mo, \"\", unreal.MaterialProperty.MP_OPACITY)", "",
      "    mel.recompile_material(mat)", "    unreal.EditorAssetLibrary.save_asset(path)", "    unreal.log(\"VFX All-in-One: material \" + path)",
      "    mi_name = \"MI_\" + MAT_NAME[2:]", "    mi_path = MAT_DEST + \"/\" + mi_name",
      "    if unreal.EditorAssetLibrary.does_asset_exist(mi_path):", "        mi = unreal.EditorAssetLibrary.load_asset(mi_path)", "    else:", "        mi = tools.create_asset(mi_name, MAT_DEST, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())",
      "    mel.set_material_instance_parent(mi, mat)", "    unreal.EditorAssetLibrary.save_asset(mi_path)", "    unreal.log(\"VFX All-in-One: material instance \" + mi_path + \" (use it in the Sprite Renderer or on a mesh)\")", "",
      "if BUILD_MATERIAL:", "    build_material()"];
  }
  const recipe = tex => [`The _import_unreal.py script builds this material (M_ and MI_), nothing to wire by hand.`, `Texture Sample ${tex} (Linear Grayscale) R - Dynamic Parameter.Param1, then / ErosionSoftness, Saturate, x Particle Color.A -> Opacity.`,
    `Color: Lerp(EdgeColor, LiquidColor, Saturate((R - Param1) x EdgeSharpness)) x Particle Color x EmissiveStrength -> Emissive Color.`,
    `In Niagara: Particle Update > Dynamic Material Parameters, Param1 = curve over Particles.NormalizedAge, from 0 (whole) to 1 (gone).`, `Without Niagara, Param1 stays at the Default Value of the Dynamic Parameter node (0.4 here): change it in the material editor to look at the erosion.`];

  AF.erosion = { on, LOOKS, bake, materialPy, recipe, amount,
    clean(d) { d.pve = ["off", "play", "hand"].includes(d.pve) ? d.pve : "off"; d.pva = num(d.pva, 0, 1, 0.4); d.pvs = num(d.pvs, 0.005, 0.5, 0.04); d.pvw = num(d.pvw, 0.01, 1, 0.12); d.pvc = LOOKS[d.pvc] ? d.pvc : "water"; } };
})();
