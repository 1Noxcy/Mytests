/* v111: VFX Check (each problem is found, its fix removes it), Tidy graph, loop range, effect saved in the project.
   node tests/v111-check.js [url]   (default http://localhost:8765/index.html) */
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 1720, height: 1000 } }); let bad = 0;
  const ok = (c, m) => { if (!c) bad++; console.log((c ? "ok   " : "FAIL ") + m); };
  p.on("pageerror", e => ok(false, "page error " + e.message));
  await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep"); });
  await p.goto(process.argv[2] || "http://localhost:8765/index.html"); await p.click(".start [data-go=flip]"); await p.waitForTimeout(800);
  const load = k => p.evaluate(k => { const s = document.getElementById("preset"); s.value = k; s.onchange({ target: s }); const q = document.getElementById("cell"); q.value = "64"; q.onchange({ target: q }); }, k);
  const old = k => p.evaluate(g => { Object.assign(AF.app.P, JSON.parse(g)); const q = document.getElementById("cell"); q.value = "64"; q.onchange({ target: q }); AF.app.structChanged(); }, JSON.stringify(require("./v111-fixtures.json")[k]));   // graphs with known problems (the v111 examples, fixed since)
  const items = async () => { await p.waitForTimeout(1500); await p.waitForFunction(() => document.getElementById("sbState").textContent === "Ready", null, { timeout: 30000 }); await p.waitForTimeout(900); return p.evaluate(() => AF.v111.analyse().list.map(i => i.t)); };
  const has = (l, t) => l.some(x => x.includes(t)), fix = async t => { await p.click("#vfxCheck"); await p.click(`.vpop button:has-text("${t}")`); await p.keyboard.press("Escape"); };
  await load("fireballBlast"); let l = await items(); ok(!l.length, "clean example: nothing to fix " + l);
  await old("impact"); l = await items(); ok(has(l, "384 × 384"), "6 × 6 grid found: " + l.join(" | ")); await fix("Grid 4 × 4"); l = await items(); ok(!has(l, "The sheet is"), "fixed by a power of two grid");
  await old("frostSpread"); l = await items(); ok(has(l, "Still visible") && has(l, "Cut by"), "cut edge and visible last frame found: " + l.join(" | "));
  await fix("Add a fade out"); l = await items(); ok(!has(l, "Still visible"), "fade out added");
  await fix("Fade the edges"); l = await items(); ok(!has(l, "Cut by"), "edges faded: " + l.join(" | "));
  await p.keyboard.press("Control+z"); ok(await p.evaluate(() => AF.app.P.nodes.length === 4), "Ctrl+Z after a fix");
  await old("impact"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const n = AF.app.P.nodes, sig = () => JSON.stringify(AF.app.P.links); n.forEach((q, i) => { q.x = (i * 377) % 900; q.y = (i * 591) % 700; }); AF.app.structChanged(); const l0 = sig(), c = AF.v111.tidy(); return c <= 1 && l0 === sig() && AF.app.P.links.every(l => AF.app.node(l.from).x < AF.app.node(l.to).x); }), "tidy: left to right, at most one crossing, same wires");
  ok(await p.evaluate(() => { AF.v111.setRange(.25, .5); let f = 0, s = new Set(); for (let i = 0; i < 40; i++) { f = AF.v111.next(f, 17); s.add(f); } AF.v111.setRange(0, 1); return Math.min(...s) === 4 && Math.max(...s) === 8; }), "loop range plays only its frames");
  await p.click("#tabEffect"); await p.waitForTimeout(300); await p.click('.fxready [data-r="slash"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => AF.app.P.effect.layers.length === AF.effect.ready.slash.layers.length && document.documentElement.dataset.ws === "effect"), "ready-made effect loaded from the empty screen");
  await p.keyboard.press("Space"); await p.keyboard.press("Delete"); ok(await p.evaluate(() => AF.app.P.effect.layers.length === AF.effect.ready.slash.layers.length - 1 && AF.app.P.nodes.length === 11), "Delete removes the layer, not the nodes behind");
  await p.waitForTimeout(600); await p.reload(); await p.waitForTimeout(1500); ok(await p.evaluate(() => AF.app.P.effect && AF.app.P.effect.layers.length === AF.effect.ready.slash.layers.length - 1), "the effect comes back after a reload");
  ok(await p.evaluate(() => { const e = AF.effect.clean({ layers: [{ name: "<img onerror=x>", tex: { key: "../x" }, size: "abc", blend: "zz", c0: "red" }, null, 5] }); const q = e.layers[0]; return e.layers.length === 1 && q.size === 100 && q.blend === "add" && q.c0 === "#ffffff" && q.tex.key === "tex:softGlow"; }), "a damaged project file is cleaned");
  await b.close(); process.exit(bad ? 1 : 0);
})();
