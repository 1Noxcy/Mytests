// Fabrique la version publique puis vérifie, dans Chromium : aucun preset de Julien dedans, tous les nœuds présents,
// chaque exemple de base compile, les exports se téléchargent, aucun appel à un autre site.
//   node verifier.mjs [dossier-captures]
import fs from "node:fs"; import path from "node:path"; import { construire, SORTIE } from "./construire.mjs"; import { servir, navigateur, ouvrir } from "./outils.mjs";
const shots = process.argv[2], rates = [], rate = m => { rates.push(m); console.log("ÉCHEC : " + m); };
construire();
const nav = await navigateur();
const inventaire = () => { const noms = o => Object.entries(o || {}).map(([k, f]) => [k, String((typeof f === "function" ? f() : f).name)]);
  return { flip: noms(AF.flipbookPresets), tex: noms(AF.texturePresets), mesh: noms(AF.meshPresets), fx: noms(AF.effect.ready), noeuds: Object.keys(AF.app.DEFS).sort(), vignettes: Object.keys(AF.libThumbsBuiltin || {}), films: Object.keys(AF.fxThumbs || {}) }; };

const S1 = await servir(path.join(SORTIE, "../../atelier-flipbook")), S2 = await servir(SORTIE);
const p0 = await ouvrir(nav, S1.url), prive = await p0.evaluate(inventaire); await p0.close();
const erreurs = [], dehors = [];
const page = await ouvrir(nav, S2.url, p => { p.on("pageerror", e => erreurs.push(e.message)); p.on("console", m => { if (m.type() === "error") erreurs.push(m.text()); }); p.on("request", r => { if (!r.url().startsWith(S2.url) && !/^(data|blob):/.test(r.url())) dehors.push(r.url()); }); });
const pub = await page.evaluate(inventaire);

/* 1. rien de la bibliothèque privée : ni nom, ni clé, dans aucun fichier */
const ids = i => new Set([...i.flip, ...i.tex.map(([k, n]) => ["tex:" + k, n]), ...i.mesh.map(([k, n]) => ["mesh:" + k, n]), ...i.fx].flat()), base = ids(pub);
const textes = fs.readdirSync(SORTIE).filter(f => /\.(js|html)$/.test(f)).map(f => [f, fs.readFileSync(path.join(SORTIE, f), "utf8")]);
const guillemets = k => ['"', "'", "`"].map(q => q + k + q), perso = /\bJulien\b|Valorant|League of Legends|gamevfx/i;
const familles = { flip: "", tex: "tex:", mesh: "mesh:", fx: "" }; let compte = 0;
for (const [fam, pre] of Object.entries(familles)) for (const [k, nom] of prive[fam]) { compte++;
  for (const [f, t] of textes) {
    if (!base.has(nom) && nom.split(" ").length > 2 && t.includes(nom)) rate(`nom « ${nom} » dans ${f}`);
    const cle = pre + k; if (!base.has(cle) && (pre || /[a-z][A-Z0-9]/.test(k)) && guillemets(cle).some(g => t.includes(g))) rate(`clé ${cle} dans ${f}`);
  } }
for (const [f, t] of textes) { const m = t.match(perso); if (m) rate(`« ${m[0]} » dans ${f}`); }
for (const k of ["flip", "tex", "mesh", "fx"]) for (const [c, nom] of pub[k]) if (!/^Basic /.test(nom) && c !== "basic") rate(`exemple inattendu : ${nom}`);
/* 2. tous les nœuds */
const manque = prive.noeuds.filter(n => !pub.noeuds.includes(n)); if (manque.length) rate("nœuds absents : " + manque.join(", "));
/* 3. chaque exemple compile, chaque effet s'ouvre */
await page.click(".start [data-go=flip]"); await page.waitForSelector(".start", { state: "detached" });
const casse = await page.evaluate(async () => { const A = window.__atelier, sel = document.getElementById("preset"), r = [], att = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
  const prendre = k => { Object.defineProperty(sel, "value", { configurable: true, get: () => k, set() {} }); sel.onchange({ target: sel }); delete sel.value; };
  for (const k of [...Object.keys(AF.flipbookPresets), "empty", ...Object.keys(AF.texturePresets).map(k => "tex:" + k), "texture", ...Object.keys(AF.meshPresets).map(k => "mesh:" + k)]) try { prendre(k); if (!k.startsWith("mesh:")) { Object.assign(A.P, { cell: 64, quality: 1 }); } await att(); if (!k.startsWith("mesh:")) A.flushSheet(); if (!A.P.nodes.length) r.push(k + " vide"); } catch (e) { r.push(k + " : " + e.message); }
  prendre("baseSmoke"); await att(); return r; });
casse.forEach(rate);
/* 4. exports : PNG seul et paquet Unreal */
const exporter = async bouton => { await page.evaluate(() => document.querySelectorAll(".modal").forEach(m => m.remove())); await page.click("#exportPng"); const b = page.locator(bouton); await b.waitFor(); const [d] = await Promise.all([page.waitForEvent("download", { timeout: 90000 }), b.click()]); const t = fs.statSync(await d.path()).size; console.log(`téléchargé : ${d.suggestedFilename()} (${t} octets)`); if (t < 500) rate("export vide"); await page.keyboard.press("Escape"); await page.evaluate(() => document.querySelectorAll(".modal").forEach(m => m.remove())); };
for (const b of ["#exFile", "#exUE"]) try { await exporter(b); } catch (e) { rate(`export ${b} : ${e.message.split("\n")[0]}`); }
if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: shots + "/flipbook.png" }); }
/* 5. effets */
await page.evaluate(() => { document.querySelectorAll(".modal").forEach(m => m.remove()); AF.effect.open(); });
for (const [k] of pub.fx) { await page.evaluate(k => { AF.effect.setEffect(AF.effect.fromReady(k)); }, k); await page.waitForTimeout(shots ? 2500 : 800); if (shots) await page.screenshot({ path: `${shots}/fx-${k}.png` }); }
if (shots) { await page.click("#fxReady"); await page.waitForTimeout(600); await page.screenshot({ path: shots + "/effets.png" }); }
[...new Set(erreurs)].slice(0, 10).forEach(e => rate("erreur dans la page : " + e)); [...new Set(dehors)].forEach(u => rate("appel à un autre site : " + u));
await nav.close(); S1.fin(); S2.fin();
console.log(`${compte} exemples privés cherchés. Version publique : ${pub.flip.length} flipbooks, ${pub.tex.length} textures, ${pub.mesh.length} meshes, ${pub.fx.length} effets, ${pub.noeuds.length} nœuds.`);
console.log(rates.length ? rates.length + " échec(s)." : "OK : version publique bonne."); process.exit(rates.length ? 1 : 0);
