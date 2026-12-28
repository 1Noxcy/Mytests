/* fx-unreal.js — Unreal export profiles, export extras + zip, automatic import sheet (.txt + .json).
   Owner: unreal agent (round 4). Loaded before the main script; the main Export dialog calls
   AF.exportUI.mount(modal, ctx) once it is built and ux.finish(pngBlob, opts) -> { name, blob } on Export.

   Extension points (for the pack / motionvec modules and the manager):
   - AF.exportExtras.push({ id, label, tip, when?(ctx) -> bool, on?(ctx) -> bool,
                            files: async ctx -> [{ name, blob | data (Uint8Array | string), ue?: { kind } }] })
       rendered as checkboxes in the Export dialog; more than one file in total => one .zip.
       ue.kind of a PNG: "color" | "gray" | "packed" | "mv" | "normal" -> its own texture settings in the import sheet.
       ctx: { name, base, fileName(suffix), cell, quality, cols, rows, frames, fps, loop, isImg, P, png, exportAt(cell, q), profile, kind }
   - AF.unreal.sections.push(ctx -> null | { id, title, lines: [string], json?: any })
       adds a block to the import sheet. A section whose id matches a built-in one ("channels", "motionvec", "material")
       replaces it. ctx = the extras ctx + { files: [{ name, kind, width, height }], pack, mv }.
   - AF.unreal.zip(files) -> Blob (store-only zip), AF.unreal.detect() -> { kind, profile, why }.
   - AF.unreal.meshFiles({ base, o, mesh, wantObj, wantGlb }) -> [{ name, data }] (mesh export: <base>_unreal.json). */
(() => {
  "use strict";
  const AF = window.AF = window.AF || {};
  AF.exportExtras = AF.exportExtras || [];
  const STORE = "atelier-unreal-v1";

  /* ---------------- zip (store only), shared ---------------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  async function bytesOf(f) {
    if (f.data instanceof Uint8Array) return f.data;
    if (typeof f.data === "string") return new TextEncoder().encode(f.data);
    if (f.data instanceof ArrayBuffer) return new Uint8Array(f.data);
    if (f.blob) return new Uint8Array(await f.blob.arrayBuffer());
    return new Uint8Array(0);
  }
  function zipBytes(files) {   // files: [{ name, data: Uint8Array }]
    const enc = new TextEncoder(), now = new Date(), parts = [], cen = [];
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = f.data, crc = crc32(data), lh = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      cen.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    }
    const cs = cen.reduce((s, a) => s + a.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  async function zip(files) { const out = []; for (const f of files) out.push({ name: f.name, data: await bytesOf(f) }); return zipBytes(out); }
  const pngSize = u8 => u8.length > 24 && u8[0] === 137 && u8[1] === 80 ? { width: new DataView(u8.buffer, u8.byteOffset).getUint32(16), height: new DataView(u8.buffer, u8.byteOffset).getUint32(20) } : null;

  /* ---------------- Unreal texture settings per content kind ----------------
     Names as shown in the UE5 Texture editor (Details panel). Enum names for Python / C++ in parentheses. */
  const TEX = {
    color:  { label: "color",               comp: "Default (DXT1/5, BC1/3 on DX11)", enumC: "TC_Default", srgb: true,  sampler: "Color",
              note: "Unreal picks BC1 when the alpha is fully opaque, BC3 (DXT5) when it has alpha." },
    gray:   { label: "grayscale mask",      comp: "Grayscale (G8/16, RGB8 sRGB)", enumC: "TC_Grayscale", srgb: false, sampler: "Linear Grayscale",
              note: "Single-channel mask: Grayscale keeps the full precision (the label text varies per UE version). Masks (no sRGB) also works if you want to keep the alpha." },
    packed: { label: "packed RGBA mask",    comp: "Masks (no sRGB)", enumC: "TC_Masks", srgb: false, sampler: "Masks",
              note: "Each channel is a separate linear mask: never sRGB, never Default." },
    mv:     { label: "motion vectors",      comp: "VectorDisplacementmap (RGBA8)", enumC: "TC_VectorDisplacementmap", srgb: false, sampler: "Linear Color (to verify)",
              note: "Uncompressed RGBA8 keeps the vectors exact (block compression makes them wobble). Masks (no sRGB) is the cheaper option." },
    normal: { label: "normal map",          comp: "Normalmap (DXT5, BC5 on DX11)", enumC: "TC_Normalmap", srgb: false, sampler: "Normal",
              note: "Exported with DirectX green (Y−) unless you picked OpenGL in the Output: then tick Flip Green Channel." }
  };
  const SHARED = { group: "Effects", enumG: "TEXTUREGROUP_Effects", mips: "From Texture Group", enumM: "TMGS_FromTextureGroup" };

  /* ---------------- profiles ---------------- */
  const BUILTIN = [
    { id: "ue-subuv", name: "UE Niagara SubUV (color)", kind: "color", pattern: "T_{name}_{cols}x{rows}", cell: null, quality: null, maxSheet: 0, extras: [], sheet: true, neverStream: true,
      tip: "Color (or color + alpha) flipbook for a Niagara sprite with Sub UV Animation. sRGB on, Default compression." },
    { id: "ue-packed", name: "UE Packed mask (RGBA linear)", kind: "packed", pattern: "T_{name}_M", cell: null, quality: null, maxSheet: 0, extras: ["pack"], sheet: true, neverStream: true,
      tip: "One mask per channel (R, G, B, A). sRGB off, Masks compression. The import sheet lists what each channel holds." },
    { id: "ue-gray", name: "UE Grayscale mask", kind: "gray", pattern: "T_{name}_M", cell: null, quality: null, maxSheet: 0, extras: [], sheet: true, neverStream: true,
      tip: "A single grayscale mask that you color inside the material. sRGB off, Grayscale compression." },
    { id: "ue-mv", name: "UE Motion-vector flipbook", kind: "auto", pattern: "T_{name}_{cols}x{rows}", cell: null, quality: null, maxSheet: 0, extras: ["motion", "mv"], sheet: true, neverStream: true,
      tip: "The flipbook plus its motion-vector sheet (T_<Name>_MV), for smooth playback with few frames." },
    { id: "ue-mobile", name: "Mobile (1024 max)", kind: "auto", pattern: "T_{name}_{cols}x{rows}", cell: null, quality: 2, maxSheet: 1024, extras: [], sheet: true, neverStream: false,
      tip: "Whole sheet at most 1024 px, Maximum Texture Size 1024. For mobile and low-end budgets." }
  ];
  const readStore = () => { try { const d = JSON.parse(localStorage.getItem(STORE) || "{}"); return d && typeof d === "object" ? d : {}; } catch (e) { return {}; } };
  const writeStore = d => { try { localStorage.setItem(STORE, JSON.stringify(d)); return true; } catch (e) { return false; } };
  const userProfiles = () => { const d = readStore(); return Array.isArray(d.profiles) ? d.profiles.filter(p => p && p.id && p.name) : []; };
  const allProfiles = () => BUILTIN.concat(userProfiles());
  const profileById = id => allProfiles().find(p => p.id === id) || null;
  function saveProfile(p) { const d = readStore(), list = userProfiles().filter(q => q.id !== p.id); list.push(p); d.profiles = list; d.last = p.id; return writeStore(d); }
  function deleteProfile(id) { const d = readStore(); d.profiles = userProfiles().filter(q => q.id !== id); if (d.last === id) delete d.last; return writeStore(d); }
  const setLast = id => { const d = readStore(); d.last = id; writeStore(d); };

  /* ---------------- graph inspection ---------------- */
  const safe = f => { try { return f(); } catch (e) { return null; } };
  const liveInfo = i => i && i.packed !== false && i.active !== false && i.enabled !== false ? i : null;   // {packed:false} / {active:false} = feature not used by this graph
  const packInfo = () => safe(() => AF.pack && typeof AF.pack.info === "function" ? liveInfo(AF.pack.info()) : null);
  const mvInfo = () => safe(() => AF.motionvec && typeof AF.motionvec.info === "function" ? (i => i && i.generated !== false ? liveInfo(i) : null)(AF.motionvec.info()) : null);
  const live = i => !!i && i.active !== false;
  const P = () => AF.app && AF.app.P;
  const outNode = () => { const a = AF.app, p = P(); if (a && a.outputNode) return a.outputNode(); return p && p.nodes ? p.nodes.find(n => n.type === "output") : null; };   // the output shown (a graph can have several)
  const alphaMode = () => { const o = outNode(); return (o && o.p && o.p.alphaMode) || "color"; };
  function detect() {
    const p = P() || {}, img = p.output === "image";
    if (live(mvInfo())) return { kind: "mv", profile: "ue-mv", why: "the graph makes motion vectors" };
    if (live(packInfo())) return { kind: "packed", profile: "ue-packed", why: "the graph packs masks into channels" };
    const am = alphaMode();
    if (am === "gray") return { kind: "gray", profile: "ue-gray", why: "the Output is in Grayscale (mask) mode" };
    if (am === "normal") return { kind: "normal", profile: "ue-subuv", why: "the Output is a normal map" };
    return { kind: "color", profile: "ue-subuv", why: img ? "a color texture" : "a color flipbook" };
  }
  // content kind of the main PNG for a profile
  const mainKind = prof => { if (prof && prof.kind && prof.kind !== "auto") return prof.kind; if (live(packInfo())) return "packed"; const am = alphaMode(); return am === "gray" ? "gray" : am === "normal" ? "normal" : "color"; };
  // does a profile already fit what the graph makes? (no suggestion pill then)
  function fits(prof, d) {
    const k = prof.kind || "auto", mv = (prof.extras || []).some(s => /mv|motion/i.test(s));
    if (d.kind === "mv") return mv;
    if (d.kind === "packed") return k === "packed" || k === "auto";
    if (d.kind === "gray") return k === "gray" || k === "auto";
    return (k === "color" || k === "auto") && !mv;
  }

  /* ---------------- naming ---------------- */
  const clean = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const baseName = () => clean((P() || {}).name || "Flipbook").slice(0, 32) || "Flipbook";
  function resolveName(pattern, g) {
    let s = String(pattern || "T_{name}");
    if (g.isImg) s = s.replace(/_?\{cols\}x\{rows\}/g, "").replace(/_?\{frames\}/g, "");
    s = s.replace(/\{name\}/g, baseName()).replace(/\{cols\}/g, g.cols).replace(/\{rows\}/g, g.rows).replace(/\{frames\}/g, g.frames).replace(/\{size\}/g, g.cell || "");
    return s.replace(/[^A-Za-z0-9_\-]+/g, "_").replace(/__+/g, "_").replace(/^_|_$/g, "").slice(0, 80) || "T_" + baseName();
  }

  /* ---------------- import sheet ---------------- */
  const SECTIONS = [];   // user sections (pack / motionvec / manager)
  const f2 = x => (Math.round(x * 100) / 100).toString();
  function texBlock(f, maxSize, neverStream) {
    const t = TEX[f.kind] || TEX.color;
    return {
      json: { file: f.name, content: f.kind, width: f.width, height: f.height, compressionSettings: t.comp, compressionEnum: t.enumC, sRGB: t.srgb,
              lodGroup: SHARED.group, lodGroupEnum: SHARED.enumG, mipGenSettings: SHARED.mips, mipGenEnum: SHARED.enumM, neverStream: !!neverStream,
              maximumTextureSize: maxSize || 0, samplerType: t.sampler },
      lines: [
        `${f.name}${f.width ? ` (${f.width} x ${f.height})` : ""} - ${t.label}`,
        `  Compression Settings : ${t.comp}`,
        `  sRGB                 : ${t.srgb ? "on" : "off"}`,
        `  Sampler Type (in the material): ${t.sampler}`,
        `  Note: ${t.note}`
      ]
    };
  }
  const sharedLines = (maxSize, neverStream) => [
    `All textures above:`,
    `  Texture Group        : ${SHARED.group}`,
    `  Mip Gen Settings     : ${SHARED.mips} (Effects = simple average). If frames bleed into each other far away, try NoMipmaps.`,
    `  Never Stream         : ${neverStream ? "on (suggested: a flipbook is small and should not show blurry mips while it streams in)" : "off (let it stream on low-memory devices)"}`,
    `  Maximum Texture Size : ${maxSize ? maxSize : "0 (keep the file size)"}`];
  function builtinSections(c) {
    const S = [], prof = c.profile || {}, n = c.frames, dur = c.fps > 0 ? n / c.fps : 0, kind = c.kind;
    S.push({ id: "texture", title: "TEXTURE SETTINGS (Texture editor > Details)", lines: [].concat(...c.files.filter(f => /\.png$/i.test(f.name)).map(f => texBlock(f, prof.maxSheet || 0, prof.neverStream !== false).lines), sharedLines(prof.maxSheet || 0, prof.neverStream !== false)),
             json: c.files.filter(f => /\.png$/i.test(f.name)).map(f => texBlock(f, prof.maxSheet || 0, prof.neverStream !== false).json) });
    const vary = !c.isImg && !!(AF.app && AF.app.P && AF.app.P.vary);
    if (vary) {   // Variations mode: every cell is a different version, not an animation frame
      S.push({ id: "flipbook", title: "VARIATIONS SHEET", lines: [
        `Grid: ${c.cols} columns x ${c.rows} rows = ${n} variations (not an animation), read left to right, then top to bottom.`,
        `Each particle picks one cell at random and keeps it.`],
        json: { columns: c.cols, rows: c.rows, variations: n, animation: false } });
      S.push({ id: "niagara", title: "NIAGARA (one random variation per particle)", lines: [
        `Sprite Renderer > Sub UV > Sub Image Size: X = ${c.cols}, Y = ${c.rows}`,
        `Sprite Renderer > Sub UV > Sub UV Blending Enabled: off (cells are not frames)`,
        `Particle Update > Sub UV Animation: SubUV Animation Mode = Random, Random Change Interval = 0 (keeps the same cell for the whole life; names to verify on your UE version).`,
        ...subUvLines(c, false),
        `Simpler alternative: Particle Spawn > Set "Particles.SubImageIndex" = Random Range Integer 0..${n - 1}, and no Sub UV Animation module.`,
        `Material: Particle SubUV node, Blend unticked.`],
        json: { spriteRenderer: { subImageSize: { x: c.cols, y: c.rows }, subUVBlendingEnabled: false },
                subUVAnimation: { module: "Sub UV Animation", subUVAnimationMode: "Random", randomChangeInterval: 0, useStartFrame: true, startFrame: 0, useEndFrame: true, endFrame: n - 1, defineSubUVSetupManually: "Manual", manualSubImageSize: { x: c.cols, y: c.rows }, isSubUVBlendingEnabledOnRenderer: false, toVerify: true },
                alternative: { parameter: "Particles.SubImageIndex", value: `random int 0..${n - 1}`, at: "Particle Spawn" } } });
    }
    if (!c.isImg && !vary) {
      S.push({ id: "flipbook", title: "FLIPBOOK", lines: [
        `Grid: ${c.cols} columns x ${c.rows} rows = ${n} frames, read left to right, then top to bottom (frame 0 = top-left).`,
        `Made at ${c.fps} fps: one cycle lasts ${f2(dur)} s. ${c.loop ? "It loops: the last frame joins the first one." : "One-shot: plays once, start to end."}`],
        json: { columns: c.cols, rows: c.rows, frames: n, order: "left-to-right, top-to-bottom", fps: c.fps, durationSeconds: +dur.toFixed(4), loop: !!c.loop } });
      const blend = !(live(c.mv) || c.files.some(f => f.kind === "mv"));
      S.push({ id: "niagara", title: "NIAGARA (sprite emitter)", lines: [
        `Sprite Renderer > Sub UV > Sub Image Size: X = ${c.cols}, Y = ${c.rows}   (X = columns, Y = rows; it is a frame count, not pixels)`,
        `Sprite Renderer > Sub UV > Sub UV Blending Enabled: ${blend ? "on (smoother playback; also tick Blend on the Particle SubUV node)" : "see the motion-vector section"}`,
        `Particle Update > Sub UV Animation:`,
        `  SubUV Animation Mode: Linear (plays the frames once over the particle's life)`,
        ...subUvLines(c, blend),
        `  Particle Lifetime for the speed you see here: ${f2(dur)} s (Initialize Particle > Lifetime)`,
        c.loop ? `  Long-lived looping particle: SubUV Animation Mode = Infinite Loop at ${c.fps} frames per second (mode and input names to verify on your UE version).` : `  One-shot: keep Linear; a shorter Lifetime plays it faster.`,
        `Mesh renderer instead of sprites: Mesh Renderer > Sub UV > Sub Image Size has the same meaning (to verify).`],
        json: { spriteRenderer: { subImageSize: { x: c.cols, y: c.rows }, subUVBlendingEnabled: blend },
                subUVAnimation: { module: "Sub UV Animation", group: "Particle Update", subUVAnimationMode: "Linear", useStartFrame: true, startFrame: 0, useEndFrame: true, endFrame: n - 1,
                                  defineSubUVSetupManually: "Manual", manualSubImageSize: { x: c.cols, y: c.rows }, isSubUVBlendingEnabledOnRenderer: blend,
                                  loopAlternative: c.loop ? { subUVAnimationMode: "Infinite Loop", framesPerSecond: c.fps, toVerify: true } : null },
                particleLifetimeSeconds: +dur.toFixed(4) } });
    }
    const add = alphaMode() === "black", t = TEX[kind] || TEX.color;
    const pkMat = kind === "packed" ? safe(() => AF.pack && AF.pack.materialRecipe ? AF.pack.materialRecipe({ isImg: c.isImg, base: c.name, texName: (c.files.find(f => f.kind === "packed") || {}).name }) : null) : null;
    const mat = pkMat ? pkMat : c.isImg && kind === "gray" && AF.erosion && AF.erosion.on() ? AF.erosion.recipe(c.name) : kind === "packed" || kind === "gray" ? [
        `Material: Surface, Blend Mode ${add ? "Additive" : "Translucent"}, Shading Model Unlit, tick Usage > Used with Niagara Sprites.`,
        `${c.isImg ? "Texture Sample" : "Particle SubUV"} node: Texture = ${c.name}, Sampler Type = ${t.sampler}${c.isImg ? "" : ", Blend ticked"}.`,
        `Color: Particle Color.RGB x your tint (Vector Parameter) -> Emissive Color.`,
        `Erosion: Dynamic Parameter (Param1 = erosion 0..1) -> mask: SmoothStep(Param1, Param1 + 0.1, mask) -> x Particle Color.A -> Opacity.`,
        `In Niagara add the Dynamic Material Parameters module and drive Param1 with a curve over Normalized Age.`
      ] : [
        `Material: Surface, Blend Mode ${add ? "Additive" : "Translucent"}, Shading Model Unlit, tick Usage > Used with Niagara Sprites.`,
        c.isImg ? `Texture Sample node: Texture = ${c.name}, Sampler Type = ${t.sampler}.` : `Particle SubUV node: Texture = ${c.name}, Sampler Type = ${t.sampler}, Blend ticked (matches Sub UV Blending Enabled). It reads Sub Image Size from the emitter.`,
        `RGB x Particle Color.RGB -> Emissive Color.${add ? "" : "  A x Particle Color.A -> Opacity."}`,
        `Optional erosion: Dynamic Parameter (Param1) -> SmoothStep(Param1, Param1 + 0.1, alpha) before Opacity; drive it from Dynamic Material Parameters in Niagara.`,
        c.isImg ? null : `Without Niagara (mesh, UI): Flipbook material function with Number of Rows = ${c.rows}, Number of Columns = ${c.cols}, Animation Phase = Frac(Time x ${f2(c.fps / Math.max(1, n))}) (input names to verify).`
      ].filter(Boolean);
    S.push({ id: "material", title: "MATERIAL (quick recipe)", lines: mat, json: { blendMode: add ? "Additive" : "Translucent", shadingModel: "Unlit", node: c.isImg ? "Texture Sample" : "Particle SubUV", samplerType: t.sampler, steps: mat } });
    const pk = c.pack;
    if (live(pk)) {
      const ch = normChannels(pk);
      S.push({ id: "channels", title: "CHANNELS", lines: ch.length ? ch.map(x => `${x.ch}: ${x.label}`) : ["Packed texture (channel list not given by the pack module)."], json: ch });
    }
    if (live(c.mv) || kind === "mv" || c.files.some(f => f.kind === "mv")) {
      const m = c.mv || {};
      S.push({ id: "motionvec", title: "MOTION VECTORS", lines: Array.isArray(m.lines) && m.lines.length ? m.lines : Array.isArray(m.materialRecipe) && m.materialRecipe.length ? [`Motion-vector sheet: ${(c.files.find(f => f.kind === "mv") || {}).name || "(not exported: tick the motion-vector extra)"}.`, "With motion vectors, use the Custom node below instead of the Particle SubUV node above, and leave Sub UV Blending off.", ...m.materialRecipe] : [
        `Motion-vector sheet: ${(c.files.find(f => f.kind === "mv") || {}).name || "(not exported: tick the motion-vector extra)"}.`,
        `Material setup: provided by the motion-vector module (it adds its own lines through AF.unreal.sections).`],
        json: m.json || m });
    }
    return S;
  }
  function normChannels(pk) {
    const src = pk.channels || pk, out = [];
    if (Array.isArray(src)) src.forEach((x, i) => out.push({ ch: String(x.ch || x.channel || "RGBA"[i] || i), label: String(x.label || x.desc || x.source || x.name || x) }));
    else ["R", "G", "B", "A"].forEach(k => { const v = src[k] != null ? src[k] : src[k.toLowerCase()]; if (v != null) out.push({ ch: k, label: typeof v === "string" ? v : String(v.label || v.desc || v.source || v.name || JSON.stringify(v)) }); });
    return out;
  }
  function buildSheet(c) {
    const own = SECTIONS.map(fn => safe(() => fn(c))).filter(s => s && s.title);
    const ids = new Set(own.map(s => s.id).filter(Boolean));
    const secs = builtinSections(c).filter(s => !ids.has(s.id)).concat(own);
    const hdr = [`${c.name} - Unreal import sheet (VFX All-in-One, profile "${(c.profile || {}).name || "-"}")`,
      `Files: ${c.files.map(f => f.name).join(", ")}`,
      `Import: drag the PNG file(s) into the Content Browser, open each texture and set what is listed below. "(to verify)" = check the name on your UE version.`];
    const txt = hdr.concat(...secs.map(s => ["", s.title].concat(s.lines.map(l => "  " + l)))).join("\r\n") + "\r\n";
    const json = { generator: "VFX All-in-One", sheetVersion: 1, name: c.name, profile: (c.profile || {}).name || null, isTexture: !!c.isImg, files: c.files.map(f => ({ name: f.name, content: f.kind || null, width: f.width || null, height: f.height || null })) };
    secs.forEach(s => { json[s.id || s.title] = s.json != null ? s.json : s.lines; });
    return { txt, json: JSON.stringify(json, null, 2) };
  }
  /* v120: seen in UE 5.8.4: End Frame is 63 until Use End Frame is ticked, and the Automatic setup stays on frame 0 when its Sprite Renderer field is empty */
  const subUvLines = (c, blend) => [`  Tick Use Start Frame, Start Frame: 0`, `  Tick Use End Frame, End Frame: ${c.frames - 1}   (it stays at 63 otherwise)`,
    `  Define SubUV Setup Manually: Manual, Manual SubImage Size: ${c.cols}, ${c.rows}, Is SubUV Blending Enabled On Renderer: ${blend ? "ticked" : "unticked"}`, `  (in Automatic mode with an empty Sprite Renderer field, the particle stays on the first image)`];
  function niagaraText(g) {
    const n = g.frames, dur = g.fps > 0 ? n / g.fps : 0;
    const man = b => [`Use Start Frame: on, Start Frame: 0`, `Use End Frame: on, End Frame: ${n - 1} (63 by default)`, `Define SubUV Setup Manually: Manual, Manual SubImage Size: ${g.cols}, ${g.rows}`, `Is SubUV Blending Enabled On Renderer: ${b ? "on" : "off"}`];
    if (g.isImg) return `Texture (not a flipbook): no Sub UV settings needed.`;
    if (AF.app && AF.app.P && AF.app.P.vary) return [`Sub Image Size: X ${g.cols}, Y ${g.rows}`, `Sub UV Blending Enabled: off`, `Sub UV Animation > SubUV Animation Mode: Random (Random Change Interval 0)`, ...man(false), `or Particles.SubImageIndex = random int 0..${n - 1} at spawn`].join("\n");
    return [`Sub Image Size: X ${g.cols}, Y ${g.rows}`, `Sub UV Blending Enabled: on`, `Sub UV Animation > SubUV Animation Mode: Linear`, ...man(true), `Particle Lifetime: ${f2(dur)} s (${n} frames at ${g.fps} fps${g.loop ? ", loops" : ""})`].join("\n");
  }

  /* ---------------- mesh export: machine-readable hints ---------------- */
  function meshFiles(a) {
    const o = a.o || {}, m = a.mesh || {}, tris = m.indices ? m.indices.length / 3 : 0, verts = m.positions ? m.positions.length / 3 : 0;
    const j = { generator: "VFX All-in-One", sheetVersion: 1, asset: a.base, type: "Static Mesh", files: a.files || [a.wantGlb && a.base + ".glb", a.wantObj && a.base + ".obj"].filter(Boolean),
      triangles: tris, vertices: verts, units: "centimeters (glTF: meters, converted by Unreal)", scale: +o.scale || 1, front: o.front === "x" ? "+X" : "+Y",
      objUpAxis: a.wantObj ? (o.up === "z" ? "Z" : "Y") : null, normals: !!o.normals, uvs: !!o.uvs, uv2: !!(o.uv2 && m.uv2 && m.uv2.length), vertexColors: !!(o.colors && m.colors && m.colors.length),
      materialSlot: "M_" + String(a.base).replace(/^SM_/, ""),
      importSuggestions: { importUniformScale: 1, keepFileNormals: true, generateLightmapUVs: false, collision: "none (VFX mesh)", nanite: false,
        notes: ["Option names differ between the legacy FBX dialog and Interchange (to verify per UE version).", "Translucent VFX materials cannot use Nanite: keep Build Nanite off.", "Lightmap UVs and collision are not needed for Niagara meshes."] } };
    return [{ name: a.base + "_unreal.json", data: new TextEncoder().encode(JSON.stringify(j, null, 2)) }];
  }

  /* ---------------- dialog UI ---------------- */
  const STYLE = `
.fxu-top { display: grid; gap: 6px; }
.fxu-pr { display: flex; gap: 6px; align-items: center; min-width: 0; }
.fxu-pr select { flex: 1; min-width: 0; }
.fxu-pr .btn.icon { width: 28px; height: 28px; flex: none; font-size: 15px; }
.fxu-sug { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding-left: 98px; min-height: 22px; }
.fxu-pill { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 3px 11px; font: inherit; font-size: 11.5px; font-weight: 700; cursor: pointer;
  color: var(--accent); background: var(--accent-soft); border: 1px solid var(--accent-line); transition: background .15s, transform .15s; }
.fxu-pill:hover { background: color-mix(in srgb, var(--accent) 26%, transparent); }
.fxu-pill:active { transform: translateY(1px); }
.fxu-ok { font-size: 11.5px; font-weight: 700; color: var(--mint); }
.fxu-x { display: flex; flex-wrap: wrap; gap: 8px 16px; padding-left: 98px; }
.fxu-res { padding-left: 98px; margin: -4px 0 0; }
.fxu-res code { font-family: var(--mono); font-size: 11px; color: var(--fg); }
.fxu-act { display: flex; flex-wrap: wrap; gap: 8px; padding-left: 98px; }
.fxu-act .btn { padding: 5px 11px; font-size: 12px; }
.fxu-save { display: flex; gap: 6px; padding-left: 98px; }
.fxu-save input { flex: 1; min-width: 0; }
@media (max-width: 520px) { .fxu-sug, .fxu-x, .fxu-res, .fxu-act, .fxu-save { padding-left: 0; } }`;
  function css() { if (document.getElementById("fxu-css")) return; const s = document.createElement("style"); s.id = "fxu-css"; s.textContent = STYLE; document.head.appendChild(s); }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const toast = m => { try { AF.app.toast(m); } catch (e) {} };
  async function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) {}
    try { const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok; } catch (e) { return false; }
  }

  function mount(m, host) {
    css();
    const box = m.querySelector(".box"), sz = m.querySelector("#exSize"), qq = m.querySelector("#exQ"), info = m.querySelector("#exInfo"), go = m.querySelector("#exGo");
    if (!box || !sz || !qq || !go) return null;
    const p = P() || {};
    const g = { cols: host.cols || 1, rows: host.rows || 1, frames: host.frames || 1, isImg: !!host.isImg, fps: p.fps || 30, loop: p.mode === "loop", get cell() { return +sz.value; } };
    const st = { prof: null }, ttl = box.querySelector(":scope > b"), ttl0 = ttl ? ttl.textContent : "";
    const d = detect(), store = readStore();
    st.prof = profileById(store.last) || profileById(d.profile) || BUILTIN[0];

    const top = document.createElement("div"); top.className = "fxu-top";
    top.innerHTML = `<div class="row wide" data-tip="Export profile: size, smoothing, file name, extras and import sheet prepared in advance. Pick one and press Export. Your own profiles are saved in this browser."><label for="fxuProf">Profile</label>
      <div class="fxu-pr"><select id="fxuProf"></select><button class="btn icon" id="fxuDel" type="button" aria-label="Delete this profile" data-tip="Delete this saved profile (built-in profiles cannot be deleted).">×</button></div></div>
      <div class="fxu-sug" id="fxuSug"></div>`;
    box.insertBefore(top, box.children[1]);
    const mid = document.createElement("div"); mid.style.cssText = "display:grid;gap:8px";
    mid.innerHTML = `<div class="row wide" data-tip="File name. Unreal convention: T_ prefix for textures. Tokens: {name} project name, {cols} {rows} grid, {frames} frame count, {size} frame size. e.g. T_{name}_{cols}x{rows}."><label for="fxuName">File name</label><input type="text" id="fxuName" spellcheck="false" autocomplete="off"></div>
      <p class="hint fxu-res" id="fxuRes"></p>
      <div class="fxu-x" id="fxuX"></div>
      <div class="fxu-act"><button class="btn" type="button" id="fxuCopy" data-tip="Copies Sub Image Size, Sub UV Animation mode, start / end frame and particle lifetime, ready to type into Niagara.">Copy Niagara values</button>
        <button class="btn" type="button" id="fxuSave" data-tip="Save the current size, smoothing, file name, extras and import sheet choice as your own profile.">Save as profile…</button></div>
      <div class="fxu-save" id="fxuSaveRow" hidden><input type="text" id="fxuPName" maxlength="40" placeholder="Profile name, e.g. My smoke 2K" aria-label="Profile name"><button class="btn primary" type="button" id="fxuSaveOk">Save</button><button class="btn" type="button" id="fxuSaveNo">Cancel</button></div>`;
    box.insertBefore(mid, info || go.parentElement);
    const q = s => m.querySelector(s), sel = q("#fxuProf"), name = q("#fxuName"), res = q("#fxuRes"), xs = q("#fxuX"), sug = q("#fxuSug");

    const extraCtx = () => ({ name: resolveName(name.value, g), base: baseName(), fileName: sfx => "T_" + baseName() + (sfx ? "_" + sfx : ""), cell: +sz.value, quality: +qq.value,
      cols: g.cols, rows: g.rows, frames: g.frames, fps: g.fps, loop: g.loop, isImg: g.isImg, P: P(), exportAt: host.exportAt, profile: st.prof, kind: mainKind(st.prof) });
    const extras = () => AF.exportExtras.filter(x => x && x.id && typeof x.files === "function" && (!x.when || safe(() => x.when(extraCtx())) !== false));
    function fillProfiles() {
      const us = userProfiles();
      sel.innerHTML = `<optgroup label="Built-in">${BUILTIN.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</optgroup>` + (us.length ? `<optgroup label="My profiles">${us.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</optgroup>` : "");
      sel.value = st.prof.id;
    }
    function renderExtras(checked) {
      const list = extras();
      xs.innerHTML = `<label class="check" data-tip="Adds ${esc("<name>")}_Unreal.txt (for you) and ${esc("<name>")}_unreal.json (for scripts): texture settings, Niagara Sub UV values and a material recipe. Plus ${esc("<name>")}_import_unreal.py: run it in Unreal (Execute Python Script) to import every PNG with the right settings."><input type="checkbox" data-x="__sheet"> Unreal import sheet</label>` +
        list.map(x => `<label class="check" data-tip="${esc(x.tip || x.label)}"><input type="checkbox" data-x="${esc(x.id)}"> ${esc(x.label || x.id)}</label>`).join("");
      xs.querySelector('[data-x="__sheet"]').checked = checked.sheet;
      list.forEach(x => { const cb = xs.querySelector(`[data-x="${CSS.escape(x.id)}"]`); if (cb) cb.checked = checked.ids(x); });
      xs.querySelectorAll("input").forEach(cb => cb.addEventListener("change", upd));
    }
    const chosen = () => [...xs.querySelectorAll("input[data-x]")].filter(c => c.checked && c.dataset.x !== "__sheet").map(c => c.dataset.x);
    const sheetOn = () => { const c = xs.querySelector('[data-x="__sheet"]'); return !!(c && c.checked); };
    function apply(prof, keepName) {
      st.prof = prof; sel.value = prof.id;
      const opts = [...sz.options].map(o => +o.value);
      let cell = null;
      if (prof.maxSheet) cell = opts.filter(c => Math.max(g.cols, g.rows) * c <= prof.maxSheet).pop() || opts[0];
      else if (prof.cell && opts.includes(prof.cell)) cell = prof.cell;
      if (cell != null && +sz.value !== cell) { sz.value = cell; sz.dispatchEvent(new Event("change")); }
      if (prof.quality && [...qq.options].some(o => +o.value === prof.quality)) qq.value = prof.quality;
      if (!keepName) name.value = prof.pattern || "T_{name}";
      const pats = (prof.extras || []).map(s => String(s).toLowerCase());
      renderExtras({ sheet: prof.sheet !== false, ids: x => prof.user ? pats.includes(x.id.toLowerCase()) : pats.some(s => x.id.toLowerCase().includes(s)) || (!!x.on && safe(() => x.on(extraCtx())) === true) });
      q("#fxuDel").hidden = !prof.user;
      upd();
    }
    function upd() {
      const n = resolveName(name.value, g), xn = chosen().length, files = 1 + xn + (sheetOn() ? 2 : 0);
      res.innerHTML = `Saved as <code>${esc(n)}${files > 1 ? ".zip" : ".png"}</code>` + (files > 1 ? ` · ${files} files inside (${["PNG", xn ? xn + " extra" + (xn > 1 ? "s" : "") : "", sheetOn() ? "import sheet .txt + .json" : ""].filter(Boolean).join(", ")})` : "");
      if (!go.disabled) go.textContent = files > 1 ? "Export .zip" : "Export PNG";
      if (ttl) ttl.textContent = ttl0.replace(/\(PNG\)/, files > 1 ? "(.zip)" : "(PNG)");
      const dd = detect(), sp = profileById(dd.profile);
      sug.innerHTML = sp && sp.id !== st.prof.id && !fits(st.prof, dd) ? `<button type="button" class="fxu-pill" id="fxuPill" data-tip="Suggested because ${esc(dd.why)}. Click to apply this profile.">✦ Suggested: ${esc(sp.name)}</button>`
        : `<span class="fxu-ok" data-tip="This profile fits what your graph makes (${esc(dd.why)}).">✓ Fits your graph</span>`;
      const pill = q("#fxuPill"); if (pill) pill.onclick = () => { apply(sp); setLast(sp.id); };
    }
    fillProfiles(); apply(st.prof);
    sel.onchange = () => { const pr = profileById(sel.value); if (pr) { apply(pr); setLast(pr.id); } };
    name.addEventListener("input", upd);
    q("#fxuDel").onclick = () => { if (!st.prof.user) return; deleteProfile(st.prof.id); toast("Profile deleted: " + st.prof.name); st.prof = profileById(detect().profile) || BUILTIN[0]; fillProfiles(); apply(st.prof); };
    q("#fxuCopy").onclick = async () => { const ok = await copyText(niagaraText(g)); toast(ok ? "Niagara values copied" : "Copy failed: your browser blocked the clipboard"); };
    const row = q("#fxuSaveRow"), pn = q("#fxuPName");
    q("#fxuSave").onclick = () => { row.hidden = false; pn.value = st.prof.user ? st.prof.name : ""; pn.focus(); };
    q("#fxuSaveNo").onclick = () => { row.hidden = true; };
    const doSave = () => {
      const nm = pn.value.trim().slice(0, 40); if (!nm) { pn.focus(); return; }
      const ex = userProfiles().find(p => p.name.toLowerCase() === nm.toLowerCase());
      const pr = { id: ex ? ex.id : "u-" + Date.now().toString(36), name: nm, user: true, kind: st.prof.kind || "auto", pattern: name.value.trim() || "T_{name}", cell: +sz.value, quality: +qq.value,
        maxSheet: st.prof.maxSheet || 0, extras: chosen(), sheet: sheetOn(), neverStream: st.prof.neverStream !== false, tip: "Your profile." };
      const ok = saveProfile(pr); st.prof = pr; fillProfiles(); apply(pr, true); row.hidden = true;
      toast(ok ? "Profile saved: " + nm : "Could not save the profile (browser storage is blocked)");
    };
    q("#fxuSaveOk").onclick = doSave;
    pn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); doSave(); } if (e.key === "Escape") { e.stopPropagation(); row.hidden = true; } });

    return {
      get profile() { return st.prof; },
      async finish(png, o) {
        o = o || {};
        const ctx = Object.assign(extraCtx(), { cell: o.cell || +sz.value, quality: o.quality || +qq.value, png });
        const sfx = safe(() => AF.app.outputSuffix()) || "", nm = sfx ? ctx.name + "_" + sfx : ctx.name, kind = ctx.kind, files = [{ name: nm + ".png", blob: png, kind }];
        const ids = chosen(), list = extras().filter(x => ids.includes(x.id));
        for (const x of list) {
          if (o.job && o.job.abort) throw new Error("cancelled");
          const r = await x.files(ctx);
          (Array.isArray(r) ? r : []).forEach(f => { if (!f || !f.name) return; let fn = f.name, k = 2; while (files.some(g => g.name === fn)) fn = f.name.replace(/(\.[^.]*)?$/, m => "_" + k++ + m); f = Object.assign({}, f, { name: fn }); files.push(Object.assign({}, f, { kind: f.ue && f.ue.kind || (/\.png$/i.test(f.name) ? kind : null) })); });
        }
        if (sheetOn()) {
          const meta = [];
          for (const f of files) { const b = /\.png$/i.test(f.name) ? await bytesOf(f) : null, s = b && pngSize(b); meta.push({ name: f.name, kind: f.kind, width: s ? s.width : null, height: s ? s.height : null }); }
          const sh = buildSheet(Object.assign({}, ctx, { files: meta, pack: packInfo(), mv: mvInfo() }));
          files.push({ name: ctx.name + "_Unreal.txt", data: sh.txt }, { name: ctx.name + "_unreal.json", data: sh.json }, { name: ctx.name + "_import_unreal.py", data: pyScript(meta, ctx) });
        }
        setLast(st.prof.id);
        const out = files.length > 1 ? { name: ctx.name + ".zip", blob: await zip(files) } : { name: nm + ".png", blob: png };
        AF.unreal._last = { name: out.name, files: files.map(f => f.name), blob: out.blob };
        return out;
      }
    };
  }

  /* Editor Python script: imports every PNG of the zip and applies its texture settings (compression, sRGB, Effects group, clamp for ramps) */
  function pyScript(meta, ctx) {
    const pf = meta.find(f => f.kind === "packed" && /\.png$/i.test(f.name));
    const matPy = pf && ctx ? safe(() => AF.pack && AF.pack.materialPy ? AF.pack.materialPy({ isImg: ctx.isImg, base: ctx.name, texName: pf.name }) : []) || [] : [];
    const PYC = { color: "TC_DEFAULT", gray: "TC_GRAYSCALE", packed: "TC_MASKS", mv: "TC_VECTOR_DISPLACEMENTMAP", normal: "TC_NORMALMAP" };
    const rows = meta.filter(f => /\.png$/i.test(f.name)).map(f => { const k = TEX[f.kind] ? f.kind : "color", t = TEX[k];
      return `    (${JSON.stringify(f.name)}, "${PYC[k]}", ${t.srgb ? "True" : "False"}, ${/_Ramp\.png$/i.test(f.name) ? "True" : "False"}),`; });
    return [
      "# VFX All-in-One - Unreal import script (Editor Python).",
      "# 1. Unzip this folder.  2. In Unreal: Edit > Plugins > enable \"Python Editor Script Plugin\" (restart once).",
      "# 3. Tools > Execute Python Script... (or File > Execute Python Script) and pick this file.",
      "# It imports the PNGs next to this file into DEST and sets their texture settings (and, for a packed mask, builds its material). Names of the Python API to verify on your UE version.",
      "import os",
      "import unreal",
      "",
      "DEST = \"/Game/VFX/Textures\"   # change the Content Browser folder here",
      "HERE = os.path.dirname(os.path.abspath(__file__)) if \"__file__\" in globals() else r\"C:/path/to/the/unzipped/folder\"",
      "",
      "# file, compression, sRGB, clamp (ramps)",
      "FILES = [", ...rows, "]",
      "",
      "IMPORTED = {}   # file name -> imported texture",
      "tasks = []",
      "for name, comp, srgb, clamp in FILES:",
      "    t = unreal.AssetImportTask()",
      "    t.set_editor_property(\"filename\", os.path.join(HERE, name))",
      "    t.set_editor_property(\"destination_path\", DEST)",
      "    t.set_editor_property(\"automated\", True)",
      "    t.set_editor_property(\"replace_existing\", True)",
      "    t.set_editor_property(\"save\", False)",
      "    tasks.append(t)",
      "unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks(tasks)",
      "",
      "for (name, comp, srgb, clamp), t in zip(FILES, tasks):",
      "    for path in t.get_editor_property(\"imported_object_paths\"):",
      "        tex = unreal.EditorAssetLibrary.load_asset(path)",
      "        if not isinstance(tex, unreal.Texture2D):",
      "            continue",
      "        tex.set_editor_property(\"compression_settings\", getattr(unreal.TextureCompressionSettings, comp))",
      "        tex.set_editor_property(\"srgb\", srgb)",
      "        tex.set_editor_property(\"lod_group\", unreal.TextureGroup.TEXTUREGROUP_EFFECTS)",
      "        if clamp:",
      "            tex.set_editor_property(\"address_x\", unreal.TextureAddress.TA_CLAMP)",
      "            tex.set_editor_property(\"address_y\", unreal.TextureAddress.TA_CLAMP)",
      "        unreal.EditorAssetLibrary.save_asset(path)",
      "        IMPORTED[name] = tex",
      "        unreal.log(\"VFX All-in-One: imported \" + path)",
      ...(matPy.length ? matPy : basicMaterialPy(meta, ctx)),
      ""].join("\r\n");
  }

  /* v108: material for a color flipbook / texture or a grayscale mask (packed masks have their own in fx-pack).
     Particle SubUV (flipbook) or Texture Sample (texture) x Particle Color -> Emissive, alpha -> Opacity, then MI_<name>.
     Layout: Particle Color above the texture for Emissive, a second Particle Color below for Opacity, so no wire crosses. */
  function basicMaterialPy(meta, ctx) {
    if (!ctx) return [];
    const main = meta.find(f => /\.png$/i.test(f.name)); if (!main) return [];
    const kind = main.kind || "color"; if (kind !== "color" && kind !== "gray") return [];   // normal map / motion vectors: textures only
    if (ctx.isImg && kind === "gray" && AF.erosion && AF.erosion.on()) return AF.erosion.materialPy("M_" + (String(ctx.name || "FX").replace(/^T_/, "") || "FX"), main.name);   // v143: Erosion of the preview is on
    const q = JSON.stringify, add = alphaMode() === "black", flip = !ctx.isImg, gray = kind === "gray";
    const mn = "M_" + (String(ctx.name || "FX").replace(/^T_/, "") || "FX");
    return ["", "# ---------------- Material (VFX All-in-One v108) ----------------",
      `# ${flip ? "Particle SubUV (Blend on)" : "Texture Sample"} x Particle Color -> Emissive Color${add ? " (Additive: black = transparent), Particle Color.A -> Opacity" : ", alpha x Particle Color.A -> Opacity"}, then a Material Instance.`,
      "# Change MAT_DEST to put the material elsewhere. Set BUILD_MATERIAL = False to only import the textures.",
      "BUILD_MATERIAL = True",
      "MAT_DEST = DEST",
      ...spriteMaterialVars({ name: mn, file: main.name, flip, add, gray }),
      "",
      ...spriteMaterialDef(),
      "",
      "if BUILD_MATERIAL:",
      "    build_material()"];
  }
  const spriteMaterialVars = o => [`MAT_NAME = ${JSON.stringify(o.name)}`, `MAIN_FILE = ${JSON.stringify(o.file)}`, `FLIPBOOK = ${o.flip ? "True" : "False"}`, `ADDITIVE = ${o.add ? "True" : "False"}`,
    `GRAY = ${o.gray ? "True" : "False"}   # grayscale mask: the mask is the shape, Particle Color gives the color`,
    `FADE = ${o.fade || 0}   # Depth Fade in cm: the sprite melts where it touches the ground or a wall (0 = no Depth Fade)`];
  /* v120: every wire is checked. connect_material_expressions returns False without any message when a pin name is unknown, which gave a material
     that did not compile, or compiled and stayed black. A failed wire is now tried again, then written in the Output Log and counted in PROBLEMS. */
  function wiringDef() {
    return [
      "PROBLEMS = []   # wires and files that failed: the end of the Output Log tells it",
      "def problem(text):",
      "    PROBLEMS.append(text)",
      "    unreal.log_warning(\"VFX All-in-One: \" + text)",
      "def wiring(mel, mat_name):",
      "    # returns link(from, output, to, input) and pin(from, output, material property), both checked",
      "    def attempt(connect, expr, out):",
      "        if connect(out):",
      "            return True",
      "        try:",
      "            mel.get_material_expression_output_names(expr)   # a new node can have outputs without a name until they are asked for",
      "        except Exception:",
      "            pass",
      "        return bool(connect(out) or (out == \"RGB\" and connect(\"\")))   # the first output is the color",
      "    def link(a, ao, b, bi):",
      "        if not attempt(lambda o: mel.connect_material_expressions(a, o, b, bi), a, ao):",
      "            problem(mat_name + \": wire not made, \" + type(a).__name__ + \" \" + ao + \" -> \" + type(b).__name__ + \" \" + bi)",
      "    def pin(a, ao, prop):",
      "        if not attempt(lambda o: mel.connect_material_property(a, o, prop), a, ao):",
      "            problem(mat_name + \": material pin not wired, \" + str(prop))",
      "    return link, pin",
      ""];
  }
  /* v111: def build_material(), shared with the Effect workspace (several materials in one script) */
  function spriteMaterialDef() {
    return [
      ...wiringDef(),
      "def build_material():",
      "    tex = IMPORTED.get(MAIN_FILE)",
      "    if tex is None:",
      "        problem(MAIN_FILE + \" was not imported, no material made.\")",
      "        return",
      "    mel = unreal.MaterialEditingLibrary",
      "    tools = unreal.AssetToolsHelpers.get_asset_tools()",
      "    path = MAT_DEST + \"/\" + MAT_NAME",
      "    if unreal.EditorAssetLibrary.does_asset_exist(path):",
      "        mat = unreal.EditorAssetLibrary.load_asset(path)",
      "        mel.delete_all_material_expressions(mat)",
      "    else:",
      "        mat = tools.create_asset(MAT_NAME, MAT_DEST, unreal.Material, unreal.MaterialFactoryNew())",
      "    mat.set_editor_property(\"blend_mode\", unreal.BlendMode.BLEND_ADDITIVE if ADDITIVE else unreal.BlendMode.BLEND_TRANSLUCENT)",
      "    mat.set_editor_property(\"shading_model\", unreal.MaterialShadingModel.MSM_UNLIT)",
      "    mat.set_editor_property(\"used_with_niagara_sprites\", True)",
      "    def node(cls, x, y):",
      "        return mel.create_material_expression(mat, cls, x, y)",
      "    def note(expr, text):   # the explanation is written on the node (Desc): the size of a comment box cannot be set from Python",
      "        try:",
      "            expr.set_editor_property(\"desc\", text)",
      "        except Exception:",
      "            pass",
      "    link, pin = wiring(mel, MAT_NAME)",
      "",
      "    # texture (one sample)",
      "    if FLIPBOOK:",
      "        ts = node(unreal.MaterialExpressionParticleSubUV, -1300, 0)",
      "        ts.set_editor_property(\"blend\", True)",
      "    else:",
      "        ts = node(unreal.MaterialExpressionTextureSample, -1300, 0)",
      "    ts.set_editor_property(\"texture\", tex)",
      "    ts.set_editor_property(\"sampler_type\", unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_GRAYSCALE if GRAY else unreal.MaterialSamplerType.SAMPLERTYPE_COLOR)",
      "    shape = \"R\" if GRAY else \"RGB\"",
      "",
      "    # Emissive Color = EmissiveStrength x (Particle Color.RGB x texture)",
      "    strength = node(unreal.MaterialExpressionScalarParameter, -1000, -380)",
      "    strength.set_editor_property(\"parameter_name\", \"EmissiveStrength\")",
      "    strength.set_editor_property(\"default_value\", 1.0)",
      "    pc = node(unreal.MaterialExpressionParticleColor, -1300, -220)",
      "    m1 = node(unreal.MaterialExpressionMultiply, -1000, -150)",
      "    link(pc, \"RGB\", m1, \"A\")",
      "    link(ts, shape, m1, \"B\")",
      "    m2 = node(unreal.MaterialExpressionMultiply, -700, -250)",
      "    link(strength, \"\", m2, \"A\")",
      "    link(m1, \"\", m2, \"B\")",
      "    note(m2, \"Emissive Color\")",
      "    pin(m2, \"\", unreal.MaterialProperty.MP_EMISSIVE_COLOR)",
      "",
      "    # Opacity = texture alpha (or the mask) x Particle Color.A. Additive too: without it the fades of Scale Color do nothing",
      "    pca = node(unreal.MaterialExpressionParticleColor, -1300, 300)",
      "    if ADDITIVE and GRAY:",
      "        op, oo = pca, \"A\"",
      "    else:",
      "        op, oo = node(unreal.MaterialExpressionMultiply, -700, 200), \"\"",
      "        link(ts, \"R\" if GRAY else \"A\", op, \"A\")",
      "        link(pca, \"A\", op, \"B\")",
      "        note(op, \"Opacity\")",
      "    if FADE > 0:",
      "        fd = node(unreal.MaterialExpressionScalarParameter, -700, 420)",
      "        fd.set_editor_property(\"parameter_name\", \"DepthFadeDistance\")",
      "        fd.set_editor_property(\"default_value\", FADE)",
      "        df = node(unreal.MaterialExpressionDepthFade, -400, 220)",
      "        df.set_editor_property(\"fade_distance_default\", FADE)",
      "        link(op, oo, df, \"\")   # first input = Opacity",
      "        link(fd, \"\", df, \"FadeDistance\")",
      "        note(df, \"Soft contact with the ground and the walls\")",
      "        op, oo = df, \"\"",
      "    pin(op, oo, unreal.MaterialProperty.MP_OPACITY)",
      "",
      "    mel.recompile_material(mat)",
      "    unreal.EditorAssetLibrary.save_asset(path)",
      "    unreal.log(\"VFX All-in-One: material \" + path)",
      "    mi_name = \"MI_\" + MAT_NAME[2:]",
      "    mi_path = MAT_DEST + \"/\" + mi_name",
      "    if unreal.EditorAssetLibrary.does_asset_exist(mi_path):",
      "        mi = unreal.EditorAssetLibrary.load_asset(mi_path)",
      "    else:",
      "        mi = tools.create_asset(mi_name, MAT_DEST, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())",
      "    mel.set_material_instance_parent(mi, mat)",
      "    unreal.EditorAssetLibrary.save_asset(mi_path)",
      "    unreal.log(\"VFX All-in-One: material instance \" + mi_path + \" (use it in the Sprite Renderer of your emitter)\")"];
  }

  /* v108: the simplified Export. Two ways only:
     - "unreal": PNG(s) + <name>_import_unreal.py (imports, sets the texture settings, builds M_ and MI_) + <name>_Unreal.txt (what to type in Niagara), in a .zip
     - "file":   the PNG alone (a .zip of PNGs when the graph gives several: other outputs, motion vectors, seed variations)
     The profile is picked from the graph (detect), the useful extras switch on by themselves. host: { isImg, cols, rows, frames, exportAt } */
  function patternFor(g) { const d = detect(), prof = profileById(d.profile) || BUILTIN[0]; return { prof, kind: mainKind(prof), name: resolveName(prof.pattern, g), why: d.why }; }
  async function exportSimple(mode, png, o) {
    o = o || {};
    const p = P() || {}, g = { cols: o.cols || 1, rows: o.rows || 1, frames: o.frames || 1, isImg: !!o.isImg, cell: o.cell };
    const pf = patternFor(g), nm0 = o.name ? resolveName(o.name, g) : pf.name;
    const ctx = { name: nm0, base: baseName(), fileName: sfx => "T_" + baseName() + (sfx ? "_" + sfx : ""), cell: o.cell, quality: o.quality,
      cols: g.cols, rows: g.rows, frames: g.frames, fps: p.fps || 30, loop: p.mode === "loop", isImg: g.isImg, P: p, exportAt: o.exportAt, profile: pf.prof, kind: pf.kind, png };
    const sfx = safe(() => AF.app.outputSuffix()) || "", nm = sfx ? ctx.name + "_" + sfx : ctx.name, files = [{ name: nm + ".png", blob: png, kind: pf.kind }];
    const pats = (pf.prof.extras || []).map(s => String(s).toLowerCase());
    const auto = x => x.id === "seeds" ? !!o.seeds : x.id === "pack-notes" || x.id === "ramp" ? false   // the import sheet already says what each channel holds
      : (!!x.on && safe(() => x.on(ctx)) === true) || pats.some(s => x.id.toLowerCase().includes(s));
    const list = AF.exportExtras.filter(x => x && x.id && typeof x.files === "function" && (!x.when || safe(() => x.when(ctx)) !== false) && auto(x));
    for (const x of list) {
      if (o.job && o.job.abort) throw new Error("cancelled");
      const r = await x.files(ctx);
      (Array.isArray(r) ? r : []).forEach(f => { if (!f || !f.name) return; if (mode === "file" && !/\.png$/i.test(f.name)) return;
        let fn = f.name, k = 2; while (files.some(q => q.name === fn)) fn = f.name.replace(/(\.[^.]*)?$/, m => "_" + k++ + m);
        files.push(Object.assign({}, f, { name: fn, kind: f.ue && f.ue.kind || (/\.png$/i.test(f.name) ? pf.kind : null) })); });
    }
    if (mode === "unreal") {
      const meta = [];
      for (const f of files) { const b = /\.png$/i.test(f.name) ? await bytesOf(f) : null, s = b && pngSize(b); meta.push({ name: f.name, kind: f.kind, width: s ? s.width : null, height: s ? s.height : null }); }
      const sh = buildSheet(Object.assign({}, ctx, { files: meta, pack: packInfo(), mv: mvInfo() }));
      files.push({ name: ctx.name + "_import_unreal.py", data: pyScript(meta, ctx) }, { name: ctx.name + "_Unreal.txt", data: sh.txt });
    }
    const out = files.length > 1 ? { name: ctx.name + ".zip", blob: await zip(files) } : { name: nm + ".png", blob: png };
    AF.unreal._last = { name: out.name, files: files.map(f => f.name), blob: out.blob, mode };
    return out;
  }

  AF.exportUI = { mount, exportSimple, patternFor };
  AF.unreal = { sections: SECTIONS, zip, detect, profiles: allProfiles, builtin: BUILTIN, saveProfile, deleteProfile, buildSheet, niagaraText, meshFiles, TEX, pyScript, basicMaterialPy, spriteMaterialVars, spriteMaterialDef, wiringDef, resolveName, exportSimple, patternFor, _last: null };
})();
