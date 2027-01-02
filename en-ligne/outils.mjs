// Serveur local et Chromium, partagés par verifier.mjs et vignettes.mjs.
import fs from "node:fs"; import path from "node:path"; import http from "node:http"; import { createRequire } from "node:module"; import { execSync } from "node:child_process"; import { SORTIE } from "./construire.mjs";
const require = createRequire(import.meta.url); let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(require.resolve("playwright", { paths: [execSync("npm root -g").toString().trim()] }))); }
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".txt": "text/plain" };
export const servir = d => new Promise(r => { const s = http.createServer((q, a) => { const f = path.join(d, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, b) => { a.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); a.end(b || ""); }); }).listen(0, "127.0.0.1", () => r({ url: `http://127.0.0.1:${s.address().port}/`, fin: () => s.close() })); });
export const navigateur = () => chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
export async function ouvrir(nav, url, suivi) { const p = await nav.newPage({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true }); p.setDefaultTimeout(20000); if (suivi) suivi(p);
  await p.addInitScript(() => { localStorage.setItem("atelier-flipbook-tour-v1", "1"); localStorage.setItem("atelier-flipbook-tabgraph", "keep"); }); await p.goto(url); await p.waitForFunction(() => window.__atelier && window.AF && AF.app && AF.effect, null, { timeout: 60000 }); return p; }
export async function ouvrirPublic() { const s = await servir(SORTIE), nav = await navigateur(), page = await ouvrir(nav, s.url); return { page, fin: async () => { await nav.close(); s.fin(); } }; }
