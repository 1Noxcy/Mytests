// Sets the icon and the Windows version info of the .exe without wine (pure JS, via resedit).
const path = require("path"), fs = require("fs");
module.exports = async function (context) {
  if (context.electronPlatformName !== "win32") return;
  const ResEdit = await import("resedit");
  const pngToIco = (await import("png-to-ico")).default;
  const pkg = context.packager.appInfo;
  const exe = path.join(context.appOutDir, pkg.productFilename + ".exe");
  const exeData = ResEdit.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exeData);
  const ico = await pngToIco(path.join(__dirname, "build", "icon.png"));
  fs.mkdirSync(path.join(__dirname, "build"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "build", "icon.ico"), ico);
  const iconFile = ResEdit.Data.IconFile.from(ico);
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, iconFile.icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  const v = pkg.version.split(".").map(Number); while (v.length < 4) v.push(0);
  vi.setFileVersion(...v); vi.setProductVersion(...v);
  const strings = { FileDescription: "VFX All-in-One", ProductName: "VFX All-in-One", InternalName: "VFX All-in-One", OriginalFilename: "VFX All-in-One.exe", CompanyName: "Julien", LegalCopyright: "© 2026 Julien" };
  for (const t of vi.getAllLanguagesForStringValues()) vi.setStringValues(t, strings);
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exeData);
  fs.writeFileSync(exe, Buffer.from(exeData.generate()));
  console.log("  • icon + version info set on", path.basename(exe));
};
