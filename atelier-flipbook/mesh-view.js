/* VFX All-in-One · mesh-view.js — extension module (see mesh-core.js for the contract).
 * Owner: mesh viewport and export.
 * AF.meshView = { mount(app), pump(ts), setPreview(id|null), exportDialog() }
 * - 3D viewport (raw WebGL2): orbit / pan / zoom, grid floor, Unreal axis gizmo, lit / wire / normals check, back faces tinted.
 * - Preview materials: UV checker, UV grid, solid, flipbook texture (Sub UV at the sheet fps + panning) with blend modes.
 * - Node thumbnails (one shared offscreen GL canvas), preview by double-click, UV panel, OBJ / GLB export inside a .zip.
 * Internal space (mesh-core): centimeters, Y-up, right-handed, +Z toward the viewer = front of the mesh.
 */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const SKEY = "atelier-flipbook-meshview-v1";
  const DEF_S = { mat: "checker", blend: "translucent", panU: 0, panV: 0, wire: false, quads: true, normals: false, twoSided: true, vcol: false,
    exp: { fmt: "both", split: true, pivot: "center", mtl: true, colors: true, uv2: true, scale: 1, up: "z", objAxes90: true, front: "x", normals: true, uvs: true, flip: false, quads: true } };
  let S = JSON.parse(JSON.stringify(DEF_S));
  try { const raw = localStorage.getItem(SKEY); if (raw) { const d = JSON.parse(raw); Object.assign(S, d, { exp: Object.assign({}, DEF_S.exp, d.exp || {}) });
    if (!(d.exp && d.exp.objAxes90)) S.exp.up = "z"; }   /* v90: Unreal 5 (Interchange) reads OBJ as Z-up, so the old Y-up default came in lying down */ } catch (e) {}
  let saveT = 0;
  const saveS = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} }, 300); };

  /* ======================= small math (column-major mat4) ======================= */
  const V3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  function persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; }
  function lookAt(e, c, up) {
    const z = V3.norm(V3.sub(e, c)), x = V3.norm(V3.cross(up, z)), y = V3.cross(z, x), o = new Float32Array(16);
    o[0] = x[0]; o[1] = y[0]; o[2] = z[0]; o[4] = x[1]; o[5] = y[1]; o[6] = z[1]; o[8] = x[2]; o[9] = y[2]; o[10] = z[2];
    o[12] = -V3.dot(x, e); o[13] = -V3.dot(y, e); o[14] = -V3.dot(z, e); o[15] = 1; return { m: o, x, y, z };
  }
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }

  /* Camera: orbit around target. yaw 0 = looking at the front (+Z side). */
  const FOV = 40 * Math.PI / 180;
  function camMatrices(cam, asp) {
    const cp = Math.cos(cam.pitch), e = [cam.target[0] + cam.dist * cp * Math.sin(cam.yaw), cam.target[1] + cam.dist * Math.sin(cam.pitch), cam.target[2] + cam.dist * cp * Math.cos(cam.yaw)];
    const L = lookAt(e, cam.target, [0, 1, 0]), pr = persp(FOV, asp, Math.max(0.01, cam.dist * 0.01), cam.dist * 60 + 1000);
    const l = V3.norm([L.x[0] * -0.35 + L.y[0] * 0.75 + L.z[0] * 0.6, L.x[1] * -0.35 + L.y[1] * 0.75 + L.z[1] * 0.6, L.x[2] * -0.35 + L.y[2] * 0.75 + L.z[2] * 0.6]);
    return { vp: mul(pr, L.m), eye: e, right: L.x, up: L.y, back: L.z, light: l };
  }
  function frameCam(cam, b) {
    const r = Math.max(1, 0.5 * Math.hypot(b.size[0], b.size[1], b.size[2]));
    cam.target = b.center.slice(); cam.dist = r / Math.sin(FOV / 2) * 1.08;
  }

  /* ======================= Unreal axes (what the export produces, see exportNotes) =======================
   * Unreal = Z-up, X-forward, Y-right, left-handed, centimeters.
   * File axes (Y-up glTF / OBJ) are converted by Unreal's importer as UE = (x, z, y) of the file (to verify per version,
   * this is the common FBX / glTF behavior: up stays up, the handedness flip is absorbed by swapping Y and Z).
   * front "y": no rotation, the side facing you here ends up facing Unreal +Y.
   * front "x": rotate +90° about the up axis before writing (x,y,z) -> (z,y,-x), the front ends up facing Unreal +X. */
  function ueAxesInternal(front) { // internal direction of Unreal X, Y, Z
    return front === "x" ? { X: [0, 0, 1], Y: [-1, 0, 0], Z: [0, 1, 0] } : { X: [1, 0, 0], Y: [0, 0, 1], Z: [0, 1, 0] };
  }
  function ueSize(b, front) { const s = b.size; return front === "x" ? [s[2], s[0], s[1]] : [s[0], s[2], s[1]]; }

  /* ======================= shaders ======================= */
  const VS_MESH = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aC;
uniform mat4 uVP; out vec3 vN; out vec2 vUV; out vec3 vW; out vec4 vC;
void main(){ vN = aN; vUV = aUV; vW = aP; vC = aC; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_MESH = `#version 300 es
precision highp float;
in vec3 vN; in vec2 vUV; in vec3 vW; in vec4 vC;
uniform int uVC;             // 1 = apply vertex color (texture: opacity x vertex alpha, like Unreal)
uniform int uMat;            // 0 checker, 1 grid, 2 solid, 3 flipbook sheet
uniform int uFace;           // 1 = face orientation check (front blue, back red)
uniform int uHasUV;
uniform sampler2D uTex;
uniform vec4 uSub;           // cols, rows, cell col, cell row (row 0 = top of the sheet)
uniform vec3 uPan;           // offset u, v, on
uniform int uBlend;          // 0 opaque, 1 translucent, 2 additive
uniform vec3 uEye, uL;
uniform vec4 uGhost;         // witness mesh: colour + opacity (a = 0: the normal mesh)
out vec4 o;
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  if (uGhost.a > 0.0) {
    float gd = max(dot(n, uL), 0.0), gh = 0.5 + 0.5 * n.y; vec3 gV = normalize(uEye - vW);
    float rim = pow(1.0 - max(dot(n, gV), 0.0), 2.0) * 0.35;
    o = vec4(uGhost.rgb * (0.30 + 0.18 * gh + 0.55 * gd) + rim, uGhost.a); return;
  }
  int mat = (uHasUV == 0 && uMat != 2) ? 2 : uMat;
  if (mat == 3 && uFace == 0) {
    vec2 uv = vUV + uPan.xy, ddx = dFdx(uv), ddy = dFdy(uv);
    vec2 c = uPan.z > 0.5 ? fract(uv) : clamp(uv, 0.0, 1.0);
    c = clamp(c, 0.002, 0.998);
    float col = uSub.z, row = uSub.w;
    vec2 tc = vec2((col + c.x) / uSub.x, (row + 1.0 - c.y) / uSub.y), k = vec2(1.0 / uSub.x, -1.0 / uSub.y);
    vec4 t = textureGrad(uTex, tc, ddx * k, ddy * k);
    if (uVC == 1) t *= vC;
    if (uBlend == 0) o = vec4(t.rgb, 1.0); else if (uBlend == 1) o = vec4(t.rgb, t.a); else o = vec4(t.rgb * t.a, 1.0);
    return;
  }
  vec3 base = mat == 2 ? vec3(0.70, 0.72, 0.80) : texture(uTex, vUV).rgb;
  if (uFace == 1) base = gl_FrontFacing ? vec3(0.30, 0.50, 1.0) : vec3(1.0, 0.30, 0.36);
  else if (!gl_FrontFacing) base = mix(base, vec3(0.95, 0.28, 0.40), 0.62);
  if (uVC == 1 && uFace == 0) base = mix(vec3(0.05, 0.06, 0.09), base * vC.rgb, vC.a);
  float dif = max(dot(n, uL), 0.0), hemi = 0.5 + 0.5 * n.y;
  vec3 V = normalize(uEye - vW), H = normalize(uL + V);
  float sp = pow(max(dot(n, H), 0.0), 48.0) * 0.16;
  o = vec4(base * (0.20 + 0.16 * hemi + 0.70 * dif) + sp, 1.0);
}`;
  const VS_LINE = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uVP;
void main(){ gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_LINE = `#version 300 es
precision mediump float; uniform vec4 uC; out vec4 o; void main(){ o = uC; }`;
  const VS_GRID = `#version 300 es
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uC; uniform float uR; out vec2 vXZ;
void main(){ vXZ = uC.xz + aP * uR; gl_Position = uVP * vec4(vXZ.x, 0.0, vXZ.y, 1.0); }`;
  const FS_GRID = `#version 300 es
precision highp float;
in vec2 vXZ; uniform vec3 uC; uniform float uR, uS; uniform vec3 uAxX, uAxZ; out vec4 o;
float gl1(vec2 p, float s){ vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), 1e-5); return 1.0 - min(min(g.x, g.y), 1.0); }
void main(){
  float a = max(gl1(vXZ, uS) * 0.32, gl1(vXZ, uS * 10.0) * 0.7);
  vec3 col = vec3(0.55, 0.6, 0.78);
  vec2 w = max(fwidth(vXZ), 1e-5);
  float ax = 1.0 - min(abs(vXZ.y) / (w.y * 1.4), 1.0), az = 1.0 - min(abs(vXZ.x) / (w.x * 1.4), 1.0);
  col = mix(col, uAxX, ax); a = max(a, ax);
  col = mix(col, uAxZ, az * (1.0 - ax)); a = max(a, az);
  float fade = 1.0 - smoothstep(uR * 0.25, uR, length(vXZ - uC.xz));
  o = vec4(col, a * fade * 0.5);
}`;

  /* ======================= renderer (one per GL canvas) ======================= */
  function makeRenderer(cv, preserve) {
    const gl = cv.getContext("webgl2", { antialias: true, alpha: false, depth: true, premultipliedAlpha: false, preserveDrawingBuffer: !!preserve, powerPreference: "low-power" });
    if (!gl) return null;
    function prog(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error("mesh view shader: " + gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("mesh view link: " + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      return { p, u };
    }
    const R = { gl, cv, pm: prog(VS_MESH, FS_MESH), pl: prog(VS_LINE, FS_LINE), pg: prog(VS_GRID, FS_GRID),
      nTri: 0, nVert: 0, hasUV: 0, mesh: null, nWire: 0, nNorm: 0, nCurve: 0, curveClosed: false, wireFor: null, normFor: null, tex: new Map() };
    const buf = () => gl.createBuffer();
    R.bP = buf(); R.bN = buf(); R.bUV = buf(); R.bCol = buf(); R.bI = buf(); R.bW = buf(); R.bNL = buf(); R.bC = buf(); R.bG = buf();
    R.vao = gl.createVertexArray(); gl.bindVertexArray(R.vao);
    [[R.bP, 0, 3], [R.bN, 1, 3], [R.bUV, 2, 2], [R.bCol, 3, 4]].forEach(([b, loc, sz]) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.bI);
    R.vaoW = gl.createVertexArray(); gl.bindVertexArray(R.vaoW);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.bP); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.bW);
    const lineVao = b => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); return v; };
    R.vaoN = lineVao(R.bNL); R.vaoC = lineVao(R.bC);
    R.vaoG = gl.createVertexArray(); gl.bindVertexArray(R.vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, R.bG);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    R.aniso = gl.getExtension("EXT_texture_filter_anisotropic");

    /* textures from a canvas, re-uploaded only when key changes */
    R.texture = (name, src, key, flipY, repeat) => {
      let t = R.tex.get(name);
      if (!t) { t = { t: gl.createTexture(), key: null }; R.tex.set(name, t); }
      if (t.key !== key && src && src.width && src.height) {
        gl.bindTexture(gl.TEXTURE_2D, t.t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!flipY); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); t.key = key; } catch (e) { t.key = null; }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
        if (R.aniso) gl.texParameterf(gl.TEXTURE_2D, R.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      }
      return t.key != null ? t.t : null;
    };

    R.setMesh = m => {
      if (m && m === R.mesh && R.nVert) return;   // same object (memoized evaluation): the buffers already hold it
      R.mesh = m || null; R.wireFor = null; R.normFor = null; R.nTri = 0; R.nVert = 0; R.setAt = performance.now();
      if (!m || !m.positions.length || !m.indices.length) return;
      const nv = m.positions.length / 3;
      const nrm = m.normals && m.normals.length === m.positions.length ? m.normals : AF.mesh.computeNormals({ positions: m.positions, indices: m.indices }).normals;
      const uv = m.uvs && m.uvs.length === nv * 2 ? m.uvs : null;
      // result arrays are never modified once evaluated: a buffer that already holds this exact array is not sent again
      const up = R.up || (R.up = new Map()), send = (target, b, src, make) => { const key = src || nv; if (up.get(b) === key) return; const a = make(); up.set(b, key);
        if (b.bytes === a.byteLength) gl.bufferSubData(target, 0, a); else { gl.bufferData(target, a, gl.DYNAMIC_DRAW); b.bytes = a.byteLength; } };
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bP); send(gl.ARRAY_BUFFER, R.bP, m.positions, () => toF32(m.positions));
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bN); send(gl.ARRAY_BUFFER, R.bN, nrm, () => toF32(nrm));
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bUV); send(gl.ARRAY_BUFFER, R.bUV, uv, () => uv ? toF32(uv) : new Float32Array(nv * 2));
      const col = m.colors && m.colors.length === nv * 4 ? m.colors : null; R.hasCol = !!col;
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bCol); send(gl.ARRAY_BUFFER, R.bCol, col, () => col ? toF32(col) : new Float32Array(nv * 4).fill(1));
      gl.bindVertexArray(R.vao); send(gl.ELEMENT_ARRAY_BUFFER, R.bI, m.indices, () => m.indices instanceof Uint32Array ? m.indices : Uint32Array.from(m.indices));
      gl.bindVertexArray(null);
      R.nTri = m.indices.length / 3 | 0; R.nVert = nv; R.hasUV = uv ? 1 : 0;
    };
    R.ensureWire = quads => {
      const m = R.mesh; if (!m || (R.wireFor === m && R.wireQ === !!quads)) return;
      // big mesh still changing (slider drag): triangles now, quads once it settles, so the view never stutters
      if (quads && m.indices.length > 120000 && performance.now() - (R.setAt || 0) < 300) {
        if (R.wireFor === m) return; quads = false; clearTimeout(R.wireT); R.wireT = setTimeout(() => { R.wireFor = null; dirty = true; }, 320);
      }
      const idx = m.indices, out = [], nv = m.positions.length / 3;
      if (!quads && R.wireQ === false && R.wireNv === nv && sameList(R.wireIdx, idx)) { R.wireFor = m; return; }   // v119: only the vertices moved, the edges are the same
      R.wireFor = m; R.wireQ = !!quads; R.wireIdx = idx; R.wireNv = nv;
      const qd = quads ? AF.mesh.quadPairs(m) : null, seen = edgeSet(nv, idx.length);
      for (let i = 0; i + 2 < idx.length; i += 3) for (let k = 0; k < 3; k++) {
        if (qd && qd.diag[i / 3] === k) continue;   // quad view: hide the diagonal
        const a = idx[i + k], b = idx[i + (k + 1) % 3];
        if (seen(a, b)) out.push(a, b);
      }
      gl.bindVertexArray(R.vaoW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint32Array.from(out), gl.DYNAMIC_DRAW); gl.bindVertexArray(null);
      R.nWire = out.length;
    };
    R.ensureNormals = len => {
      const m = R.mesh; if (!m || R.normFor === m) return; R.normFor = m;
      const p = m.positions, n = m.normals && m.normals.length === p.length ? m.normals : AF.mesh.computeNormals({ positions: p, indices: m.indices }).normals;
      const nv = Math.min(p.length / 3, 60000), a = new Float32Array(nv * 6);
      for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { a[i * 6 + k] = p[i * 3 + k]; a[i * 6 + 3 + k] = p[i * 3 + k] + n[i * 3 + k] * len; } }
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bNL); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); R.nNorm = nv * 2;
    };
    /* witness meshes (mesh-grow.js): own buffers per mesh object, drawn grey and see-through, never exported */
    const ghostBuf = new WeakMap();
    const ghostOf = m => {
      let g = ghostBuf.get(m); if (g) return g;
      const nrm = m.normals && m.normals.length === m.positions.length ? m.normals : AF.mesh.computeNormals({ positions: m.positions, indices: m.indices }).normals;
      g = { vao: gl.createVertexArray(), bP: buf(), bN: buf(), bI: buf(), bW: buf(), vaoW: gl.createVertexArray(), n: m.indices.length, nW: 0 };
      gl.bindVertexArray(g.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.bP); gl.bufferData(gl.ARRAY_BUFFER, toF32(m.positions), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.bN); gl.bufferData(gl.ARRAY_BUFFER, toF32(nrm), gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(2); gl.vertexAttrib2f(2, 0, 0); gl.disableVertexAttribArray(3); gl.vertexAttrib4f(3, 1, 1, 1, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices instanceof Uint32Array ? m.indices : Uint32Array.from(m.indices), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      g.wire = () => { if (g.nW) return; const idx = m.indices, out = [], seen = edgeSet(m.positions.length / 3, idx.length);
        for (let i = 0; i + 2 < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + (k + 1) % 3]; if (seen(a, b)) out.push(a, b); }
        gl.bindVertexArray(g.vaoW); gl.bindBuffer(gl.ARRAY_BUFFER, g.bP); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.bW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint32Array.from(out), gl.STATIC_DRAW); gl.bindVertexArray(null); g.nW = out.length; };
      ghostBuf.set(m, g); return g;
    };
    function drawGhosts(o, prepass) {
      const pm = R.pm, u = pm.u; gl.useProgram(pm.p);
      gl.uniformMatrix4fv(u.uVP, false, o.vp); gl.uniform1i(u.uMat, 2); gl.uniform1i(u.uFace, 0); gl.uniform1i(u.uHasUV, 0); gl.uniform1i(u.uVC, 0); gl.uniform1i(u.uBlend, 0);
      gl.uniform3fv(u.uEye, o.eye); gl.uniform3fv(u.uL, o.light);
      for (const it of o.ghosts) {
        const g = ghostOf(it.mesh); gl.useProgram(pm.p); gl.uniform4f(u.uGhost, it.col[0], it.col[1], it.col[2], it.alpha); gl.bindVertexArray(g.vao);
        if (it.alpha >= 0.99) gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
        else {
          if (prepass) { gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); gl.colorMask(true, true, true, true); }   // nearest surface only: no muddy overlaps
          gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
        }
        if (it.wire) { g.wire(); const pl = R.pl; gl.useProgram(pl.p); gl.uniformMatrix4fv(pl.u.uVP, false, o.vp); gl.uniform4f(pl.u.uC, it.col[0], it.col[1], it.col[2], 0.55);
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(g.vaoW); gl.drawElements(gl.LINES, g.nW, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND); }
      }
      gl.bindVertexArray(null);
    }
    R.setCurve = c => {
      R.nCurve = 0; if (!c || !c.points || !c.points.length) return;
      const a = new Float32Array(c.points.length * 3); c.points.forEach((q, i) => { a[i * 3] = +q[0] || 0; a[i * 3 + 1] = +q[1] || 0; a[i * 3 + 2] = +q[2] || 0; });
      gl.bindBuffer(gl.ARRAY_BUFFER, R.bC); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); R.nCurve = c.points.length; R.curveClosed = !!c.closed;
    };
    /* o: { vp, eye, light, mat, tex, sub, pan, blend, twoSided, face, wire, normals, grid, gridC, gridR, gridS, axX, axZ, bg } */
    R.draw = o => {
      const W = cv.width, H = cv.height, rc = o.rect;   // rect [x, y, w, h] (GL pixels): draw into one tile of the canvas (node thumbnail atlas)
      if (rc) { gl.viewport(rc[0], rc[1], rc[2], rc[3]); gl.enable(gl.SCISSOR_TEST); gl.scissor(rc[0], rc[1], rc[2], rc[3]); } else gl.viewport(0, 0, W, H);
      gl.clearColor(o.bg[0], o.bg[1], o.bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (rc) gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      const texMode = o.mat === 3 && !o.face, opaque = !texMode || o.blend === 0;
      const drawMesh = () => {
        if (!R.nTri) return;
        const pm = R.pm, u = pm.u; gl.useProgram(pm.p);
        gl.uniformMatrix4fv(u.uVP, false, o.vp); gl.uniform1i(u.uMat, o.mat); gl.uniform1i(u.uFace, o.face ? 1 : 0); gl.uniform1i(u.uHasUV, R.hasUV);
        gl.uniform4fv(u.uSub, o.sub || [1, 1, 0, 0]); gl.uniform3fv(u.uPan, o.pan || [0, 0, 0]); gl.uniform1i(u.uBlend, o.blend || 0); gl.uniform1i(u.uVC, o.vcol && R.hasCol ? 1 : 0);
        gl.uniform3fv(u.uEye, o.eye); gl.uniform3fv(u.uL, o.light); gl.uniform4f(u.uGhost, 0, 0, 0, 0);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.tex || null); gl.uniform1i(u.uTex, 0);
        if (texMode && !o.twoSided) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
        if (o.wire) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); }
        gl.bindVertexArray(R.vao); gl.drawElements(gl.TRIANGLES, R.nTri * 3, gl.UNSIGNED_INT, 0);
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.CULL_FACE);
      };
      if (opaque) drawMesh();
      if (o.ghosts && o.ghosts.length) drawGhosts(o, opaque);
      if (o.grid) {
        const pg = R.pg, u = pg.u; gl.useProgram(pg.p); gl.uniformMatrix4fv(u.uVP, false, o.vp);
        gl.uniform3fv(u.uC, o.gridC); gl.uniform1f(u.uR, o.gridR); gl.uniform1f(u.uS, o.gridS); gl.uniform3fv(u.uAxX, o.axX); gl.uniform3fv(u.uAxZ, o.axZ);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.bindVertexArray(R.vaoG); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      if (!opaque) {
        gl.enable(gl.BLEND); gl.depthMask(false);
        if (o.blend === 2) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        drawMesh(); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      const pl = R.pl; gl.useProgram(pl.p); gl.uniformMatrix4fv(pl.u.uVP, false, o.vp);
      if (o.wire && R.nTri) { R.ensureWire(o.quads); gl.uniform4f(pl.u.uC, 0.62, 0.55, 1.0, 0.9); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(R.vaoW); gl.drawElements(gl.LINES, R.nWire, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND); }
      if (o.normals && R.nTri) { R.ensureNormals(o.normLen); gl.uniform4f(pl.u.uC, 0.37, 0.88, 0.77, 1); gl.bindVertexArray(R.vaoN); gl.drawArrays(gl.LINES, 0, R.nNorm); }
      if (R.nCurve) { gl.uniform4f(pl.u.uC, 1.0, 0.56, 0.42, 1); gl.bindVertexArray(R.vaoC); gl.drawArrays(R.curveClosed ? gl.LINE_LOOP : gl.LINE_STRIP, 0, R.nCurve); }
      gl.bindVertexArray(null);
    };
    return R;
  }
  const toF32 = a => a instanceof Float32Array ? a : Float32Array.from(a);
  /* v119: same numbers in both lists? */
  const sameList = (a, b) => { if (a === b) return true; if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  /* each edge once: seen(a, b) is true the first time. Chained lists in typed arrays, about ten times faster than a Set of keys */
  function edgeSet(nv, max) {
    const head = new Int32Array(nv).fill(-1), next = new Int32Array(max), other = new Uint32Array(max); let n = 0;
    return (a, b) => { const lo = a < b ? a : b, hi = a < b ? b : a; for (let e = head[lo]; e >= 0; e = next[e]) if (other[e] === hi) return false; other[n] = hi; next[n] = head[lo]; head[lo] = n++; return true; };
  }

  /* ======================= generated textures ======================= */
  let checkerCv = null, gridCv = null;
  function checkerCanvas() {
    if (checkerCv) return checkerCv;
    const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"), n = 8, s = 512 / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, v = 1 - (j + .5) / n, dark = (i + j) % 2;   // j from top, v from bottom
      const r = Math.round((dark ? 46 : 150) + u * (dark ? 40 : 90)), g = Math.round((dark ? 44 : 140) + v * (dark ? 40 : 90)), b = dark ? 70 : 175;
      x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(i * s, j * s, s, s);
    }
    x.fillStyle = "rgba(255,255,255,.85)"; x.beginPath(); x.moveTo(10, 502); x.lineTo(10, 470); x.lineTo(42, 502); x.fill(); // corner mark at UV (0,0)
    return checkerCv = c;
  }
  function gridCanvas() {
    if (gridCv) return gridCv;
    const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d"), n = 8, s = 1024 / n;
    x.fillStyle = "#23283a"; x.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if ((i + j) % 2) { x.fillStyle = "#2c3249"; x.fillRect(i * s, j * s, s, s); }
    x.strokeStyle = "rgba(255,255,255,.12)"; x.lineWidth = 1; x.beginPath();
    for (let k = 0; k <= 32; k++) { const p = k * 32 + .5; x.moveTo(p, 0); x.lineTo(p, 1024); x.moveTo(0, p); x.lineTo(1024, p); } x.stroke();
    x.strokeStyle = window.AF.acc(); x.lineWidth = 3; x.beginPath();
    for (let k = 0; k <= n; k++) { const p = Math.min(1022.5, Math.max(1.5, k * s)); x.moveTo(p, 0); x.lineTo(p, 1024); x.moveTo(0, p); x.lineTo(1024, p); } x.stroke();
    x.font = "800 34px Manrope, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const row = n - j; x.fillStyle = i === 0 && row === 1 ? "#5fe0c4" : "#ececef"; x.fillText(String.fromCharCode(65 + i) + row, i * s + s / 2, j * s + s / 2); }
    x.fillStyle = "#ff6f8a"; x.fillRect(0, 1018, 1024, 6); x.fillStyle = "#5fe0c4"; x.fillRect(0, 0, 6, 1024); // U axis red along the bottom, V axis mint on the left
    return gridCv = c;
  }

  /* ======================= CSS ======================= */
  const CSS = `
.mv-cv { position: absolute; inset: 0; width: 100%; height: 100%; display: block; border-radius: inherit !important; box-shadow: none !important; touch-action: none; cursor: grab; outline: none; }
.mv-cv.drag { cursor: grabbing; }
.mv-gz { position: absolute; left: 4px; bottom: 4px; width: 104px; height: 100px; pointer-events: none; border-radius: 0 !important; box-shadow: none !important; }
.mv-bar { position: absolute; left: 8px; right: 8px; top: 8px; display: flex; flex-wrap: wrap; gap: 5px; z-index: 2; pointer-events: none; }
.mv-bar > * { pointer-events: auto; }
.mv-bar.r2 { position: static; display: contents; }
.mv-bar.r2[hidden] { display: none; }
.mv-b { height: 26px; min-width: 26px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--line-2); background: rgba(32,32,36,.88); backdrop-filter: blur(6px);
  color: var(--muted); font-weight: 700; font-size: 11.5px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 5px; transition: border-color .12s, color .12s, background .12s; }
.mv-b:hover { color: var(--fg); border-color: var(--accent-line); }
.mv-b[aria-pressed=true] { background: var(--accent-soft); color: var(--fg); border-color: var(--accent-line); }
.mv-b.ic { padding: 0; width: 26px; }
.mv-bar select.mv-sel { height: 26px; padding: 0 26px 0 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; background-color: rgba(32,32,36,.88); border: 1px solid var(--line-2); color: var(--fg); }
.mv-num { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 4px 0 10px; border-radius: 999px; border: 1px solid var(--line-2); background: rgba(32,32,36,.88); color: var(--muted); font-size: 11px; font-weight: 700; }
.mv-num input::-webkit-outer-spin-button, .mv-num input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.mv-num input { -moz-appearance: textfield; appearance: textfield; }
.mv-num input { width: 48px; height: 20px; padding: 1px 6px; border-radius: 999px; font-size: 11px; }
.mv-msg { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); max-width: calc(100% - 40px); text-align: center; padding: 9px 14px; border-radius: 12px;
  background: rgba(24,24,27,.94); border: 1px solid var(--line-2); color: var(--muted); font-size: 12px; line-height: 1.45; pointer-events: none; z-index: 1; }
.mv-msg.err { border-color: rgba(255,111,138,.55); color: #ffc2cd; }
.mv-msg b { color: var(--fg); }
.mv-uv { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; border-radius: inherit !important; box-shadow: none !important; }
.mv-nerr.wait { background: var(--panel-2); border-color: var(--line-2); color: var(--muted); }
.mv-nerr { margin: 0 8px 8px; padding: 5px 8px; border-radius: 8px; background: rgba(255,111,138,.12); border: 1px solid rgba(255,111,138,.35); color: #ffc2cd; font-size: 11px; line-height: 1.35; word-break: break-word; }
.mv-modal .box { max-width: 560px; }
.mv-modal .row { grid-template-columns: 118px minmax(0,1fr); }
.mv-modal .row input[type=text] { width: 100%; }
.mv-modal .row input[type=number] { width: 80px; text-align: right; }
.mv-modal .checks { display: flex; flex-wrap: wrap; gap: 8px 16px; padding-left: 126px; }
.mv-modal .ue { margin: 2px 0; }
.mv-modal .ue ol { margin: 0; padding-left: 18px; display: grid; gap: 3px; color: var(--fg); }
.mv-modal .ue code { background: rgba(0,0,0,.25); border-radius: 5px; padding: 0 4px; }
@media (max-width: 560px) { .mv-modal .row { grid-template-columns: 1fr; } .mv-modal .checks { padding-left: 0; } }
`;

  /* ======================= state ======================= */
  let app = null, R = null, RT = null, glFailed = false;
  let cv, gz, gzx, uvCv, uvCtx, msgEl, bar2, pill, matSel, blendSel, uvInfo = null, uvViewSt = null;   // uvViewSt: zoom / pan of the UV panel (null = fit)
  const cam = { yaw: 0.62, pitch: 0.38, dist: 300, target: [0, 0, 0] };
  let dirty = true, uvDirty = true, sizeDirty = true, hover = false, lastTs = 0, clock = 0, lastFrame = -1, lastSeenVer = -1, lastUvTs = 0, lastEditTs = -1e9, uvKey = null;
  let evVer = -1, evT = -1, lastEval = null, animated = false, lastP = null, evCount = 0, evCost = 0, lastAnimEval = 0;   // evCount/evCost: animation re-evaluation (round 3)
  let previewId = null, shown = { id: null, value: null, kind: "none", msg: "" }, framedFor = null;
  let sheet = { ok: false, key: null, cols: 1, rows: 1, frames: 1, canvas: null }, lastSheetCheck = -1e9;
  const thumbPending = new Set(), thumbDrawn = new Map(), thumbVal = new Map(); let thumbEvalVer = -1, lastThumbScan = 0;
  const errEls = new Map();

  const $c = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const MATS = [["checker", "UV checker", "Colored checker: squares that stretch or squash show UV distortion. Red grows along U, green along V."],
    ["grid", "UV grid", "Numbered grid (A1 = bottom-left of the UV square). Shows where each part of the texture lands and its orientation."],
    ["solid", "Solid", "Plain lit gray. Best to judge the shape and the normals."],
    ["texture", "Flipbook", "Your Flipbook / Texture tab sheet on the mesh, played with Sub UV at its fps (Space to play). Like an unlit particle material in Unreal."]];
  const ICON_FRAME = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1.5 5V2.5a1 1 0 0 1 1-1H5M9 1.5h2.5a1 1 0 0 1 1 1V5M12.5 9v2.5a1 1 0 0 1-1 1H9M5 12.5H2.5a1 1 0 0 1-1-1V9"/><circle cx="7" cy="7" r="1.6"/></svg>';

  /* ======================= mount ======================= */
  function mount(a) {
    app = a;
    if (!document.getElementById("mv-style")) { const st = $c("style"); st.id = "mv-style"; st.textContent = CSS; document.head.appendChild(st); }
    const host = app.viewportEl; if (!host) return;
    host.innerHTML = "";
    cv = $c("canvas", "mv-cv"); cv.tabIndex = 0; cv.setAttribute("aria-label", "3D view: left-drag to orbit, right or middle drag to pan, wheel to zoom, F to frame");
    gz = $c("canvas", "mv-gz"); gzx = gz.getContext("2d");
    msgEl = $c("div", "mv-msg"); msgEl.hidden = true;
    const bar = $c("div", "mv-bar");
    bar.innerHTML = `<button class="mv-b ic" data-k="frame" aria-label="Frame the mesh" data-tip="Frame the whole mesh (F with the mouse over the view, or double-click the view).">${ICON_FRAME}</button>
      <button class="mv-b" data-k="wire" aria-pressed="${S.wire}" data-tip="Show the edges on top of the shading. Useful to check the density before export.">Wire</button>
      <button class="mv-b" data-k="vcol" aria-pressed="${S.vcol}" data-tip="Show the vertex colors (from UV Fade → Vertex Color). Dark = alpha 0. With Flipbook, the texture opacity is multiplied by the vertex alpha, like Opacity × Vertex Color A in an Unreal material.">Vtx color</button>
      <button class="mv-b" data-k="normals" aria-pressed="${S.normals}" data-tip="Normals check: front faces blue, back faces red, plus a short line along each vertex normal. In Unreal a one-sided material hides the red side.">Normals</button>
      <select class="mv-sel" data-k="mat" aria-label="Preview material" data-tip="Material used to preview the mesh. UV checker (default) shows stretching. Flipbook plays your texture sheet on the mesh.">${MATS.map(m => `<option value="${m[0]}">${m[1]}</option>`).join("")}</select>`;
    bar2 = $c("div", "mv-bar r2");
    bar2.innerHTML = `<select class="mv-sel" data-k="blend" aria-label="Blend mode" data-tip="How the texture is blended, like the Blend Mode of an Unreal material. Additive: black is invisible (fire, slashes). Translucent: uses the alpha. Opaque: solid."><option value="additive">Additive</option><option value="translucent">Translucent</option><option value="opaque">Opaque</option></select>
      <label class="mv-num" data-tip="Panning speed along U in UV units per second, like a Panner node (Speed X). 0.5 = the texture slides across half the mesh each second. Plays with Space."><span>Pan U</span><input type="number" data-k="panU" step="0.05" value="${S.panU}" aria-label="Pan speed U"></label>
      <label class="mv-num" data-tip="Panning speed along V in UV units per second, like a Panner node (Speed Y). Negative values go the other way."><span>V</span><input type="number" data-k="panV" step="0.05" value="${S.panV}" aria-label="Pan speed V"></label>
      <button class="mv-b" data-k="twoSided" aria-pressed="${S.twoSided}" data-tip="Two Sided, like the material option in Unreal. Off: back faces are hidden, so you see what a one-sided material shows.">2-sided</button>`;
    bar.appendChild(bar2); host.append(cv, gz, bar, msgEl);   // one wrapping bar: row 2 can never cover row 1
    matSel = bar.querySelector("[data-k=mat]"); blendSel = bar2.querySelector("[data-k=blend]");
    matSel.value = S.mat; blendSel.value = S.blend; bar2.hidden = S.mat !== "texture";
    const onToggle = b => { const k = b.dataset.k; S[k] = !S[k]; b.setAttribute("aria-pressed", S[k]); if (k === "quads") { uvDirty = true; b.textContent = S.quads ? "Quads" : "Tris"; if (!S.wire) { S.wire = true; const w = bar.querySelector("[data-k=wire]"); if (w) w.setAttribute("aria-pressed", true); } } saveS(); dirty = true; };   // switching Quads/Tris also turns the wire on
    [bar].forEach(bb => bb.addEventListener("click", e => {   // bar2 is inside bar: one listener
      const b = e.target.closest("button[data-k]"); if (!b) return;
      if (b.dataset.k === "frame") { frameAll(); return; }
      onToggle(b);
    }));
    matSel.onchange = () => { S.mat = matSel.value; bar2.hidden = S.mat !== "texture"; if (S.mat === "texture") checkSheet(true); saveS(); dirty = uvDirty = true; updateMsg(); };
    blendSel.onchange = () => { S.blend = blendSel.value; saveS(); dirty = true; };
    bar2.querySelectorAll("input[type=number]").forEach(inp => inp.oninput = () => { const v = parseFloat(inp.value); S[inp.dataset.k] = isFinite(v) ? Math.max(-20, Math.min(20, v)) : 0; saveS(); dirty = true; });
    bindMouse();
    // preview pill in the 3D view header
    const vh = host.closest(".view") && host.closest(".view").querySelector(".vh");
    pill = $c("button", "pill prevpill"); pill.hidden = true; pill.setAttribute("data-tip", "Click (or press Esc) to go back to the Mesh Output.");
    pill.onclick = () => setPreview(null);
    if (vh) { if (app.infoEl && app.infoEl.parentNode === vh) app.infoEl.after(pill); else vh.appendChild(pill); }
    if (vh) vh.setAttribute("data-tip", "The mesh you export, lit like a simple viewport. Left-drag orbit, right-drag pan, wheel zoom, F frame. Double-click a node to preview it here.");
    // UV panel
    if (app.uvEl) { uvCv = $c("canvas", "mv-uv"); uvCtx = uvCv.getContext("2d"); app.uvEl.innerHTML = ""; app.uvEl.appendChild(uvCv);
      const uvh = app.uvEl.closest(".view") && app.uvEl.closest(".view").querySelector(".vh"); if (uvh) uvh.setAttribute("data-tip", "Where each triangle sits in the texture (0 to 1), Wheel: zoom · Drag: pan · Double-click: fit. The background is the preview material; with Flipbook, the frame grid is drawn too.");
      uvCv.title = "Wheel: zoom · Drag: pan · Double-click: fit";
      // zoom around the cursor, pan by dragging, double-click to fit again
      const cur = () => uvViewSt || (uvInfo && uvInfo.view) || { cx: 0.5, cy: 0.5, span: 1.22 };
      uvCv.addEventListener("wheel", e => {
        e.preventDefault(); const r = uvCv.getBoundingClientRect(), dpr = uvCv.width / Math.max(1, r.width), v = Object.assign({}, cur());
        const W = uvCv.width, H = uvCv.height, sc = Math.min(W, H) / v.span, xd = (e.clientX - r.left) * dpr, yd = (e.clientY - r.top) * dpr;
        const u = v.cx + (xd - W / 2) / sc, w = v.cy - (yd - H / 2) / sc;
        v.span = Math.max(0.02, Math.min(40, v.span * Math.exp((e.deltaMode ? e.deltaY * 33 : e.deltaY) * 0.0012)));
        const sc2 = Math.min(W, H) / v.span; v.cx = u - (xd - W / 2) / sc2; v.cy = w + (yd - H / 2) / sc2;
        uvViewSt = v; uvDirty = true;
      }, { passive: false });
      let drag = null;
      uvCv.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, v: Object.assign({}, cur()) }; uvCv.setPointerCapture(e.pointerId); uvCv.style.cursor = "grabbing"; });
      uvCv.addEventListener("pointermove", e => { if (!drag) return; const r = uvCv.getBoundingClientRect(), dpr = uvCv.width / Math.max(1, r.width), sc = Math.min(uvCv.width, uvCv.height) / drag.v.span;
        uvViewSt = { cx: drag.v.cx - (e.clientX - drag.x) * dpr / sc, cy: drag.v.cy + (e.clientY - drag.y) * dpr / sc, span: drag.v.span }; uvDirty = true; });
      const end = () => { drag = null; uvCv.style.cursor = ""; };
      uvCv.addEventListener("pointerup", end); uvCv.addEventListener("pointercancel", end);
      uvCv.addEventListener("contextmenu", e => e.preventDefault());
      uvCv.addEventListener("dblclick", () => { uvViewSt = null; uvDirty = true; }); }
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { sizeDirty = true; dirty = uvDirty = true; }); ro.observe(host); if (app.uvEl) ro.observe(app.uvEl); }
    window.addEventListener("resize", () => { sizeDirty = true; });
    window.addEventListener("keydown", e => {
      if (!hover || !app || app.P.kind !== "mesh") return;
      const tag = (e.target.tagName || "").toLowerCase(); if (tag === "input" || tag === "select" || tag === "textarea") return;
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); frameAll(); }
    }, true);
  }

  function bindMouse() {
    let d = null;
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("pointerenter", () => hover = true); cv.addEventListener("pointerleave", () => hover = false);
    cv.addEventListener("pointerdown", e => {
      e.preventDefault(); cv.focus({ preventScroll: true });
      d = { x: e.clientX, y: e.clientY, mode: e.button === 0 && !e.shiftKey ? "orbit" : "pan" };
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      cv.classList.add("drag");
    });
    cv.addEventListener("pointermove", e => {
      if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (d.mode === "orbit") { cam.yaw -= dx * 0.0085; cam.pitch = Math.max(-1.54, Math.min(1.54, cam.pitch + dy * 0.0085)); }
      else {
        const k = cam.dist * 2 * Math.tan(FOV / 2) / Math.max(1, cv.clientHeight), m = camMatrices(cam, 1);
        for (let i = 0; i < 3; i++) cam.target[i] += (-dx * m.right[i] + dy * m.up[i]) * k;
      }
      dirty = true;
    });
    const end = e => { if (!d) return; d = null; cv.classList.remove("drag"); try { cv.releasePointerCapture(e.pointerId); } catch (er) {} };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("wheel", e => { e.preventDefault(); const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; cam.dist = Math.max(0.5, Math.min(1e6, cam.dist * Math.exp(Math.max(-1, Math.min(1, dy * 0.0016))))); dirty = true; }, { passive: false });
    cv.addEventListener("dblclick", e => { e.preventDefault(); frameAll(); });
  }

  /* ======================= evaluation ======================= */
  const firstOut = (vals, n) => {
    const d = app.DEFS[n.type], v = vals && vals.get(n.id); if (!d || !v) return null;
    for (const o of d.outputs) if (o.t === "m" || o.t === "c") { if (v[o.n] != null) return v[o.n]; }
    return d.outputs.length ? v[d.outputs[0].n] : null;
  };
  const kindOf = v => AF.mesh.isMesh(v) ? "mesh" : AF.mesh.isCurve(v) ? "curve" : "none";
  const titleOf = id => { const n = app.node ? app.node(id) : app.P.nodes.find(x => x.id === id); return n && app.DEFS[n.type] ? app.DEFS[n.type].title : "node"; };

  function evaluate(t) {
    const P = app.P;
    let res;
    const t0 = performance.now();
    try { res = AF.evalMeshGraph({ nodes: P.nodes, links: P.links }, app.DEFS, { t, loop: P.meshLoop !== false }); }
    catch (e) { res = { values: new Map(), errors: new Map([[-1, e.message || String(e)]]) }; }
    if (!res.upstream) res.upstream = new Set();
    lastEval = res;
    animated = P.nodes.some(n => { const d = app.DEFS[n.type]; return d && d.domain === "mesh" && (((d.animated || d.anim) && !(d.still && d.still(n))) || (AF.anim && AF.anim.has(n))); });   // animated settings (node.anim) count too
    evCount++; evCost = performance.now() - t0;
  }
  const okIdx = new WeakMap();
  function pickShown() {
    const P = app.P, res = lastEval;
    if (previewId != null && !P.nodes.some(n => n.id === previewId)) previewId = null;
    let id = null, value = null, msg = "";
    if (previewId != null) { id = previewId; value = firstOut(res.values, app.P.nodes.find(n => n.id === id)); }
    else {
      const out = P.nodes.find(n => n.type === "meshout"), l = out && P.links.find(k => k.to === out.id && k.ti === "mesh");
      if (!out) msg = "Add a <b>Mesh Output</b> node.";
      else if (!l) msg = "Plug a mesh into the <b>Mesh</b> pin of <b>Mesh Output</b>.";
      else { id = l.from; const v = res.values.get(l.from); value = v ? v[l.fo] : null; }
    }
    let err = id != null ? res.errors.get(id) : null, errId = id;
    const rootErr = () => [...res.errors.entries()].find(([k]) => !res.upstream.has(k) && !/^Plug /.test(res.errors.get(k))) || [...res.errors.entries()].find(([k]) => !res.upstream.has(k));
    if ((err && res.upstream.has(id)) || (id != null && !err && value == null && res.errors.size)) { const f = rootErr(); if (f) { errId = f[0]; err = f[1]; } }
    let waitOnly = false;
    if (err && /^Plug /.test(err)) { waitOnly = true; msg = `<b>${esc(titleOf(errId))}</b> needs an input<br>${esc(err)}`; }
    else if (err) msg = `<b>Error in ${esc(errId === -1 ? "the graph" : titleOf(errId))}</b><br>${esc(err)}`;
    let kind = kindOf(value);
    if (kind === "mesh") {
      const nv = value.positions.length / 3, idx = value.indices; let bad = false;
      if (okIdx.get(idx) !== nv) { for (let i = 0; i < idx.length; i++) if (idx[i] >= nv) { bad = true; break; } if (!bad) okIdx.set(idx, nv); }   // checked once per result
      if (bad) { kind = "none"; value = null; msg = `<b>Invalid mesh</b><br>${esc(titleOf(id))} returned triangle indices past its vertex count.`; }
      else if (!idx.length && !msg) msg = "This mesh is empty (0 triangles).";
    } else if (kind === "none" && id != null && !msg) msg = `<b>${esc(titleOf(id))}</b> gives no mesh or curve.`;
    const was = shown, ghosts = AF.witnessList ? AF.witnessList(P, res.values).length : 0;
    shown = { id, value, kind, msg, isErr: (!!err && !waitOnly) || /Invalid/.test(msg), ver: evVer, prev: previewId, ghosts };
    if (R) { if (kind === "mesh") { R.setMesh(value); R.setCurve(null); } else if (kind === "curve") { R.setMesh(null); R.setCurve(value); } else { R.setMesh(null); R.setCurve(null); } }
    // auto-frame: first mesh, preview change, or a new project whose mesh is far from the current view
    const key = previewId == null ? "out:" + id : String(previewId);
    if (kind !== "none") {
      let need = framedFor !== key;
      if (!need && app.P !== lastP) { const b = boundsOf(value), r = Math.max(1, 0.5 * Math.hypot(b.size[0], b.size[1], b.size[2]));
        need = Math.hypot(b.center[0] - cam.target[0], b.center[1] - cam.target[1], b.center[2] - cam.target[2]) > cam.dist || r > cam.dist * 1.5 || r < cam.dist * 0.04; }
      if (need) frameAll(framedFor !== null || previewId != null);
      framedFor = key;
    }
    lastP = app.P;
    if (was.ver === evVer && was.prev === previewId && was.value === value && was.msg === msg && was.id === id && !ghosts && !was.ghosts) { decorateErrors(); return; }   // v119: the part on screen does not move: nothing to draw again
    updateInfo(); updateMsg(); updatePill(); decorateErrors(); dirty = uvDirty = true;
  }
  /* "waiting": the node only needs an input (unplugged) or fails because an input node failed: grey, not red */
  const isWait = id => { const m = lastEval && lastEval.errors.get(id); return m != null && (/^Plug /.test(m) || lastEval.upstream.has(id)); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const boundsMemo = new WeakMap();   // result objects are never modified: their bounds can be kept
  function boundsOf(v) {
    if (!v || typeof v !== "object") return boundsOf0(v);
    let b = boundsMemo.get(v); if (b === undefined) { b = boundsOf0(v); boundsMemo.set(v, b); } return b;
  }
  function boundsOf0(v) {
    if (AF.mesh.isMesh(v)) return AF.mesh.bounds(v);
    if (AF.mesh.isCurve(v) && v.points.length) { const p = new Float32Array(v.points.length * 3); v.points.forEach((q, i) => { p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; }); return AF.mesh.bounds({ positions: p }); }
    return null;
  }
  function frameAll(silent) {
    let b = shown.value ? boundsOf(shown.value) : null;
    // a mesh that grows from nothing (Grow Along) is a point on frame 0: frame what it becomes over the animation
    if (b && animated && Math.hypot(b.size[0], b.size[1], b.size[2]) < 2 && shown.id != null) {
      try { const n = app.P.nodes.find(k => k.id === shown.id);
        for (const t of [0.25, 0.5, 0.75, 0.999]) { const res = AF.evalMeshGraph({ nodes: app.P.nodes, links: app.P.links }, app.DEFS, { t, loop: app.P.meshLoop !== false });
          const v = n && firstOut(res.values, n), bb = v && (AF.mesh.isMesh(v) || AF.mesh.isCurve(v)) ? boundsOf0(v) : null; if (bb) b = unionB(b, bb); } } catch (e) { /* keep b */ }
    }
    // witness meshes count too, so the character and the effect are both in view
    if (AF.witnessList && lastEval) AF.witnessList(app.P, lastEval.values).forEach(g => { const bb = boundsOf(g.mesh); b = b ? unionB(b, bb) : bb; });
    if (b) frameCam(cam, b); else { cam.target = [0, 0, 0]; cam.dist = 300; }
    if (!silent) { cam.yaw = 0.62; cam.pitch = 0.38; }
    dirty = true;
  }
  const unionB = (a, c) => { const mn = a.min.map((v, k) => Math.min(v, c.min[k])), mx = a.max.map((v, k) => Math.max(v, c.max[k])); return { min: mn, max: mx, size: mx.map((v, k) => v - mn[k]), center: mx.map((v, k) => (v + mn[k]) / 2) }; };
  const fmtN = n => n.toLocaleString("en-US");
  const fmtL = v => { const a = Math.abs(v); return (a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1).replace(/\.0$/, "") : v.toFixed(2).replace(/\.?0+$/, "")) || "0"; };
  function updateInfo() {
    const el = app.infoEl; if (!el) return;
    const v = shown.value; let txt = "";
    if (shown.kind === "mesh") {
      const b = boundsOf(v), s = ueSize(b, S.exp.front);
      txt = `${fmtN(v.indices.length / 3)} tris · ${fmtN(v.positions.length / 3)} verts · ${fmtL(s[0])} × ${fmtL(s[1])} × ${fmtL(s[2])} cm`;
      el.title = `Triangles, vertices, and bounds in Unreal axes X × Y × Z (centimeters), with the front set in Export (${S.exp.front === "x" ? "+X" : "+Y"}).`;
    } else if (shown.kind === "curve") {
      let len = 0; const p = v.points; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
      if (v.closed && p.length > 2) len += Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1], p[0][2] - p[p.length - 1][2]);
      txt = `curve · ${fmtN(p.length)} points · ${fmtL(len)} cm${v.closed ? " · closed" : ""}`; el.title = "A curve: turn it into a mesh (Sweep, Ribbon…) before the Mesh Output.";
    } else { txt = shown.isErr ? "error" : "no mesh"; el.title = ""; }
    el.textContent = txt;
  }
  function updateMsg() {
    if (!msgEl) return;
    let m = shown.msg;
    if (!m && S.mat === "texture" && shown.kind === "mesh" && !sheet.ok) m = "No flipbook rendered yet. Open the <b>Flipbook</b> tab once, then come back: its sheet plays here.";
    else if (!m && shown.kind === "mesh" && !shown.value.uvs && S.mat !== "solid") m = "This mesh has no UVs: shown as Solid.";
    msgEl.hidden = !m; msgEl.innerHTML = m || ""; msgEl.classList.toggle("err", !!shown.isErr);
  }
  let pillKey = "";
  function updatePill() {
    if (!pill) return;
    const on = previewId != null, k = previewId + "|" + evVer + "|" + app.nodeEls.size; if (k === pillKey) return; pillKey = k;
    pill.hidden = !on; if (on) pill.innerHTML = `Previewing: <b>${esc(titleOf(previewId))}</b> <span aria-hidden="true">✕</span>`;
    app.nodeEls.forEach((el, k) => el.classList.toggle("previewing", on && k === previewId));
  }
  function decorateErrors() {
    const errs = lastEval ? lastEval.errors : new Map();
    for (const [id, box] of [...errEls]) { const el = app.nodeEls.get(id); if (!errs.has(id) || !el || !el.contains(box)) { box.remove(); if (el) el.classList.remove("err"); errEls.delete(id); } }
    errs.forEach((msg, id) => {
      const el = app.nodeEls.get(id); if (!el) return;
      const wait = isWait(id); el.classList.toggle("err", !wait); let box = errEls.get(id);
      if (!box) { box = $c("div", "mv-nerr"); box.setAttribute("role", "alert"); el.appendChild(box); errEls.set(id, box); }
      box.classList.toggle("wait", wait);
      if (box.textContent !== msg) box.textContent = msg;
    });
  }

  /* ======================= texture sheet ======================= */
  function checkSheet(force) {
    if (!app.getTextureSheet) return;
    let s; try { s = app.getTextureSheet(); } catch (e) { s = null; }
    const ok = !!(s && s.canvas && s.version && s.canvas.width > 0);
    const key = ok ? s.version + "|" + s.canvas.width + "x" + s.canvas.height : null;
    if (force || key !== sheet.key || ok !== sheet.ok) {
      const changed = key !== sheet.key;
      sheet = { ok, key, cols: ok ? Math.max(1, s.cols | 0) : 1, rows: ok ? Math.max(1, s.rows | 0) : 1, frames: ok ? Math.max(1, s.frames | 0) : 1, fps: ok ? s.fps : 30, canvas: ok ? s.canvas : null };
      if (changed) { dirty = uvDirty = true; updateMsg(); }
    }
  }

  /* ======================= drawing ======================= */
  const BG = [0.066, 0.066, 0.074];
  const AXC = { X: [1.0, 0.36, 0.36], Y: [0.49, 0.88, 0.37], Z: [0.36, 0.55, 1.0] };
  function gridAxisColors() { // grid line along internal X (z=0) and along internal Z (x=0), colored as the Unreal axis they become
    return S.exp.front === "x" ? { axX: AXC.Y, axZ: AXC.X } : { axX: AXC.X, axZ: AXC.Y };
  }
  function matParams(r, forThumb) {
    const o = { mat: 0, tex: null, sub: [1, 1, 0, 0], pan: [0, 0, 0], blend: 0 };
    const m = forThumb ? "solid" : S.mat;
    if (m === "solid") o.mat = 2;
    else if (m === "grid") { o.mat = 1; o.tex = r.texture("grid", gridCanvas(), "g", true, true); }
    else if (m === "texture" && sheet.ok) {
      o.mat = 3; o.tex = r.texture("sheet", sheet.canvas, sheet.key, false, false);
      const f = ((app.frame | 0) % sheet.frames + sheet.frames) % sheet.frames; o.sub = [sheet.cols, sheet.rows, f % sheet.cols, Math.floor(f / sheet.cols)];   // integer cell in JS
      const pu = S.panU * clock, pv = S.panV * clock; o.pan = [pu - Math.floor(pu), pv - Math.floor(pv), (S.panU || S.panV) ? 1 : 0];
      o.blend = S.blend === "opaque" ? 0 : S.blend === "translucent" ? 1 : 2;
      if (!o.tex) { o.mat = 0; o.tex = r.texture("checker", checkerCanvas(), "c", true, true); }
    } else { o.mat = 0; o.tex = r.texture("checker", checkerCanvas(), "c", true, true); }
    return o;
  }
  function gridParams(c, dist) {
    const s = Math.pow(10, Math.floor(Math.log10(Math.max(0.1, dist * 0.08))));
    return { grid: true, gridC: [c[0], 0, c[2]], gridR: Math.max(dist * 3, s * 40), gridS: s };
  }
  function draw() {
    dirty = false;
    if (!cv.width || !cv.height) return;
    const m = camMatrices(cam, cv.width / cv.height), mp = matParams(R, false), b = shown.value && shown.kind !== "none" ? boundsOf(shown.value) : null;
    const rad = b ? Math.max(1, 0.5 * Math.hypot(b.size[0], b.size[1], b.size[2])) : 50;
    const ghosts = AF.witnessList && lastEval ? AF.witnessList(app.P, lastEval.values) : null;
    R.draw(Object.assign({ ghosts, vp: m.vp, eye: m.eye, light: m.light, twoSided: S.twoSided, vcol: S.vcol, face: S.normals, wire: S.wire, quads: false, normals: S.normals, normLen: rad * 0.07, bg: BG },
      mp, gridParams(cam.target, cam.dist), gridAxisColors()));
    drawGizmo(m);
  }
  let gizmoKey = "";
  function drawGizmo(m) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(104 * dpr), H = Math.round(100 * dpr);
    const k = [W, H, S.exp.front, ...m.right, ...m.up, ...m.back, document.fonts ? document.fonts.status : ""].join(); if (k === gizmoKey) return; gizmoKey = k;   // v119: only when the camera turns
    if (gz.width !== W || gz.height !== H) { gz.width = W; gz.height = H; }
    const x = gzx; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, 104, 100);
    const A = ueAxesInternal(S.exp.front), cx = 42, cy = 46, L = 25;
    const items = ["X", "Y", "Z"].map(k => ({ k, d: A[k], sx: V3.dot(A[k], m.right), sy: V3.dot(A[k], m.up), z: V3.dot(A[k], m.back) })).sort((a, b) => a.z - b.z);
    x.fillStyle = "rgba(24,24,27,.72)"; x.beginPath(); x.arc(cx, cy, L + 11, 0, 7); x.fill();
    x.lineCap = "round"; x.font = "800 10.5px Manrope, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    for (const it of items) {
      const c = AXC[it.k], col = `rgb(${c.map(v => Math.round(v * 255)).join(",")})`, ex = cx + it.sx * L, ey = cy - it.sy * L, fade = it.z < -0.2 ? 0.55 : 1;
      x.globalAlpha = 0.35; x.fillStyle = col; x.beginPath(); x.arc(cx - it.sx * L * 0.8, cy + it.sy * L * 0.8, 2.2, 0, 7); x.fill(); // negative end
      x.globalAlpha = fade; x.strokeStyle = col; x.lineWidth = 2.4; x.beginPath(); x.moveTo(cx, cy); x.lineTo(ex, ey); x.stroke();
      x.beginPath(); x.arc(ex, ey, 7, 0, 7); x.fill(); x.fillStyle = "#0e0e10"; x.fillText(it.k, ex, ey + 0.5);
    }
    x.globalAlpha = 1; x.fillStyle = "rgba(155,155,163,.95)"; x.font = "700 9px Manrope, sans-serif"; x.textAlign = "left";
    x.fillText("Unreal axes", 8, 94);
  }
  function applySize() {
    sizeDirty = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; dirty = true; }
    if (uvCv) { const uw = Math.round(uvCv.clientWidth * dpr), uh = Math.round(uvCv.clientHeight * dpr); if (uw && uh && (uvCv.width !== uw || uvCv.height !== uh)) { uvCv.width = uw; uvCv.height = uh; uvDirty = true; } }
  }

  /* ======================= UV panel ======================= */
  function drawUV() {
    uvDirty = false; if (!uvCtx || !uvCv.width) return;
    const x = uvCtx, W = uvCv.width, H = uvCv.height, mesh = shown.kind === "mesh" ? shown.value : null;
    const tex = S.mat === "texture" && sheet.ok ? sheet.canvas : S.mat === "grid" ? gridCanvas() : checkerCanvas();
    const fb = S.mat === "texture" && sheet.ok ? { cols: sheet.cols, rows: sheet.rows } : null;
    const k = mesh && [mesh.uvs, mesh.indices, tex, S.mat === "texture" ? sheet.key : "", fb && fb.cols + "x" + fb.rows, uvViewSt, W, H, window.devicePixelRatio];
    if (k && uvKey && k.every((v, i) => v === uvKey[i] || (i < 2 && sameList(v, uvKey[i])))) { uvKey = k; return; }   // same picture as the one on screen (v119: also when the mesh moves and its UVs do not)
    uvKey = k;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.fillStyle = "#111113"; x.fillRect(0, 0, W, H);
    if (!mesh) { uvKey = null; x.fillStyle = "#6c6c75"; x.font = `${Math.round(12 * W / Math.max(1, uvCv.clientWidth))}px Manrope, sans-serif`; x.textAlign = "center"; x.fillText(shown.kind === "curve" ? "A curve has no UVs yet" : "No mesh", W / 2, H / 2); return; }
    if (AF.uvView && AF.uvView.render) {
      try { x.save(); uvInfo = AF.uvView.render(x, mesh, { texture: tex, flipbook: fb, dpr: Math.min(2, window.devicePixelRatio || 1), quads: false, view: uvViewSt }); x.restore(); return; }
      catch (e) { x.restore(); uvKey = null; console.warn("uvView.render failed, using the simple UV view", e); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#111113"; x.fillRect(0, 0, W, H); }
    }
    drawUVFallback(x, mesh, tex, fb, W, H);
  }
  function drawUVFallback(x, mesh, tex, fb, W, H) {
    const pad = Math.round(Math.min(W, H) * 0.06), s = Math.min(W, H) - pad * 2, x0 = (W - s) / 2, y0 = (H - s) / 2;
    x.globalAlpha = 0.55; x.imageSmoothingEnabled = true; x.drawImage(tex, x0, y0, s, s); x.globalAlpha = 1;
    x.strokeStyle = "rgba(255,255,255,.25)"; x.lineWidth = 1; x.strokeRect(x0 + .5, y0 + .5, s - 1, s - 1);
    if (fb) { x.strokeStyle = "rgba(95,224,196,.45)"; x.beginPath(); for (let i = 1; i < fb.cols; i++) { const p = Math.round(x0 + i * s / fb.cols) + .5; x.moveTo(p, y0); x.lineTo(p, y0 + s); } for (let j = 1; j < fb.rows; j++) { const p = Math.round(y0 + j * s / fb.rows) + .5; x.moveTo(x0, p); x.lineTo(x0 + s, p); } x.stroke(); }
    const uv = mesh.uvs, idx = mesh.indices; if (!uv) return;
    x.strokeStyle = "rgba(170,155,255,.85)"; x.lineWidth = Math.max(1, Math.min(W, H) / 400); x.beginPath();
    const n = Math.min(idx.length, 180000);
    for (let i = 0; i + 2 < n; i += 3) {
      const a = idx[i] * 2, b = idx[i + 1] * 2, c = idx[i + 2] * 2;
      x.moveTo(x0 + uv[a] * s, y0 + (1 - uv[a + 1]) * s); x.lineTo(x0 + uv[b] * s, y0 + (1 - uv[b + 1]) * s); x.lineTo(x0 + uv[c] * s, y0 + (1 - uv[c + 1]) * s); x.closePath();
    }
    x.stroke();
  }

  /* ======================= node thumbnails ======================= */
  /* v95: a node is redrawn as soon as its mesh changes (before: a scan every 400 ms, so animated meshes moved at ~2.5 fps). All thumbnails of a
     frame are drawn side by side in one atlas canvas, read back once without waiting for the GPU (pixel buffer + fence), then put into their nodes. */
  const TT = 160, TCOLS = 8, TROWS = 4, TSLOTS = TCOLS * TROWS;
  let thumbCv = null, RTpbos = [];
  const thumbReads = [];
  /* v119: when the mesh moves, the picture of each result is kept with the result itself (mesh-core.js keeps the results of a loop): the second
     turn of the loop shows them again, nothing is drawn nor read back from the graphics card. thumbSeq: a late read never covers a newer picture. */
  const thumbKeep = new WeakMap(), thumbSeq = new WeakMap(); let seqN = 0;
  let hiddenAt = -1e9; const hiddenNow = new Set();
  function graphRect() { const el = app.nodeEls.values().next().value, g = el && el.closest(".graph"); return g ? g.getBoundingClientRect() : null; }
  function finishReads() {
    if (!RT) return true; const gl = RT.gl;
    while (thumbReads.length && gl.clientWaitSync(thumbReads[0].fence, 0, 0) !== gl.TIMEOUT_EXPIRED) {
      const Rd = thumbReads.shift(); gl.deleteSync(Rd.fence); RTpbos.push(Rd.pbo);
      const Wc = thumbCv.width, Hr = Rd.rows * TT, px = new Uint8Array(Wc * Hr * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, Rd.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      for (const [ctx, tx, ty, W, H, val, seq] of Rd.copies) {
        if (!ctx.canvas.isConnected) continue;
        const im = new ImageData(W, H), d = im.data, y0 = Hr - ty - H;
        for (let r = 0; r < H; r++) { const o = ((y0 + H - 1 - r) * Wc + tx) * 4; d.set(px.subarray(o, o + W * 4), r * W * 4); }   // GL rows go up
        if (animated && val) thumbKeep.set(val, { im, front: S.exp.front });
        if ((thumbSeq.get(ctx) || 0) <= seq) ctx.putImageData(im, 0, 0);
      }
    }
    return thumbReads.length < 2;
  }
  function pumpThumbs(ts) {
    if (thumbEvalVer !== evCount) { thumbEvalVer = evCount;   // a new evaluation: redraw the nodes whose result changed, now
      app.thumbCtx.forEach((ctx, id) => { const n = app.node(id), k = n && lastEval ? [firstOut(lastEval.values, n), lastEval.errors.get(id), isWait(id)] : null, o = thumbVal.get(id);
        if (!k || !o || k[0] !== o[0] || k[1] !== o[1] || k[2] !== o[2]) { thumbDrawn.delete(id); thumbVal.set(id, k); thumbPending.add(id); } }); }   // same result object (memoized evaluation): keep the thumbnail
    if (ts - lastThumbScan > 400) {   // nodes added, scrolled into view, rebuilt
      lastThumbScan = ts;
      app.thumbCtx.forEach((ctx, id) => { const d = thumbDrawn.get(id); if (!d || d !== ctx) thumbPending.add(id); });
    }
    const room = finishReads(); if (!thumbPending.size) return;
    if (animated) for (const id of [...thumbPending]) { const ctx = app.thumbCtx.get(id), n = app.node(id), v = ctx && n && lastEval && !lastEval.errors.get(id) ? firstOut(lastEval.values, n) : null, k = v && typeof v === "object" ? thumbKeep.get(v) : null;
      if (k && k.front === S.exp.front && k.im.width === Math.min(TT, ctx.canvas.width) && k.im.height === Math.min(TT, ctx.canvas.height)) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.putImageData(k.im, 0, 0); thumbSeq.set(ctx, ++seqN); thumbPending.delete(id); thumbDrawn.set(id, ctx); } }
    if (!room || !thumbPending.size) return;
    if (ts - hiddenAt > 400 || ts < hiddenAt || !animated) { hiddenAt = ts; hiddenNow.clear(); const gr = graphRect();   // which nodes are out of the graph window: measured when the graph changes, every 400 ms during the playback
      if (gr) app.thumbCtx.forEach((c, id) => { const el = app.nodeEls.get(id); if (!el) return; const r = el.getBoundingClientRect(); if (r.right < gr.left || r.left > gr.right || r.bottom < gr.top || r.top > gr.bottom || !r.width) hiddenNow.add(id); }); }
    const t0 = performance.now(), copies = [];
    for (const id of [...thumbPending]) {
      if (copies.length >= TSLOTS) break;
      const ctx = app.thumbCtx.get(id), n = app.P.nodes.find(k => k.id === id), d = n && app.DEFS[n.type];
      if (!ctx || !d || d.domain !== "mesh") { thumbPending.delete(id); if (ctx) thumbDrawn.set(id, ctx); continue; }
      if (hiddenNow.has(id)) { thumbPending.delete(id); thumbDrawn.set(id, "hidden"); continue; }
      if (ts - lastEditTs < 250) { const v = firstOut(lastEval && lastEval.values, n); if (v && v.positions && v.positions.length > 60000) continue; }   // big mesh while a value is being dragged: later
      drawThumb(ctx, n, copies); thumbPending.delete(id); thumbDrawn.set(id, ctx);
      if (performance.now() - t0 > 10) break;   // time budget per frame
    }
    if (copies.length && RT) {
      const gl = RT.gl, rows = Math.ceil(copies.length / TCOLS), pbo = RTpbos.pop() || gl.createBuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, thumbCv.width * rows * TT * 4, gl.STREAM_READ);
      gl.readPixels(0, thumbCv.height - rows * TT, thumbCv.width, rows * TT, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      thumbReads.push({ pbo, fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), copies, rows }); gl.flush();
    }
  }
  function drawThumb(ctx, n, copies) {
    const W = Math.min(TT, ctx.canvas.width), H = Math.min(TT, ctx.canvas.height), err = lastEval && lastEval.errors.get(n.id), v = firstOut(lastEval && lastEval.values, n), kind = kindOf(v), q = ++seqN;
    thumbSeq.set(ctx, q);
    if (!RT) { thumbCv = document.createElement("canvas"); thumbCv.width = TCOLS * TT; thumbCv.height = TROWS * TT; try { RT = makeRenderer(thumbCv, true); } catch (e) { RT = null; } }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (err || kind === "none" || !RT) {
      ctx.fillStyle = "#111113"; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const wait = !!err && isWait(n.id), plug = wait && /^Plug /.test(err);   // unplugged / waiting: neutral, not an error
      ctx.fillStyle = err && !wait ? "#ff6f8a" : "#6c6c75"; ctx.font = `800 ${Math.round(W * 0.2)}px Manrope, sans-serif`; ctx.fillText(plug ? "+" : wait ? "…" : err ? "!" : "–", W / 2, H / 2 - W * 0.06);
      ctx.font = `600 ${Math.round(W * 0.075)}px Manrope, sans-serif`; ctx.fillText(plug ? "needs an input" : wait ? "waiting" : err ? "error" : "no output", W / 2, H / 2 + W * 0.14); return;
    }
    const slot = copies.length, tx = (slot % TCOLS) * TT, ty = Math.floor(slot / TCOLS) * TT;
    if (kind === "mesh") { RT.setMesh(v); RT.setCurve(null); } else { RT.setMesh(null); RT.setCurve(v); }
    const b = boundsOf(v), tc = { yaw: 0.62, pitch: 0.42, dist: 300, target: [0, 0, 0] }; frameCam(tc, b); tc.dist *= 0.92;
    const m = camMatrices(tc, W / H);
    RT.draw(Object.assign({ vp: m.vp, eye: m.eye, light: m.light, twoSided: true, face: false, wire: false, normals: false, bg: BG, rect: [tx, thumbCv.height - ty - H, W, H] },
      matParams(RT, true), gridParams(tc.target, tc.dist), gridAxisColors()));
    copies.push([ctx, tx, ty, W, H, v, q]);
    RT.setMesh(null); RT.setCurve(null);
  }

  /* ======================= pump ======================= */
  function init() {
    if (R || glFailed || !cv) return;
    try { R = makeRenderer(cv, false); } catch (e) { console.error(e); R = null; }
    if (!R) { glFailed = true; msgEl.hidden = false; msgEl.classList.add("err"); msgEl.innerHTML = "<b>WebGL 2 is not available</b><br>The 3D view needs WebGL 2. Export still works."; return; }
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); }, false);
    cv.addEventListener("webglcontextrestored", () => { R = null; glFailed = false; init(); evVer = -1; shown.ver = null; }, false);
  }
  function pump(ts) {
    if (!app || !cv) return;
    if (!R && !glFailed) init();
    const dt = lastTs ? Math.min(100, Math.max(0, ts - lastTs)) : 16; lastTs = ts;
    if (app.playing) clock += dt / 1000;
    if (sizeDirty) applySize();
    const v = app.version;
    if (v !== evVer) {
      evVer = v; const t = app.frameT(app.frame); evT = t; evaluate(t); pickShown();
    } else if (animated) {   // playing or scrubbing; idle (no animation, or paused on a frame) costs nothing
      const t = app.frameT(app.frame);
      if (t !== evT && ts - lastAnimEval >= Math.min(250, evCost * 2)) { evT = t; lastAnimEval = ts; evaluate(t); pickShown(); }   // heavy graphs: at most one evaluation per 2× its cost
    }
    if (ts - lastSheetCheck > 1000) { lastSheetCheck = ts; checkSheet(false); }
    if (S.mat === "texture" && sheet.ok && shown.kind === "mesh") {
      const f = app.frame; if (f !== lastFrame) { lastFrame = f; dirty = true; }
      if (app.playing && (S.panU || S.panV)) dirty = true;
    }
    const editing = v !== lastSeenVer; lastSeenVer = v;   // the graph changed this frame (slider, curve drag)
    if (editing) lastEditTs = ts;
    pumpThumbs(ts);
    if (uvDirty && (!editing || ts - lastUvTs > 150)) { lastUvTs = ts; drawUV(); }
    if (dirty && R) draw();
  }

  function setPreview(id) {
    let next = null;
    if (id != null && app) {
      const n = app.P.nodes.find(k => k.id === id), d = n && app.DEFS[n.type];
      if (d && d.domain === "mesh" && !d.isOutput && d.outputs.length && previewId !== id) next = id;
    }
    if (next === previewId) { updatePill(); return; }
    previewId = next;
    if (lastEval && app) pickShown();
  }

  /* ======================= export ======================= */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  /* store-only zip (no compression) */
  /* ======================= Vertex Animation Texture (VAT) =======================
   * Evaluates the mesh at every frame of the timeline, keeps the vertex order (fixed topology), and writes:
   *  <base>.glb          the rest pose (the frame where the mesh is biggest), UV channel 1 = (vertex index + 0.5) / count, 0.5
   *  <base>_VAT_P.png    16-bit RGBA: one column per vertex, one row per frame (top = first frame); RGB = offset from the rest pose,
   *                      in Unreal axes (X fwd, Y right, Z up) and cm, remapped from [Min, Max] to [0, 1]
   *  <base>_VAT_N.png    8-bit: the normal of each vertex at each frame, Unreal axes, * 0.5 + 0.5
   *  <base>_VAT.txt      bounds + material / Niagara recipe */
  async function png16(w, h, u16) {   // RGBA, 16 bits per channel (big-endian as PNG wants)
    const stride = w * 8 + 1, raw = new Uint8Array(stride * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) { const v = u16[(y * w * 4) + x], o = y * stride + 1 + x * 2; raw[o] = v >> 8; raw[o + 1] = v & 255; }
    return pngWrap(w, h, raw, 16);
  }
  async function png8(w, h, u8) { const stride = w * 4 + 1, raw = new Uint8Array(stride * h); for (let y = 0; y < h; y++) raw.set(u8.subarray(y * w * 4, (y + 1) * w * 4), y * stride + 1); return pngWrap(w, h, raw, 8); }
  async function pngWrap(w, h, raw, depth) {
    const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
    const chunk = (type, data) => { const b = new Uint8Array(12 + data.length), dv = new DataView(b.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) b[4 + i] = type.charCodeAt(i); b.set(data, 8);
      dv.setUint32(8 + data.length, crc32(b.subarray(4, 8 + data.length))); return b; };
    const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer); dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = depth; ihdr[9] = 6;
    const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", z), chunk("IEND", new Uint8Array(0))];
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); return out;
  }
  function meshAt(t) {
    evaluate(t);
    const P = app.P, out = P.nodes.find(n => n.type === "meshout"), l = out && P.links.find(k => k.to === out.id && k.ti === "mesh");
    if (!l) throw new Error("Plug a mesh into the Mesh Output node first.");
    const e = lastEval.errors.get(l.from); if (e) throw new Error(`${titleOf(l.from)}: ${e}`);
    const v = lastEval.values.get(l.from), m = v ? v[l.fo] : null; if (!AF.mesh.isMesh(m) || !m.indices.length) throw new Error("The Mesh Output has no mesh at some frame.");
    return m;
  }
  /* v140: the same data for the Effect workspace: rest mesh as FBX (UV channel 1 = the column of the vertex) + the two textures. The effect may read the frames between two rows */
  async function vatFiles(base) {
    const d = await vatData({ front: "x", scale: 1 }, 96), tb = base.replace(/^SM_/, "T_"); if (d.nv > 8192) throw new Error(`VAT supports up to 8192 vertices (${base} has ${d.nv}). Lower the segments.`);
    const fbx = AF.fbx.build(prepareMesh(d.restMesh, Object.assign({}, XP_DEF), "fbx"), base).data, png = u8 => new Blob([u8], { type: "image/png" });
    return { nv: d.nv, frames: d.N, loop: d.loop, min: d.mn, max: d.mx, files: [{ name: base + ".fbx", blob: new Blob([fbx], { type: "application/octet-stream" }) }, { name: tb + "_VAT_P.png", blob: png(await png16(d.nv, d.N, d.P16)) }, { name: tb + "_VAT_N.png", blob: png(await png8(d.nv, d.N, d.N8)) }], P: tb + "_VAT_P.png", N: tb + "_VAT_N.png" };
  }
  async function vatData(o, cap) {
    const P = app.P, N = Math.min(cap || 240, Math.max(2, P.meshFrames | 0)), loop = P.meshLoop !== false, frames = [];
    try { for (let f = 0; f < N; f++) { const m = meshAt(loop ? f / N : f / (N - 1));
        frames.push({ pos: Float32Array.from(m.positions), nrm: m.normals && m.normals.length === m.positions.length ? Float32Array.from(m.normals) : AF.mesh.computeNormals({ positions: m.positions, indices: m.indices }).normals, m }); } }
    finally { try { evaluate(app.frameT(app.frame)); } catch (e) {} evVer = -1; dirty = true; }
    const nv = frames[0].pos.length / 3, idx0 = frames[0].m.indices;
    if (nv > 8192) throw new Error(`VAT supports up to 8192 vertices (this mesh has ${nv}). Lower the segments.`);
    for (const fr of frames) { const I = fr.m.indices; if (fr.pos.length !== nv * 3 || I.length !== idx0.length || I.some((v, i) => v !== idx0[i])) throw new Error("The number of vertices changes during the animation (an animated Segments or Count?). A VAT needs the same vertices on every frame."); }
    const size = fr => { const b = AF.mesh.bounds({ positions: fr.pos, indices: idx0 }); return Math.hypot(b.size[0], b.size[1], b.size[2]); };
    let rest = 0; frames.forEach((fr, i) => { if (size(fr) > size(frames[rest]) + 1e-6) rest = i; });
    const A = ueAxesInternal(o.front), sc = +o.scale || 1, ue = (x, y, z) => [(A.X[0] * x + A.X[1] * y + A.X[2] * z) * sc, (A.Y[0] * x + A.Y[1] * y + A.Y[2] * z) * sc, (A.Z[0] * x + A.Z[1] * y + A.Z[2] * z) * sc];
    const R = frames[rest].pos, off = new Float32Array(N * nv * 3), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    frames.forEach((fr, f) => { for (let i = 0; i < nv; i++) { const d = ue(fr.pos[i * 3] - R[i * 3], fr.pos[i * 3 + 1] - R[i * 3 + 1], fr.pos[i * 3 + 2] - R[i * 3 + 2]);
      for (let k = 0; k < 3; k++) { off[(f * nv + i) * 3 + k] = d[k]; if (d[k] < mn[k]) mn[k] = d[k]; if (d[k] > mx[k]) mx[k] = d[k]; } } });
    for (let k = 0; k < 3; k++) if (!(mx[k] - mn[k] > 1e-4)) { mn[k] -= 0.5; mx[k] += 0.5; }
    const P16 = new Uint16Array(N * nv * 4), N8 = new Uint8Array(N * nv * 4);
    frames.forEach((fr, f) => { for (let i = 0; i < nv; i++) { const q = f * nv + i;
      for (let k = 0; k < 3; k++) P16[q * 4 + k] = Math.round((off[q * 3 + k] - mn[k]) / (mx[k] - mn[k]) * 65535);
      P16[q * 4 + 3] = 65535;
      const q3 = i * 3, S = Math.hypot(fr.nrm[q3], fr.nrm[q3 + 1], fr.nrm[q3 + 2]) > 1e-3 ? fr.nrm : frames[rest].nrm, n = ue(S[q3], S[q3 + 1], S[q3 + 2]), l = Math.hypot(n[0], n[1], n[2]) || 1;
      for (let k = 0; k < 3; k++) N8[q * 4 + k] = Math.round((n[k] / l * 0.5 + 0.5) * 255); N8[q * 4 + 3] = 255; } });
    const m0 = frames[rest].m, uv2 = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { uv2[i * 2] = (i + 0.5) / nv; uv2[i * 2 + 1] = 0.5; }
    const restMesh = Object.assign({}, m0, { positions: frames[rest].pos, normals: frames[rest].nrm, uv2 });
    return { nv, N, loop, mn, mx, P16, N8, rest, restMesh };
  }
  async function buildVAT(o) {
    const { nv, N, loop, mn, mx, P16, N8, rest, restMesh } = await vatData(o), base = (o.name || meshBaseName()).replace(/[^A-Za-z0-9_\-]+/g, "_").slice(0, 64) || "SM_Mesh", tb = base.replace(/^SM_/, "T_");
    const glb = buildGLB(restMesh, Object.assign({}, o, { normals: true, uvs: true, uv2: true }), base), enc = new TextEncoder(), f2 = v => (Math.round(v * 1000) / 1000).toFixed(3);
    const fps = Math.max(1, +app.P.fps || 30), dur = N / fps;
    const pad = (v, w) => { const s = f2(v); return " ".repeat(Math.max(0, w - s.length)) + s; }, ext = k => Math.ceil(Math.max(Math.abs(mn[k]), Math.abs(mx[k])));
    const notes = [`${base} - Vertex Animation Texture (VAT) from VFX All-in-One`, `Step-by-step tutorial: "VAT: from VFX All-in-One to Unreal".`, ``,
      `=====================================================================`,
      ` 1. THE VALUES TO TYPE IN UNREAL`,
      `    (Material Instance of MM_VAT, group "VAT" - or the nodes of your own material)`,
      `=====================================================================`,
      `  FPS       = ${fps}            frames per second of the animation`,
      `  NbImages  = ${N}            number of frames (rows of the textures)`,
      `  VAT_Min   = R ${pad(mn[0], 9)}   G ${pad(mn[1], 9)}   B ${pad(mn[2], 9)}    -> Lerp A`,
      `  VAT_Max   = R ${pad(mx[0], 9)}   G ${pad(mx[1], 9)}   B ${pad(mx[2], 9)}    -> Lerp B`,
      `  VAT_P     = ${tb}_VAT_P   (positions)`,
      `  VAT_N     = ${tb}_VAT_N   (normals)`,
      `  Animation : ${N} frames at ${fps} fps = ${dur.toFixed(2)} s, ${loop ? "loops" : "one-shot (clamp the frame to " + (N - 1) + " instead of looping)"}.`,
      `  Min / Max are in cm, Unreal axes (R = X, G = Y, B = Z). Type negative numbers as they are.`,
      `  An axis that does not move gets -0.5 / 0.5: that is normal (a small margin so the texture stays valid).`, ``,
      `=====================================================================`,
      ` 2. FILES IN THIS ZIP`,
      `=====================================================================`,
      `  ${base}.glb         the mesh at rest (frame ${rest + 1} of ${N}), ${nv} vertices.`,
      `                      UV channel 1 = vertex index: U = (index + 0.5) / ${nv}.`,
      `  ${tb}_VAT_P.png     ${nv} x ${N} px, 16-bit. Column = vertex, row = frame (top row = frame 1).`,
      `                      RGB = offset from the rest pose, remapped from [Min, Max] to [0, 1].`,
      `  ${tb}_VAT_N.png     ${nv} x ${N} px, 8-bit. RGB = vertex normal * 0.5 + 0.5 (Unreal axes).`, ``,
      `=====================================================================`,
      ` 3. IMPORT SETTINGS`,
      `=====================================================================`,
      `  MESH (${base}.glb)`,
      `    At import ............ Generate Lightmap UVs: OFF   (otherwise it overwrites UV channel 1)`,
      `    Static Mesh Editor ... LOD 0 > Build Settings > Use Full Precision UVs: ON  (then Apply Changes)`,
      `                           Nanite: OFF   (it can reorder the vertices)`,
      `                           Positive Bounds Extension = (${ext(0)}, ${ext(1)}, ${ext(2)})`,
      `                           Negative Bounds Extension = (${ext(0)}, ${ext(1)}, ${ext(2)})   (so it is not culled while it moves)`,
      `  TEXTURE ${tb}_VAT_P`,
      `    Compression Settings = HDR (RGBA16F)   sRGB = OFF   Filter = Nearest`,
      `    Mip Gen Settings = NoMipmaps   X / Y Tiling = Clamp   Never Stream = ON`,
      `  TEXTURE ${tb}_VAT_N`,
      `    Compression Settings = VectorDisplacementmap (RGBA8)  - NOT Normalmap`,
      `    sRGB = OFF   Filter = Nearest   Mip Gen Settings = NoMipmaps   X / Y Tiling = Clamp   Never Stream = ON`,
      `  In the material, both Texture Samples: Sampler Type = Linear Color, Sampler Source = From texture asset.`, ``,
      `=====================================================================`,
      ` 4. THE MATERIAL (node by node)`,
      `=====================================================================`,
      `  Material details: Two Sided ON, Tangent Space Normal OFF.`,
      `  a. Frame  = Floor( Frac( Time * FPS / NbImages ) * NbImages )`,
      `  b. UV     = Append( TexCoord[Coordinate Index 1].R ,  (Frame + 0.5) / NbImages )`,
      `  c. Offset = Transform Vector Local->World( Lerp( VAT_Min, VAT_Max, Texture Sample VAT_P (UV).RGB ) )   -> World Position Offset`,
      `  d. Normal = VertexInterpolator( Transform Vector Local->World( Texture Sample VAT_N (UV).RGB * 2 - 1 ) )   -> Normal`,
      `     (the VertexInterpolator makes every vertex read its own column; without it the shading steps)`,
      `     (the Transform keeps the motion right when the actor or the particle is rotated or scaled)`,
      `  Unlit or additive material (most slashes)? Skip d: one texture read per vertex instead of two.`, ``,
      `=====================================================================`,
      ` 5. NIAGARA`,
      `=====================================================================`,
      `  Mesh Renderer with ${base} and the material. To start each particle at frame 0:`,
      `  Dynamic Parameter Param 0 = Normalized Age, and in the material Frame = Min( Floor( Param0 * ${N} ), ${N - 1} ) instead of a.`,
      `  (the Min keeps the last frame when the age reaches exactly 1; the animation then plays once over the particle's life)`,
      `  The material needs "Used with Niagara Mesh Particles" (ticked automatically when you apply it).`, ``,
      `=====================================================================`,
      ` 6. IT DOES NOT WORK?`,
      `=====================================================================`,
      `  The mesh is torn apart ........ TexCoord Coordinate Index is 0 (must be 1), or Lightmap UVs overwrote UV 1.`,
      `  Wrong or shaky shapes ......... VAT_P not in HDR / sRGB ON / Filter not Nearest.`,
      `  Black or odd lighting ......... VAT_N in Normalmap, Sampler Type Normal, or Tangent Space Normal ON.`,
      `  Nothing moves ................. viewport not in Realtime (Ctrl+R), or the actor does not use the material.`,
      `  Disappears at some angles ..... Bounds Extension too small.`,
      `  Moves the wrong way ........... axes: front faces Unreal ${o.front === "x" ? "+X" : "+Y"}, Z up. Check the export Front setting.`].join("\r\n") + "\r\n";
    const files = [{ name: base + ".glb", data: glb }, { name: tb + "_VAT_P.png", data: await png16(nv, N, P16) }, { name: tb + "_VAT_N.png", data: await png8(nv, N, N8) }, { name: base + "_VAT.txt", data: enc.encode(notes) }];
    return { blob: zipStore(files), filename: base + "_VAT.zip", files: files.map(f => ({ name: f.name, size: f.data.length })), bounds: { min: mn, max: mx }, nv, frames: N, rest };
  }
  function zipStore(files) {
    const enc = new TextEncoder(), now = new Date(), parts = [], cen = [];
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = f.data, crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, off, true);
      cen.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    }
    const cenSize = cen.reduce((s, a) => s + a.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cenSize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  /* Converts the internal mesh to file axes. space "gltf": Y-up, meters. space "obj": Y-up or Z-up, centimeters. */
  function prepareMesh(m, o, space) {
    const nv = m.positions.length / 3, P = m.positions, N = m.normals && m.normals.length === P.length ? m.normals : AF.mesh.computeNormals({ positions: P, indices: m.indices }).normals;
    const s = (+o.scale || 1) * (space === "gltf" ? 0.01 : 1), zUp = space === "obj" && o.up === "z", fx = o.front === "x", flip = !!o.flip;
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3);
    const conv = (x, y, z, out, i, k) => {
      if (fx) { const t = x; x = z; z = -t; }          // +90° about up: front (+Z) -> +X of the file
      if (zUp) { const t = y; y = -z; z = t; }          // +90° about X: Y-up -> Z-up (right-handed)
      out[i] = x * k; out[i + 1] = y * k; out[i + 2] = z * k;
    };
    for (let i = 0; i < nv * 3; i += 3) {
      conv(P[i], P[i + 1], P[i + 2], pos, i, s);
      const sg = flip ? -1 : 1; conv(N[i] * sg, N[i + 1] * sg, N[i + 2] * sg, nrm, i, 1);
      const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]); if (!(l >= 1e-8)) { nrm[i] = 0; nrm[i + 1] = 1; nrm[i + 2] = 0; } else { nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }   // glTF needs unit normals
    }
    const idx = Uint32Array.from(m.indices);
    if (flip) for (let i = 0; i + 2 < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    const uv = m.uvs && m.uvs.length === nv * 2 ? Float32Array.from(m.uvs) : null, uv2 = m.uv2 && m.uv2.length === nv * 2 ? Float32Array.from(m.uv2) : null;
    // UV origin: bottom-left here and in OBJ (written as is); glTF uses top-left, so V' = 1 - V there
    if (space === "gltf") [uv, uv2].forEach(a => { if (a) for (let i = 1; i < a.length; i += 2) a[i] = 1 - a[i]; });
    const col = m.colors && m.colors.length === nv * 4 ? Float32Array.from(m.colors, v => v < 0 ? 0 : v > 1 ? 1 : v) : null;
    return { nv, pos, nrm: o.normals ? nrm : null, uv: o.uvs ? uv : null, uv2: o.uvs && o.uv2 ? uv2 : null, col: o.colors ? col : null, idx };
  }
  const fnum = v => { const r = Math.round(v * 1e5) / 1e5; return r === 0 ? "0" : String(r); };
  /* Weld: vertices at the same place with the same normal / UVs / color become one; triangles squashed to a line or a point are dropped.
     (glTF has one index per vertex, so a vertex on a UV seam must stay split there: that is normal, Unreal and Blender read it as one surface.) */
  const qk = (a, i, n) => { let k = ""; for (let j = 0; j < n; j++) k += fnum(a[i * n + j]) + ","; return k; };
  // same equality as qk (fnum rounds to 5 decimals; -0 and 0 both give "0"), without float-to-text: integers are much cheaper to key
  const qi = (a, i, n) => { let k = "" + Math.round(a[i * n] * 1e5); for (let j = 1; j < n; j++) k += "," + Math.round(a[i * n + j] * 1e5); return k; };
  function weld(d) {
    const map = new Map(), pmap = new Map(), remap = new Int32Array(d.nv).fill(-1), pid = new Uint32Array(d.nv); let nn = 0, np = 0; const keep = [];
    for (let i = 0; i < d.nv; i++) { const pk = qi(d.pos, i, 3); let q = pmap.get(pk); if (q === undefined) { q = np++; pmap.set(pk, q); } pid[i] = q; }
    const id = i => {   // only vertices used by a kept triangle are written
      if (remap[i] < 0) { const k = pid[i] + "|" + (d.nrm ? qi(d.nrm, i, 3) : "") + "|" + (d.uv ? qi(d.uv, i, 2) : "") + "|" + (d.uv2 ? qi(d.uv2, i, 2) : "") + "|" + (d.col ? qi(d.col, i, 4) : "");
        let r = map.get(k); if (r === undefined) { r = nn++; map.set(k, r); keep.push(i); } remap[i] = r; }
      return remap[i];
    };
    const tri = []; for (let t = 0; t + 2 < d.idx.length; t += 3) { const a = d.idx[t], b = d.idx[t + 1], c = d.idx[t + 2]; if (pid[a] === pid[b] || pid[b] === pid[c] || pid[a] === pid[c]) continue; tri.push(id(a), id(b), id(c)); }
    const pick = (arr, n) => { if (!arr) return null; const o = new Float32Array(nn * n); keep.forEach((src, dst) => { for (let j = 0; j < n; j++) o[dst * n + j] = arr[src * n + j]; }); return o; };
    return { nv: nn, pos: pick(d.pos, 3), nrm: pick(d.nrm, 3), uv: pick(d.uv, 2), uv2: pick(d.uv2, 2), col: pick(d.col, 4), idx: Uint32Array.from(tri) };
  }
  function buildOBJ(m, o, base) {
    const d = prepareMesh(m, o, "obj"), L = [];
    L.push(`# VFX All-in-One mesh export`, `# Units: 1 unit = ${fnum(1 / (+o.scale || 1))} cm before the scale option (scale ${fnum(+o.scale || 1)}). Unreal reads OBJ units as centimeters.`,
      `# Axes: ${o.up === "z" ? "Z-up" : "Y-up"} right-handed, front of the mesh along ${o.front === "x" ? "+X" : o.up === "z" ? "-Y" : "+Z"} of this file.${o.up === "z" ? " Written for Unreal 5 (Interchange reads OBJ as Z-up: file (x, y, z) -> Unreal (x, -y, z))." : " Y-up: for Blender / Maya; Unreal 5 would import it lying down."} Triangles counter-clockwise = front.`,
      `# ${d.nv} vertices, ${d.idx.length / 3} triangles`);
    if (o.mtl) L.push(`mtllib ${base}.mtl`);
    L.push(`o ${base}`);
    // OBJ keeps positions, UVs and normals in separate lists: each position is written once, so vertices on UV seams stay merged
    const used = new Uint8Array(d.nv); for (let i = 0; i < d.idx.length; i++) used[d.idx[i]] = 1;
    const uniq = (arr, n, tag) => { const m = new Map(), ix = new Uint32Array(d.nv), lines = []; for (let i = 0; i < d.nv; i++) { if (!used[i]) continue; const k = qi(arr, i, n); let r = m.get(k); if (r === undefined) { r = m.size + 1; m.set(k, r); let ln = tag; for (let j = 0; j < n; j++) ln += " " + fnum(arr[i * n + j]); lines.push(ln); } ix[i] = r; } return { ix, lines }; };
    const V = uniq(d.pos, 3, "v"), T = d.uv ? uniq(d.uv, 2, "vt") : null, Nn = d.nrm ? uniq(d.nrm, 3, "vn") : null;
    L.push(...V.lines); if (T) L.push(...T.lines); if (Nn) L.push(...Nn.lines);
    if (o.mtl) L.push(`usemtl M_${base.replace(/^SM_/, "")}`);
    L.push("s off");
    const fv = i => V.ix[i] + (T ? "/" + T.ix[i] : Nn ? "/" : "") + (Nn ? "/" + Nn.ix[i] : "");
    let nf = 0, nq = 0;
    const I = d.idx, qd = o.quads === true ? AF.mesh.quadPairs({ positions: d.pos, indices: I }) : null, done = new Uint8Array(I.length / 3);
    const same = (x, y) => V.ix[x] === V.ix[y] && (!T || T.ix[x] === T.ix[y]) && (!Nn || Nn.ix[x] === Nn.ix[y]);   // corner identical across the diagonal
    for (let t = 0; t < I.length / 3; t++) {
      if (done[t]) continue; done[t] = 1;
      const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; if (V.ix[a] === V.ix[b] || V.ix[b] === V.ix[c] || V.ix[a] === V.ix[c]) continue;   // no zero-area triangles
      const u = qd ? qd.pair[t] : -1;
      if (u >= 0 && !done[u]) {
        const k = qd.diag[t], ku = qd.diag[u], e0 = I[t * 3 + k], e1 = I[t * 3 + (k + 1) % 3], cc = I[t * 3 + (k + 2) % 3];
        const f0 = I[u * 3 + ku], f1 = I[u * 3 + (ku + 1) % 3], dd = I[u * 3 + (ku + 2) % 3];   // partner edge runs e1 -> e0
        if (same(e0, f1) && same(e1, f0)) { done[u] = 1; L.push(`f ${fv(e0)} ${fv(dd)} ${fv(e1)} ${fv(cc)}`); nf++; nq++; continue; }
      }
      L.push(`f ${fv(a)} ${fv(b)} ${fv(c)}`); nf++;
    }
    L[3] = `# ${V.lines.length} vertices, ${nf} faces (${nq} quads, ${nf - nq} triangles)`;
    return { obj: L.join("\n") + "\n", nv: V.lines.length, nf };
  }
  function buildMTL(base) {
    const mat = "M_" + base.replace(/^SM_/, "");
    return `# VFX All-in-One material (placeholder: build the real material in Unreal)\nnewmtl ${mat}\nKa 0 0 0\nKd 0.8 0.8 0.8\nKs 0 0 0\nNs 10\nd 1\nillum 1\n`;
  }
  function buildGLB(m, o, base) {
    const d = weld(prepareMesh(m, o, "gltf")), views = [], accessors = [], chunks = []; let off = 0;
    if (!d.idx.length) throw new Error(FLAT_MSG);   // every triangle is flat: a glTF accessor cannot have 0 elements
    const add = (arr, target, comp, type, count, extra) => {
      const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
      views.push(Object.assign({ buffer: 0, byteOffset: off, byteLength: bytes.length }, target ? { target } : {})); chunks.push([off, bytes]);
      off += bytes.length; off = (off + 3) & ~3;
      accessors.push(Object.assign({ bufferView: views.length - 1, componentType: comp, count, type }, extra || {})); return accessors.length - 1;
    };
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < d.pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = d.pos[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    const attributes = { POSITION: add(d.pos, 34962, 5126, "VEC3", d.nv, { min: mn, max: mx }) };
    if (d.nrm) attributes.NORMAL = add(d.nrm, 34962, 5126, "VEC3", d.nv);
    if (d.uv) attributes.TEXCOORD_0 = add(d.uv, 34962, 5126, "VEC2", d.nv);
    if (d.uv2) attributes.TEXCOORD_1 = add(d.uv2, 34962, 5126, "VEC2", d.nv);
    if (d.col) attributes.COLOR_0 = add(d.col, 34962, 5126, "VEC4", d.nv);
    const small = d.nv <= 65535, ind = small ? Uint16Array.from(d.idx) : d.idx;
    const indices = add(ind, 34963, small ? 5123 : 5125, "SCALAR", d.idx.length);
    const bin = new Uint8Array(off); chunks.forEach(([o2, b]) => bin.set(b, o2));
    const json = {
      asset: { version: "2.0", generator: "VFX All-in-One" },
      scene: 0, scenes: [{ name: base, nodes: [0] }], nodes: [{ name: base, mesh: 0 }],
      meshes: [{ name: base, primitives: [{ attributes, indices, material: 0, mode: 4 }] }],
      materials: [{ name: "M_" + base.replace(/^SM_/, ""), doubleSided: false, pbrMetallicRoughness: { baseColorFactor: [0.8, 0.8, 0.8, 1], metallicFactor: 0, roughnessFactor: 1 } }],
      buffers: [{ byteLength: bin.length }], bufferViews: views, accessors
    };
    let js = new TextEncoder().encode(JSON.stringify(json));
    const jl = (js.length + 3) & ~3; if (jl !== js.length) { const t = new Uint8Array(jl).fill(0x20); t.set(js); js = t; }
    const total = 12 + 8 + js.length + 8 + bin.length, out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20);
    const bo = 20 + js.length; dv.setUint32(bo, bin.length, true); dv.setUint32(bo + 4, 0x004E4942, true); out.set(bin, bo + 8);
    return out;
  }
  function exportNotes(o, base, hasObj, hasGlb, hasFbx, nParts) {
    const front = o.front === "x" ? "+X (Unreal forward)" : "+Y";
    return [`${base} - exported from VFX All-in-One`, ``,
      `WHAT IS IN THE FILES`,
      nParts ? `- ${nParts} separate pieces, one file each: ${base}_01 to ${base}_${String(nParts).padStart(2, "0")}. Pivot of each file: ${o.pivot === "keep" ? "kept where the piece is in the scene" : o.pivot === "bottom" ? "middle of the piece, resting on Z = 0" : "centre of the piece (it spins around itself as a Niagara mesh particle)"}. In Niagara, put them all in the Mesh Renderer's Meshes list and pick one per particle (Mesh Index, random).` : null,
      hasFbx ? `- ${nParts ? "Each " : base}.fbx: FBX 7.4 binary, Y-up right-handed (Maya style, the FBX default), 1 unit = 1 cm (x ${fnum(+o.scale || 1)}). Normals per corner, UVs (origin bottom-left, FBX standard)${o.uv2 ? ", UV 2" : ""}${o.colors ? ", vertex colors" : ""}, one material slot M_<name>. Unreal and Blender convert the axes on import, like the .glb.` : null,
      hasGlb ? `- ${base}.glb: glTF 2.0 binary. glTF is always Y-up, right-handed, in meters (the spec), so positions are cm x ${fnum(+o.scale || 1)} / 100. UV V is flipped to the glTF top-left origin.` : null,
      hasObj ? `- ${base}.obj${o.mtl ? " + .mtl" : ""}: ${o.up === "z" ? "Z-up" : "Y-up"}, right-handed, 1 unit = 1 cm (x ${fnum(+o.scale || 1)}). UV origin bottom-left (OBJ standard).` : null,
      `- The side of the mesh that faces you in the VFX All-in-One editor is written to face ${front} once in Unreal (Z up).`,
      `- UVs: the editor uses a bottom-left origin. OBJ keeps it (OBJ standard); in the .glb, V is written as 1 - V (glTF top-left origin). Unreal flips each format to its own top-left convention on import, so the texture lands as shown here (to verify).`,
      hasGlb ? `- .glb extras: second UV channel as TEXCOORD_1 (Unreal UV channel 1) and vertex colors as COLOR_0 (RGBA float, linear) when the mesh has them.` : null,
      hasObj ? `- The .obj has no vertex colors and no second UV channel (OBJ cannot carry them reliably): use the .glb for those.` : null,
      hasObj ? `- Vertices: the .obj writes each position once (UVs and normals in their own lists), so it opens in Blender with every vertex merged and the UV seams kept.${o.quads === true ? " Faces are quads wherever two triangles form a clean quad (Unreal triangulates them on import)." : ""}` : null,
      hasGlb ? `- Vertices: identical vertices are merged in the .glb, but glTF needs a separate vertex wherever the UVs or normals change (UV seam, center of a polar disc). Blender: tick "Merge Vertices" in the glTF import options (to verify on your version), or use the .obj. Unreal treats them as one surface either way.` : null,
      `- Triangles: counter-clockwise = front face${o.flip ? " (faces flipped at export: winding and normals reversed)" : ""}. Normals: ${o.normals ? "included" : "not included"}. UVs: ${o.uvs ? "included" : "not included"}.`,
      ``, `IMPORT INTO UNREAL ENGINE 5`,
      `1. Drag the ${hasFbx ? ".fbx" : hasGlb ? ".glb" : ".obj"} file${nParts ? "s" : ""} into the Content Browser (or Import). Each becomes a Static Mesh.${hasFbx ? " FBX dialog: Import Uniform Scale 1, Convert Scene on, Force Front XAxis off, Normal Import Method = Import Normals, Combine Meshes on." : ""}`,
      `2. Keep Import Uniform Scale = 1. Unreal converts glTF meters to centimeters by itself (checked on UE 5.8).`,
      `3. Keep the file's normals: legacy FBX dialog "Normal Import Method = Import Normals"; Interchange: leave "Recompute Normals" off (option names to verify per version).`,
      `4. Axes: leave Import Rotation at 0. Checked on UE 5.8 (Interchange, default options): the .glb lands Z-up with the front where you chose it${hasObj ? (o.up === "z" ? ", and so does the .obj (OBJ axes = Unreal)" : ". The .obj was written Y-up for Blender / Maya: Unreal 5 reads OBJ as Z-up, so it would come in lying down; re-export with OBJ axes = Unreal for Unreal") : ""}.`,
      `5. For VFX: use it in Niagara (Mesh Renderer) or on a Static Mesh Actor; for a flipbook material use the Flipbook node or Particle SubUV with the same columns x rows.`
    ].filter(l => l != null).join("\r\n") + "\r\n";
  }
  function meshBaseName() {
    const clean = t => (t + "").replace(/\([^)]*\)/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
    let b = app.P.meshName ? clean(app.P.meshName) : "";   // the mesh example loaded last (Butterfly, Slash…) names the export, not the project
    if (!b) try { b = app.fileBase().replace(/^T_/, "").replace(/_\d+x\d+$/, ""); } catch (e) {}
    if (!b) b = ((app.P.name || "Mesh") + "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
    return "SM_" + (b || "Mesh");
  }
  function outputMesh() {
    if (!lastEval || evVer !== app.version) { evaluate(app.frameT(app.frame)); evVer = -1; }
    const P = app.P, out = P.nodes.find(n => n.type === "meshout"), l = out && P.links.find(k => k.to === out.id && k.ti === "mesh");
    if (!l) return { err: "Plug a mesh into the Mesh Output node first." };
    const v = lastEval.values.get(l.from), m = v ? v[l.fo] : null, e = lastEval.errors.get(l.from);
    if (e) return { err: `${titleOf(l.from)}: ${e}` };
    if (!AF.mesh.isMesh(m)) return { err: AF.mesh.isCurve(m) ? "The Mesh Output gets a curve: turn it into a mesh first." : "The Mesh Output has no mesh." };
    if (!m.indices.length) return { err: "The mesh is empty (0 triangles)." };
    return { mesh: m };
  }
  /* returns { blob, filename, files } : used by the dialog and the tests */
  const FLAT_MSG = "every triangle of this mesh is flat (zero area), so there is nothing to export. Check its sizes (for example Inner radius above Outer radius).";
  function buildExport(o) {
    const r = outputMesh(); if (r.err) throw new Error(r.err);
    const base = (o.name || meshBaseName()).replace(/[^A-Za-z0-9_\-]+/g, "_").slice(0, 64) || "SM_Mesh", files = [], enc = new TextEncoder();
    const wantObj = o.fmt === "obj" || o.fmt === "both", wantGlb = o.fmt === "glb" || o.fmt === "both", wantFbx = o.fmt === "fbx";
    const parts = o.split ? meshParts(r.mesh) : null, list = parts ? parts.map((q, i) => ({ m: subMesh(r.mesh, q, o.pivot), name: base + "_" + String(i + 1).padStart(2, "0") })) : [{ m: r.mesh, name: base }];
    for (const it of list) {
      if (wantFbx) files.push({ name: it.name + ".fbx", data: AF.fbx.build(prepareMesh(it.m, o, "fbx"), it.name).data });
      if (wantGlb) files.push({ name: it.name + ".glb", data: buildGLB(it.m, o, it.name) });
      if (wantObj) { const ob = buildOBJ(it.m, o, it.name); if (!ob.nf) throw new Error(FLAT_MSG); files.push({ name: it.name + ".obj", data: enc.encode(ob.obj) }); if (o.mtl) files.push({ name: it.name + ".mtl", data: enc.encode(buildMTL(it.name)) }); }
    }
    if (o.raw) {   // v108 "Export file": the mesh file alone (a .zip only when there are several pieces)
      const ms = files.filter(f => /\.(fbx|glb|obj)$/.test(f.name));
      if (ms.length === 1) return { blob: new Blob([ms[0].data], { type: "application/octet-stream" }), filename: ms[0].name, files: ms.map(f => ({ name: f.name, size: f.data.length })) };
      return { blob: zipStore(ms), filename: base + ".zip", files: ms.map(f => ({ name: f.name, size: f.data.length })) };
    }
    files.push({ name: "README_Unreal.txt", data: enc.encode(exportNotes(o, base, wantObj, wantGlb, wantFbx, parts ? list.length : 0)) });
    if (AF.unreal && AF.unreal.meshFiles) try { AF.unreal.meshFiles({ base, o, mesh: r.mesh, wantObj, wantGlb, files: files.filter(f => /\.(fbx|glb|obj)$/.test(f.name)).map(f => f.name) }).forEach(f => files.push(f)); } catch (e) { console.warn("unreal mesh sheet", e); }
    return { blob: zipStore(files), filename: base + ".zip", files: files.map(f => ({ name: f.name, size: f.data.length })) };
  }
  /* v98: separate pieces of the mesh (Merge inputs, Debris chunks), checked: each one a range of vertices and of indices using only its own vertices */
  function meshParts(m) {
    const ps = m.parts; if (!Array.isArray(ps) || ps.length < 2) return null;
    const nv = m.positions.length / 3, I = m.indices;
    for (const q of ps) { if (!(q.v0 >= 0 && q.nv > 0 && q.v0 + q.nv <= nv && q.i0 >= 0 && q.ni > 0 && q.i0 + q.ni <= I.length && q.ni % 3 === 0)) return null;
      for (let k = q.i0; k < q.i0 + q.ni; k++) if (I[k] < q.v0 || I[k] >= q.v0 + q.nv) return null; }
    return ps;
  }
  /* one piece as its own mesh; pivot: "center" (middle of its bounds: spins well as a Niagara mesh particle), "bottom" (middle, on Z = 0), "keep" (where it is) */
  function subMesh(m, q, pivot) {
    const sl = (a, n) => a ? a.slice(q.v0 * n, (q.v0 + q.nv) * n) : a;
    const o = { positions: sl(m.positions, 3), normals: sl(m.normals, 3), uvs: sl(m.uvs, 2), indices: Uint32Array.from(m.indices.subarray(q.i0, q.i0 + q.ni), v => v - q.v0) };
    if (m.uv2) o.uv2 = sl(m.uv2, 2); if (m.colors) o.colors = sl(m.colors, 4);
    if (pivot !== "keep") { const b = AF.mesh.bounds(o), c = b.center, y = pivot === "bottom" ? b.min[1] : c[1], P = o.positions;
      for (let i = 0; i < P.length; i += 3) { P[i] -= c[0]; P[i + 1] -= y; P[i + 2] -= c[2]; } }
    return o;
  }
  /* v108: simplified mesh Export. Two big buttons: "Unreal Engine" (FBX + import notes; VAT when the mesh is animated)
     or "file" (FBX, GLB or OBJ alone). Kept: the name and, for a mesh made of pieces, one file per piece.
     Everything else uses the settings that are right for Unreal (cm, Z up, front +X, normals, UVs, vertex colors, UV 2). */
  const XP_DEF = { normals: true, uvs: true, colors: true, uv2: true, scale: 1, up: "z", objAxes90: true, front: "x", flip: false, mtl: true, quads: true, pivot: "center" };
  function exportDialog() {
    if (!app) return;
    const r = outputMesh();
    if (r.err) { app.toast(r.err); return; }
    const m = r.mesh, b = AF.mesh.bounds(m), nParts = (meshParts(m) || []).length, IC = AF.XP_ICON || {};
    let fmt = ["fbx", "glb", "obj"].includes(S.exp.fileFmt) ? S.exp.fileFmt : "fbx";
    const md = $c("div", "modal xp"); md.setAttribute("role", "dialog"); md.setAttribute("aria-label", "Export mesh");
    md.innerHTML = `<div class="box">
      <div class="xp-h"><b>Export mesh</b><span class="xp-sub">${animated ? "Animated mesh: Unreal gets the whole animation as a VAT" : "Static mesh, Unreal axes (X forward, Y right, Z up), in cm"}</span></div>
      <div class="xp-f">
        <label data-tip="Asset name. Unreal's convention for static meshes is the SM_ prefix. Letters, digits and _ only."><span>Name</span><input type="text" id="mvName" spellcheck="false" autocomplete="off"></label>
        ${nParts ? `<label data-tip="This mesh is made of ${nParts} separate pieces (Debris chunks, or the inputs of a Merge). One file per piece: SM_Name_01, _02…, each with its pivot at its centre, ready for a Niagara Mesh Renderer."><span>Pieces</span><select id="mvSplit"><option value="1">One file per piece</option><option value="0">One single mesh</option></select></label>` : "<span></span>"}
      </div>
      <p class="xp-info" id="mvInfo"></p>
      <div class="xp-go">
        <button type="button" class="xp-card xp-ue" id="mvGo" data-tip="${animated ? "Vertex Animation Texture: the mesh at rest + a position texture and a normal texture + a .txt with the values to type in your VAT material. Plays the animation in Unreal without a skeleton." : "A .zip with the .fbx (Unreal's classic format: cm, normals, UVs, UV 2, vertex colors) and a README with the import settings."}">
          <i>${IC.ue || ""}</i><b>Export for Unreal Engine</b><small>${animated ? "VAT: mesh + 2 textures + the values to type" : "FBX + import notes, axes already right"}</small><kbd>Enter</kbd></button>
        <button type="button" class="xp-card" id="mvFile" data-tip="Only the mesh file${animated ? ", frozen at the current frame" : ""}. FBX for Unreal, GLB or OBJ for Blender and other tools.">
          <i>${IC.file || ""}</i><b>Export <span id="mvFmtName">.fbx</span></b><small>The mesh file only${animated ? " (current frame)" : ""}</small></button>
      </div>
      <div class="xp-foot"><span class="xp-lab" data-tip="Format of the file-only export. FBX: Unreal's classic format (cm, normals, UVs, UV 2, vertex colors). GLB: glTF binary, for Blender and the web. OBJ: the most universal, without vertex colors or UV 2.">File format</span><span class="xp-seg" id="mvSeg">${["fbx", "glb", "obj"].map(f => `<button type="button" data-f="${f}">${f.toUpperCase()}</button>`).join("")}</span><span class="grow"></span><button class="btn" id="mvCancel" type="button">Cancel</button></div></div>`;
    document.body.appendChild(md);
    const q = s => md.querySelector(s);
    q("#mvName").value = meshBaseName(); if (q("#mvSplit")) q("#mvSplit").value = S.exp.split === false ? "0" : "1";
    const opts = extra => Object.assign({}, XP_DEF, { fmt, split: q("#mvSplit") ? q("#mvSplit").value === "1" : false, name: q("#mvName").value.trim() }, extra || {});
    const upd = () => {
      md.querySelectorAll("#mvSeg button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.f === fmt))); q("#mvFmtName").textContent = "." + fmt;
      const s = ueSize(b, "x"), split = q("#mvSplit") && q("#mvSplit").value === "1";
      q("#mvInfo").innerHTML = `<b>${fmtN(m.indices.length / 3)}</b> triangles · <b>${fmtN(m.positions.length / 3)}</b> vertices · <b>${fmtL(s[0])} × ${fmtL(s[1])} × ${fmtL(s[2])} cm</b> (X × Y × Z)` + (m.uvs ? "" : " · <b>no UVs</b>") + (previewId != null ? " · exports the Mesh Output, not the previewed node" : "") + (nParts && split ? ` · <b>${nParts} pieces</b>, one file each` : "");
    };
    md.querySelectorAll("#mvSeg button").forEach(x => x.onclick = () => { fmt = x.dataset.f; upd(); });
    if (q("#mvSplit")) q("#mvSplit").onchange = upd;
    upd();
    const close = () => md.remove();
    q("#mvCancel").onclick = close; md.onclick = e => { if (e.target === md && !md.classList.contains("working")) close(); };
    md.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); if (!md.classList.contains("working")) close(); } });
    q("#mvName").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); q("#mvGo").click(); } });
    const busy = (btn, t) => { md.classList.add("working"); q("#mvGo").disabled = q("#mvFile").disabled = true; btn.classList.add("busy"); const sm = btn.querySelector("small"), s0 = sm.textContent; sm.textContent = t;
      return () => { md.classList.remove("working"); q("#mvGo").disabled = q("#mvFile").disabled = false; btn.classList.remove("busy"); sm.textContent = s0; }; };
    const remember = () => { S.exp = Object.assign({}, S.exp, { fileFmt: fmt, split: q("#mvSplit") ? q("#mvSplit").value === "1" : S.exp.split }); saveS(); };
    q("#mvGo").onclick = async () => {
      remember(); const btn = q("#mvGo"), undo = busy(btn, animated ? "Baking the animation…" : "Packing…");
      await new Promise(r => setTimeout(r, 30));
      try {
        if (animated) { const r3 = await buildVAT(opts({ fmt: "glb" })); close(); app.toast(`VAT: ${r3.nv} vertices × ${r3.frames} frames`); await app.offer(r3.filename, r3.blob); }
        else { const r2 = buildExport(opts({ fmt: "fbx" })); close(); await app.offer(r2.filename, r2.blob); }
      } catch (e) { undo(); app.toast((animated ? "VAT failed: " : "Export failed: ") + e.message); }
    };
    q("#mvFile").onclick = async () => {
      remember(); const btn = q("#mvFile"), undo = busy(btn, "Writing…");
      await new Promise(r => setTimeout(r, 30));
      try { const r2 = buildExport(opts({ raw: true, mtl: false })); close(); await app.offer(r2.filename, r2.blob); }
      catch (e) { undo(); app.toast("Export failed: " + e.message); }
    };
    setTimeout(() => q("#mvGo").focus(), 0);
  }

  AF.meshView = {
    mount, pump, setPreview, exportDialog,
    resetUVView() { uvViewSt = null; uvDirty = true; framedFor = null; },   // also reframes the 3D view on the next mesh   // a preset / project load shows the UV layout fitted again
    /* for tests and the manager */
    busy: () => thumbPending.size > 0 || thumbReads.length > 0 || dirty || uvDirty || sizeDirty,   // v119: something still to draw (AF.loop stays at full speed)
    _debug: { evalGraph: t => evaluate(t), buildExport, buildVAT, vatFiles, XP_DEF, zipStore, buildOBJ, buildGLB, get shown() { return shown; }, get cam() { return cam; }, get previewId() { return previewId; }, get settings() { return S; }, frameAll }
  };
})();
