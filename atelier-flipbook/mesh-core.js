/* VFX All-in-One · mesh-core.js
 * Shared contract for every extension module. Owner: the manager (do not edit from an agent, ask for changes).
 * Load order in the page: mesh-core.js, nodes-extra.js, mesh-geo.js, mesh-uv.js, mesh-view.js, then the main app script.
 *
 * DATA TYPES (pin types: "f" number/grayscale, "v" UV pair, "m" mesh, "c" curve)
 *   Mesh  = { positions: Float32Array [x,y,z,...], normals: Float32Array|null, uvs: Float32Array [u,v,...]|null,
 *             indices: Uint32Array (triangles, counter-clockwise = front face), colors?: Float32Array [r,g,b,a,...],
 *             uv2?: Float32Array|null (second UV channel, TEXCOORD_1 in glTF) }
 *           Nodes must never modify an input mesh in place: clone what you change (shallow copies may share arrays).
 *           Units: centimeters (like Unreal). Axes: Y-up, right-handed (+X right, +Y up, +Z toward the viewer).
 *           Exporters convert to Unreal's Z-up. UV origin: (0,0) bottom-left, like the texture graph.
 *   Curve = { points: [[x,y,z], ...], closed: boolean, widths?: number[] (multiplier per point), twists?: number[] (radians per point) }
 *
 * NODE DEFINITIONS (same schema as the texture nodes in the main app)
 *   { title, cat, key?, kw, desc, inputs: [{ n, t, label, def? }], outputs: [{ n, t, label }],
 *     params: [field...], eval?(ctx) (mesh nodes), isOutput?, animated? }
 *   animated: true on mesh nodes whose result depends on ctx.t (time), so the viewport re-evaluates them during playback.
 *   Fields: built with the helpers H.R (range), H.S (select), H.C (checkbox); every field must have a tip.
 *   Custom field: { t: "custom", label, tip, render({ node, p, onChange(rebuild), beginEdit }) -> HTMLElement }
 *   Mesh categories: "mprim" primitives, "mcurve" curves, "mmod" modifiers, "muv" UV, "mout" output.
 *   eval(ctx): ctx.in(name) -> value of the input (or null / the input's def), ctx.p(key) -> param value (animated value at ctx.t
 *              when node.anim[key] exists, see AF.anim), ctx.t -> time 0..1,
 *              ctx.node -> the node, ctx.H -> AF.mesh helpers. Return the value of the single output,
 *              or an object { outputName: value } when there are several outputs. Throw an Error with a clear message on bad input.
 *
 * REGISTRATION
 *   AF.registerTextureNodes(H => ({ type: def }))   texture nodes, GLSL, single pass (code(c) like the main app)
 *   AF.registerTextureGlsl(source)                  GLSL functions appended to the shader prelude
 *   AF.registerMeshNodes(H => ({ type: def }))      mesh nodes (CPU eval)
 *   AF.meshPresets[key] = () => ({ name, nodes, links })
 *   AF.texturePresets[key] = () => ({ name, nodes, links, cell?, output: "image" })   Texture-tab examples (graph of texture nodes + one "output" node)
 *   Range fields may set softMax (slider stops there, the number box still accepts up to max) or curve: false (keep a linear slider).
 *   AF.meshView = { mount(app), pump(ts), exportDialog() }   provided by mesh-view.js
 *   AF.uvView   = { render(ctx2d, mesh, opts) }              provided by mesh-uv.js
 *   AF.app      = API of the main app, set when it starts (see the end of the main script).
 */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  AF.contractVersion = 1;
  AF.textureNodeFactories = AF.textureNodeFactories || [];
  AF.textureGlsl = AF.textureGlsl || [];
  AF.meshNodeFactories = AF.meshNodeFactories || [];
  AF.meshPresets = AF.meshPresets || {};
  AF.texturePresets = AF.texturePresets || {};
  AF.registerTextureNodes = f => AF.textureNodeFactories.push(f);
  AF.registerTextureGlsl = src => AF.textureGlsl.push(src);
  AF.registerMeshNodes = f => AF.meshNodeFactories.push(f);

  /* ---------- Mesh helpers ---------- */
  const M = AF.mesh = {};
  M.empty = () => ({ positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), indices: new Uint32Array(0) });
  M.create = (positions, indices, uvs, normals) => {
    const m = { positions: Float32Array.from(positions), indices: Uint32Array.from(indices), uvs: uvs ? Float32Array.from(uvs) : null, normals: normals ? Float32Array.from(normals) : null };
    if (!m.normals) M.computeNormals(m);
    return m;
  };
  M.clone = m => ({ positions: m.positions.slice(), normals: m.normals ? m.normals.slice() : null, uvs: m.uvs ? m.uvs.slice() : null, indices: m.indices.slice(), colors: m.colors ? m.colors.slice() : undefined, uv2: m.uv2 ? m.uv2.slice() : undefined });
  M.vertexCount = m => m.positions.length / 3;
  M.triangleCount = m => m.indices.length / 3;
  /* Quads: pairs of triangles that make a clean quad (shared edge = the longest edge of both, angle < 40°, convex), found from the
     positions only (UV splits do not matter). Returns Int32Array per triangle: partner triangle, or -1; and diag[t] = local edge 0..2
     shared with the partner (edge k = corners k, k+1). Cached per mesh object. Unreal always triangulates: this is for display / OBJ. */
  const quadCache = new WeakMap();
  M.quadPairs = m => {
    const hit = quadCache.get(m); if (hit && hit.idx === m.indices) return hit;
    const P = m.positions, I = m.indices, nt = I.length / 3 | 0, nv = P.length / 3, nh = nt * 3;
    // vertices at the same place share one id (UV / normal splits do not matter here)
    const pid = new Int32Array(nv), keys = new Map(); let np = 0;
    for (let i = 0; i < nv; i++) { const k = Math.round(P[i * 3] * 1e4) + "," + Math.round(P[i * 3 + 1] * 1e4) + "," + Math.round(P[i * 3 + 2] * 1e4); let q = keys.get(k); if (q === undefined) { q = np++; keys.set(k, q); } pid[i] = q; }
    const nrm = new Float64Array(nt * 3), len = new Float64Array(nh), hp0 = new Int32Array(nh), hp1 = new Int32Array(nh);
    const vt = new Int32Array(np), emin = new Float64Array(np).fill(Infinity), emax = new Float64Array(np);
    for (let t = 0; t < nt; t++) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; nrm[t * 3] = nx / l; nrm[t * 3 + 1] = ny / l; nrm[t * 3 + 2] = nz / l;
      for (let k = 0; k < 3; k++) {
        const h = t * 3 + k, i0 = I[h] * 3, i1 = I[t * 3 + (k + 1) % 3] * 3, q0 = pid[I[h]], q1 = pid[I[t * 3 + (k + 1) % 3]];
        const L = Math.hypot(P[i1] - P[i0], P[i1 + 1] - P[i0 + 1], P[i1 + 2] - P[i0 + 2]); len[h] = L; hp0[h] = q0; hp1[h] = q1; vt[q0]++;
        if (L < emin[q0]) emin[q0] = L; if (L > emax[q0]) emax[q0] = L; if (L < emin[q1]) emin[q1] = L; if (L > emax[q1]) emax[q1] = L;
      }
    }
    // fan centers (disc center, sphere pole, cone tip): 5+ triangles and all edges the same length there -> never part of a quad
    const apex = q => vt[q] >= 5 && emax[q] <= emin[q] * 1.02;
    // half-edges sorted by (p0, p1) so the opposite half-edge (p1, p0) is found by binary search
    const order = new Int32Array(nh); for (let h = 0; h < nh; h++) order[h] = h;
    order.sort((x, y) => hp0[x] - hp0[y] || hp1[x] - hp1[y]);
    const lower = (a, b) => { let lo = 0, hi = nh; while (lo < hi) { const mid = (lo + hi) >> 1, h = order[mid]; if (hp0[h] < a || (hp0[h] === a && hp1[h] < b)) lo = mid + 1; else hi = mid; } return lo; };
    const longest = h => { const t = h - h % 3, L = len[h]; return L > len[t + (h - t + 1) % 3] * 1.0001 && L > len[t + (h - t + 2) % 3] * 1.0001; };
    const COS = Math.cos(40 * Math.PI / 180);
    const angAt = (o, x, y) => { const ux = P[x] - P[o], uy = P[x + 1] - P[o + 1], uz = P[x + 2] - P[o + 2], vx = P[y] - P[o], vy = P[y + 1] - P[o + 1], vz = P[y + 2] - P[o + 2];
      const l = Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz); return l > 0 ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / l))) * 57.29577951308232 : 0; };
    const sideOf = (a, b, c, nx, ny, nz) => { const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; return (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz; };
    const cS = [], cH = [], cG = [];   // candidates: score (lower = better), half-edge in t, half-edge in u
    for (let h = 0; h < nh; h++) {
      const q0 = hp0[h], q1 = hp1[h]; if (q0 === q1 || apex(q0) || apex(q1)) continue;
      const t = h / 3 | 0;
      for (let j = lower(q1, q0); j < nh; j++) {   // every opposite half-edge (several on two-sided meshes)
        const g = order[j]; if (hp0[g] !== q1 || hp1[g] !== q0) break;
        const u = g / 3 | 0; if (u <= t) continue;   // each pair once
        if (nrm[t * 3] * nrm[u * 3] + nrm[t * 3 + 1] * nrm[u * 3 + 1] + nrm[t * 3 + 2] * nrm[u * 3 + 2] < COS) continue;   // faces facing the same way, < 40° apart
        const nx = nrm[t * 3] + nrm[u * 3], ny = nrm[t * 3 + 1] + nrm[u * 3 + 1], nz = nrm[t * 3 + 2] + nrm[u * 3 + 2];
        const A = I[h] * 3, B = I[t * 3 + (h % 3 + 1) % 3] * 3, C = I[t * 3 + (h % 3 + 2) % 3] * 3, D = I[u * 3 + (g % 3 + 2) % 3] * 3;
        if (sideOf(C, D, A, nx, ny, nz) * sideOf(C, D, B, nx, ny, nz) >= 0) continue;   // convex: the other diagonal must cross this one
        // quad A D B C: a real grid cell is close to 90° at every corner (a fan of triangles is not)
        const dev = Math.max(Math.abs(angAt(A, D, C) - 90), Math.abs(angAt(D, B, A) - 90), Math.abs(angAt(B, C, D) - 90), Math.abs(angAt(C, A, B) - 90));
        const diagonal = longest(h) && longest(g), built = u === t + 1;   // built: the two triangles of one grid cell are written one after the other by every generator
        if (!diagonal && !built && dev >= 45) continue;
        cS.push(dev - (built ? 2000 : 0) - (diagonal ? 1000 : 0)); cH.push(h); cG.push(g);
      }
    }
    const co = Array.from(cS.keys()).sort((x, y) => cS[x] - cS[y]);
    const pair = new Int32Array(nt).fill(-1), diag = new Int8Array(nt).fill(-1);
    for (const c of co) { const h = cH[c], g = cG[c], t = h / 3 | 0, u = g / 3 | 0; if (pair[t] < 0 && pair[u] < 0) { pair[t] = u; pair[u] = t; diag[t] = h % 3; diag[u] = g % 3; } }
    const r = { idx: I, pair, diag }; quadCache.set(m, r); return r;
  };
  M.computeNormals = m => {
    const p = m.positions, idx = m.indices, n = new Float32Array(p.length);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;   // no array per triangle
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    m.normals = n; return m;
  };
  M.merge = list => {
    const ms = list.filter(Boolean); if (!ms.length) return M.empty();
    let nv = 0, ni = 0; ms.forEach(m => { nv += m.positions.length / 3; ni += m.indices.length; });
    const hasUV = ms.every(m => m.uvs), hasUV2 = ms.some(m => m.uv2), hasCol = ms.some(m => m.colors);
    const out = { positions: new Float32Array(nv * 3), normals: new Float32Array(nv * 3), uvs: hasUV ? new Float32Array(nv * 2) : null, indices: new Uint32Array(ni) };
    if (hasUV2) out.uv2 = new Float32Array(nv * 2);
    if (hasCol) out.colors = new Float32Array(nv * 4).fill(1);   // meshes without colors stay white / opaque
    let vo = 0, io = 0; const parts = [];
    ms.forEach(m => {
      // parts (v98): each input stays a separate piece that the export can write as its own file (nested parts are kept)
      if (m.parts && m.parts.length) m.parts.forEach(q => parts.push({ name: q.name, v0: q.v0 + vo, nv: q.nv, i0: q.i0 + io, ni: q.ni }));
      else parts.push({ name: "", v0: vo, nv: m.positions.length / 3, i0: io, ni: m.indices.length });
      const nrm = m.normals || M.computeNormals({ positions: m.positions, indices: m.indices }).normals;   // never mutate an input
      out.positions.set(m.positions, vo * 3); out.normals.set(nrm, vo * 3);
      if (hasUV) out.uvs.set(m.uvs, vo * 2);
      if (hasUV2 && m.uv2) out.uv2.set(m.uv2, vo * 2);
      if (hasCol && m.colors) out.colors.set(m.colors, vo * 4);
      for (let i = 0; i < m.indices.length; i++) out.indices[io + i] = m.indices[i] + vo;
      vo += m.positions.length / 3; io += m.indices.length;
    });
    if (parts.length > 1) out.parts = parts;
    return out;
  };
  /* mat: 4x4 column-major array (16 numbers) */
  M.transform = (m, mat) => {
    const o = M.clone(m), p = o.positions, n = o.normals;
    for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2];
      p[i] = mat[0] * x + mat[4] * y + mat[8] * z + mat[12]; p[i + 1] = mat[1] * x + mat[5] * y + mat[9] * z + mat[13]; p[i + 2] = mat[2] * x + mat[6] * y + mat[10] * z + mat[14]; }
    // normals use the cofactor matrix (inverse-transpose up to a scale), so non-uniform scale stays correct
    const a = mat[0], b = mat[4], c = mat[8], d = mat[1], e = mat[5], f = mat[9], g = mat[2], h = mat[6], k = mat[10];
    const C = [e * k - f * h, -(d * k - f * g), d * h - e * g, -(b * k - c * h), a * k - c * g, -(a * h - b * g), b * f - c * e, -(a * f - c * d), a * e - b * d];
    const det = a * C[0] + b * C[1] + c * C[2];
    if (n) { for (let i = 0; i < n.length; i += 3) { const x = n[i], y = n[i + 1], z = n[i + 2];
      let nx = C[0] * x + C[3] * y + C[6] * z, ny = C[1] * x + C[4] * y + C[7] * z, nz = C[2] * x + C[5] * y + C[8] * z;
      if (det < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz); if (l > 1e-12) { n[i] = nx / l; n[i + 1] = ny / l; n[i + 2] = nz / l; } } }
    if (det < 0) { const t = o.indices; for (let i = 0; i < t.length; i += 3) { const s1 = t[i + 1]; t[i + 1] = t[i + 2]; t[i + 2] = s1; } }   // a mirror flips the faces back
    return o;
  };
  M.bounds = m => {
    const p = m.positions; if (!p.length) return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0], center: [0, 0, 0] };
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[i + k]); mx[k] = Math.max(mx[k], p[i + k]); }
    return { min: mn, max: mx, size: mx.map((v, k) => v - mn[k]), center: mx.map((v, k) => (v + mn[k]) / 2) };
  };
  M.isMesh = v => !!(v && v.positions && v.indices);
  M.isCurve = v => !!(v && Array.isArray(v.points));

  /* ---------- Animated settings (round 3, owner: animation) ----------
   * node.anim = { paramKey: { mode, a, b, cycles, phase, ease, keys: [[t, v], ...] } }   (absent = static value node.p[key])
   *   mode "osc" sine From(a) -> To(b) -> From, "pingpong" linear back and forth, "linear" a -> b once (does not loop), "keys" keyframes.
   *   cycles: whole number of round trips per animation (loop-safe), phase 0..1, ease "smooth" | "linear" | "in" | "out".
   * AF.anim.sample(spec, t, loop, field?) -> value at time t (0..1). field = { min, max, step } clamps and snaps whole-number fields.
   * Shared by the texture uniforms (main app) and the mesh evaluator below (ctx.p / ctx.in defaults). */
  const A = AF.anim = {};
  A.MODES = ["osc", "pingpong", "linear", "keys"]; A.EASES = ["smooth", "linear", "in", "out"];
  const clampN = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  A.ease = (u, e) => e === "linear" ? u : e === "in" ? u * u : e === "out" ? 1 - (1 - u) * (1 - u) : u * u * (3 - 2 * u);
  A.has = n => !!(n && n.anim && Object.keys(n.anim).length);
  /* keys: [t, v, mode?, tin?, tout?] ; mode (per key, like Unreal's curve editor): "auto" | "user" | "break" | "flat" | "linear" | "constant".
     No mode = the curve's global Curve setting: smooth = flat tangents (ease in / out at every key), linear = straight lines.
     tin / tout: slopes (value per whole animation) of "user" / "break" keys. A segment uses the mode of its left key. */
  A.KEY_MODES = ["auto", "user", "break", "flat", "linear", "constant"];
  const kmode = (kv, ease) => kv[2] || (ease === "linear" ? "linear" : "flat");
  A.keySlopes = (keys, i, loop, ease) => {   // [in slope, out slope] of key i
    const n = keys.length, kv = keys[i], m = kmode(kv, ease);
    if (m === "user") { const s = Number.isFinite(kv[3]) ? kv[3] : 0; return [s, s]; }
    if (m === "break") return [Number.isFinite(kv[3]) ? kv[3] : 0, Number.isFinite(kv[4]) ? kv[4] : 0];
    if (m === "auto") {
      let p = i > 0 ? keys[i - 1] : loop && n > 1 ? [keys[n - 1][0] - 1, keys[n - 1][1]] : null;
      let q = i < n - 1 ? keys[i + 1] : loop && n > 1 ? [keys[0][0] + 1, keys[0][1]] : null;
      if (!p && !q) return [0, 0]; if (!p) p = kv; if (!q) q = kv;
      const dt = q[0] - p[0], sl = dt > 1e-9 ? (q[1] - p[1]) / dt : 0; return [sl, sl];
    }
    return [0, 0];
  };
  const seg = (keys, i, j, t0, t1, t, loop, ease) => {   // value between key i (at t0) and key j (at t1)
    const k0 = keys[i], k1 = keys[j], sp = t1 - t0; if (!(sp > 1e-9)) return k1[1];
    const u = clampN((t - t0) / sp, 0, 1), m = kmode(k0, ease);
    if (m === "constant") return u >= 1 ? k1[1] : k0[1];
    if (m === "linear") return k0[1] + (k1[1] - k0[1]) * u;
    const m0 = A.keySlopes(keys, i, loop, ease)[1], m1 = A.keySlopes(keys, j, loop, ease)[0];
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * k0[1] + (u3 - 2 * u2 + u) * sp * m0 + (-2 * u3 + 3 * u2) * k1[1] + (u3 - u2) * sp * m1;
  };
  A.keysAt = (keys, t, loop, ease) => {
    const n = keys ? keys.length : 0; if (!n) return 0; if (n === 1) return keys[0][1];
    const f = keys[0], l = keys[n - 1];
    if (t < f[0] || t >= l[0]) {
      if (!loop) return t < f[0] ? f[1] : l[1];
      const d = t >= l[0] ? t : t + 1;   // wraps from the last key to the first one
      return seg(keys, n - 1, 0, l[0], f[0] + 1, d, loop, ease);
    }
    let i = 0; while (i < n - 2 && t >= keys[i + 1][0]) i++;
    return seg(keys, i, i + 1, keys[i][0], keys[i + 1][0], t, loop, ease);
  };
  A.sample = (s, t, loop, f) => {
    let v;
    if (s.mode === "keys") v = A.keysAt(s.keys, t, loop, s.ease);
    else {
      let u;
      if (s.mode === "linear") u = A.ease(clampN(t, 0, 1), s.ease);
      else { const x = (s.cycles || 1) * t + (s.phase || 0);
        if (s.mode === "pingpong") { const fr = x - Math.floor(x); u = A.ease(1 - Math.abs(1 - 2 * fr), s.ease); }
        else u = 0.5 - 0.5 * Math.cos(2 * Math.PI * x); }
      v = s.a + (s.b - s.a) * u;
    }
    if (f) { if (f.step >= 1) v = Math.round(v / f.step) * f.step; v = clampN(v, -1e6, 1e6); }   // typed values may go past the slider range
    return v;
  };
  /* field of an animatable key: a range param, or "in_<pin>" (unplugged input value) */
  A.fieldOf = (d, k) => {
    if (!d) return null;
    if (k.startsWith("in_")) { const i = d.inputs.find(x => "in_" + x.n === k); return i && i.def !== undefined && typeof i.def === "number" ? { min: -1e6, max: 1e6, step: 0.01 } : null; }
    const f = d.params.find(x => x.k === k && x.t === "range"); return f ? { min: f.min, max: f.max, step: f.step } : null;
  };
  /* sanitize node.anim read from a file (numbers only, bounded); returns an object or undefined */
  A.clean = (raw, d) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
    const out = {};
    Object.keys(raw).slice(0, 64).forEach(k => {
      const s = raw[k], f = A.fieldOf(d, k); if (!f || !s || typeof s !== "object") return;
      const num = (v, def) => Number.isFinite(+v) ? clampN(+v, -1e6, 1e6) : def;
      const a = num(s.a, 0), o = { mode: A.MODES.includes(s.mode) ? s.mode : "osc", a, b: num(s.b, a),
        cycles: Number.isFinite(+s.cycles) ? clampN(Math.round(+s.cycles), 1, 32) : 1,
        phase: Number.isFinite(+s.phase) ? clampN(+s.phase, 0, 1) : 0, ease: A.EASES.includes(s.ease) ? s.ease : "smooth", keys: [] };
      if (Array.isArray(s.keys)) s.keys.slice(0, 256).forEach(kv => { if (Array.isArray(kv) && Number.isFinite(+kv[0]) && Number.isFinite(+kv[1])) {
        const k = [clampN(+kv[0], 0, 1), clampN(+kv[1], -1e6, 1e6)];
        if (A.KEY_MODES.includes(kv[2])) { k[2] = kv[2]; if (kv[2] === "user" || kv[2] === "break") { k[3] = num(kv[3], 0); k[4] = num(kv[4], k[3]); } }
        o.keys.push(k); } });
      o.keys.sort((x, y) => x[0] - y[0]); o.keys = o.keys.filter((kv, i) => i === 0 || kv[0] - o.keys[i - 1][0] > 1e-6);
      if (o.mode === "keys" && !o.keys.length) o.keys.push([0, a]);
      out[k] = o;
    });
    return Object.keys(out).length ? out : undefined;
  };

  /* ---------- Graph evaluator (CPU) ----------
   * graph = { nodes, links }, defs = DEFS of the app. Returns { values: Map(id -> {outName: value}), errors: Map(id -> message) }. */
  /* Memo: a node is pure (type + settings + animation (+ time when animated) + its input objects), so an unchanged node
     keeps its previous result object: a slider on the last node re-runs that node only, and unchanged meshes keep their identity. */
  const memo = new Map();   // id -> { sig, ins, out, err, up }
  /* v119: a node that moves also keeps its result for each frame of the loop, so a second turn of the loop computes nothing. Bounded memory:
     when it is full, only results nobody used for 10 s make room (a loop too long for it keeps the frames it already has). */
  const FR = AF.meshFrames = { map: new Map(), bytes: 0, max: (AF.phone && AF.phone() ? 16 : 64) * 1048576, hits: 0, off: false,
    size: out => { let b = 200; for (const k in out) { const v = out[k]; if (v && typeof v === "object") for (const q in v) { const a = v[q]; if (a && a.length !== undefined && typeof a !== "string") b += a.byteLength !== undefined ? a.byteLength : a.length * 8; } } return b; },
    get: k => { const e = FR.off ? null : FR.map.get(k); return e || null; },
    use: (k, e) => { FR.hits++; e.at = performance.now(); FR.map.delete(k); FR.map.set(k, e); },
    drop: k => { const e = FR.map.get(k); if (e) { FR.map.delete(k); FR.bytes -= e.bytes; } },
    put: (k, e) => { if (FR.off) return; FR.drop(k); const at = performance.now(); e = Object.assign({ at, bytes: FR.size(e.out) }, e);
      while (FR.bytes + e.bytes > FR.max && FR.map.size) { const [k0, e0] = FR.map.entries().next().value; if (at - e0.at < 10000) return; FR.drop(k0); }
      if (e.bytes <= FR.max) { FR.map.set(k, e); FR.bytes += e.bytes; } },
    clear: () => { FR.map.clear(); FR.bytes = 0; } };
  AF.evalMeshGraph = function (graph, defs, info) {
    const values = new Map(), errors = new Map(), upstream = new Set(), byId = new Map(graph.nodes.map(n => [n.id, n]));
    const linkTo = (id, pin) => graph.links.find(l => l.to === id && l.ti === pin);
    const tt = info && info.t || 0, lp = !info || info.loop !== false, timed = new Set();   // timed: nodes whose result changes with the time
    function ev(id, stack) {
      if (values.has(id)) return values.get(id);
      if (stack.has(id)) throw new Error("loop in the graph");
      stack.add(id);
      const n = byId.get(id), d = defs[n.type], out = {};
      let ins = [], sig = null;
      try {   // inputs first (the outer loop evaluates them anyway): their result objects are part of the key
        for (const inp of d.inputs) { const l = linkTo(id, inp.n); if (l && byId.has(l.from)) { const v = ev(l.from, stack); ins.push(v ? v[l.fo] : null, errors.has(l.from)); } }
        sig = n.type + "|" + JSON.stringify(n.p) + "|" + (A.has(n) ? JSON.stringify(n.anim) + "|" + tt + "|" + lp : (d.animated || d.anim) && !(d.still && d.still(n)) ? tt + "|" + lp : "");
        if (d.memoKey) sig += "|" + d.memoKey(n, tt);   // v113: reads something outside the graph, but can say when it changed (Displace by Texture)
        if (d.volatile) sig = null;   // reads state outside the graph: never memoized
      } catch (e) { ins = null; sig = null; }   // (a loop): no memo, the normal path below reports it as before
      const moves = A.has(n) || ((d.animated || d.anim) && !(d.still && d.still(n))) || d.inputs.some(inp => { const l = linkTo(id, inp.n); return l && timed.has(l.from); });
      if (moves) timed.add(id);
      const same = m => m && m.sig === sig && m.ins.length === ins.length && m.ins.every((x, i) => x === ins[i]), fk = id + "|" + tt;
      let mm = sig !== null && memo.get(id);
      if (!same(mm) && moves && sig !== null) { const f = FR.get(fk); if (same(f)) { FR.use(fk, f); memo.set(id, f); mm = f; } }
      if (same(mm)) {
        Object.assign(out, mm.out); if (mm.err != null) errors.set(id, mm.err); if (mm.up) upstream.add(id);
        stack.delete(id); values.set(id, out); return out;
      }
      try {
        const ctx = {
          node: n, t: info && info.t || 0, H: M,
          p: k => { const s = n.anim && n.anim[k]; return s ? A.sample(s, info && info.t || 0, !info || info.loop !== false, A.fieldOf(d, k)) : n.p[k]; },   // animated settings (info.loop: loop wrap of keyframes)
          in: name => {
            const l = linkTo(id, name);
            if (l && byId.has(l.from)) {
              const v = ev(l.from, stack);
              if (errors.has(l.from)) { const e = new Error("Waiting for “" + ((defs[byId.get(l.from).type] || {}).title || "input") + "”, which has an error."); e.upstream = true; throw e; }
              return v ? v[l.fo] : null;
            }
            const inp = d.inputs.find(i => i.n === name);
            if (inp && inp.def !== undefined && n.anim && n.anim["in_" + name]) return ctx.p("in_" + name);
            return inp && inp.def !== undefined ? (n.p["in_" + name] ?? inp.def) : null;
          }
        };
        const r = d.eval ? d.eval(ctx) : null;
        if (d.outputs.length === 1 && !(r && typeof r === "object" && !M.isMesh(r) && !M.isCurve(r) && d.outputs[0].n in r)) out[d.outputs[0].n] = r;
        else Object.assign(out, r || {});
      } catch (e) { errors.set(id, e.message || String(e)); if (e.upstream) upstream.add(id); }
      if (sig !== null) { const e = { sig, ins, out, err: errors.get(id), up: upstream.has(id) }; memo.set(id, e); if (moves) FR.put(fk, e); }
      stack.delete(id); values.set(id, out); return out;
    }
    graph.nodes.forEach(n => { if (defs[n.type] && defs[n.type].domain === "mesh") ev(n.id, new Set()); });
    for (const id of [...memo.keys()]) if (!byId.has(id)) memo.delete(id);   // deleted nodes
    return { values, errors, upstream };   // upstream: nodes that only fail because an input node failed
  };

  /* ---------- Minimal nodes so the mesh workspace always works (mesh-geo.js may replace "mplane") ---------- */
  AF.registerMeshNodes(H => ({
    meshout: { title: "Mesh Output", cat: "mout", isOutput: true, kw: "output mesh export result", desc: "Whatever is plugged in here is the mesh shown in the viewport and exported.",
      inputs: [{ n: "mesh", t: "m", label: "Mesh" }], outputs: [], params: [], eval: c => ({}) },
    mplane: { title: "Plane", cat: "mprim", kw: "plane quad grid card", desc: "A flat rectangle facing the camera, split into a grid.",
      inputs: [], outputs: [{ n: "out", t: "m", label: "Mesh" }],
      params: [H.R("w", "Width", 1, 1000, 1, 100, "Width in centimeters."), H.R("h", "Height", 1, 1000, 1, 100, "Height in centimeters."),
        H.R("sx", "Segments X", 1, 64, 1, 1, "Number of subdivisions across the width."), H.R("sy", "Segments Y", 1, 64, 1, 1, "Number of subdivisions across the height.")],
      eval: c => {
        const w = c.p("w"), h = c.p("h"), sx = Math.max(1, c.p("sx") | 0), sy = Math.max(1, c.p("sy") | 0), pos = [], uv = [], idx = [];
        for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) { const u = i / sx, v = j / sy; pos.push((u - 0.5) * w, (v - 0.5) * h, 0); uv.push(u, v); }
        for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const a = j * (sx + 1) + i, b = a + 1, d = a + sx + 1, e = d + 1; idx.push(a, b, e, a, e, d); }
        return c.H.create(pos, idx, uv);
      } }
  }));
  AF.meshPresets.basic = () => ({ name: "Mesh", nodes: [
      { id: 1, type: "mplane", x: 0, y: 40, p: {} },
      { id: 2, type: "meshout", x: 300, y: 40, p: {} }],
    links: [{ from: 1, fo: "out", to: 2, ti: "mesh" }] });
})();
