// Après un changement de presets-base.js : range les nœuds (layout-base.js) et refait les images de la bibliothèque (thumbs-base.js).
//   node vignettes.mjs
import fs from "node:fs"; import path from "node:path"; import { ouvrirPublic } from "./outils.mjs"; import { construire, SORTIE } from "./construire.mjs";
const ici = path.dirname(SORTIE);
fs.writeFileSync(path.join(ici, "layout-base.js"), ""); fs.writeFileSync(path.join(ici, "thumbs-base.js"), ""); construire();
let o = await ouvrirPublic();
const places = await o.page.evaluate(() => { const sel = document.getElementById("preset"), at = {}, croise = [];
  const P = () => window.__atelier.P, prendre = k => { Object.defineProperty(sel, "value", { configurable: true, get: () => k, set() {} }); sel.onchange({ target: sel }); delete sel.value; };
  for (const k of [...Object.keys(AF.flipbookPresets), ...Object.keys(AF.texturePresets).map(k => "tex:" + k), ...Object.keys(AF.meshPresets).filter(k => k !== "basic").map(k => "mesh:" + k)]) { prendre(k); if (AF.v111.tidy()) croise.push(k); const N = P().nodes, x = Math.min(...N.map(n => n.x)), y = Math.min(...N.map(n => n.y)); at[k] = N.map(n => [Math.round(n.x - x), Math.round(n.y - y)]); }
  return { at, croise }; });
if (places.croise.length) console.log("fils qui se croisent : " + places.croise.join(", "));
fs.writeFileSync(path.join(ici, "layout-base.js"), "/* Places des nœuds, écrites par vignettes.mjs */\n(window.AF = window.AF || {}).baseLayout = " + JSON.stringify(places.at) + ";\n");
await o.fin(); construire(); const img = {}, films = {}, fixe = {};
/* trois navigateurs en même temps : images, meshes, effets */
const atelier = async travail => { const o = await ouvrirPublic(), { page } = o; try { await page.click(".start [data-go=flip]"); await page.waitForSelector(".start", { state: "detached" }); await travail(page); } finally { await o.fin(); } };
const choisir = (page, k) => page.evaluate(k => { document.querySelectorAll(".modal").forEach(m => m.remove()); const sel = document.getElementById("preset"); Object.defineProperty(sel, "value", { configurable: true, get: () => k, set() {} }); sel.onchange({ target: sel }); delete sel.value; }, k);
const reduire = (page, d, sx, sy, c) => page.evaluate(async ([d, sx, sy, c]) => { const i = new Image(); i.src = d; await i.decode(); const o = document.createElement("canvas"); o.width = o.height = 128; o.getContext("2d").drawImage(i, sx || 0, sy || 0, c || i.width, c || i.height, 0, 0, 128, 128); return o.toDataURL("image/webp", 0.82); }, [d, sx, sy, c]);
await Promise.all([
  atelier(async page => {
    for (const k of await page.evaluate(() => [...Object.keys(AF.flipbookPresets), ...Object.keys(AF.texturePresets).map(k => "tex:" + k), "texture"])) {
      await choisir(page, k); await page.evaluate(() => { const c = document.getElementById("cell"); c.value = "256"; c.dispatchEvent(new Event("change")); }); await page.waitForFunction(() => { const P = __atelier.P; return __atelier.cellStatus() >= (P.output === "image" ? 1 : P.cols * P.rows); });
      if (!k.startsWith("tex")) await page.evaluate(() => { const f = document.getElementById("frame"); f.value = Math.floor(+f.max * 0.4); f.dispatchEvent(new Event("input")); });
      await page.waitForTimeout(350); img[k] = await reduire(page, await page.evaluate(() => document.getElementById("pv").toDataURL())); } }),
  atelier(async page => {
    await page.evaluate(() => document.querySelector('.tabs3 [data-tab="mesh"]').click()); await page.waitForTimeout(500);
    for (const k of await page.evaluate(() => Object.keys(AF.meshPresets).map(k => "mesh:" + k))) {
      await choisir(page, k); await page.waitForTimeout(900); await page.evaluate(() => document.getElementById("meshViewport").querySelectorAll("*").forEach(e => { if (e.tagName !== "CANVAS" && !e.querySelector("canvas")) e.style.visibility = "hidden"; }));
      const b = await (await page.$("#meshViewport")).screenshot(), w = b.readUInt32BE(16), h = b.readUInt32BE(20), c = Math.min(w, h); img[k] = await reduire(page, "data:image/png;base64," + b.toString("base64"), (w - c) / 2, (h - c) / 2, c); } }),
  atelier(async page => {
await page.evaluate(() => AF.effect.open());
for (const k of await page.evaluate(() => Object.keys(AF.effect.ready))) { await page.evaluate(k => AF.effect.setEffect(AF.effect.fromReady(k)), k); await page.waitForTimeout(500); await page.waitForFunction(() => !AF.effect.baking); await page.waitForTimeout(300);
  films[k] = await page.evaluate(() => { const E = AF.effect, f = __atelier.P.effect, V = E.view, s = [V.grid, V.char]; E.pause(0); V.grid = V.char = false; const c = document.createElement("canvas"); c.width = 1280; c.height = 120; const g = c.getContext("2d"), fin = f.loop ? f.dur : f.dur * 0.85;
    for (let i = 0; i < 8; i++) g.drawImage(E.renderAt(f.loop ? f.dur * i / 8 : 0.03 + fin * i / 8, 640, 480), 0, 0, 640, 480, i * 160, 0, 160, 120); [V.grid, V.char] = s; return c.toDataURL("image/webp", 0.82); }); fixe[k] = 1; }
  })
]);
fs.writeFileSync(path.join(ici, "thumbs-base.js"), `/* Images de la bibliothèque de base, faites par vignettes.mjs */\nwindow.AF = window.AF || {};\nAF.libThumbsBuiltin = ${JSON.stringify(img)};\nAF.fxThumbs = ${JSON.stringify(films)};\nAF.fxStill = ${JSON.stringify(fixe)};\n`);
construire(); console.log(`${Object.keys(img).length} vignettes, ${Object.keys(films).length} films`);
