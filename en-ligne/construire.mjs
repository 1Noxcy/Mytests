// Fabrique la version publique dans en-ligne/sortie/ à partir de ../atelier-flipbook, sans y toucher.
//   node construire.mjs
// Règle : rien de la bibliothèque de Julien ne passe. Des fichiers de presets, on ne garde que les nœuds qu'ils déclarent
// (et les fonctions dont ces nœuds ont besoin). Si le code source change de forme, la fabrication s'arrête au lieu de laisser passer.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";

const ICI = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(ICI, "../atelier-flipbook"), FONTS = path.join(ICI, "../desktop/fonts");
export const SORTIE = path.join(ICI, "sortie");
const stop = m => { throw new Error("Fabrication arrêtée : " + m); };
const un = (liste, quoi) => liste.length === 1 ? liste[0] : stop(`${quoi} : trouvé ${liste.length} fois au lieu d'une`);
const lire = f => fs.readFileSync(path.join(SRC, f), "utf8");
const OPT = { ecmaVersion: "latest", sourceType: "script" };

function parcourir(n, f, parent) {
  if (!n || typeof n.type !== "string") return;
  f(n, parent);
  for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && parcourir(x, f, n)); else if (v && typeof v === "object" && k !== "loc") parcourir(v, f, n); }
}
/** coupes : [début, fin, remplacement] */
const couper = (txt, coupes) => { coupes.sort((a, b) => b[0] - a[0]).forEach(([a, b, r]) => { txt = txt.slice(0, a) + r + txt.slice(b); }); return txt; };
/** Enlève les commentaires (journal interne) sans toucher au code. */
function sansCommentaires(js, nom) {
  const c = []; try { const ast = acorn.parse(js, { ...OPT, onComment: (bloc, t, a, b) => c.push([a, b, t.includes("\n") ? "\n" : " "]) });
    // lignes de commentaire dans les shaders écrits entre guillemets obliques
    parcourir(ast, n => { if (n.type === "TemplateElement") for (const m of js.slice(n.start, n.end).matchAll(/^[ \t]*\/\*[^\n]*?\*\/[ \t]*$/gm)) c.push([n.start + m.index, n.start + m.index + m[0].length, ""]); });
  } catch (e) { stop(`${nom} illisible : ${e.message}`); }
  const r = couper(js, c); acorn.parse(r, OPT); return r;
}

/* ---- fichiers de presets : seulement les nœuds ---- */
const estAF = (n, noms) => n && n.type === "MemberExpression" && n.object.type === "Identifier" && n.object.name === "AF" && noms.includes(n.property.name);
function racine(s) {   // un nœud, ses fonctions GLSL, ou sa page dans le guide des nœuds
  if (s.type !== "ExpressionStatement") return false;
  const e = s.expression;
  if (e.type === "CallExpression") {
    if (estAF(e.callee, ["registerTextureNodes", "registerMeshNodes", "registerTextureGlsl"])) return true;
    const a = e.arguments[0];
    return e.callee.type === "MemberExpression" && e.callee.property.name === "assign" && !!a && (estAF(a, ["nodeGuide"]) || [a.left, a.right].some(x => estAF(x, ["nodeGuide"])));
  }
  return e.type === "AssignmentExpression" && e.left.type === "MemberExpression" && estAF(e.left.object, ["nodeGuide"]);
}
function seulementLesNoeuds(f) {
  const js = lire(f), ast = acorn.parse(js, OPT), morceaux = [];
  for (const s of ast.body) {
    const fn = s.type === "ExpressionStatement" && s.expression.type === "CallExpression" && /Function/.test(s.expression.callee.type) ? s.expression.callee : null;
    if (!fn) { if (f !== "presets-layout.js") stop(`${f} : forme inattendue`); continue; }
    const blocs = [];   // { texte, déclare, utilise, racine }
    const prendre = (n, debut, fin, avant, declare, rac) => { const u = new Set(); parcourir(n, (x, p) => { if (x.type === "Identifier" && !(p && p.type === "MemberExpression" && p.property === x && !p.computed) && !(p && p.type === "Property" && p.key === x && !p.computed && !p.shorthand)) u.add(x.name); });
      blocs.push({ texte: avant + js.slice(debut, fin), declare, utilise: u, racine: rac }); };
    const lireCorps = corps => corps.forEach(b => {
      if (b.type === "VariableDeclaration") b.declarations.forEach(d => { const noms = []; parcourir(d.id, x => { if (x.type === "Identifier") noms.push(x.name); }); prendre(d, d.start, d.end, b.kind + " ", noms, false); });
      else if (b.type === "FunctionDeclaration") prendre(b, b.start, b.end, "", [b.id.name], false);
      else if (b.type === "IfStatement" && !b.alternate && b.consequent.type === "BlockStatement" && b.consequent.body.some(racine)) lireCorps(b.consequent.body);
      else if (racine(b)) prendre(b, b.start, b.end, "", [], true);
    });
    lireCorps(fn.body.body);
    const garde = new Set(blocs.filter(b => b.racine)); let n = -1;
    while (n !== garde.size) { n = garde.size; for (const b of [...garde]) for (const c of blocs) if (c.declare.some(d => d !== "AF" && b.utilise.has(d))) garde.add(c); }
    const pris = blocs.filter(b => garde.has(b) && !b.declare.includes("AF"));
    if (pris.length) morceaux.push(`(function () {\n"use strict"; const AF = window.AF;\n${pris.map(b => b.texte.replace(/;?$/, ";")).join("\n")}\n})();`);
  }
  return morceaux.join("\n");
}

/* ---- presets écrits au milieu d'autres fichiers ---- */
function effetsVides(js) {   // fx-effect.js : const READY = { … } → {}
  const c = []; parcourir(acorn.parse(js, OPT), n => { if (n.type === "VariableDeclarator" && n.id.name === "READY") c.push([n.init.start, n.init.end, "{}"]); });
  un(c, "READY dans fx-effect.js"); return couper(js, c);
}
function famillesVides(js) {   // fx-gallery.js : la liste des effets par famille
  const c = []; parcourir(acorn.parse(js, OPT), n => { if (n.type === "ExpressionStatement" && n.expression.type === "CallExpression" && n.expression.callee.name === "put") c.push([n.start, n.end, ""]); });
  if (!c.length) stop("familles d'effets introuvables dans fx-gallery.js"); return couper(js, c);
}
function accueilDeBase(js) {   // script principal : la flamme de Julien et les places réservées du menu
  const c = []; parcourir(acorn.parse(js, OPT), n => {
    if (n.type === "VariableDeclaration" && n.declarations.some(d => d.id.name === "FLAME_PRESET")) { if (n.declarations.length > 1) stop("FLAME_PRESET n'est plus seule"); c.push([n.start, n.end, ""]); }
    if (n.type === "VariableDeclarator" && n.id.name === "PRESETS") for (const p of n.init.properties) {
      const k = p.key.name || p.key.value;
      if (k === "flame") c.push([p.value.start, p.value.end, "() => AF.flipbookPresets.flame()"]);
      else if (k !== "texture" && k !== "empty") { if (p.value.type !== "Literal") stop(`preset ${k} inattendu dans index.html`); c.push([p.start, js.indexOf(",", p.end) + 1, ""]); }
    }
  });
  if (c.length < 2) stop("FLAME_PRESET ou PRESETS introuvable dans index.html"); return couper(js, c);
}

/* Hors de claude.ai, un fichier se télécharge comme sur n'importe quel site (même principe que desktop/preload.js). */
const TELECHARGER = `if (!(window.claude && window.claude.use)) window.claude = { use: c => c !== "downloads" ? Promise.resolve(null) : Promise.resolve({ save: async ({ filename, data }) => {
  const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = document.createElement("a"); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
} }) };`;
const DESC = "Make flipbooks, tileable textures, meshes and particle effects for Unreal Engine 5 in your browser, with nodes. Free, nothing to install, your work stays on your computer.";
const ICONE = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0a0a0b"/><path d="M16 5l2.600 8.400L27 16l-8.400 2.600L16 27l-2.600-8.400L5 16l8.400-2.600z" fill="#d6b370"/></svg>');

export function construire() {
  fs.rmSync(SORTIE, { recursive: true, force: true }); fs.mkdirSync(path.join(SORTIE, "fonts"), { recursive: true });
  const ecrire = (f, t) => fs.writeFileSync(path.join(SORTIE, f), t);
  let html = lire("index.html"), noeuds = [], placeBase = false;
  html = html.replace(/<script src="([^"]+)"[^>]*><\/script>/g, (tout, f) => {
    if (/^lib-thumbs/.test(f)) return "";
    if (/^(presets|ex)-/.test(f)) { const t = f === "presets-layout.js" ? "" : seulementLesNoeuds(f); if (t) noeuds.push(t); if (placeBase) return ""; placeBase = true; return '<script src="nodes-more.js"></script>\n<script src="layout-base.js"></script>\n<script src="presets-base.js"></script>\n<script src="thumbs-base.js" defer></script>'; }
    let js = lire(f); if (f === "fx-effect.js") js = effetsVides(js); if (f === "fx-gallery.js") js = famillesVides(js);
    ecrire(f, sansCommentaires(js, f)); return tout;
  });
  if (!placeBase || /src="(presets-(?!base)|ex-|lib-thumbs)/.test(html)) stop("un fichier de presets reste appelé dans index.html");
  ecrire("nodes-more.js", sansCommentaires(noeuds.join("\n"), "nodes-more.js"));
  for (const f of ["presets-base.js", "layout-base.js", "thumbs-base.js"]) { const p = path.join(ICI, f); ecrire(f, fs.existsSync(p) ? sansCommentaires(fs.readFileSync(p, "utf8"), f) : ""); }

  let principal = 0;
  html = html.replace(/<script>([\s\S]*?)<\/script>/g, (t, js) => { if (/\bconst PRESETS\b/.test(js)) { principal++; js = accueilDeBase(js); } return `<script>${sansCommentaires(js, "index.html")}</script>`; });
  if (principal !== 1) stop("script principal introuvable");
  html = html.replace(/<style>([\s\S]*?)<\/style>/g, (t, css) => `<style>${css.replace(/\/\*[\s\S]*?\*\//g, "")}</style>`);
  // commentaires HTML, hors scripts et styles
  html = html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/).map((p, i) => i % 2 ? p : p.replace(/<!--[\s\S]*?-->/g, "")).join("");
  const avant = html.length;
  html = html.replace(/<meta name="claude:search"[^>]*>\s*/, "").replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*/, "").replace(/<link rel="stylesheet"[^>]*fonts\.googleapis\.com[^>]*>/, "");
  if (html.length === avant || /googleapis/.test(html)) stop("lien Google Fonts : forme inattendue");
  const tete = `<title>VFX All-in-One</title><meta name="claude:search" content="${DESC}"><meta name="description" content="${DESC}"><meta property="og:title" content="VFX All-in-One"><meta property="og:description" content="${DESC}"><link rel="icon" href="${ICONE}"><link rel="stylesheet" href="fonts/fonts.css"><script>${TELECHARGER}</script>`;
  html = html.replace(/<title>[^<]*<\/title>\s*/, ""); const avecTete = html.replace("<head><meta charset=utf8>", () => "<head><meta charset=utf8>" + tete); if (avecTete === html) stop("en-tête de index.html : forme inattendue");
  ecrire("index.html", avecTete);

  // polices servies par le site lui-même : aucun appel à Google
  const regles = fs.readFileSync(path.join(FONTS, "fonts.css"), "utf8").match(/@font-face\s*\{[^}]*\}/g).filter(r => /'(Inter|JetBrains Mono)'/.test(r));
  ecrire("fonts/fonts.css", regles.join("\n"));
  for (const f of new Set(regles.flatMap(r => [...r.matchAll(/url\(([^)]+)\)/g)].map(m => m[1])))) fs.copyFileSync(path.join(FONTS, f), path.join(SORTIE, "fonts", f));
  for (const f of fs.readdirSync(path.join(ICI, "licences"))) fs.copyFileSync(path.join(ICI, "licences", f), path.join(SORTIE, "fonts", f).replace(/fonts\/CREDITS/, "CREDITS"));
  return SORTIE;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { construire(); const l = fs.readdirSync(SORTIE, { recursive: true }).filter(f => fs.statSync(path.join(SORTIE, f)).isFile()); console.log(`Version publique : ${l.length} fichiers, ${(l.reduce((s, f) => s + fs.statSync(path.join(SORTIE, f)).size, 0) / 1e6).toFixed(1)} Mo dans en-ligne/sortie/`); }
