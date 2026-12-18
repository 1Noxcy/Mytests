/* v97: Debris Chunk + Debris Burst / Pile. Serve atelier-flipbook on :8765, then node tests/debris-check.js */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1500, height: 900 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(2500);
  const r = await pg.evaluate(() => {
    const D = AF.app.DEFS, out = [], ok = (c, s) => out.push((c ? "PASS " : "FAIL ") + s);
    const ev = (t, p, ins, time) => { const dv = {}; D[t].params.forEach(f => { if (f.k) dv[f.k] = f.def; }); const q = Object.assign(dv, p);
      return D[t].eval({ in: n => ins[n] !== undefined ? ins[n] : null, p: k => q[k], H: AF.mesh, t: time || 0, node: { type: t, p: q } }); };
    const toUE = (x, y, z) => [z, -x, y];
    const fin = m => [m.positions, m.normals, m.uvs, m.colors].every(a => a && a.every(Number.isFinite));
    const outward = m => { const b = AF.mesh.bounds(m), c = b.center; let o = 0, n = 0; const P = m.positions, I = m.indices;
      for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, bb = I[i + 1] * 3, cc = I[i + 2] * 3; const ux = P[bb] - P[a], uy = P[bb + 1] - P[a + 1], uz = P[bb + 2] - P[a + 2], vx = P[cc] - P[a], vy = P[cc + 1] - P[a + 1], vz = P[cc + 2] - P[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; n++; if ((P[a] - c[0]) * nx + (P[a + 1] - c[1]) * ny + (P[a + 2] - c[2]) * nz > 0) o++; } return o / n; };
    for (const style of ["stone", "snow", "ice"]) {
      const m = ev("mdebchunk", { style }, {}), b = AF.mesh.bounds(m), s = toUE(...b.size).map(Math.abs);
      ok(fin(m) && outward(m) > 0.97, `${style}: ${m.positions.length / 3} verts, ${m.indices.length / 3} tris, size UE X ${s[0].toFixed(1)} Y ${s[1].toFixed(1)} Z ${s[2].toFixed(1)}, outward faces ${(outward(m) * 100).toFixed(0)}%`);
      ok(Math.abs(Math.max(...s) - 40) < 0.01, `${style}: largest side = Size 40`);
    }
    { const m = ev("mdebchunk", { style: "ice" }, {}), s = toUE(...AF.mesh.bounds(m).size).map(Math.abs); ok(s[0] > s[1] * 1.5 && s[0] > s[2] * 1.5, "ice shard is long along Unreal X"); }
    { const m = ev("mdebchunk", { pivot: "bottom" }, {}); ok(Math.abs(AF.mesh.bounds(m).min[1]) < 1e-4, "pivot bottom: sits on Z = 0"); }
    { const a = ev("mdebchunk", { seed: 1 }, {}), c = ev("mdebchunk", { seed: 2 }, {}); ok(a.positions.length !== c.positions.length || a.positions.some((v, i) => Math.abs(v - c.positions[i]) > 1e-3), "seed changes the chunk"); }
    // burst
    const frames = [0, 0.1, 0.2, 0.35, 0.5, 0.7, 0.99].map(t => ev("mdebris", {}, {}, t));
    ok(frames.every(f => f.positions.length === frames[0].positions.length && f.indices === frames[0].indices), `burst: same vertices on every frame (${frames[0].positions.length / 3} verts, VAT limit 8192)`);
    ok(frames.every(fin), "burst: finite values");
    const minZ = frames.map(f => AF.mesh.bounds(f).min[1]); ok(minZ.every(z => z > -1.5), "burst: never under the ground, min Z per frame " + minZ.map(z => z.toFixed(1)).join(" "));
    const maxZ = frames.map(f => AF.mesh.bounds(f).max[1]); out.push("burst max Z per frame " + maxZ.map(z => z.toFixed(0)).join(" "));
    ok(Math.max(...maxZ) > 150 && Math.max(...maxZ) < 300, "burst: peak about Height 220");
    ok(maxZ[6] < 40, "burst: everything rests on the ground at the end");
    // direction +X (Unreal) -> chunks land toward +X
    { const f = ev("mdebris", { dx: 1, dz: 1, spread: 10 }, {}, 0.99), c = toUE(...AF.mesh.bounds(f).center); ok(c[0] > 100 && Math.abs(c[1]) < 60, "direction (1,0,1): lands toward Unreal +X, centre " + c.map(v => v.toFixed(0))); }
    { const f = ev("mdebris", { dy: 1, dz: 1, spread: 10 }, {}, 0.99), c = toUE(...AF.mesh.bounds(f).center); ok(c[1] > 100 && Math.abs(c[0]) < 60, "direction (0,1,1): lands toward Unreal +Y, centre " + c.map(v => v.toFixed(0))); }
    { const f = ev("mdebris", { end: "shrink", t1: 0.7 }, {}, 0.999), b = AF.mesh.bounds(f); ok(b.size[1] < 2, "end shrink: gone at the end (height " + b.size[1].toFixed(2) + ")"); }
    { const f = ev("mdebris", { end: "sink", t1: 0.7 }, {}, 0.999), b = AF.mesh.bounds(f); ok(b.max[1] < 0.01, "end sink: under the ground at the end"); }
    // pile / row
    { const f = ev("mdebris", { layout: "pile", count: 30 }, {}), b = AF.mesh.bounds(f); ok(Math.abs(b.min[1]) < 0.5 && b.max[1] > 30, `pile: on the ground, heap height ${b.max[1].toFixed(0)} cm`); }
    { const f = ev("mdebris", { layout: "row", count: 5 }, {}), b = AF.mesh.bounds(f), s = toUE(...b.size).map(Math.abs); ok(s[1] > s[0] * 3 && Math.abs(b.min[1]) < 1e-3, "row: along Unreal Y, on the ground"); }
    { const f = ev("mdebris", { style: "snow" }, {}, 0.3); ok(fin(f), "snow burst ok"); }
    { const pc = ev("msphere", { r: 10, seg: 8, rings: 4 }, {}), f = ev("mdebris", { count: 5 }, { piece: pc }, 0.3); ok(f.positions.length === pc.positions.length * 5 && fin(f), "custom chunk mesh thrown"); }
    { const f = ev("mdebris", {}, {}, 0.99); let up = 0, tot = 0; for (let i = 0; i < f.colors.length; i += 4) { tot++; if (f.colors[i + 2] > 0.5) up += f.normals[(i / 4) * 3 + 1] > 0.4 ? 1 : 0; } ok(up > 0, "vertex color B marks upward faces"); }
    { const s1 = ev("msphere", { r: 10, seg: 8, rings: 4 }, {}), m = AF.mesh.merge([s1, ev("mdebris", { count: 3, layout: "row" }, {})]); ok(m.parts && m.parts.length === 4 && m.parts[3].v0 + m.parts[3].nv === m.positions.length / 3, "Merge keeps the pieces (sphere + 3 chunks = 4 parts)"); }
    out.push("presets: " + Object.keys(AF.meshPresets).filter(k => /debris|rubble|snow|rock|ice/i.test(k)).map(k => k + "=" + AF.meshPresets[k]().name).join(" | "));
    return out;
  });
  console.log(r.join("\n")); console.log("errors:", errs.length ? errs : "none");
  await b.close();
})();
