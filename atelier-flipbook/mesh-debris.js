/* VFX All-in-One · mesh-debris.js — extension module (see mesh-core.js for the contract). v97.
 * Stone, snow and ice debris for the Mesh tab:
 *   mdebchunk : one chunk (a rock with flat chipped facets, a soft lumpy snow clump, a pointed ice shard), for Niagara mesh particles.
 *   mdebris   : many chunks at once: a Burst (animated: thrown up, falling with gravity, bouncing, spinning; same vertices on every
 *               frame, so it exports as a VAT), a Pile (stacked on the ground) or a Row (the variations side by side, to pick from).
 * Parameters speak Unreal axes (X forward, Y right, Z up; gravity pulls toward −Z); the computation runs in the internal Y-up space.
 * Every output has normals, box-projected UVs (in cm, like a world-aligned texture: no stretching) and vertex colors:
 *   R = random value per chunk (0..1), G = chunk index 0..1 (0 = first), B = how much the face points up (snow on top of rocks), A = 1. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const num = (v, d) => (v === undefined || v === null || v === "" || isNaN(+v)) ? d : +v;
  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
  const fromUE = (X, Y, Z) => [-Y, Z, X];   // Unreal (X fwd, Y right, Z up) -> internal (Y-up)
  const smooth = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1e-9), 0, 1); return t * t * (3 - 2 * t); };
  const G = () => AF.meshGeo;

  /* seeded random (mulberry32) */
  function rng(seed) {
    let a = (Math.imul((seed | 0) ^ 0x5bd1e995, 2654435761) ^ 0x9e3779b9) >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const randUnit = r => { const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };
  /* 3×3 matrices, row-major */
  const mul3 = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
  const axisAngle = (ax, an) => { const [x, y, z] = ax, c = Math.cos(an), s = Math.sin(an), t = 1 - c;
    return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
  const randRot = r => { const u1 = r(), u2 = r() * TAU, u3 = r() * TAU, a = Math.sqrt(1 - u1), b = Math.sqrt(u1);   // uniform random quaternion
    const qx = a * Math.sin(u2), qy = a * Math.cos(u2), qz = b * Math.sin(u3), qw = b * Math.cos(u3);
    return [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw), 2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw), 2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)]; };
  const yawRot = an => [Math.cos(an), 0, Math.sin(an), 0, 1, 0, -Math.sin(an), 0, Math.cos(an)];

  /* ---------- icosphere (welded), cached per level ---------- */
  const icoMemo = [];
  function icosphere(level) {
    if (icoMemo[level]) return icoMemo[level];
    const t = (1 + Math.sqrt(5)) / 2, P = [];
    [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
      .forEach(v => { const l = Math.hypot(v[0], v[1], v[2]); P.push(v[0] / l, v[1] / l, v[2] / l); });
    let F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    for (let l = 0; l < level; l++) {
      const mid = new Map(), NF = [];
      const m = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let i = mid.get(k); if (i !== undefined) return i;
        let x = P[a * 3] + P[b * 3], y = P[a * 3 + 1] + P[b * 3 + 1], z = P[a * 3 + 2] + P[b * 3 + 2]; const n = Math.hypot(x, y, z); i = P.length / 3; P.push(x / n, y / n, z / n); mid.set(k, i); return i; };
      for (let f = 0; f < F.length; f += 3) { const a = F[f], b = F[f + 1], c = F[f + 2], ab = m(a, b), bc = m(b, c), ca = m(c, a); NF.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
      F = NF;
    }
    // the faces above are counter-clockwise seen from outside (front face = outward), checked by tests/debris-check.js
    return icoMemo[level] = { P: Float64Array.from(P), I: Uint32Array.from(F) };
  }

  /* ---------- one chunk, welded, internal axes, centred, largest side = size ----------
   * q: { style, size, lx, ly, lz (UE proportions), detail, cuts, depth, rough, lumps, soft, point, flat }
   * Stone / Ice: a convex block cut by random planes, like a piece of a fractured rock (Voronoi fracture): large flat faces, few triangles.
   *              Detail then subdivides those faces so Roughness can chisel them (0 = clean low-poly).
   * Snow       : a subdivided sphere, lumpy, with soft pressed sides. */
  function chunkShape(q, seed) {
    const r = rng(seed), fs = seed * 0.6180339 % 1 * 97, fbm = G().fbm;
    // semi-axes, internal order: x = UE Y (width), y = UE Z (height), z = UE X (length)
    const A = [Math.max(0.05, q.ly), Math.max(0.05, q.lz), Math.max(0.05, q.lx)];
    let P, I;
    if (q.style === "snow") {
      const ico = icosphere(clampI(q.detail, 0, 4)), nv = ico.P.length / 3; P = new Float64Array(ico.P.length); I = ico.I;
      for (let i = 0; i < nv; i++) {
        const vx = ico.P[i * 3], vy = ico.P[i * 3 + 1], vz = ico.P[i * 3 + 2], k = 1 + q.lumps * fbm(vx * 1.4 + fs, vy * 1.4, vz * 1.4, seed & 0xffff, 2) * 2;   // big lumps
        P[i * 3] = vx * A[0] * k; P[i * 3 + 1] = vy * A[1] * k; P[i * 3 + 2] = vz * A[2] * k;
      }
      const nv2 = nv, sup = n => { let h = 0; for (let i = 0; i < nv2; i++) h = Math.max(h, P[i * 3] * n[0] + P[i * 3 + 1] * n[1] + P[i * 3 + 2] * n[2]); return h; };
      const cut = (n, d, soft) => { for (let i = 0; i < nv2; i++) {   // soft planar press: smooth max, so the edges stay round
        const f = P[i * 3] * n[0] + P[i * 3 + 1] * n[1] + P[i * 3 + 2] * n[2] - d, e = soft > 0 ? (f >= soft ? f : f > -soft ? (f + soft) * (f + soft) / (4 * soft) : 0) : Math.max(0, f);
        if (e) { P[i * 3] -= e * n[0]; P[i * 3 + 1] -= e * n[1]; P[i * 3 + 2] -= e * n[2]; } } };
      for (let k = 0, nc = clampI(q.cuts, 0, 24); k < nc; k++) { const n = randUnit(r), h = sup(n); cut(n, h * (1 - q.depth * (0.35 + 0.65 * r())), q.soft * h); }
      if (q.flat > 0) { const h = sup([0, -1, 0]); cut([0, -1, 0], h * (1 - q.flat), q.soft * h * 0.5); }
    } else {
      /* convex polytope as a list of faces (outward, counter-clockwise), clipped by planes */
      let F = [];
      if (q.style === "ice") {   // hexagonal crystal with pointed ends along the length
        const tip = clamp(q.point, 0, 0.95), zr = 1 - tip, tw = r() * TAU, ring = z => Array.from({ length: 6 }, (_, k) => { const a = tw + k * TAU / 6; return [Math.cos(a) * A[0], Math.sin(a) * A[1], z * A[2]]; });
        const lo = ring(-zr), hi = ring(zr), t0 = [0, 0, -A[2]], t1 = [0, 0, A[2]];
        for (let k = 0; k < 6; k++) { const k1 = (k + 1) % 6;
          if (zr > 1e-3) F.push([lo[k], lo[k1], hi[k1], hi[k]]);
          F.push([hi[k], hi[k1], t1]); F.push([lo[k1], lo[k], t0]); }
      } else {
        const ico = icosphere(0), R0 = randRot(r);   // icosahedron turned at random: the cuts do the rest
        for (let f = 0; f < ico.I.length; f += 3) F.push([0, 1, 2].map(j => { const v = ico.I[f + j] * 3, x = ico.P[v], y = ico.P[v + 1], z = ico.P[v + 2]; return [(R0[0] * x + R0[1] * y + R0[2] * z) * A[0], (R0[3] * x + R0[4] * y + R0[5] * z) * A[1], (R0[6] * x + R0[7] * y + R0[8] * z) * A[2]]; }));
      }
      const dot = (a, n) => a[0] * n[0] + a[1] * n[1] + a[2] * n[2];
      const sup = n => { let h = -Infinity; for (const f of F) for (const v of f) h = Math.max(h, dot(v, n)); return h; };
      const clip = (n, d) => {   // keep dot(p, n) <= d, close the hole with a cap face
        const NF = [], cap = [];
        for (const f of F) {
          const o = [];
          for (let i = 0; i < f.length; i++) {
            const a = f[i], b = f[(i + 1) % f.length], da = dot(a, n) - d, db = dot(b, n) - d;
            if (da <= 0) o.push(a);
            if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; o.push(p); cap.push(p); }
            else if (da === 0) cap.push(a);
          }
          if (o.length >= 3) NF.push(o);
        }
        if (cap.length >= 3) {
          const c = [0, 1, 2].map(k => cap.reduce((s, p) => s + p[k], 0) / cap.length), u0 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
          let u = [u0[1] * n[2] - u0[2] * n[1], u0[2] * n[0] - u0[0] * n[2], u0[0] * n[1] - u0[1] * n[0]]; const ul = Math.hypot(...u); u = u.map(x => x / ul);
          const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];   // u × v = n: increasing angle = counter-clockwise seen from outside
          const pts = []; cap.forEach(p => { if (!pts.some(q2 => Math.hypot(q2[0] - p[0], q2[1] - p[1], q2[2] - p[2]) < 1e-7)) pts.push(p); });
          if (pts.length >= 3) { pts.sort((a, b) => Math.atan2(dot([a[0] - c[0], a[1] - c[1], a[2] - c[2]], v), dot([a[0] - c[0], a[1] - c[1], a[2] - c[2]], u)) - Math.atan2(dot([b[0] - c[0], b[1] - c[1], b[2] - c[2]], v), dot([b[0] - c[0], b[1] - c[1], b[2] - c[2]], u))); NF.push(pts); }
        }
        F = NF;
      };
      for (let k = 0, nc = clampI(q.cuts, 0, 24); k < nc; k++) {
        let n = randUnit(r); if (q.style === "ice") { n[2] *= 0.35; const l = Math.hypot(...n); n = n.map(x => x / l); }   // ice: breaks mostly along the length (long facets)
        clip(n, sup(n) * (1 - q.depth * (0.45 + 0.55 * r())));
      }
      if (q.flat > 0) { const n = [0, -1, 0]; clip(n, sup(n) * (1 - q.flat)); }
      // weld the corners and fan-triangulate every (convex) face
      const key = new Map(), PP = [], II = [];
      const vid = p => { const k = Math.round(p[0] * 1e5) + "," + Math.round(p[1] * 1e5) + "," + Math.round(p[2] * 1e5); let i = key.get(k); if (i === undefined) { i = PP.length / 3; PP.push(p[0], p[1], p[2]); key.set(k, i); } return i; };
      for (const f of F) { const ids = f.map(vid).filter((x, i, a) => x !== a[(i + 1) % a.length]); for (let i = 1; i + 1 < ids.length; i++) if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) II.push(ids[0], ids[i], ids[i + 1]); }
      P = Float64Array.from(PP); I = Uint32Array.from(II);
      // subdivide (Detail) so Roughness has vertices to move inside the faces
      for (let l = 0, nl = q.rough > 0 ? clampI(q.detail, 0, 3) : 0; l < nl; l++) {
        const mid = new Map(), Q = Array.from(P), NI = [];
        const m = (a, b) => { const k = a < b ? a * 1048576 + b : b * 1048576 + a; let i = mid.get(k); if (i !== undefined) return i; i = Q.length / 3; Q.push((Q[a * 3] + Q[b * 3]) / 2, (Q[a * 3 + 1] + Q[b * 3 + 1]) / 2, (Q[a * 3 + 2] + Q[b * 3 + 2]) / 2); mid.set(k, i); return i; };
        for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2], ab = m(a, b), bc = m(b, c), ca = m(c, a); NI.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
        P = Float64Array.from(Q); I = Uint32Array.from(NI);
      }
    }
    const nv = P.length / 3;
    // fine roughness along the direction from the centre
    if (q.rough > 0) {
      let rm = 0; for (let i = 0; i < nv; i++) rm += Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); rm = rm / nv || 1;
      for (let i = 0; i < nv; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], l = Math.hypot(x, y, z) || 1, d = q.rough * rm * fbm(x / rm * 4.5 + fs, y / rm * 4.5, z / rm * 4.5, (seed + 17) & 0xffff, 3) * 2;
        P[i * 3] += x / l * d; P[i * 3 + 1] += y / l * d; P[i * 3 + 2] += z / l * d;
      }
    }
    // centre on the bounds and scale so the largest side = size
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    const s = Math.max(0.01, q.size) / Math.max(1e-6, mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
    for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = (P[i * 3 + k] - (mn[k] + mx[k]) / 2) * s;
    return { P, I };
  }

  /* welded shape -> output mesh: flat (every face its own corners) or smooth (shared normals, split only where the box UV changes side).
   * Box UVs in cm (uvSize cm = one tile), seen like a world-aligned texture in Unreal axes. */
  function finishChunk(sh, flat, uvSize) {
    const P = sh.P, I = sh.I, nt = I.length / 3, nvW = P.length / 3;
    const sn = AF.mesh.computeNormals({ positions: Float32Array.from(P), indices: I }).normals;
    const pos = [], nrm = [], uv = [], idx = new Uint32Array(I.length), map = new Map(), inv = 1 / Math.max(0.01, uvSize);
    for (let t = 0; t < nt; t++) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      // dominant Unreal axis of the face: X = internal z, Y = internal x, Z = internal y
      const ax = Math.abs(fz) >= Math.abs(fx) && Math.abs(fz) >= Math.abs(fy) ? 0 : Math.abs(fx) >= Math.abs(fy) ? 1 : 2;
      for (let k = 0; k < 3; k++) {
        const vi = I[t * 3 + k], key = flat ? t * 3 + k : vi * 3 + ax; let o = map.get(key);
        if (o === undefined) {
          o = pos.length / 3; map.set(key, o);
          const x = P[vi * 3], y = P[vi * 3 + 1], z = P[vi * 3 + 2], X = z, Y = -x, Z = y;   // Unreal coordinates
          pos.push(x, y, z);
          if (flat) nrm.push(fx, fy, fz); else nrm.push(sn[vi * 3], sn[vi * 3 + 1], sn[vi * 3 + 2]);
          // top / bottom: U along Y, V along X ; front / back (X): U along Y, V up ; sides (Y): U along X, V up
          if (ax === 2) uv.push(Y * inv + 0.5, X * inv + 0.5); else if (ax === 0) uv.push(Y * inv + 0.5, Z * inv + 0.5); else uv.push(X * inv + 0.5, Z * inv + 0.5);
        }
        idx[t * 3 + k] = o;
      }
    }
    return { positions: Float32Array.from(pos), normals: Float32Array.from(nrm), uvs: Float32Array.from(uv), indices: idx };
  }

  /* parameters of a chunk from the node (style-specific sliders) */
  function chunkParams(p, size, extra) {
    const st = p("style") || "stone", o = { style: st, size, lx: num(p("lx"), 1), ly: num(p("ly"), 0.85), lz: num(p("lz"), 0.7), detail: st === "snow" ? clampI(num(p("ndetail"), 3), 0, 4) : clampI(num(p("sdetail"), 1), 0, 3), flat: clamp(num(p("flat"), 0), 0, 0.9), point: 0, soft: 0 };
    if (st === "snow") Object.assign(o, { cuts: num(p("ncuts"), 3), depth: 0.3, lumps: num(p("nlumps"), 0.2), soft: clamp(num(p("nsoft"), 0.25), 0, 1), rough: num(p("ncrumb"), 0.04) });
    else if (st === "ice") Object.assign(o, { lx: o.lx * num(p("ilen"), 2.4), cuts: num(p("icuts"), 6), depth: clamp(num(p("idepth"), 0.45), 0, 0.95), lumps: 0.02, rough: 0.005, point: clamp(num(p("ipoint"), 0.55), 0, 0.95) });
    else Object.assign(o, { cuts: num(p("cuts"), 10), depth: clamp(num(p("depth"), 0.4), 0, 0.95), lumps: 0, rough: num(p("rough"), 0.015) });
    return Object.assign(o, extra || {});
  }
  const flatOf = p => { const s = p("shade") || "auto"; return s === "auto" ? (p("style") || "stone") !== "snow" : s === "flat"; };

  /* colors: R random per chunk, G index, B up-facing (from the normals given), A 1 */
  function paintColors(m, rv, gv) {
    const nv = m.positions.length / 3, c = new Float32Array(nv * 4), n = m.normals;
    for (let i = 0; i < nv; i++) { c[i * 4] = rv; c[i * 4 + 1] = gv; c[i * 4 + 2] = n ? clamp(n[i * 3 + 1], 0, 1) : 0; c[i * 4 + 3] = 1; }
    return c;
  }

  /* small cache: chunks only depend on the shape parameters, not on time */
  const memo = new Map(), meshIds = new WeakMap(); let meshId = 0;
  const idOf = m => { if (!m) return 0; let i = meshIds.get(m); if (!i) { i = ++meshId; meshIds.set(m, i); } return i; };
  function cached(key, make) {
    let v = memo.get(key); if (v) { memo.delete(key); memo.set(key, v); return v; }
    v = make(); memo.set(key, v); if (memo.size > 24) memo.delete(memo.keys().next().value); return v;
  }

  /* rotate + place a chunk into the output arrays (positions / normals) */
  function place(dstP, dstN, off, src, Rm, s, cx, cy, cz) {
    const P = src.positions, N = src.normals, n = P.length / 3;
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], o = (off + i) * 3;
      dstP[o] = (Rm[0] * x + Rm[1] * y + Rm[2] * z) * s + cx; dstP[o + 1] = (Rm[3] * x + Rm[4] * y + Rm[5] * z) * s + cy; dstP[o + 2] = (Rm[6] * x + Rm[7] * y + Rm[8] * z) * s + cz;
      const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2];
      dstN[o] = Rm[0] * a + Rm[1] * b + Rm[2] * c; dstN[o + 1] = Rm[3] * a + Rm[4] * b + Rm[5] * c; dstN[o + 2] = Rm[6] * a + Rm[7] * b + Rm[8] * c;
    }
  }
  const lowY = (src, Rm) => { const P = src.positions; let m = Infinity; for (let i = 0; i < P.length; i += 3) { const y = Rm[3] * P[i] + Rm[4] * P[i + 1] + Rm[5] * P[i + 2]; if (y < m) m = y; } return -m; };   // height of the centre above the ground when resting

  AF.registerMeshNodes(H => {
    const { R, S, C } = H;
    const MESH_OUT = [{ n: "out", t: "m", label: "Mesh" }];
    const STYLES = [["stone", "Stone (flat chipped facets)"], ["snow", "Snow (soft lumpy clump)"], ["ice", "Ice (pointed shard)"]];
    const isS = p => (p.style || "stone") === "stone", isN = p => p.style === "snow", isI = p => p.style === "ice";
    /* the shape sliders, shared by both nodes */
    const shapeFields = (o) => [
      S("style", "Material", STYLES, o.style || "stone", "Kind of debris. Stone: a rock with flat broken faces. Snow: a soft, rounded, lumpy clump of packed snow. Ice: a long shard with pointed ends. Each one shows its own sliders below."),
      R("size", o.sizeLabel || "Size", 0.5, 2000, 0.5, o.size, o.sizeTip || "Largest side of the chunk, in cm.", { softMax: 300 }),
      R("lx", "Length (X)", 0.1, 4, 0.01, 1, "Proportion along Unreal X (forward). The largest of the three proportions gets the Size."),
      R("ly", "Width (Y)", 0.1, 4, 0.01, 0.85, "Proportion along Unreal Y (right)."),
      R("lz", "Height (Z)", 0.1, 4, 0.01, 0.7, "Proportion along Unreal Z (up). Lower = a flatter chunk that lies on the ground."),
      R("cuts", "Facets", 0, 24, 1, 10, "Number of flat breaks cut into the rock. 3 = a rounded block, 8 to 14 = a sharp broken chunk.", { when: isS }),
      R("depth", "Break depth", 0, 0.95, 0.01, 0.4, "How deep the breaks cut. Higher = smaller, sharper, more angular chunk.", { when: isS }),
      R("rough", "Roughness", 0, 0.2, 0.001, 0.015, "Small bumps chiselled into the faces (needs Detail 1 or more). Keep it low so the big faces stay readable.", { when: isS }),
      R("nlumps", "Lumps", 0, 0.6, 0.005, 0.2, "How lumpy the clump is: 0 = a smooth ball, 0.3 = a lumpy snowball.", { when: isN }),
      R("ncuts", "Pressed sides", 0, 12, 1, 3, "Flattened sides, like snow that was pressed or broken off a bank.", { when: isN }),
      R("nsoft", "Softness", 0, 1, 0.01, 0.25, "Rounds the edges of the packed sides. 0 = sharp edges like hard-packed snow, 0.5 = very soft.", { when: isN }),
      R("ncrumb", "Crumbs", 0, 0.2, 0.001, 0.04, "Fine grainy bumps on the surface.", { when: isN }),
      R("ilen", "Shard length ×", 1, 6, 0.01, 2.4, "How much longer than wide the shard is (along Unreal X).", { when: isI }),
      R("icuts", "Facets", 0, 24, 1, 6, "Number of flat breaks along the shard.", { when: isI }),
      R("idepth", "Break depth", 0, 0.95, 0.01, 0.45, "How deep the breaks cut.", { when: isI }),
      R("ipoint", "Pointed ends", 0, 0.95, 0.01, 0.55, "Narrows both ends of the shard into points.", { when: isI }),
      R("flat", "Flat bottom", 0, 0.9, 0.01, o.flat || 0, "Cuts the underside flat (Unreal −Z), so the chunk lies steadily on the ground."),
      R("sdetail", "Detail", 0, 3, 1, o.sdetail, "0 = clean low-poly rock (few triangles: best for VAT and many particles). 1 to 3 = each face is split 4×, 16×, 64× so Roughness can chisel it.", { when: isS }),
      R("ndetail", "Detail", 0, 4, 1, o.ndetail, "Smoothness of the clump: 1 = 80 faces, 2 = 320, 3 = 1280, 4 = 5120. VAT: keep the total under 8192 vertices.", { when: isN }),
      S("shade", "Shading", [["auto", "Auto (Stone / Ice flat, Snow smooth)"], ["flat", "Flat (faceted)"], ["smooth", "Smooth"]], "auto", "Flat shows every facet sharply (low-poly rock); Smooth rounds the light across faces (snow)."),
      R("uvs", "Texture size", 1, 2000, 1, o.uvs || 50, "Size of one texture tile in cm. UVs are projected from the 6 sides of a box (like World Aligned Texture in Unreal), so nothing stretches and every chunk gets the same texel density.", { softMax: 300 })];

    const defs = {
      mdebchunk: { title: "Debris Chunk (stone / snow / ice)", cat: "mdebris",
        kw: "debris rock stone pebble chunk boulder rubble snow snowball clump ice shard crystal fragment gravel low poly niagara mesh particle débris pierre roche caillou neige glace éclat",
        desc: "One chunk of debris: a broken rock with flat facets, a soft lumpy clump of snow, or a pointed ice shard. Change the Seed for another variation. Centred on its middle (good pivot for spinning Niagara mesh particles). Vertex colors: R = random per chunk, B = faces pointing up (snow on top), for the material.",
        inputs: [], outputs: MESH_OUT,
        params: [...shapeFields({ size: 40, sdetail: 1, ndetail: 3, uvs: 50 }),
          S("pivot", "Pivot", [["center", "Centre (spins nicely)"], ["bottom", "Bottom (sits on Z = 0)"]], "center", "Where the origin is. Centre for Niagara mesh particles that spin; Bottom to place it on the ground."),
          R("seed", "Seed", 0, 9999, 1, 1, "Another variation of the same kind of chunk.")],
        eval: c => {
          const p = k => c.p(k), q = chunkParams(p, Math.max(0.5, num(p("size"), 40))), seed = clampI(p("seed"), 0, 99999), flat = flatOf(p), uvs = num(p("uvs"), 50);
          const key = "c|" + JSON.stringify(q) + "|" + seed + "|" + flat + "|" + uvs;
          const base = cached(key, () => { const m = finishChunk(chunkShape(q, seed + 1), flat, uvs); m.colors = paintColors(m, rng(seed * 7 + 3)(), 0); return m; });
          if ((p("pivot") || "center") !== "bottom") return base;
          const o = Object.assign({}, base, { positions: base.positions.slice() }), P = o.positions; let mn = Infinity;
          for (let i = 1; i < P.length; i += 3) mn = Math.min(mn, P[i]); for (let i = 1; i < P.length; i += 3) P[i] -= mn;
          return o;
        } },

      mdebris: { title: "Debris Burst / Pile", cat: "mdebris", animated: true,
        kw: "debris burst explosion impact rubble pile heap scatter rocks stones snow chunks ice shards throw fly gravity bounce fall spin vat crumble destruction break ground hit avalanche débris éclats explosion tas neige pierre",
        desc: "Many chunks at once. Burst: thrown out of the impact point, falling with gravity, bouncing and spinning, then resting (or shrinking / sinking away): the vertices stay the same on every frame, so Export > Export VAT plays it in Unreal. Pile: chunks stacked on the ground. Row: all the variations side by side along Y. Export > FBX with One file per piece writes one mesh file per chunk (for the Meshes list of a Niagara Mesh Renderer). Plug your own mesh into Chunk to throw that instead.",
        inputs: [{ n: "piece", t: "m", label: "Chunk (optional)" }], outputs: MESH_OUT,
        params: [
          S("layout", "Layout", [["burst", "Burst (animated, VAT)"], ["pile", "Pile on the ground"], ["row", "Row of variations"]], "burst", "Burst animates the chunks flying out; Pile and Row are still meshes."),
          R("count", "Chunks", 1, 96, 1, 12, "Number of chunks. VAT: the total must stay under 8192 vertices (see the vertex count in the 3D view).", { softMax: 48 }),
          ...shapeFields({ size: 25, sdetail: 0, ndetail: 2, uvs: 50, sizeLabel: "Chunk size", sizeTip: "Largest side of a chunk, in cm (before Size variation). With a plugged Chunk: a scale (1 = its own size) is used instead, see Size random." }),
          R("svar", "Size random", 0, 1, 0.01, 0.55, "Chunks are randomly smaller: 0.5 = between half size and full size."),
          R("pvar", "Shape random", 0, 1, 0.01, 0.35, "Random change of the Length / Width / Height of each chunk."),
          R("seed", "Seed", 0, 9999, 1, 1, "Another random set of chunks."),
          // burst
          R("height", "Height", 0, 5000, 1, 220, "Highest point (cm) of a chunk thrown straight up at normal speed.", { softMax: 1000, when: p => (p.layout || "burst") === "burst" }),
          R("air", "Air time", 0.05, 1, 0.01, 0.42, "Time in the air of that chunk, as a part of the animation (0.5 = half). With Height it sets the gravity: short time + big height = a violent burst.", { when: p => (p.layout || "burst") === "burst" }),
          R("spread", "Spread°", 0, 180, 1, 55, "Angle of the cone the chunks fly in, around the launch direction. 0 = all straight up, 90 = a half sphere (ground impact), 180 = every direction (explosion in the air).", { when: p => (p.layout || "burst") === "burst" }),
          R("dx", "Direction X", -1, 1, 0.01, 0, "Launch direction, Unreal X (forward). With Y and Z: (0, 0, 1) = up, (1, 0, 1) = up and forward.", { when: p => (p.layout || "burst") === "burst" }),
          R("dy", "Direction Y", -1, 1, 0.01, 0, "Launch direction, Unreal Y (right).", { when: p => (p.layout || "burst") === "burst" }),
          R("dz", "Direction Z", -1, 1, 0.01, 1, "Launch direction, Unreal Z (up).", { when: p => (p.layout || "burst") === "burst" }),
          R("vvar", "Speed variation", 0, 1, 0.01, 0.4, "Some chunks fly slower: 0.4 = between 60 % and 100 % of the speed (and a bit faster).", { when: p => (p.layout || "burst") === "burst" }),
          R("r0", "Start radius", 0, 500, 0.5, 12, "Size of the cluster the chunks start from, in cm.", { softMax: 100, when: p => (p.layout || "burst") === "burst" }),
          R("z0", "Start height", 0, 2000, 1, 0, "Height of the impact point above the ground (Unreal Z), in cm. The ground stays at Z = 0.", { softMax: 500, when: p => (p.layout || "burst") === "burst" }),
          R("stagger", "Stagger", 0, 0.8, 0.01, 0.05, "Chunks leave at random moments within this part of the animation (0 = all at once).", { when: p => (p.layout || "burst") === "burst" }),
          R("bounces", "Bounces", 0, 4, 1, 1, "Bounces on the ground before resting.", { when: p => (p.layout || "burst") === "burst" }),
          R("bounce", "Bounciness", 0, 0.9, 0.01, 0.3, "Height kept at each bounce. Stone 0.3, snow 0.05 (snow lands and stops).", { when: p => (p.layout || "burst") === "burst" }),
          R("spin", "Spin", 0, 12, 0.05, 2, "Turns of a chunk per animation while it flies (random axis). It stops spinning once it rests.", { softMax: 6, when: p => (p.layout || "burst") === "burst" }),
          S("end", "At the end", [["stay", "Stay on the ground"], ["shrink", "Shrink away (snow melts)"], ["sink", "Sink into the ground"]], "stay", "What the chunks do at the end of the animation. Shrink or Sink makes them disappear, so the effect can end cleanly.", { when: p => (p.layout || "burst") === "burst" }),
          R("t1", "Disappear from", 0, 1, 0.01, 0.75, "Moment the chunks start to shrink / sink (part of the animation). They are gone at the end.", { when: p => (p.layout || "burst") === "burst" && p.end && p.end !== "stay" }),
          // pile / row
          R("radius", "Pile radius", 0, 3000, 1, 60, "Radius of the ground area the chunks fall on, in cm. Small = a high heap, large = scattered rubble.", { softMax: 500, when: p => p.layout === "pile" }),
          R("gap", "Gap", 0, 500, 0.5, 10, "Space between the chunks of the row, in cm.", { softMax: 100, when: p => p.layout === "row" })],
        eval: c => {
          const p = k => c.p(k), lay = p("layout") || "burst", n = clampI(p("count"), 1, 96), seed = clampI(p("seed"), 0, 99999);
          const svar = clamp(num(p("svar"), 0.55), 0, 1), pvar = clamp(num(p("pvar"), 0.35), 0, 1), flat = flatOf(p), uvs = num(p("uvs"), 50);
          const piece = c.in("piece"), own = piece && AF.mesh.isMesh(piece) ? G().withNormals(piece) : null;
          const size = Math.max(0.5, num(p("size"), 25)), q0 = chunkParams(p, size);
          /* chunks (shape only, centred, with their scale and start rotation) */
          const set = cached("s|" + JSON.stringify(q0) + "|" + [n, seed, svar, pvar, flat, uvs, idOf(own)].join(","), () => {
            const r = rng(seed * 131 + 7), list = [];
            for (let i = 0; i < n; i++) {
              const s = 1 - svar * r(), v = () => 1 + pvar * (r() * 2 - 1), rv = r();
              let m;
              if (own) { const P = own.positions; let cx = 0, cy = 0, cz = 0; const nv = P.length / 3; for (let j = 0; j < P.length; j += 3) { cx += P[j]; cy += P[j + 1]; cz += P[j + 2]; }
                cx /= nv || 1; cy /= nv || 1; cz /= nv || 1; const Q = new Float32Array(P.length); for (let j = 0; j < P.length; j += 3) { Q[j] = (P[j] - cx) * s; Q[j + 1] = (P[j + 1] - cy) * s; Q[j + 2] = (P[j + 2] - cz) * s; }
                m = { positions: Q, normals: own.normals, uvs: own.uvs || new Float32Array(nv * 2), indices: own.indices }; }
              else { const q = Object.assign({}, q0, { size: size * s, lx: q0.lx * v(), ly: q0.ly * v(), lz: q0.lz * v() }); m = finishChunk(chunkShape(q, seed * 1000 + i + 1), flat, uvs); }
              list.push({ m, rv, rot: randRot(r), r: r });
            }
            // merged topology (indices, uvs) shared by every frame
            let nv = 0, ni = 0; list.forEach(o => { o.off = nv; nv += o.m.positions.length / 3; ni += o.m.indices.length; });
            const I = new Uint32Array(ni), U = new Float32Array(nv * 2); let io = 0;
            list.forEach(o => { U.set(o.m.uvs, o.off * 2); const J = o.m.indices; for (let j = 0; j < J.length; j++) I[io + j] = J[j] + o.off; io += J.length; });
            const parts = list.map((o, i) => ({ name: "Chunk_" + String(i + 1).padStart(2, "0"), v0: o.off, nv: o.m.positions.length / 3, i0: 0, ni: o.m.indices.length }));
            for (let i = 1; i < parts.length; i++) parts[i].i0 = parts[i - 1].i0 + parts[i - 1].ni;
            return { list, nv, I, U, parts };
          });
          const NV = set.nv, Pout = new Float32Array(NV * 3), Nout = new Float32Array(NV * 3), r = rng(seed * 977 + 11);
          const col = new Float32Array(NV * 4), paint = (o, i) => { const nv = o.m.positions.length / 3;
            for (let j = 0; j < nv; j++) { const k = (o.off + j) * 4; col[k] = o.rv; col[k + 1] = n > 1 ? i / (n - 1) : 0; col[k + 2] = clamp(Nout[(o.off + j) * 3 + 1], 0, 1); col[k + 3] = 1; } };
          const rad = o => { const P = o.m.positions; let m = 0; for (let j = 0; j < P.length; j += 3) m = Math.max(m, Math.hypot(P[j], P[j + 1], P[j + 2])); return m; };

          if (lay === "row") {
            let w = 0; const ext = set.list.map(o => { const P = o.m.positions; let a = Infinity, b = -Infinity; for (let j = 0; j < P.length; j += 3) { a = Math.min(a, -P[j]); b = Math.max(b, -P[j]); } return [a, b]; });   // extent along UE Y = −internal x
            const gap = num(p("gap"), 10); ext.forEach(e => w += e[1] - e[0]); w += gap * (n - 1);
            let y = -w / 2;
            set.list.forEach((o, i) => { const Rm = [1, 0, 0, 0, 1, 0, 0, 0, 1], Y = y - ext[i][0]; y += ext[i][1] - ext[i][0] + gap;
              place(Pout, Nout, o.off, o.m, Rm, 1, -Y, lowY(o.m, Rm), 0); paint(o, i); });
          } else if (lay === "pile") {
            const R0 = num(p("radius"), 60), placed = [];
            set.list.forEach((o, i) => {
              const Rm = mul3(yawRot(r() * TAU), o.rot), h = lowY(o.m, Rm), rr = rad(o) * 0.72, a = r() * TAU, d = R0 * Math.sqrt(r());
              const x = Math.cos(a) * d, z = Math.sin(a) * d; let y = h;
              for (const q of placed) { const dd = Math.hypot(q.x - x, q.z - z), s = q.rr + rr; if (dd < s) y = Math.max(y, q.y + Math.sqrt(s * s - dd * dd) * 0.85); }
              placed.push({ x, y, z, rr });
              place(Pout, Nout, o.off, o.m, Rm, 1, x, y, z); paint(o, i);
            });
          } else {
            /* burst: gravity and launch speed from Height and Air time (a chunk thrown straight up at normal speed) */
            const H = Math.max(0, num(p("height"), 220)), T = Math.max(0.02, num(p("air"), 0.42)), g = 8 * H / (T * T), v0 = 4 * H / T;
            let dir = fromUE(num(p("dx"), 0), num(p("dy"), 0), num(p("dz"), 1)); { const l = Math.hypot(...dir); dir = l > 1e-6 ? dir.map(v => v / l) : [0, 1, 0]; }
            const t1 = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], ea = [t1[1] * dir[2] - t1[2] * dir[1], t1[2] * dir[0] - t1[0] * dir[2], t1[0] * dir[1] - t1[1] * dir[0]];
            { const l = Math.hypot(...ea); ea[0] /= l; ea[1] /= l; ea[2] /= l; }
            const eb = [dir[1] * ea[2] - dir[2] * ea[1], dir[2] * ea[0] - dir[0] * ea[2], dir[0] * ea[1] - dir[1] * ea[0]];
            const spread = clamp(num(p("spread"), 55), 0, 180) * D2R, vvar = clamp(num(p("vvar"), 0.4), 0, 1), r0 = num(p("r0"), 12), z0 = Math.max(0, num(p("z0"), 0));
            const stag = clamp(num(p("stagger"), 0.05), 0, 0.95), nb = clampI(p("bounces"), 0, 4), bnc = clamp(num(p("bounce"), 0.3), 0, 0.95), spin = num(p("spin"), 2) * TAU;
            const end = p("end") || "stay", te = clamp(num(p("t1"), 0.75), 0, 0.999), t = c.t;
            set.list.forEach((o, i) => {
              // random direction in the cone (uniform on the spherical cap)
              const ct = 1 - r() * (1 - Math.cos(spread)), st = Math.sqrt(Math.max(0, 1 - ct * ct)), ph = r() * TAU;
              const d = [0, 1, 2].map(k => dir[k] * ct + (ea[k] * Math.cos(ph) + eb[k] * Math.sin(ph)) * st);
              const k = 1 + vvar * (r() * 1.25 - 1), vel = d.map(v => v * v0 * k);
              const sp = randUnit(r), sr = r0 * Math.cbrt(r()), start = [sp[0] * sr, z0 + Math.abs(sp[1]) * sr, sp[2] * sr];
              const delay = stag * r(), axis = randUnit(r), w0 = spin * (0.5 + r()) * (r() < 0.5 ? -1 : 1), endJ = r() * 0.08;
              // flight segments: launch, then each bounce (vertical speed × bounciness, sliding speed × 0.55, spin × 0.5)
              const segs = []; let tt = delay, pos = start.slice(), v = vel.slice(), w = w0, ang = 0;
              for (let b = 0; b <= nb; b++) {
                const y0 = pos[1], vy = v[1], dur = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * y0))) / (g || 1e-9);
                if (!(dur > 1e-5) || !isFinite(dur)) break;
                segs.push({ t0: tt, dur, p: pos.slice(), v: v.slice(), a0: ang, w });
                tt += dur; ang += w * dur; pos = [pos[0] + v[0] * dur, 0, pos[2] + v[2] * dur];
                const vyEnd = vy - g * dur; v = [v[0] * 0.55, -vyEnd * bnc, v[2] * 0.55]; w *= 0.5;
                if (v[1] < v0 * 0.02) break;
              }
              const restP = pos, restA = ang;
              // contact height at the start of each segment and at its landing (no chunk goes through the ground)
              const hAt = a => lowY(o.m, mul3(axisAngle(axis, a), o.rot));
              let Rm, cx, cy, cz, sc = 1;
              const seg = segs.find(sg => t >= sg.t0 && t < sg.t0 + sg.dur);
              if (!segs.length || t < segs[0].t0) { Rm = o.rot; const h = hAt(0); [cx, cy, cz] = [start[0], start[1] + h, start[2]]; }
              else if (seg) {
                const tau = t - seg.t0, a = seg.a0 + seg.w * tau; Rm = mul3(axisAngle(axis, a), o.rot);
                const hs = hAt(seg.a0), he = hAt(seg.a0 + seg.w * seg.dur), f = tau / seg.dur;
                cx = seg.p[0] + seg.v[0] * tau; cz = seg.p[2] + seg.v[2] * tau; cy = seg.p[1] + seg.v[1] * tau - 0.5 * g * tau * tau + hs + (he - hs) * f;
              } else { Rm = mul3(axisAngle(axis, restA), o.rot); cx = restP[0]; cz = restP[2]; cy = hAt(restA); }
              if (end !== "stay") {
                const e = smooth(Math.min(te + endJ, 0.999), 1, t);
                if (end === "shrink") { sc = Math.max(1e-4, 1 - e); if (!seg && segs.length && t >= segs[0].t0) cy = hAt(restA) * sc; }   // resting: shrinks onto the ground
                else cy -= e * (2 * rad(o) + 1);
              }
              place(Pout, Nout, o.off, o.m, Rm, sc, cx, cy, cz);
              // colors: B from the resting orientation (top of the chunk once it lies on the ground)
              const nv = o.m.positions.length / 3, Rf = mul3(axisAngle(axis, restA), o.rot), N = o.m.normals;
              for (let j = 0; j < nv; j++) { const kk = (o.off + j) * 4; col[kk] = o.rv; col[kk + 1] = n > 1 ? i / (n - 1) : 0; col[kk + 2] = clamp(Rf[3] * N[j * 3] + Rf[4] * N[j * 3 + 1] + Rf[5] * N[j * 3 + 2], 0, 1); col[kk + 3] = 1; }
            });
          }
          return { positions: Pout, normals: Nout, uvs: set.U, indices: set.I, colors: col, parts: set.parts };
        } }
    };
    return defs;
  });

  /* ======================= examples ======================= */
  const N = (id, type, x, y, p) => ({ id, type, x, y, p: p || {} });
  const L = (from, to, ti) => ({ from, fo: "out", to, ti: ti || "mesh" });
  const MP = AF.meshPresets = AF.meshPresets || {};
  MP.rockBurst = () => ({ name: "Rock debris burst (VAT)", nodes: [
      N(1, "mdebris", 0, 40, { layout: "burst", style: "stone", count: 14, size: 26, height: 240, air: 0.4, spread: 60, bounces: 1, bounce: 0.3, spin: 2, stagger: 0.04 }),
      N(2, "meshout", 300, 40),
      N(3, "mwitness", 300, 200, { src: "man", ux: -260, alpha: 0.4 })],
    links: [L(1, 2)] });
  MP.snowBurst = () => ({ name: "Snow impact debris (VAT)", nodes: [
      N(1, "mdebris", 0, 40, { layout: "burst", style: "snow", count: 16, size: 22, flat: 0.15, svar: 0.6, height: 150, air: 0.42, spread: 70, bounces: 0, bounce: 0.05, spin: 1, end: "shrink", t1: 0.6, stagger: 0.06 }),
      N(2, "meshout", 300, 40),
      N(3, "mwitness", 300, 200, { src: "man", ux: -260, alpha: 0.4 })],
    links: [L(1, 2)] });
  MP.iceBurst = () => ({ name: "Ice shards burst (VAT)", nodes: [
      N(1, "mdebris", 0, 40, { layout: "burst", style: "ice", count: 12, size: 34, height: 260, air: 0.38, spread: 75, bounces: 1, bounce: 0.25, spin: 3, end: "sink", t1: 0.8 }),
      N(2, "meshout", 300, 40)],
    links: [L(1, 2)] });
  MP.rubblePile = () => ({ name: "Rubble pile (stones)", nodes: [
      N(1, "mdebris", 0, 40, { layout: "pile", style: "stone", count: 30, size: 30, radius: 55, svar: 0.6, seed: 4 }),
      N(2, "meshout", 300, 40)],
    links: [L(1, 2)] });
  MP.rockChunk = () => ({ name: "Rock chunk (Niagara mesh particle)", nodes: [
      N(1, "mdebchunk", 0, 40, { style: "stone", size: 40, sdetail: 1 }),
      N(2, "meshout", 300, 40)],
    links: [L(1, 2)] });
  MP.snowClump = () => ({ name: "Snow clump (Niagara mesh particle)", nodes: [
      N(1, "mdebchunk", 0, 40, { style: "snow", size: 30, flat: 0.15, ndetail: 3 }),
      N(2, "meshout", 300, 40)],
    links: [L(1, 2)] });
  MP.debrisRow = () => ({ name: "Debris variations (row, one FBX per chunk)", nodes: [
      N(1, "mdebris", 0, 40, { layout: "row", style: "stone", count: 6, size: 30, sdetail: 0, svar: 0.3 }),
      N(2, "meshout", 300, 40)],
    links: [L(1, 2)] });

  AF.debris = { chunkShape, finishChunk, icosphere, rng, randUnit, randRot, mul3, axisAngle, yawRot, place, lowY };   // also used by mesh-fracture.js and the tests
})();
