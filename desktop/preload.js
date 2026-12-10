// Gives the page the same "downloads" capability it has inside claude.ai, backed by a native Save dialog.
const { contextBridge, ipcRenderer } = require("electron");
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
contextBridge.exposeInMainWorld("vfxDesktop", { version: ipcRenderer.sendSync("vfx:version") });
