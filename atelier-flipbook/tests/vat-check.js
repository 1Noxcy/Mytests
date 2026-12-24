/* v140: VAT of the Effect workspace. Writes, for every animated mesh of an effect, the vertices the app shows on a few frames (Unreal axes, cm).
   node tests/vat-check.js giantrosevat [url] -> /tmp/xp/vat_<effect>.json, then python3 tests/vat-check.py <zip of tests/effect-check.js> <json> */
const { chromium } = require("playwright"), fs = require("fs");
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage(); p.on("pageerror", e => { console.log("FAIL " + e.message); process.exitCode = 1; });
  await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep"); });
  await p.goto(process.argv[3] || "http://localhost:8765/index.html"); await p.click(".start [data-go=fx]"); await p.waitForTimeout(700); const key = process.argv[2];
  const r = await p.evaluate(async key => { AF.effect.setEffect(AF.effect.fromReady(key)); while (AF.effect.baking) await new Promise(r => setTimeout(r, 100));
    return [...AF.effect.cache].filter(([k, c]) => c.ok && c.mesh && c.mesh.vat).map(([k, c]) => { const n = c.mesh.length; return { key: k, frames: n, loop: !!c.mesh.loop, shots: [0, n >> 2, n >> 1, Math.floor(n * 0.75), n - 1].map(f => { const q = c.mesh[f].positions, o = []; for (let i = 0; i < q.length; i += 3) o.push(+q[i + 2].toFixed(3), +(-q[i]).toFixed(3), +q[i + 1].toFixed(3)); return { f, p: o }; }) }; }); }, key);
  fs.mkdirSync("/tmp/xp", { recursive: true }); fs.writeFileSync(`/tmp/xp/vat_${key}.json`, JSON.stringify(r)); console.log(`${key}: ${r.length} VAT mesh(es)`); if (!r.length) process.exitCode = 1; await b.close();
})();
