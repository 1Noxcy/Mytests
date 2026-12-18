/* VFX All-in-One · axes check (v91). Run: serve atelier-flipbook on :8765, then `node tests/axes-check.js`.
 * Every mesh node with an axis, an angle or X / Y / Z settings is checked in Unreal axes (X forward, Y right, Z up):
 * moving a setting toward + must move the mesh toward + of the same Unreal axis. */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:' + (process.env.PORT || 8765) + '/index.html'); await pg.waitForTimeout(2500);
  const res = await pg.evaluate(() => {
    const D = AF.app.DEFS, out = [];
    const dflt = t => { const o = {}; D[t].params.forEach(f => { if (f.k) o[f.k] = f.v !== undefined ? f.v : f.def; }); return o; };
    const ev = (t, p, inp) => { const q = Object.assign(dflt(t), p); return D[t].eval({ in: () => inp, p: k => q[k], H: AF.mesh }); };
    const ue = (x, y, z) => [z, -x, y];   // internal -> Unreal
    const P = (m, i) => ue(m.points ? m.points[i][0] : m.positions[i * 3], m.points ? m.points[i][1] : m.positions[i * 3 + 1], m.points ? m.points[i][2] : m.positions[i * 3 + 2]);
    const bb = m => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], n = m.points ? m.points.length : m.positions.length / 3;
      for (let i = 0; i < n; i++) { const u = P(m, i); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], u[k]); mx[k] = Math.max(mx[k], u[k]); } } return { mn, mx, c: mx.map((v, k) => (v + mn[k]) / 2), s: mx.map((v, k) => v - mn[k]) }; };
    const avgN = m => { const s = [0, 0, 0]; for (let i = 0; i < m.normals.length; i += 3) { const u = ue(m.normals[i], m.normals[i + 1], m.normals[i + 2]); for (let k = 0; k < 3; k++) s[k] += u[k]; } const l = Math.hypot(...s) || 1; return s.map(v => v / l); };
    const near = (a, b, e = 0.5) => a.every((v, i) => Math.abs(v - b[i]) < e);
    const ok = (name, cond, info) => out.push((cond ? "PASS " : "FAIL ") + name + (cond ? "" : "  " + JSON.stringify(info)));
    const AX = ["X", "Y", "Z"], E = k => [0, 1, 2].map(i => i === k ? 1 : 0);
    const box = ev("mcylinder", { rb: 30, rt: 30, h: 100, seg: 16, hseg: 10, pivot: "center" }, null);   // a column along Z
    const bar = ev("mxform", { pitch: 90 }, box);   // ... laid along X (pitch 90)
    // primitives
    ok("Cylinder: height along +Z", (() => { const b0 = bb(ev("mcylinder", { h: 100, pivot: "base" }, null)); return Math.abs(b0.mn[2]) < 1e-3 && Math.abs(b0.mx[2] - 100) < 1e-3; })());
    ok("Plane Front faces +X", near(avgN(ev("mplane", { orient: "front" }, null)), [1, 0, 0], 0.01));
    ok("Plane Up faces +Z", near(avgN(ev("mplane", { orient: "up" }, null)), [0, 0, 1], 0.01));
    ok("Disc Up faces +Z", near(avgN(ev("mdisc", { orient: "up" }, null)), [0, 0, 1], 0.01));
    ok("Disc Front faces +X", near(avgN(ev("mdisc", { orient: "front" }, null)), [1, 0, 0], 0.01));
    { const m = ev("mdisc", { orient: "up", ustart: 0, sweep: 90, ro: 100, ri: 50, seg: 8 }, null), b0 = bb(m); ok("Disc Up: start 0 / sweep 90 = quarter between +X and +Y", b0.mn[0] > -1e-3 && b0.mn[1] > -1e-3, b0); }
    { const m = ev("mdisc", { orient: "front", ustart: 0, sweep: 90, ro: 100, ri: 50, seg: 8 }, null), b0 = bb(m); ok("Disc Front: start 0 / sweep 90 = quarter between +Y and +Z", b0.mn[1] > -1e-3 && b0.mn[2] > -1e-3, b0); }
    // curves
    AX.forEach((a, k) => { const v = [0, 0, 0]; v[k] = 100; const m = ev("mcline", { ux0: 0, uy0: 0, uz0: 0, ux1: v[0], uy1: v[1], uz1: v[2], n: 2 }, null); ok(`Line End ${a} +100 -> Unreal +${a}`, near(P(m, 1), v, 1e-3), P(m, 1)); });
    [["xz", [[0, [1, 0, 0]], [90, [0, 1, 0]]], 2], ["xy", [[0, [0, 1, 0]], [90, [0, 0, 1]]], 0], ["yz", [[0, [1, 0, 0]], [90, [0, 0, 1]]], 1]].forEach(([pl, angs, offAx]) => {
      angs.forEach(([a, d]) => { const m = ev("mcarc", { plane: pl, r: 100, ua0: a, ua1: a + 90, n: 3, uoff: 0 }, null); ok(`Arc ${pl}: angle ${a} -> Unreal ${JSON.stringify(d)}`, near(P(m, 0), d.map(v => v * 100), 1e-3), P(m, 0)); });
      const m = ev("mcarc", { plane: pl, r: 100, ua0: 0, ua1: 90, n: 3, uoff: 50 }, null); ok(`Arc ${pl}: Plane offset +50 -> Unreal +${AX[offAx]}`, Math.abs(P(m, 0)[offAx] - 50) < 1e-3, P(m, 0)); });
    { const m = ev("mcspiral", { ua0: 0, r0: 100, r1: 100, h: 0, turns: 0.25, res: 8, dir: "cw" }, null); ok("Spiral: start 0 = +X", near(P(m, 0), [100, 0, 0], 1e-3), P(m, 0)); ok("Spiral: Clockwise turns +X -> +Y (like Rotate Z +)", P(m, 1)[1] > 0, P(m, 1)); }
    { const m = ev("mcspiral", { ua0: 90, r0: 100, r1: 100, h: 200, turns: 1, res: 8 }, null); ok("Spiral: start 90 = +Y, rises along +Z", near(P(m, 0), [0, 100, 0], 1e-3) && P(m, m.points.length - 1)[2] > 199, [P(m, 0), P(m, m.points.length - 1)]); }
    [["xz", [1, 0], [0, 1, 0]], ["xz", [0, 1], [1, 0, 0]], ["yz", [1, 0], [1, 0, 0]], ["yz", [0, 1], [0, 0, 1]], ["xy", [0, 1], [0, 0, 1]], ["xy", [1, 0], [0, -1, 0]]].forEach(([pl, d2, d3]) => {
      const m = ev("mcedit", { plane: pl, size: 200, mode: "sharp", pts: [[0, 0, 1], [d2[0], d2[1], 1]] }, null); ok(`Curve (editable) ${pl}: drawing ${d2[0] ? "right" : "up"} -> Unreal ${JSON.stringify(d3)}`, near(P(m, m.points.length - 1), d3.map(v => v * 100), 1e-3), P(m, m.points.length - 1)); });
    // sweep facing
    const line = ev("mcline", { ux0: -100, uy0: 0, uz0: 0, ux1: 100, uy1: 0, uz1: 0, n: 8 }, null);
    ok("Sweep Up axis Z: ribbon along X lies flat (normal ±Z)", Math.abs(avgN(ev("msweep", { up: "Z", width: 40, segs: 8 }, line))[2]) > 0.99);
    ok("Sweep Up axis Y: ribbon faces ±Y", Math.abs(avgN(ev("msweep", { up: "Y", width: 40, segs: 8 }, line))[1]) > 0.99);
    // modifiers
    AX.forEach((a, k) => { const v = [0, 0, 0]; v[k] = 50; const q = {}; q["u" + a.toLowerCase()] = 50; ok(`Transform Move ${a} +50 -> Unreal +${a}`, near(bb(ev("mxform", q, box)).c, v, 1e-3)); });
    const at = (x, y, z) => ev("mxform", { ux: x, uy: y, uz: z }, box);   // the column moved off-center
    ok("Transform Rotate Z +90 turns +X to +Y (Unreal yaw)", near(bb(ev("mxform", { yaw: 90 }, at(200, 0, 0))).c, [0, 200, 0], 1e-3));
    ok("Transform Rotate X (roll) +90 tips +Y down to -Z, like Unreal", near(bb(ev("mxform", { roll: 90 }, at(0, 200, 0))).c, [0, 0, -200], 1e-3));
    ok("Transform Rotate Y (pitch) +90 lifts +X up to +Z, like Unreal", near(bb(ev("mxform", { pitch: 90 }, at(200, 0, 0))).c, [0, 0, 200], 1e-3));
    AX.forEach((a, k) => { const q = {}; q["us" + a.toLowerCase()] = 2; const s0 = bb(box).s, s1 = bb(ev("mxform", q, box)).s; ok(`Transform Scale ${a} x2 -> Unreal ${a} size x2`, Math.abs(s1[k] - 2 * s0[k]) < 1e-3 && s1.every((v, i) => i === k || Math.abs(v - s0[i]) < 1e-3), [s0, s1]); });
    // Bend: along X toward Z / along Z toward X
    { const m = ev("mbend", { along: "X", toward: "Z", angle: 90, pivot: "center" }, bar), b0 = bb(m); ok("Bend along X toward Z (+90): ends go to +Z", b0.mx[2] > bb(bar).mx[2] + 5, b0); }
    { const m = ev("mbend", { along: "X", toward: "Z", angle: -90, pivot: "center" }, bar), b0 = bb(m); ok("Bend along X toward Z (-90): ends go to -Z", b0.mn[2] < bb(bar).mn[2] - 5, b0); }
    { const m = ev("mbend", { along: "Z", toward: "Y", angle: 90, pivot: "start" }, box), b0 = bb(m), o = bb(box); ok("Bend along Z toward Y, pivot Start: bottom stays, top goes +Y", Math.abs(b0.mn[2] - o.mn[2]) < 1 && b0.mx[1] > o.mx[1] + 20, b0); }
    { const m = ev("mbend", { along: "Z", toward: "Y", angle: 90, pivot: "end" }, box), b0 = bb(m), o = bb(box); ok("Bend along Z, pivot End: top stays", Math.abs(b0.mx[2] - o.mx[2]) < 1, b0); }
    // Taper: axis Z, end 0 -> pointed at the top
    { const m = ev("mtaper", { axis: "Z", s0: 1, s1: 0 }, box); let top = 0; for (let i = 0; i < m.positions.length / 3; i++) { const u = P(m, i); if (u[2] > 49) top = Math.max(top, Math.hypot(u[0], u[1])); } ok("Taper axis Z, End scale 0: pointed at +Z (top)", top < 1e-3, top); }
    { const m = ev("mtaper", { axis: "X", s0: 0, s1: 1 }, bar); let lo = 0; for (let i = 0; i < m.positions.length / 3; i++) { const u = P(m, i); if (u[0] < -49) lo = Math.max(lo, Math.hypot(u[1], u[2])); } ok("Taper axis X, Start scale 0: pointed at -X", lo < 1e-3, lo); }
    // Twist: + end turns like a positive Rotate on the same axis
    [["Z", box, "yaw"], ["X", bar, "roll"]].forEach(([a, src, rk]) => { const k = AX.indexOf(a), m = ev("mtwist", { axis: a, angle: 60 }, src), q = {}; q[rk] = 30; const r = ev("mxform", q, src);
      let best = 0, cnt = 0; for (let i = 0; i < m.positions.length / 3; i++) { const u = P(m, i); if (u[k] > 49) { cnt++; if (near(u, P(r, i), 0.05)) best++; } } ok(`Twist axis ${a} +60: + end turned like Rotate ${a} +30`, cnt > 0 && best === cnt, [best, cnt]); });
    return out;
  });
  res.forEach(l => console.log(l)); const f = res.filter(l => l.startsWith("FAIL")).length;
  console.log(`\n${res.length - f} passed, ${f} failed${errs.length ? ", page errors: " + errs.join(" | ") : ""}`);
  await b.close(); process.exit(f || errs.length ? 1 : 0);
})();
