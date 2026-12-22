// Copies the web app (../atelier-flipbook) into ./web so the .exe ships the exact same code as the artifact,
// and swaps the Google Fonts link for the local copy in ./fonts so the app works fully offline.
const fs = require("fs"), path = require("path");
const src = path.join(__dirname, "..", "atelier-flipbook"), dst = path.join(__dirname, "web");
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(path.join(dst, "fonts"), { recursive: true });
for (const f of fs.readdirSync(src)) if (/\.(html|js|css|png|svg|json)$/i.test(f)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
for (const f of fs.readdirSync(path.join(__dirname, "fonts"))) fs.copyFileSync(path.join(__dirname, "fonts", f), path.join(dst, "fonts", f));
const ix = path.join(dst, "index.html");
let html = fs.readFileSync(ix, "utf8");
const before = html.length;
html = html.replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*/g, "")
           .replace(/<link rel="stylesheet"[^>]*href="https:\/\/fonts\.googleapis\.com[^"]*">/g, '<link rel="stylesheet" href="fonts/fonts.css">');
if (html.length === before) console.warn("WARNING: Google Fonts link not found in index.html");
if (/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/https?:\/\/[^"'\s]*/g, m => /w3\.org|claude\.ai|notion|github/.test(m) ? "" : m))) console.warn("WARNING: index.html still references the network");
fs.writeFileSync(ix, html);
console.log("web/ synced from", src, "-", fs.readdirSync(dst).length, "entries, fonts local");
