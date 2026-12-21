// VFX All-in-One - Windows desktop shell. Runs fully offline: the app is loaded from local files.
const { app, BrowserWindow, dialog, ipcMain, shell, Menu } = require("electron");
const path = require("path"), fs = require("fs");

const settingsFile = () => path.join(app.getPath("userData"), "desktop-settings.json");
const readSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")); } catch (e) { return {}; } };
const writeSettings = (s) => { try { fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); } catch (e) {} };

let win = null, saving = Promise.resolve(), allowClose = false, closeAsked = false, pageHandlesClose = false;

function createWindow() {
  const s = readSettings();
  win = new BrowserWindow({
    width: (s.bounds && s.bounds.width) || 1600, height: (s.bounds && s.bounds.height) || 950,
    x: s.bounds && s.bounds.x, y: s.bounds && s.bounds.y, minWidth: 900, minHeight: 600,
    backgroundColor: "#000000", title: "VFX All-in-One", show: false,
    // v108: our own title bar. The page's top bar is the drag area; Windows draws its minimize / maximize / close buttons over it (Window Controls Overlay)
    titleBarStyle: "hidden", titleBarOverlay: { color: "#000000", symbolColor: "#d6b370", height: 40 },
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: false, spellcheck: false }
  });
  if (s.maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  win.on("close", (e) => {
    // v104: the page asks to save unsaved work first. It answers vfx:close-ok (close), vfx:close-cancel (stay).
    // If the page never installed its handler or does not answer within 3 s, the window closes as before.
    if (!allowClose && pageHandlesClose) {
      e.preventDefault();
      if (closeAsked) return;
      closeAsked = true; let acked = false;
      const onAck = () => { acked = true; };
      ipcMain.once("vfx:close-ack", onAck);
      win.webContents.send("vfx:close-request");
      setTimeout(() => { ipcMain.removeListener("vfx:close-ack", onAck); if (!acked && win && !win.isDestroyed()) { allowClose = true; win.close(); } }, 3000);
      return;
    }
    const st = readSettings(); st.maximized = win.isMaximized(); if (!st.maximized) st.bounds = win.getBounds(); writeSettings(st);
  });
  win.on("page-title-updated", (e) => e.preventDefault());
  win.webContents.on("did-start-loading", () => { pageHandlesClose = false; closeAsked = false; });
  win.webContents.on("render-process-gone", () => { pageHandlesClose = false; closeAsked = false; });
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

ipcMain.on("vfx:close-handler", () => { pageHandlesClose = true; });
ipcMain.on("vfx:close-ok", () => { allowClose = true; closeAsked = false; if (win && !win.isDestroyed()) win.close(); });
ipcMain.on("vfx:close-cancel", () => { closeAsked = false; });

// Project files (.json): Save writes again to the same path without a dialog; Save as (path null) asks where.
ipcMain.handle("vfx:saveProject", (e, filename, text, filePath) => {
  const job = saving.then(async () => {
    let target = filePath && path.isAbsolute(filePath) && /\.json$/i.test(filePath) && fs.existsSync(path.dirname(filePath)) ? filePath : null;
    if (!target) {
      const s = readSettings(), dir = s.lastDir && fs.existsSync(s.lastDir) ? s.lastDir : app.getPath("documents");
      const r = await dialog.showSaveDialog(win, { title: "Enregistrer le projet", defaultPath: path.join(dir, filename), filters: [{ name: "Projet VFX All-in-One", extensions: ["json"] }] });
      if (r.canceled || !r.filePath) return { path: null };
      target = r.filePath; s.lastDir = path.dirname(target); writeSettings(s);
    }
    const tmp = target + ".tmp"; fs.writeFileSync(tmp, text, "utf8"); fs.renameSync(tmp, target);   // never a half-written project
    return { path: target };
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
