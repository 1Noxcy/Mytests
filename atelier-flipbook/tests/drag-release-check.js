/* v124: a node must never follow the mouse once the button is up.
   A slow click on a node opens the Inspector, which takes a part of the graph: the graph moves in the page and loses the mouse,
   so the release is heard by the Inspector. Also checked: a release that never comes (native window or drag), and that real drags still work.
   node tests/drag-release-check.js [url]     (server: python3 -m http.server 8765 -d atelier-flipbook) */
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); let bad = 0;
  const say = (ok, m) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + m); };
  for (const [tab, key] of [["flip", "torch"], ["tex", null], ["mesh", null]]) {
    const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on("pageerror", e => say(false, tab + ": page error " + e.message));
    await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep");
      addEventListener("pointerup", e => { if (window.loseRelease && e.isTrusted) { window.loseRelease = false; e.stopImmediatePropagation(); } }, true); });   // first listener of the page: a release nobody hears
    await p.goto(process.argv[2] || "http://localhost:8765/index.html"); await p.click(`.start [data-go=${tab}]`); await p.waitForTimeout(2000);
    const ids = await p.evaluate(() => AF.app.P.nodes.filter(n => n.type !== "reroute").map(n => [n.id, n.type])), all = () => p.evaluate(() => JSON.stringify(AF.app.P.nodes.map(n => [n.id, n.x, n.y])));
    const head = id => p.evaluate(id => { const r = document.querySelector(`.node[data-id="${id}"] .nhead .t`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
    const seen = (id, c) => p.evaluate(([id, x, y]) => { const e = document.elementFromPoint(x, y), n = e && e.closest(".node"); return !!n && +n.dataset.id === id; }, [id, ...c]);
    const closed = async () => { const r = await p.evaluate(() => { const g = document.getElementById("graph").getBoundingClientRect(); return [g.x + 20, g.bottom - 70]; }); await p.mouse.click(...r); await p.waitForTimeout(250); await p.click("#fitBtn, [data-tip^='Frame all']").catch(() => {}); await p.waitForTimeout(200); };
    const roam = async () => { const r = await p.evaluate(() => { const g = document.getElementById("graph").getBoundingClientRect(); return [g.x, g.y, g.width, g.height]; }); await p.mouse.move(r[0] + r[2] * .3, r[1] + r[3] * .6, { steps: 4 }); await p.mouse.move(r[0] + r[2] * .6, r[1] + r[3] * .4, { steps: 4 }); };
    let n = 0;
    for (const [id, type] of ids) {
      await closed(); const c = await head(id); if (!await seen(id, c)) continue; n++;
      const was = await all(); await p.mouse.move(...c); await p.mouse.down(); await p.waitForTimeout(350); await p.mouse.up(); await roam();
      say(was === await all(), `${tab}: slow click on ${type}, then the mouse moves: nothing follows`); await p.waitForTimeout(400); const q = await head(id); say(await seen(id, q), `${tab}: ${type} stays in sight next to the Inspector`); await p.mouse.click(...await p.evaluate(() => { const g = document.getElementById("graph").getBoundingClientRect(); return [g.x + 20, g.bottom - 70]; }));
    }
    say(n > 0, `${tab}: ${n} of ${ids.length} nodes clicked`);
    await closed(); const id = ids[ids.length - 1][0]; let c = await head(id), was = await all();
    await p.evaluate(() => { window.loseRelease = true; });
    await p.mouse.click(...c); await roam(); say(was === await all(), `${tab}: release never heard: nothing follows`);
    await closed(); c = await head(id); was = await all(); await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(c[0] - 60, c[1] + 40, { steps: 6 }); await p.mouse.up(); const moved = await all(); await roam();
    say(moved !== was && moved === await all(), `${tab}: a real drag moves the node, and stops at the release`); await p.close();
  }
  await b.close(); console.log(bad ? bad + " problem(s)" : "all good"); process.exit(bad ? 1 : 0);
})();
