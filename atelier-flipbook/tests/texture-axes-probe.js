/* Usage: serve atelier-flipbook on :8765 (and v88 on :8766 for migration-check.js), then node tests/<file>. */
const { chromium } = require('playwright');
const CHECKS = require(process.argv[2]).slice(+(process.argv[3] || 0));
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:' + (process.env.PORT || 8765) + '/index.html'); await pg.evaluate(() => { window.__MIG = true; }); await pg.waitForTimeout(2000);
  await pg.click('.start [data-go="flip"]'); await pg.waitForTimeout(1500);
  await pg.evaluate(() => {
    const A = AF.app, D = A.DEFS, wait = ms => new Promise(r => setTimeout(r, ms));
    const dflt = t => { const o = {}; D[t].params.forEach(f => { if (f.k) o[f.k] = f.v !== undefined ? f.v : f.def; }); if (t === "output") Object.assign(o, A.P.nodes.find(n => n.type === "output").p); return o; };
    window.__render = async (chain, cells) => {
      const P = A.P, out = P.nodes.find(n => n.type === "output"), nodes = [{ id: 1, type: "uv", x: 0, y: 0, preview: false, p: dflt("uv"), img: null }], links = [];
      let prev = 1, prevPin = "out";
      chain.forEach((c, i) => { const id = 10 + i, d = D[c.t]; nodes.push({ id, type: c.t, x: 200 * (i + 1), y: 0, preview: false, p: Object.assign(dflt(c.t), (window.__MIG && AF.migrateMeshNode ? AF.migrateMeshNode({ type: c.t, p: Object.assign({}, c.p || {}) }).p : c.p) || {}), img: null });
        const pin = c.pin || (d.inputs[0] && d.inputs[0].n); if (pin && prev) links.push({ from: prev, fo: prevPin, to: id, ti: pin });
        (c.extra || []).forEach(e => links.push({ from: 10 + e.from, fo: e.fo || "out", to: id, ti: e.pin }));
        prev = id; prevPin = c.fo || (d.outputs[0] && d.outputs[0].n) || "out"; });
      out.p.alphaMode = "gray"; P.cols = 4; P.rows = 4; P.cell = 128;
      nodes.push(out); links.push({ from: prev, fo: prevPin, to: out.id, ti: "value" });
      P.nodes = nodes; P.links = links; A.structChanged(); A.paramChanged(false);
      for (let i = 0; i < 300; i++) { await wait(100); const k = A.getTextureSheet().version; if (k && String(k).startsWith(A.version + "|")) break; }
      const s = A.getTextureSheet(), cv = document.createElement("canvas"); cv.width = s.canvas.width; cv.height = s.canvas.height; const x = cv.getContext("2d"); x.drawImage(s.canvas, 0, 0);
      const W = cv.width / s.cols, H = cv.height / s.rows;
      return (cells || [0]).map(ci => { const d = x.getImageData((ci % s.cols) * W, Math.floor(ci / s.cols) * H, W, H).data; let sx = 0, sy = 0, sw = 0, xx = 0, yy = 0, xy = 0;
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = d[(j * W + i) * 4]; const X = i / W, Y = 1 - j / H; sx += X * v; sy += Y * v; sw += v; xx += X * X * v; yy += Y * Y * v; xy += X * Y * v; }
        const mx = sx / sw, my = sy / sw, cxx = xx / sw - mx * mx, cyy = yy / sw - my * my, cxy = xy / sw - mx * my, ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180 / Math.PI;
        return { x: +mx.toFixed(3), y: +my.toFixed(3), w: Math.round(sw / W / H), ang: +ang.toFixed(1) }; });
    };
  });
  for (const c of CHECKS) {
    const r = [];
    for (const v of c.variants) r.push(await pg.evaluate(([ch, cells]) => window.__render(ch, cells), [v.chain, c.cells]));
    console.log(c.name.padEnd(44), c.variants.map((v, i) => v.label + ":" + r[i].map(q => `(${q.x},${q.y} w${q.w} a${q.ang})`).join("→")).join("  |  "));
  }
  console.log("errs", errs); await b.close();
})();
