/* v92: Travelling Bulge, Grow Along, Vine Wrap, Curve Noise, UV Skew, Witness Mesh. Serve atelier-flipbook on :8765, then node tests/grow-check.js */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1500, height: 900 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(2500);
  const r = await pg.evaluate(() => {
    const D = AF.app.DEFS, out = [];
    const ev = (t, p, ins, time) => { const dv = {}; D[t].params.forEach(f => { if (f.k) dv[f.k] = f.def; }); const q = Object.assign(dv, p);
      return D[t].eval({ in: n => ins[n] !== undefined ? ins[n] : ((D[t].inputs.find(i => i.n === n) || {}).def ?? null), p: k => q[k], H: AF.mesh, t: time || 0, node: { type: t, p: q } }); };
    const toUE = (x, y, z) => [z, -x, y];
    // straight tube along Unreal X: Line -> Sweep tube
    const line = ev("mcline", { ux0: 0, uy0: 0, uz0: 0, ux1: 400, uy1: 0, uz1: 0, n: 2 }, {});
    const tube = ev("msweep", { profile: "tube", radius: 10, segs: 100, sides: 12, facing: "follow", up: "Z" }, { curve: line });
    const radAt = (m, X) => { let best = 0, bd = 1e9; const P = m.positions; for (let i = 0; i < P.length; i += 3) { const u = toUE(P[i], P[i + 1], P[i + 2]); const d = Math.abs(u[0] - X); if (d < bd - 1e-6) { bd = d; best = Math.hypot(u[1], u[2]); } else if (Math.abs(d - bd) < 1e-6) best = Math.max(best, Math.hypot(u[1], u[2])); } return best; };
    // bulge manual pos 0.5 -> max at X=200
    for (const along of ["auto", "curve", "u", "X"]) {
      const m = ev("mbulge", { along, motion: "manual", pos: 0.5, scale: 2, width: 0.2 }, { mesh: tube, path: along === "curve" || along === "auto" ? line : null });
      out.push(`bulge ${along}: r(200)=${radAt(m, 200).toFixed(2)} r(100)=${radAt(m, 100).toFixed(2)} r(0)=${radAt(m, 0).toFixed(2)} verts ${m.positions.length / 3}/${tube.positions.length / 3}`);
    }
    // bulge auto travel: center moves with time
    const c = [0.1, 0.5, 0.9].map(t => { const m = ev("mbulge", { motion: "auto", scale: 2, width: 0.1 }, { mesh: tube, path: line }, t); let bx = 0, br = 0; for (let X = 0; X <= 400; X += 4) { const rr = radAt(m, X); if (rr > br) { br = rr; bx = X; } } return bx; });
    out.push("bulge auto peak X at t=.1/.5/.9: " + c.join(" / "));
    // grow
    for (const t of [0, 0.2, 0.4, 0.8, 1]) { const m = ev("mgrow", { motion: "grow", t0: 0, t1: 0.8, ease: "lin", tip: 0.1, finish: true }, { mesh: tube, path: line }, t);
      let mx = -1e9; const P = m.positions; for (let i = 0; i < P.length; i += 3) mx = Math.max(mx, toUE(P[i], P[i + 1], P[i + 2])[0]);
      out.push(`grow t=${t}: tip X=${mx.toFixed(1)} r(50)=${radAt(m, 50).toFixed(2)} n ok ${m.normals.every(Number.isFinite)}`); }
    const tr = ev("mgrow", { motion: "travel", slen: 0.3, t0: 0, t1: 1, ease: "lin", tip: 0.1 }, { mesh: tube, path: line }, 0.5);
    { let mn = 1e9, mx = -1e9; const P = tr.positions; for (let i = 0; i < P.length; i += 3) { const x = toUE(P[i], P[i + 1], P[i + 2])[0]; mn = Math.min(mn, x); mx = Math.max(mx, x); } out.push(`travel t=.5: X ${mn.toFixed(1)}..${mx.toFixed(1)}`); }
    // vine wrap & curve noise
    const vine = ev("mcvine", {}, {}); let zmax = -1e9, zmin = 1e9; vine.points.forEach(q => { const u = toUE(q[0], q[1], q[2]); zmax = Math.max(zmax, u[2]); zmin = Math.min(zmin, u[2]); });
    const v0 = toUE(...vine.points[0]); out.push(`vine pts ${vine.points.length} Z ${zmin.toFixed(1)}..${zmax.toFixed(1)} start UE ${v0.map(v => v.toFixed(0))}`);
    const cn = ev("mcnoise", {}, { curve: line }); out.push("curve noise pts " + cn.points.length + " first " + cn.points[0].map(v => v.toFixed(2)));
    // uv skew
    const pl = ev("mplane", {}, {}); const sk = ev("muvskew", { ax: 45, ay: 0, px: 0.5, py: 0.5 }, { mesh: pl });
    let ok = true; for (let i = 0; i < pl.uvs.length; i += 2) { const e = pl.uvs[i] + (pl.uvs[i + 1] - 0.5) * 1; if (Math.abs(sk.uvs[i] - e) > 1e-5) ok = false; } out.push("mesh uv skew 45° exact: " + ok);
    // witness
    for (const src of ["man", "capsule", "cube", "sphere"]) { const m = ev("mwitness", { src, ux: 100, yaw: 90 }, {}); const bb = AF.mesh.bounds(m);
      // outward normals check
      let outw = 0, tot = 0; const P = m.positions, N = m.normals, ctr = bb.center; for (let i = 0; i < P.length; i += 3) { tot++; if ((P[i] - ctr[0]) * N[i] + (P[i + 1] - ctr[1]) * N[i + 1] + (P[i + 2] - ctr[2]) * N[i + 2] > 0) outw++; }
      const mn = toUE(bb.min[0], bb.min[1], bb.min[2]), c2 = toUE(...bb.center); out.push(`witness ${src}: size(UE) ${[bb.size[2], bb.size[0], bb.size[1]].map(v => v.toFixed(0))} centre UE ${c2.map(v => v.toFixed(0))} minZ ${bb.min[1].toFixed(1)} outward ${(outw / tot * 100).toFixed(0)}%`); }
    // mannequin facing +X: nose
    const man = ev("mwitness", { src: "man" }, {}); let nx = -1e9; for (let i = 0; i < man.positions.length; i += 3) { const u = toUE(man.positions[i], man.positions[i + 1], man.positions[i + 2]); if (u[2] > 160 && u[2] < 170) nx = Math.max(nx, u[0]); } out.push("mannequin nose max X at head height: " + nx.toFixed(1));
    // axes (Unreal): witness yaw +90 -> nose toward +Y ; vine start angle 0 -> climb starts at +X, 90 -> +Y ; centre X moves it +X
    { const man = ev("mwitness", { src: "man", yaw: 90 }, {}); let ny = -1e9; for (let i = 0; i < man.positions.length; i += 3) { const u = toUE(man.positions[i], man.positions[i + 1], man.positions[i + 2]); if (u[2] > 160 && u[2] < 170) ny = Math.max(ny, u[1]); } out.push((ny > 11 ? "PASS" : "FAIL") + " witness yaw +90: nose at +Y (" + ny.toFixed(1) + ")"); }
    for (const [a0, k, sg] of [[0, 0, 1], [90, 1, 1], [180, 0, -1]]) { const v = ev("mcvine", { crawl: 0, wob: 0, ua0: a0, r0: 50 }, {}); const u = toUE(...v.points[0]); out.push((Math.abs(u[k] - 50 * sg) < 1 ? "PASS" : "FAIL") + ` vine start angle ${a0}: first point UE ${u.map(x => x.toFixed(1))}`); }
    { const v = ev("mcvine", { crawl: 0, wob: 0, cx: 300, r0: 50, r1: 50, turns: 0.25 }, {}); const u = toUE(...v.points[v.points.length - 1]); out.push((Math.abs(u[0] - 300) < 1 && u[1] > 49 && u[2] > 160 ? "PASS" : "FAIL") + " vine clockwise quarter turn ends at +Y, top: " + u.map(x => x.toFixed(1))); }
    { const w = ev("mwitness", { src: "cube", ux: 100, uy: -50, uz: 20 }, {}); const c = AF.mesh.bounds(w).center, u = toUE(...c); out.push((Math.abs(u[0] - 100) < 1e-3 && Math.abs(u[1] + 50) < 1e-3 && Math.abs(u[2] - 70) < 1e-3 ? "PASS" : "FAIL") + " witness position X/Y/Z: centre UE " + u.map(x => x.toFixed(1))); }
    out.push("presets: " + ["pipeBulge", "vineWrap", "rootTravel"].map(k => AF.meshPresets[k] ? AF.meshPresets[k]().name : "MISSING").join(" | "));
    out.push("texture node gr_skew: " + !!D.gr_skew + " cat " + (D.gr_skew && D.gr_skew.cat));
    return out;
  });
  console.log(r.join("\n")); console.log("errors:", errs.length ? errs : "none");
  await b.close();
})();
