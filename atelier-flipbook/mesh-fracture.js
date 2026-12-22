/* VFX All-in-One · mesh-fracture.js (v113) — Mesh tab: break, displace and dress a mesh.
 *   mfract   : Fracture. Any mesh cut in Voronoi pieces, every cut closed by a cap; still, or thrown (same vertices on every frame = VAT).
 *   mdisptex : Displace by Texture. The brightness of a texture made in the tool pushes the surface.
 *   mscatter : Scatter on Surface. Copies of a mesh (crystals, spikes, debris) on another one, that can grow over time (VAT).
 * Parameters speak Unreal axes (X forward, Y right, Z up, cm); the computation runs in the internal Y-up space. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}; if (!AF.registerMeshNodes || !AF.debris) return;
  const { rng, randUnit, randRot, mul3, axisAngle, yawRot, place } = AF.debris;
  const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, num = (v, d) => Number.isFinite(+v) && v !== null && v !== "" ? +v : d, int = (v, a, b) => clamp(Math.round(+v || 0), a, b);
  const fromUE = (X, Y, Z) => [-Y, Z, X], smooth = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1e-9), 0, 1); return t * t * (3 - 2 * t); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const need = m => { if (!m || !m.positions || !m.indices || !m.indices.length) throw new Error("Plug a mesh into the Mesh input."); return AF.meshGeo.withNormals(m); };
  const memo = new Map(); let ids = 1; const idMap = new WeakMap(), idOf = o => { if (!o) return 0; let i = idMap.get(o); if (!i) { i = ids++; idMap.set(o, i); } return i; };
  const cached = (k, f) => { let r = memo.get(k); if (r) return r; r = f(); if (memo.size > 12) memo.delete(memo.keys().next().value); memo.set(k, r); return r; };

  /* ---------- polygon with holes -> triangles (ear clipping). pts: [{x, y}], loops: arrays of indices, outer counter-clockwise, holes clockwise ---------- */
  const area = (P, L) => { let a = 0; for (let i = 0, n = L.length; i < n; i++) { const p = P[L[i]], q = P[L[(i + 1) % n]]; a += p.x * q.y - q.x * p.y; } return a / 2; };
  const orient = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const inside = (P, L, p) => { let r = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = P[L[i]], b = P[L[j]]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) r = !r; } return r; };
  function bridge(P, L, H) {   // joins a hole to its outer loop by a cut from the hole's rightmost point
    let h = 0; H.forEach((v, i) => { if (P[v].x > P[H[h]].x) h = i; }); const m = P[H[h]]; let bx = Infinity, bi = -1;
    for (let i = 0; i < L.length; i++) { const a = P[L[i]], b = P[L[(i + 1) % L.length]]; if ((a.y > m.y) === (b.y > m.y) && a.y !== m.y) continue; if (a.y === b.y) continue; const x = a.x + (m.y - a.y) / (b.y - a.y) * (b.x - a.x); if (x >= m.x && x < bx) { bx = x; bi = a.x > b.x ? i : (i + 1) % L.length; } }
    if (bi < 0) return L; const c = { x: bx, y: m.y }; let best = bi, t0 = Infinity; const p0 = P[L[bi]];
    for (let i = 0; i < L.length; i++) { const q = P[L[i]]; if (q === p0 || q.x < m.x) continue; const s1 = orient(m, c, q), s2 = orient(c, p0, q), s3 = orient(p0, m, q); if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) { const t = Math.abs(q.y - m.y) / ((q.x - m.x) || 1e-12); if (t < t0) { const pr = P[L[(i + L.length - 1) % L.length]], nx = P[L[(i + 1) % L.length]]; if (orient(pr, q, nx) < 0) { t0 = t; best = i; } } } }
    return L.slice(0, best + 1).concat(H.slice(h), H.slice(0, h + 1), L.slice(best));
  }
  function ears(P, L, out) {
    let V = L.slice(), guard = V.length * 3;
    while (V.length > 3 && guard-- > 0) {
      let k = -1, worst = -Infinity, wi = 0; const n = V.length;
      for (let i = 0; i < n; i++) { const ia = V[(i + n - 1) % n], ib = V[i], ic = V[(i + 1) % n], a = P[ia], b = P[ib], c = P[ic], o = orient(a, b, c); if (o > worst) { worst = o; wi = i; } if (o <= 0) continue; let ok = true;
        for (let j = 0; j < n; j++) { const q = V[j]; if (q === ia || q === ib || q === ic) continue; const p = P[q]; if (orient(a, b, p) >= 0 && orient(b, c, p) >= 0 && orient(c, a, p) >= 0) { ok = false; break; } } if (ok) { k = i; break; } }
      if (k < 0) { k = V.findIndex((v, i) => orient(P[V[(i + n - 1) % n]], P[v], P[V[(i + 1) % n]]) === 0); if (k < 0) k = wi; }   // only flat or tangled corners left
      out.push(V[(k + n - 1) % n], V[k], V[(k + 1) % n]); V.splice(k, 1);
    }
    if (V.length === 3) out.push(V[0], V[1], V[2]);
  }
  function triangulate(P, loops) {
    const A = loops.map(L => [L, area(P, L)]), outer = A.filter(x => x[1] > 0).sort((a, b) => a[1] - b[1]).map(x => ({ L: x[0], base: x[0], H: [] })), out = [];
    A.filter(x => x[1] < 0).forEach(([H]) => { const o = outer.find(o => inside(P, o.base, P[H[0]])); if (o) o.H.push(H); });
    outer.forEach(o => { o.H.sort((a, b) => Math.max(...b.map(i => P[i].x)) - Math.max(...a.map(i => P[i].x))); let L = o.L; o.H.forEach(H => { L = bridge(P, L, H); }); ears(P, L, out); }); return out;
  }

  /* ---------- a mesh as triangles of corners { p: shared point, n, u, col } ---------- */
  function soup(m) {
    const P = m.positions, N = m.normals, U = m.uvs, I = m.indices, b = AF.mesh.bounds(m), s = 1e5 / (Math.max(...b.size) || 1), key = new Map(), pt = [];
    for (let i = 0; i < P.length; i += 3) { const k = Math.round(P[i] * s) + "," + Math.round(P[i + 1] * s) + "," + Math.round(P[i + 2] * s); let q = key.get(k); if (!q) { q = { v: [P[i], P[i + 1], P[i + 2]], id: key.size, d: 0 }; key.set(k, q); } pt.push(q); }
    const C = pt.map((p, i) => ({ p, n: [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], u: U ? [U[i * 2], U[i * 2 + 1]] : [0, 0], in: 0 })), T = [];
    for (let i = 0; i < I.length; i += 3) { const a = C[I[i]], b2 = C[I[i + 1]], c = C[I[i + 2]]; if (a.p !== b2.p && b2.p !== c.p && c.p !== a.p) T.push([a, b2, c]); }
    return { T, np: key.size, bounds: b };
  }
  const isOpen = T => { const e = new Map(); T.forEach(t => { for (let k = 0; k < 3; k++) { const a = t[k].p.id, b = t[(k + 1) % 3].p.id; const q = e.get(b + "_" + a); if (q) e.set(b + "_" + a, q - 1); else e.set(a + "_" + b, (e.get(a + "_" + b) || 0) + 1); } }); return [...e.entries()].filter(x => x[1] > 0).map(x => x[0].split("_").map(Number)); };
  /* an open surface (plane, ribbon) becomes a plate */
  function solidify(m, th, uvs) {
    const P = m.positions, nv = P.length / 3, w = soup(m), nSum = new Map(), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    w.T.forEach(t => { const f = cross(sub(t[1].p.v, t[0].p.v), sub(t[2].p.v, t[0].p.v)); t.forEach(c => { const s = nSum.get(c.p) || [0, 0, 0]; nSum.set(c.p, [s[0] + f[0], s[1] + f[1], s[2] + f[2]]); }); });
    let id = 0; const mk = (p, s) => { const n = unit(nSum.get(p)); return { v: [p.v[0] + n[0] * th * s, p.v[1] + n[1] * th * s, p.v[2] + n[2] * th * s], id: id++, d: 0 }; }, up = new Map(), dn = new Map(); nSum.forEach((_, p) => { up.set(p, mk(p, 0.5)); dn.set(p, mk(p, -0.5)); });
    const T = [], pts = new Map([...nSum.keys()].map(p => [p.id, p])); w.T.forEach(t => { T.push(t.map(c => ({ p: up.get(c.p), n: c.n, u: c.u, in: 0 }))); T.push([t[0], t[2], t[1]].map(c => ({ p: dn.get(c.p), n: c.n.map(x => -x), u: c.u, in: 0 }))); });
    let run = 0; isOpen(w.T).forEach(([a, b]) => { const A = pts.get(a), B = pts.get(b), n = unit(cross(sub(B.v, A.v), unit(nSum.get(A)))), L = Math.hypot(...sub(B.v, A.v)), c = (p, u, v) => ({ p, n, u: [u / uvs, v], in: 1 }), q = [c(dn.get(A), run, 0), c(dn.get(B), run + L, 0), c(up.get(B), run + L, th / uvs), c(up.get(A), run, th / uvs)]; run += L; T.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); });
    return { T, np: id, bounds: w.bounds };
  }
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /* keeps the side dot(p, n) <= d of a set of triangles, and closes the cut. st.id = next point id, uvs = size (cm) of the texture on the cuts */
  function clip(T, n, d, st, uvs) {
    const out = [], next = new Map(), cuts = new Map(), stamp = ++st.stamp; let any = false;
    for (const t of T) for (const c of t) { const p = c.p; if (p.s !== stamp) { p.s = stamp; p.d = dot(p.v, n) - d; if (Math.abs(p.d) < 1e-9) p.d = -1e-9; } if (p.d > 0) any = true; }
    if (!any) return T;
    const cut = (a, b) => { const x = a.p.id < b.p.id, p = x ? a.p : b.p, q = x ? b.p : a.p, k = p.id + "_" + q.id, f = p.d / (p.d - q.d); let c = cuts.get(k); if (!c) { c = { v: mix3(p.v, q.v, f), id: st.id++, d: 0 }; cuts.set(k, c); } const g = x ? f : 1 - f; return { p: c, n: unit(mix3(a.n, b.n, g)), u: [a.u[0] + (b.u[0] - a.u[0]) * g, a.u[1] + (b.u[1] - a.u[1]) * g], in: a.in }; };
    for (const t of T) {
      let k = 0; for (const c of t) if (c.p.d <= 0) k++; if (k === t.length) { out.push(t); continue; } if (!k) continue;
      const o = []; let ex = null, en = null;   // a convex face stays one convex face: no pile of small triangles
      for (let i = 0; i < t.length; i++) { const a = t[i], b = t[(i + 1) % t.length], ia = a.p.d <= 0, ib = b.p.d <= 0; if (ia) o.push(a); if (ia !== ib) { const x = cut(a, b); o.push(x); if (ia) ex = x.p; else en = x.p; } }
      if (o.length >= 3) out.push(o); push(en, ex);
    }
    function push(from, to) { const l = next.get(from); if (l) l.push(to); else next.set(from, [to]); }   // edge of the cap, the other way round
    const loops = []; for (const s of [...next.keys()]) while (next.get(s) && next.get(s).length) { const L = [s]; let p = next.get(s).pop(), g = 1e5; while (p && p !== s && g--) { L.push(p); const q = next.get(p); p = q && q.pop(); } if (p === s && L.length > 2) loops.push(L); }
    if (loops.length) {
      const h = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], u = unit(cross(h, n)), v = cross(n, u), Q = [], C = [], idx = loops.map(L => L.map(p => { Q.push({ x: dot(p.v, u), y: dot(p.v, v) }); C.push({ p, n, u: [dot(p.v, u) / uvs + 0.5, dot(p.v, v) / uvs + 0.5], in: 1 }); return C.length - 1; }));
      if (idx.length === 1) { const l = idx[0], m = l.length, big = Math.max(1e-12, Math.abs(area(Q, l))); if (area(Q, l) > 0 && l.every((v, i) => orient(Q[l[(i + m - 1) % m]], Q[v], Q[l[(i + 1) % m]]) > -1e-9 * big)) { out.push(l.map(i => C[i])); return out; } }   // convex cut: one face
      const tri = triangulate(Q, idx); for (let i = 0; i < tri.length; i += 3) if (tri[i] !== tri[i + 1] && tri[i + 1] !== tri[i + 2] && tri[i] !== tri[i + 2]) out.push([C[tri[i]], C[tri[i + 1]], C[tri[i + 2]]]);
    }
    return out;
  }
  /* convex face -> triangles, without slivers when points are aligned on an edge */
  function fan(t) { if (t.length === 3) return [t]; const V = t.slice(), out = []; const ar = (a, b, c) => { const f = cross(sub(b.p.v, a.p.v), sub(c.p.v, a.p.v)), m = Math.max(...[sub(b.p.v, a.p.v), sub(c.p.v, b.p.v), sub(a.p.v, c.p.v)].map(e => dot(e, e))); return Math.hypot(...f) / (m || 1); };
    while (V.length > 3) { let k = 0, best = -1; for (let i = 0; i < V.length; i++) { const q = ar(V[(i + V.length - 1) % V.length], V[i], V[(i + 1) % V.length]); if (q > best) { best = q; k = i; } } out.push([V[(k + V.length - 1) % V.length], V[k], V[(k + 1) % V.length]]); V.splice(k, 1); } out.push(V); return out; }
  function insideMesh(T, q) { let c = 0; for (const t of T) { const a = t[0].p.v, b = t[1].p.v, d = t[2].p.v;   // ray toward +Y, projected on XZ
    const o = (p, r) => (p[0] - q[0]) * (r[2] - q[2]) - (r[0] - q[0]) * (p[2] - q[2]), s1 = o(a, b), s2 = o(b, d), s3 = o(d, a); if (!((s1 > 0 && s2 > 0 && s3 > 0) || (s1 < 0 && s2 < 0 && s3 < 0))) continue; const S = s1 + s2 + s3; if ((a[1] * s2 + b[1] * s3 + d[1] * s1) / S > q[1]) c++; } return c & 1; }

  /* ---------- the pieces, at rest ---------- */
  function fracture(m, o) {
    let w = soup(m); const open = isOpen(w.T).length > 0; if (open && o.thick > 0) w = solidify(m, o.thick, o.uvs);
    if (w.T.length > 60000) throw new Error("This mesh has too many triangles to be fractured (" + w.T.length + "). Lower its segments: 60 000 at most.");
    const r = rng(o.seed * 7919 + 13), B = w.bounds, size = Math.max(...B.size) || 1, solid = !isOpen(w.T).length, sites = [], im = [0, 1, 2].map(k => B.center[k] + o.impact[k] * B.size[k] / 2), S = [1, 1, 1]; if (o.axis) S[{ x: 2, y: 0, z: 1 }[o.axis]] = 1 / Math.max(1, o.splin);
    for (let g = 0; sites.length < o.count && g < o.count * 60; g++) {
      let q; if (solid && g < o.count * 50) { q = [0, 1, 2].map(k => B.min[k] + r() * B.size[k]); if (o.conc > 0) { const f = Math.pow(r(), o.conc * 2.5); q = mix3(im, q, f); } if (!insideMesh(w.T, q)) continue; }
      else { const t = w.T[Math.floor(r() * w.T.length)]; let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; } q = [0, 1, 2].map(k => t[0].p.v[k] + (t[1].p.v[k] - t[0].p.v[k]) * a + (t[2].p.v[k] - t[0].p.v[k]) * b); if (o.conc > 0) { const f = Math.hypot(...sub(q, im)) / size; if (r() > Math.pow(1 - clamp(f, 0, 1), o.conc * 4)) continue; } }
      sites.push(q);
    }
    if (!sites.length) sites.push(B.center.slice());
    const st = { id: w.np + 1, stamp: 0 }, X = sites.map(p => p.map((v, k) => v * S[k])), pieces = [];
    X.forEach((a, i) => {
      let T = w.T; const near = X.map((b, j) => [j, (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2]).filter(x => x[0] !== i).sort((x, y) => x[1] - y[1]);
      for (const [j, d2] of near) { if (!T.length || d2 < 1e-12) break; let rad = 0; for (const t of T) for (const c of t) { const v = c.p.v; rad = Math.max(rad, (v[0] * S[0] - a[0]) ** 2 + (v[1] * S[1] - a[1]) ** 2 + (v[2] * S[2] - a[2]) ** 2); } if (d2 > rad * 4.0001) break;   // the other sites are too far to cut this piece
        const b = X[j], n0 = [0, 1, 2].map(k => (b[k] - a[k]) * S[k]), l = Math.hypot(...n0), n = n0.map(v => v / l), d = ((b[0] + a[0]) * (b[0] - a[0]) + (b[1] + a[1]) * (b[1] - a[1]) + (b[2] + a[2]) * (b[2] - a[2])) / 2 / l; T = clip(T, n, d, st, o.uvs); }
      if (T.length) pieces.push(T);
    });
    /* one vertex per (point, normal, uv) of a piece */
    const list = pieces.map(T0 => { const T = T0.flatMap(fan); const key = new Map(), P = [], N = [], U = [], In = [], I = [];
      T.forEach(t => t.forEach(c => { const k = c.p.id + "|" + c.in + "|" + c.n.map(v => Math.round(v * 1e3)) + "|" + c.u.map(v => Math.round(v * 1e4)); let q = key.get(k); if (q === undefined) { q = In.length; key.set(k, q); P.push(...c.p.v); N.push(...c.n); U.push(...c.u); In.push(c.in); } I.push(q); }));
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); } const c = mn.map((v, k) => (v + mx[k]) / 2);
      for (let i = 0; i < P.length; i++) P[i] -= c[i % 3]; return { c, vol: (mx[0] - mn[0]) * (mx[1] - mn[1]) * (mx[2] - mn[2]), positions: Float32Array.from(P), normals: Float32Array.from(N), uvs: Float32Array.from(U), indices: Uint32Array.from(I), In }; });
    let nv = 0, ni = 0; const parts = []; list.forEach((q, i) => { q.off = nv; parts.push({ name: "Piece_" + String(i + 1).padStart(2, "0"), v0: nv, nv: q.In.length, i0: ni, ni: q.indices.length }); nv += q.In.length; ni += q.indices.length; });
    const I = new Uint32Array(ni), U = new Float32Array(nv * 2), C = new Float32Array(nv * 4), rc = rng(o.seed * 31 + 5); let io = 0;
    list.forEach((q, i) => { const rv = rc(); U.set(q.uvs, q.off * 2); q.indices.forEach(x => { I[io++] = x + q.off; }); q.In.forEach((x, j) => C.set([rv, list.length > 1 ? i / (list.length - 1) : 0, x, 1], (q.off + j) * 4)); });
    return { list, nv, I, U, C, parts, im, size, ground: B.min[1], open: open && !(o.thick > 0) };
  }

  /* ---------- subdivision (each triangle in 4, seams stay closed) ---------- */
  function subdivide(m, levels) {
    let P = Array.from(m.positions), N = Array.from(m.normals), U = m.uvs ? Array.from(m.uvs) : null, U2 = m.uv2 ? Array.from(m.uv2) : null, C = m.colors ? Array.from(m.colors) : null, I = m.indices;
    for (let l = 0; l < levels; l++) { const mid = new Map(), J = []; if (I.length > 750000) throw new Error("Too many triangles: lower Subdivide."); const f = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; let i = mid.get(k); if (i !== undefined) return i; i = P.length / 3; const av = (A, s) => { if (A) for (let q = 0; q < s; q++) A.push((A[a * s + q] + A[b * s + q]) / 2); }; av(P, 3); av(N, 3); av(U, 2); av(U2, 2); av(C, 4); mid.set(k, i); return i; };
      for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], ab = f(a, b), bc = f(b, c), ca = f(c, a); J.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); } I = J; }
    for (let i = 0; i < N.length; i += 3) { const l2 = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l2; N[i + 1] /= l2; N[i + 2] /= l2; }
    return { positions: Float32Array.from(P), normals: Float32Array.from(N), uvs: U && Float32Array.from(U), uv2: U2 ? Float32Array.from(U2) : undefined, colors: C ? Float32Array.from(C) : undefined, indices: Uint32Array.from(I) };
  }
  const groupsOf = m => { const P = m.positions, key = new Map(), g = new Int32Array(P.length / 3), s = 1e5 / (Math.max(...AF.mesh.bounds(m).size) || 1); for (let i = 0; i < g.length; i++) { const k = Math.round(P[i * 3] * s) + "," + Math.round(P[i * 3 + 1] * s) + "," + Math.round(P[i * 3 + 2] * s); let q = key.get(k); if (q === undefined) { q = key.size; key.set(k, q); } g[i] = q; } return { g, n: key.size }; };

  AF.registerMeshNodes(H => {
    const { R, S, C, G } = H, MESH = [{ n: "out", t: "m", label: "Mesh" }], IN = [{ n: "mesh", t: "m", label: "Mesh" }], burst = p => p.mode === "burst", grow = p => !!p.grow;
    function sourceField({ p, beginEdit, onChange }) {
      const el = document.createElement("div"); el.className = "row wide"; const T = AF.heightTex; el.innerHTML = `<label>Texture</label><select aria-label="Texture"><option value="">The graph of the Flipbook / Texture tab</option></select>`;
      const s = el.querySelector("select"), g = document.createElement("optgroup"); g.label = "Library"; if (T) T.list().forEach(x => { const o = document.createElement("option"); o.value = x.key; o.textContent = x.name; g.appendChild(o); }); s.appendChild(g); s.value = p.src; if (s.selectedIndex < 0) s.value = "";
      s.onchange = () => { beginEdit(); p.src = s.value; onChange(true); }; return el;
    }
    return {
      mfract: { title: "Fracture", cat: "mdebris", animated: true, still: n => n.p.mode !== "burst", kw: "fracture voronoi break shatter destroy destruction pieces shards glass explode chaos crack debris vat casser briser fracturer morceaux",
        desc: "Breaks any mesh in pieces (Voronoi), with the inside of the cuts closed. Still pieces: export them one by one with One file per piece, for Niagara or Chaos. Thrown: the pieces fly and fall with the same vertices on every frame, so Export VAT plays it in Unreal. Vertex colors: R = random per piece, G = number of the piece, B = 1 on the inside of the cuts, to give them another material.",
        inputs: IN, outputs: MESH,
        params: [G("Pieces"), R("count", "Pieces", 2, 128, 1, 16, "How many pieces. More = slower the first time.", { softMax: 64 }), R("seed", "Seed", 0, 999, 1, 1, "Another way to break it."),
          R("conc", "Around the impact", 0, 2, 0.01, 0, "0 = pieces of about the same size everywhere. Higher = small pieces near the impact, big ones far away."),
          R("ix", "Impact X", -1.5, 1.5, 0.01, 0, "Where the blow lands, Unreal X (forward): −1 and 1 are the ends of the mesh."), R("iy", "Impact Y", -1.5, 1.5, 0.01, 0, "Where the blow lands, Unreal Y (right)."), R("iz", "Impact Z", -1.5, 1.5, 0.01, 0, "Where the blow lands, Unreal Z (up)."),
          S("axis", "Splinters along", [["", "No"], ["x", "X (forward)"], ["y", "Y (right)"], ["z", "Z (up)"]], "", "Long pieces along one axis: wood, crystal."), R("splin", "Splinter length", 1, 12, 0.1, 4, "How much longer than wide.", { when: p => !!p.axis }),
          R("thick", "Plate thickness", 0, 200, 0.1, 4, "Only for an open surface (Plane, Disc, Ribbon): turns it into a plate of this thickness in cm before breaking it, like a window. 0 = flat pieces without thickness.", { softMax: 30 }),
          R("uvs", "Inside texture size", 1, 2000, 1, 100, "Size in cm of one repeat of the texture on the inside of the cuts.", { softMax: 400 }),
          G("Movement"), S("mode", "Pieces", [["still", "Still"], ["burst", "Thrown (animated, VAT)"]], "still", "Still: the broken mesh, that you can open with Spread apart. Thrown: the pieces fly away from the impact and fall."),
          R("gap", "Spread apart", 0, 3, 0.01, 0, "Moves the pieces away from the impact, as an exploded view. 1 = twice as far from it.", { softMax: 1.5, when: p => !burst(p) }),
          R("t0", "Starts at", 0, 0.95, 0.01, 0.08, "Moment of the blow, as a part of the animation. Before it, the mesh is intact.", { when: burst }), R("wave", "Spreads over", 0, 0.8, 0.01, 0.08, "Time the crack takes to reach the farthest piece. 0 = everything breaks at once.", { when: burst }),
          R("speed", "Push", 0, 3000, 1, 260, "Speed of the pieces away from the impact, in cm per animation.", { softMax: 1000, when: burst }), R("up", "Upward push", -1000, 3000, 1, 160, "Speed added upward (Unreal Z), in cm per animation.", { softMin: 0, softMax: 1000, when: burst }), R("vvar", "Random speed", 0, 1, 0.01, 0.4, "Some pieces fly slower.", { when: burst }),
          R("grav", "Gravity", 0, 20000, 10, 900, "Pull toward the ground (−Z), in cm per animation². 0 = weightless.", { softMax: 4000, when: burst }), R("spin", "Spin", 0, 12, 0.05, 1.2, "Turns per animation, small pieces turn faster.", { softMax: 6, when: burst }),
          C("floor", "Land on the ground", true, "The pieces stop at the height of the bottom of the mesh. Off = they keep falling.", { when: burst }),
          S("end", "At the end", [["stay", "Stay"], ["shrink", "Shrink away"]], "stay", "Shrink away makes the pieces disappear at the end, so the effect can stop cleanly.", { when: burst })],
        eval: c => {
          const m = need(c.in("mesh")), p = k => c.p(k), o = { count: int(p("count"), 1, 128), seed: int(p("seed"), 0, 99999), conc: clamp(num(p("conc"), 0), 0, 4), impact: fromUE(num(p("ix"), 0), num(p("iy"), 0), num(p("iz"), 0)), axis: p("axis") || "", splin: num(p("splin"), 4), thick: Math.max(0, num(p("thick"), 0)), uvs: Math.max(0.1, num(p("uvs"), 100)) };
          const F = cached("f" + idOf(m) + JSON.stringify(o), () => fracture(m, o)), P = new Float32Array(F.nv * 3), N = new Float32Array(F.nv * 3), Id = [1, 0, 0, 0, 1, 0, 0, 0, 1], out = { positions: P, normals: N, uvs: F.U, indices: F.I, colors: F.C, parts: F.parts };
          if (p("mode") !== "burst") { const g = num(p("gap"), 0); F.list.forEach(q => { const d = sub(q.c, F.im); place(P, N, q.off, q, Id, 1, q.c[0] + d[0] * g, q.c[1] + d[1] * g, q.c[2] + d[2] * g); }); return out; }
          const r = rng(o.seed * 577 + 3), t0 = num(p("t0"), 0), wave = num(p("wave"), 0), sp = num(p("speed"), 0), up = num(p("up"), 0), vv = clamp(num(p("vvar"), 0), 0, 1), gr = Math.max(0, num(p("grav"), 0)), spin = num(p("spin"), 0) * TAU, far = Math.max(1e-6, ...F.list.map(q => Math.hypot(...sub(q.c, F.im)))), mv = Math.max(1e-9, ...F.list.map(q => q.vol));
          F.list.forEach(q => {
            const d0 = sub(q.c, F.im), dist = Math.hypot(...d0), jit = randUnit(r), dir = unit([d0[0] / far + jit[0] * 0.25, d0[1] / far + jit[1] * 0.25, d0[2] / far + jit[2] * 0.25]), k = 1 - vv * r(), ax = randUnit(r), w = spin * (0.5 + r()) * (r() < 0.5 ? -1 : 1) * (0.6 + 0.4 / Math.cbrt(q.vol / mv + 0.02) * 0.3), e = r() * 0.1;
            const v = [dir[0] * sp * k, dir[1] * sp * k + up * k, dir[2] * sp * k], tl = Math.max(0, c.t - t0 - wave * dist / far); let t = tl;
            if (p("floor") && gr > 0) { let low = Infinity; for (let i = 1; i < q.positions.length; i += 3) low = Math.min(low, q.positions[i]);   // resting height: turn the piece as it will land
              let land = 0; for (let it = 0; it < 4; it++) { const Rl = axisAngle(ax, w * land); low = Infinity; for (let i = 0; i < q.positions.length; i += 3) low = Math.min(low, Rl[3] * q.positions[i] + Rl[4] * q.positions[i + 1] + Rl[5] * q.positions[i + 2]); const h = q.c[1] + low - F.ground; land = (v[1] + Math.sqrt(Math.max(0, v[1] * v[1] + 2 * gr * Math.max(0, h)))) / gr; } t = Math.min(t, land); }
            const Rm = axisAngle(ax, w * t), s = p("end") === "shrink" ? Math.max(1e-4, 1 - smooth(0.7 + e, 0.999, c.t)) : 1; let y = q.c[1] + v[1] * t - 0.5 * gr * t * t;
            if (p("floor") && gr > 0) { let low = Infinity; for (let i = 0; i < q.positions.length; i += 3) low = Math.min(low, Rm[3] * q.positions[i] + Rm[4] * q.positions[i + 1] + Rm[5] * q.positions[i + 2]); y = Math.max(y, F.ground - low * s); if (tl > t) y = F.ground - low * s; }
            place(P, N, q.off, q, Rm, s, q.c[0] + v[0] * t, y, q.c[2] + v[2] * t);
          });
          return out;
        } },

      mdisptex: { title: "Displace by Texture", cat: "mmod", animated: true, still: n => !n.p.play, kw: "displace texture height map displacement relief bump sculpt noise deform flipbook déplacer relief hauteur",
        desc: "Pushes the surface along its normals with the brightness of a texture made in this tool: the graph of the Flipbook / Texture tab, or an example of the Library. White goes out, black goes in. The texture follows the UVs of the mesh. Play the flipbook animates the relief (VAT).",
        inputs: IN, outputs: MESH, memoKey: n => AF.heightTex ? AF.heightTex.key(n.p.src) : "",
        params: [{ t: "custom", label: "Texture", render: sourceField, tip: "Which texture pushes the surface. The graph of the Flipbook / Texture tab: change it there and come back, the mesh follows." }, { k: "src", t: "text", label: "Texture", def: "", tip: "Which texture pushes the surface.", when: () => false },
          R("amt", "Strength", -500, 500, 0.1, 20, "How far white is pushed, in cm. Negative = inward.", { softMin: -100, softMax: 100 }), R("mid", "Middle gray", 0, 1, 0.01, 0, "The brightness that does not move. 0 = everything goes out, 0.5 = dark goes in and bright goes out."),
          R("sub", "Subdivide", 0, 4, 1, 2, "Cuts every triangle in 4, this many times, to have enough vertices for the relief. Each step makes 4 times more triangles."), R("smooth", "Soften", 0, 10, 0.1, 1, "Blurs the texture before reading it, so a sharp edge does not make spikes."),
          R("tu", "Tiling U", 0.1, 16, 0.1, 1, "Repeats the texture along U."), R("tv", "Tiling V", 0.1, 16, 0.1, 1, "Repeats the texture along V."), R("ou", "Offset U", -1, 1, 0.01, 0, "Slides the texture along U. Animate it (◆) to make the relief travel."), R("ov", "Offset V", -1, 1, 0.01, 0, "Slides the texture along V."),
          C("play", "Play the flipbook", false, "Uses the animation of the flipbook instead of one image: the relief moves. The vertices stay the same, so Export VAT works."), C("col", "Height as color", true, "Writes the height (0 to 1) in the red channel of the vertex colors: a hot crack at the bottom, snow on the top, without another texture.")],
        eval: c => {
          const m0 = need(c.in("mesh")); if (!m0.uvs) throw new Error("This mesh has no UVs: add a UV node before (UV Planar, UV Box…).");
          const T = AF.heightTex, src = String(c.p("src") || ""); if (!T) throw new Error("Textures are not available here."); const tex = T.get(src, c.p("play") ? 16 : 1);
          if (!tex) throw new Error(src ? "This example is no longer in the Library: pick another texture." : "The Flipbook / Texture tab is empty. Make a texture there, or pick one from the Library.");
          const lv = int(c.p("sub"), 0, 4), m = lv ? cached("d" + idOf(m0) + "|" + lv, () => subdivide(m0, lv)) : m0, w = cached("g" + idOf(m), () => groupsOf(m)), Sz = tex.size, nf = tex.frames.length, tm = nf > 1 ? c.t * nf : 0, f0 = Math.floor(tm) % nf, f1 = (f0 + 1) % nf, ff = tm - Math.floor(tm);
          const rad = Math.round(num(c.p("smooth"), 0) * Sz / 128), blur = f => rad < 1 ? tex.frames[f] : cached("b" + idOf(tex) + "|" + f + "|" + rad, () => { let A = tex.frames[f]; for (let q = 0; q < 2; q++) for (const st of [1, Sz]) { const B = new Float32Array(A.length), o = st === 1 ? Sz : 1; for (let j = 0; j < Sz; j++) { let s = 0; for (let i = -rad; i <= rad; i++) s += A[j * o + ((i + Sz * 8) % Sz) * st]; for (let i = 0; i < Sz; i++) { B[j * o + i * st] = s / (2 * rad + 1); s += A[j * o + ((i + rad + 1) % Sz) * st] - A[j * o + ((i - rad + Sz * 8) % Sz) * st]; } } A = B; } return A; });
          const A = blur(f0), B = nf > 1 ? blur(f1) : A, mod = x => ((x % Sz) + Sz) % Sz, smp = (F, u, v) => { const x = u * Sz - 0.5, y = v * Sz - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, X = mod(i), Y = mod(j), X1 = mod(i + 1), Y1 = mod(j + 1); return (F[Y * Sz + X] * (1 - a) + F[Y * Sz + X1] * a) * (1 - b) + (F[Y1 * Sz + X] * (1 - a) + F[Y1 * Sz + X1] * a) * b; };
          const nv = m.positions.length / 3, h = new Float32Array(w.n), cnt = new Uint32Array(w.n), nn = new Float32Array(w.n * 3), tu = num(c.p("tu"), 1), tv = num(c.p("tv"), 1), ou = num(c.p("ou"), 0), ov = num(c.p("ov"), 0), amt = num(c.p("amt"), 0), mid = num(c.p("mid"), 0);
          const fix = (x, t) => t === Math.round(t) && x === 1 ? 1 - 0.5 / Sz : x === 0 ? 0.5 / Sz : x;   // the last column is read inside the image, not mixed with the first one
          for (let i = 0; i < nv; i++) { const u = fix(m.uvs[i * 2], tu) * tu - ou, v = fix(m.uvs[i * 2 + 1], tv) * tv - ov, g = w.g[i]; let x = smp(A, u, v); if (nf > 1) x += (smp(B, u, v) - x) * ff; h[g] += x; cnt[g]++; for (let k = 0; k < 3; k++) nn[g * 3 + k] += m.normals[i * 3 + k]; }
          const P = new Float32Array(nv * 3), col = c.p("col") ? new Float32Array(nv * 4) : m.colors;
          for (let i = 0; i < nv; i++) { const g = w.g[i], x = h[g] / cnt[g], l = Math.hypot(nn[g * 3], nn[g * 3 + 1], nn[g * 3 + 2]) || 1, d = (x - mid) * amt / l; for (let k = 0; k < 3; k++) P[i * 3 + k] = m.positions[i * 3 + k] + nn[g * 3 + k] * d; if (c.p("col")) col.set([x, m.colors ? m.colors[i * 4 + 1] : 0, m.colors ? m.colors[i * 4 + 2] : 0, 1], i * 4); }
          const o = Object.assign({}, m, { positions: P, normals: m.normals, colors: col, parts: lv ? undefined : m.parts }); if (!o.parts) delete o.parts; return AF.meshGeo.recomputeNormalsKeepEdges(o, m.normals, m.positions);
        } },

      mscatter: { title: "Scatter on Surface", cat: "mdebris", animated: true, still: n => !n.p.grow, kw: "scatter surface copy points instances crystals spikes thorns debris rocks grass moss grow distribute foliage parsemer cristaux pointes",
        desc: "Places copies of a mesh on the surface of another one: crystals on a rock, spikes on a sphere, debris on a crater. Nothing plugged into Piece = an ice crystal. Grow makes them come out over time with the same vertices on every frame (VAT). Vertex colors: R = random per piece, G = number of the piece, B = height along the piece.",
        inputs: [{ n: "mesh", t: "m", label: "Surface" }, { n: "piece", t: "m", label: "Piece" }], outputs: MESH,
        params: [G("Placement"), R("count", "Count", 1, 2000, 1, 40, "How many pieces. There can be fewer when Minimum distance or the slope limit leaves no room.", { softMax: 300 }), R("seed", "Seed", 0, 999, 1, 1, "Another random placement."), R("dist", "Minimum distance", 0, 500, 0.5, 6, "Smallest distance between two pieces, in cm.", { softMax: 100 }),
          R("sl0", "Slope from°", 0, 180, 1, 0, "Only where the surface is tilted at least this much. 0 = facing up (Z), 90 = a wall, 180 = facing down."), R("sl1", "Slope to°", 0, 180, 1, 180, "Only where the surface is tilted at most this much. 40 = only on top."), C("keep", "Keep the surface", true, "Off = only the pieces, to export them alone."),
          G("Piece"), R("size", "Size", 0.01, 20, 0.01, 1, "Scale of the pieces. 1 = the size of the mesh you plug in.", { softMax: 4 }), R("sizeR", "Random size", 0, 1, 0.01, 0.5, "Some pieces are smaller."), R("align", "Follow the surface", 0, 1, 0.01, 1, "1 = the piece points out of the surface. 0 = always straight up (Unreal Z), like plants."), R("tilt", "Random tilt°", 0, 90, 1, 15, "Leans every piece at random."), C("yaw", "Random turn", true, "Turns every piece at random around its own axis."),
          R("sink", "Sink", -200, 200, 0.1, 1, "Pushes the piece into the surface, in cm, to hide its base.", { softMin: -20, softMax: 50 }), S("piv", "Foot of the piece", [["low", "Its lowest point"], ["orig", "Its origin"]], "low", "Which point of the piece touches the surface."),
          G("Growth"), C("grow", "Grow", false, "The pieces come out of the surface during the animation."), R("g0", "Starts at", 0, 1, 0.01, 0, "Moment the first piece appears.", { when: grow }), R("g1", "Finished at", 0, 1, 0.01, 0.7, "Moment the last piece is fully grown.", { when: grow }), R("gd", "Time per piece", 0.01, 1, 0.01, 0.2, "How long one piece takes to grow, as a part of the animation.", { when: grow }),
          S("go", "Order", [["rnd", "Random"], ["up", "From bottom to top"], ["x", "Along X (forward)"], ["mid", "From the center"]], "rnd", "Which pieces come out first.", { when: grow }), R("over", "Overshoot", 0, 1, 0.01, 0.25, "The piece gets a bit too big, then settles: a snappier look.", { when: grow })],
        eval: c => {
          const s = need(c.in("mesh")), p = k => c.p(k), pc = c.in("piece"), pin = pc ? AF.meshGeo.withNormals(pc) : cached("ice", () => { const q = AF.debris.chunkShape({ style: "ice", size: 24, lx: 1, ly: 0.32, lz: 0.32, detail: 0, cuts: 2, depth: 0.15, rough: 0, lumps: 0, soft: 0, point: 0.45, flat: 0 }, 5), m = AF.debris.finishChunk(q, true, 50), P = m.positions, N = m.normals; for (let i = 0; i < P.length; i += 3) { let t = P[i + 1]; P[i + 1] = P[i + 2]; P[i + 2] = -t; t = N[i + 1]; N[i + 1] = N[i + 2]; N[i + 2] = -t; } return m; });
          const n = int(p("count"), 1, 2000), seed = int(p("seed"), 0, 99999), dist = Math.max(0, num(p("dist"), 0)), a0 = num(p("sl0"), 0), a1 = num(p("sl1"), 180), pb = AF.mesh.bounds(pin), nvP = pin.positions.length / 3, keep = !!p("keep");
          const pts = cached("s" + [idOf(s), n, seed, dist, a0, a1].join(","), () => {
            const P = s.positions, N = s.normals, I = s.indices, cum = [], r = rng(seed * 613 + 29), out = [], cell = new Map(), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], nt = i => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; let tot = 0;
            for (let t = 0; t < I.length; t += 3) { const f = cross(sub(at(I[t + 1]), at(I[t])), sub(at(I[t + 2]), at(I[t]))), l = Math.hypot(...f), sl = l > 0 ? Math.acos(clamp(f[1] / l, -1, 1)) * 57.29578 : 0; tot += sl >= a0 - 0.01 && sl <= a1 + 0.01 ? l : 0; cum.push(tot); }
            if (!(tot > 0)) return out; const cs = Math.max(dist, 1e-3), key = (x, y, z) => x + "," + y + "," + z;
            for (let g = 0; out.length < n && g < n * 14; g++) { const x = r() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] <= x) lo = m + 1; else hi = m; } let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const i = I[lo * 3], j = I[lo * 3 + 1], k = I[lo * 3 + 2], mixv = f => { const a = f(i), b = f(j), d = f(k); return [0, 1, 2].map(q => a[q] * (1 - u - v) + b[q] * u + d[q] * v); }, q = mixv(at), nn = unit(mixv(nt));
              if (dist > 0) { const cc = q.map(z => Math.floor(z / cs)); let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (let d = -1; d < 2 && ok; d++) for (const o of cell.get(key(cc[0] + a, cc[1] + b, cc[2] + d)) || []) if (Math.hypot(...sub(o, q)) < dist) { ok = false; break; } if (!ok) continue; const kk = key(...cc); if (!cell.has(kk)) cell.set(kk, []); cell.get(kk).push(q); }
              out.push({ p: q, n: nn, r: [r(), r(), r(), r(), r(), r()] }); }
            return out; });
          if (!pts.length) throw new Error("No room for a piece: widen Slope from / to, or lower Minimum distance."); const nvS = keep ? s.positions.length / 3 : 0, NV = nvS + nvP * pts.length; if (NV > 600000) throw new Error("Too many vertices (" + NV + "): lower Count or use a lighter piece.");
          const P = new Float32Array(NV * 3), N = new Float32Array(NV * 3), top = cached("t" + [idOf(s), idOf(pin), pts.length, keep, seed, dist, a0, a1].join(","), () => { const U = new Float32Array(NV * 2), Cc = new Float32Array(NV * 4), I = new Uint32Array((keep ? s.indices.length : 0) + pin.indices.length * pts.length), parts = []; let io = 0;
            if (keep) { if (s.uvs) U.set(s.uvs); for (let i = 0; i < nvS; i++) Cc[i * 4 + 3] = 1; I.set(s.indices); io = s.indices.length; parts.push({ name: "Surface", v0: 0, nv: nvS, i0: 0, ni: io }); }
            pts.forEach((q, i) => { const off = nvS + i * nvP; if (pin.uvs) U.set(pin.uvs, off * 2); parts.push({ name: "Piece_" + String(i + 1).padStart(3, "0"), v0: off, nv: nvP, i0: io, ni: pin.indices.length }); for (let j = 0; j < pin.indices.length; j++) I[io++] = pin.indices[j] + off; for (let j = 0; j < nvP; j++) Cc.set([q.r[0], pts.length > 1 ? i / (pts.length - 1) : 0, (pin.positions[j * 3 + 1] - pb.min[1]) / (pb.size[1] || 1), 1], (off + j) * 4); });
            return { U, Cc, I, parts: parts.length <= 400 ? parts : undefined }; });
          if (keep) { P.set(s.positions); N.set(s.normals); }
          const size = num(p("size"), 1), sr = clamp(num(p("sizeR"), 0), 0, 1), al = clamp(num(p("align"), 1), 0, 1), tl = num(p("tilt"), 0) * Math.PI / 180, sink = num(p("sink"), 0), foot = p("piv") === "orig" ? 0 : -pb.min[1], g = !!p("grow"), g0 = num(p("g0"), 0), gd = Math.max(0.01, num(p("gd"), 0.2)), g1 = Math.max(g0 + gd, num(p("g1"), 1)), ov = num(p("over"), 0), b = AF.mesh.bounds(s), go = p("go"), R0 = Math.max(...b.size) / 2 || 1;
          const src = { positions: Float32Array.from(pin.positions), normals: pin.normals }; for (let i = 1; i < src.positions.length; i += 3) src.positions[i] += foot;
          pts.forEach((q, i) => { let d = unit([q.n[0] * al, q.n[1] * al + (1 - al), q.n[2] * al]); if (!(Math.hypot(...d) > 0.5)) d = [0, 1, 0]; const t = tl * q.r[2]; if (t > 0) { const h = unit(cross(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), h2 = cross(d, h), a = q.r[3] * TAU; d = unit([0, 1, 2].map(k => d[k] * Math.cos(t) + (h[k] * Math.cos(a) + h2[k] * Math.sin(a)) * Math.sin(t))); }
            const ax = cross([0, 1, 0], d), l = Math.hypot(...ax), Rm0 = l < 1e-6 ? (d[1] > 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : [1, 0, 0, 0, -1, 0, 0, 0, -1]) : axisAngle(ax.map(v => v / l), Math.atan2(l, d[1])), Rm = p("yaw") ? mul3(Rm0, yawRot(q.r[4] * TAU)) : Rm0; let sc = size * (1 - sr * q.r[1]);
            if (g) { const o = go === "up" ? (q.p[1] - b.min[1]) / (b.size[1] || 1) : go === "x" ? (q.p[2] - b.min[2]) / (b.size[2] || 1) : go === "mid" ? Math.min(1, Math.hypot(...sub(q.p, b.center)) / R0) : q.r[5], x = clamp((c.t - g0 - o * (g1 - g0 - gd)) / gd, 0, 1), k = 1 - Math.pow(1 - x, 3) + ov * Math.sin(Math.PI * x) * x; sc *= Math.max(1e-4, k); }
            const f = sink * (sc / (size || 1)); place(P, N, nvS + i * nvP, src, Rm, sc, q.p[0] - d[0] * f, q.p[1] - d[1] * f, q.p[2] - d[2] * f); });
          const o = { positions: P, normals: N, uvs: top.U, indices: top.I, colors: top.Cc }; if (top.parts) o.parts = top.parts; return o;
        } }
    };
  });
  AF.fracture = { soup, clip, isOpen, triangulate, fracture };   // for the tests
})();
