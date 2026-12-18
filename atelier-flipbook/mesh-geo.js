/* VFX All-in-One · mesh-geo.js — extension module (see mesh-core.js for the contract).
 * Owner: mesh geometry. Primitives (mprim), curves + sweep (mcurve), modifiers (mmod), presets.
 * Units cm, Y-up, CCW = front face. Every mesh output has positions, normals, uvs, indices (typed arrays).
 * Default UVs:
 *   Plane / Disc (planar)  : planar 0..1 over the shape's square.     Disc (radial): U around, V inner -> outer.
 *   Cylinder / Sphere      : U around 0..1 (seam at the back, -Z), V bottom -> top 0..1. Caps: planar 0..1.
 *   Torus                  : U around the ring, V around the tube.
 *   Sweep                  : U along the curve 0 -> 1 (by length), V across the ribbon 0 -> 1 (tube: around).
 * Modifiers keep the incoming UVs untouched and keep normals correct (exact Jacobian / cofactor transform).
 */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
  const num = (v, d) => (v === undefined || v === null || v === "" || isNaN(+v)) ? d : +v;
  const AX = { x: 0, y: 1, z: 2 };
  const UEI = { X: [2, 1], Y: [0, -1], Z: [1, 1] };   // Unreal axis -> [internal index, sign]
  const ease = (k, x) => { x = x < 0 ? 0 : x > 1 ? 1 : x;
    return k === "in" ? x * x : k === "out" ? 1 - (1 - x) * (1 - x) : k === "inout" ? x * x * (3 - 2 * x) : x; };

  /* ---------- Mesh builder (preallocated typed arrays) ---------- */
  function MB(nv, ni) {
    this.P = new Float32Array(nv * 3); this.N = new Float32Array(nv * 3); this.U = new Float32Array(nv * 2);
    this.I = new Uint32Array(ni); this.v = 0; this.i = 0;
  }
  MB.prototype.vert = function (x, y, z, nx, ny, nz, u, v) {
    const k = this.v++, p = k * 3, q = k * 2;
    this.P[p] = x; this.P[p + 1] = y; this.P[p + 2] = z;
    const l = Math.hypot(nx, ny, nz) || 1; this.N[p] = nx / l; this.N[p + 1] = ny / l; this.N[p + 2] = nz / l;
    this.U[q] = u; this.U[q + 1] = v; return k;
  };
  MB.prototype.tri = function (a, b, c) { const I = this.I, i = this.i; I[i] = a; I[i + 1] = b; I[i + 2] = c; this.i = i + 3; };
  /* Grid of (nu+1)*(nv+1) vertices starting at base, vertex (i,j) = base + j*(nu+1) + i.
   * Front face = du x dv (flip reverses). c0/c1: row 0 / last row collapsed to a point (skip degenerate triangles). */
  MB.prototype.grid = function (base, nu, nv, flip, c0, c1) {
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * w + i, b = a + 1, d = a + w, e = d + 1;
      if (!(c0 && j === 0)) flip ? this.tri(a, e, b) : this.tri(a, b, e);
      if (!(c1 && j === nv - 1)) flip ? this.tri(a, d, e) : this.tri(a, e, d);
    }
  };
  MB.prototype.done = function () {
    return { positions: this.v * 3 === this.P.length ? this.P : this.P.slice(0, this.v * 3), normals: this.v * 3 === this.N.length ? this.N : this.N.slice(0, this.v * 3),
      uvs: this.v * 2 === this.U.length ? this.U : this.U.slice(0, this.v * 2), indices: this.i === this.I.length ? this.I : this.I.slice(0, this.i) };
  };

  function ensureMesh(m, label) {
    if (!m || !m.positions || !m.indices) throw new Error("Plug a mesh into " + (label || "the Mesh input") + ".");
    return m;
  }
  /* Never modify an input in place: inputs can feed several nodes and UV nodes share arrays with their input. */
  function withNormals(m) {
    if (m.normals && m.normals.length === m.positions.length) return m;
    return AF.mesh.computeNormals(Object.assign({}, m)); // shallow copy gets its own normals
  }
  /* Copy for editing: new positions + normals, shares uvs / uv2 / colors / indices (never written by modifiers). */
  function cloneMesh(m) {
    const o = Object.assign({}, m); o.positions = m.positions.slice(); o.normals = m.normals ? m.normals.slice() : null; return o;
  }
  function flipWinding(I) { for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
  function doubleSided(m) {
    const nv = m.positions.length / 3, ni = m.indices.length;
    const o = { positions: new Float32Array(nv * 6), normals: new Float32Array(nv * 6), uvs: m.uvs ? new Float32Array(nv * 4) : null, indices: new Uint32Array(ni * 2) };
    o.positions.set(m.positions); o.positions.set(m.positions, nv * 3);
    o.normals.set(m.normals);
    for (let i = 0; i < nv * 3; i++) o.normals[nv * 3 + i] = -m.normals[i];
    if (o.uvs) { o.uvs.set(m.uvs); o.uvs.set(m.uvs, nv * 2); }
    if (m.uv2) { o.uv2 = new Float32Array(nv * 4); o.uv2.set(m.uv2); o.uv2.set(m.uv2, nv * 2); }
    if (m.colors) { o.colors = new Float32Array(nv * 8); o.colors.set(m.colors); o.colors.set(m.colors, nv * 4); }
    o.indices.set(m.indices);
    for (let i = 0; i < ni; i += 3) { o.indices[ni + i] = m.indices[i] + nv; o.indices[ni + i + 1] = m.indices[i + 2] + nv; o.indices[ni + i + 2] = m.indices[i + 1] + nv; }
    return o;
  }

  /* Deform positions with fn(x,y,z,out). Normals follow the exact local Jacobian: n' = sign(det) * cofactor(J) * n. */
  const _f0 = new Float64Array(3), _fx = new Float64Array(3), _fy = new Float64Array(3), _fz = new Float64Array(3);
  function deform(src, fn) {
    src = withNormals(src);
    const o = cloneMesh(src), p = o.positions, n = o.normals, b = AF.mesh.bounds(src);
    const eps = Math.max(1e-3, Math.hypot(b.size[0], b.size[1], b.size[2]) * 1e-4);
    for (let i = 0; i < p.length; i += 3) {
      const x = src.positions[i], y = src.positions[i + 1], z = src.positions[i + 2];
      fn(x, y, z, _f0); fn(x + eps, y, z, _fx); fn(x, y + eps, z, _fy); fn(x, y, z + eps, _fz);
      const ax = _fx[0] - _f0[0], ay = _fx[1] - _f0[1], az = _fx[2] - _f0[2];
      const bx = _fy[0] - _f0[0], by = _fy[1] - _f0[1], bz = _fy[2] - _f0[2];
      const cx = _fz[0] - _f0[0], cy = _fz[1] - _f0[1], cz = _fz[2] - _f0[2];
      // columns a,b,c ; cofactor * n = nx (b x c) + ny (c x a) + nz (a x b)
      const bcx = by * cz - bz * cy, bcy = bz * cx - bx * cz, bcz = bx * cy - by * cx;
      const cax = cy * az - cz * ay, cay = cz * ax - cx * az, caz = cx * ay - cy * ax;
      const abx = ay * bz - az * by, aby = az * bx - ax * bz, abz = ax * by - ay * bx;
      const det = ax * bcx + ay * bcy + az * bcz, sg = det < 0 ? -1 : 1;
      const nx0 = src.normals[i], ny0 = src.normals[i + 1], nz0 = src.normals[i + 2];
      let nx = sg * (nx0 * bcx + ny0 * cax + nz0 * abx), ny = sg * (nx0 * bcy + ny0 * cay + nz0 * aby), nz = sg * (nx0 * bcz + ny0 * caz + nz0 * abz);
      const l = Math.hypot(nx, ny, nz);
      if (l > 1e-20) { n[i] = nx / l; n[i + 1] = ny / l; n[i + 2] = nz / l; }
      p[i] = _f0[0]; p[i + 1] = _f0[1]; p[i + 2] = _f0[2];
    }
    return o;
  }

  /* Smooth normals that keep hard edges and UV seams: face normals summed per vertex, then shared between vertices
   * at the same position whose reference normals agree (dot > 0.5). */
  /* For each vertex, the vertices whose normals it shares (same reference position, reference normals within 60 deg), in the
   * same order as the hash-chain walk below (identical sums). Built the 2nd time an input array is seen (a drag on a node
   * at or below this one); a changing input (curve drag above) keeps the direct path. Inputs never change once evaluated. */
  const weldMemo = new WeakMap();
  function weldGroups(ref, refPos, nv) {
    const e = weldMemo.get(refPos);
    if (!e || e.ref !== ref || e.nv !== nv) { weldMemo.set(refPos, { ref, nv, seen: 1 }); return null; }
    if (e.list) return e;
    const head = new Map(), next = new Int32Array(nv).fill(-1), q = 1e3, Q = new Int32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) Q[i] = Math.round(refPos[i] * q);
    for (let v = 0; v < nv; v++) {
      const k = Math.imul(Q[v * 3], 73856093) ^ Math.imul(Q[v * 3 + 1], 19349663) ^ Math.imul(Q[v * 3 + 2], 83492791);
      const h = head.get(k); if (h !== undefined) next[v] = h; head.set(k, v);
    }
    const off = new Int32Array(nv), cnt = new Int32Array(nv); let list = new Int32Array(Math.max(16, nv * 2)), n = 0;
    for (const h of head.values()) {
      for (let v = h; v >= 0; v = next[v]) {
        off[v] = n;
        for (let w = h; w >= 0; w = next[w]) {
          if (Q[w * 3] !== Q[v * 3] || Q[w * 3 + 1] !== Q[v * 3 + 1] || Q[w * 3 + 2] !== Q[v * 3 + 2]) continue;
          if (ref[w * 3] * ref[v * 3] + ref[w * 3 + 1] * ref[v * 3 + 1] + ref[w * 3 + 2] * ref[v * 3 + 2] < 0.5) continue;
          if (n === list.length) { const g = new Int32Array(n * 2); g.set(list); list = g; }
          list[n++] = w;
        }
        cnt[v] = n - off[v];
      }
    }
    const S = new Int32Array(nv + 1), L = new Int32Array(n);   // slices in vertex order (the walk goes chain by chain)
    for (let v = 0; v < nv; v++) S[v + 1] = S[v] + cnt[v];
    for (let v = 0; v < nv; v++) L.set(list.subarray(off[v], off[v] + cnt[v]), S[v]);
    e.start = S; e.list = L; return e;
  }
  function recomputeNormalsKeepEdges(m, ref, refPos) {
    const p = m.positions, I = m.indices, nv = p.length / 3, acc = new Float32Array(nv * 3);
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      acc[a] += nx; acc[a + 1] += ny; acc[a + 2] += nz; acc[b] += nx; acc[b + 1] += ny; acc[b + 2] += nz; acc[c] += nx; acc[c + 1] += ny; acc[c + 2] += nz;
    }
    const G = weldGroups(ref, refPos, nv);
    if (G) {   // same input as last time: cached groups, same sums in the same order
      const st = G.start, ls = G.list, out = new Float32Array(nv * 3);
      for (let v = 0; v < nv; v++) {
        let sx = 0, sy = 0, sz = 0;
        for (let j = st[v]; j < st[v + 1]; j++) { const w = ls[j]; sx += acc[w * 3]; sy += acc[w * 3 + 1]; sz += acc[w * 3 + 2]; }
        const l = Math.hypot(sx, sy, sz);
        if (l > 1e-20) { out[v * 3] = sx / l; out[v * 3 + 1] = sy / l; out[v * 3 + 2] = sz / l; }
        else { out[v * 3] = ref[v * 3]; out[v * 3 + 1] = ref[v * 3 + 1]; out[v * 3 + 2] = ref[v * 3 + 2]; }
      }
      m.normals = out; return m;
    }
    // weld groups by reference position (hash chains)
    const head = new Map(), next = new Int32Array(nv).fill(-1), q = 1e3, Q = new Int32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) Q[i] = Math.round(refPos[i] * q);
    for (let v = 0; v < nv; v++) {
      const k = Math.imul(Q[v * 3], 73856093) ^ Math.imul(Q[v * 3 + 1], 19349663) ^ Math.imul(Q[v * 3 + 2], 83492791);
      const h = head.get(k); if (h !== undefined) next[v] = h; head.set(k, v);
    }
    const out = new Float32Array(nv * 3);
    for (const h of head.values()) {
      for (let v = h; v >= 0; v = next[v]) {
        let sx = 0, sy = 0, sz = 0;
        for (let w = h; w >= 0; w = next[w]) {
          if (Q[w * 3] !== Q[v * 3] || Q[w * 3 + 1] !== Q[v * 3 + 1] || Q[w * 3 + 2] !== Q[v * 3 + 2]) continue;
          if (ref[w * 3] * ref[v * 3] + ref[w * 3 + 1] * ref[v * 3 + 1] + ref[w * 3 + 2] * ref[v * 3 + 2] < 0.5) continue;
          sx += acc[w * 3]; sy += acc[w * 3 + 1]; sz += acc[w * 3 + 2];
        }
        const l = Math.hypot(sx, sy, sz);
        if (l > 1e-20) { out[v * 3] = sx / l; out[v * 3 + 1] = sy / l; out[v * 3 + 2] = sz / l; }
        else { out[v * 3] = ref[v * 3]; out[v * 3 + 1] = ref[v * 3 + 1]; out[v * 3 + 2] = ref[v * 3 + 2]; }
      }
    }
    m.normals = out; return m;
  }

  /* ---------- Noise (3D value noise, seeded, no allocation) ---------- */
  function hash3(x, y, z, s) {
    let h = (x * 374761393 + y * 668265263 + z * 1274126177 + s * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h & 0xffffff) / 0x7fffff - 1; // -1..1
  }
  function vnoise(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10), w = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(hash3(xi, yi, zi, s), hash3(xi + 1, yi, zi, s), u), l(hash3(xi, yi + 1, zi, s), hash3(xi + 1, yi + 1, zi, s), u), v),
      l(l(hash3(xi, yi, zi + 1, s), hash3(xi + 1, yi, zi + 1, s), u), l(hash3(xi, yi + 1, zi + 1, s), hash3(xi + 1, yi + 1, zi + 1, s), u), v), w);
  }
  function fbm(x, y, z, s, oct) {
    let a = 0, amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) { a += vnoise(x, y, z, s + o * 31) * amp; tot += amp; amp *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; }
    return a / tot;
  }

  /* ---------- Curves ---------- */
  function ensureCurve(c) {
    if (!c || !Array.isArray(c.points)) throw new Error("Plug a curve into the Curve input.");
    if (c.points.length < 2) throw new Error("The curve needs at least 2 points.");
    return c;
  }
  /* Centripetal Catmull-Rom through 2D points [x,y,w]; returns [[x,y,w]...]. res = samples per span. */
  function catmull2D(pts, closed, res) {
    const n = pts.length, out = [];
    if (n < 2) return pts.map(p => p.slice());
    const get = i => {
      if (closed) return pts[((i % n) + n) % n];
      if (i < 0) { const a = pts[0], b = pts[1]; return [2 * a[0] - b[0], 2 * a[1] - b[1], a[2]]; }
      if (i >= n) { const a = pts[n - 1], b = pts[n - 2]; return [2 * a[0] - b[0], 2 * a[1] - b[1], a[2]]; }
      return pts[i];
    };
    const spans = closed ? n : n - 1;
    for (let s = 0; s < spans; s++) {
      const p0 = get(s - 1), p1 = get(s), p2 = get(s + 1), p3 = get(s + 2);
      const dt = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
      const t0 = 0, t1 = t0 + dt(p0, p1), t2 = t1 + dt(p1, p2), t3 = t2 + dt(p2, p3);
      for (let k = 0; k < res; k++) {
        const t = t1 + (t2 - t1) * k / res, f = (k / res);
        const r = [0, 0];
        for (let d = 0; d < 2; d++) {
          const A1 = (t1 - t) / (t1 - t0) * p0[d] + (t - t0) / (t1 - t0) * p1[d];
          const A2 = (t2 - t) / (t2 - t1) * p1[d] + (t - t1) / (t2 - t1) * p2[d];
          const A3 = (t3 - t) / (t3 - t2) * p2[d] + (t - t2) / (t3 - t2) * p3[d];
          const B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2;
          const B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3;
          r[d] = (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2;
        }
        out.push([r[0], r[1], p1[2] + (p2[2] - p1[2]) * f]);
      }
    }
    if (!closed) out.push(pts[n - 1].slice());
    return out;
  }
  /* drawing (x right, y up) -> internal point. Ground = Unreal Top view (right = +Y, up = +X); Side: right = +X, up = +Z;
     Front: as seen in front of the mesh (it faces +X): right = -Y, up = +Z. */
  const curvePlane = (x, y, plane) => plane === "xz" ? [-x, 0, y] : plane === "yz" ? [0, y, x] : [x, y, 0];
  const PLANE_AXES = { xy: ["-Y", "Z"], xz: ["Y", "X"], yz: ["X", "Z"] };

  /* ---------- Sweep ---------- */
  // offset * curvature must stay < 1 or the ribbon folds through the center: smooth C1 limit to 0.9
  const FOLD0 = 0.6, softFold = x => x <= FOLD0 ? x : FOLD0 + 0.3 * (1 - Math.exp(-(x - FOLD0) / 0.3));
  function sweep(c, cv) {
    const pts = cv.points, closed = !!cv.closed, n = pts.length;
    const N = clampI(c.p("segs"), 2, 1024), prof = c.p("profile");
    const spans = closed ? n : n - 1, cum = new Float64Array(spans + 1);
    for (let s = 0; s < spans; s++) { const a = pts[s], b = pts[(s + 1) % n]; cum[s + 1] = cum[s] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
    const L = cum[spans];
    if (!(L > 1e-6)) throw new Error("The curve has no length.");
    for (const p of pts) if (!isFinite(p[0] + p[1] + p[2])) throw new Error("The curve has invalid points.");
    const R = N + 1;
    const PX = new Float64Array(R * 3), T = new Float64Array(R * 3), NN = new Float64Array(R * 3), W = new Float64Array(R), TW = new Float64Array(R);
    const cw = cv.widths, ct = cv.twists, useCW = !!c.p("useCW");
    let seg = 0;
    for (let k = 0; k < R; k++) {
      const d = (closed && k === N) ? 0 : L * k / N;
      if (closed && k === N) seg = 0;
      while (seg < spans - 1 && cum[seg + 1] < d) seg++;
      const len = cum[seg + 1] - cum[seg], f = len > 0 ? Math.min(1, Math.max(0, (d - cum[seg]) / len)) : 0;
      const a = pts[seg], b = pts[(seg + 1) % n], i2 = (seg + 1) % n;
      PX[k * 3] = a[0] + (b[0] - a[0]) * f; PX[k * 3 + 1] = a[1] + (b[1] - a[1]) * f; PX[k * 3 + 2] = a[2] + (b[2] - a[2]) * f;
      W[k] = (useCW && cw) ? num(cw[seg], 1) + (num(cw[i2], 1) - num(cw[seg], 1)) * f : 1;
      TW[k] = ct ? num(ct[seg], 0) + (num(ct[i2], 0) - num(ct[seg], 0)) * f : 0;
    }
    // tangents
    for (let k = 0; k < R; k++) {
      let k0 = k - 1, k1 = k + 1;
      if (closed) { if (k0 < 0) k0 = N - 1; if (k1 > N) k1 = 1; if (k === N) { k0 = N - 1; k1 = 1; } }
      else { k0 = Math.max(0, k0); k1 = Math.min(N, k1); }
      let tx = PX[k1 * 3] - PX[k0 * 3], ty = PX[k1 * 3 + 1] - PX[k0 * 3 + 1], tz = PX[k1 * 3 + 2] - PX[k0 * 3 + 2];
      if (!closed && N >= 2 && (k === 0 || k === N)) { // second-order one-sided derivative at the open ends
        const a = k === 0 ? 0 : N, b = k === 0 ? 1 : N - 1, c = k === 0 ? 2 : N - 2, sg = k === 0 ? 1 : -1;
        tx = sg * (-3 * PX[a * 3] + 4 * PX[b * 3] - PX[c * 3]); ty = sg * (-3 * PX[a * 3 + 1] + 4 * PX[b * 3 + 1] - PX[c * 3 + 1]); tz = sg * (-3 * PX[a * 3 + 2] + 4 * PX[b * 3 + 2] - PX[c * 3 + 2]);
        if (Math.hypot(tx, ty, tz) < 1e-12) { tx = PX[k1 * 3] - PX[k0 * 3]; ty = PX[k1 * 3 + 1] - PX[k0 * 3 + 1]; tz = PX[k1 * 3 + 2] - PX[k0 * 3 + 2]; }
      }
      let l = Math.hypot(tx, ty, tz);
      if (l < 1e-12 && k > 0) { T[k * 3] = T[k * 3 - 3]; T[k * 3 + 1] = T[k * 3 - 2]; T[k * 3 + 2] = T[k * 3 - 1]; continue; }
      if (l < 1e-12) { tx = 1; ty = 0; tz = 0; l = 1; }
      T[k * 3] = tx / l; T[k * 3 + 1] = ty / l; T[k * 3 + 2] = tz / l;
    }
    // frames: N = reference normal (perpendicular to T)
    const upU = UEI[c.p("up")] || UEI.Z, upA = upU[0], upS = upU[1], follow = c.p("facing") === "follow";
    const fixedN = (k, prev) => {
      const tx = T[k * 3], ty = T[k * 3 + 1], tz = T[k * 3 + 2];
      for (let tryA = 0; tryA < 3; tryA++) {
        const ax = (upA + tryA) % 3, sg = tryA ? 1 : upS, d = sg * (ax === 0 ? tx : ax === 1 ? ty : tz);
        let nx = (ax === 0 ? sg : 0) - d * tx, ny = (ax === 1 ? sg : 0) - d * ty, nz = (ax === 2 ? sg : 0) - d * tz, l = Math.hypot(nx, ny, nz);
        if (l > 1e-3) { NN[k * 3] = nx / l; NN[k * 3 + 1] = ny / l; NN[k * 3 + 2] = nz / l; return; }
        if (prev >= 0) { // keep the previous frame when the curve runs along the up vector
          nx = NN[prev * 3]; ny = NN[prev * 3 + 1]; nz = NN[prev * 3 + 2]; const dd = nx * tx + ny * ty + nz * tz;
          nx -= dd * tx; ny -= dd * ty; nz -= dd * tz; l = Math.hypot(nx, ny, nz);
          if (l > 1e-6) { NN[k * 3] = nx / l; NN[k * 3 + 1] = ny / l; NN[k * 3 + 2] = nz / l; return; }
        }
      }
    };
    fixedN(0, -1);
    for (let k = 1; k < R; k++) {
      if (!follow) { fixedN(k, k - 1); continue; }
      // parallel transport by projection (small steps)
      const tx = T[k * 3], ty = T[k * 3 + 1], tz = T[k * 3 + 2];
      let nx = NN[k * 3 - 3], ny = NN[k * 3 - 2], nz = NN[k * 3 - 1]; const d = nx * tx + ny * ty + nz * tz;
      nx -= d * tx; ny -= d * ty; nz -= d * tz; const l = Math.hypot(nx, ny, nz);
      if (l > 1e-9) { NN[k * 3] = nx / l; NN[k * 3 + 1] = ny / l; NN[k * 3 + 2] = nz / l; } else fixedN(k, k - 1);
    }
    let closeFix = 0;
    if (follow && closed) { // spread the transport mismatch over the loop so the seam joins
      const k = N, tx = T[0], ty = T[1], tz = T[2];
      const ax = NN[k * 3], ay = NN[k * 3 + 1], az = NN[k * 3 + 2], bx = NN[0], by = NN[1], bz = NN[2];
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      closeFix = Math.atan2(cx * tx + cy * ty + cz * tz, ax * bx + ay * by + az * bz);
    }
    // width profile
    const shape = c.p("shape"), w0 = num(c.p("wStart"), 1), w1 = num(c.p("wEnd"), 1), ek = c.p("ease"), tl = Math.max(0.01, num(c.p("taperLen"), 0.3));
    const prof01 = s => shape === "ramp" ? w0 + (w1 - w0) * ease(ek, s)
      : shape === "taper" ? (s < tl ? w0 + (1 - w0) * ease(ek, s / tl) : s > 1 - tl ? w1 + (1 - w1) * ease(ek, (1 - s) / tl) : 1) : 1;
    const roll = num(c.p("roll"), 0) * D2R, twist = num(c.p("twist"), 0) * TAU;
    const tube = prof === "tube";
    const base = tube ? num(c.p("radius"), 10) : num(c.p("width"), 30);
    const CS = new Float64Array(R * 2), WR = new Float64Array(R);
    for (let k = 0; k < R; k++) {
      const s = k / N, th = roll + twist * s + TW[k] + closeFix * s;
      CS[k * 2] = Math.cos(th); CS[k * 2 + 1] = Math.sin(th); WR[k] = base * prof01(s) * W[k];
    }
    // curvature vector per sample (dT/ds): used to stop offsets from crossing the center of curvature (fold)
    const KV = new Float64Array(R * 3), ds = L / N;
    for (let k = 0; k < R; k++) {
      let k0 = k - 1, k1 = k + 1;
      if (closed) { if (k0 < 0) k0 = N - 1; if (k1 > N) k1 = 1; if (k === N) { k0 = N - 1; k1 = 1; } }
      else { k0 = Math.max(0, k0); k1 = Math.min(N, k1); }
      const span = (closed ? 2 : (k1 - k0)) * ds || 1;
      for (let d = 0; d < 3; d++) KV[k * 3 + d] = (T[k1 * 3 + d] - T[k0 * 3 + d]) / span;
    }
    if (!closed && N >= 3) for (let d = 0; d < 3; d++) { KV[d] = KV[3 + d]; KV[N * 3 + d] = KV[(N - 1) * 3 + d]; } // one-sided ends underestimate
    if (tube) for (let k = 0; k < R; k++) { // tube radius never reaches the curvature radius
      const kap = Math.hypot(KV[k * 3], KV[k * 3 + 1], KV[k * 3 + 2]);
      if (WR[k] * kap > FOLD0) WR[k] = softFold(WR[k] * kap) / kap;
    }
    const nAcross = tube ? clampI(c.p("sides"), 3, 64) : clampI(c.p("wsegs"), 1, 32), cols = nAcross + 1;
    const mb = new MB(R * cols, N * nAcross * 6);
    const align = c.p("align"), off0 = align === "left" ? 0 : align === "right" ? -1 : -0.5;
    for (let k = 0; k < R; k++) {
      const tx = T[k * 3], ty = T[k * 3 + 1], tz = T[k * 3 + 2];
      const nx0 = NN[k * 3], ny0 = NN[k * 3 + 1], nz0 = NN[k * 3 + 2];
      const bx0 = ny0 * tz - nz0 * ty, by0 = nz0 * tx - nx0 * tz, bz0 = nx0 * ty - ny0 * tx; // side = N x T
      const co = CS[k * 2], si = CS[k * 2 + 1];
      const sx = bx0 * co + nx0 * si, sy = by0 * co + ny0 * si, sz = bz0 * co + nz0 * si; // rotated side
      const nx = nx0 * co - bx0 * si, ny = ny0 * co - by0 * si, nz = nz0 * co - bz0 * si;  // rotated normal
      const px = PX[k * 3], py = PX[k * 3 + 1], pz = PX[k * 3 + 2], w = WR[k], u = k / N;
      if (!tube) {
        let lo = off0 * w, hi = (1 + off0) * w;
        const ks = KV[k * 3] * sx + KV[k * 3 + 1] * sy + KV[k * 3 + 2] * sz; // > 0: +side points to the inside of the bend
        if (ks > 1e-9 && hi * ks > FOLD0) { const nh = softFold(hi * ks) / ks; lo -= hi - nh; hi = nh; }        // keep the width, move the excess outward
        else if (ks < -1e-9 && -lo * -ks > FOLD0) { const nl = -softFold(lo * ks) / -ks; hi += nl - lo; lo = nl; }
        for (let j = 0; j < cols; j++) { const v = j / nAcross, o = lo + (hi - lo) * v; mb.vert(px + sx * o, py + sy * o, pz + sz * o, nx, ny, nz, u, v); }
      } else {
        const ka = Math.max(0, k - 1), kb = Math.min(N, k + 1), drds = (WR[kb] - WR[ka]) / (((kb - ka) / N) * L || 1);
        for (let j = 0; j < cols; j++) {
          const v = j / nAcross, ph = v * TAU, cp = Math.cos(ph), sp = Math.sin(ph);
          const dx = nx * cp + sx * sp, dy = ny * cp + sy * sp, dz = nz * cp + sz * sp;
          mb.vert(px + dx * w, py + dy * w, pz + dz * w, dx - drds * tx, dy - drds * ty, dz - drds * tz, u, v);
        }
      }
    }
    mb.grid(0, nAcross, N, true);
    // grid() runs i across (columns = across), j along: front = d(across) x d(along) reversed -> flip=true gives T x side = N
    let m = mb.done();
    if (c.p("double")) m = doubleSided(m);
    return m;
  }

  /* ---------- Curve editor (custom field) ---------- */
  const DEF_PTS = [[-0.85, -0.35, 1], [-0.35, 0.3, 1], [0.3, 0.4, 1], [0.85, -0.15, 1]];
  let cssDone = false;
  function injectCss() {
    if (cssDone || typeof document === "undefined") return; cssDone = true;
    const s = document.createElement("style");
    s.textContent = `.afg-ce{display:grid;gap:8px}
.afg-ce canvas{width:100%;height:190px;display:block;border-radius:var(--r-md,12px);background:var(--field,#121214);border:1px solid var(--line,#27272c);touch-action:none;cursor:crosshair}
.afg-ce canvas.drag{cursor:grabbing}.afg-ce canvas.hot{cursor:grab}
.afg-ce .afg-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.afg-ce .afg-bar .btn{padding:4px 11px;font-size:12px}
.afg-ce .afg-n{margin-left:auto;font-family:var(--mono,monospace);font-size:11px;color:var(--dim,#6c6c75);background:var(--panel,#18181b);border-radius:999px;padding:2px 9px}`;
    document.head.appendChild(s);
  }
  function curveEditor({ node, p, onChange, beginEdit }) {
    injectCss();
    if (!Array.isArray(p.pts) || p.pts.length < 2) p.pts = DEF_PTS.map(q => q.slice());
    const wrap = document.createElement("div"); wrap.className = "afg-ce";
    wrap.innerHTML = `<canvas aria-label="Curve points editor"></canvas><div class="afg-bar"><button class="btn" data-a="rev" data-tip="Reverses the direction of the curve: U = 0 moves to the other end (the mint dot is the start).">Reverse</button><button class="btn" data-a="reset" data-tip="Puts back the default 4-point curve.">Reset</button><span class="afg-n"></span></div><div class="hint">Drag points · double-click to add or remove · wheel on a point: width · Shift snaps</div>`;
    const cv = wrap.querySelector("canvas"), cnt = wrap.querySelector(".afg-n");
    let W = 0, Hh = 0, sc = 1, hot = -1, drag = -1, dpr = 1, wheelT = 0, toks = null;
    const toS = q => [W / 2 + q[0] * sc, Hh / 2 - q[1] * sc];
    const toW = (x, y) => [(x - W / 2) / sc, (Hh / 2 - y) / sc];
    const pick = (x, y) => { let best = -1, bd = 12; p.pts.forEach((q, i) => { const [sx, sy] = toS(q), d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = i; } }); return best; };
    function draw() {
      const r = cv.getBoundingClientRect(); if (!r.width) return;
      dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; Hh = r.height; sc = Hh / 2 * 0.86;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
      const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
      if (!toks) { const css = getComputedStyle(wrap), tok = (k, d) => (css.getPropertyValue(k) || "").trim() || d;   // tokens never change: one style read per editor
        toks = { acc: tok("--accent", window.AF.acc()), pin: tok("--pin-c", "#ff8f6b"), mint: tok("--mint", "#5fe0c4"), line: tok("--line-2", "#35353c") }; }
      const { acc, pin, mint, line } = toks;
      g.lineWidth = 1;
      for (let v = -2; v <= 2; v += 0.25) {
        g.strokeStyle = Math.abs(v) < 1e-6 ? line : "rgba(255,255,255,0.035)";
        const [x] = toS([v, 0]), [, y] = toS([0, v]);
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }
      { const ax = PLANE_AXES[p.plane] || PLANE_AXES.xy; g.font = "600 10px var(--mono, monospace)"; g.textBaseline = "bottom"; g.textAlign = "left";
        g.fillStyle = "#ff5c5c"; const col = a => /X/.test(a) ? "#ff5c5c" : /Y/.test(a) ? "#7de05f" : "#5c8cff";
        g.fillStyle = col(ax[0]); g.fillText("→ " + ax[0], 8, Hh - 6); g.fillStyle = col(ax[1]); g.fillText("↑ " + ax[1], 52, Hh - 6); g.fillStyle = "rgba(255,255,255,.35)"; g.fillText("Unreal", 90, Hh - 6); }
      const smooth = p.mode !== "sharp", closed = !!p.closed;
      const path = smooth ? catmull2D(p.pts, closed, 16) : p.pts.concat(closed ? [p.pts[0]] : []);
      if (smooth && closed) path.push(path[0]);
      // width band
      g.lineCap = "round"; g.lineJoin = "round";
      for (let i = 0; i < path.length - 1; i++) {
        const a = toS(path[i]), b = toS(path[i + 1]);
        g.strokeStyle = "rgba(255,143,107,0.13)"; g.lineWidth = 4 + 14 * Math.max(0, (path[i][2] + path[i + 1][2]) / 2);
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
      g.strokeStyle = pin; g.lineWidth = 2.4; g.beginPath();
      path.forEach((q, i) => { const [x, y] = toS(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
      if (smooth) { g.setLineDash([3, 4]); g.strokeStyle = "rgba(255,255,255,0.13)"; g.lineWidth = 1; g.beginPath();
        p.pts.forEach((q, i) => { const [x, y] = toS(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); }
      p.pts.forEach((q, i) => {
        const [x, y] = toS(q), on = i === hot || i === drag;
        g.beginPath(); g.arc(x, y, 7 + 5 * Math.max(0, num(q[2], 1) - 1) + (on ? 1.5 : 0), 0, TAU);
        g.fillStyle = on ? acc : (i === 0 ? mint : "#ececef"); g.fill();
        g.lineWidth = 3; g.strokeStyle = "rgba(14,14,16,0.85)"; g.stroke();
        if (num(q[2], 1) !== 1) { g.beginPath(); g.arc(x, y, 11 + 9 * Math.max(0, num(q[2], 1)), 0, TAU); g.strokeStyle = window.AF.acc(0.45); g.lineWidth = 1; g.stroke(); }
      });
      cnt.textContent = p.pts.length + " pts" + (hot >= 0 ? " · w " + num(p.pts[hot][2], 1).toFixed(2) : "");
    }
    const changed = () => { draw(); onChange(false); };
    const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const limX = () => (W / 2) / sc - 0.02, limY = 1.14;
    cv.addEventListener("pointerdown", e => {
      if (e.button !== 0) return; const [x, y] = loc(e), i = pick(x, y); if (i < 0) return;
      e.preventDefault(); beginEdit(); drag = i; cv.setPointerCapture(e.pointerId); cv.classList.add("drag"); draw();
    });
    cv.addEventListener("pointermove", e => {
      const [x, y] = loc(e);
      if (drag < 0) { const h = pick(x, y); if (h !== hot) { hot = h; cv.classList.toggle("hot", h >= 0); draw(); } return; }
      let [wx, wy] = toW(x, y);
      if (e.shiftKey) { wx = Math.round(wx * 20) / 20; wy = Math.round(wy * 20) / 20; }
      const q = p.pts[drag]; q[0] = +Math.max(-limX(), Math.min(limX(), wx)).toFixed(4); q[1] = +Math.max(-limY, Math.min(limY, wy)).toFixed(4); changed();
    });
    const end = () => { if (drag >= 0) { drag = -1; cv.classList.remove("drag"); draw(); } };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("pointerleave", () => { if (drag < 0 && hot >= 0) { hot = -1; cv.classList.remove("hot"); draw(); } });
    cv.addEventListener("dblclick", e => {
      e.preventDefault(); const [x, y] = loc(e), i = pick(x, y);
      if (i >= 0) { if (p.pts.length <= 2) return; beginEdit(); p.pts.splice(i, 1); hot = -1; changed(); return; }
      if (p.pts.length >= 64) return;
      const [wx, wy] = toW(x, y);
      // insert on the nearest segment of the control polygon
      let best = p.pts.length, bd = Infinity;
      const segs = p.closed ? p.pts.length : p.pts.length - 1;
      for (let s = 0; s < segs; s++) {
        const a = p.pts[s], b = p.pts[(s + 1) % p.pts.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((wx - a[0]) * dx + (wy - a[1]) * dy) / l2)), d = Math.hypot(a[0] + dx * t - wx, a[1] + dy * t - wy);
        if (d < bd) { bd = d; best = s + 1; }
      }
      if (!p.closed) { // past an end: extend the curve
        const d0 = Math.hypot(p.pts[0][0] - wx, p.pts[0][1] - wy), d1 = Math.hypot(p.pts[p.pts.length - 1][0] - wx, p.pts[p.pts.length - 1][1] - wy);
        if (d0 < bd * 0.6) best = 0; else if (d1 < bd * 0.6) best = p.pts.length;
      }
      const nb = p.pts[Math.min(best, p.pts.length - 1)] || p.pts[0];
      beginEdit(); p.pts.splice(best, 0, [+wx.toFixed(4), +wy.toFixed(4), num(nb[2], 1)]); hot = best; changed();
    });
    cv.addEventListener("contextmenu", e => {
      const [x, y] = loc(e), i = pick(x, y); e.preventDefault(); e.stopPropagation();
      if (i >= 0 && p.pts.length > 2) { beginEdit(); p.pts.splice(i, 1); hot = -1; changed(); }
    });
    cv.addEventListener("wheel", e => {
      const [x, y] = loc(e), i = pick(x, y); if (i < 0) return;
      e.preventDefault();
      if (!wheelT) beginEdit(); // one undo step per wheel gesture
      clearTimeout(wheelT); wheelT = setTimeout(() => { wheelT = 0; }, 400);
      const q = p.pts[i]; q[2] = +Math.max(0, Math.min(3, num(q[2], 1) - Math.sign(e.deltaY) * 0.1)).toFixed(2); hot = i; changed();
    }, { passive: false });
    wrap.querySelector("[data-a=rev]").onclick = () => { beginEdit(); p.pts.reverse(); changed(); };
    wrap.querySelector("[data-a=reset]").onclick = () => { beginEdit(); p.pts = DEF_PTS.map(q => q.slice()); hot = -1; changed(); };
    requestAnimationFrame(draw);
    if (typeof ResizeObserver !== "undefined") { const ro = new ResizeObserver(() => { if (!wrap.isConnected) { ro.disconnect(); return; } draw(); }); ro.observe(cv); }
    return wrap;
  }

  /* shared with extension modules (mesh-grow.js) */
  AF.meshGeo = { deform, withNormals, cloneMesh, recomputeNormalsKeepEdges, fbm, ensureMesh, ensureCurve, catmull2D, MB };

  /* ---------- Node definitions ---------- */
  AF.registerMeshNodes(H => {
    const { R, S, C } = H;
    const EASES = H.EASES || [["lin", "Linear"], ["in", "Ease in"], ["out", "Ease out"], ["inout", "Ease in-out"]];
    /* The mesh workspace computes in Y-up axes (internal) ; the 3D view, the export and the Transform node speak Unreal axes
       (X forward, Y right, Z up), the export's default "Front faces Unreal +X": Unreal = M · internal with
       UE X = internal Z, UE Y = −internal X, UE Z = internal Y (M is a mirror: Unreal is left-handed). */
    const M_UE = [0, 0, 1, -1, 0, 0, 0, 1, 0];
    const mul3 = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
    const tr3 = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
    const rotZYX = (rx, ry, rz) => {   // R = Rz · Ry · Rx, right-hand formulas in the axes they are written in
      const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
    };
    // Transform given in Unreal axes -> matrices that act on internal coordinates
    function xformUE(q) {
      const R = rotZYX(q.urx * D2R, q.ury * D2R, q.urz * D2R), S = [q.usx, 0, 0, 0, q.usy, 0, 0, 0, q.usz];
      const iS = [q.usx ? 1 / q.usx : 0, 0, 0, 0, q.usy ? 1 / q.usy : 0, 0, 0, 0, q.usz ? 1 / q.usz : 0];
      const Mt = tr3(M_UE), A = mul3(Mt, mul3(mul3(R, S), M_UE)), B = mul3(Mt, mul3(mul3(R, iS), M_UE));
      const T = [q.ux, q.uy, q.uz], t = [Mt[0] * T[0] + Mt[1] * T[1] + Mt[2] * T[2], Mt[3] * T[0] + Mt[4] * T[1] + Mt[5] * T[2], Mt[6] * T[0] + Mt[7] * T[1] + Mt[8] * T[2]];
      return { A, B, t, det: q.usx * q.usy * q.usz };
    }
    /* Projects saved before v89 stored the Transform in internal axes (tx, ty = up, tz, rx, ry, rz, sx, sy, sz). Converted once on load. */
    const migXformV89 = n => {   // v89 stored right-hand angles urx / ury / urz
      const p = n.p; if (["roll", "pitch", "yaw"].some(k => k in p)) return n;
      const q = Object.assign({}, p), v = k => Number.isFinite(+p[k]) ? +p[k] : 0; ["urx", "ury", "urz"].forEach(k => delete q[k]);
      q.roll = -v("urx"); q.pitch = -v("ury"); q.yaw = v("urz");
      return remapNode(n, q, { urx: ["roll", -1], ury: ["pitch", -1], urz: ["yaw", 1] });
    };
    const migXform = n => migXformV89(migXform88(n));
    const migXform88 = n => {
      const p = n.p, old = ["tx", "ty", "tz", "rx", "ry", "rz", "sx", "sy", "sz"].some(k => k in p);
      if (!old || ["ux", "uy", "uz", "urx", "ury", "urz", "roll", "pitch", "yaw", "usx", "usy", "usz"].some(k => k in p)) return n;
      const v = (k, d) => Number.isFinite(+p[k]) ? +p[k] : d, q = Object.assign({}, p);
      ["tx", "ty", "tz", "rx", "ry", "rz", "sx", "sy", "sz"].forEach(k => delete q[k]);
      q.ux = v("tz", 0); q.uy = -v("tx", 0); q.uz = v("ty", 0);
      q.usx = v("sz", 1); q.usy = v("sx", 1); q.usz = v("sy", 1);
      const rx = v("rx", 0), ry = v("ry", 0), rz = v("rz", 0), nz = [rx, ry, rz].filter(a => a).length;
      if (nz <= 1) { q.urx = -rz; q.ury = rx; q.urz = -ry; }   // one axis: exact (a mirror flips the turning sense)
      else {   // several axes: same final orientation, decomposed again in Unreal order
        const R = mul3(M_UE, mul3(rotZYX(rx * D2R, ry * D2R, rz * D2R), tr3(M_UE)));
        const r = a => Math.round(a / D2R * 1000) / 1000;
        q.ury = r(Math.asin(Math.max(-1, Math.min(1, -R[6])))); q.urx = r(Math.atan2(R[7], R[8])); q.urz = r(Math.atan2(R[3], R[0]));
      }
      const MAP = { tx: ["uy", -1], ty: ["uz", 1], tz: ["ux", 1], rx: ["ury", 1], ry: ["urz", -1], rz: ["urx", -1], sx: ["usy", 1], sy: ["usz", 1], sz: ["usx", 1] };
      const out = Object.assign({}, n, { p: q });
      if (n.anim && typeof n.anim === "object") { out.anim = {};
        Object.keys(n.anim).forEach(k => { const m = MAP[k], a = n.anim[k]; if (!m) { out.anim[k] = a; return; }
          const g = m[1], b = Object.assign({}, a); if (g < 0) { b.a = -(+a.a || 0); b.b = -(+a.b || 0); b.keys = Array.isArray(a.keys) ? a.keys.map(kv => [kv[0], -kv[1]]) : []; }
          out.anim[m[0]] = b; }); }
      if (Array.isArray(n.expose)) out.expose = n.expose.map(k => MAP[k] ? MAP[k][0] : k);
      return out;
    };
    /* v91: every mesh node speaks Unreal axes. Projects / presets saved before keep their exact shape: converted once on load. */
    const I2U = { x: ["Y", -1], y: ["Z", 1], z: ["X", 1] };   // internal axis -> Unreal axis, sign
    const isU = v => v === "X" || v === "Y" || v === "Z";
    const wrapA = v => { v = Math.round(v * 1000) / 1000; while (v > 360) v -= 360; while (v < -360) v += 360; return v; };
    // MAP: old key -> [new key, gain, offset] (new = gain * old + offset), applied to the value, its animation and its exposed slider
    function remapNode(n, q, MAP) {
      const out = Object.assign({}, n, { p: q });
      if (n.anim && typeof n.anim === "object") { out.anim = {};
        Object.keys(n.anim).forEach(k => { const m = MAP[k], a = n.anim[k]; if (!m) { if (!(k in MAP)) out.anim[k] = a; return; }
          const g = m[1], o = m[2] || 0, b = Object.assign({}, a), f = v => g * (+v || 0) + o;
          b.a = f(a.a); b.b = f(a.b); b.keys = Array.isArray(a.keys) ? a.keys.map(kv => [kv[0], f(kv[1])]) : []; out.anim[m[0]] = b; }); }
      if (Array.isArray(n.expose)) out.expose = n.expose.map(k => MAP[k] ? MAP[k][0] : k);
      return out;
    }
    const num0 = (p, k, d) => Number.isFinite(+p[k]) ? +p[k] : d;
    const MIG = {
      mxform: migXform,
      mcline: (n, p) => { if (["ux0", "uy0", "uz0", "ux1", "uy1", "uz1"].some(k => k in p)) return n;
        const q = Object.assign({}, p); ["x0", "y0", "z0", "x1", "y1", "z1"].forEach(k => delete q[k]);
        [0, 1].forEach(i => { const x = num0(p, "x" + i, i ? 100 : -100), y = num0(p, "y" + i, 0), z = num0(p, "z" + i, 0); q["ux" + i] = z; q["uy" + i] = -x; q["uz" + i] = y; });
        return remapNode(n, q, { x0: ["uy0", -1], y0: ["uz0", 1], z0: ["ux0", 1], x1: ["uy1", -1], y1: ["uz1", 1], z1: ["ux1", 1] }); },
      mdisc: (n, p) => { if ("ustart" in p) return n;
        const q = Object.assign({}, p); delete q.start; const sw = Math.max(1, Math.min(360, num0(p, "sweep", 360))), up = p.orient !== "front", o = (up ? -90 : 180) - sw;
        q.ustart = wrapA(o - num0(p, "start", 0)); return remapNode(n, q, { start: ["ustart", -1, o] }); },
      mcarc: (n, p) => { if (["ua0", "ua1", "uoff"].some(k => k in p)) return n;
        const q = Object.assign({}, p); ["a0", "a1", "cy"].forEach(k => delete q[k]); const pl = p.plane || "xz", o = pl === "xz" ? -90 : 180, og = pl === "yz" ? -1 : 1;
        let b0 = o - num0(p, "a0", -60), b1 = o - num0(p, "a1", 120); const sh = Math.round(b0 / 360) * 360; q.ua0 = b0 - sh; q.ua1 = b1 - sh; q.uoff = og * num0(p, "cy", 0);
        return remapNode(n, q, { a0: ["ua0", -1, o - sh], a1: ["ua1", -1, o - sh], cy: ["uoff", og] }); },
      mcspiral: (n, p) => { if ("ua0" in p) return n;
        const q = Object.assign({}, p); delete q.a0; q.ua0 = wrapA(-90 - num0(p, "a0", 0)); return remapNode(n, q, { a0: ["ua0", -1, -90] }); },
      msweep: (n, p) => { if (isU(p.up)) return n;
        const q = Object.assign({}, p), u = I2U[p.up] || I2U.y; q.up = u[0]; let roll = num0(p, "roll", 0);
        if (u[1] < 0) { roll += 180; if (roll > 180) roll -= 360; q.roll = roll; return remapNode(n, q, { roll: ["roll", 1, 180] }); }
        return n.p === q ? n : Object.assign({}, n, { p: q }); },
      mbend: (n, p) => { if (isU(p.along) || isU(p.toward)) return n;
        const q = Object.assign({}, p), AXI = { x: 0, y: 1, z: 2 }, L = ["x", "y", "z"]; let a = AXI[p.along] ?? 0, t = AXI[p.toward] ?? 1; if (t === a) t = (a + 1) % 3;
        const A = I2U[L[a]], T = I2U[L[t]]; q.along = A[0]; q.toward = T[0]; q.angle = T[1] * num0(p, "angle", 90);
        if (A[1] < 0 && p.pivot === "start") q.pivot = "end";
        return T[1] < 0 ? remapNode(n, q, { angle: ["angle", -1] }) : Object.assign({}, n, { p: q }); },
      mtwist: (n, p) => { if (isU(p.axis)) return n;
        const q = Object.assign({}, p); q.axis = (I2U[p.axis] || I2U.y)[0]; const g = q.axis === "Z" ? -1 : 1; q.angle = g * num0(p, "angle", 180); return g < 0 ? remapNode(n, q, { angle: ["angle", -1] }) : Object.assign({}, n, { p: q }); },
      mtaper: (n, p) => { if (isU(p.axis)) return n;
        const q = Object.assign({}, p), u = I2U[p.axis] || I2U.y; q.axis = u[0];
        if (u[1] > 0) return Object.assign({}, n, { p: q });
        q.s0 = num0(p, "s1", 0.2); q.s1 = num0(p, "s0", 1); q.ease = p.ease === "in" ? "out" : p.ease === "out" ? "in" : p.ease;
        const out = remapNode(n, q, {});
        if (n.anim) { out.anim = Object.assign({}, n.anim); delete out.anim.s0; delete out.anim.s1; if (n.anim.s0) out.anim.s1 = n.anim.s0; if (n.anim.s1) out.anim.s0 = n.anim.s1; }
        if (Array.isArray(n.expose)) out.expose = n.expose.map(k => k === "s0" ? "s1" : k === "s1" ? "s0" : k);
        return out; },
      mcedit: (n, p) => { if ("uePlane" in p) return n;
        const q = Object.assign({}, p), pl = p.plane || "xy"; q.uePlane = true;
        if (Array.isArray(p.pts) && (pl === "xz" || pl === "yz")) q.pts = p.pts.map(t => Array.isArray(t) ? [pl === "xz" || pl === "yz" ? -t[0] : t[0], pl === "xz" ? -t[1] : t[1]].concat(t.slice(2)) : t);
        else if (!Array.isArray(p.pts) && (pl === "xz" || pl === "yz")) q.pts = DEF_PTS.map(t => [-t[0], pl === "xz" ? -t[1] : t[1], t[2]]);
        return Object.assign({}, n, { p: q }); },
      // texture nodes (v91): every angle 0 = right, 90 = up; Panner Y like Unreal (+ = rises)
      panner: (n, p) => { if ("spy" in p) return n; const q = Object.assign({}, p); delete q.sy; q.spy = -num0(p, "sy", 1); return remapNode(n, q, { sy: ["spy", -1] }); },
      vg_clock: (n, p) => { if ("ustart" in p) return n; const q = Object.assign({}, p); delete q.start; let v = 90 - num0(p, "start", 0); if (v > 180) v -= 360; q.ustart = v; return remapNode(n, q, { start: ["ustart", -1, 90] }); },
      vg_fluid: (n, p) => { if ("udir" in p) return n; const q = Object.assign({}, p); delete q.dir; let v = 90 - num0(p, "dir", 0); if (v > 180) v -= 360; q.udir = v; return remapNode(n, q, { dir: ["udir", -1, 90] }); },
      muvproj: (n, p) => { if ("useam" in p) return n;
        const q = Object.assign({}, p), sm = num0(p, "seam", 0); delete q.seam; q.seamOld = ((sm % 360) + 360) % 360; q.useam = ((((-90 - sm) % 360) + 360) % 360);
        return remapNode(n, q, { seam: ["useam", -1, -90] }); }
    };
    AF.migrateMeshNode = n => {
      if (!n || !n.p || typeof n.p !== "object" || !MIG[n.type]) return n;
      try { return MIG[n.type](n, n.p) || n; } catch (e) { return n; }
    };
    const AXES = [["X", "X (forward)"], ["Y", "Y (right)"], ["Z", "Z (up)"]];   // Unreal axes (v91)
    const toUE = (x, y, z) => [z, -x, y], fromUE = (X, Y, Z) => [-Y, Z, X];
    /* deform written in Unreal coordinates (X forward, Y right, Z up): fn(X, Y, Z, out) */
    function deformUE(m, fn) { const q = [0, 0, 0]; return deform(m, (x, y, z, o) => { fn(z, -x, y, q); o[0] = -q[1]; o[1] = q[2]; o[2] = q[0]; }); }
    function boundsUE(m) { const p = m.positions, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < p.length; i += 3) { const u = toUE(p[i], p[i + 1], p[i + 2]); for (let k = 0; k < 3; k++) { if (u[k] < mn[k]) mn[k] = u[k]; if (u[k] > mx[k]) mx[k] = u[k]; } }
      return { min: mn, max: mx, size: mx.map((v, k) => v - mn[k]), center: mx.map((v, k) => (v + mn[k]) / 2) }; }
    const UAX = { X: 0, Y: 1, Z: 2 };
    const MESH_IN = [{ n: "mesh", t: "m", label: "Mesh" }], MESH_OUT = [{ n: "out", t: "m", label: "Mesh" }], CURVE_OUT = [{ n: "out", t: "c", label: "Curve" }];
    const sweepF = (k, label, def, tip) => R(k, label, -360, 360, 1, def, tip);
    const defs = {
      /* ===== Primitives ===== */
      mplane: { title: "Plane", cat: "mprim", kw: "plane quad grid card sprite flat rectangle", desc: "A flat rectangle split into a grid. UVs: planar 0..1 (U left → right, V bottom → top).",
        inputs: [], outputs: MESH_OUT,
        params: [R("w", "Width", 1, 1000, 1, 100, "Width in centimeters. 100 = 1 m."), R("h", "Height", 1, 1000, 1, 100, "Height in centimeters."),
          R("sx", "Segments X", 1, 256, 1, 1, "Subdivisions across the width. Raise it (16+) before bending or twisting the plane."),
          R("sy", "Segments Y", 1, 256, 1, 1, "Subdivisions across the height."),
          S("orient", "Facing", [["front", "Front (stands up, faces Unreal +X)"], ["up", "Up (lies flat, faces Unreal +Z)"]], "front", "Front stands like a card facing the camera; Up lies on the ground like a decal.")],
        eval: c => {
          const w = num(c.p("w"), 100), h = num(c.p("h"), 100), sx = clampI(c.p("sx"), 1, 256), sy = clampI(c.p("sy"), 1, 256), up = c.p("orient") === "up";
          const mb = new MB((sx + 1) * (sy + 1), sx * sy * 6);
          for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) {
            const u = i / sx, v = j / sy, x = (u - 0.5) * w, y = (v - 0.5) * h;
            up ? mb.vert(x, 0, -y, 0, 1, 0, u, v) : mb.vert(x, y, 0, 0, 0, 1, u, v);
          }
          mb.grid(0, sx, sy, false); return mb.done();
        } },
      mdisc: { title: "Disc / Ring", cat: "mprim", kw: "disc disk ring shockwave annulus wave flat round pie slice",
        desc: "A flat disc. Inner radius above 0 makes a ring (shockwave); the angle sweep makes a partial arc. UVs: planar 0..1, radial (U around, V inner → outer edge) or polar (a rectangle with the center along the top, like a Blender unwrap).",
        inputs: [], outputs: MESH_OUT,
        params: [R("ro", "Outer radius", 1, 1000, 1, 100, "Radius of the outer edge in cm."),
          R("ri", "Inner radius", 0, 1000, 1, 0, "Radius of the hole in cm. 0 = full disc; close to the outer radius = thin shockwave ring."),
          R("seg", "Segments", 3, 256, 1, 48, "Divisions around. 48 looks round; 64+ for big rings."),
          R("rings", "Rings", 1, 64, 1, 1, "Divisions from the inside to the outside. More rings = smoother bending or noise."),
          sweepF("ustart", "Start angle", 0, "Where the slice starts, in degrees. Lying flat: 0 = Unreal +X, 90 = +Y (same turning sense as Rotate Z). Standing: 0 = +Y, 90 = +Z (up). The slice goes from the start over the Angle sweep, and the seam of a full disc is here."),
          R("sweep", "Angle sweep", 1, 360, 1, 360, "How much of the circle is built, in degrees. 360 = full, 120 = a slice."),
          S("orient", "Facing", [["up", "Up (lies flat, faces Unreal +Z)"], ["front", "Front (stands up, faces Unreal +X)"]], "up", "Up lies on the ground (shockwave); Front stands facing the camera."),
          S("uvmode", "UV layout", [["planar", "Planar (0..1 square)"], ["radial", "Radial (U around, V outward)"], ["polar", "Polar rectangle (center at top)"]], "planar", "Planar maps a texture flat onto the disc. Radial and Polar unroll the circle into a rectangle: U goes around, V goes from the center to the edge, so a texture can scroll outward (shockwaves, impacts). Radial: center at V = 0 (bottom). Polar: center at V = 1 (top), like a Blender unwrap.")],
        eval: c => {
          const ro = Math.max(0.01, num(c.p("ro"), 100)), ri = Math.min(ro, Math.max(0, num(c.p("ri"), 0))), seg = clampI(c.p("seg"), 3, 256), rings = clampI(c.p("rings"), 1, 64);
          const swd = Math.max(1, Math.min(360, num(c.p("sweep"), 360))), up = c.p("orient") !== "front", a0 = ((up ? -90 : 180) - num(c.p("ustart"), 0) - swd) * D2R, sw = swd * D2R, um = c.p("uvmode"), radial = um === "radial" || um === "polar", polar = um === "polar", fan = ri <= 1e-6;
          const mb = new MB((seg + 1) * (rings + 1), seg * rings * 6);
          for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
            const u = i / seg, v = j / rings, a = a0 + sw * u, r = ri + (ro - ri) * v, px = r * Math.cos(a), py = r * Math.sin(a);
            const uc = fan && j === 0 ? Math.min(1, (i + 0.5) / seg) : u, U = radial ? (polar ? uc : 1 - uc) : 0.5 + px / (2 * ro),   /* radial: U reversed so the texture is not mirrored */ V = radial ? (polar ? 1 - v : v) : 0.5 + py / (2 * ro);   // center point: tip in the middle of its column
            up ? mb.vert(px, 0, -py, 0, 1, 0, U, V) : mb.vert(px, py, 0, 0, 0, 1, U, V);
          }
          mb.grid(0, seg, rings, true, ri <= 1e-6, false); return mb.done();
        } },
      mcylinder: { title: "Cylinder / Cone", cat: "mprim", kw: "cylinder tube cone beam pipe column funnel tornado",
        desc: "A tube along +Z (up). Different top and bottom radii make a cone or funnel. UVs: U around 0..1 (seam at the back), V bottom → top; caps planar.",
        inputs: [], outputs: MESH_OUT,
        params: [R("rb", "Bottom radius", 0, 1000, 0.5, 25, "Radius at the bottom in cm. 0 = pointed cone."),
          R("rt", "Top radius", 0, 1000, 0.5, 25, "Radius at the top in cm. Bigger than the bottom = funnel (tornado)."),
          R("h", "Height", 0.1, 2000, 1, 100, "Height along +Z (up) in cm."),
          R("seg", "Radial segments", 3, 256, 1, 32, "Divisions around. 24–32 is round enough for most VFX."),
          R("hseg", "Height segments", 1, 256, 1, 1, "Divisions along the height. Raise it (16+) before bending, twisting or adding noise."),
          R("sweep", "Angle sweep", 1, 360, 1, 360, "How much of the circle is built, in degrees. 180 = half pipe."),
          C("open", "Open ends", true, "No caps: a hollow tube, usual for beams and tornado meshes. Turn off to close the top and bottom."),
          S("pivot", "Pivot", [["base", "Base (bottom at 0)"], ["center", "Center"]], "base", "Where the origin sits: at the bottom (beams grow from it) or in the middle.")],
        eval: c => {
          const rb = Math.max(0, num(c.p("rb"), 25)), rt = Math.max(0, num(c.p("rt"), 25)), h = Math.max(0.01, num(c.p("h"), 100));
          const seg = clampI(c.p("seg"), 3, 256), hs = clampI(c.p("hseg"), 1, 256), sw = Math.max(1, Math.min(360, num(c.p("sweep"), 360))) * D2R;
          const y0 = c.p("pivot") === "center" ? -h / 2 : 0, caps = !c.p("open") && true, dr = rt - rb;
          const mb = new MB((seg + 1) * (hs + 1) + (caps ? 2 * (seg + 2) : 0), seg * hs * 6 + (caps ? seg * 6 : 0));
          for (let j = 0; j <= hs; j++) for (let i = 0; i <= seg; i++) {
            const u = i / seg, v = j / hs, a = -sw / 2 + sw * u, r = rb + dr * v, sa = Math.sin(a), ca = Math.cos(a);
            mb.vert(r * sa, y0 + h * v, r * ca, h * sa, -dr, h * ca, u, v);
          }
          mb.grid(0, seg, hs, false, rb <= 1e-6, rt <= 1e-6);
          if (caps) for (const top of [false, true]) {
            const r = top ? rt : rb, y = y0 + (top ? h : 0), ny = top ? 1 : -1; if (r <= 1e-6) continue;
            const ctr = mb.vert(0, y, 0, 0, ny, 0, 0.5, 0.5);
            for (let i = 0; i <= seg; i++) { const a = -sw / 2 + sw * i / seg, x = r * Math.sin(a), z = r * Math.cos(a); mb.vert(x, y, z, 0, ny, 0, 0.5 + x / (2 * r), 0.5 + (top ? -z : z) / (2 * r)); }
            for (let i = 0; i < seg; i++) top ? mb.tri(ctr, ctr + 1 + i, ctr + 2 + i) : mb.tri(ctr, ctr + 2 + i, ctr + 1 + i);
          }
          return mb.done();
        } },
      msphere: { title: "Sphere / Dome", cat: "mprim", kw: "sphere ball dome hemisphere globe shield bubble uv sphere",
        desc: "A UV sphere. Raise the bottom cut to get a dome (0° = half sphere). UVs: U around 0..1 (seam at the back), V bottom → top.",
        inputs: [], outputs: MESH_OUT,
        params: [R("r", "Radius", 0.5, 1000, 0.5, 50, "Radius in cm."),
          R("seg", "Segments", 3, 256, 1, 32, "Divisions around (longitude)."),
          R("rings", "Rings", 2, 128, 1, 16, "Divisions from bottom to top (latitude)."),
          R("cut", "Bottom cut", -90, 80, 1, -90, "Latitude where the sphere starts, in degrees. -90 = full sphere, 0 = dome (half sphere)."),
          R("sweep", "Angle sweep", 1, 360, 1, 360, "How much of the circle is built around, in degrees."),
          C("inside", "Inside out", false, "Flips the faces so the sphere is seen from inside (sky dome, inner shield).")],
        eval: c => {
          const r = Math.max(0.01, num(c.p("r"), 50)), seg = clampI(c.p("seg"), 3, 256), rings = clampI(c.p("rings"), 2, 128);
          const lat0 = Math.max(-90, Math.min(89, num(c.p("cut"), -90))) * D2R, sw = Math.max(1, Math.min(360, num(c.p("sweep"), 360))) * D2R, inv = !!c.p("inside"), s = inv ? -1 : 1;
          const mb = new MB((seg + 1) * (rings + 1), seg * rings * 6);
          for (let j = 0; j <= rings; j++) {
            const v = j / rings, lat = j === rings ? Math.PI / 2 : lat0 + (Math.PI / 2 - lat0) * v, cl = j === rings ? 0 : Math.cos(lat), sl = Math.sin(lat);
            for (let i = 0; i <= seg; i++) { const u = i / seg, a = -sw / 2 + sw * u, x = cl * Math.sin(a), z = cl * Math.cos(a); mb.vert(r * x, r * sl, r * z, s * x, s * sl, s * z, u, v); }
          }
          mb.grid(0, seg, rings, inv, lat0 <= -Math.PI / 2 + 1e-6, true); return mb.done();
        } },
      mtorus: { title: "Torus", cat: "mprim", kw: "torus donut ring tube halo portal loop",
        desc: "A donut lying flat (ring in the XZ plane). UVs: U around the ring 0..1, V around the tube 0..1.",
        inputs: [], outputs: MESH_OUT,
        params: [R("R", "Ring radius", 1, 1000, 1, 60, "Distance from the center to the middle of the tube, in cm."),
          R("r", "Tube radius", 0.1, 500, 0.5, 12, "Thickness radius of the tube in cm."),
          R("seg", "Ring segments", 3, 256, 1, 48, "Divisions around the ring."),
          R("sides", "Tube sides", 3, 64, 1, 16, "Divisions around the tube."),
          R("sweep", "Angle sweep", 1, 360, 1, 360, "How much of the ring is built, in degrees. Less than 360 leaves open ends.")],
        eval: c => {
          const Rr = num(c.p("R"), 60), r = num(c.p("r"), 12), seg = clampI(c.p("seg"), 3, 256), sd = clampI(c.p("sides"), 3, 64), sw = Math.max(1, Math.min(360, num(c.p("sweep"), 360))) * D2R;
          const mb = new MB((seg + 1) * (sd + 1), seg * sd * 6);
          for (let j = 0; j <= sd; j++) for (let i = 0; i <= seg; i++) {
            const u = i / seg, v = j / sd, a = -sw / 2 + sw * u, b = v * TAU, rx = Math.sin(a), rz = Math.cos(a), cb = Math.cos(b), sb = Math.sin(b);
            const nx = rx * cb, ny = sb, nz = rz * cb; mb.vert(Rr * rx + r * nx, r * ny, Rr * rz + r * nz, nx, ny, nz, u, v);
          }
          mb.grid(0, seg, sd, false); return mb.done();
        } },

      /* ===== Curves ===== */
      mcline: { title: "Line", cat: "mcurve", kw: "line straight segment curve beam path",
        desc: "A straight curve from a start point to an end point (cm). Feed it to Sweep for a beam or a straight trail.",
        inputs: [], outputs: CURVE_OUT,
        params: [R("ux0", "Start X", -1000, 1000, 1, -100, "Start point along Unreal X (forward) in cm."), R("uy0", "Start Y", -1000, 1000, 1, 0, "Start point along Unreal Y (right) in cm."), R("uz0", "Start Z", -1000, 1000, 1, 0, "Start point along Unreal Z (up) in cm."),
          R("ux1", "End X", -1000, 1000, 1, 100, "End point along Unreal X (forward) in cm."), R("uy1", "End Y", -1000, 1000, 1, 0, "End point along Unreal Y (right) in cm."), R("uz1", "End Z", -1000, 1000, 1, 0, "End point along Unreal Z (up) in cm."),
          R("n", "Points", 2, 512, 1, 2, "Number of points. 2 is enough for a straight sweep; more helps if you bend the result.")],
        eval: c => {
          const n = clampI(c.p("n"), 2, 512), a = fromUE(num(c.p("ux0"), -100), num(c.p("uy0"), 0), num(c.p("uz0"), 0)), b = fromUE(num(c.p("ux1"), 100), num(c.p("uy1"), 0), num(c.p("uz1"), 0));
          if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 1e-6) throw new Error("Start and end points are the same.");
          const pts = []; for (let i = 0; i < n; i++) { const t = i / (n - 1); pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
          return { points: pts, closed: false };
        } },
      mcarc: { title: "Arc / Circle", cat: "mcurve", kw: "arc circle curve slash round swing ring path",
        desc: "A circular arc from the start angle to the end angle, in Unreal axes. Ground: 0 = +X, 90 = +Y (same turning sense as Rotate Z). Front: 0 = +Y, 90 = +Z (up). Side: 0 = +X, 90 = +Z. A 360° span gives a closed circle. The base curve of slash meshes.",
        inputs: [], outputs: CURVE_OUT,
        params: [R("r", "Radius", 1, 1000, 1, 100, "Radius of the arc in cm."),
          sweepF("ua0", "Start angle", -90, "Start angle in degrees. Ground: 0 = Unreal +X, 90 = +Y. Front: 0 = +Y, 90 = +Z (up). Side: 0 = +X, 90 = +Z."),
          sweepF("ua1", "End angle", 90, "End angle in degrees. Start -90 / end 90 = a 180° slash. Span of 360 = full circle."),
          R("n", "Points", 3, 512, 1, 64, "Number of points along the arc. 48–64 is smooth for a slash."),
          S("plane", "Plane", [["xz", "Ground (Unreal XY, horizontal)"], ["xy", "Front (Unreal YZ, vertical, faces +X)"], ["yz", "Side (Unreal XZ)"]], "xz", "The plane the arc lies in. Ground = horizontal slash, Front = vertical slash."),
          R("uoff", "Plane offset", -1000, 1000, 1, 0, "Moves the arc along the axis perpendicular to its plane, in cm: Unreal +Z for Ground, +X for Front, +Y for Side.")],
        eval: c => {
          const pl = c.p("plane") || "xz", cv = b => ((pl === "xz" ? -90 : 180) - b) * D2R;   // Unreal angle -> internal angle of the plane
          const r = num(c.p("r"), 100), a0 = cv(num(c.p("ua0"), -90)), a1 = cv(num(c.p("ua1"), 90)), n = clampI(c.p("n"), 3, 512), off = num(c.p("uoff"), 0);
          if (Math.abs(a1 - a0) < 1e-4) throw new Error("Start and end angles are the same.");
          const span = Math.max(-TAU, Math.min(TAU, a1 - a0)), closed = Math.abs(span) >= TAU - 1e-6, pts = [];
          for (let i = 0; i < n; i++) {
            const t = closed ? i / n : i / (n - 1), a = a0 + span * t, x = r * Math.cos(a), y = r * Math.sin(a);
            pts.push(pl === "xz" ? [x, off, -y] : pl === "yz" ? [-off, y, -x] : [x, y, off]);
          }
          return { points: pts, closed };
        } },
      mcspiral: { title: "Spiral / Helix", cat: "mcurve", kw: "spiral helix tornado swirl coil spring vortex whirl",
        desc: "A helix rising along +Z (up). Different start and end radii make a widening spiral (tornado). With height 0 it is a flat spiral.",
        inputs: [], outputs: CURVE_OUT,
        params: [R("turns", "Turns", 0.1, 20, 0.05, 3, "Number of full turns around the axis."),
          R("r0", "Start radius", 0, 1000, 0.5, 20, "Radius at the bottom (start) in cm."),
          R("r1", "End radius", 0, 1000, 0.5, 80, "Radius at the top (end) in cm. Bigger than the start = tornado funnel."),
          R("h", "Height", 0, 2000, 1, 250, "Total height along +Z (up) in cm. 0 = flat spiral."),
          R("ua0", "Start angle", -360, 360, 1, 0, "Where the spiral starts around its Z (up) axis, in degrees: 0 = Unreal +X, 90 = +Y."),
          S("dir", "Direction", [["ccw", "Counter-clockwise"], ["cw", "Clockwise (like Rotate Z)"]], "ccw", "Which way the spiral turns, seen from above in Unreal's Top view (X up, Y right). Clockwise = +X toward +Y, like a positive Rotate Z."),
          R("res", "Points per turn", 8, 128, 1, 48, "Smoothness. 32–48 per turn is plenty.")],
        eval: c => {
          const turns = Math.max(0.01, num(c.p("turns"), 3)), r0 = num(c.p("r0"), 20), r1 = num(c.p("r1"), 80), h = num(c.p("h"), 250);
          const n = Math.max(3, Math.min(4096, Math.ceil(turns * clampI(c.p("res"), 8, 128)) + 1)), dir = c.p("dir") === "cw" ? -1 : 1, a0 = (-90 - num(c.p("ua0"), 0)) * D2R, pts = [];
          for (let i = 0; i < n; i++) { const t = i / (n - 1), a = a0 + dir * turns * TAU * t, r = r0 + (r1 - r0) * t; pts.push([r * Math.cos(a), h * t, -r * Math.sin(a)]); }
          if (Math.hypot(r0, r1, h) < 1e-6) throw new Error("The spiral has no size.");
          return { points: pts, closed: false };
        } },
      mcedit: { title: "Curve (editable)", cat: "mcurve", kw: "curve editable edit draw custom spline bezier path points catmull rom",
        desc: "Draw your own curve: drag the points, double-click to add or remove one, scroll on a point to change its width (used by Sweep with “Use curve widths”). The mint dot is the start (U = 0).",
        inputs: [], outputs: CURVE_OUT,
        params: [{ t: "custom", k: "pts", label: "Points", tip: "Drag points to shape the curve. Double-click: add or remove a point. Mouse wheel on a point: its width. Shift: snap to the grid.", render: curveEditor },
          S("mode", "Mode", [["smooth", "Smooth (Catmull-Rom)"], ["sharp", "Sharp (straight lines)"]], "smooth", "Smooth passes a soft curve through every point; Sharp joins them with straight lines and corners."),
          R("res", "Resolution", 2, 64, 1, 16, "Smooth mode: points generated between two control points. 12–16 is smooth.", { when: p => p.mode !== "sharp" }),
          R("size", "Size", 1, 2000, 1, 200, "Size of the editor square in cm (the grid's ±1 box). 200 = the curve fits in 2 m."),
          S("plane", "Plane", [["xy", "Front (Unreal YZ, vertical, faces +X)"], ["xz", "Ground (Unreal XY, Top view: right = +Y, up = +X)"], ["yz", "Side (Unreal XZ: right = +X, up = +Z)"]], "xy", "The plane the drawing is placed in, in Unreal axes (shown in the corner of the editor). Front = as seen standing in front of the mesh (right = -Y), Ground = Unreal's Top view, Side = front of the mesh to the right."),
          C("uePlane", "Unreal plane layout", true, "Internal (v91).", { when: () => false }),
          C("closed", "Closed loop", false, "Joins the last point back to the first one.")],
        eval: c => {
          const raw = Array.isArray(c.p("pts")) && c.p("pts").length >= 2 ? c.p("pts") : DEF_PTS;
          const pts2 = raw.map(q => [num(q[0], 0), num(q[1], 0), num(q[2], 1)]), closed = !!c.p("closed") && pts2.length >= 3;
          const path = c.p("mode") === "sharp" ? pts2 : catmull2D(pts2, closed, clampI(c.p("res"), 2, 64));
          const k = num(c.p("size"), 200) / 2, pl = c.p("plane") || "xy";
          return { points: path.map(q => curvePlane(q[0] * k, q[1] * k, pl)), closed, widths: path.map(q => q[2]) };
        } },
      msweep: { title: "Sweep / Ribbon", cat: "mcurve", kw: "sweep ribbon trail slash tube extrude loft pipe beam tornado swoosh",
        desc: "Turns a curve into a mesh: a flat ribbon (slash, trail) or a round tube (beam, tornado), with a width profile and twist. UVs: U along the curve 0 → 1 (by length), V across the ribbon 0 → 1 (tube: around).",
        inputs: [{ n: "curve", t: "c", label: "Curve" }], outputs: MESH_OUT,
        params: [S("profile", "Profile", [["ribbon", "Flat ribbon"], ["tube", "Round tube"]], "ribbon", "Ribbon = a flat strip (slashes, trails). Tube = a round pipe (beams, tornado arms)."),
          R("width", "Width", 0.1, 1000, 0.5, 30, "Full width of the ribbon in cm.", { when: p => p.profile !== "tube" }),
          R("radius", "Radius", 0.1, 500, 0.5, 10, "Radius of the tube in cm.", { when: p => p.profile === "tube" }),
          S("align", "Align", [["center", "Centered"], ["left", "Grow left"], ["right", "Grow right"]], "center", "Where the curve sits across the ribbon. Grow left: the curve is the V = 0 edge; Grow right: the V = 1 edge. On a counter-clockwise ground arc, Grow left fills the inside.", { when: p => p.profile !== "tube" }),
          R("segs", "Length segs", 2, 1024, 1, 64, "Divisions along the curve (resampled evenly by length). 48–96 for a slash."),
          R("wsegs", "Width segs", 1, 32, 1, 1, "Divisions across the ribbon. Raise it before bending or adding noise.", { when: p => p.profile !== "tube" }),
          R("sides", "Tube sides", 3, 64, 1, 12, "Divisions around the tube.", { when: p => p.profile === "tube" }),
          S("shape", "Width shape", [["const", "Constant"], ["ramp", "Ramp (start → end)"], ["taper", "Taper both ends"]], "const", "How the width changes along the curve. Taper both ends gives the classic thin–thick–thin slash."),
          R("wStart", "Start width", 0, 3, 0.01, 0, "Width multiplier at the start of the curve (U = 0). 0 = pointed.", { when: p => p.shape !== "const" }),
          R("wEnd", "End width", 0, 3, 0.01, 1, "Width multiplier at the end of the curve (U = 1).", { when: p => p.shape !== "const" }),
          R("taperLen", "Taper length", 0.01, 0.5, 0.01, 0.3, "Part of the length used by each tapered end. 0.5 = the taper reaches the middle.", { when: p => p.shape === "taper" }),
          S("ease", "Falloff", EASES, "inout", "Curve of the width change. Ease out = fattens fast then holds; Ease in = stays thin longer.", { when: p => p.shape !== "const" }),
          C("useCW", "Use curve widths", true, "Multiplies the width by the per-point widths stored in the curve (wheel on a point in the editable curve)."),
          S("facing", "Facing", [["fixed", "Fixed up vector"], ["follow", "Follow the curve"]], "fixed", "Fixed keeps the ribbon flat relative to the up axis (best for flat slashes). Follow the curve rolls with it without flips (best for 3D paths)."),
          S("up", "Up axis", AXES, "Z", "The axis the ribbon faces (Fixed) or starts facing (Follow). Z (up) = lies flat on the ground."),
          R("roll", "Roll", -180, 180, 1, 0, "Rotates the profile around the curve, in degrees. 90 = the ribbon stands up like a wall."),
          R("twist", "Twist", -10, 10, 0.05, 0, "Full turns of twist from start to end. 0.5 = a half turn."),
          C("double", "Double-sided", false, "Adds the back faces (with flipped normals) so the ribbon is visible from both sides without a two-sided material.")],
        eval: c => sweep(c, ensureCurve(c.in("curve"))) },

      /* ===== Modifiers ===== */
      mxform: { title: "Transform", cat: "mmod", kw: "transform move translate rotate scale offset position size mirror",
        desc: "Moves, rotates and scales a mesh, in Unreal axes: X forward, Y right, Z up. Rotation works like an Unreal actor's Rotation (roll, then pitch, then yaw, same signs), after the scale and before the move. Negative scale mirrors and keeps faces correct. UVs are kept.",
        inputs: MESH_IN, outputs: MESH_OUT,
        params: [R("ux", "Move X (forward)", -2000, 2000, 1, 0, "Offset along Unreal X (forward) in cm."), R("uy", "Move Y (right)", -2000, 2000, 1, 0, "Offset along Unreal Y (right) in cm."), R("uz", "Move Z (up)", -2000, 2000, 1, 0, "Offset along Unreal Z (up) in cm."),
          R("roll", "Rotate X (roll)", -180, 180, 1, 0, "Roll, like Rotation X in Unreal's Details panel: around X (forward). +90 tips +Y down to -Z."), R("pitch", "Rotate Y (pitch)", -180, 180, 1, 0, "Pitch, like Rotation Y in Unreal: around Y (right). +90 points the nose (+X) up to +Z."), R("yaw", "Rotate Z (yaw)", -180, 180, 1, 0, "Yaw, like Rotation Z in Unreal: around Z (up). +90 turns +X to +Y."),
          R("usx", "Scale X", -10, 10, 0.01, 1, "Scale along Unreal X (forward). Negative mirrors."), R("usy", "Scale Y", -10, 10, 0.01, 1, "Scale along Unreal Y (right). Negative mirrors."), R("usz", "Scale Z", -10, 10, 0.01, 1, "Scale along Unreal Z (up). Negative mirrors."),
          R("s", "Uniform scale", 0.01, 10, 0.01, 1, "Multiplies all three scales. 2 = twice as big.")],
        eval: c => {
          const m = withNormals(ensureMesh(c.in("mesh"))), s = num(c.p("s"), 1);
          const U = xformUE({ ux: num(c.p("ux"), 0), uy: num(c.p("uy"), 0), uz: num(c.p("uz"), 0), urx: -num(c.p("roll"), 0), ury: -num(c.p("pitch"), 0), urz: num(c.p("yaw"), 0),   // Unreal's roll and pitch turn the other way than the right-hand rule
            usx: num(c.p("usx"), 1) * s, usy: num(c.p("usy"), 1) * s, usz: num(c.p("usz"), 1) * s });
          const A = U.A, B = U.B, t = U.t, det = U.det;
          const o = cloneMesh(m), p = o.positions, n = o.normals;
          for (let i = 0; i < p.length; i += 3) {
            const x = p[i], y = p[i + 1], z = p[i + 2];
            p[i] = A[0] * x + A[1] * y + A[2] * z + t[0]; p[i + 1] = A[3] * x + A[4] * y + A[5] * z + t[1]; p[i + 2] = A[6] * x + A[7] * y + A[8] * z + t[2];
            const a = n[i], b = n[i + 1], d = n[i + 2];
            const nx = B[0] * a + B[1] * b + B[2] * d, ny = B[3] * a + B[4] * b + B[5] * d, nz = B[6] * a + B[7] * b + B[8] * d, l = Math.hypot(nx, ny, nz);
            if (l > 1e-20) { n[i] = nx / l; n[i + 1] = ny / l; n[i + 2] = nz / l; }
          }
          if (det < 0) { o.indices = o.indices.slice(); flipWinding(o.indices); }
          return o;
        } },
      mbend: { title: "Bend", cat: "mmod", kw: "bend curve curl arc warp deform wrap",
        desc: "Bends the mesh along one axis by an angle (360 = a full circle). Needs enough segments along that axis. UVs are kept.",
        inputs: MESH_IN, outputs: MESH_OUT,
        params: [R("angle", "Angle", -360, 360, 1, 90, "Total bend in degrees. Negative bends the other way."),
          S("along", "Along axis", AXES, "Y", "The axis that gets curved (the length of the mesh), in Unreal axes."),
          S("toward", "Toward axis", AXES, "Z", "The mesh curls toward the + side of this axis (negative Angle: the - side). Must differ from the Along axis."),
          S("pivot", "Pivot", [["center", "Center (both ends move)"], ["start", "Start (the - end stays)"], ["end", "End (the + end stays)"]], "center", "Which part stays in place while the rest bends.")],
        eval: c => {
          const m = ensureMesh(c.in("mesh")), th = num(c.p("angle"), 90) * D2R, a = UAX[c.p("along")] ?? 1; let t = UAX[c.p("toward")] ?? 2;
          if (t === a) t = (a + 1) % 3;
          const b = boundsUE(m), L = b.size[a];
          if (Math.abs(th) < 1e-5 || L < 1e-6) return cloneMesh(withNormals(m));
          const pv = c.p("pivot"), Rr = L / th, s0 = pv === "start" ? b.min[a] : pv === "end" ? b.max[a] : b.center[a];
          return deformUE(m, (x, y, z, o) => {
            o[0] = x; o[1] = y; o[2] = z;
            const s = o[a] - s0, d = o[t], ang = s / Rr;
            o[a] = s0 + (Rr - d) * Math.sin(ang); o[t] = Rr - (Rr - d) * Math.cos(ang);
          });
        } },
      mtwist: { title: "Twist", cat: "mmod", kw: "twist spin screw rotate along swirl tornado deform",
        desc: "Rotates slices of the mesh more and more along an axis, like wringing a towel. UVs are kept.",
        inputs: MESH_IN, outputs: MESH_OUT,
        params: [R("angle", "Angle", -1440, 1440, 1, 180, "Total twist in degrees from one end to the other."),
          S("axis", "Axis", AXES, "Z", "The axis to twist around (through the mesh center), in Unreal axes. A positive Angle turns the + end like a positive Rotate on that axis in Transform (Unreal's roll / pitch / yaw).")],
        eval: c => {
          const a = UAX[c.p("axis")] ?? 2, m = ensureMesh(c.in("mesh")), th = (a === 2 ? 1 : -1) * num(c.p("angle"), 180) * D2R, i1 = (a + 1) % 3, i2 = (a + 2) % 3;
          const b = boundsUE(m), L = b.size[a]; if (Math.abs(th) < 1e-6 || L < 1e-6) return cloneMesh(withNormals(m));
          const c1 = b.center[i1], c2 = b.center[i2], mn = b.min[a];
          return deformUE(m, (x, y, z, o) => {
            o[0] = x; o[1] = y; o[2] = z;
            const ang = ((o[a] - mn) / L - 0.5) * th, ca = Math.cos(ang), sa = Math.sin(ang), u = o[i1] - c1, v = o[i2] - c2;
            o[i1] = c1 + u * ca - v * sa; o[i2] = c2 + u * sa + v * ca;
          });
        } },
      mtaper: { title: "Taper", cat: "mmod", kw: "taper scale cone thin pinch funnel narrow deform",
        desc: "Scales the mesh across an axis, from a start scale at one end to an end scale at the other. UVs are kept.",
        inputs: MESH_IN, outputs: MESH_OUT,
        params: [S("axis", "Axis", AXES, "Z", "The axis along which the scale changes, in Unreal axes."),
          R("s0", "Start scale", 0, 5, 0.01, 1, "Scale at the - end of the axis (e.g. the bottom for Z)."),
          R("s1", "End scale", 0, 5, 0.01, 0.2, "Scale at the + end of the axis (e.g. the top for Z). 0 = pointed."),
          S("ease", "Falloff", EASES, "lin", "How the scale goes from start to end.")],
        eval: c => {
          const m = ensureMesh(c.in("mesh")), a = UAX[c.p("axis")] ?? 2, i1 = (a + 1) % 3, i2 = (a + 2) % 3, s0 = num(c.p("s0"), 1), s1 = num(c.p("s1"), 0.2), ek = c.p("ease");
          const b = boundsUE(m), L = b.size[a]; if (L < 1e-6) return cloneMesh(withNormals(m));
          const c1 = b.center[i1], c2 = b.center[i2], mn = b.min[a];
          const out = deformUE(m, (x, y, z, o) => {
            o[0] = x; o[1] = y; o[2] = z;
            const k = s0 + (s1 - s0) * ease(ek, (o[a] - mn) / L);
            o[i1] = c1 + (o[i1] - c1) * k; o[i2] = c2 + (o[i2] - c2) * k;
          });
          return out;
        } },
      mnoise: { title: "Noise Displace", cat: "mmod", kw: "noise displace random jitter distort turbulence wobble organic perturb",
        desc: "Pushes vertices with smooth 3D noise: along their normals, or in all directions. Needs enough segments. UVs are kept.",
        inputs: MESH_IN, outputs: MESH_OUT,
        params: [R("amount", "Amount", 0, 200, 0.1, 5, "Maximum displacement in cm."),
          R("scale", "Noise size", 1, 1000, 1, 40, "Size of the noise blobs in cm. Smaller = busier."),
          R("oct", "Detail", 1, 4, 1, 2, "Layers of finer noise added on top."),
          R("seed", "Seed", 0, 999, 1, 1, "Changes the random pattern."),
          R("evo", "Evolution", 0, 20, 0.01, 0, "Scrolls through the noise to find a nicer variation."),
          S("mode", "Direction", [["normal", "Along normals"], ["xyz", "All directions (3D)"]], "normal", "Along normals swells and dents the surface; All directions wobbles it like heat haze.")],
        eval: c => {
          const m = withNormals(ensureMesh(c.in("mesh"))), amt = num(c.p("amount"), 5), sc = 1 / Math.max(0.01, num(c.p("scale"), 40)), oct = clampI(c.p("oct"), 1, 4), seed = clampI(c.p("seed"), 0, 99999), evo = num(c.p("evo"), 0);
          if (amt === 0) return cloneMesh(m);
          const o = cloneMesh(m), p = o.positions, n = m.normals, xyz = c.p("mode") === "xyz";
          for (let i = 0; i < p.length; i += 3) {
            const X = p[i] * sc + evo, Y = p[i + 1] * sc, Z = p[i + 2] * sc;
            if (xyz) { p[i] += amt * fbm(X, Y, Z, seed, oct); p[i + 1] += amt * fbm(X + 31.7, Y + 11.3, Z, seed + 7, oct); p[i + 2] += amt * fbm(X, Y + 23.1, Z + 41.9, seed + 13, oct); }
            else { const d = amt * fbm(X, Y, Z, seed, oct); p[i] += n[i] * d; p[i + 1] += n[i + 1] * d; p[i + 2] += n[i + 2] * d; }
          }
          return recomputeNormalsKeepEdges(o, n, m.positions);
        } },
      mmerge: { title: "Merge", cat: "mmod", kw: "merge combine join append union add group",
        desc: "Combines up to 4 meshes into one (no welding). UVs of each mesh are kept as they are.",
        inputs: [{ n: "a", t: "m", label: "Mesh A" }, { n: "b", t: "m", label: "Mesh B" }, { n: "c", t: "m", label: "Mesh C" }, { n: "d", t: "m", label: "Mesh D" }], outputs: MESH_OUT,
        params: [],
        eval: c => {
          const list = ["a", "b", "c", "d"].map(k => c.in(k)).filter(m => m && m.positions && m.indices);
          if (!list.length) throw new Error("Plug at least one mesh into Merge.");
          return AF.mesh.merge(list.map(m => {
            const o = withNormals(m.uvs ? m : Object.assign({}, m, { uvs: new Float32Array(m.positions.length / 3 * 2) }));
            return o;
          }));
        } }
    };
    // slider ranges for normal use (the number box still accepts up to max)
    const SOFT = { mplane: { w: 500, h: 500, sx: 64, sy: 64 }, mdisc: { ro: 500, ri: 500, seg: 128, rings: 16 },
      mcylinder: { rb: 200, rt: 200, h: 1000, seg: 64, hseg: 64 }, msphere: { r: 300, seg: 64, rings: 48 },
      mtorus: { R: 300, r: 100, seg: 128, sides: 32 }, mcline: { n: 64 }, mcarc: { r: 500, n: 128 },
      mcspiral: { turns: 10, r0: 300, r1: 300, h: 1000, res: 64 }, mcedit: { res: 32, size: 1000 },
      msweep: { width: 300, radius: 100, segs: 128, wsegs: 8, sides: 32 }, mxform: { s: 4 },
      mtaper: { s0: 2, s1: 2 }, mnoise: { amount: 50, scale: 300 } };
    Object.entries(SOFT).forEach(([t, m]) => defs[t].params.forEach(f => { if (f.k in m) f.softMax = m[f.k]; }));
    // ctx.p falls back to the field default (graphs built in code or saved before a field existed)
    Object.values(defs).forEach(d => {
      const dv = {}; d.params.forEach(f => { if (f.k) dv[f.k] = f.def; });
      const ev = d.eval;
      d.eval = ctx => ev(Object.assign(Object.create(ctx), { p: k => { const v = ctx.p(k); return v === undefined ? dv[k] : v; } }));
    });
    return defs;
  });

  /* ---------- Presets ---------- */
  const out = (id, x, y) => ({ id, type: "meshout", x, y, p: {} });
  const L = (from, to, ti) => ({ from, fo: "out", to, ti: ti || "mesh" });
  const slashGraph = name => ({ name, nodes: [
      { id: 1, type: "mcarc", x: 0, y: 40, p: { r: 100, a0: -60, a1: 120, n: 64, plane: "xz" } },
      { id: 2, type: "msweep", x: 280, y: 40, p: { profile: "ribbon", width: 40, align: "left", segs: 64, shape: "taper", wStart: 0, wEnd: 0.15, taperLen: 0.5, ease: "out" } },
      { id: 3, type: "meshout", x: 560, y: 40, p: {} }],
    links: [L(1, 2, "curve"), L(2, 3)] });
  AF.meshPresets.default = () => slashGraph("Slash (simple)");
  AF.meshPresets.slash = () => ({ name: "Slash", nodes: [
      { id: 1, type: "mcarc", x: 0, y: 40, p: { r: 120, a0: -80, a1: 150, n: 80, plane: "xz" } },
      { id: 2, type: "msweep", x: 280, y: 40, p: { profile: "ribbon", width: 55, align: "left", segs: 96, wsegs: 4, shape: "taper", wStart: 0, wEnd: 0.1, taperLen: 0.45, ease: "out", twist: 0.08, double: true } },
      { id: 3, type: "mxform", x: 560, y: 40, p: { rx: 0, rz: 18, ty: 100 } },
      out(4, 840, 40)],
    links: [L(1, 2, "curve"), L(2, 3), L(3, 4)] });
  AF.meshPresets.shockwave = () => ({ name: "Shockwave", nodes: [
      { id: 1, type: "mdisc", x: 0, y: 40, p: { ro: 150, ri: 110, seg: 96, rings: 2, orient: "up", uvmode: "radial" } },
      out(2, 300, 40)],
    links: [L(1, 2)] });
  AF.meshPresets.tornado = () => ({ name: "Tornado", nodes: [
      { id: 1, type: "mcspiral", x: 0, y: 40, p: { turns: 3, r0: 15, r1: 80, h: 300, res: 48 } },
      { id: 2, type: "msweep", x: 280, y: 40, p: { profile: "tube", radius: 12, segs: 192, sides: 12, shape: "ramp", wStart: 0.25, wEnd: 1.2, ease: "in", facing: "follow" } },
      out(3, 560, 40)],
    links: [L(1, 2, "curve"), L(2, 3)] });
  AF.meshPresets.beam = () => ({ name: "Beam", nodes: [
      { id: 1, type: "mcylinder", x: 0, y: 40, p: { rb: 12, rt: 12, h: 600, seg: 24, hseg: 8, open: true, pivot: "base" } },
      { id: 2, type: "mxform", x: 300, y: 40, p: { rz: -90 } },
      out(3, 580, 40)],
    links: [L(1, 2), L(2, 3)] });
})();
