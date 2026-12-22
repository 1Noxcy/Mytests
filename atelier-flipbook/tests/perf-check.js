/* v116: what is kept from one drawing to the next never changes the result.
   node tests/perf-check.js http://127.0.0.1:8765/index.html [part] [parts]     (server: python3 -m http.server 8765 -d atelier-flipbook)
   For every flipbook and texture example: random settings are changed, then the sheet drawn with the kept filter steps and the
   lean shaders is compared with the same sheet drawn from scratch. Then: node previews replayed = node previews drawn, start screen idle. */
const { createRequire } = require("module"), { execSync } = require("child_process");
let chromium; try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require(require.resolve("playwright", { paths: [execSync("npm root -g").toString().trim()] }))); }
const [, , url = "http://127.0.0.1:8765/index.html", part = 0, parts = 1] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), logs = [];
  p.on("console", m => { if (/error|warning/.test(m.type()) && !/ERR_|GPU stall|willReadFrequently/.test(m.text())) logs.push(m.text().slice(0, 300)); }); p.on("pageerror", e => logs.push("page: " + e.message));
  await p.route(/fonts\.g/, r => r.abort());
  await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep"); });
  await p.goto(url); await p.waitForFunction(() => window.__atelier && window.AF && AF.app);
  let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + t); };
  if (+part === 0) { const draws = await p.evaluate(async () => { let n = 0; const o = WebGL2RenderingContext.prototype.drawArrays, c = document.createElement("canvas"); WebGL2RenderingContext.prototype.drawArrays = function (...a) { if (!this.canvas.isConnected) n++; return o.apply(this, a); }; await new Promise(r => setTimeout(r, 1200)); WebGL2RenderingContext.prototype.drawArrays = o; return n; });
    say(draws === 0, `start screen: ${draws} drawings behind it`); }
  await p.evaluate(() => { document.querySelector(".start [data-go=flip]").click(); }); await p.waitForTimeout(1500);
  await p.evaluate(() => document.getElementById("play").click());
  const keys = (await p.evaluate(() => [...document.getElementById("preset").options].map(o => o.value).filter(v => v && !/^my:/.test(v)).concat(Object.keys(AF.texturePresets).map(k => "tex:" + k)))).filter((_, i) => i % +parts === +part);
  let hits = 0, miss = 0;
  for (const k of keys) {
    const r = await p.evaluate(async k => {
      const A = __atelier, X = AF.perf.PASSES, sel = document.getElementById("preset"); sel.onchange({ target: { value: k } }); const P = AF.app.P; Object.assign(P, { cols: 3, rows: 2, cell: 64, quality: 1 });
      let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, D = AF.app.DEFS, W = () => 64 * (P.output === "image" ? 1 : 3), H = () => 64 * (P.output === "image" ? 1 : 2);
      const px = () => { const c = document.createElement("canvas"); c.width = W(); c.height = H(); const x = c.getContext("2d"); x.drawImage(AF.perf.sheet, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const cand = P.nodes.flatMap(n => (D[n.type].params || []).filter(f => f.t === "range" && !/^(steps|n|count|iter)$/i.test(f.k)).map(f => [n, f])); let worst = 0, lit = 0; const h0 = X.stats.hit, m0 = X.stats.miss;
      for (let i = 0; i < 4; i++) {
        if (i && cand.length) { const [n, f] = cand[Math.floor(rnd() * cand.length)], v = f.min + rnd() * (f.max - f.min), st = f.step || .01; n.p[f.k] = +(Math.round(v / st) * st).toFixed(4); }
        AF.app.paramChanged(false); X.off = false; A.flushSheet(); const a = px(); X.off = true; AF.app.paramChanged(false); A.flushSheet(); const c = px(); X.off = false;
        for (let j = 0; j < a.length; j++) { const d = Math.abs(a[j] - c[j]); if (d > worst) worst = d; if (c[j] > 20) lit++; } }
      return { worst, lit, hit: X.stats.hit - h0, miss: X.stats.miss - m0 };
    }, k).catch(e => ({ err: e.message.split("\n")[0] }));
    if (r.err || r.worst > 1) say(false, `${k}: ${r.err || "difference " + r.worst}`); hits += r.hit || 0; miss += r.miss || 0;
  }
  console.log(`${keys.length} examples × 4 settings compared, kept steps used ${hits} times, drawn ${miss} times`);
  if (+part === 0) {   // previews: replayed = drawn
    const r = await p.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)), R = AF.perf.REPLAY, fr = document.getElementById("frame"), play = document.getElementById("play"); document.getElementById("preset").onchange({ target: { value: "smoke" } }); Object.assign(AF.app.P, { cols: 3, rows: 2, cell: 64, quality: 1 }); AF.app.paramChanged(false);
      const go = async f => { fr.value = f; fr.dispatchEvent(new Event("input")); await wait(700); }, grab = () => [...document.querySelectorAll("canvas.nprev")].map(c => c.width && Array.from(c.getContext("2d").getImageData(0, 0, c.width, c.height).data));
      await wait(1500); const one = []; for (let f = 0; f < 6; f++) { await go(f); one.push(grab()); } const h = R.hits; let worst = 0; for (let f = 0; f < 6; f++) { await go(f); grab().forEach((d, i) => d.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - one[f][i][j])); })); }
      return { worst, hits: R.hits - h, moved: JSON.stringify(one[0]) !== JSON.stringify(one[3]) }; });
    say(r.worst <= 2 && r.hits > 0 && r.moved, `node previews: ${r.hits} replayed, difference ${r.worst}, they move: ${r.moved}`);
  }
  [...new Set(logs)].slice(0, 8).forEach(l => say(false, "log: " + l));
  console.log(bad ? `${bad} problem(s)` : "all good"); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
