/* Atelier Flipbook · fx-pack.js — Channel packing (RGBA), like VFX artists do for Unreal.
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

  /* ---------- node ---------- */
  const tipName = c => `Optional name of what the ${c} channel holds (for example ${({ R: "Shape", G: "Erosion", B: "Emissive", A: "Distortion" })[c]}). It is written in the Unreal import notes and the export notes.`;
  (AF.textureNodeFactories = AF.textureNodeFactories || []).push(() => ({
    chanpack: { title: "Channel Pack (RGBA)", cat: "out", kw: "channel pack packing rgba mask merge combine append channels unreal",
      desc: "Packs four grayscale masks into one texture: R, G, B and A. Plug it into Packed RGBA on the Output. In Unreal one Texture Sample then gives four masks: fewer samples, less memory.",
      inputs: [{ n: "r", t: "f", label: "R", def: 0 }, { n: "g", t: "f", label: "G", def: 0 }, { n: "b", t: "f", label: "B", def: 0 }, { n: "a", t: "f", label: "A", def: 1 }],
      outputs: [{ n: "out", t: "c4", label: "RGBA" }],
      params: CH.map(c => ({ k: "l" + c, t: "text", label: c + " name", def: "", tip: tipName(c) })),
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
    const l = P.links.find(l => l.to === out.id && l.ti === "rgba");
    const src = l && a.node(l.from);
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
        const pin = c.toLowerCase(), l = isPack ? P.links.find(x => x.to === pk.id && x.ti === pin) : null, s = l && a.node(l.from);
        const SW = pk.type === "st_sixway" ? (pl.l.fo === "bbfe" ? { R: "Bottom light", G: "Back light", B: "Front light", A: "Emissive" } : { R: "Right light", G: "Left light", B: "Top light", A: "Alpha (density)" }) : null;
        const name = SW ? SW[c] : isPack ? String(pk.p["l" + c] || "").trim() : "";
        const source = s ? a.DEFS[s.type].title : isPack ? "constant " + +Math.max(0, Math.min(1, +pk.p["in_" + pin] || 0)).toFixed(3) : "";
        return { channel: c, name: name || (s ? source : (isPack ? "unused" : "")), source, plugged: !!s };
      });
      r = { packed: true, srgb: false, compression: "Masks (no sRGB)", compressionEnum: "TC_Masks", format: "PNG 8-bit RGBA, straight (not premultiplied) alpha, linear values",
        channels, summary: channels.map(c => `${c.channel} = ${c.name}`).join(", "),
        notes: ["Untick sRGB in the texture editor (masks are data, not color).", "Compression Settings: Masks (no sRGB). Keep Compress Without Alpha unticked so A is kept (DXT5 / BC3).",
          "In the material, use one Texture Sample and read its R, G, B and A pins. Set its Sampler Type to Masks.", "BC compression keeps G with the most precision: put the most detailed mask in G."] };
    }
    infoCache = r; infoVer = a ? a.version : -1; return r;
  }
  function notesText(ctx) {
    const i = info(); if (!i.packed) return "";
    return [`${ctx && ctx.base || "T_Mask"}.png  ·  packed mask (channel packing)`, "", ...i.channels.map(c => `${c.channel} = ${c.name}${c.source && c.source !== c.name ? "  (" + c.source + ")" : ""}`), "",
      "Unreal import:", ...i.notes.map(n => "- " + n), "", "File: " + i.format + "."].join("\n") + "\n";
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  /* adds the packed-mask lines to the Output drawer's "Import into Unreal" box */
  function decorateUe(ue) {
    const i = info(); if (!i.packed) return;
    const add = html => { const s = document.createElement("span"); s.innerHTML = html; ue.appendChild(s); };
    add(`Packed mask: untick <code>sRGB</code> · Compression Settings <code>Masks (no sRGB)</code>`);
    add(i.channels.map(c => `<code>${c.channel}</code> ${esc(c.name)}`).join(" · "));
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

  AF.pack = { tail, isPacked, info, notesText, decorateUe, channelView, setMode, get mode() { return mode; }, CHANNELS: CH };
})();
