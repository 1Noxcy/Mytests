/* v119: the tool rests when nothing happens, and what is kept or rendered in small steps is the same as before.
   node tests/v119-check.js [url] [part 0-3]     (server: python3 -m http.server 8765 -d atelier-flipbook; no part = everything)
   0 rest: a paused tool stops working in the four workspaces and wakes up at once    1 mesh: results kept for the loop = results computed again
   2, 3 effect: the textures of the effects rendered in small steps = rendered in one go, the open project does not change */
const { createRequire } = require("module"), { execSync } = require("child_process");
let chromium; try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require(require.resolve("playwright", { paths: [execSync("npm root -g").toString().trim()] }))); }
const [, , url = "http://127.0.0.1:8765/index.html", part = ""] = process.argv, does = n => part === "" || +part === n;
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + t); };
  const open = async go => { const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", e => say(false, "page: " + e.message));
    await p.route(/fonts\.g/, r => r.abort()); await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep"); });
    await p.goto(url); await p.waitForFunction(() => window.__atelier && window.AF && AF.app); await p.click(`.start [data-go=${go}]`); await p.waitForTimeout(900); return p; };
  const tab = (p, t) => p.evaluate(t => document.querySelector(`.tabs3 [data-tab="${t}"]`).click(), t), preset = (p, k) => p.evaluate(k => document.getElementById("preset").onchange({ target: { value: k } }), k);
  /* turns of the shared loop in one second */
  const turns = p => p.evaluate(() => new Promise(r => { let n = 0; const f = () => { n++; }; AF.loop.add(f); const t0 = performance.now(); setTimeout(() => { const a = n; setTimeout(() => { AF.loop.add(() => false); r(n - a); }, 1000); }, 2600); }));
  if (does(0)) {
    const p = await open("flip"); await p.evaluate(() => { Object.assign(AF.app.P, { cols: 2, rows: 2, cell: 64 }); AF.app.paramChanged(false); }); await p.waitForTimeout(1500);
    let n = await turns(p); say(n > 20, `flipbook playing: ${n} turns per second`);
    await p.evaluate(() => { if (AF.app.playing) document.getElementById("play").click(); }); await p.waitForTimeout(500); n = await turns(p); say(n < 12, `flipbook paused: ${n} turns per second`);
    const lag = await p.evaluate(async () => { const v = document.getElementById("frame"); let seen = 0; AF.loop.add(() => { seen = seen || performance.now(); return false; }); await new Promise(r => setTimeout(r, 2500)); seen = 0; const f = () => { seen = performance.now(); return false; };
      await new Promise(r => setTimeout(r, 40)); const rest = AF.loop.resting; const t = performance.now(); v.dispatchEvent(new Event("input", { bubbles: true })); AF.loop.add(f); while (!seen) await new Promise(r => setTimeout(r, 1)); return { rest, ms: seen - t }; });
    say(lag.rest && lag.ms < 90, `wakes up in ${lag.ms.toFixed(0)} ms (was resting: ${lag.rest})`);
    await preset(p, "tex:" + await p.evaluate(() => Object.keys(AF.texturePresets)[0])); await p.waitForTimeout(2500); n = await turns(p); say(n < 12, `texture, play pressed: ${n} turns per second`);
    await tab(p, "mesh"); await p.waitForTimeout(1500); await p.evaluate(() => { if (AF.app.playing) document.getElementById("play").click(); }); n = await turns(p); say(n < 12, `mesh paused: ${n} turns per second`);
    await p.close(); const q = await open("fx"); await q.waitForFunction(() => !AF.effect.baking, null, { timeout: 60000 }); await q.evaluate(() => AF.effect.pause(0.4)); n = await turns(q); say(n < 12, `effect paused: ${n} turns per second`); await q.close();
  }
  if (does(1)) {
    const p = await open("flip"); await tab(p, "mesh"); await p.waitForTimeout(500);
    const keys = await p.evaluate(() => Object.keys(AF.meshPresets));
    let tot = 0; for (const k of keys) { await preset(p, "mesh:" + k); const r = await p.evaluate(() => { const P = AF.app.P, F = AF.meshFrames, D = AF.app.DEFS, N = 12, go = i => AF.evalMeshGraph({ nodes: P.nodes, links: P.links }, D, { t: i / N, loop: P.meshLoop !== false }), all = r => { const o = []; r.values.forEach((v, id) => { for (const q in v) { const m = v[q]; if (m && m.positions) o.push([id, m]); } }); return o; };
        const sig = m => ["positions", "indices", "uvs", "normals", "colors"].map(k => m[k] ? Array.from(m[k]).join() : "").join("|"), h0 = F.hits; F.off = false; for (let i = 0; i < N; i++) go(i); const kept = []; for (let i = 0; i < N; i++) kept.push(all(go(i)).map(([id, m]) => [id, sig(m)])); const hits = F.hits - h0; F.off = true; let bad = 0; 
        for (let i = 0; i < N; i++) { const fresh = all(go(i)); if (fresh.length !== kept[i].length || fresh.some(([id, m], j) => kept[i][j][0] !== id || kept[i][j][1] !== sig(m))) bad++; } F.off = false; return { bad, hits, over: F.bytes > F.max }; }); tot += r.hits; if (r.bad || r.over) say(false, `${k}: ${r.bad} frame(s) differ, memory over: ${r.over}`); }
    say(tot > 100, `${keys.length} mesh examples: kept results = computed results, used ${tot} times`);
    const t = await p.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), fr = document.getElementById("frame"); document.getElementById("preset").onchange({ target: { value: "mesh:vineWrap" } }); if (AF.app.playing) document.getElementById("play").click(); AF.meshFrames.clear(); await wait(900);
      const go = async f => { fr.value = f; fr.dispatchEvent(new Event("input", { bubbles: true })); await wait(450); }, grab = () => [...document.querySelectorAll("canvas.nprev")].map(c => Array.from(c.getContext("2d").getImageData(0, 0, c.width, c.height).data)); const one = []; for (let f = 1; f < 6; f++) { await go(f * 3); one.push(grab()); } const h = AF.meshFrames.hits; let worst = 0; for (let f = 1; f < 6; f++) { await go(f * 3); grab().forEach((d, i) => d.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - one[f - 1][i][j])); })); }
      return { worst, hits: AF.meshFrames.hits - h, moved: JSON.stringify(one[0]) !== JSON.stringify(one[4]) }; });
    say(t.worst === 0 && t.hits > 0 && t.moved, `mesh node pictures: difference ${t.worst} on the second turn, they move: ${t.moved}`); await p.close();
  }
  for (const half of [0, 1]) if (does(2 + half)) {
    const p = await open("fx"); await p.waitForFunction(() => !AF.effect.baking, null, { timeout: 60000 }); await p.evaluate(() => AF.effect.pause(0));
    const src = await p.evaluate(() => [...new Set(Object.keys(AF.effect.ready).flatMap(n => AF.effect.fromReady(n).layers.map(l => l.tex && l.tex.key).filter(Boolean)))]); let diff = 0, n = 0, lit = 0;
    for (const k of src.filter((_, i) => i % 2 === half)) { const r = await p.evaluate(async k => { const H = AF.effect.host(), before = JSON.stringify(AF.app.P), d = () => { const o = H.presetProject(k); return Object.assign(o, o.output === "image" ? {} : { cols: Math.min(o.cols || 4, 3), rows: Math.min(o.rows || 4, 2) }); };
        const job = H.bakeSteps(d()); let a, steps = 0; while (!(a = job.step())) { steps++; await new Promise(r => setTimeout(r, 4)); } const c = H.bakeTexture(d()), px = b => b.canvas.getContext("2d").getImageData(0, 0, b.canvas.width, b.canvas.height).data, x = px(a), y = px(c); let w = x.length === y.length ? 0 : 999, lit = 0; for (let i = 0; i < x.length; i++) { w = Math.max(w, Math.abs(x[i] - y[i])); if (y[i]) lit++; }
        const inf = b => [b.cols, b.rows, b.frames, b.fps, b.vary, b.mode].join(); return { w, lit, steps, same: before === JSON.stringify(AF.app.P), inf: inf(a) === inf(c) }; }, k).catch(e => ({ w: e.message.split("\n")[0] })); n++; lit += r.lit > 0; if (r.w !== 0 || !r.same || !r.inf) { diff++; say(false, `${k}: difference ${r.w}, project unchanged ${r.same}, same grid ${r.inf}`); } }
    say(!diff && lit === n, `${n} effect textures: small steps = one go`); await p.close();
  }
  console.log(bad ? `${bad} problem(s)` : "all good"); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
