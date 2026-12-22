/* VFX All-in-One · fx-code.js (v113) — Custom Code (your own formula, HLSL like Unreal's Custom node) and Text / Glyph (letters and runes). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;

  /* ======================= Custom Code ======================= */
  const RET = { 1: "float", 2: "vec2", 3: "vec3", 4: "vec4" };
  const ALIAS = { float2: "vec2", float3: "vec3", float4: "vec4", half: "float", half2: "vec2", half3: "vec3", half4: "vec4", int2: "ivec2", int3: "ivec3", float2x2: "mat2", float3x3: "mat3", lerp: "mix", frac: "fract", atan2: "atan", ddx: "dFdx", ddy: "dFdy", rsqrt: "inversesqrt", fmod: "cc_fmod", saturate: "cc_sat", rcp: "cc_rcp", mad: "cc_mad" };
  if (AF.registerTextureGlsl) AF.registerTextureGlsl(`
/* ---- fx-code.js ---- */
float cc_sat(float x){ return clamp(x,0.,1.); } vec2 cc_sat(vec2 x){ return clamp(x,0.,1.); } vec3 cc_sat(vec3 x){ return clamp(x,0.,1.); } vec4 cc_sat(vec4 x){ return clamp(x,0.,1.); }
float cc_fmod(float a, float b){ return a-b*trunc(a/b); } vec2 cc_fmod(vec2 a, vec2 b){ return a-b*trunc(a/b); } vec2 cc_fmod(vec2 a, float b){ return a-b*trunc(a/b); }
float cc_rcp(float x){ return 1./x; } float cc_mad(float a, float b, float c){ return a*b+c; }
`);
  /* HLSL to GLSL, keeping the line numbers. Whole numbers become floats ("A * 2" is fine in HLSL, not in GLSL), except in loops, indices and int variables. */
  function translate(code, floats) {
    let s = String(code).replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, "").replace(/#/g, " ").replace(/\bstatic\s+const\b|\bstatic\b/g, "const").replace(/\b(\d*\.\d+|\d+\.\d*)[fh]\b/gi, "$1").replace(/\b(\d+)f\b/gi, "$1.");
    if (floats) { const keep = [], ints = new Set(); s.replace(/\bu?int\s+(\w+)/g, (m, v) => { ints.add(v); return m; }); s = s.replace(/\bfor\s*\([^)]*\)|\[[^\]]*\]|\b(?:const\s+)?u?int\b[^;{]*;/g, m => { keep.push(m); return "\u0001" + String.fromCharCode(0xE000 + keep.length - 1); });
      s = s.replace(/(^|[^\w.])(\d+)(?![\w.])/g, "$1$2.").replace(/(^|[^\w.])([A-Za-z_]\w*)\b/g, (m, b, w) => ints.has(w) ? `${b}float(${w})` : m).replace(/\u0001([\uE000-\uF8FF])/g, (m, c) => keep[c.charCodeAt(0) - 0xE000]); }
    return s.replace(/\b[A-Za-z_]\w*\b/g, w => Object.prototype.hasOwnProperty.call(ALIAS, w) ? ALIAS[w] : w);
  }
  const wrap = (body, ret, id) => `${RET[ret] || "float"} cc${id}(vec2 UV, float A, float B, float C, float D, float Time, vec4 Color){\n${body}\n}`;
  let gl = null; const cache = new Map(), good = new Map();
  function compile(src) {
    if (!gl) { gl = document.createElement("canvas").getContext("webgl2"); if (!gl) return ""; }
    const sh = gl.createShader(gl.FRAGMENT_SHADER), pre = (AF.glPrelude || "#version 300 es\nprecision highp float;\nin vec2 vUv; out vec4 outC;\n") + "\n#line 0\n";
    gl.shaderSource(sh, pre + src + "\nvoid main(){ outC=vec4(1.); }"); gl.compileShader(sh); const ok = gl.getShaderParameter(sh, gl.COMPILE_STATUS), log = ok ? "" : gl.getShaderInfoLog(sh) || (gl.isContextLost() ? "" : "Unknown error"); gl.deleteShader(sh); if (gl.isContextLost()) gl = null; return log;
  }
  /* one line per problem, with the line of the user's own text */
  function readable(log) { return log.split("\n").map(l => { const m = l.match(/ERROR:\s*\d+:(\d+):\s*(.*)/); return m ? `Line ${Math.max(1, +m[1])}: ${m[2].replace(/'(\w+)' : undeclared identifier/, "“$1” does not exist here").replace(/'' : /, "").replace(/\bvec([234])\b/g, "float$1").replace(/\bmix\b/g, "lerp")}` : ""; }).filter(Boolean).slice(0, 3).join("\n") || "This code does not compile."; }
  function resolve(p) {
    const code = String(p.code || ""), key = p.ret + "|" + code; if (cache.has(key)) return cache.get(key); let r;
    if (/\b(while|do|discard)\b/.test(code)) r = { err: "Use a for loop with a fixed count: while, do and discard are not allowed (an endless loop would freeze the graphics card)." };
    else if (!/\breturn\b/.test(code)) r = { err: "The code must end with return, for example: return A * B;" };
    else { let depth = 0, bad = false; for (const ch of code) { if (ch === "{") depth++; if (ch === "}" && --depth < 0) bad = true; }
      if (bad || depth) r = { err: "A { or a } is missing." };
      else { const a = translate(code, true), la = compile(wrap(a, p.ret, "T")); if (!la) r = { body: a }; else { const b = translate(code, false), lb = compile(wrap(b, p.ret, "T")); r = lb ? { err: readable(la) } : { body: b }; } } }
    if (!r.err || AF.glPrelude) { if (cache.size > 200) cache.clear(); cache.set(key, r); } return r;
  }
  const ZERO = { 1: "return 0.;", 2: "return vec2(0.);", 3: "return vec3(0.);", 4: "return vec4(0.);" };

  /* ======================= Text / Glyph ======================= */
  /* Elder Futhark, drawn as strokes in a 0..1 box (x right, y down): no font needed */
  const RUNES = {
    f: [[.2, 0, .2, 1], [.2, .36, .85, .02], [.2, .66, .85, .32]], u: [[.15, 1, .15, 0, .85, .34, .85, 1]], T: [[.25, 0, .25, 1], [.25, .22, .8, .5, .25, .78]], a: [[.2, 0, .2, 1], [.2, .02, .85, .34], [.2, .34, .85, .66]],
    r: [[.18, 1, .18, 0, .8, .25, .18, .5, .85, 1]], k: [[.8, .1, .25, .5, .8, .9]], g: [[.05, .05, .95, .95], [.95, .05, .05, .95]], w: [[.25, 1, .25, 0, .85, .27, .25, .54]],
    h: [[.12, 0, .12, 1], [.88, 0, .88, 1], [.12, .36, .88, .64]], n: [[.5, 0, .5, 1], [.15, .36, .85, .64]], i: [[.5, 0, .5, 1]], j: [[.52, .12, .15, .38, .52, .64], [.48, .36, .85, .62, .48, .88]],
    E: [[.5, 0, .5, 1], [.5, 0, .9, .28], [.5, 1, .1, .72]], p: [[.15, 0, .15, 1], [.15, 0, .55, .26, .9, .04], [.15, 1, .55, .74, .9, .96]], z: [[.5, 0, .5, 1], [.5, .5, .08, .05], [.5, .5, .92, .05]], s: [[.8, 0, .25, .3, .75, .62, .2, 1]],
    t: [[.5, 0, .5, 1], [.08, .34, .5, 0, .92, .34]], b: [[.18, 0, .18, 1], [.18, 0, .82, .25, .18, .5, .82, .75, .18, 1]], e: [[.1, 1, .1, 0, .5, .34, .9, 0, .9, 1]], m: [[.1, 1, .1, 0, .9, .5], [.9, 1, .9, 0, .1, .5]],
    l: [[.25, 1, .25, 0, .8, .34]], N: [[.5, .1, .88, .5, .5, .9, .12, .5, .5, .1]], d: [[.08, 0, .08, 1, .92, 0, .92, 1, .08, 0]], o: [[.08, 1, .82, .36, .5, 0, .18, .36, .92, 1]]
  };
  const UNI = { "ᚠ": "f", "ᚢ": "u", "ᚦ": "T", "ᚨ": "a", "ᚱ": "r", "ᚲ": "k", "ᚷ": "g", "ᚹ": "w", "ᚺ": "h", "ᚾ": "n", "ᛁ": "i", "ᛃ": "j", "ᛇ": "E", "ᛈ": "p", "ᛉ": "z", "ᛊ": "s", "ᛏ": "t", "ᛒ": "b", "ᛖ": "e", "ᛗ": "m", "ᛚ": "l", "ᛜ": "N", "ᛞ": "d", "ᛟ": "o" };
  const LAT = { c: "k", q: "k", v: "u", y: "i", x: "ks" };
  function runes(line) { let s = line.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/th/g, "ᚦ").replace(/ng/g, "ᛜ").replace(/ei/g, "ᛇ"), out = []; for (const ch of s) { if (UNI[ch]) out.push(UNI[ch]); else if (LAT[ch]) out.push(...LAT[ch]); else if (RUNES[ch]) out.push(ch); else if (ch === " " || ch === "-") out.push(" "); } return out; }
  const FONTS = [["ui", "Inter (modern)", '"Inter",system-ui,sans-serif'], ["serif", "Serif (book)", 'Georgia,"Times New Roman",serif'], ["mono", "JetBrains Mono (code)", '"JetBrains Mono",Consolas,monospace'], ["impact", "Impact (comic hit)", 'Impact,"Arial Black",sans-serif'], ["script", "Script (hand)", '"Segoe Script","Brush Script MT",cursive'], ["runes", "Runes (Elder Futhark)", ""], ["other", "Another font…", ""]];
  const FKEY = "atelier-flipbook-font-"; let fontVer = 0; const asked = new Set();
  const famOf = p => p.font === "other" ? (String(p.fname || "").replace(/["\\;{}]/g, "").trim() ? `"${String(p.fname).replace(/["\\;{}]/g, "").trim()}",Georgia,serif` : FONTS[0][2]) : (FONTS.find(f => f[0] === p.font) || FONTS[0])[2];
  const redraw = () => { fontVer++; try { if (AF.app) AF.app.paramChanged(false, null); } catch (e) {} };
  function needFont(p, css) {   // web fonts load on demand: draw again once they are there
    if (asked.has(css) || !document.fonts) return; asked.add(css);
    const nm = String(p.fname || "").trim(), saved = p.font === "other" && nm ? localStorage.getItem(FKEY + nm) : null, load = () => document.fonts.load(css, "AaBb").then(l => { if (l.length) redraw(); }).catch(() => {});
    if (saved) new FontFace(nm, `url(${saved})`).load().then(f => { document.fonts.add(f); redraw(); }).catch(() => {}); else load();
  }
  const canv = new Map();
  function draw(n) {
    const p = n.p, key = [p.text, p.font, p.fname, p.bold, p.ital, p.size, p.space, p.lines, p.lay, p.rad, p.start, p.stroke, p.outl, fontVer].join("|"); if (canv.has(key)) return { key, canvas: canv.get(key) };
    const S = 1024, cv = document.createElement("canvas"); cv.width = cv.height = S; const g = cv.getContext("2d"); g.fillStyle = g.strokeStyle = "#fff"; g.lineJoin = g.lineCap = "round"; g.textBaseline = "alphabetic"; g.textAlign = "left";
    const rune = p.font === "runes", px = Math.max(4, +p.size * S), css = `${p.ital ? "italic " : ""}${p.bold ? 700 : 400} ${px.toFixed(1)}px ${famOf(p)}`; if (!rune) { needFont(p, css); g.font = css; }
    const cap = px * 0.72, sp = +p.space * px, sw = Math.max(1, +p.stroke * px), rw = c => c === " " ? cap * 0.5 : c === "i" ? cap * 0.32 : cap * 0.62, widthOf = c => rune ? rw(c) + cap * 0.16 : g.measureText(c).width;
    const glyph = (c, x, y) => {   // x = left, y = baseline
      if (rune) { if (c === " ") return; const w = rw(c); g.lineWidth = sw; RUNES[c].forEach(st => { const wide = c === "i" ? 0 : 1, X = v => x + cap * 0.08 + (wide ? v : 0.5) * w; g.beginPath(); g.moveTo(X(st[0]), y - cap + st[1] * cap); for (let i = 2; i < st.length; i += 2) g.lineTo(X(st[i]), y - cap + st[i + 1] * cap); g.stroke(); }); }
      else if (p.outl) { g.lineWidth = sw; g.strokeText(c, x, y); } else g.fillText(c, x, y); };
    const split = t => rune ? runes(t) : [...t], len = a => a.reduce((s, c) => s + widthOf(c), 0) + sp * Math.max(0, a.length - 1);
    if (p.lay === "cell") {   // one glyph per tile of an 8 × 8 grid, the shader picks one
      const a = split(String(p.text)).filter(c => c.trim()).slice(0, 64), T = S / 8; cv.count = a.length; const k = (T * 0.8) / px; g.save();
      a.forEach((c, i) => { const cx = (i % 8 + 0.5) * T, cy = (Math.floor(i / 8) + 0.5) * T; g.setTransform(k, 0, 0, k, cx, cy); glyph(c, -widthOf(c) / 2, cap / 2); }); g.restore();
    } else if (p.lay === "circle") { const a = split(String(p.text).replace(/\|/g, " ")), r = +p.rad * S, tot = len(a) + sp, k = 1 / Math.max(r, 1);
      let w = 0; const step = p.fit ? (2 * Math.PI) / Math.max(1, a.length) : 0; a.forEach((c, i) => { const cw = widthOf(c), ang = p.fit ? i * step : (w + cw / 2) * k - (tot * k) / 2; w += cw + sp; g.setTransform(1, 0, 0, 1, S / 2, S / 2); g.rotate(ang + (90 - +p.start) * Math.PI / 180); glyph(c, -cw / 2, -r); }); g.setTransform(1, 0, 0, 1, 0, 0); }
    else { const L = String(p.text).split("|").map(t => split(t.trim())), lh = px * +p.lines; L.forEach((a, j) => { let x = S / 2 - len(a) / 2; const y = S / 2 + cap / 2 + (j - (L.length - 1) / 2) * lh; a.forEach(c => { glyph(c, x, y); x += widthOf(c) + sp; }); }); }
    if (canv.size > 24) canv.delete(canv.keys().next().value); canv.set(key, cv); return { key, canvas: cv };
  }
  function fontField({ p, beginEdit, onChange }) {
    const el = document.createElement("div"); el.style.cssText = "display:flex;gap:8px;align-items:center;padding:2px 14px 6px;flex-wrap:wrap"; el.innerHTML = `<label class="btn" style="cursor:pointer">Load a font file…<input type="file" accept=".ttf,.otf,.woff,.woff2" hidden></label><span class="hint">.ttf or .otf, kept on this computer</span>`;
    const st = el.querySelector("span"); el.querySelector("input").onchange = e => { const f = e.target.files[0]; if (!f) return; const nm = f.name.replace(/\.\w+$/, "").replace(/[^\w \-]/g, " ").trim().slice(0, 50) || "Font", rd = new FileReader();
      rd.onload = () => new FontFace(nm, `url(${rd.result})`).load().then(ff => { document.fonts.add(ff); let kept = true; try { localStorage.setItem(FKEY + nm, rd.result); } catch (x) { kept = false; } beginEdit(); p.font = "other"; p.fname = nm; fontVer++; onChange(true); if (AF.app) AF.app.toast(kept ? `Font “${nm}” loaded.` : `Font “${nm}” loaded for now. It is too big to be kept: load it again next time.`); }).catch(() => { st.textContent = "This file is not a font the app can read."; }); rd.readAsDataURL(f); };
    return el;
  }

  AF.registerTextureNodes(H => {
    const { R, S, C, G, UVIN, XFORM } = H, F = (n, l) => ({ n, t: "f", label: l, def: 0 }), cell = p => p.lay === "cell";
    return {
      cc_code: { title: "Custom Code", cat: "math", anim: true, still: n => !/\bTime\b/.test(n.p.code), kw: "custom code hlsl glsl expression formula script function shader unreal custom formule",
        desc: "Write your own formula, like Unreal's Custom node, in HLSL: float2, lerp, frac, saturate, atan2… Inputs: UV, A, B, C, D, Color, and Time (0 to 1 over the animation). To use it in Unreal, paste the same text in a Custom node and create inputs with the same names.",
        inputs: [UVIN, F("a", "A"), F("b", "B"), F("c", "C"), F("d", "D"), { n: "col", t: "c4", label: "Color" }],
        outputs: [{ n: "out", t: "f", label: "Value" }, { n: "uv", t: "v", label: "UV" }, { n: "rgba", t: "c4", label: "Color" }],
        params: [{ k: "code", t: "code", label: "Code", def: "// a ring that opens with Time\nfloat d = length(UV - 0.5);\nreturn smoothstep(0.03, 0, abs(d - Time * 0.45));", tip: "Ends with return. Inputs: UV (float2), A, B, C, D (float), Color (float4), Time (0 to 1). An error is shown under the text, and the last version that worked stays on screen.", check: p => resolve(p).err || "" },
          S("ret", "Output type", [["1", "CMOT Float 1 (a value)"], ["2", "CMOT Float 2 (a UV)"], ["3", "CMOT Float 3 (a color)"], ["4", "CMOT Float 4 (a color and its alpha)"]], "1", "What return gives, same names as in Unreal's Custom node. Use the matching output pin.", { struct: true })],
        decl: (n, id) => { const r = resolve(n.p), k = "g" + (n.src ? n.src.id : n.id); if (!r.err) good.set(k, { body: r.body, ret: n.p.ret }); const g = good.get(k); return wrap(r.err ? (g && g.ret === n.p.ret ? g.body : ZERO[n.p.ret]) : r.body, n.p.ret, id); },
        code: c => { const col = c.in("col"), e = `cc${c.id}(${c.in("uv")}, ${c.in("a")}, ${c.in("b")}, ${c.in("c")}, ${c.in("d")}, uT, ${col === "0." ? "vec4(0.)" : col})`, r = c.node.p.ret;
          return r === "2" ? { out: `(${e}).x`, uv: e, rgba: `vec4(${e},0.,1.)` } : r === "3" ? { out: `dot(${e},vec3(0.2126,0.7152,0.0722))`, uv: `(${e}).xy`, rgba: `vec4(${e},1.)` } : r === "4" ? { out: `(${e}).x`, uv: `(${e}).xy`, rgba: e } : { out: e, uv: `vec2(${e})`, rgba: `vec4(vec3(${e}),1.)` }; } },

      tx_text: { title: "Text / Glyph", cat: "gen", usesImage: true, autoImg: draw, kw: "text glyph letter rune runes font word number typography damage symbol futhark texte lettre police chiffre",
        desc: "Letters, numbers and runes as a mask, with the font of your choice: a magic circle of runes, a damage number, a comic “POW”. One glyph per tile turns the text into a set of symbols: Index picks one, and ± on Index gives a different rune in every cell of a random atlas.",
        inputs: [UVIN], outputs: [{ n: "out", t: "f", label: "" }],
        params: [{ k: "text", t: "text", label: "Text", def: "FIRE", max: 200, struct: true, tip: "What to write. | starts a new line. With Runes, Latin letters are turned into Elder Futhark (th, ng and ei have their own rune); you can also paste real runes." },
          S("font", "Font", FONTS.map(f => [f[0], f[1]]), "ui", "The look of the letters. Runes are drawn by the app and need no font. Another font: any font installed on this computer, or a file."),
          { k: "fname", t: "text", label: "Font name", def: "", max: 60, tip: "Exact name of a font installed on this computer, as shown in Windows. If another computer does not have it, a book font is used instead.", when: p => p.font === "other" },
          { t: "custom", label: "Font file", render: fontField, tip: "Uses a font file (.ttf, .otf, .woff) without installing it.", when: p => p.font === "other" },
          R("size", "Size", 0.02, 1, 0.005, 0.24, "Height of the letters. 1 = the whole frame.", { when: p => !cell(p) }), R("space", "Letter spacing", -0.3, 2, 0.01, 0.02, "Space added between letters, as a part of their size.", { softMax: 1, when: p => !cell(p) && !(p.lay === "circle" && p.fit) }), R("lines", "Line spacing", 0.5, 3, 0.01, 1.1, "Distance between two lines ( | in the text).", { when: p => p.lay === "line" }),
          C("bold", "Bold", true, "Thicker letters.", { when: p => p.font !== "runes" }), C("ital", "Italic", false, "Slanted letters.", { when: p => p.font !== "runes" }),
          C("outl", "Outline only", false, "Draws the contour instead of filling the letters.", { when: p => p.font !== "runes" }), R("stroke", "Line thickness", 0.005, 0.3, 0.005, 0.08, "Thickness of the runes, or of the outline.", { when: p => p.font === "runes" || p.outl }),
          S("lay", "Layout", [["line", "Lines"], ["circle", "Around a circle"], ["cell", "One glyph at a time"]], "line", "Lines: normal text. Around a circle: a magic circle. One glyph at a time: Index picks a letter of the text.", { struct: true }),
          R("rad", "Radius", 0.05, 0.5, 0.005, 0.36, "Radius of the circle, at the foot of the letters.", { when: p => p.lay === "circle" }), R("start", "Starts at°", -180, 180, 1, 90, "Middle of the text on the circle: 90 = top, 0 = right.", { when: p => p.lay === "circle" }), C("fit", "Spread all around", true, "Spaces the letters evenly over the whole circle.", { when: p => p.lay === "circle" }),
          R("index", "Index", 0, 63, 1, 0, "Which letter of the text is shown, starting at 0. After the last one it starts again. Animate it (◆) to change letters over time, or vary it (±) in a random atlas.", { softMax: 25, when: cell }), ...XFORM],
        code: c => { const q = `(xform(${c.in("uv")}, vec4(${c.p("offX")},${c.p("offY")},${c.p("scale")},${c.p("rot")}))+0.5)`, cnt = c.node.p.lay === "cell" ? Math.max(1, draw(c.node).canvas.count || 1) : 1;
          return `tx_draw(uImg${c.id}, ${q}, ${c.p("lay")}, ${c.p("index")}, ${cnt}.)`; } }
    };
  });
  if (AF.registerTextureGlsl) AF.registerTextureGlsl(`
float tx_draw(sampler2D s, vec2 uv, float lay, float idx, float n){ if(lay<1.5) return imageF(s,uv,1.,0.,1.);
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) return 0.; float i=mod(floor(idx+0.5),max(n,1.)); vec2 c=vec2(mod(i,8.),7.-floor(i/8.));
  return textureGrad(s,(c+uv)/8.,dFdx(uv)/8.,dFdy(uv)/8.).a; }
`);
})();
