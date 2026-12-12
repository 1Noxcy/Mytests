/* Usage: serve atelier-flipbook on :8765 (and v88 on :8766 for migration-check.js), then node tests/<file>. */
const { chromium } = require('playwright');
const TYPES = ["mcline", "mdisc", "mcarc", "mcspiral", "msweep", "mbend", "mtwist", "mtaper", "muvproj", "mxform"];
async function run(port, cases) {
  const b = await chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:' + port + '/index.html'); await pg.waitForTimeout(2500);
  const r = await pg.evaluate(cases => {
    const D = AF.app.DEFS, dflt = t => { const o = {}; D[t].params.forEach(f => { if (f.k) o[f.k] = f.v !== undefined ? f.v : f.def; }); return o; };
    const base = (() => { const mesh = D.mcylinder.eval({ in: () => null, p: k => ({ rb: 30, rt: 10, h: 120, seg: 12, hseg: 8, sweep: 300, open: true, pivot: "base" })[k], H: AF.mesh }); return mesh; })();
    const curve = { points: [[0, 0, 0], [40, 30, -20], [100, 10, 30], [150, 60, 10]], closed: false };
    const sig = m => { if (!m) return "null"; if (m.points) return m.points.map(q => q.map(v => v.toFixed(2)).join(",")).join(";");
      const p = m.positions, n = m.normals || [], uv = m.uvs || []; let a = [0, 0, 0, 0, 0]; for (let i = 0; i < p.length; i++) a[i % 3] += p[i] * (1 + (i % 7)); for (let i = 0; i < n.length; i++) a[3] += n[i] * (1 + i % 5); for (let i = 0; i < uv.length; i++) a[4] += uv[i] * (1 + i % 3);
      let ix = 0; for (let i = 0; i < m.indices.length; i++) ix += m.indices[i] * (1 + i % 11); return a.map(v => v.toFixed(2)).join(",") + "|" + ix; };
    return cases.map(cs => { try {
      let p = Object.assign(dflt(cs.t), cs.p), n = { type: cs.t, p };
      if (AF.migrateMeshNode && cs.mig) { n = AF.migrateMeshNode({ type: cs.t, p: cs.p }); p = Object.assign(dflt(cs.t), n.p); }
      const inp = cs.t === "msweep" ? curve : base;
      const o = D[cs.t].eval({ in: () => inp, p: k => p[k], H: AF.mesh });
      return cs.t + " " + JSON.stringify(cs.p) + " => " + sig(o && (o.positions || o.points) ? o : (o && o.out) || o);
    } catch (e) { return cs.t + " ERR " + e.message; } });
  }, cases);
  await b.close(); return { r, errs };
}
(async () => {
  const cases = [];
  const R = (a, b) => Math.round(a + Math.random() * (b - a));
  for (let i = 0; i < 6; i++) {
    cases.push({ t: "mcline", p: { x0: R(-200, 200), y0: R(-200, 200), z0: R(-200, 200), x1: R(-200, 200), y1: R(-200, 200), z1: R(-200, 200), n: 5 } });
    cases.push({ t: "mdisc", p: { start: R(-200, 200), sweep: [360, 120, 200][i % 3], orient: i % 2 ? "front" : "up", uvmode: ["planar", "radial", "polar"][i % 3], ri: i % 2 ? 20 : 0, seg: 16 } });
    cases.push({ t: "mcarc", p: { a0: R(-180, 180), a1: R(-180, 180), plane: ["xz", "xy", "yz"][i % 3], cy: R(-50, 50), n: 9 } });
    cases.push({ t: "mcspiral", p: { a0: R(-180, 180), dir: i % 2 ? "cw" : "ccw", turns: 1.5, res: 8 } });
    cases.push({ t: "msweep", p: { up: ["x", "y", "z"][i % 3], roll: R(-90, 90), align: ["center", "left", "right"][i % 3], facing: i % 2 ? "follow" : "fixed", segs: 12, width: 30 } });
    cases.push({ t: "mbend", p: { along: ["x", "y", "z"][i % 3], toward: ["y", "z", "x", "z", "x", "y"][i], angle: R(-180, 180), pivot: i % 2 ? "start" : "center" } });
    cases.push({ t: "mtwist", p: { axis: ["x", "y", "z"][i % 3], angle: R(-300, 300) } });
    cases.push({ t: "mtaper", p: { axis: ["x", "y", "z"][i % 3], s0: 0.3 + i * 0.1, s1: 1.4 - i * 0.1, ease: ["in", "out", "inout", "lin", "in", "out"][i] } });
    cases.push({ t: "muvproj", p: { type: "polar", seam: R(0, 359) } });
    cases.push({ t: "mcedit", p: { plane: ["xy", "xz", "yz"][i % 3], pts: [[-0.5, -0.2, 1], [0.1, 0.6, 1.3], [0.7, -0.1, 0.8]], mode: i % 2 ? "sharp" : "smooth" } });
    cases.push({ t: "mcedit", p: { plane: ["xy", "xz", "yz"][i % 3] } });
  }
  ["mcline", "mdisc", "mcarc", "mcspiral", "msweep", "mbend", "mtwist", "mtaper", "muvproj", "mcedit"].forEach(t => cases.push({ t, p: {} }));   // presets: keys missing
  const o = await run(8766, cases.map(c => Object.assign({}, c)));
  const n = await run(8765, cases.map(c => Object.assign({ mig: true }, c)));
  let bad = 0; o.r.forEach((l, i) => { const a = l.split(" => ")[1], b = n.r[i].split(" => ")[1]; if (a !== b) { bad++; console.log("DIFF", l.slice(0, 160), "\n   new", (n.r[i] || "").slice(0, 160)); } });
  console.log("cases", cases.length, "diff", bad, "errs", o.errs, n.errs);
})();
