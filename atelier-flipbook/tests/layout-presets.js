/* v112: places the nodes of every ready-made preset with the Tidy button and writes presets-layout.js. Run it again when a preset gains, loses or reorders a node.
   node tests/layout-presets.js [url]   (default http://localhost:8765/index.html) ; the flame keeps its own hand-made layout.
   When wires still cross, light source nodes (UV, noise, gradient…) are copied, up to 5 per graph, and the copies are kept only if fewer wires cross. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), at = {}, copies = {}, crossed = [];
  const run = async ([tab, part, parts]) => {
    const p = await b.newPage({ viewport: { width: 1600, height: 950 } }); p.on("pageerror", e => { console.log("page error", e.message); process.exitCode = 1; });
    await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep"); });
    await p.goto(process.argv[2] || "http://localhost:8765/index.html"); await p.waitForFunction(() => window.__atelier && window.AF && AF.app); await p.click(".start [data-go=flip]"); await p.waitForSelector(".start", { state: "detached" }); await p.waitForTimeout(300);
    await p.evaluate(t => document.querySelector(`.tabs3 [data-tab="${t}"]`).click(), tab); await p.waitForFunction(t => t === "flipbook" || [...document.getElementById("preset").options].some(o => o.value.startsWith(t === "mesh" ? "mesh:" : "tex:")), tab);
    const r = await p.evaluate(([part, parts]) => {
      window.requestAnimationFrame = () => 0;   // no drawing: only the size of the nodes matters
      const s = document.getElementById("preset"), at = {}, copies = {}, bad = [], own = new Set([...Object.keys(AF.flipbookPresets), ...Object.keys(AF.texturePresets).map(k => "tex:" + k), ...Object.keys(AF.meshPresets).map(k => "mesh:" + k)]);
      const LIGHT = /^(uv|split|constant|curve|gradient|noise|ax_wnoise|ax_remap|shape|warp|um_time|panner|rotator|ax_cells|ax_rays)$/, SEEDED = /^(noise|ax_wnoise|warp|ax_cells|ax_rays)$/;
      AF.presetLayout = {}; AF.presetCopies = {};
      const place = k => { s.value = k; s.dispatchEvent(new Event("change")); document.querySelectorAll(".modal").forEach(m => m.remove()); return AF.v111.tidy() || 0; };
      [...s.options].map(o => o.value).filter(k => own.has(k) && k !== "mesh:basic").filter((k, i) => i % parts === part).forEach(k => {
        let n = place(k), list = [];
        while (n && list.length < 5 && !k.startsWith("mesh:")) {
          AF.presetCopies = { [k]: list }; const g = (k.startsWith("tex:") ? AF.texturePresets[k.slice(4)] : AF.flipbookPresets[k])(), vary = !!g.vary, id = Math.max(...g.nodes.map(o => o.id)) + 1; let best = null;
          g.links.forEach((l, i) => { const src = g.nodes.find(o => o.id === l.from); if (!LIGHT.test(src.type) || src.vary || src.anim || (vary && SEEDED.test(src.type)) || g.links.filter(q => q.from === l.from).length < 2) return;
            AF.presetCopies = { [k]: list.concat([[i, id]]) }; const m = place(k); if (m <= n && (!best || m < best.m)) best = { m, c: [i, id] }; });
          if (!best || (best.m === n && list.length > 2)) break; list = list.concat([best.c]); n = best.m;
        }
        AF.presetCopies = { [k]: list }; const first = (AF.presetCopies = {}, place(k)); if (n >= first) list = [];
        AF.presetCopies = { [k]: list }; n = place(k); if (list.length) copies[k] = list; if (n) bad.push(k + " " + n);
        const N = __atelier.P.nodes, x0 = Math.min(...N.map(o => o.x)), y0 = Math.min(...N.map(o => o.y)); at[k] = N.map(o => [Math.round(o.x - x0), Math.round(o.y - y0)]);
      });
      return { at, copies, bad };
    }, [part, parts]);
    Object.assign(at, r.at); Object.assign(copies, r.copies); crossed.push(...r.bad); await p.close();
  };
  await Promise.all([["flipbook", 0, 2], ["flipbook", 1, 2], ["image", 0, 2], ["image", 1, 2]].map(run)); await run(["mesh", 0, 1]); await b.close();
  const keys = o => Object.keys(o).sort(), rows = o => keys(o).map(k => JSON.stringify(k) + ":" + JSON.stringify(o[k])).join(",\n");
  fs.writeFileSync(path.join(__dirname, "../presets-layout.js"), "/* VFX All-in-One · presets-layout.js — written by tests/layout-presets.js: [x, y] of every node of every ready-made preset, in clean columns, and the source nodes copied\n * to keep the wires from crossing ([wire, id of the copy]). Do not edit by hand. */\n(window.AF = window.AF || {}).presetLayout = {\n" + rows(at) + "\n};\nAF.presetCopies = {\n" + rows(copies) + "\n};\n");
  console.log(keys(at).length + " presets placed, " + keys(copies).length + " with copied sources ; wires still crossing: " + (crossed.join(", ") || "none"));
})();
