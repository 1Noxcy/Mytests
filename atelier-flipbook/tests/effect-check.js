/* v111: Effect workspace. Every ready-made effect: its sources render, particles are alive, the export has every file.
   node tests/effect-check.js [names,comma] [url]   (default http://localhost:8765/index.html) -> /tmp/xp/FX_<name>.zip, then python3 -I tests/effect-material-check.py on each */
const { chromium } = require("playwright"), fs = require("fs");
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 900, height: 600 } }); let bad = 0;
  const fail = m => { bad++; console.log("FAIL " + m); };
  p.on("pageerror", e => fail("page error " + e.message)); p.on("console", m => { if (/GL_INVALID|effect source/.test(m.text())) fail(m.text().slice(0, 200)); });
  await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep"); });
  await p.goto(process.argv[3] || "http://localhost:8765/index.html"); await p.click(".start [data-go=fx]"); await p.waitForTimeout(900);
  const all = await p.evaluate(() => Object.keys(AF.effect.ready)), names = process.argv[2] ? process.argv[2].split(",") : all; fs.mkdirSync("/tmp/xp", { recursive: true });
  for (const n of names) {
    await p.evaluate(n => AF.effect.setEffect(AF.effect.fromReady(n)), n); await p.waitForFunction(() => !AF.effect.baking, null, { timeout: 60000 });
    const r = await p.evaluate(async () => {
      AF.effect.pause(0); const e = AF.app.P.effect, before = JSON.stringify(AF.app.P.nodes), seen = {}, src = [...AF.effect.cache].filter(([, c]) => !c.ok).map(([k]) => k);
      for (let i = 0; i < 24; i++) e.layers.forEach(l => AF.effect.particles(l, i / 24 * e.dur, e.dur, e.loop, q => { seen[l.name] = 1; if (![q.x, q.y, q.z, q.sc, q.a].every(Number.isFinite)) src.push("NaN " + l.name); }));
      const x = await AF.effect.buildExport(() => {}, 128), u = new Uint8Array(await x.blob.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return { dead: e.layers.filter(l => !seen[l.name]).map(l => l.name), src, name: x.name, n: x.files.length, d: btoa(s), same: before === JSON.stringify(AF.app.P.nodes) };
    });
    fs.writeFileSync("/tmp/xp/" + r.name, Buffer.from(r.d, "base64"));
    if (r.src.length) fail(n + ": " + r.src.join(", ")); if (r.dead.length) fail(n + ": no particle in " + r.dead.join(", ")); if (!r.same) fail(n + ": the open graph changed");
    console.log(`ok   ${n}: ${r.n} files`);
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
