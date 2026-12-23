// Ouvre Atelier Flipbook dans Chromium sans écran, charge chaque preset,
// compile sa planche et échoue au moindre souci. Utilisé par scripts/check.sh.
// Usage : node scripts/verifier-app.mjs <url> [dossier-captures]
import { createRequire } from "node:module";
import fs from "node:fs";
import { execSync } from "node:child_process";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch { ({ chromium } = require(require.resolve("playwright", { paths: [execSync("npm root -g").toString().trim()] }))); }   // Playwright installé globalement

const url = process.argv[2], shots = process.argv[3];
// Nombres mesurés sur la v106 (DEFS compte aussi les nœuds mesh) : ils ne doivent pas baisser sans le vouloir.
// Flipbook : 51 en v83, 47 depuis le retrait voulu de Fluid Sim et de ses 6 exemples (v101).
const MIN = { flipbook: 108, texture: 310, mesh: 145, nodes: 220 };

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", e => errors.push("page: " + e.message));
page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); else if (process.env.VERBOSE && m.text().startsWith("preset ")) console.log(m.text()); });
await page.goto(url);
await page.waitForFunction(() => window.__atelier && window.AF && window.AF.app, null, { timeout: 30000 });
if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: shots + "/accueil.png" }); }

const res = await page.evaluate(async () => {
  const sel = document.getElementById("preset"), A = window.__atelier, AF = window.AF;
  const pick = k => { sel.value = ""; Object.defineProperty(sel, "value", { configurable: true, get: () => k, set() {} }); sel.onchange({ target: sel }); delete sel.value; };
  const wait = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const fails = [], out = {};
  // Clé de chaque famille de presets, lue dans le menu « Load an example… »
  pick("flame"); await wait();
  const flip = [...sel.options].map(o => o.value).filter(v => v && !v.startsWith("my:"));
  const tex = Object.keys(AF.texturePresets || {}).map(k => "tex:" + k).concat("texture");
  const mesh = Object.keys(AF.meshPresets || {}).map(k => "mesh:" + k);
  out.flipbook = flip.length; out.texture = tex.length; out.mesh = mesh.length;
  out.nodes = Object.keys(AF.app.DEFS).length;
  for (const k of [...flip, ...tex]) {
    // Planche réduite (2×2 cases de 64 px) : on vérifie que les shaders compilent, pas la qualité.
    const t = performance.now();
    try { pick(k); Object.assign(A.P, { cols: 2, rows: 2, cell: 64, quality: 1 }); await wait(); A.flushSheet(); } catch (e) { fails.push(k + " : " + e.message); }
    console.log("preset " + k + " " + Math.round(performance.now() - t) + " ms");
  }
  for (const k of mesh) {
    try { pick(k); await wait(); if (!A.P.nodes.length) throw new Error("graphe vide"); } catch (e) { fails.push(k + " : " + e.message); }
  }
  return { out, fails };
});
if (shots) await page.screenshot({ path: shots + "/dernier-preset.png" });
await browser.close();

let ok = true;
console.log("Presets flipbook " + res.out.flipbook + ", texture " + res.out.texture + ", mesh " + res.out.mesh + ", types de nœuds " + res.out.nodes);
for (const [k, n] of Object.entries(MIN)) if (res.out[k] < n) { ok = false; console.log(`ÉCHEC : ${k} = ${res.out[k]}, il en faut au moins ${n}`); }
for (const f of res.fails) { ok = false; console.log("ÉCHEC preset " + f); }
for (const e of [...new Set(errors)].slice(0, 20)) { ok = false; console.log("ÉCHEC " + e); }
console.log(ok ? "OK : l'application se charge et tous les presets compilent." : "Des vérifications ont échoué.");
process.exit(ok ? 0 : 1);
