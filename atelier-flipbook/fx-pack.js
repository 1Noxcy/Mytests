/* VFX All-in-One · fx-pack.js — Channel packing (RGBA), like VFX artists do for Unreal.
 * Owner: pack (round 4). One texture holds four grayscale masks (R, G, B, A): fewer texture samples, less memory.
 * - Node "Channel Pack (RGBA)": four float inputs -> one RGBA pin (type "c4") for the Output's "Packed RGBA" input.
 * - AF.pack.tail(expr, edge): GLSL tail used by genSource (straight, linear RGBA, no premultiply, no ramp).
 * - Main preview channel buttons RGB / R / G / B / A (each channel as grayscale, raw RGB kept where A = 0).
 * - AF.pack.info(): is the Output a packed mask, which channel holds what, Unreal import settings (for the unreal agent).
 * - AF.exportExtras entry: optional "_channels.txt" import notes in the export .zip. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const CH = ["R", "G", "B", "A"];
  const PIN_C4 = "#e4dcff";
  AF.pinColors = Object.assign(AF.pinColors || {}, { c4: PIN_C4 });

  /* ---------- what each channel is for in the Unreal material (v107) ----------
     auto = guessed from the channel name (old projects keep working: no u* key = auto). */
  const ROLES = { opacity: "Opacity", emissive: "Emissive", erosion: "Erosion", distortion: "Distortion", other: "Other" };
  const ROLE_OPTS = [["auto", "Auto (from the name)"], ["opacity", "Opacity"], ["emissive", "Emissive"], ["erosion", "Erosion"], ["distortion", "Distortion"], ["other", "Other (not wired)"]];
  const ROLE_RX = [["erosion", /erosion|erode|dissolve/i], ["distortion", /distort|refract|heat|warp/i], ["emissive", /emissi|glow|hot|core|bright/i], ["opacity", /opacit|alpha|shape|silhouette|cutout/i]];
  const guessRole = name => { const r = ROLE_RX.find(([, rx]) => rx.test(name || "")); return r ? r[0] : "other"; };
  const tipUse = c => `What the ${c} channel does in the Unreal material made by the export script: Opacity (cut-out of the sprite), Emissive (where it glows, x Particle Color), Erosion (dissolve driven by Dynamic Parameter Param1 in Niagara), Distortion (refraction of what is behind). Auto guesses it from the name (Shape = Opacity, Hot core = Emissive…). Display and export only: the texture itself does not change.`;

  /* ---------- node ---------- */
  const tipName = c => `Optional name of what the ${c} channel holds (for example ${({ R: "Shape", G: "Erosion", B: "Emissive", A: "Distortion" })[c]}). It is written in the Unreal import notes and the export notes.`;
  (AF.textureNodeFactories = AF.textureNodeFactories || []).push(() => ({
    chanpack: { title: "Channel Pack (RGBA)", cat: "out", kw: "channel pack packing rgba mask merge combine append channels unreal",
      desc: "Packs four grayscale masks into one texture: R, G, B and A. Plug it into Packed RGBA on the Output. In Unreal one Texture Sample then gives four masks: fewer samples, less memory. Use says what each channel does in the material that the export script builds (Opacity, Emissive, Erosion, Distortion).",
      inputs: [{ n: "r", t: "f", label: "R", def: 0 }, { n: "g", t: "f", label: "G", def: 0 }, { n: "b", t: "f", label: "B", def: 0 }, { n: "a", t: "f", label: "A", def: 1 }],
      outputs: [{ n: "out", t: "c4", label: "RGBA" }],
      params: [].concat(...CH.map(c => [
        { k: "u" + c, t: "select", label: c + " use", opts: ROLE_OPTS, def: "auto", tip: tipUse(c) },
        { k: "l" + c, t: "text", label: c + " name", def: "", tip: tipName(c) }])),
      code: c => `vec4(${c.in("r")},${c.in("g")},${c.in("b")},${c.in("a")})` }
  }));

  /* ---------- GLSL tail: straight RGBA, values written as they are (linear masks, no sRGB, no ramp) ---------- */
  function tail(v, edge) {
    return `vec4 pk = ${v}; float edgeW = ${edge || "0."};
  if(edgeW>0.){ vec2 e=min(vUv,1.-vUv); pk*=smoothstep(0.,edgeW,min(e.x,e.y)); }
  outC = clamp(pk,0.,1.);`;
  }

  /* ---------- graph queries ---------- */
  const app = () => AF.app;
  function packLink() {
    const a = app(); if (!a) return null; const P = a.P;
    if (!P || P.kind !== "texture") return null;
    const out = a.outputNode ? a.outputNode() : P.nodes.find(n => n.type === "output"); if (!out) return null;
    if (out.p.alphaMode === "normal") return null;   // v113: a normal map made in the graph
    let l = a.eLink(out.id, "rgba"), src = l && a.eNode(l.from);   // v113: the flat graph, so a pack made inside a subgraph is found too
    while (src && (/^sgv_/.test(src.type) || src.type === "reroute")) { l = a.eLink(src.id, "x"); src = l && a.eNode(l.from); }
    if (src && AF.colorNodeTypes && AF.colorNodeTypes[src.type]) return null;   // a color (Colorize / Color Blend) is a color texture, not packed masks
    return src ? { out, l, src } : null;
  }
  const isPacked = () => !!packLink();
  let infoCache = null, infoVer = -1;
  function info() {
    const a = app(); if (a && infoVer === a.version && infoCache) return infoCache;
    const pl = packLink(); let r;
    if (!pl) r = { packed: false };
    else {
      const pk = pl.src, P = a.P, isPack = pk.type === "chanpack";
      const channels = CH.map(c => {
        const pin = c.toLowerCase(), l = isPack ? a.eLink(pk.id, pin) : null, s = l && a.eNode(l.from);
        const SW = pk.type === "st_sixway" ? (pl.l.fo === "bbfe" ? { R: "Bottom light", G: "Back light", B: "Front light", A: "Emissive" } : { R: "Right light", G: "Left light", B: "Top light", A: "Alpha (density)" }) : null;
        const name = SW ? SW[c] : isPack ? String(pk.p["l" + c] || "").trim() : "";
        const source = s ? a.DEFS[s.type].title : isPack ? "constant " + +Math.max(0, Math.min(1, +pk.p["in_" + pin] || 0)).toFixed(3) : "";
        const nm = name || (s ? source : (isPack ? "unused" : ""));
        const u = isPack ? String(pk.p["u" + c] || "auto") : "other";
        const role = !isPack || (!s && !name) ? "other" : ROLES[u] ? u : guessRole(name || source);   // an empty constant channel is never wired
        return { channel: c, name: nm, source, plugged: !!s, role, roleLabel: ROLES[role],
          label: nm + (source && source !== nm ? " (" + source + ")" : "") + (role !== "other" ? " -> " + ROLES[role] : "") };
      });
      r = { packed: true, srgb: false, compression: "Masks (no sRGB)", compressionEnum: "TC_Masks", format: "PNG 8-bit RGBA, straight (not premultiplied) alpha, linear values",
        channels, summary: channels.map(c => `${c.channel} = ${c.name}`).join(", "), roles: rolesOf(channels),
        notes: ["Untick sRGB in the texture editor (masks are data, not color).", "Compression Settings: Masks (no sRGB). Keep Compress Without Alpha unticked so A is kept (DXT5 / BC3).",
          "In the material, use one Texture Sample and read its R, G, B and A pins. Set its Sampler Type to Masks.", "BC compression keeps G with the most precision: put the most detailed mask in G."] };
    }
    infoCache = r; infoVer = a ? a.version : -1; return r;
  }
  /* first channel of each role: { opacity: { channel: "R", name }, … , material: true when a material can be built } */
  function rolesOf(channels) {
    const r = {};
    channels.forEach(c => { if (c.role !== "other" && !r[c.role]) r[c.role] = { channel: c.channel, name: c.name }; });
    r.material = !!(r.opacity || r.emissive || r.erosion);
    return r;
  }

  /* ---------- the Unreal material for a packed mask (import sheet recipe + Editor Python that builds it) ----------
     Layout = Julien's readable graphs: one Texture Sample, one Named Reroute per used channel right next to it
     (straight wires, R G B A top to bottom), then one block per material pin, in the order of the pins
     (Emissive, Opacity, Refraction), each in its own comment box. No wire crosses another one. */
  const matName = base => "M_" + (String(base || "Mask").replace(/^T_/, "").replace(/_M$/, "") || "Mask");
  function materialRecipe(c) {
    const i = info(); if (!i.packed || !i.roles.material) return null;
    const R = i.roles, flip = c && !c.isImg, tex = (c && c.texName) || "the packed texture", L = [];
    L.push(`Material ${matName(c && c.base)}: Blend Mode Translucent, Shading Model Unlit, Usage > Used with Niagara Sprites ticked.`);
    L.push(`${flip ? "Particle SubUV (Blend ticked)" : "Texture Sample"}: Texture = ${tex}, Sampler Type = Masks. One sample gives the four masks.`);
    L.push(`Named Reroutes next to it: ${i.channels.filter(x => x.role !== "other" && R[x.role] && R[x.role].channel === x.channel).map(x => `${x.channel} -> "${x.roleLabel}"`).join(", ")}.`);
    L.push(R.emissive ? `Emissive Color = ${R.emissive.channel} (${R.emissive.name}) x EmissiveStrength (Scalar Parameter, 4) x Particle Color.RGB.`
      : `Emissive Color = Particle Color.RGB x EmissiveStrength (Scalar Parameter, 4) (no channel is set to Emissive).`);
    const op = [R.opacity ? `${R.opacity.channel} (${R.opacity.name})` : null, R.erosion ? `Saturate((${R.erosion.channel} - Dynamic Parameter.Param1) / ErosionSoftness)` : null, "Particle Color.A"].filter(Boolean);
    L.push(`Opacity = ${op.join(" x ")}.`);
    if (R.erosion) L.push(`Erosion: Param1 = 0 shows everything, 1 erodes everything. In Niagara add Dynamic Material Parameters and drive Param1 with a curve over Normalized Age. ErosionSoftness (Scalar Parameter, 0.1) = width of the dissolving edge.`);
    if (R.distortion) L.push(`Refraction = Lerp(1, RefractionIOR (Scalar Parameter, 1.15), ${R.distortion.channel} (${R.distortion.name})): bends what is behind where the mask is white (to verify on unlit translucency in your UE version).`);
    L.push(`The import script (_import_unreal.py) builds this material and its instance MI_${matName(c && c.base).slice(2)} for you.`);
    return L;
  }
  /* Python lines appended to the import script. Uses IMPORTED[file name] = texture asset, filled by the import loop. */
  function materialPy(c) {
    const i = info(); if (!i.packed || !i.roles.material) return [];
    const R = i.roles, flip = !c.isImg, mn = matName(c.base), q = JSON.stringify;
    const pin = r => R[r] ? q(R[r].channel) : "None";
    return [
      "",
      "# ---------------- Material for the packed mask (VFX All-in-One v107) ----------------",
      `# One ${flip ? "Particle SubUV" : "Texture Sample"} (Sampler Type Masks), one Named Reroute per channel, one comment box per material pin.`,
      "# Change MAT_DEST to put the material elsewhere. Set BUILD_MATERIAL = False to only import the texture.",
      "BUILD_MATERIAL = True",
      "MAT_DEST = DEST",
      `MAT_NAME = ${q(mn)}`,
      `PACKED_FILE = ${q(c.texName)}`,
      `CH = {"opacity": ${pin("opacity")}, "emissive": ${pin("emissive")}, "erosion": ${pin("erosion")}, "distortion": ${pin("distortion")}}`,
      `NAMES = {"opacity": "Opacity", "emissive": "Emissive", "erosion": "Erosion", "distortion": "Distortion"}`,
      `FLIPBOOK = ${flip ? "True" : "False"}`,
      "",
      "def build_material():",
      "    tex = IMPORTED.get(PACKED_FILE)",
      "    if tex is None:",
      "        unreal.log_warning(\"VFX All-in-One: \" + PACKED_FILE + \" was not imported, no material made.\")",
      "        return",
      "    mel = unreal.MaterialEditingLibrary",
      "    tools = unreal.AssetToolsHelpers.get_asset_tools()",
      "    path = MAT_DEST + \"/\" + MAT_NAME",
      "    if unreal.EditorAssetLibrary.does_asset_exist(path):",
      "        mat = unreal.EditorAssetLibrary.load_asset(path)",
      "        mel.delete_all_material_expressions(mat)",
      "    else:",
      "        mat = tools.create_asset(MAT_NAME, MAT_DEST, unreal.Material, unreal.MaterialFactoryNew())",
      "    mat.set_editor_property(\"blend_mode\", unreal.BlendMode.BLEND_TRANSLUCENT)",
      "    mat.set_editor_property(\"shading_model\", unreal.MaterialShadingModel.MSM_UNLIT)",
      "    mat.set_editor_property(\"used_with_niagara_sprites\", True)",
      "",
      "    def node(cls, x, y):",
      "        return mel.create_material_expression(mat, cls, x, y)",
      "    def scalar(name, value, x, y, group):",
      "        s = node(unreal.MaterialExpressionScalarParameter, x, y)",
      "        s.set_editor_property(\"parameter_name\", name)",
      "        s.set_editor_property(\"default_value\", value)",
      "        s.set_editor_property(\"group\", group)",
      "        return s",
      "    def comment(text, x, y, w, h):",
      "        c = node(unreal.MaterialExpressionComment, x, y)",
      "        c.set_editor_property(\"text\", text)",
      "        c.set_editor_property(\"size_x\", w)",
      "        c.set_editor_property(\"size_y\", h)",
      "        return c",
      "    link = mel.connect_material_expressions",
      "",
      "    # 1. one sample of the packed texture + a Named Reroute per used channel (R G B A, top to bottom: straight wires)",
      "    if FLIPBOOK:",
      "        ts = node(unreal.MaterialExpressionParticleSubUV, -2300, -150)",
      "        ts.set_editor_property(\"blend\", True)",
      "    else:",
      "        ts = node(unreal.MaterialExpressionTextureSample, -2300, -150)",
      "    ts.set_editor_property(\"texture\", tex)",
      "    ts.set_editor_property(\"sampler_type\", unreal.MaterialSamplerType.SAMPLERTYPE_MASKS)",
      "    comment(\"Packed mask: one sample, four masks (sRGB off, Masks)\", -2340, -220, 680, 720)",
      "    src = {}",
      "    for k, role in enumerate(sorted([r for r in CH if CH[r]], key=lambda r: \"RGBA\".index(CH[r]))):",
      "        ch = CH[role]",
      "        try:",
      "            d = node(unreal.MaterialExpressionNamedRerouteDeclaration, -1900, -150 + k * 140)",
      "            d.set_editor_property(\"name\", NAMES[role])",
      "            link(ts, ch, d, \"\")",
      "            src[role] = (\"reroute\", d)",
      "        except Exception as e:   # older engine without Named Reroutes in Python: wire the pin directly",
      "            unreal.log_warning(\"VFX All-in-One: Named Reroute not available (\" + str(e) + \"), wiring \" + ch + \" directly.\")",
      "            src[role] = (\"pin\", ch)",
      "",
      "    def read(role, x, y):",
      "        # returns (expression, output name) for a channel, as a Named Reroute usage placed at x, y",
      "        kind, v = src[role]",
      "        if kind == \"pin\":",
      "            return ts, v",
      "        try:",
      "            u = node(unreal.MaterialExpressionNamedRerouteUsage, x, y)",
      "            u.set_editor_property(\"declaration\", v)",
      "            return u, \"\"",
      "        except Exception:",
      "            return ts, CH[role]",
      "",
      "    # 2. Emissive Color = emissive mask x EmissiveStrength x Particle Color.RGB",
      "    y0 = -700",
      "    comment(\"Emissive Color\", -1540, y0 - 70, 950, 420)",
      "    strength = scalar(\"EmissiveStrength\", 4.0, -1500, y0 + 130, \"Emissive\")",
      "    pc = node(unreal.MaterialExpressionParticleColor, -1200, y0 + 200)",
      "    if CH[\"emissive\"]:",
      "        e, eo = read(\"emissive\", -1500, y0)",
      "        m1 = node(unreal.MaterialExpressionMultiply, -1200, y0 + 40)",
      "        link(e, eo, m1, \"A\")",
      "        link(strength, \"\", m1, \"B\")",
      "        m2 = node(unreal.MaterialExpressionMultiply, -850, y0 + 90)",
      "        link(m1, \"\", m2, \"A\")",
      "        link(pc, \"\", m2, \"B\")",
      "        mel.connect_material_property(m2, \"\", unreal.MaterialProperty.MP_EMISSIVE_COLOR)",
      "    else:",
      "        m2 = node(unreal.MaterialExpressionMultiply, -850, y0 + 90)",
      "        link(strength, \"\", m2, \"A\")",
      "        link(pc, \"\", m2, \"B\")",
      "        mel.connect_material_property(m2, \"\", unreal.MaterialProperty.MP_EMISSIVE_COLOR)",
      "",
      "    # 3. Opacity = opacity mask x Saturate((erosion mask - Param1) / ErosionSoftness) x Particle Color.A",
      "    y0 = -150",
      "    comment(\"Opacity (erosion: Dynamic Parameter Param1, 0 = full, 1 = gone)\", -1540, y0 - 70, 1420, 560)",
      "    last = None",
      "    if CH[\"opacity\"]:",
      "        last = read(\"opacity\", -1500, y0)",
      "    if CH[\"erosion\"]:",
      "        er, ero = read(\"erosion\", -1500, y0 + 160)",
      "        dp = node(unreal.MaterialExpressionDynamicParameter, -1500, y0 + 280)",
      "        sub = node(unreal.MaterialExpressionSubtract, -1200, y0 + 190)",
      "        link(er, ero, sub, \"A\")",
      "        link(dp, \"Param1\", sub, \"B\")",
      "        soft = scalar(\"ErosionSoftness\", 0.1, -1200, y0 + 340, \"Erosion\")",
      "        div = node(unreal.MaterialExpressionDivide, -950, y0 + 230)",
      "        link(sub, \"\", div, \"A\")",
      "        link(soft, \"\", div, \"B\")",
      "        sat = node(unreal.MaterialExpressionSaturate, -750, y0 + 230)",
      "        link(div, \"\", sat, \"\")",
      "        if last:",
      "            mo = node(unreal.MaterialExpressionMultiply, -550, y0 + 80)",
      "            link(last[0], last[1], mo, \"A\")",
      "            link(sat, \"\", mo, \"B\")",
      "            last = (mo, \"\")",
      "        else:",
      "            last = (sat, \"\")",
      "    pca = node(unreal.MaterialExpressionParticleColor, -550, y0 + 300)",
      "    ma = node(unreal.MaterialExpressionMultiply, -300, y0 + 150)",
      "    if last:",
      "        link(last[0], last[1], ma, \"A\")",
      "    else:",
      "        ma.set_editor_property(\"const_a\", 1.0)",
      "    link(pca, \"A\", ma, \"B\")",
      "    mel.connect_material_property(ma, \"\", unreal.MaterialProperty.MP_OPACITY)",
      "",
      "    # 4. Refraction = Lerp(1, RefractionIOR, distortion mask)",
      "    if CH[\"distortion\"]:",
      "        y0 = 550",
      "        comment(\"Refraction (distortion)\", -1540, y0 - 70, 950, 330)",
      "        ior = scalar(\"RefractionIOR\", 1.15, -1500, y0, \"Distortion\")",
      "        dm, dmo = read(\"distortion\", -1500, y0 + 130)",
      "        lp = node(unreal.MaterialExpressionLinearInterpolate, -1200, y0 + 50)",
      "        lp.set_editor_property(\"const_a\", 1.0)",
      "        link(ior, \"\", lp, \"B\")",
      "        link(dm, dmo, lp, \"Alpha\")",
      "        mel.connect_material_property(lp, \"\", unreal.MaterialProperty.MP_REFRACTION)",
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
      "    unreal.log(\"VFX All-in-One: material instance \" + mi_path + \" (use it in the Sprite Renderer of your emitter)\")",
      "",
      "if BUILD_MATERIAL:",
      "    build_material()",
      ""];
  }

  function notesText(ctx) {
    const i = info(); if (!i.packed) return "";
    return [`${ctx && ctx.base || "T_Mask"}.png  ·  packed mask (channel packing)`, "", ...i.channels.map(c => `${c.channel} = ${c.name}${c.source && c.source !== c.name ? "  (" + c.source + ")" : ""}${c.role !== "other" ? "  -> " + c.roleLabel : ""}`), "",
      "Unreal import:", ...i.notes.map(n => "- " + n), "", "File: " + i.format + "."].join("\n") + "\n";
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  /* adds the packed-mask lines to the Output drawer's "Import into Unreal" box */
  function decorateUe(ue) {
    const i = info(); if (!i.packed) return;
    const add = html => { const s = document.createElement("span"); s.innerHTML = html; ue.appendChild(s); };
    add(`Packed mask: untick <code>sRGB</code> · Compression Settings <code>Masks (no sRGB)</code>`);
    add(i.channels.map(c => `<code>${c.channel}</code> ${esc(c.name)}${c.role !== "other" ? ` <b>→ ${c.roleLabel}</b>` : ""}`).join(" · "));
    if (i.roles.material) add(`Export with the <b>Unreal import sheet</b> ticked: its <code>_import_unreal.py</code> also builds <code>M_…</code> and <code>MI_…</code>, wired from these channels.`);
    add(`Packed RGBA is plugged: levels, ramp and mode are skipped, <b>Edge fade</b> still applies to the four channels.`);
  }

  /* ---------- channel view of the main preview (own small GL canvas, made on first use) ---------- */
  let mode = "rgb", cv = null, G = null;
  const FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform int uCh;
void main(){ vec4 c = texture(uS, vec2(vUv.x, 1.-vUv.y)); float v = uCh==0 ? c.r : uCh==1 ? c.g : uCh==2 ? c.b : c.a; o = vec4(v, v, v, 1.); }`;
  const VS = `#version 300 es
in vec2 aPos; out vec2 vUv; void main(){ vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0.,1.); }`;
  function initGL() {
    cv = document.createElement("canvas"); cv.width = cv.height = 256;
    const gl = cv.getContext("webgl2", { premultipliedAlpha: false, alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(p, 0, "aPos"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("fx-pack: channel view shader", gl.getProgramInfoLog(p)); return null; }
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    return { gl, p, vao, tex, uCh: gl.getUniformLocation(p, "uCh"), uS: gl.getUniformLocation(p, "uS"), size: 0 };
  }
  /* src = the live sheet canvas (WebGL, straight alpha). Returns a canvas with the chosen channel as gray, or null in RGB mode */
  function channelView(src, x, y, cell) {
    if (mode === "rgb") return null;
    if (!G) { G = initGL() || false; } if (!G) return null;
    const gl = G.gl, s = Math.min(cell, 1024);
    if (cv.width !== s) { cv.width = cv.height = s; }
    gl.bindTexture(gl.TEXTURE_2D, G.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cell, cell, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); }
    finally { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); }
    gl.viewport(0, 0, s, s); gl.useProgram(G.p); gl.bindVertexArray(G.vao);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(G.uS, 0); gl.uniform1i(G.uCh, "rgba".indexOf(mode));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return cv;
  }

  /* ---------- UI: channel buttons floating over the "Combined result" preview ---------- */
  const BTN = [["rgb", "RGB", "Normal view: color with its alpha over the background (as in the game)."],
    ["r", "R", "Red channel only, shown as grayscale. For a packed mask: the mask stored in R. The color is shown even where alpha is 0."],
    ["g", "G", "Green channel only, shown as grayscale. Unreal compression keeps the most detail in G."],
    ["b", "B", "Blue channel only, shown as grayscale."],
    ["a", "A", "Alpha channel only, shown as grayscale: white = opaque, black = transparent."]];
  const CSS = `.pin.c4{--pc:${PIN_C4}}
.stage.has-chbar{position:relative}
.chbar{position:absolute;top:12px;right:20px;z-index:2;display:inline-flex;gap:2px;padding:2px;border-radius:999px;background:rgba(18,20,29,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border:1px solid var(--line,#2a2f3e);opacity:.55;transition:opacity .15s}
.stage:hover .chbar,.chbar:focus-within,.chbar.on{opacity:1}
.chbar button{all:unset;cursor:pointer;min-width:22px;height:20px;padding:0 5px;box-sizing:border-box;text-align:center;border-radius:999px;font:600 10.5px/20px var(--mono,ui-monospace,monospace);color:var(--muted,#9aa0b4);transition:background .12s,color .12s}
.chbar button:hover{color:var(--fg,#e8eaf2);background:rgba(255,255,255,.06)}
.chbar button:focus-visible{outline:2px solid var(--accent,#9a88ff);outline-offset:1px}
.chbar button[aria-pressed="true"]{background:var(--accent,#9a88ff);color:#14121f}
.chbar button[data-ch="r"][aria-pressed="true"]{background:#ff7d8c}.chbar button[data-ch="g"][aria-pressed="true"]{background:#6fe39a}
.chbar button[data-ch="b"][aria-pressed="true"]{background:#7fb0ff}.chbar button[data-ch="a"][aria-pressed="true"]{background:#d9dbe4}`;
  function setMode(m) {
    if (!BTN.some(b => b[0] === m)) m = "rgb"; mode = m;
    document.querySelectorAll(".chbar button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ch === m)));
    document.querySelectorAll(".chbar").forEach(b => b.classList.toggle("on", m !== "rgb"));   // stays fully visible while a single channel is shown
  }
  function mount() {
    if (document.querySelector(".chbar")) return;
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    const pv = document.getElementById("pv"), stage = pv && pv.parentElement; if (!stage) return;
    const bar = document.createElement("div"); bar.className = "chbar"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Preview channels");
    bar.dataset.tip = "Show one channel of the result at a time, like the channel buttons of Unreal's texture editor. Display only: never exported.";
    BTN.forEach(([k, l, t]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.ch = k; b.textContent = l; b.dataset.tip = t; b.setAttribute("aria-label", l === "RGB" ? "All channels (RGB)" : l + " channel"); b.setAttribute("aria-pressed", String(k === mode)); b.onclick = () => setMode(k); bar.appendChild(b); });
    stage.classList.add("has-chbar"); stage.appendChild(bar);   // floating over the preview (top right), the header stays as it is
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();

  /* ---------- export extra (same shape as the unreal agent's hook) ---------- */
  (AF.exportExtras = AF.exportExtras || []).push({ id: "pack-notes", label: "Channel notes (.txt)",
    tip: "Adds a small text file that says what each channel holds (R = Shape, G = …) and the Unreal import settings (sRGB off, Compression Settings Masks). The export becomes a .zip.",
    def: false, when: () => isPacked(),
    files: ctx => [{ name: (ctx && ctx.base || "T_Mask") + "_channels.txt", blob: new Blob([notesText(ctx)], { type: "text/plain" }) }] });

  AF.pack = { tail, isPacked, info, notesText, materialRecipe, materialPy, guessRole, ROLES, decorateUe, channelView, setMode, get mode() { return mode; }, CHANNELS: CH };
})();
