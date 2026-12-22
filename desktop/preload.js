// Gives the page the same "downloads" capability it has inside claude.ai, backed by a native Save dialog.
const { contextBridge, ipcRenderer, webUtils } = require("electron");
const downloads = {
  async save({ filename, data }) {
    const buf = data instanceof Blob ? new Uint8Array(await data.arrayBuffer())
      : typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
    const r = await ipcRenderer.invoke("vfx:save", String(filename || "export.bin"), buf);
    if (r && r.error) { const e = new Error(r.error); e.code = r.code; throw e; }
    return r;
  }
};
contextBridge.exposeInMainWorld("claude", {
  use: (cap) => cap === "downloads" ? Promise.resolve(downloads) : Promise.reject(Object.assign(new Error("unavailable"), { code: "unavailable" }))
});
contextBridge.exposeInMainWorld("vfxDesktop", {
  version: ipcRenderer.sendSync("vfx:version"),
  customTitleBar: true,   // v108: the page draws the title bar (see main.js titleBarOverlay)
  // v104: project files keep their path, so Ctrl+S saves again without a dialog; closing asks to save unsaved work
  saveProject: ({ filename, text, path }) => ipcRenderer.invoke("vfx:saveProject", String(filename || "project.json"), String(text || ""), path ? String(path) : null),
  pathOf: (file) => { try { return webUtils.getPathForFile(file) || null; } catch (e) { return null; } },
  onCloseRequest: (fn) => { ipcRenderer.on("vfx:close-request", () => { ipcRenderer.send("vfx:close-ack"); fn(); }); ipcRenderer.send("vfx:close-handler"); },
  closeOk: () => ipcRenderer.send("vfx:close-ok"),
  closeCancel: () => ipcRenderer.send("vfx:close-cancel")
});
