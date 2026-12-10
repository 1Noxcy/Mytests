// VFX All-in-One - Windows desktop shell. Runs fully offline: the app is loaded from local files.
const { app, BrowserWindow, dialog, ipcMain, shell, Menu } = require("electron");
const path = require("path"), fs = require("fs");

const settingsFile = () => path.join(app.getPath("userData"), "desktop-settings.json");
const readSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")); } catch (e) { return {}; } };
const writeSettings = (s) => { try { fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); } catch (e) {} };

let win = null, saving = Promise.resolve();

function createWindow() {
  const s = readSettings();
  win = new BrowserWindow({
    width: (s.bounds && s.bounds.width) || 1600, height: (s.bounds && s.bounds.height) || 950,
    x: s.bounds && s.bounds.x, y: s.bounds && s.bounds.y, minWidth: 900, minHeight: 600,
    backgroundColor: "#14161f", title: "VFX All-in-One", show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: false, spellcheck: false }
  });
  if (s.maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  win.on("close", () => { const st = readSettings(); st.maximized = win.isMaximized(); if (!st.maximized) st.bounds = win.getBounds(); writeSettings(st); });
  win.on("page-title-updated", (e) => e.preventDefault());
  // Links to the web (tutorials, docs) open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file:")) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  win.loadFile(path.join(__dirname, "web", "index.html"));
}

ipcMain.on("vfx:version", (e) => { e.returnValue = app.getVersion(); });

// One Save dialog at a time; remembers the last folder (handy for multi-file exports such as VAT).
ipcMain.handle("vfx:save", (e, filename, bytes) => {
  const job = saving.then(async () => {
    const s = readSettings();
    const dir = s.lastDir && fs.existsSync(s.lastDir) ? s.lastDir : app.getPath("documents");
    const ext = path.extname(filename).slice(1);
    const r = await dialog.showSaveDialog(win, { title: "Enregistrer " + filename, defaultPath: path.join(dir, filename),
      filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }, { name: "Tous les fichiers", extensions: ["*"] }] : [] });
    if (r.canceled || !r.filePath) return { error: "declined", code: "declined" };
    fs.writeFileSync(r.filePath, Buffer.from(bytes));
    s.lastDir = path.dirname(r.filePath); writeSettings(s);
    return { ok: true, path: r.filePath };
  });
  saving = job.catch(() => {});
  return job;
});

const menu = Menu.buildFromTemplate([
  { label: "Fichier", submenu: [{ role: "reload", label: "Recharger" }, { type: "separator" }, { role: "quit", label: "Quitter" }] },
  { label: "Affichage", submenu: [{ role: "togglefullscreen", label: "Plein écran" }, { role: "resetZoom", label: "Zoom 100 %" }, { role: "zoomIn", label: "Zoom +" }, { role: "zoomOut", label: "Zoom −" }, { type: "separator" }, { role: "toggleDevTools", label: "Outils de développement" }] },
  { label: "Aide", submenu: [{ label: "À propos de VFX All-in-One", click: () => dialog.showMessageBox(win, { type: "info", title: "VFX All-in-One", message: "VFX All-in-One " + app.getVersion(), detail: "Flipbooks, textures, meshes et VAT pour Unreal Engine.\nFonctionne entièrement hors ligne." }) }] }
]);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { Menu.setApplicationMenu(menu); createWindow(); });
  app.on("window-all-closed", () => app.quit());
}
