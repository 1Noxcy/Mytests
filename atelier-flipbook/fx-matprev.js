/* VFX All-in-One · fx-matprev.js (round 4, owner: matprev)
   "Material" preview of the Combined result: the sheet as it looks on a Niagara sprite with a typical UE particle material
   (gradient map, erosion / dissolve over the particle age, emissive, tint, opacity, translucent / additive, backgrounds,
   optional 3×3 sprite cluster). Pure display: one small shader in its own tiny WebGL2 context, fed by the already rendered
   sheet (uploaded once per finished sheet, one cell at a time while it renders). Sliders only change uniforms: the graph is
   never re-rendered or recompiled, and the export never sees any of this.
   Hook: registers a filter in AF.preview.postFx = [{ id, key(), active(ctx), draw(ctx) }] that the main drawViews() runs. */
(() => {
  "use strict";
  const AF = window.AF = window.AF || {};
  const PV = AF.preview = AF.preview || {};
  if (!PV.postFx) PV.postFx = [];
  const LSK = "atelier-matprev-v1", SID = Math.random().toString(36).slice(2, 10);

  /* ---------- settings ---------- */
  const PRESETS = {
    fire:   { label: "Fire",   ramp: [[0, "#1a0400"], [0.25, "#8a1a04"], [0.5, "#e0500e"], [0.75, "#ffb03a"], [1, "#fff3d0"]] },
    smoke:  { label: "Smoke",  ramp: [[0, "#121418"], [0.5, "#5c6270"], [0.85, "#b4bac6"], [1, "#e8ebf0"]] },
    magic:  { label: "Magic",  ramp: [[0, "#0a0222"], [0.3, "#4a12b8"], [0.6, "#c03cff"], [0.85, "#ff9cf0"], [1, "#ffffff"]] },
    ice:    { label: "Ice",    ramp: [[0, "#020a1e"], [0.4, "#1550b8"], [0.75, "#6fd0ff"], [1, "#f0fdff"]] },
    poison: { label: "Poison", ramp: [[0, "#061202"], [0.4, "#2f8a0c"], [0.75, "#a8f03a"], [1, "#f6ffd8"]] }
  };
  const CH = ["r", "g", "b", "a", "lum", "one"];
  const DEF = { mode: "raw", open: true, tab: "color", map: true, mapCh: "lum", preset: "fire", ramp: PRESETS.fire.ramp,
    tint: "#ffffff", emissive: 1.5, opacity: 1, tonemap: true,
    ero: false, eroCh: "auto", ero0: 0, ero1: 0.85, soft: 0.12, curve: 1.6, ageMode: "play", age: 0.4, alphaCh: "auto",
    blend: "translucent", bg: "dark", edge: 0, count: 1, seed: 7 };
  const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d;
  const one = (v, ok, d) => ok.includes(v) ? v : d;
  const isHex = s => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
  function clean(src) {   // every value read from a project / storage is checked (protects the UI and the shader)
    const s = src && typeof src === "object" ? src : {}, o = {};
    o.mode = one(s.mode, ["raw", "material"], DEF.mode); o.open = s.open !== false; o.tab = one(s.tab, ["color", "look"], DEF.tab);   // erosion moved to the Erosion node of the graph
    o.map = s.map !== false; o.mapCh = one(s.mapCh, CH.slice(0, 5), DEF.mapCh); o.preset = one(s.preset, Object.keys(PRESETS).concat("custom"), DEF.preset);
    o.ramp = Array.isArray(s.ramp) && s.ramp.length >= 2 && s.ramp.length <= 16 && s.ramp.every(x => Array.isArray(x) && Number.isFinite(+x[0]) && isHex(x[1]))
      ? s.ramp.map(x => [num(x[0], 0, 1, 0), x[1].toLowerCase()]) : DEF.ramp.map(x => x.slice());
    o.tint = isHex(s.tint) ? s.tint : DEF.tint; o.emissive = num(s.emissive, 0, 50, DEF.emissive); o.opacity = num(s.opacity, 0, 1, DEF.opacity); o.tonemap = s.tonemap !== false;
    o.ero = false;   // erosion preview = the Erosion node now (kept off here so it is never applied twice)
 o.eroCh = one(s.eroCh, ["auto", "r", "g", "b", "a", "lum"], DEF.eroCh);
    o.ero0 = num(s.ero0, 0, 1, DEF.ero0); o.ero1 = num(s.ero1, 0, 1, DEF.ero1); o.soft = num(s.soft, 0.005, 1, DEF.soft); o.curve = num(s.curve, 0.2, 5, DEF.curve);
    o.ageMode = one(s.ageMode, ["play", "manual"], DEF.ageMode); o.age = num(s.age, 0, 1, DEF.age); o.alphaCh = one(s.alphaCh, ["auto", "a", "r", "g", "b", "lum", "one"], DEF.alphaCh);
    o.blend = one(s.blend, ["translucent", "additive"], DEF.blend); o.bg = one(s.bg, ["dark", "black", "checker", "sky"], DEF.bg);
    o.edge = num(s.edge, 0, 0.5, DEF.edge); o.count = s.count === 9 || s.count === "9" ? 9 : 1; o.seed = Math.round(num(s.seed, 1, 999, DEF.seed));
    o.ts = Number.isFinite(+s.ts) ? +s.ts : 0;
    return o;
  }
  let S = clean(null);
  try { const raw = localStorage.getItem(LSK); if (raw) S = clean(JSON.parse(raw)); } catch (e) {}
  let rev = 1, rampRev = 1, saveT = 0, lastP = null;
  function persistNow() {
    S.ts = Date.now();
    try { localStorage.setItem(LSK, JSON.stringify(S)); } catch (e) {}
    const P = AF.app && AF.app.P; if (P) P.matprev = Object.assign({}, S, { sid: SID });   // saved with the project (Save…, autosave on the next edit)
  }
  const save = () => { clearTimeout(saveT); saveT = setTimeout(persistNow, 250); };
  /* the project object changes on Open…, presets, undo: adopt its settings only if they come from elsewhere (a file, an older session) */
  function syncProject() {
    const P = AF.app && AF.app.P; if (!P || P === lastP) return; const first = !lastP; lastP = P;
    const m = P.matprev;
    if (m && typeof m === "object" && m.sid !== SID && (!first || (+m.ts || 0) > S.ts)) { const keepMode = S.mode; S = clean(m); if (first) S.mode = keepMode; rev++; rampRev++; refreshUI(); }
    P.matprev = Object.assign({}, S, { sid: SID });
  }
  function set(k, v, quiet) { if (S[k] === v) return; S[k] = v; rev++; if (k === "ramp") rampRev++; save(); if (!quiet) refreshUI(); }

  /* ---------- GL ---------- */
  const VS = `#version 300 es
in vec2 aPos; out vec2 vUv; void main(){ vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0.,1.); }`;
  const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D uSheet, uRamp;
uniform vec2 uGrid; uniform float uHalf, uFrames, uFrame, uClock, uAgeMan, uAgeMode;
uniform int uCount; uniform vec4 uP[9]; uniform vec2 uPo[9];
uniform vec4 uMapW; uniform float uMapAdd, uMapOn;
uniform vec4 uEroW; uniform float uEroAdd, uEroOn; uniform vec4 uEro;
uniform vec4 uAlW; uniform float uAlAdd;
uniform vec4 uTint; uniform float uEmis, uTone, uBlend, uBg, uEdge;
vec3 toLin(vec3 c){ return pow(max(c,0.), vec3(2.2)); }
vec3 bgCol(vec2 p){
  if(uBg<0.5) return toLin(vec3(0.165,0.176,0.208));
  if(uBg<1.5) return vec3(0.);
  if(uBg<2.5){ vec2 q=floor(p*24.); return toLin(mix(vec3(0.149,0.169,0.227), vec3(0.094,0.106,0.145), mod(q.x+q.y,2.))); }
  return toLin(mix(vec3(0.66,0.76,0.86), vec3(0.11,0.24,0.47), pow(p.y,0.75)));
}
float tone1(float x){ const float k=0.6; return x<k ? x : k+(1.-k)*(1.-exp(-(x-k)/(1.-k))); }
void main(){
  vec3 acc = bgCol(vUv);
  for(int i=0;i<9;i++){ if(i>=uCount) break;
    vec4 P=uP[i]; vec2 d=vUv-P.xy; float cs=cos(P.w), sn=sin(P.w);
    vec2 uv=vec2(cs*d.x+sn*d.y, -sn*d.x+cs*d.y)/P.z+0.5;
    if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) continue;
    float fi=mod(floor(uFrame+uPo[i].x+0.5), uFrames);
    float age=uAgeMode>0.5 ? uAgeMan : (uFrames>1.5 ? fi/(uFrames-1.) : fract(uClock+uPo[i].y));
    vec2 cell=vec2(mod(fi,uGrid.x), floor(fi/uGrid.x));
    vec4 t=texture(uSheet, (cell+clamp(vec2(uv.x,1.-uv.y), uHalf, 1.-uHalf))/uGrid);
    vec3 c = uMapOn>0.5 ? toLin(texture(uRamp, vec2(clamp(dot(t,uMapW)+uMapAdd,0.,1.)*0.996+0.002,0.5)).rgb) : toLin(t.rgb);
    float a=clamp(dot(t,uAlW)+uAlAdd,0.,1.);
    if(uEroOn>0.5){ float m=clamp(dot(t,uEroW)+uEroAdd,0.,1.); float e=mix(uEro.x,uEro.y,pow(clamp(age,0.,1.),uEro.w)); a*=clamp((m-e)/max(uEro.z,1e-3),0.,1.); }
    if(uEdge>0.){ vec2 q=min(uv,1.-uv); a*=smoothstep(0.,uEdge,min(q.x,q.y)); }
    a*=uTint.a; c*=uTint.rgb*uEmis;
    acc = uBlend>0.5 ? acc+c*a : mix(acc,c,a);
  }
  vec3 o = uTone>0.5 ? vec3(tone1(acc.r),tone1(acc.g),tone1(acc.b)) : clamp(acc,0.,1.);
  outC = vec4(pow(o, vec3(1./2.2)), 1.);
}`;
  const G = { ok: null, gl: null, cv: null, prog: null, L: null, sheet: null, ramp: null, texKey: "", texW: 0, texH: 0, rampRev: 0, lost: false,
    stats: { compiles: 0, draws: 0, fullUploads: 0, cellUploads: 0, lastMs: 0 } };
  function initGL() {
    if (G.ok !== null) return G.ok;
    G.ok = false;
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) return false;
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); G.lost = true; });
    cv.addEventListener("webglcontextrestored", () => { G.lost = false; G.ok = null; G.texKey = ""; G.rampRev = 0; });
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("matprev shader: " + gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, "aPos"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("matprev link: " + gl.getProgramInfoLog(p));
    G.stats.compiles++;
    const L = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); L[u.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, u.name); }
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const mk = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    gl.useProgram(p); gl.uniform1i(L.uSheet, 0); gl.uniform1i(L.uRamp, 1);
    Object.assign(G, { cv, gl, prog: p, L, sheet: mk(), ramp: mk(), texKey: "", texW: 0, texH: 0, rampRev: 0, ok: true });
    return true;
  }
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  function rampAt(stops, x) {
    const s = stops.slice().sort((a, b) => a[0] - b[0]);
    if (x <= s[0][0]) return hexRgb(s[0][1]);
    for (let i = 1; i < s.length; i++) if (x <= s[i][0]) { const a = hexRgb(s[i - 1][1]), b = hexRgb(s[i][1]), k = (x - s[i - 1][0]) / Math.max(1e-6, s[i][0] - s[i - 1][0]); return a.map((v, j) => Math.round(v + (b[j] - v) * k)); }
    return hexRgb(s[s.length - 1][1]);
  }
  const rampBuf = new Uint8Array(256 * 4);
  function uploadRamp() {
    const gl = G.gl; for (let i = 0; i < 256; i++) { const c = rampAt(S.ramp, i / 255); rampBuf[i * 4] = c[0]; rampBuf[i * 4 + 1] = c[1]; rampBuf[i * 4 + 2] = c[2]; rampBuf[i * 4 + 3] = 255; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.ramp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rampBuf);
    G.rampRev = rampRev;
  }
  /* the sheet: one full upload per finished sheet (raw bytes from the WebGL sheet canvas: no premultiplied 2D copy, packed
     channels survive where alpha is 0), and while it renders only the cells being shown */
  const cellDone = new Map();
  function syncSheet(c, frames) {
    const gl = G.gl, W = c.sheetW, H = c.sheetH, full = c.version + "|" + c.sheetKey;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.sheet);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (c.complete) {
      if (G.texKey === full) return;
      const src = c.glCanvas && c.glCanvas.width === W && c.glCanvas.height === H ? c.glCanvas : c.src;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
      G.texKey = full; G.texW = W; G.texH = H; cellDone.clear(); G.stats.fullUploads++; return;
    }
    if (G.texW !== W || G.texH !== H) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); G.texW = W; G.texH = H; cellDone.clear(); }
    G.texKey = "";
    const src = c.src, cell = c.cell; if (!src || src.width !== W || src.height !== H) return;
    const tag = c.version + "|" + c.sheetKey + "|" + c.doneCells;
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i]; if (cellDone.get(f) === tag) continue; cellDone.set(f, tag);
      const x = (f % c.cols) * cell, y = Math.floor(f / c.cols) * cell;
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, cell, cell, gl.RGBA, gl.UNSIGNED_BYTE, src);
      G.stats.cellUploads++;
    }
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }
  /* sprites: 1 full-view sprite, or a 3×3 cluster at random sizes, rotations and frame offsets (like a quick sprite emitter) */
  const PBUF = new Float32Array(36), POBUF = new Float32Array(18); let layoutKey = "";
  function layout(frames) {
    const k = S.count + "|" + S.seed + "|" + frames; if (k === layoutKey) return; layoutKey = k;
    if (S.count === 1) { PBUF.set([0.5, 0.5, 1, 0]); POBUF.set([0, 0]); return; }
    let s = S.seed * 9301 + 49297; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) {
      const gx = i % 3, gy = Math.floor(i / 3);
      PBUF.set([0.2 + gx * 0.3 + (rnd() - 0.5) * 0.12, 0.2 + gy * 0.3 + (rnd() - 0.5) * 0.12, 0.3 + rnd() * 0.25, (rnd() - 0.5) * Math.PI * 2], i * 4);
      POBUF.set([Math.floor(rnd() * frames), rnd()], i * 2);
    }
  }
  const W4 = { r: [1, 0, 0, 0], g: [0, 1, 0, 0], b: [0, 0, 1, 0], a: [0, 0, 0, 1], lum: [0.2126, 0.7152, 0.0722, 0], one: [0, 0, 0, 0] };
  function outMode() { const P = AF.app && AF.app.P; const o = AF.app && AF.app.outputNode ? AF.app.outputNode() : P && P.nodes && P.nodes.find(n => n.type === "output"); return o && o.p ? o.p.alphaMode : "color"; }
  const autoAlpha = () => { const m = outMode(); return m === "color" ? "a" : m === "normal" ? "one" : "lum"; };   // Color + alpha → A; on black / grayscale → the value itself
  const chOf = (k, auto) => k === "auto" ? auto : k;
  const FR = []; const lin = h => hexRgb(h).map(v => Math.pow(v / 255, 2.2));
  function draw(c) {
    if (!initGL() || G.lost) return;
    const t0 = performance.now(), gl = G.gl, L = G.L, cv = G.cv, frames = Math.max(1, c.frames);
    if (cv.width !== c.canvas.width || cv.height !== c.canvas.height) { cv.width = c.canvas.width; cv.height = c.canvas.height; }
    layout(frames);
    FR.length = 0; for (let i = 0; i < S.count; i++) { const f = ((Math.floor(c.frame + POBUF[i * 2] + 0.5) % frames) + frames) % frames; if (!FR.includes(f)) FR.push(f); }
    syncSheet(c, FR);
    if (G.rampRev !== rampRev) uploadRamp();
    gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(G.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.sheet); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.ramp);
    gl.uniform2f(L.uGrid, c.cols, c.rows); gl.uniform1f(L.uHalf, 0.5 / Math.max(1, c.cell)); gl.uniform1f(L.uFrames, frames); gl.uniform1f(L.uFrame, c.frame);
    gl.uniform1f(L.uClock, (performance.now() % 2000) / 2000); gl.uniform1f(L.uAgeMan, S.age); gl.uniform1f(L.uAgeMode, S.ageMode === "manual" ? 1 : 0);
    gl.uniform1i(L.uCount, S.count); gl.uniform4fv(L.uP, PBUF); gl.uniform2fv(L.uPo, POBUF);
    const aa = autoAlpha(), al = chOf(S.alphaCh, aa), er = chOf(S.eroCh, "lum");   // Auto erosion: luminance (alphas are often a hard cut-out, nothing to erode)
    gl.uniform4fv(L.uMapW, W4[S.mapCh]); gl.uniform1f(L.uMapAdd, 0); gl.uniform1f(L.uMapOn, S.map ? 1 : 0);
    gl.uniform4fv(L.uEroW, W4[er]); gl.uniform1f(L.uEroAdd, 0); gl.uniform1f(L.uEroOn, S.ero ? 1 : 0); gl.uniform4f(L.uEro, S.ero0, S.ero1, S.soft, S.curve);
    gl.uniform4fv(L.uAlW, W4[al]); gl.uniform1f(L.uAlAdd, al === "one" ? 1 : 0);
    const tn = lin(S.tint); gl.uniform4f(L.uTint, tn[0], tn[1], tn[2], S.opacity);
    gl.uniform1f(L.uEmis, S.emissive); gl.uniform1f(L.uTone, S.tonemap ? 1 : 0); gl.uniform1f(L.uBlend, S.blend === "additive" ? 1 : 0);
    gl.uniform1f(L.uBg, ["dark", "black", "checker", "sky"].indexOf(S.bg)); gl.uniform1f(L.uEdge, S.edge);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    c.ctx.drawImage(cv, 0, 0, c.canvas.width, c.canvas.height);
    G.stats.draws++; G.stats.lastMs = performance.now() - t0;
    // age marker on the erosion curve
    if (ui.dot && S.count === 1) { const age = S.ageMode === "manual" ? S.age : frames > 1 ? (c.frame % frames) / (frames - 1) : (performance.now() % 2000) / 2000; moveDot(age); }
  }
  const needsClock = () => S.ageMode === "play" && lastFrames <= 1 && (S.ero || S.count > 1);
  let lastFrames = 2;
  PV.postFx.push({
    id: "matprev",
    key() { syncProject(); return S.mode === "material" ? "m" + rev + (needsClock() ? ":" + Math.floor(performance.now() / 33) : "") : ""; },
    active(c) { lastFrames = c.frames; return S.mode === "material" && !G.lost && initGL(); },
    draw
  });

  /* ---------- UI ---------- */
  const css = `
.mp-seg { display: inline-flex; flex: none; gap: 2px; padding: 2px; background: var(--field); border: 1px solid var(--line); border-radius: 999px; }
.mp-seg button { background: none; border: 0; border-radius: 999px; padding: 2px 9px; font-size: 11px; font-weight: 700; color: var(--muted); cursor: pointer; }
.mp-seg button:hover { color: var(--fg); }
.mp-seg button[aria-pressed=true] { background: var(--accent); color: var(--accent-ink); }
.view.mp-on { grid-template-rows: auto minmax(52%,1fr) minmax(0,auto); }
.mp-panel { margin: 0 10px 10px; background: var(--panel-2); border: 1px solid var(--line); border-radius: var(--r-md); min-height: 0; display: grid; grid-template-rows: auto minmax(0,1fr); overflow: hidden; }
.mp-panel[hidden] { display: none !important; }
.mp-note { font-size: 11px; color: var(--muted); line-height: 1.45; padding: 4px 2px 0; }
.mp-head { display: flex; align-items: center; gap: 6px; padding: 6px 8px 6px 12px; }
.mp-head b { font-size: 10.5px; text-transform: uppercase; letter-spacing: .1em; color: var(--muted); font-weight: 800; }
.mp-tabs { display: flex; gap: 2px; margin-left: auto; }
.mp-tabs button { background: none; border: 0; border-radius: 999px; padding: 3px 9px; font-size: 11px; font-weight: 700; color: var(--muted); cursor: pointer; }
.mp-tabs button[aria-selected=true] { background: var(--accent-soft); color: var(--fg); box-shadow: inset 0 0 0 1px var(--accent-line); }
.mp-fold { background: none; border: 0; color: var(--muted); width: 24px; height: 22px; border-radius: 7px; cursor: pointer; display: grid; place-items: center; padding: 0; }
.mp-fold:hover { background: var(--panel); color: var(--fg); }
.mp-fold svg { transition: transform .15s; }
.mp-panel.shut .mp-fold svg { transform: rotate(180deg); }
.mp-panel.shut .mp-body, .mp-panel.shut .mp-tabs { display: none; }
.mp-body { padding: 2px 12px 10px; display: grid; align-content: start; gap: 7px; max-height: 40vh; min-height: 0; overflow: auto; scrollbar-width: thin; scrollbar-color: var(--line-2) transparent; }
.mp-body .row { grid-template-columns: 78px minmax(0,1fr) 50px; gap: 7px; }
.mp-body .row.wide { grid-template-columns: 78px minmax(0,1fr); }
.mp-body .row input[type=number] { width: 50px; }
.mp-body .row select { padding-top: 4px; padding-bottom: 4px; }
.mp-pair { display: flex; gap: 8px; align-items: center; min-width: 0; }
.mp-pair select { flex: 1; min-width: 0; }
.mp-ramp { position: relative; height: 22px; margin: 2px 7px 0; }
.mp-ramp .ramp-bar { height: 22px; cursor: copy; }
.mp-stop { position: absolute; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.6); cursor: ew-resize; touch-action: none; }
.mp-stop:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.mp-presets { display: flex; gap: 6px; flex-wrap: wrap; }
.mp-presets button { height: 20px; padding: 0 9px; border-radius: 999px; border: 1px solid var(--line-2); cursor: pointer; font-size: 10.5px; font-weight: 800; color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.8); }
.mp-presets button[aria-pressed=true] { box-shadow: 0 0 0 2px var(--accent); }
.mp-body input[type=color] { width: 26px; height: 22px; border: 1px solid var(--line-2); border-radius: 999px; padding: 0; background: none; cursor: pointer; overflow: hidden; flex: none; }
.mp-body input[type=color]::-webkit-color-swatch-wrapper { padding: 0; } .mp-body input[type=color]::-webkit-color-swatch { border: 0; border-radius: 999px; }
.mp-curve { position: relative; height: 46px; border-radius: 9px; background: var(--field); border: 1px solid var(--line); overflow: hidden; }
.mp-curve canvas { width: 100%; height: 100%; display: block; }
.mp-dot { position: absolute; left: 0; top: 0; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 0 3px rgba(95,224,196,.25); pointer-events: none; }
.mp-checks { display: flex; gap: 14px; flex-wrap: wrap; }
`;
  const ui = {}; let built = false;
  const el = (tag, cls, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (attrs) for (const k in attrs) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); } return e; };
  const paint = r => r.style.setProperty("--p", ((+r.value - +r.min) / Math.max(1e-9, +r.max - +r.min) * 100).toFixed(2) + "%");
  const fmt = v => Math.abs(v) >= 10 ? (+v).toFixed(1) : (+v).toFixed(2);
  function rangeRow(k, label, min, max, step, tip) {
    const row = el("div", "row", { "data-tip": tip }), id = "mp_" + k;
    const lb = el("label", "", { for: id, text: label }), r = el("input", "", { type: "range", id, min, max, step, "aria-label": label }), n = el("input", "", { type: "number", min, max, step, "aria-label": label + " value" });
    const show = () => { r.value = S[k]; n.value = fmt(S[k]); paint(r); };
    r.addEventListener("input", () => { set(k, +r.value, true); n.value = fmt(S[k]); paint(r); if (k.startsWith("ero") || k === "curve" || k === "soft") drawCurve(); });
    n.addEventListener("change", () => { const v = num(n.value, +min, +max, S[k]); set(k, v, true); show(); drawCurve(); });
    n.addEventListener("focus", () => n.select());
    row.append(lb, r, n); row._show = show; ui.rows.push(row); return row;
  }
  function selectRow(k, label, opts, tip, after) {
    const row = el("div", "row wide", { "data-tip": tip }), id = "mp_" + k;
    const s = el("select", "", { id, "aria-label": label }); opts.forEach(([v, t]) => s.appendChild(el("option", "", { value: v, text: t })));
    s.addEventListener("change", () => { set(k, k === "count" ? +s.value : s.value); });
    const wrap = el("div", "mp-pair"); wrap.append(s); if (after) wrap.append(after);
    row.append(el("label", "", { for: id, text: label }), wrap); row._show = () => { s.value = String(S[k]); }; row._sel = s; ui.rows.push(row); return row;
  }
  function checkEl(k, label, tip) {
    const l = el("label", "check", { "data-tip": tip }), c = el("input", "", { type: "checkbox", "aria-label": label });
    c.addEventListener("change", () => set(k, c.checked)); l.append(c, document.createTextNode(" " + label));
    l._show = () => { c.checked = !!S[k]; }; ui.rows.push(l); return l;
  }
  function packNames() {   // AF.pack (channel packing, other agent): channelNames() / channels → ["Smoke", "Erosion", …]
    const p = AF.pack; if (!p) return null;
    let n = null; try { n = typeof p.channelNames === "function" ? p.channelNames() : (p.channelNames || p.channels); } catch (e) {}
    if (!Array.isArray(n) || n.length < 3) return null;
    return [0, 1, 2, 3].map(i => { const x = n[i]; const s = typeof x === "string" ? x : x && (x.name || x.label); return s ? String(s).slice(0, 24) : ""; });
  }
  const chLabel = (k, names) => { const i = "rgba".indexOf(k); return i >= 0 && k.length === 1 ? (names && names[i] ? `${k.toUpperCase()} · ${names[i]}` : k.toUpperCase()) : k === "lum" ? "Luminance" : k === "one" ? "None (opaque)" : "Auto"; };
  function refreshChannelLabels() {
    const names = packNames();
    [ui.mapSel, ui.eroSel, ui.alSel].forEach(s => { if (!s) return; [...s.options].forEach(o => { o.textContent = o.value === "auto" ? (s === ui.eroSel ? "Auto (luminance)" : "Auto (from the Output mode)") : chLabel(o.value, names); }); });
    if (names && !S._packed) {   // first time a packed texture is seen: erode with the channel named like a mask, if any
      S._packed = true; const i = names.findIndex(s => /erosion|dissolve|erode|mask/i.test(s || ""));
      if (i >= 0 && S.eroCh === "auto") set("eroCh", "rgba"[i], true);
    }
  }
  const rampCss = stops => "linear-gradient(90deg," + stops.slice().sort((a, b) => a[0] - b[0]).map(s => `${s[1]} ${(s[0] * 100).toFixed(1)}%`).join(",") + ")";
  function buildRamp() {
    const box = el("div", "mp-ramp", { "data-tip": "Gradient map: dark values take the left color, bright values the right one (like a CurveAtlas row in Unreal). Drag a dot to move it, click it to change its color, double-click the bar to add a dot, double-click a dot to remove it." });
    const bar = el("div", "ramp-bar"); box.append(bar);
    const pick = el("input", "", { type: "color", tabindex: "-1", "aria-hidden": "true" }); pick.style.cssText = "position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;left:50%;top:100%";
    box.append(pick); let picking = -1;
    pick.addEventListener("input", () => { if (picking < 0 || !S.ramp[picking]) return; const r = S.ramp.map(s => s.slice()); r[picking][1] = pick.value; S.preset = "custom"; set("ramp", r, true); paintRamp(false); paintPresets(); });
    const render = () => {
      bar.style.background = rampCss(S.ramp);
      box.querySelectorAll(".mp-stop").forEach(d => d.remove());
      S.ramp.forEach((s, i) => {
        const d = el("div", "mp-stop", { tabindex: "0", role: "slider", "aria-label": "Gradient color " + (i + 1), "aria-valuemin": "0", "aria-valuemax": "1", "aria-valuenow": s[0].toFixed(2) });
        d.style.left = (s[0] * 100) + "%"; d.style.background = s[1];
        let x0 = 0, p0 = 0, moved = false;
        d.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); d.setPointerCapture(e.pointerId); x0 = e.clientX; p0 = S.ramp[i][0]; moved = false; });
        d.addEventListener("pointermove", e => { if (!d.hasPointerCapture(e.pointerId)) return; const w = bar.getBoundingClientRect().width || 1, dx = e.clientX - x0; if (Math.abs(dx) > 2) moved = true; if (!moved) return;
          const r = S.ramp.map(t => t.slice()); r[i][0] = Math.max(0, Math.min(1, p0 + dx / w)); S.preset = "custom"; set("ramp", r, true); d.style.left = (r[i][0] * 100) + "%"; bar.style.background = rampCss(r); paintPresets(); });
        d.addEventListener("pointerup", e => { if (d.hasPointerCapture(e.pointerId)) d.releasePointerCapture(e.pointerId); if (!moved) { picking = i; pick.value = S.ramp[i][1]; pick.click(); } });
        d.addEventListener("dblclick", e => { e.stopPropagation(); if (S.ramp.length <= 2) return; const r = S.ramp.filter((_, j) => j !== i); S.preset = "custom"; set("ramp", r, true); render(); paintPresets(); });
        d.addEventListener("keydown", e => { const st = e.key === "ArrowRight" ? 0.02 : e.key === "ArrowLeft" ? -0.02 : 0; if (!st) return; e.preventDefault(); const r = S.ramp.map(t => t.slice()); r[i][0] = Math.max(0, Math.min(1, r[i][0] + st)); S.preset = "custom"; set("ramp", r, true); render(); box.querySelectorAll(".mp-stop")[i].focus(); });
        box.append(d);
      });
    };
    bar.addEventListener("dblclick", e => { if (S.ramp.length >= 16) return; const b = bar.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), c = rampAt(S.ramp, x);
      const r = S.ramp.map(t => t.slice()).concat([[x, "#" + c.map(v => v.toString(16).padStart(2, "0")).join("")]]); S.preset = "custom"; set("ramp", r, true); render(); paintPresets(); });
    ui.paintRampFn = render; return box;
  }
  const paintRamp = full => { if (ui.paintRampFn) ui.paintRampFn(full); };
  function paintPresets() { if (ui.presetBtns) ui.presetBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.k === S.preset))); }
  function drawCurve() {
    const c = ui.curve; if (!c) return; const dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth || 260, h = c.clientHeight || 44;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    x.strokeStyle = "rgba(255,255,255,.06)"; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < 4; i++) { x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); } x.stroke();
    x.strokeStyle = S.ero ? window.AF.acc() : "#6c6c75"; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48, e = S.ero0 + (S.ero1 - S.ero0) * Math.pow(a, S.curve), px = a * w, py = h - 4 - e * (h - 8); i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke(); x.fillStyle = "#9b9ba3"; x.font = "9.5px Manrope, sans-serif"; x.fillText("erosion", 5, 11); x.fillText("age →", w - 34, h - 5);
  }
  let dotAge = -1;
  function moveDot(age) {
    if (Math.abs(age - dotAge) < 1e-4 || !ui.curve) return; dotAge = age; const w = ui.curve.clientWidth || 260, h = ui.curve.clientHeight || 44;
    const e = S.ero0 + (S.ero1 - S.ero0) * Math.pow(Math.max(0, Math.min(1, age)), S.curve);
    ui.dot.style.transform = `translate(${(age * w).toFixed(1)}px,${(h - 4 - e * (h - 8)).toFixed(1)}px)`;
  }
  function build() {
    if (built) return true;
    const pv = document.getElementById("pv"); if (!pv) return false;
    const view = pv.closest(".view"), vh = view && view.querySelector(".vh"), bgSel = document.getElementById("bg"); if (!vh) return false;
    built = true; ui.rows = []; ui.bgSel = bgSel; ui.view = view;
    const st = el("style"); st.textContent = css; document.head.appendChild(st);
    // Raw / Material toggle in the view header
    const seg = el("div", "mp-seg", { role: "group", "aria-label": "Preview look", "data-tip": "Raw: the texture exactly as exported. Material: the sheet as it would look on a Niagara sprite with a typical particle material (gradient map, erosion, emissive). Display only: never exported." });
    ui.segBtns = [["raw", "Raw"], ["material", "Material"]].map(([v, t]) => { const b = el("button", "", { type: "button", "aria-pressed": "false", text: t, "data-mode": v }); b.addEventListener("click", () => setMode(v)); seg.append(b); return b; });
    if (bgSel) vh.insertBefore(seg, bgSel); else vh.appendChild(seg);
    // the panel (third row of the view card)
    const panel = el("div", "mp-panel", { role: "region", "aria-label": "Material preview settings" }); ui.panel = panel;
    const head = el("div", "mp-head"); head.append(el("b", "", { text: "Material" }));
    const tabs = el("div", "mp-tabs", { role: "tablist" });
    ui.tabBtns = [["color", "Color", "Gradient map, tint, emissive and opacity."], ["look", "Look", "Blend mode, background, edge fade and the 3×3 sprite cluster."]]
      .map(([v, t, tip]) => { const b = el("button", "", { type: "button", role: "tab", text: t, "data-tab": v, "data-tip": tip }); b.addEventListener("click", () => { set("tab", v); }); tabs.append(b); return b; });
    const fold = el("button", "mp-fold", { type: "button", "aria-label": "Fold the material settings", "data-tip": "Fold / unfold the material settings (the preview gets more room)." });
    fold.innerHTML = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5 6 7.5 9 4.5"/></svg>';
    fold.addEventListener("click", () => set("open", !S.open));
    head.append(tabs, fold); panel.append(head);
    const body = el("div", "mp-body"); panel.append(body); ui.body = body;
    const chOpts = [["lum", "Luminance"], ["r", "R"], ["g", "G"], ["b", "B"], ["a", "A"]];
    // Color tab
    const pc = el("div", "mp-pane", { "data-pane": "color" }); pc.style.cssText = "display:grid;gap:7px";
    const mapRow = selectRow("mapCh", "Gradient", chOpts, "Which channel drives the gradient map. Luminance for a grayscale or colored sheet; pick R, G, B or A when the texture is channel-packed.", checkEl("map", "On", "Off: shows the texture's own colors instead of the gradient map."));
    ui.mapSel = mapRow._sel; pc.append(mapRow);
    const pr = el("div", "mp-presets"); ui.presetBtns = Object.entries(PRESETS).map(([k, p]) => { const b = el("button", "", { type: "button", text: p.label, "data-k": k, "aria-pressed": "false", "data-tip": p.label + " gradient. Replaces the current colors." });
      b.style.background = rampCss(p.ramp); b.addEventListener("click", () => { S.preset = k; set("ramp", p.ramp.map(s => s.slice()), true); paintRamp(true); paintPresets(); }); pr.append(b); return b; });
    pc.append(pr, buildRamp());
    const tint = el("input", "", { type: "color", "aria-label": "Particle color", "data-tip": "Particle Color tint (Niagara Color module / Particle Color node). White keeps the gradient as is." });
    tint.addEventListener("input", () => set("tint", tint.value, true)); ui.tint = tint;
    const em = rangeRow("emissive", "Emissive", 0, 20, 0.01, "HDR multiplier on the color (Emissive Color in Unreal). Above 1, the hot parts glow and roll off to white with the tonemap. 1.5 to 4 for fire."); em.lastChild.before(tint);
    em.style.gridTemplateColumns = "78px minmax(0,1fr) 26px 50px"; pc.append(em);
    pc.append(rangeRow("opacity", "Opacity", 0, 1, 0.01, "Opacity multiplier (the alpha of Particle Color). 1 = as the texture says."));
    const chk = el("div", "mp-checks"); pc.append(chk); chk.append(checkEl("tonemap", "Tonemap", "Soft highlights, like Unreal's filmic tonemapper: HDR emissive rolls off to white instead of clipping. Off: plain clamp."));
    // Erosion tab
    const pe = el("div", "mp-pane", { "data-pane": "erosion" }); pe.style.cssText = "display:grid;gap:7px";
    const eroRow = selectRow("eroCh", "Mask", [["auto", "Auto"], ["r", "R"], ["g", "G"], ["b", "B"], ["a", "A"], ["lum", "Luminance"]], "The channel that gets eroded: opacity = saturate((mask − erosion) / softness). Auto uses the luminance, so dim parts dissolve first. With a channel-packed texture, pick the channel that holds the erosion mask.", checkEl("ero", "On", "Off: no dissolve, the full shape is shown all life long."));
    ui.eroSel = eroRow._sel; pe.append(eroRow);
    pe.append(rangeRow("ero0", "Start", 0, 1, 0.01, "Erosion at the particle's birth (age 0). 0 = the full shape."));
    pe.append(rangeRow("ero1", "End", 0, 1, 0.01, "Erosion at the end of its life (age 1). 0.8 to 1 makes it vanish."));
    pe.append(rangeRow("soft", "Softness", 0.005, 1, 0.005, "Width of the dissolve edge. Small = sharp, stylized cut. 0.1 to 0.3 = soft smoke-like fade."));
    pe.append(rangeRow("curve", "Curve", 0.2, 5, 0.05, "Shape of the erosion over the life: 1 = linear, above 1 = holds the shape longer then dissolves fast (common for fire), below 1 = starts dissolving early."));
    const cw = el("div", "mp-curve", { "data-tip": "Erosion over the particle's life (left: birth, right: death). The green dot is the current age." });
    ui.curve = el("canvas"); ui.dot = el("div", "mp-dot"); cw.append(ui.curve, ui.dot); pe.append(cw);
    pe.append(selectRow("ageMode", "Age", [["play", "Follows the playback"], ["manual", "Manual"]], "Follows the playback: frame 1 = birth, last frame = death (the usual Sub UV setup, one flipbook per life). Manual: freeze the age with the slider below."));
    const ageRow = rangeRow("age", "Manual age", 0, 1, 0.01, "Particle age used in Manual mode (0 = birth, 1 = death)."); ui.ageRow = ageRow; pe.append(ageRow);
    const alRow = selectRow("alphaCh", "Alpha", [["auto", "Auto"], ["a", "A"], ["r", "R"], ["g", "G"], ["b", "B"], ["lum", "Luminance"], ["one", "None"]], "Base opacity of the sprite. Auto: A for Color + alpha sheets, the value itself for grayscale and on-black sheets.");
    ui.alSel = alRow._sel;
    // Look tab
    const pl = el("div", "mp-pane", { "data-pane": "look" }); pl.style.cssText = "display:grid;gap:7px";
    pl.append(selectRow("blend", "Blend", [["translucent", "Translucent"], ["additive", "Additive"]], "Translucent: color over the background by opacity. Additive: adds light, black disappears (best for fire, sparks, magic; Unreal's Additive ignores Opacity, so it is multiplied into the color)."));
    pl.append(selectRow("bg", "Background", [["dark", "Dark gray"], ["black", "Black"], ["checker", "Checker"], ["sky", "Sky"]], "What is behind the particle. Display only."));
    pl.append(rangeRow("edge", "Edge fade", 0, 0.5, 0.005, "Fades the sprite near its borders, a stand-in for soft particles / Depth Fade. 0 = off, 0.1 = gentle."));
    pl.append(selectRow("count", "Sprites", [["1", "1 sprite"], ["9", "3×3 cluster"]], "3×3 cluster: nine sprites at random sizes, rotations and frame offsets, like a quick Niagara sprite emitter.", null));
    pl.append(rangeRow("seed", "Seed", 1, 99, 1, "Changes the random layout of the cluster."));
    ui.seedRow = pl.lastChild;
    pl.append(alRow);   // base opacity channel (was in the old Erosion tab)
    pl.append(el("div", "mp-note", { text: "Erosion: add an Erosion node in the graph to preview how the material dissolves in Unreal." }));
    ui.panes = [pc, pl]; body.append(pc, pl);
    view.appendChild(panel);
    refreshUI(); return true;
  }
  function refreshUI() {
    if (!built) return;
    const mat = S.mode === "material";
    ui.segBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === S.mode)));
    if (ui.bgSel) ui.bgSel.hidden = mat;   // Material has its own background
    ui.panel.hidden = !mat; ui.panel.classList.toggle("shut", !S.open); ui.view.classList.toggle("mp-on", mat);
    ui.panel.querySelector(".mp-fold").setAttribute("aria-expanded", String(S.open));
    ui.tabBtns.forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === S.tab)));
    ui.panes.forEach(p => { p.hidden = p.dataset.pane !== S.tab; });
    ui.rows.forEach(r => r._show && r._show());
    ui.tint.value = S.tint; ui.ageRow.hidden = S.ageMode !== "manual"; ui.seedRow.hidden = S.count !== 9;
    if (mat) refreshChannelLabels();
    paintRamp(true); paintPresets();
    if (mat && S.tab === "erosion") requestAnimationFrame(() => { drawCurve(); dotAge = -1; });
  }
  function setMode(m) { set("mode", m === "material" ? "material" : "raw"); }
  PV.matprev = {
    get state() { return JSON.parse(JSON.stringify(S)); }, set(k, v) { set(k, v); }, setMode, presets: PRESETS, get stats() { return Object.assign({}, G.stats); },
    reset() { const m = S.mode; S = clean(null); S.mode = m; rev++; rampRev++; save(); refreshUI(); }
  };
  const boot = () => { if (!build()) return setTimeout(boot, 60); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
