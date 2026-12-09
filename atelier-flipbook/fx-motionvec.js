/* Atelier Flipbook · fx-motionvec.js — flipbook motion vectors. Owner: motionvec.
 * For every frame N, a second sheet stores per pixel where it moves in frame N+1: R = U offset, G = V offset (V down,
 * like Unreal UVs and image rows), 0.5 = still, linear bytes. Offset in frame UV = (RG * 2 - 1) * Strength.
 * - Generation: GPU pyramidal Lucas-Kanade (coarse to fine, confidence-weighted smoothing), in its own WebGL2 context,
 *   only on demand (button, preview toggle, export): never per frame while editing.
 * - Preview: "MV blend preview" plays the sheet slowly, plain frame blend vs motion-vector blend, with the exact
 *   material math (two distorted samples + lerp by the frame fraction). "MV" in the sheet view shows the MV sheet.
 * - Export: an entry of AF.exportExtras (T_<Name>_MV.png, exact bytes through our own PNG encoder, + the material setup .txt).
 * API: AF.motionvec = { mount(app), generate(), info(), settings(), exportExtra, _debug }
 * AF.flipbookPresets.smokePuffMV: "Smoke puff 4×4 + motion vectors". */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  let app = null;

  /* ======================= settings (kept in the project: P.motionvec) ======================= */
  const DEF = { maxMotion: 0.15, smooth: 0.7, quality: "med", auto: true, pfps: 6 };
  const QUAL = { fast: { a: 32, it: 2, R: 2 }, med: { a: 64, it: 3, R: 2 }, high: { a: 128, it: 3, R: 2 } };   // a = analysis size of one frame (the result is upsampled smoothly)
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function settings() {
    const P = app && app.P; if (!P) return Object.assign({}, DEF);
    let s = P.motionvec; if (!s || typeof s !== "object" || Array.isArray(s)) s = P.motionvec = {};
    const num = (k, a, b) => { s[k] = Number.isFinite(+s[k]) ? clamp(+s[k], a, b) : DEF[k]; };
    num("maxMotion", 0.02, 0.5); num("smooth", 0, 1); num("pfps", 1, 30);
    if (!QUAL[s.quality]) s.quality = DEF.quality; s.auto = s.auto !== false;
    return s;
  }

  /* ======================= tiny helpers: PNG (exact bytes), zip ======================= */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function pngChunk(type, data) { const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i); out.set(data, 8); dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length))); return out; }
  /* rgba: top row first, 8-bit RGBA, written as is (filter 0, zlib via CompressionStream): no canvas, no premultiplication */
  async function encodePNG(w, h, rgba) {
    const stride = w * 4 + 1, raw = new Uint8Array(stride * h);
    for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * stride + 1);
    const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
    const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer); dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 6;
    return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk("IHDR", ihdr), pngChunk("IDAT", z), pngChunk("IEND", new Uint8Array(0))], { type: "image/png" });
  }
  /* store-only zip: files [{ name, data: Uint8Array }] (same shape as mesh-view's) */
  function zipStore(files) {
    const enc = new TextEncoder(), now = new Date(), parts = [], cen = [];
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = f.data, crc = crc32(data), lh = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      cen.push(new Uint8Array(ch.buffer), name); off += 30 + name.length + data.length;
    }
    const cenSize = cen.reduce((s, a) => s + a.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cenSize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  if (!AF.zipStore) AF.zipStore = zipStore;   // generic: used by the export-extras hook when the export has several files

  /* ======================= GPU: own WebGL2 context ======================= */
  const VS = `#version 300 es
in vec2 aPos; void main(){ gl_Position=vec4(aPos,0.,1.); }`;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o; uniform ivec2 uGrid; uniform int uS;
`;
  /* Every intermediate texture is a sheet at analysis size; framebuffer row y = image row y (top first), so +y = down = +V. */
  const FS = {
    prep: HEAD + `uniform sampler2D uSrc;
void main(){ vec4 c=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); float l=dot(c.rgb,vec3(.299,.587,.114));
  o=vec4(c.a*(.35+.65*l), c.a, 0., 1.); }`,   // intensity = premultiplied luminance + alpha (smoke: the alpha carries the shape)
    down: HEAD + `uniform sampler2D uSrc;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2;
  o=.25*(texelFetch(uSrc,p,0)+texelFetch(uSrc,p+ivec2(1,0),0)+texelFetch(uSrc,p+ivec2(0,1),0)+texelFetch(uSrc,p+ivec2(1,1),0)); }`,
    grad: HEAD + `uniform sampler2D uI;
float I(ivec2 q, ivec2 org){ return texelFetch(uI, clamp(q, org, org+ivec2(uS-1)), 0).r; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), org=(p/uS)*uS;
  float a=I(p+ivec2(-1,-1),org), b=I(p+ivec2(0,-1),org), c=I(p+ivec2(1,-1),org), d=I(p+ivec2(-1,0),org), e=I(p,org), f=I(p+ivec2(1,0),org),
        g=I(p+ivec2(-1,1),org), h=I(p+ivec2(0,1),org), i=I(p+ivec2(1,1),org);
  o=vec4(e, (3.*(c-a)+10.*(f-d)+3.*(i-g))/32., (3.*(g-a)+10.*(h-b)+3.*(i-c))/32., texelFetch(uI,p,0).g); }`,   // Scharr gradient, clamped inside the frame
    lk: HEAD + `uniform sampler2D uG; uniform sampler2D uF; uniform sampler2D uC;
uniform int uInit; uniform int uCS; uniform int uN; uniform int uLoop; uniform float uMax; uniform int uR;
float sampB(ivec2 org, vec2 q){ q=clamp(q,vec2(0.),vec2(float(uS-1))); ivec2 i0=ivec2(floor(q)); vec2 f=q-vec2(i0); ivec2 i1=min(i0+1,ivec2(uS-1));
  return mix(mix(texelFetch(uG,org+i0,0).r, texelFetch(uG,org+ivec2(i1.x,i0.y),0).r, f.x), mix(texelFetch(uG,org+ivec2(i0.x,i1.y),0).r, texelFetch(uG,org+i1,0).r, f.x), f.y); }
vec2 coarse(ivec2 p){ ivec2 k=p/uS; ivec2 org=k*uCS; vec2 q=(vec2(p-k*uS)+.5)*float(uCS)/float(uS)-.5;
  q=clamp(q,vec2(0.),vec2(float(uCS-1))); ivec2 i0=ivec2(floor(q)); vec2 f=q-vec2(i0); ivec2 i1=min(i0+1,ivec2(uCS-1));
  return mix(mix(texelFetch(uC,org+i0,0).xy, texelFetch(uC,org+ivec2(i1.x,i0.y),0).xy, f.x), mix(texelFetch(uC,org+ivec2(i0.x,i1.y),0).xy, texelFetch(uC,org+i1,0).xy, f.x), f.y); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), k=p/uS; int idx=k.x+k.y*uGrid.x, nb=idx+1;
  if (idx>=uN) { o=vec4(0.); return; }
  if (nb>=uN) { if (uLoop==1) nb=0; else { o=vec4(0.); return; } }   // loop: the last frame moves toward the first
  ivec2 orgA=k*uS, orgB=ivec2(nb%uGrid.x, nb/uGrid.x)*uS, lp=p-orgA;
  vec2 d = uInit==1 ? coarse(p) : texelFetch(uF,p,0).xy; vec2 dp=d*float(uS);
  float gxx=0.,gxy=0.,gyy=0.,bx=0.,by=0.,ws=0.,sx=0.,sy=0.,stt=0.; float s2=.5*float(uR*uR)+.5;
  for(int j=-3;j<=3;j++){ if(abs(j)>uR) continue; for(int i=-3;i<=3;i++){ if(abs(i)>uR) continue;
    float w=exp(-float(i*i+j*j)/s2); ivec2 q=clamp(lp+ivec2(i,j),ivec2(0),ivec2(uS-1));
    vec4 A=texelFetch(uG,orgA+q,0); float it=sampB(orgB,vec2(q)+dp)-A.r;
    gxx+=w*A.g*A.g; gxy+=w*A.g*A.b; gyy+=w*A.b*A.b; bx+=w*A.g*it; by+=w*A.b*it; ws+=w; sx+=w*A.g; sy+=w*A.b; stt+=w*it; } }
  gxx/=ws; gxy/=ws; gyy/=ws; bx/=ws; by/=ws; sx/=ws; sy/=ws; stt/=ws;
  // brightness-robust LK: the window may also get brighter / darker (fades, evolving noise) -> centred (covariance) form
  gxx-=sx*sx; gxy-=sx*sy; gyy-=sy*sy; bx-=sx*stt; by-=sy*stt;
  float lam=2e-6+.02*(gxx+gyy), a11=gxx+lam, a22=gyy+lam, det=a11*a22-gxy*gxy;
  vec2 st = det>1e-14 ? -vec2(a22*bx-gxy*by, a11*by-gxy*bx)/det : vec2(0.);
  st=clamp(st,vec2(-float(uR)),vec2(float(uR)));
  d=clamp(d+st/float(uS),vec2(-uMax),vec2(uMax));
  o=vec4(d,(gxx*gyy-gxy*gxy)/(gxx+gyy+1e-9),1.); }`,
    bm: HEAD + `uniform sampler2D uG; uniform int uN; uniform int uLoop; uniform int uRs; uniform float uMax;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), k=p/uS; int idx=k.x+k.y*uGrid.x, nb=idx+1;
  if (idx>=uN) { o=vec4(0.); return; }
  if (nb>=uN) { if (uLoop==1) nb=0; else { o=vec4(0.); return; } }
  ivec2 orgA=k*uS, orgB=ivec2(nb%uGrid.x, nb/uGrid.x)*uS, lp=p-orgA, hi=ivec2(uS-1);
  float A[25]; float m=0., m2=0.;
  for(int j=0;j<5;j++) for(int i=0;i<5;i++){ float v=texelFetch(uG,orgA+clamp(lp+ivec2(i-2,j-2),ivec2(0),hi),0).r; A[j*5+i]=v; m+=v; m2+=v*v; }
  float best=1e30, e0=0.; ivec2 bd=ivec2(0);
  for(int dy=-8;dy<=8;dy++){ if(abs(dy)>uRs) continue; for(int dx=-8;dx<=8;dx++){ if(abs(dx)>uRs) continue;
    float e=1e-4*float(dx*dx+dy*dy)/float(uRs*uRs);   // ties (flat areas) prefer no motion
    for(int j=0;j<5;j++) for(int i=0;i<5;i++){ float b=texelFetch(uG,orgB+clamp(lp+ivec2(i-2+dx,j-2+dy),ivec2(0),hi),0).r-A[j*5+i]; e+=b*b; }
    if(dx==0&&dy==0) e0=e; if(e<best){ best=e; bd=ivec2(dx,dy); } } }
  if (best > .6*e0) bd=ivec2(0);   // keep a jump only when it matches clearly better than no motion (LK refines the small motions)
  m/=25.; float var=max(m2/25.-m*m,0.); if (var<5e-5) { bd=ivec2(0); var=0.; }   // too faint / flat to trust: no motion, filled by the neighbours
  o=vec4(clamp(vec2(bd)/float(uS),vec2(-uMax),vec2(uMax)), var, 1.); }`,
    smooth: HEAD + `uniform sampler2D uF; uniform sampler2D uA; uniform float uSig; uniform int uRad;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), org=(p/uS)*uS, lp=p-org; vec2 acc=vec2(0.); float ws=0., cs=0., gs=0.;
  for(int j=-6;j<=6;j++){ if(abs(j)>uRad) continue; for(int i=-6;i<=6;i++){ if(abs(i)>uRad) continue;
    ivec2 q=lp+ivec2(i,j); if(q.x<0||q.y<0||q.x>=uS||q.y>=uS) continue;
    vec4 f=texelFetch(uF,org+q,0); float g=exp(-float(i*i+j*j)/(2.*uSig*uSig)), w=g*f.z;
    acc+=w*f.xy; ws+=w; cs+=g*f.z; gs+=g; } }
  o=vec4(acc/(ws+1e-7*gs), cs/gs, texelFetch(uA,p,0).a); }`,   // + a weak "no motion" prior: far from any texture the motion fades to 0   // w = alpha of the frame (strength and arrows ignore the transparent parts)   // confidence-weighted: flat / empty areas take the motion of the textured areas around them
    enc: HEAD + `uniform sampler2D uF; uniform int uSO; uniform float uStr; uniform int uN; uniform int uLoop;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), k=p/uSO; int idx=k.x+k.y*uGrid.x;
  if (uLoop==0 && idx==uN-1 && uN>1) idx=uN-2;   // one-shot: the last frame has no next frame, it reuses the motion of the one before
  ivec2 org=ivec2(idx%uGrid.x, idx/uGrid.x)*uS; vec2 q=(vec2(p-k*uSO)+.5)*float(uS)/float(uSO)-.5;
  q=clamp(q,vec2(0.),vec2(float(uS-1))); ivec2 i0=ivec2(floor(q)); vec2 f=q-vec2(i0); ivec2 i1=min(i0+1,ivec2(uS-1));
  vec2 d=mix(mix(texelFetch(uF,org+i0,0).xy, texelFetch(uF,org+ivec2(i1.x,i0.y),0).xy, f.x), mix(texelFetch(uF,org+ivec2(i0.x,i1.y),0).xy, texelFetch(uF,org+i1,0).xy, f.x), f.y);
  vec2 n=clamp(d/uStr,-1.,1.); o=vec4(min(floor(128.+127.5*n),255.)/255., 0., 1.); }`,   // exact bytes: 0 -> 128, -1 -> 0, +1 -> 255
    /* the material math (see RECIPE_HLSL): two distorted samples + lerp by the frame fraction, in linear space */
    prev: `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D uCol; uniform sampler2D uMV; uniform vec2 uGridF; uniform float uN, uFrame, uLoop, uStr, uUseMV, uCk; uniform vec4 uRect; uniform int uBg;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  vec2 uv=(gl_FragCoord.xy-uRect.xy)/uRect.zw; uv.y=1.-uv.y;
  float fa=floor(uFrame), t=uFrame-fa, fb=uLoop>.5 ? mod(fa+1.,uN) : min(fa+1.,uN-1.); fa=mod(fa,uN);
  vec2 uvA=(vec2(mod(fa,uGridF.x),floor(fa/uGridF.x))+uv)/uGridF, uvB=(vec2(mod(fb,uGridF.x),floor(fb/uGridF.x))+uv)/uGridF;
  vec2 mA=(texture(uMV,uvA).rg*2.-1.)*uStr/uGridF*uUseMV, mB=(texture(uMV,uvB).rg*2.-1.)*uStr/uGridF*uUseMV;
  vec4 c=mix(texture(uCol,uvA-mA*t), texture(uCol,uvB+mB*(1.-t)), t);
  vec2 ck=floor((gl_FragCoord.xy-uRect.xy)/uCk);
  vec3 bg = uBg==1 ? vec3(0.) : uBg==2 ? lin(vec3(.337,.357,.42)) : (mod(ck.x+ck.y,2.)<1. ? lin(vec3(.094,.106,.145)) : lin(vec3(.149,.169,.227)));
  o=vec4(pow(c.rgb*c.a+bg*(1.-c.a), vec3(1./2.2)), 1.); }`
  };

  let G = null;   // { gl, canvas, progs, vao, float }
  function getGL() {
    if (G && !G.gl.isContextLost()) return G;
    const canvas = ui.pvCanvas || document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error("WebGL2 is not available.");
    const flt = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    if (!flt) throw new Error("this GPU cannot render to float textures (needed for the optical flow).");
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    G = { gl, canvas, progs: {}, vao };
    if (!canvas.__mvLost) { canvas.__mvLost = 1; canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); G = null; res = null; ui.update && ui.update(); }); }
    return G;
  }
  function prog(name) {
    const g = getGL(), gl = g.gl; let p = g.progs[name]; if (p) return p;
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("MV shader " + name + ": " + gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS[name])); gl.bindAttribLocation(pr, 0, "aPos"); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("MV link " + name + ": " + gl.getProgramInfoLog(pr));
    const locs = {}, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(pr, i); locs[u.name] = gl.getUniformLocation(pr, u.name); }
    return g.progs[name] = { p: pr, locs };
  }
  function texRT(w, h, fmt, linear) {
    const gl = G.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    const F = fmt === "f16" ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], null);
    const fl = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fl); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fl);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb, w, h };
  }
  function freeRT(r) { if (!r || !G) return; G.gl.deleteTexture(r.t); if (r.fb) G.gl.deleteFramebuffer(r.fb); }
  function uploadTex(src, srgb) {
    const gl = G.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, srgb ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, srgb ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function pass(name, rt, tex, uni) {
    const gl = G.gl, pr = prog(name); gl.useProgram(pr.p); gl.bindVertexArray(G.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.viewport(0, 0, rt.w, rt.h); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    let u = 0; for (const k in tex) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, tex[k]); if (pr.locs[k]) gl.uniform1i(pr.locs[k], u); u++; }
    for (const k in uni) { const l = pr.locs[k]; if (!l) continue; const v = uni[k];
      if (Array.isArray(v)) (v.int ? gl.uniform2i : gl.uniform2f).call(gl, l, v[0], v[1]); else if (k === "uMax" || k === "uStr" || k === "uSig") gl.uniform1f(l, v); else gl.uniform1i(l, v); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const ivec = (a, b) => { const v = [a, b]; v.int = true; return v; };
  async function gpuWait() {
    const gl = G.gl, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    try { while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) { if (gl.isContextLost()) throw new Error("the GPU context was lost."); await new Promise(r => setTimeout(r, 4)); } }
    finally { gl.deleteSync(f); }
  }

  /* ======================= optical flow ======================= */
  /* src: canvas / ImageBitmap of the color sheet (cols*cell × rows*cell). Returns the encoded MV sheet at outCell. */
  async function compute(src, o) {
    const t0 = performance.now(); getGL(); const gl = G.gl;
    const q = QUAL[o.quality] || QUAL.med, cols = o.cols, rows = o.rows, n = o.frames || cols * rows, loop = o.loop ? 1 : 0;
    let a = Math.min(q.a, o.cell); while (a > 16 && (cols * a > 2048 || rows * a > 2048)) a >>= 1;   // analysis size of one frame
    let levels = 1; while ((a >> levels) >= 16 && levels < 6) levels++;   // pyramid down to 16 px per frame
    const owned = [];
    let srcA = src;
    if (o.cell !== a || src.width !== cols * a) { srcA = await createImageBitmap(src, { resizeWidth: cols * a, resizeHeight: rows * a, resizeQuality: "medium", premultiplyAlpha: "none", colorSpaceConversion: "none" }); owned.push(srcA); }
    const rts = [], keep = x => (rts.push(x), x);
    try {
      const srcT = uploadTex(srcA, false);
      const L = []; for (let l = 0; l < levels; l++) { const s = a >> l, w = cols * s, h = rows * s; L.push({ s, I: keep(texRT(w, h, "f16")), Gd: keep(texRT(w, h, "f16")), F0: keep(texRT(w, h, "f16")), F1: keep(texRT(w, h, "f16")) }); }
      const grid = ivec(cols, rows);
      pass("prep", L[0].I, { uSrc: srcT }, {});
      gl.deleteTexture(srcT);
      for (let l = 1; l < levels; l++) pass("down", L[l].I, { uSrc: L[l - 1].I.t }, {});
      for (let l = 0; l < levels; l++) pass("grad", L[l].Gd, { uI: L[l].I.t }, { uGrid: grid, uS: L[l].s });
      let prevF = null, prevS = 0;
      const lkU = V => ({ uGrid: grid, uS: V.s, uCS: prevS || V.s, uN: n, uLoop: loop, uMax: o.maxMotion, uR: q.R });
      for (let l = levels - 1; l >= 0; l--) {
        const V = L[l], bufs = [V.F0, V.F1]; let latest = null, w = 0;
        if (!prevF) {   // coarsest level (16 px per frame): exhaustive block matching, so big jumps and small blobs are found
          pass("bm", bufs[0], { uG: V.Gd.t }, { uGrid: grid, uS: V.s, uN: n, uLoop: loop, uMax: o.maxMotion, uRs: Math.min(8, Math.ceil(o.maxMotion * V.s)) });
          pass("smooth", bufs[1], { uF: bufs[0].t, uA: V.Gd.t }, { uGrid: grid, uS: V.s, uSig: 1, uRad: 2 }); latest = bufs[1];
        }
        for (let k = 0; k < q.it; k++) {   // Lucas-Kanade refinement (the first pass of a finer level starts from the coarser result)
          const dst = bufs[w], init = !latest;
          pass("lk", dst, { uG: V.Gd.t, uF: (latest || prevF).t, uC: (prevF || latest).t }, Object.assign(lkU(V), { uInit: init ? 1 : 0 }));
          latest = dst; w ^= 1;
        }
        // smoothing: heavy on the 64 px level (an evolving texture makes the raw flow noisy; measured: a calm field blends much better), light elsewhere
        const heavy = V.s === Math.min(a, 64), sig = V.s > 64 ? 1 + o.smooth * 5 : 1 + o.smooth * 7, np = heavy ? 1 + Math.round(o.smooth * 6) : V.s > 64 ? 1 + Math.round(o.smooth * 3) : 1;
        for (let k = 0; k < np; k++) { const dst = bufs[w]; pass("smooth", dst, { uF: latest.t, uA: V.Gd.t }, { uGrid: grid, uS: V.s, uSig: sig, uRad: Math.min(6, Math.ceil(2 * sig)) }); latest = dst; w ^= 1; }
        prevF = latest; prevS = V.s;
      }
      // read back the level-0 flow (cell UV) for the strength, the arrows and the tests
      const Wa = cols * a, Ha = rows * a, flow = new Float32Array(Wa * Ha * 4);
      await gpuWait();
      gl.bindFramebuffer(gl.FRAMEBUFFER, prevF.fb); gl.readPixels(0, 0, Wa, Ha, gl.RGBA, gl.FLOAT, flow);
      let strength = o.maxMotion;
      if (o.auto) {   // 99.9th percentile of the moving, visible pixels, rounded up to 0.005
        const B = 1000, hist = new Uint32Array(B + 1); let cnt = 0;
        for (let y = 0; y < Ha; y++) { const fy = Math.floor(y / a); for (let x = 0; x < Wa; x++) {
          const fi = Math.floor(x / a) + fy * cols; if (fi >= n || (!loop && fi === n - 1)) continue;
          const i = (y * Wa + x) * 4, m = Math.max(Math.abs(flow[i]), Math.abs(flow[i + 1])); if (m < 1e-4 || flow[i + 3] < 0.08) continue;   // visible pixels only
          hist[Math.min(B, Math.floor(m / o.maxMotion * B))]++; cnt++; } }
        let acc = 0, lim = cnt * 0.999, pk = 0; for (let b = 0; b <= B; b++) { acc += hist[b]; if (acc >= lim) { pk = (b + 1) / B * o.maxMotion; break; } }
        strength = clamp(Math.ceil(pk * 200) / 200, 0.01, o.maxMotion);
      }
      strength = +strength.toFixed(3);
      const oc = o.outCell || o.cell, W = cols * oc, H = rows * oc;
      const out = texRT(W, H, "u8", true);
      pass("enc", out, { uF: prevF.t }, { uGrid: grid, uS: a, uSO: oc, uStr: strength, uN: n, uLoop: loop });
      await gpuWait();
      const bytes = new Uint8Array(W * H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      let mvTex = null; if (o.keepTex) { mvTex = out.t; gl.deleteFramebuffer(out.fb); } else freeRT(out);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { bytes, W, H, cols, rows, cell: oc, frames: n, loop: !!loop, strength, flow, a, mvTex, ms: Math.round(performance.now() - t0) };
    } finally { rts.forEach(freeRT); owned.forEach(b => b.close && b.close()); }
  }

  /* ======================= generation for the live sheet ======================= */
  let res = null, busy = null, lastExport = null;   // res: last generation for the preview / sheet view
  const sheetCurrent = () => { const s = app.getTextureSheet(); return String(s.version).split("|")[0] === String(app.version) && s.canvas.width === s.cols * app.P.cell; };
  async function waitSheet(ms) { const t = performance.now(); while (!sheetCurrent()) { if (performance.now() - t > ms) throw new Error("the flipbook is still rendering, try again in a moment."); await new Promise(r => setTimeout(r, 50)); } }
  function sig() { const P = app.P, s = settings(); return [P.cols, P.rows, P.cell, P.mode, s.maxMotion, s.smooth, s.quality, s.auto].join("|"); }
  async function generate() {
    if (busy) return busy;
    busy = (async () => {
      const P = app.P; if (P.kind === "mesh" || P.output === "image") throw new Error("motion vectors are for flipbooks (Flipbook tab).");
      ui.setBusy(true);
      await waitSheet(20000);
      const sh = app.getTextureSheet(), s = settings(), ver = app.version, sg = sig();
      getGL();
      const bmp = await createImageBitmap(sh.canvas, { premultiplyAlpha: "none", colorSpaceConversion: "none" });   // snapshot: the preview keeps this exact sheet
      let r;
      try {
        r = await compute(bmp, { cols: sh.cols, rows: sh.rows, frames: sh.frames, cell: P.cell, outCell: P.cell, loop: P.mode === "loop", maxMotion: s.maxMotion, smooth: s.smooth, quality: s.quality, auto: s.auto, keepTex: true });
        const colTex = uploadTex(bmp, true);
        if (res) { G.gl.deleteTexture(res.mvTex); G.gl.deleteTexture(res.colTex); }
        r.colTex = colTex; r.ver = ver; r.sig = sg; r.name = P.name; r.fps = P.fps; r.t = performance.now();
        r.img = document.createElement("canvas"); r.img.width = r.W; r.img.height = r.H;
        r.img.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(r.bytes.buffer.slice(0)), r.W, r.H), 0, 0);   // alpha is 255 everywhere: no premultiplication loss
        res = r;
      } finally { bmp.close(); }
      return res;
    })();
    try { return await busy; }
    finally { busy = null; ui.setBusy(false); ui.update(); ui.drawSheet(true); }
  }
  const upToDate = () => !!res && res.ver === app.version && res.sig === sig();

  /* ======================= material recipe ======================= */
  const HLSL = [
    "float N = Cols * Rows;",
    "float F = Phase * (Loop > 0.5 ? N : N - 1);      // frame position (Phase 0..1 over the animation)",
    "float FA = floor(F); float T = F - FA;",
    "float FB = Loop > 0.5 ? fmod(FA + 1, N) : min(FA + 1, N - 1);",
    "FA = fmod(FA, N);",
    "float2 Grid = float2(Cols, Rows);",
    "float2 UVA = (float2(fmod(FA, Cols), floor(FA / Cols)) + UV) / Grid;",
    "float2 UVB = (float2(fmod(FB, Cols), floor(FB / Cols)) + UV) / Grid;",
    "float2 MA = (Texture2DSample(MV, MVSampler, UVA).rg * 2 - 1) * Strength / Grid;",
    "float2 MB = (Texture2DSample(MV, MVSampler, UVB).rg * 2 - 1) * Strength / Grid;",
    "float4 CA = Texture2DSample(Color, ColorSampler, UVA - MA * T);",
    "float4 CB = Texture2DSample(Color, ColorSampler, UVB + MB * (1 - T));",
    "return lerp(CA, CB, T);"
  ];
  function recipe(strength, cols, rows, loop, base) {
    const st = strength == null ? "(generate first)" : String(strength);
    return [
      `Motion vector flipbook · Unreal Engine 5 material setup${base ? " · " + base : ""}`,
      `Motion Vector Strength = ${st}  (offset in UV of ONE frame = (RG × 2 − 1) × Strength)`,
      `Encoding: R = U offset (+ = right), G = V offset (+ = down, like Unreal's V and image rows), 0.5 (byte 128) = no motion, linear bytes (no sRGB). B = 0, A = 255 (unused).`,
      `1. Color sheet${base ? " " + base : ""}: import with the default settings (sRGB on).`,
      `2. MV sheet${base ? " " + base + "_MV" : ""}: sRGB OFF. Compression Settings = VectorDisplacementmap (RGBA8) (exact 8-bit; Masks (no sRGB) also works, a little blurrier). LOD Group (Texture Group) = Effects.`,
      `3. Material: Blend Mode = Translucent (or Additive), Shading Model = Unlit.`,
      `4. Add a Custom node: Output Type = CMOT Float 4. Inputs (in this order is fine): UV (TexCoord[0]), Phase, Cols, Rows, Strength, Loop, Color (Texture Object of the color sheet), MV (Texture Object of the MV sheet). Paste the code below.`,
      `5. Constants: Cols = ${cols || "?"}, Rows = ${rows || "?"}, Strength = ${st}, Loop = ${loop ? "1 (loop)" : "0 (one-shot)"}.`,
      `6. Phase (0 → 1 over the whole animation): on a Niagara sprite, the Particle Relative Time node (= the particle's normalized age, to verify for your renderer binding). For a looping effect on a mesh: Frac(Time × FPS / ${cols && rows ? cols * rows : "frames"}).`,
      `7. Custom node RGB → Emissive Color, A → Opacity. Do not also tick Sub UV blending: this node already blends the two frames.`,
      `Custom node code (HLSL):`,
      ...HLSL.map(l => "    " + l),
      `How it works: frame N is pushed forward along its vectors by −mv·t, frame N+1 is pulled back by +mv·(1−t), then both are lerped by t (the frame fraction). The fade alone ghosts; the push makes the smoke actually move between frames.`,
      `Engine alternative: the Material Function Flipbook_MotionVectors that ships with the engine (to verify: exact pin names and the unit of its strength input in your version). Its MV bias/scale must be −0.5 / 2 (ConstantBiasScale). Users report it misbehaves on non-square grids (e.g. 4 × 2): prefer the Custom node above for those.`,
      `SideFX Labs (to verify): the Labs Motion Vectors / Flipbook Textures tools use the same RG, 0.5-neutral layout; their "raw multiplier" plays the role of Strength.`
    ];
  }
  function info() {
    const P = app ? app.P : {}, r = lastExport && (!res || lastExport.t > res.t) ? lastExport : res;
    const strength = r ? r.strength : null, base = app ? app.fileBase() : "";
    return { strength, encoding: { r: "U offset (+ right)", g: "V offset (+ down, Unreal V)", neutral: 0.5, neutralByte: 128, decode: "(rg * 2 - 1) * strength", unit: "UV of one frame", srgb: false, b: 0, a: 255, file: base + "_MV.png" },
      generated: !!r, upToDate: upToDate(), cols: r ? r.cols : P.cols, rows: r ? r.rows : P.rows, loop: r ? r.loop : P.mode === "loop",
      materialRecipe: recipe(strength, r ? r.cols : P.cols, r ? r.rows : P.rows, r ? r.loop : P.mode === "loop", base) };
  }

  /* ======================= export extra ======================= */
  const exportExtra = {
    id: "motionvec", label: "Motion vector sheet (_MV)",
    tip: "Also export the motion vector sheet (same layout, file name ending in _MV) and a .txt with the exact Unreal material setup and its Strength. It lets Unreal slide each frame toward the next one, so a 4 × 4 plays as smoothly as an 8 × 8. Everything goes into one .zip.",
    when: c => { const P = (c && c.P) || (c && c.nodes ? c : AF.app.P); return P.kind !== "mesh" && P.output !== "image"; },   // works with the ctx of the export dialog or with P
    checked: () => !!res, on: () => !!res,   // on by default once generated
    async files(ctx) {
      const s = settings();
      const bmp = await createImageBitmap(ctx.blob || ctx.png, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      let r; try { r = await compute(bmp, { cols: ctx.cols, rows: ctx.rows, frames: ctx.frames, cell: ctx.cell, outCell: ctx.cell, loop: ctx.loop, maxMotion: s.maxMotion, smooth: s.smooth, quality: s.quality, auto: s.auto }); }
      finally { bmp.close(); }
      lastExport = { strength: r.strength, cols: r.cols, rows: r.rows, loop: r.loop, t: performance.now(), ms: r.ms, cell: r.cell };
      const base = ctx.base || app.fileBase(), png = await encodePNG(r.W, r.H, r.bytes);
      const txt = recipe(r.strength, r.cols, r.rows, r.loop, base).join("\n") + "\n";
      ui.update();
      const mvName = (ctx.name || base) + "_MV";   // same name as the color sheet + _MV (matches the recipe)
      return [{ name: mvName + ".png", blob: png, ue: { kind: "mv" } }, { name: mvName + "_material.txt", blob: new Blob([txt], { type: "text/plain" }) }];
    }
  };
  (AF.exportExtras = AF.exportExtras || []).push(exportExtra);

  /* ======================= UI ======================= */
  const CSS = `
.mv-host { position: relative; }
.mvpill { cursor: pointer; border: 1px solid transparent; font-family: var(--ui) !important; font-weight: 800; flex: none; }
.mvpill:hover { border-color: var(--accent-line); }
.mvpill.on { background: var(--accent-soft) !important; color: var(--accent) !important; border-color: var(--accent-line); }
.mvpanel { position: fixed; z-index: 55; width: min(330px, calc(100vw - 20px)); overflow: auto; padding: 12px 12px 10px; display: grid; gap: 8px; background: var(--panel); border: 1px solid var(--line-2); border-radius: var(--r-lg); box-shadow: 0 18px 40px -16px rgba(0,0,0,.9); }
.mvpanel .ttl { display: flex; align-items: center; gap: 8px; } .mvpanel .ttl b { font-size: 13px; } .mvpanel .ttl .x { margin-left: auto; }
.mvpanel .row { grid-template-columns: 92px minmax(0,1fr) 52px; }
.mvpanel .row.wide { grid-template-columns: 92px minmax(0,1fr); }
.mvpanel .row input[type=number] { width: 52px; }
.mvpanel .acts { display: flex; gap: 6px; flex-wrap: wrap; }
.mvpanel .st { font-size: 11.5px; color: var(--muted); background: var(--panel-2); border-radius: var(--r-sm); padding: 6px 9px; line-height: 1.5; }
.mvpanel .st b { color: var(--fg); } .mvpanel .st .warn { color: #f2b35a; } .mvpanel .st .ok { color: var(--mint); }
.mvpanel details summary { cursor: pointer; color: var(--muted); font-size: 12px; }
.mvpanel details p { margin: 6px 0 0; }
.mvov { position: absolute; inset: 0; pointer-events: none; }
.mvov canvas { position: absolute; left: 0; top: 0; }
.mvlab { position: absolute; font-size: 11px; font-weight: 800; color: var(--fg); background: rgba(22,25,34,.86); border: 1px solid var(--line-2); border-radius: 999px; padding: 2px 9px; white-space: nowrap; transform: translateX(-50%); }
.mvlab.mv { color: var(--mint); border-color: rgba(95,224,196,.45); }
.mvbar { position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); font-family: var(--mono); font-size: 11px; color: var(--muted); background: rgba(22,25,34,.86); border-radius: 999px; padding: 2px 10px; white-space: nowrap; pointer-events: auto; }
.mvbar button { font: inherit; color: var(--accent); background: none; border: 0; padding: 0 0 0 6px; cursor: pointer; font-weight: 700; }
.mvbusy { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--accent-soft); border-top-color: var(--accent); animation: mvspin .8s linear infinite; display: none; }
.mvbusy.on { display: inline-block; }
@keyframes mvspin { to { transform: rotate(360deg); } }
.mvsheetbadge { position: absolute; right: 8px; top: 6px; font-size: 10.5px; font-weight: 700; color: #062a22; background: var(--mint); border-radius: 999px; padding: 1px 8px; }
.mvsheetbadge.stale { background: #f2b35a; color: #2a1a02; }
.mvlegend { position: absolute; left: 8px; bottom: 6px; font-size: 10.5px; color: var(--fg); background: rgba(22,25,34,.86); border-radius: 999px; padding: 1px 8px; }
`;
  const TIPS = {
    btn: "Motion vectors: Unreal slides each frame toward the next one while it cross-fades, so a small flipbook (4 × 4) plays as smoothly as a big one. Click for the settings, the generation and the side-by-side preview.",
    maxMotion: "The farthest a pixel can travel from one frame to the next, as a part of one frame's width (0.15 = 15 %). Motion beyond it is clipped. 0.1 to 0.2 for smoke, up to 0.4 for fast explosions.",
    smooth: "Blurs the motion field so it stays calm: smoke whose texture churns gives noisy raw motion. 0.7 to 1 for smoke and explosions (measured best), lower for crisp shapes that move as one piece.",
    quality: "How finely the motion is measured (64 px per frame for Balanced). Balanced suits smoke and fire; High follows smaller details but is slower and noisier; Fast is for quick tests.",
    auto: "On: the Strength is fitted to the fastest motion found, for the best precision in the 8-bit texture. Off: Strength = Max motion. Either way, type the Strength shown below into the material.",
    gen: "Measures the motion between each frame and the next (the last one wraps to the first in Loop mode). Done once, on demand: editing the graph never recomputes it.",
    prev: "Plays the flipbook slowly, side by side: left, plain frame blending (ghosting); right, motion-vector blending (the smoke really moves). Same math as the Unreal material.",
    pfps: "Playback speed of the blend preview, in frames of the sheet per second. Low values (4 to 8) show the in-between frames, where motion vectors make the difference.",
    sheet: "Shows the motion vector sheet instead of the color sheet: red = moves right, green = moves down, gray-olive (0.5, 0.5) = still. Arrows (on the visible parts) show the motion, 2× exaggerated.",
    copy: "Copies the exact Unreal material setup (texture settings, Custom node code and the Strength value) to the clipboard.",
    status: "Motion Vector Strength: the number the material needs. It is saved in the export (.txt in the .zip)."
  };
  const ui = { pvCanvas: null, update() {}, setBusy() {}, drawSheet() {} };
  let previewOn = false, sheetOn = false, panel = null, rafOn = false;

  function mount(a) {
    app = a; settings();
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    const pv = document.getElementById("pv"), sh = document.getElementById("sh");
    if (!pv || !sh) return;
    const pvView = pv.closest(".view"), pvStage = pv.parentElement, shStage = sh.parentElement;
    pvView.classList.add("mv-host"); pvStage.style.position = "relative"; shStage.style.position = "relative";
    // header button
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "pill mvpill"; btn.id = "mvBtn"; btn.textContent = "MV"; btn.dataset.tip = TIPS.btn; btn.setAttribute("aria-label", "Motion vectors");
    const head = pvView.querySelector(".vh"), spacer = head.querySelector(".spacer"); head.insertBefore(btn, spacer);
    btn.onclick = e => { e.stopPropagation(); togglePanel(); };
    // sheet header toggle
    const shHead = sh.closest(".view").querySelector(".vh"), lab = document.createElement("label"); lab.className = "check"; lab.id = "mvSheetToggle"; lab.dataset.tip = TIPS.sheet;
    lab.innerHTML = `<input type="checkbox" id="mvSheet"> MV`; shHead.insertBefore(lab, shHead.querySelector("#gridToggle") || null);
    lab.querySelector("input").onchange = e => setSheet(e.target.checked);
    // overlays
    const pov = document.createElement("div"); pov.className = "mvov"; pov.hidden = true;
    const pc = document.createElement("canvas"); pov.appendChild(pc);
    const l1 = document.createElement("span"); l1.className = "mvlab"; l1.textContent = "Frame blend";
    const l2 = document.createElement("span"); l2.className = "mvlab mv"; l2.textContent = "Motion vectors";
    const bar = document.createElement("span"); bar.className = "mvbar";
    pov.append(l1, l2, bar); pvStage.appendChild(pov); ui.pvCanvas = pc;
    const sov = document.createElement("div"); sov.className = "mvov"; sov.hidden = true;
    const sc = document.createElement("canvas"), sctx = sc.getContext("2d"), badge = document.createElement("span"), legend = document.createElement("span");
    badge.className = "mvsheetbadge"; legend.className = "mvlegend"; legend.textContent = "R → right · G ↓ down · 0.5 still";
    sov.append(sc, badge, legend); shStage.appendChild(sov);
    Object.assign(ui, { pv, sh, pvStage, shStage, pov, pc, l1, l2, bar, sov, sc, sctx, badge, btn });
    bar.addEventListener("click", e => { if (e.target.closest("button")) runGenerate(); });
    ui.update = updateUI; ui.setBusy = b => { if (panel) panel.querySelector(".mvbusy").classList.toggle("on", b); const g = panel && panel.querySelector("#mvGen"); if (g) { g.disabled = b; g.textContent = b ? "Generating…" : res ? "Generate again" : "Generate motion vectors"; } };
    ui.drawSheet = drawSheet;
    new ResizeObserver(() => { drawSheet(true); }).observe(shStage);
    new ResizeObserver(() => { drawSheet(true); }).observe(sh);
    document.addEventListener("pointerdown", e => { if (panel && !panel.contains(e.target) && e.target !== btn) closePanel(); }, true);
    window.addEventListener("keydown", e => { if (e.key === "Escape" && panel) { closePanel(); } });
    // hide everything when leaving the Flipbook tab
    setInterval(() => { const P = app.P, ok = P.kind !== "mesh" && P.output !== "image"; btn.hidden = !ok; lab.hidden = !ok; if (!ok) { if (previewOn) setPreview(false); if (sheetOn) setSheet(false); if (panel) closePanel(); } else if (sheetOn) drawSheet(false); }, 400);
  }

  function rowRange(id, label, min, max, step, val, tip) {
    return `<div class="row" data-tip="${tip}"><label for="${id}">${label}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" style="--p:${((val - min) / (max - min) * 100).toFixed(1)}%"><input type="number" id="${id}N" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}"></div>`;
  }
  function placePanel() {   // fixed, under the MV button, inside the window
    if (!panel) return; const r = ui.btn.getBoundingClientRect(), v = ui.pvStage.closest(".view").getBoundingClientRect(), w = panel.offsetWidth;
    if (v.left - w - 12 >= 10) { panel.style.left = (v.left - w - 12) + "px"; panel.style.top = v.top + "px"; panel.style.maxHeight = (innerHeight - v.top - 16) + "px"; return; }   // beside the result view: the preview stays visible
    panel.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.right - w + 40)) + "px"; panel.style.top = (r.bottom + 8) + "px";
    panel.style.maxHeight = Math.max(200, innerHeight - r.bottom - 20) + "px";
  }
  window.addEventListener("resize", () => placePanel());
  function togglePanel() { if (panel) closePanel(); else openPanel(); }
  function closePanel() { if (panel) { panel.remove(); panel = null; } ui.btn.classList.toggle("on", previewOn); }
  function openPanel() {
    const s = settings();
    panel = document.createElement("div"); panel.className = "mvpanel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Motion vectors");
    panel.innerHTML = `<div class="ttl"><b>Motion vectors</b><span class="mvbusy"></span><button class="btn icon x" id="mvClose" aria-label="Close" data-tip="Close (Esc).">×</button></div>
      <div class="hint">For each frame, a second sheet stores where every pixel goes in the next frame. In Unreal the material slides frame N toward N+1 while it fades, so <b>4 × 4 frames look as smooth as 8 × 8</b>. The standard trick for smoke and explosions in Niagara.</div>
      ${rowRange("mvMax", "Max motion", 0.02, 0.5, 0.01, s.maxMotion, TIPS.maxMotion)}
      ${rowRange("mvSmooth", "Smoothing", 0, 1, 0.05, s.smooth, TIPS.smooth)}
      <div class="row wide" data-tip="${TIPS.quality}"><label for="mvQ">Quality</label><select id="mvQ"><option value="fast">Fast</option><option value="med">Balanced</option><option value="high">High</option></select></div>
      <label class="check" data-tip="${TIPS.auto}"><input type="checkbox" id="mvAuto"${s.auto ? " checked" : ""}> Fit Strength to the motion</label>
      <div class="acts"><button class="btn primary" id="mvGen" data-tip="${TIPS.gen}">${res ? "Generate again" : "Generate motion vectors"}</button><button class="btn" id="mvCopy" data-tip="${TIPS.copy}">Copy material setup</button></div>
      <div class="st" id="mvSt" data-tip="${TIPS.status}"></div>
      <label class="check" data-tip="${TIPS.prev}"><input type="checkbox" id="mvPrev"${previewOn ? " checked" : ""}> MV blend preview</label>
      <div class="row" data-tip="${TIPS.pfps}"><label for="mvFps">Preview speed</label><input type="range" id="mvFps" min="1" max="30" step="1" value="${s.pfps}" style="--p:${((s.pfps - 1) / 29 * 100).toFixed(1)}%"><input type="number" id="mvFpsN" min="1" max="30" step="1" value="${s.pfps}" aria-label="Preview speed"></div>
      <label class="check" data-tip="${TIPS.sheet}"><input type="checkbox" id="mvSheet2"${sheetOn ? " checked" : ""}> Show the motion vector sheet</label>
      <details><summary>How to use it in Unreal</summary><p class="hint">Export with <b>Motion vector sheet</b> ticked: the .zip holds the color sheet, <b>…_MV.png</b> and a .txt with the material. Import the MV sheet with <b>sRGB off</b>, then use the Custom node from the .txt (or <b>Copy material setup</b>) with the <b>Strength</b> shown above.</p></details>`;
    document.body.appendChild(panel); placePanel();
    const $p = id => panel.querySelector("#" + id);
    $p("mvQ").value = s.quality;
    const bind = (id, key, cast) => { const r = $p(id), nb = $p(id + "N");
      const set = v => { v = clamp(cast(v), +r.min, +r.max); settings()[key] = v; r.value = v; nb.value = v; r.style.setProperty("--p", ((v - r.min) / (r.max - r.min) * 100).toFixed(1) + "%"); updateUI(); };
      r.oninput = () => set(+r.value); nb.onchange = () => set(+nb.value); };
    bind("mvMax", "maxMotion", Number); bind("mvSmooth", "smooth", Number); bind("mvFps", "pfps", v => Math.round(v));
    $p("mvQ").onchange = e => { settings().quality = e.target.value; updateUI(); };
    $p("mvAuto").onchange = e => { settings().auto = e.target.checked; updateUI(); };
    $p("mvGen").onclick = () => runGenerate();
    $p("mvCopy").onclick = async () => { const t = info().materialRecipe.join("\n"); try { await navigator.clipboard.writeText(t); app.toast("Material setup copied"); } catch (e) { app.toast("Copy blocked by the browser: export with the motion vector sheet ticked, the setup is in the .txt."); } };
    $p("mvPrev").onchange = e => setPreview(e.target.checked);
    $p("mvSheet2").onchange = e => setSheet(e.target.checked);
    $p("mvClose").onclick = closePanel;
    ui.btn.classList.add("on"); ui.setBusy(!!busy); updateUI();
  }
  async function runGenerate() {
    try { const r = await generate(); app.toast(`Motion vectors ready in ${r.ms} ms · Strength ${r.strength}`); }
    catch (e) { console.warn("motion vectors", e); app.toast("Motion vectors failed: " + e.message); }
  }
  function updateUI() {
    if (!app) return;
    const el = panel && panel.querySelector("#mvSt");
    if (el) {
      if (!res) el.innerHTML = `Not generated yet. Strength: <b>—</b>`;
      else el.innerHTML = `Strength: <b>${res.strength}</b> · ${res.cols} × ${res.rows} · ${res.ms} ms<br>` + (upToDate() ? `<span class="ok">Up to date</span>` : `<span class="warn">Out of date: the graph or the settings changed. Generate again.</span>`);
    }
    ui.btn && ui.btn.classList.toggle("on", previewOn || !!panel);
    const c1 = document.getElementById("mvSheet"); if (c1) c1.checked = sheetOn;
  }

  /* ---------- MV blend preview ---------- */
  async function setPreview(on) {
    previewOn = on; const c = panel && panel.querySelector("#mvPrev"); if (c) c.checked = on;
    ui.pov.hidden = !on; ui.pv.style.visibility = on ? "hidden" : "";
    updateUI();
    if (!on) return;
    if (!res || (!upToDate() && !busy)) { try { await generate(); } catch (e) { app.toast("Motion vectors failed: " + e.message); setPreview(false); return; } }
    if (!rafOn) { rafOn = true; requestAnimationFrame(loop); }
  }
  let lastKey = "";
  function loop(ts) {
    if (!previewOn) { rafOn = false; lastKey = ""; return; }
    try { drawPreview(ts); } catch (e) { console.error("mv preview", e); }
    requestAnimationFrame(loop);
  }
  let framePos = function (ts, r) {
    const n = r.frames, span = r.loop ? n : n - 1;
    if (span <= 0) return 0;
    if (!app.playing) return Math.min(app.frame + 0.5, r.loop ? n - 0.5 : n - 1);
    return (ts / 1000 * settings().pfps) % span;
  };
  function drawPreview(ts) {
    const r = res; if (!r || !G) return;
    const st = ui.pvStage, dpr = Math.min(window.devicePixelRatio || 1, 2), w = st.clientWidth, h = st.clientHeight;
    const gap = 10, lab = 22, side = Math.max(40, Math.floor(Math.min((w - 3 * gap) / 2, h - lab - 30)));
    const f = framePos(ts, r), bg = (document.getElementById("bg") || {}).value || "checker";
    const key = [f.toFixed(4), w, h, dpr, bg, r.ver, r.ms, upToDate()].join("|"); if (key === lastKey) return; lastKey = key;
    const c = ui.pc, cw = Math.round(w * dpr), chh = Math.round(h * dpr);
    if (c.width !== cw || c.height !== chh) { c.width = cw; c.height = chh; c.style.width = w + "px"; c.style.height = h + "px"; }
    const x0 = Math.floor((w - 2 * side - gap) / 2), y0 = Math.floor(lab + (h - lab - 24 - side) / 2);
    const gl = G.gl, pr = prog("prev");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, chh); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pr.p); gl.bindVertexArray(G.vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.colTex); gl.uniform1i(pr.locs.uCol, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, r.mvTex); gl.uniform1i(pr.locs.uMV, 1);
    gl.uniform2f(pr.locs.uGridF, r.cols, r.rows); gl.uniform1f(pr.locs.uN, r.frames); gl.uniform1f(pr.locs.uFrame, f); gl.uniform1f(pr.locs.uLoop, r.loop ? 1 : 0);
    gl.uniform1f(pr.locs.uStr, r.strength); gl.uniform1f(pr.locs.uCk, 12 * dpr); gl.uniform1i(pr.locs.uBg, bg === "black" ? 1 : bg === "grey" ? 2 : 0);
    gl.enable(gl.SCISSOR_TEST); ui.rects = [];
    [0, 1].forEach(i => {
      const px = Math.round((x0 + i * (side + gap)) * dpr), py = Math.round((h - y0 - side) * dpr), ps = Math.round(side * dpr);
      gl.viewport(0, 0, cw, chh); gl.scissor(px, py, ps, ps);
      gl.uniform4f(pr.locs.uRect, px, py, ps, ps); gl.uniform1f(pr.locs.uUseMV, i); ui.rects.push([px, py, ps]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.disable(gl.SCISSOR_TEST);
    ui.l1.style.left = (x0 + side / 2) + "px"; ui.l2.style.left = (x0 + side + gap + side / 2) + "px"; ui.l1.style.top = ui.l2.style.top = (y0 - lab) + "px";
    const fa = Math.floor(f), t = f - fa;
    ui.bar.innerHTML = `frame ${fa + 1} → ${(r.loop ? (fa + 1) % r.frames : Math.min(fa + 1, r.frames - 1)) + 1} · ${Math.round(t * 100)} % · ${settings().pfps} fps · Strength ${r.strength}` + (upToDate() ? "" : ` · <span style="color:#f2b35a">old snapshot</span><button type="button">Regenerate</button>`);
  }

  /* ---------- MV sheet view ---------- */
  async function setSheet(on) {
    sheetOn = on; ui.sov.hidden = !on; updateUI(); const c2 = panel && panel.querySelector("#mvSheet2"); if (c2) c2.checked = on;
    if (on && !res && !busy) { try { await generate(); } catch (e) { app.toast("Motion vectors failed: " + e.message); } }
    drawSheet(true);
  }
  let sheetKey = "";
  function drawSheet(force) {
    if (!ui.sov || !sheetOn) return;
    const r = res, sh = ui.sh, st = ui.shStage, sr = sh.getBoundingClientRect(), pr = st.getBoundingClientRect();
    const fresh = upToDate();
    const key = [r && r.ms, r && r.ver, sr.width, sr.height, sr.left - pr.left, sr.top - pr.top, fresh].join("|");
    if (!force && key === sheetKey) return; sheetKey = key;
    ui.badge.textContent = !r ? "Generating…" : fresh ? `MV · Strength ${r.strength}` : "MV · out of date"; ui.badge.classList.toggle("stale", !!r && !fresh);
    if (!r) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = sr.width, h = sr.height, c = ui.sc, x = ui.sctx;
    c.style.left = (sr.left - pr.left) + "px"; c.style.top = (sr.top - pr.top) + "px"; c.style.width = w + "px"; c.style.height = h + "px";
    const cw = Math.max(1, Math.round(w * dpr)), chh = Math.max(1, Math.round(h * dpr)); if (c.width !== cw || c.height !== chh) { c.width = cw; c.height = chh; }
    x.imageSmoothingEnabled = true; x.drawImage(r.img, 0, 0, cw, chh);
    const fw = cw / r.cols, fh = chh / r.rows;
    x.strokeStyle = "rgba(255,255,255,.18)"; x.lineWidth = 1; x.beginPath();
    for (let i = 1; i < r.cols; i++) { x.moveTo(Math.round(i * fw) + .5, 0); x.lineTo(Math.round(i * fw) + .5, chh); }
    for (let j = 1; j < r.rows; j++) { x.moveTo(0, Math.round(j * fh) + .5); x.lineTo(cw, Math.round(j * fh) + .5); }
    x.stroke();
    // arrows: 7 × 7 per frame, 2× the real motion
    const a = r.a, Wa = r.cols * a, K = 7; x.strokeStyle = "rgba(255,255,255,.85)"; x.lineWidth = Math.max(1, dpr); x.beginPath();
    for (let fi = 0; fi < r.frames; fi++) {
      const src = !r.loop && fi === r.frames - 1 && r.frames > 1 ? fi - 1 : fi, ocx = (fi % r.cols) * fw, ocy = Math.floor(fi / r.cols) * fh;
      const sx0 = (src % r.cols) * a, sy0 = Math.floor(src / r.cols) * a;
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
        const u = (i + .5) / K, v = (j + .5) / K, k = ((sy0 + Math.floor(v * a)) * Wa + sx0 + Math.floor(u * a)) * 4;
        const dx = clamp(r.flow[k], -r.strength, r.strength) * fw * 2, dy = clamp(r.flow[k + 1], -r.strength, r.strength) * fh * 2, L = Math.hypot(dx, dy);
        const px = ocx + u * fw, py = ocy + v * fh;
        if (r.flow[k + 3] < 0.05) continue;   // transparent here: no arrow
        if (L < 1.5 * dpr) { x.moveTo(px + .8, py); x.arc(px, py, .8, 0, 6.3); continue; }
        x.moveTo(px, py); x.lineTo(px + dx, py + dy);
        const ang = Math.atan2(dy, dx), hl = Math.min(4 * dpr, L * .45);
        x.moveTo(px + dx, py + dy); x.lineTo(px + dx - hl * Math.cos(ang - .5), py + dy - hl * Math.sin(ang - .5));
        x.moveTo(px + dx, py + dy); x.lineTo(px + dx - hl * Math.cos(ang + .5), py + dy - hl * Math.sin(ang + .5));
      }
    }
    x.stroke();
  }

  /* ======================= flipbook preset ======================= */
  const PRE = AF.flipbookPresets = AF.flipbookPresets || {};
  PRE.smokePuffMV = () => ({
    name: "Smoke puff 4×4 + motion vectors", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 16, quality: 2,
    motionvec: { maxMotion: 0.12, smooth: 0.9, quality: "med", auto: true, pfps: 5 },
    nodes: [
      { id: 1, type: "particles", x: 0, y: 0, preview: true, p: { mode: "zone", count: 10, areaW: 0.2, areaH: 0.08, offY: -0.3, vx: 0, vy: 0.55, spread: 0.22, grav: 0, s0: 0.12, s1: 0.3, sizeRand: 0.35, soft: 0.14, inner: 0.5, fadeIn: 0, fadeOut: 0.45, wobA: 0.01, wobF: 1, window: 0.04, life: 1, cycles: 1, seed: 7 } },
      { id: 2, type: "panner", x: 0, y: 380, preview: true, p: { sx: 0, sy: -0.5 } },
      { id: 3, type: "noise", x: 240, y: 380, preview: true, p: { kind: "fbm", freq: 4, oct: 3, evolve: 1, seed: 2 } },
      { id: 4, type: "remap", x: 480, y: 380, preview: true, p: { lo: 0.2, hi: 0.85 } },
      { id: 5, type: "lerp", x: 700, y: 300, preview: true, p: { in_a: 0.5, in_b: 1, in_alpha: 0.5 } },
      { id: 6, type: "mul", x: 900, y: 120, preview: true, p: {} },
      { id: 7, type: "output", x: 1120, y: 120, preview: true, p: { lo: 0.04, hi: 0.9, gamma: 1, poster: 0, edge: 0.04, alphaMode: "color", acut: 0, ramp: [[0, "#2b2f38"], [0.6, "#8d94a3"], [1, "#e6e9ef"]] } }
    ],
    links: [{ from: 2, fo: "out", to: 3, ti: "uv" }, { from: 3, fo: "out", to: 4, ti: "x" }, { from: 4, fo: "out", to: 5, ti: "alpha" },
      { from: 1, fo: "out", to: 6, ti: "a" }, { from: 5, fo: "out", to: 6, ti: "b" }, { from: 6, fo: "out", to: 7, ti: "value" }]
  });

  AF.motionvec = {
    mount, generate, info, settings, exportExtra, recipe, encodePNG,
    get result() { return res; }, get previewOn() { return previewOn; }, get sheetOn() { return sheetOn; },
    setPreview, setSheet, openPanel, closePanel,
    _debug: { compute, zipStore, HLSL, get G() { return G; },
      /* draws the preview now at frame position f and reads both panes back: { left, right, diff } (mean RGB, mean |left - right|) */
      previewPixels(f) {
        if (!res || !G) return null; const fp = framePos; if (f != null) framePos = () => f; lastKey = ""; try { drawPreview(performance.now()); } finally { framePos = fp; }
        const gl = G.gl, [A, B] = ui.rects, n = A[2], rd = r => { const px = new Uint8Array(n * n * 4); gl.readPixels(r[0], r[1], n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); const pa = rd(A), pb = rd(B); let d = 0, ma = 0, mb = 0;
        for (let i = 0; i < pa.length; i += 4) for (let c = 0; c < 3; c++) { d += Math.abs(pa[i + c] - pb[i + c]); ma += pa[i + c]; mb += pb[i + c]; }
        const k = pa.length / 4 * 3; return { size: n, diff: +(d / k).toFixed(2), left: +(ma / k).toFixed(1), right: +(mb / k).toFixed(1) };
      },
      flowAt(r, frame, u, v) { const a = r.a, Wa = r.cols * a, x = (frame % r.cols) * a + Math.floor(u * a), y = Math.floor(frame / r.cols) * a + Math.floor(v * a), k = (y * Wa + x) * 4; return [r.flow[k], r.flow[k + 1], r.flow[k + 2]]; } }
  };
})();
