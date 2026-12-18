/* VFX All-in-One · mesh-fbx.js — binary FBX 7.4 writer for the mesh export (v98).
 * AF.fbx.build(d, base) -> Uint8Array, d = the prepared mesh of mesh-view.js (prepareMesh(m, o, "fbx")):
 *   { nv, pos (cm, Y-up right-handed, like the .glb but in cm), nrm?, uv? (origin bottom-left, FBX standard), uv2?, col?, idx }
 * The file says Y-up, front +Z, X right, 1 unit = 1 cm (UnitScaleFactor 1), the usual Maya-style FBX: Unreal and Blender convert it
 * to their own axes on import, the same way as the .glb (Unreal = (x, z, y) of the file).
 * One mesh, one material slot (M_<name>). Positions are welded into control points (same place = one point), normals and UVs
 * are stored per polygon corner, so UV seams and hard edges stay exact. Checked by tests/fbx-check.py (ufbx and Blender read it). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const enc = new TextEncoder();

  /* ---------- binary FBX writer ---------- */
  class W {
    constructor() { this.buf = new Uint8Array(1 << 16); this.n = 0; this.dv = new DataView(this.buf.buffer); }
    need(k) { if (this.n + k <= this.buf.length) return; let s = this.buf.length; while (s < this.n + k) s *= 2; const b = new Uint8Array(s); b.set(this.buf.subarray(0, this.n)); this.buf = b; this.dv = new DataView(b.buffer); }
    u8(v) { this.need(1); this.buf[this.n++] = v; }
    u32(v) { this.need(4); this.dv.setUint32(this.n, v >>> 0, true); this.n += 4; }
    i32(v) { this.need(4); this.dv.setInt32(this.n, v, true); this.n += 4; }
    i64(v) { this.need(8); this.dv.setBigInt64(this.n, BigInt(v), true); this.n += 8; }
    f64(v) { this.need(8); this.dv.setFloat64(this.n, v, true); this.n += 8; }
    bytes(b) { this.need(b.length); this.buf.set(b, this.n); this.n += b.length; }
    put32(at, v) { this.dv.setUint32(at, v >>> 0, true); }
    out() { return this.buf.slice(0, this.n); }
  }
  /* properties: ["I", 5], ["L", id], ["D", 1.5], ["S", "text"], ["C", true], ["R", Uint8Array], ["d", Float64Array|array], ["i", Int32Array|array] */
  function writeProp(w, [t, v]) {
    w.u8(t.charCodeAt(0));
    if (t === "I") w.i32(v); else if (t === "L") w.i64(v); else if (t === "D") w.f64(v); else if (t === "C") w.u8(v ? 1 : 0);
    else if (t === "S" || t === "R") { const b = t === "S" ? (v instanceof Uint8Array ? v : enc.encode(v)) : v; w.u32(b.length); w.bytes(b); }
    else if (t === "d" || t === "i") {
      const n = v.length, sz = t === "d" ? 8 : 4; w.u32(n); w.u32(0); w.u32(n * sz);
      for (let k = 0; k < n; k++) t === "d" ? w.f64(v[k]) : w.i32(v[k]);
    } else throw new Error("FBX: unknown property type " + t);
  }
  const SENTINEL = new Uint8Array(13);
  function writeNode(w, node) {
    const [name, props, kids] = node, start = w.n;
    w.u32(0); w.u32(props.length); w.u32(0); const nb = enc.encode(name); w.u8(nb.length); w.bytes(nb);
    const p0 = w.n; props.forEach(p => writeProp(w, p)); w.put32(start + 8, w.n - p0);
    if (kids && kids.length) { kids.forEach(k => writeNode(w, k)); w.bytes(SENTINEL); }
    else if (!props.length) w.bytes(SENTINEL);
    w.put32(start, w.n);
  }
  const N = (name, props, kids) => [name, props || [], kids || []];
  const P = (name, type, type2, flags, ...vals) => N("P", [["S", name], ["S", type], ["S", type2], ["S", flags], ...vals]);
  const cls = (name, c) => { const a = enc.encode(name), b = enc.encode(c), o = new Uint8Array(a.length + 2 + b.length); o.set(a); o[a.length] = 0; o[a.length + 1] = 1; o.set(b, a.length + 2); return o; };   // "Name\x00\x01Class"

  function build(d, base) {
    if (!d.idx.length) throw new Error("FBX: the mesh has no triangles.");
    // control points: one per position
    const pmap = new Map(), pid = new Int32Array(d.nv), cp = [];
    const key = i => Math.round(d.pos[i * 3] * 1e4) + "," + Math.round(d.pos[i * 3 + 1] * 1e4) + "," + Math.round(d.pos[i * 3 + 2] * 1e4);
    for (let i = 0; i < d.nv; i++) { const k = key(i); let q = pmap.get(k); if (q === undefined) { q = cp.length / 3; pmap.set(k, q); cp.push(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]); } pid[i] = q; }
    const tris = []; for (let t = 0; t + 2 < d.idx.length; t += 3) { const a = d.idx[t], b = d.idx[t + 1], c = d.idx[t + 2]; if (pid[a] !== pid[b] && pid[b] !== pid[c] && pid[a] !== pid[c]) tris.push(a, b, c); }
    if (!tris.length) throw new Error("FBX: every triangle is flat.");
    const pvi = new Int32Array(tris.length); for (let k = 0; k < tris.length; k++) pvi[k] = k % 3 === 2 ? ~pid[tris[k]] : pid[tris[k]];   // last corner of a polygon: -(index + 1)
    // indexed per-corner layers (UV, color): unique values + an index per corner
    const indexed = (arr, n) => { const m = new Map(), vals = [], ix = new Int32Array(tris.length);
      for (let k = 0; k < tris.length; k++) { const i = tris[k]; let s = ""; for (let j = 0; j < n; j++) s += Math.round(arr[i * n + j] * 1e6) + ","; let r = m.get(s); if (r === undefined) { r = vals.length / n; m.set(s, r); for (let j = 0; j < n; j++) vals.push(arr[i * n + j]); } ix[k] = r; }
      return { vals: Float64Array.from(vals), ix }; };
    const geoKids = [N("Properties70"), N("GeometryVersion", [["I", 124]]), N("Vertices", [["d", Float64Array.from(cp)]]), N("PolygonVertexIndex", [["i", pvi]])];
    const layer0 = [N("Version", [["I", 100]])], layer1 = [N("Version", [["I", 100]])];
    if (d.nrm) {
      const nr = new Float64Array(tris.length * 3); for (let k = 0; k < tris.length; k++) for (let j = 0; j < 3; j++) nr[k * 3 + j] = d.nrm[tris[k] * 3 + j];
      geoKids.push(N("LayerElementNormal", [["I", 0]], [N("Version", [["I", 102]]), N("Name", [["S", ""]]), N("MappingInformationType", [["S", "ByPolygonVertex"]]), N("ReferenceInformationType", [["S", "Direct"]]), N("Normals", [["d", nr]])]));
      layer0.push(N("LayerElement", [], [N("Type", [["S", "LayerElementNormal"]]), N("TypedIndex", [["I", 0]])]));
    }
    [[d.uv, "UVMap", 0, layer0], [d.uv2, "UVMap2", 1, layer1]].forEach(([a, nm, li, L]) => {
      if (!a) return; const u = indexed(a, 2);
      geoKids.push(N("LayerElementUV", [["I", li]], [N("Version", [["I", 101]]), N("Name", [["S", nm]]), N("MappingInformationType", [["S", "ByPolygonVertex"]]), N("ReferenceInformationType", [["S", "IndexToDirect"]]), N("UV", [["d", u.vals]]), N("UVIndex", [["i", u.ix]])]));
      L.push(N("LayerElement", [], [N("Type", [["S", "LayerElementUV"]]), N("TypedIndex", [["I", li]])]));
    });
    if (d.col) {
      const c = indexed(d.col, 4);
      geoKids.push(N("LayerElementColor", [["I", 0]], [N("Version", [["I", 101]]), N("Name", [["S", "Col"]]), N("MappingInformationType", [["S", "ByPolygonVertex"]]), N("ReferenceInformationType", [["S", "IndexToDirect"]]), N("Colors", [["d", c.vals]]), N("ColorIndex", [["i", c.ix]])]));
      layer0.push(N("LayerElement", [], [N("Type", [["S", "LayerElementColor"]]), N("TypedIndex", [["I", 0]])]));
    }
    geoKids.push(N("LayerElementMaterial", [["I", 0]], [N("Version", [["I", 101]]), N("Name", [["S", ""]]), N("MappingInformationType", [["S", "AllSame"]]), N("ReferenceInformationType", [["S", "IndexToDirect"]]), N("Materials", [["i", [0]]])]));
    layer0.push(N("LayerElement", [], [N("Type", [["S", "LayerElementMaterial"]]), N("TypedIndex", [["I", 0]])]));
    geoKids.push(N("Layer", [["I", 0]], layer0)); if (d.uv2) geoKids.push(N("Layer", [["I", 1]], layer1));

    const GEO = 1000001, MOD = 1000002, MAT = 1000003, mat = "M_" + String(base).replace(/^SM_/, "");
    const now = new Date(), pad = (v, k) => String(v).padStart(k || 2, "0");
    const stamp = N("CreationTimeStamp", [], [N("Version", [["I", 1000]]), N("Year", [["I", now.getFullYear()]]), N("Month", [["I", now.getMonth() + 1]]), N("Day", [["I", now.getDate()]]),
      N("Hour", [["I", now.getHours()]]), N("Minute", [["I", now.getMinutes()]]), N("Second", [["I", now.getSeconds()]]), N("Millisecond", [["I", 0]])]);
    const I = (k, v) => P(k, "int", "Integer", "", ["I", v]), Dd = (k, v) => P(k, "double", "Number", "", ["D", v]);
    const doc = [
      N("FBXHeaderExtension", [], [N("FBXHeaderVersion", [["I", 1003]]), N("FBXVersion", [["I", 7400]]), N("EncryptionType", [["I", 0]]), stamp, N("Creator", [["S", "VFX All-in-One"]])]),
      N("FileId", [["R", new Uint8Array([0x28, 0xb3, 0x2a, 0xeb, 0xb6, 0x24, 0xcc, 0xc2, 0xbf, 0xc8, 0xb0, 0x2a, 0xa9, 0x2b, 0xfc, 0xf1])]]),
      N("CreationTime", [["S", `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}:000`]]),
      N("Creator", [["S", "VFX All-in-One"]]),
      N("GlobalSettings", [], [N("Version", [["I", 1000]]), N("Properties70", [], [
        I("UpAxis", 1), I("UpAxisSign", 1), I("FrontAxis", 2), I("FrontAxisSign", 1), I("CoordAxis", 0), I("CoordAxisSign", 1), I("OriginalUpAxis", 1), I("OriginalUpAxisSign", 1),
        Dd("UnitScaleFactor", 1), Dd("OriginalUnitScaleFactor", 1), P("AmbientColor", "ColorRGB", "Color", "", ["D", 0], ["D", 0], ["D", 0]), P("DefaultCamera", "KString", "", "", ["S", "Producer Perspective"]),
        P("TimeMode", "enum", "", "", ["I", 6]), P("TimeSpanStart", "KTime", "Time", "", ["L", 0]), P("TimeSpanStop", "KTime", "Time", "", ["L", 46186158000]), Dd("CustomFrameRate", -1)])]),
      N("Documents", [], [N("Count", [["I", 1]]), N("Document", [["L", 1000000], ["S", ""], ["S", "Scene"]], [N("Properties70"), N("RootNode", [["L", 0]])])]),
      N("References"),
      N("Definitions", [], [N("Version", [["I", 100]]), N("Count", [["I", 4]]),
        N("ObjectType", [["S", "GlobalSettings"]], [N("Count", [["I", 1]])]), N("ObjectType", [["S", "Model"]], [N("Count", [["I", 1]])]),
        N("ObjectType", [["S", "Geometry"]], [N("Count", [["I", 1]])]), N("ObjectType", [["S", "Material"]], [N("Count", [["I", 1]])])]),
      N("Objects", [], [
        N("Geometry", [["L", GEO], ["S", cls(base, "Geometry")], ["S", "Mesh"]], geoKids),
        N("Model", [["L", MOD], ["S", cls(base, "Model")], ["S", "Mesh"]], [N("Version", [["I", 232]]), N("Properties70", [], [I("DefaultAttributeIndex", 0)]), N("Shading", [["C", true]]), N("Culling", [["S", "CullingOff"]])]),
        N("Material", [["L", MAT], ["S", cls(mat, "Material")], ["S", ""]], [N("Version", [["I", 102]]), N("ShadingModel", [["S", "phong"]]), N("MultiLayer", [["I", 0]]),
          N("Properties70", [], [P("DiffuseColor", "Color", "", "A", ["D", 0.8], ["D", 0.8], ["D", 0.8]), P("Diffuse", "Vector3D", "Vector", "", ["D", 0.8], ["D", 0.8], ["D", 0.8])])])]),
      N("Connections", [], [N("C", [["S", "OO"], ["L", GEO], ["L", MOD]]), N("C", [["S", "OO"], ["L", MOD], ["L", 0]]), N("C", [["S", "OO"], ["L", MAT], ["L", MOD]])]),
      N("Takes", [], [N("Current", [["S", ""]])])];
    const w = new W();
    w.bytes(enc.encode("Kaydara FBX Binary  ")); w.bytes(new Uint8Array([0, 0x1a, 0])); w.u32(7400);
    doc.forEach(n => writeNode(w, n));
    w.bytes(SENTINEL);
    // footer (as written by the FBX SDK and Blender)
    w.bytes(new Uint8Array([0xfa, 0xbc, 0xab, 0x09, 0xd0, 0xc8, 0xd4, 0x66, 0xb1, 0x76, 0xfb, 0x83, 0x1c, 0xf7, 0x26, 0x7e]));
    w.bytes(new Uint8Array(4));
    let padn = ((w.n + 15) & ~15) - w.n; if (padn === 0) padn = 16; w.bytes(new Uint8Array(padn));
    w.u32(7400); w.bytes(new Uint8Array(120));
    w.bytes(new Uint8Array([0xf8, 0x5a, 0x8c, 0x6a, 0xde, 0xf5, 0xd9, 0x7e, 0xec, 0xe9, 0x0c, 0xe3, 0x75, 0x8f, 0x29, 0x0b]));
    return { data: w.out(), points: cp.length / 3, tris: tris.length / 3 };
  }
  AF.fbx = { build };
})();
