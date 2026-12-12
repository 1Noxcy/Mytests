/* VFX All-in-One · mesh-uv.js — extension module (see mesh-core.js for the contract).
 * Owner: UV specialist. UV nodes (category "muv") + AF.uvView (UV layout drawing) + a rect/cell picker custom field.
 * Conventions: UV origin (0,0) bottom-left, V up (like the texture graph). Flipbook cell 0 = top-left, row-major (like Unreal SubUV).
 * Nodes never mutate their input: they return a shallow copy that shares positions/normals/indices and owns new uvs (or colors).
 * UV channel access goes through getUV/setUV so a second channel (uv2) can be added later with one parameter. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const TAU = Math.PI * 2, EPS = 1e-6;

  /* ======================= Helpers ======================= */
  const isMesh = v => !!(v && v.positions && v.indices);
  function needMesh(c) {
    const m = c.in("mesh");
    if (!isMesh(m)) throw new Error("Plug a mesh into the Mesh input.");
    return m;
  }
  function posBounds(p) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const x = p[i + k]; if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x; }
    if (!p.length) return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0], center: [0, 0, 0] };
    return { min: mn, max: mx, size: mx.map((v, k) => v - mn[k]), center: mx.map((v, k) => (v + mn[k]) / 2) };
  }
  function uvBounds(uv) {
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (let i = 0; i < uv.length; i += 2) { const u = uv[i], v = uv[i + 1]; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    if (!uv.length) return { u0: 0, v0: 0, u1: 1, v1: 1 };
    return { u0, v0, u1, v1 };
  }
  /* UVs of the mesh; when it has none, a planar front (XY) fit so every UV node still works. */
  function getUV(m, ch) {
    const nv = m.positions.length / 3;
    if (ch === 1 && m.uv2 && m.uv2.length === nv * 2) return m.uv2;
    if (m.uvs && m.uvs.length === nv * 2) return m.uvs; // UV 1 not there yet: start from UV 0
    const p = m.positions, b = posBounds(p), out = new Float32Array(nv * 2), s = Math.max(b.size[0], b.size[1]) || 1;
    for (let i = 0; i < nv; i++) { out[i * 2] = (p[i * 3] - b.min[0]) / s; out[i * 2 + 1] = (p[i * 3 + 1] - b.min[1]) / s; }
    return out;
  }
  const setUV = (m, uv, ch) => Object.assign({}, m, ch === 1 ? { uv2: uv } : { uvs: uv });
  const fadeMemo = new WeakMap();   // UV Fade: uv array -> last { idx, old colors, settings, out colors }
  const chOf = c => c.p("ch") === "1" ? 1 : 0;
  /* Connected pieces (union-find over triangles). Returns { comp: Int32Array(nv), count }. */
  const compMemo = new WeakMap();   // index array -> { nv, r } (result arrays are never modified)
  function components(m) {
    const e = compMemo.get(m.indices); if (e && e.nv === m.positions.length / 3) return e.r;
    const r = components0(m); compMemo.set(m.indices, { nv: m.positions.length / 3, r }); return r;
  }
  function components0(m) {
    const nv = m.positions.length / 3, par = new Int32Array(nv), idx = m.indices;
    for (let i = 0; i < nv; i++) par[i] = i;
    const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (let t = 0; t < idx.length; t += 3) {
      const a = find(idx[t]), b = find(idx[t + 1]), c = find(idx[t + 2]);
      if (a !== b) par[b] = a; const a2 = find(a); if (a2 !== c) par[c] = a2;
    }
    const comp = new Int32Array(nv), lab = new Int32Array(nv).fill(-1); let count = 0;
    for (let i = 0; i < nv; i++) { const r = find(i); if (lab[r] < 0) lab[r] = count++; comp[i] = lab[r]; }
    return { comp, count };
  }
  /* Rebuild a mesh from per-corner UVs (ntri*3 pairs): vertices are split only where a corner needs a different UV (seams, box faces). */
  function splitByCorner(m, cuv, ch) {
    const nv = m.positions.length / 3, idx = m.indices, nc = idx.length;
    const firstIdx = new Int32Array(nv).fill(-1), fu = new Float32Array(nv), fv = new Float32Array(nv);
    const extra = new Map(), newIdx = new Uint32Array(nc), sv = new Uint32Array(nc), su = new Float32Array(nc), svv = new Float32Array(nc);
    let n2 = 0;
    const q = x => Math.round(x * 1e5);
    for (let c = 0; c < nc; c++) {
      const vi = idx[c], u = cuv[c * 2], v = cuv[c * 2 + 1];
      if (firstIdx[vi] < 0) { firstIdx[vi] = n2; fu[vi] = u; fv[vi] = v; sv[n2] = vi; su[n2] = u; svv[n2] = v; newIdx[c] = n2++; continue; }
      if (Math.abs(fu[vi] - u) < 1e-5 && Math.abs(fv[vi] - v) < 1e-5) { newIdx[c] = firstIdx[vi]; continue; }
      const key = vi + "|" + q(u) + "|" + q(v); let k = extra.get(key);
      if (k === undefined) { k = n2++; extra.set(key, k); sv[k] = vi; su[k] = u; svv[k] = v; }
      newIdx[c] = k;
    }
    const P = new Float32Array(n2 * 3), N = m.normals ? new Float32Array(n2 * 3) : null, UV = new Float32Array(n2 * 2), C = m.colors ? new Float32Array(n2 * 4) : undefined;
    const other = ch === 1 ? m.uvs : m.uv2, O = other && other.length === nv * 2 ? new Float32Array(n2 * 2) : null; // the channel we don't write, remapped per vertex
    for (let i = 0; i < n2; i++) {
      const vi = sv[i];
      P[i * 3] = m.positions[vi * 3]; P[i * 3 + 1] = m.positions[vi * 3 + 1]; P[i * 3 + 2] = m.positions[vi * 3 + 2];
      if (N) { N[i * 3] = m.normals[vi * 3]; N[i * 3 + 1] = m.normals[vi * 3 + 1]; N[i * 3 + 2] = m.normals[vi * 3 + 2]; }
      if (C) for (let k = 0; k < 4; k++) C[i * 4 + k] = m.colors[vi * 4 + k];
      UV[i * 2] = su[i]; UV[i * 2 + 1] = svv[i];
      if (O) { O[i * 2] = other[vi * 2]; O[i * 2 + 1] = other[vi * 2 + 1]; }
    }
    const out = Object.assign({}, m, { positions: P, normals: N, indices: newIdx });
    out.uvs = ch === 1 ? (O || null) : UV;
    if (ch === 1) out.uv2 = UV; else if (O) out.uv2 = O; else delete out.uv2;
    if (C) out.colors = C; else delete out.colors;
    return out;
  }
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const smooth = x => x * x * (3 - 2 * x);

  /* ======================= Remap picker (custom field) ======================= */
  const PICK_CSS = "display:grid;gap:6px;justify-items:center;padding:2px 0 4px";
  function remapPicker({ node, p, onChange, beginEdit }) {
    const wrap = document.createElement("div"); wrap.style.cssText = PICK_CSS;
    wrap.dataset.tip = "Pick the part of the texture to use. Rectangle: drag to draw (snaps to 1/16, hold Shift for free). Flipbook cell / Trim row: click a cell or a row.";
    const cv = document.createElement("canvas"); const CSS = 232;
    cv.style.cssText = `width:${CSS}px;height:${CSS}px;max-width:100%;border-radius:12px;box-shadow:0 0 0 1px var(--line-2);cursor:crosshair;touch-action:none;display:block`;
    cv.setAttribute("aria-label", "Texture area picker");
    const cap = document.createElement("div"); cap.className = "hint"; cap.style.cssText = "font-family:var(--mono);font-size:11px;text-align:center";
    wrap.appendChild(cv); wrap.appendChild(cap);
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.height = Math.round(CSS * dpr);
    const g = cv.getContext("2d"), PAD = 10 * dpr, S = cv.width - PAD * 2;
    const rect = () => remapRect(p);
    function draw() {
      const W = cv.width; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W);
      g.fillStyle = "#0f1119"; g.fillRect(0, 0, W, W);
      drawChecker(g, PAD, PAD, S, S, 8);
      try { const sh = AF.app && AF.app.getTextureSheet && AF.app.getTextureSheet(); if (sh && sh.canvas && sh.canvas.width) { g.globalAlpha = .85; g.drawImage(sh.canvas, PAD, PAD, S, S); g.globalAlpha = 1; } } catch (e) {}
      const mode = p.mode, cols = Math.max(1, p.cols | 0), rows = mode === "row" ? Math.max(1, p.trimRows | 0) : Math.max(1, p.rows | 0);
      g.strokeStyle = "rgba(255,255,255,.14)"; g.lineWidth = dpr; g.beginPath();
      if (mode === "cell") for (let i = 1; i < cols; i++) { const x = PAD + S * i / cols; g.moveTo(x, PAD); g.lineTo(x, PAD + S); }
      if (mode !== "rect") for (let j = 1; j < rows; j++) { const y = PAD + S * j / rows; g.moveTo(PAD, y); g.lineTo(PAD + S, y); }
      if (mode === "rect") for (let i = 1; i < 4; i++) { const t = PAD + S * i / 4; g.moveTo(t, PAD); g.lineTo(t, PAD + S); g.moveTo(PAD, t); g.lineTo(PAD + S, t); }
      g.stroke();
      const r = rect(), x0 = PAD + r.u0 * S, x1 = PAD + r.u1 * S, y0 = PAD + (1 - r.v1) * S, y1 = PAD + (1 - r.v0) * S;
      g.fillStyle = "rgba(12,14,20,.55)"; // dim what is not used
      g.beginPath(); g.rect(PAD, PAD, S, S); g.rect(x1, y0, x0 - x1, y1 - y0); g.fill("evenodd");
      g.fillStyle = "rgba(154,136,255,.18)"; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.strokeStyle = "#9a88ff"; g.lineWidth = 2 * dpr; roundRect(g, x0, y0, x1 - x0, y1 - y0, 3 * dpr); g.stroke();
      g.strokeStyle = "rgba(154,136,255,.45)"; g.lineWidth = dpr; roundRect(g, PAD, PAD, S, S, 6 * dpr); g.stroke();
      if (mode === "cell" && cols * rows <= 64) {
        g.font = `600 ${9 * dpr}px JetBrains Mono, monospace`; g.fillStyle = "rgba(231,233,242,.55)"; g.textBaseline = "top";
        for (let i = 0; i < cols * rows; i++) g.fillText(String(i), PAD + S * (i % cols) / cols + 3 * dpr, PAD + S * Math.floor(i / cols) / rows + 3 * dpr);
      }
      cap.textContent = `U ${r.u0.toFixed(3)} → ${r.u1.toFixed(3)} · V ${r.v0.toFixed(3)} → ${r.v1.toFixed(3)}`;
    }
    const toUV = e => { const b = cv.getBoundingClientRect(), k = cv.width / b.width; return [clamp01(((e.clientX - b.left) * k - PAD) / S), clamp01(1 - ((e.clientY - b.top) * k - PAD) / S)]; };
    let drag = null;
    cv.addEventListener("pointerdown", e => {
      if (e.button !== 0) return; e.preventDefault(); beginEdit();
      const [u, v] = toUV(e);
      if (p.mode === "cell") { const cols = Math.max(1, p.cols | 0), rows = Math.max(1, p.rows | 0); p.cell = Math.min(rows - 1, Math.floor((1 - v) * rows)) * cols + Math.min(cols - 1, Math.floor(u * cols)); draw(); onChange(true); return; }
      if (p.mode === "row") { const rows = Math.max(1, p.trimRows | 0); p.row = Math.min(rows - 1, Math.floor((1 - v) * rows)); draw(); onChange(true); return; }
      cv.setPointerCapture(e.pointerId); drag = { u, v };
    });
    cv.addEventListener("pointermove", e => {
      if (!drag) return;
      const snap = x => e.shiftKey ? x : Math.round(x * 16) / 16;
      const [u, v] = toUV(e), a = snap(drag.u), b = snap(u), c = snap(drag.v), d = snap(v);
      p.uMin = Math.min(a, b); p.uMax = Math.max(a, b); p.vMin = Math.min(c, d); p.vMax = Math.max(c, d);
      if (p.uMax - p.uMin < 1 / 64) p.uMax = Math.min(1, p.uMin + 1 / 16);
      if (p.vMax - p.vMin < 1 / 64) p.vMax = Math.min(1, p.vMin + 1 / 16);
      draw(); onChange(false);
    });
    const end = () => { if (drag) { drag = null; onChange(true); } };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    // follow slider edits (they don't rebuild the drawer): redraw only when a value changed, stop once removed
    const texVer = () => { try { const sh = AF.app && AF.app.getTextureSheet && AF.app.getTextureSheet(); return sh ? sh.version : ""; } catch (e) { return ""; } };
    const sig = () => [p.mode, p.uMin, p.uMax, p.vMin, p.vMax, p.cols, p.rows, p.cell, p.trimRows, p.row, p.inset, texVer()].join();
    let last = "", seen = false, waited = 0;
    const watch = () => {
      if (wrap.isConnected) seen = true;
      else if (last && (seen || ++waited > 3)) return; // removed from the document (or never inserted): stop the loop
      const k = sig(); if (k !== last) { last = k; draw(); } requestAnimationFrame(watch);
    };
    watch();
    return wrap;
  }
  /* The target rectangle of the Remap node, in 0..1 UV space, inset applied. */
  function remapRect(p) {
    let u0 = 0, u1 = 1, v0 = 0, v1 = 1;
    if (p.mode === "cell") {
      const cols = Math.max(1, p.cols | 0), rows = Math.max(1, p.rows | 0), n = cols * rows, i = (((p.cell | 0) % n) + n) % n;
      const cx = i % cols, cy = Math.floor(i / cols);
      u0 = cx / cols; u1 = (cx + 1) / cols; v1 = 1 - cy / rows; v0 = 1 - (cy + 1) / rows;
    } else if (p.mode === "row") {
      const rows = Math.max(1, p.trimRows | 0), r = Math.min(rows - 1, Math.max(0, p.row | 0));
      v1 = 1 - r / rows; v0 = 1 - (r + 1) / rows;
    } else {
      u0 = Math.min(p.uMin, p.uMax); u1 = Math.max(p.uMin, p.uMax); v0 = Math.min(p.vMin, p.vMax); v1 = Math.max(p.vMin, p.vMax);
    }
    const ins = Math.max(0, Math.min(0.45, +p.inset || 0)), iu = (u1 - u0) * ins, iv = (v1 - v0) * ins;
    return { u0: u0 + iu, u1: u1 - iu, v0: v0 + iv, v1: v1 - iv };
  }

  /* ======================= Nodes ======================= */
  AF.registerMeshNodes(H => {
    const { R, S, C } = H;
    const MIN = [{ n: "mesh", t: "m", label: "Mesh" }], MOUT = [{ n: "out", t: "m", label: "Mesh" }];
    return {
      /* ---------- UV Transform ---------- */
      muvxform: { title: "UV Transform", cat: "muv", kw: "uv transform tile tiling repeat offset scroll rotate flip mirror swap texcoord scale",
        desc: "Tile, offset, rotate, flip or swap the UVs. Order: swap, flip, rotate, tile, offset (like TexCoord × Tiling + Offset in a material).",
        inputs: MIN, outputs: MOUT,
        params: [
          S("ch", "Channel", [["0", "UV 0 (main)"], ["1", "UV 1 (second)"]], "0", "Which UV set this node reads and writes. UV 0 = TexCoord[0] in Unreal (the main texture). UV 1 = TexCoord[1], e.g. a second mask that scrolls differently; it starts as a copy of UV 0."),
          R("tu", "Tile U", -16, 16, 0.05, 1, "How many times the texture repeats along U. 2 = it repeats twice along the slash; 0.5 = only the first half is used."),
          R("tv", "Tile V", -16, 16, 0.05, 1, "How many times the texture repeats along V (across the width). Usually keep 1 for slashes and trails."),
          R("ou", "Offset U", -2, 2, 0.01, 0, "Slides the texture along U. 0.25 = moves it a quarter of a tile. Whole numbers change nothing visible."),
          R("ov", "Offset V", -2, 2, 0.01, 0, "Slides the texture along V (across the width). 0.5 = half a tile."),
          R("rot", "Rotate°", -180, 180, 1, 0, "Turns the UVs around the pivot, in degrees. 90 = the texture runs across the strip instead of along it."),
          R("pu", "Pivot U", -1, 2, 0.01, 0.5, "Rotation center along U. 0.5, 0.5 = center of the 0–1 square."),
          R("pv", "Pivot V", -1, 2, 0.01, 0.5, "Rotation center along V. 0.5, 0.5 = center of the 0–1 square."),
          C("fu", "Flip U", false, "Mirrors the texture along U: the start of the slash becomes its end (reverses the direction)."),
          C("fv", "Flip V", false, "Mirrors the texture along V: the inner edge becomes the outer edge."),
          C("sw", "Swap U ↔ V", false, "Exchanges U and V: a texture that ran along the slash now runs across it.")],
        eval: c => {
          const m = needMesh(c), src = getUV(m, chOf(c)), out = new Float32Array(src.length);
          const tu = +c.p("tu"), tv = +c.p("tv"), ou = +c.p("ou"), ov = +c.p("ov"), pu = +c.p("pu"), pv = +c.p("pv");
          const sw = !!c.p("sw"), fu = !!c.p("fu"), fv = !!c.p("fv"), a = (+c.p("rot") || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
          let cu = 0.5, cvv = 0.5;
          if (fu || fv) { const b = uvBounds(src); cu = sw ? (b.v0 + b.v1) / 2 : (b.u0 + b.u1) / 2; cvv = sw ? (b.u0 + b.u1) / 2 : (b.v0 + b.v1) / 2; }
          for (let i = 0; i < src.length; i += 2) {
            let u = src[i], v = src[i + 1];
            if (sw) { const t = u; u = v; v = t; }
            if (fu) u = 2 * cu - u;
            if (fv) v = 2 * cvv - v;
            if (a) { const du = u - pu, dv = v - pv; u = pu + du * ca - dv * sa; v = pv + du * sa + dv * ca; }
            out[i] = u * tu + ou; out[i + 1] = v * tv + ov;
          }
          return setUV(m, out, chOf(c));
        } },

      /* ---------- UV Fit ---------- */
      muvfit: { title: "UV Fit (Normalize)", cat: "muv", kw: "uv fit normalize 0 1 unitize pack squeeze range bounds padding",
        desc: "Squeezes the current UVs back into the 0–1 square, with optional padding. Use it after a projection or UV by Length.",
        inputs: MIN, outputs: MOUT,
        params: [
          S("ch", "Channel", [["0", "UV 0 (main)"], ["1", "UV 1 (second)"]], "0", "Which UV set this node reads and writes. UV 0 = TexCoord[0] in Unreal (the main texture). UV 1 = TexCoord[1], e.g. a second mask that scrolls differently; it starts as a copy of UV 0."),
          S("mode", "Mode", [["stretch", "Stretch to fill"], ["aspect", "Keep proportions"]], "stretch", "Stretch fills the whole square (the texture may squash). Keep proportions scales U and V the same, so squares stay square."),
          S("axes", "Axes", [["both", "U and V"], ["u", "U only"], ["v", "V only"]], "both", "Which direction gets fitted. U only keeps V untouched (handy after tiling across the width)."),
          S("align", "Align", [["center", "Center"], ["start", "Bottom-left"]], "center", "Where the layout sits when it does not fill the whole square.", { when: p => p.mode === "aspect" }),
          R("pad", "Padding", 0, 0.25, 0.005, 0, "Empty margin kept inside the square, in UV units. 0.01 ≈ 10 px on a 1024 texture, avoids bleeding at the edges.")],
        eval: c => {
          const m = needMesh(c), src = getUV(m, chOf(c)), out = new Float32Array(src.length), b = uvBounds(src);
          const pad = Math.max(0, Math.min(0.45, +c.p("pad") || 0)), room = 1 - 2 * pad, ax = c.p("axes");
          const du = Math.max(b.u1 - b.u0, EPS), dv = Math.max(b.v1 - b.v0, EPS);
          let su = room / du, sv = room / dv, ou = pad, ov = pad;
          if (c.p("mode") === "aspect") {
            const s = room / (ax === "u" ? du : ax === "v" ? dv : Math.max(du, dv)); su = sv = s;
            if (c.p("align") !== "start") { ou = pad + (room - du * s) / 2; ov = pad + (room - dv * s) / 2; }
          }
          const doU = ax !== "v", doV = ax !== "u";
          for (let i = 0; i < src.length; i += 2) {
            out[i] = doU ? (src[i] - b.u0) * su + ou : src[i];
            out[i + 1] = doV ? (src[i + 1] - b.v0) * sv + ov : src[i + 1];
          }
          return setUV(m, out, chOf(c));
        } },

      /* ---------- UV by Length ---------- */
      muvlen: { title: "UV by Length", cat: "muv", kw: "uv length distance arc stretch texel density world size tiling even spacing slash trail ribbon",
        desc: "Makes U follow the real distance along the strip, so the texture keeps the same size on long and short parts. For strips and tubes whose U already runs along the length (swept curves).",
        inputs: MIN, outputs: MOUT,
        params: [
          S("ch", "Channel", [["0", "UV 0 (main)"], ["1", "UV 1 (second)"]], "0", "Which UV set this node reads and writes. UV 0 = TexCoord[0] in Unreal (the main texture). UV 1 = TexCoord[1], e.g. a second mask that scrolls differently; it starts as a copy of UV 0."),
          S("along", "Along", [["u", "U (default)"], ["v", "V"]], "u", "Which UV direction runs along the strip. Swept curves use U."),
          S("mode", "Mode", [["even", "Even 0 → 1"], ["world", "Fixed size (cm per tile)"], ["square", "Square texels (from width)"]], "even",
            "Even: still 0 → 1, but spread by distance (no bunching where points are close). Fixed size: one tile every N cm. Square texels: tile length = strip width, so the texture is never squashed."),
          R("texel", "Tile size cm", 1, 2000, 1, 100, "Length of one texture repeat in centimeters. 100 = the texture repeats every meter of slash.", { when: p => p.mode === "world" }),
          R("aspect", "Tile aspect", 0.1, 8, 0.05, 1, "Texture width ÷ height. 2 = a 2:1 texture (e.g. 1024×512), so one tile covers twice the strip width.", { when: p => p.mode === "square" }),
          C("whole", "Whole tiles", true, "Rounds the number of repeats so the texture ends exactly at the end of the strip (no cut tile).", { when: p => p.mode !== "even" }),
          C("per", "Each piece separately", true, "Separate pieces (merged meshes) each get their own measure. Off: one measure for the whole mesh.")],
        eval: c => {
          const m = needMesh(c), src = getUV(m, chOf(c)), out = new Float32Array(src);
          const nv = src.length / 2, p = m.positions, A = c.p("along") === "v" ? 1 : 0, B = 1 - A, mode = c.p("mode");
          const { comp, count } = c.p("per") === false ? { comp: new Int32Array(nv), count: 1 } : components(m);
          // cross-sections = vertices of one piece sharing the same U; sort by (piece, U, V) then walk the runs
          const ord = new Uint32Array(nv); for (let i = 0; i < nv; i++) ord[i] = i;
          const qu = new Float64Array(nv); for (let i = 0; i < nv; i++) qu[i] = Math.round(src[i * 2 + A] * 1e5);
          ord.sort((a, b) => (comp[a] - comp[b]) || (qu[a] - qu[b]) || (src[a * 2 + B] - src[b * 2 + B]));
          const gs = new Uint32Array(nv + 1), gx = new Float64Array(nv), gy = new Float64Array(nv), gz = new Float64Array(nv), gl = new Float64Array(nv);
          let ng = 0;
          for (let k = 0; k < nv; k++) { const i = ord[k]; if (!k || comp[i] !== comp[ord[k - 1]] || qu[i] !== qu[ord[k - 1]]) gs[ng++] = k; }
          gs[ng] = nv;
          const texel = Math.max(0.01, +c.p("texel") || 100), aspect = Math.max(0.01, +c.p("aspect") || 1), whole = c.p("whole") !== false;
          let g0 = 0;
          while (g0 < ng) {
            const piece = comp[ord[gs[g0]]]; let g1 = g0; while (g1 < ng && comp[ord[gs[g1]]] === piece) g1++;
            let s = 0, wSum = 0, vSum = 0;
            for (let g = g0; g < g1; g++) {
              let x = 0, y = 0, z = 0; const k0 = gs[g], k1 = gs[g + 1];
              for (let k = k0; k < k1; k++) { const i = ord[k] * 3; x += p[i]; y += p[i + 1]; z += p[i + 2]; }
              const nn = k1 - k0; x /= nn; y /= nn; z /= nn; gx[g] = x; gy[g] = y; gz[g] = z;
              if (g > g0) s += Math.hypot(x - gx[g - 1], y - gy[g - 1], z - gz[g - 1]);
              gl[g] = s;
              if (mode === "square" && nn > 1) { // cross-section length (strip width or tube perimeter) and its V span
                for (let k = k0 + 1; k < k1; k++) { const a = ord[k - 1] * 3, b = ord[k] * 3; wSum += Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]); }
                vSum += src[ord[k1 - 1] * 2 + B] - src[ord[k0] * 2 + B];
              }
            }
            const L = s;
            let tile = mode === "world" ? texel : mode === "square" && vSum > EPS && wSum > EPS ? (wSum / vSum) * aspect : (L || 1);
            if (mode !== "even" && whole && L > EPS) tile = L / Math.max(1, Math.round(L / tile));
            if (L > EPS) for (let g = g0; g < g1; g++) { const u = gl[g] / tile; for (let k = gs[g]; k < gs[g + 1]; k++) out[ord[k] * 2 + A] = u; }
            g0 = g1;
          }
          return setUV(m, out, chOf(c));
        } },

      /* ---------- UV Project ---------- */
      muvproj: { title: "UV Project", cat: "muv", kw: "uv project projection planar cylindrical spherical box triplanar cube world aligned unwrap",
        desc: "Replaces the UVs by projecting the texture from outside: planar (like a slide projector), cylindrical (wrapped around), spherical, box (each face from its best side) or polar (a round mesh unrolled into a rectangle).",
        inputs: MIN, outputs: MOUT,
        params: [
          S("ch", "Channel", [["0", "UV 0 (main)"], ["1", "UV 1 (second)"]], "0", "Which UV set this node reads and writes. UV 0 = TexCoord[0] in Unreal (the main texture). UV 1 = TexCoord[1], e.g. a second mask that scrolls differently; it starts as a copy of UV 0."),
          S("type", "Projection", [["planar", "Planar"], ["cyl", "Cylindrical"], ["sph", "Spherical"], ["box", "Box (6 sides)"], ["polar", "Polar (circle → rectangle)"]], "planar",
            "Planar: flat projection along one axis. Cylindrical: around an axis (tornadoes, tubes). Spherical: around the center (domes, explosions). Box: each face takes its best side (rocks, debris). Polar: a round mesh seen along the axis is unrolled into a rectangle, U around and V from the center to the edge (shockwaves, impacts, portals)."),
          S("axis", "Axis", [["z", "X (front)"], ["y", "Z (top)"], ["x", "Y (side)"]], "z", "Planar: the Unreal axis the texture is projected along (X = from the front, Z = from above, Y = from the side). Cylindrical: the axis it wraps around (Z = vertical).", { when: p => p.type === "planar" || p.type === "cyl" }),
          S("pc", "Center at", [["top", "Top (V = 1, like Blender)"], ["bottom", "Bottom (V = 0)"]], "top", "Polar: where the center of the circle lands in the UV rectangle. Top matches a Blender unwrap; the edge of the circle is then at the bottom. The circle is read along the mesh's thinnest direction (a flat disc lying down = seen from the top).", { when: p => p.type === "polar" }),
          R("useam", "Seam angle", 0, 360, 1, 0, "Polar: where the left and right edges of the UV rectangle meet, in degrees around the circle, with the same angles as Disc / Ring: lying flat 0 = Unreal +X, 90 = +Y; standing 0 = +Y, 90 = +Z. Same value as the disc's Start angle = no triangle cut.", { when: p => p.type === "polar" }),
          R("seamOld", "Seam (before v91)", -1, 360, 1, -1, "Internal: seam of a project saved before v91, kept so its UVs do not move.", { when: () => false }),
          S("fit", "Size", [["aspect", "Fit, keep ratio"], ["stretch", "Fit, stretch"], ["world", "World size (cm)"]], "aspect",
            "Fit: the mesh covers the 0–1 square once. World size: the texture repeats every N cm, so several meshes get the same texel size."),
          R("texel", "Tile size cm", 1, 2000, 1, 100, "Size of one texture repeat in centimeters, when Size is World size.", { when: p => p.fit === "world" }),
          R("su", "Scale U", -16, 16, 0.05, 1, "Multiplies U after projecting. 2 = the texture repeats twice."),
          R("sv", "Scale V", -16, 16, 0.05, 1, "Multiplies V after projecting. 2 = the texture repeats twice."),
          R("ou", "Offset U", -2, 2, 0.01, 0, "Slides the projected texture along U."),
          R("ov", "Offset V", -2, 2, 0.01, 0, "Slides the projected texture along V.")],
        eval: c => {
          const m = needMesh(c), ch = chOf(c), p = m.positions, idx = m.indices, nv = p.length / 3, b = posBounds(p), type = c.p("type"), axis = c.p("axis"), fit = c.p("fit");
          const su = +c.p("su"), sv = +c.p("sv"), ou = +c.p("ou"), ov = +c.p("ov"), texel = Math.max(0.01, +c.p("texel") || 100);
          const [cx, cy, cz] = b.center;
          // planar coordinates for a projection axis (and sign for box faces), relative to bounds min
          const planar = (i, ax, sg, o) => {
            const x = p[i * 3] - b.min[0], y = p[i * 3 + 1] - b.min[1], z = p[i * 3 + 2] - b.min[2];
            if (ax === "z") { o[0] = sg > 0 ? x : b.size[0] - x; o[1] = y; }
            else if (ax === "y") { o[0] = sg > 0 ? x : b.size[0] - x; o[1] = sg > 0 ? b.size[2] - z : z; }
            else { o[0] = sg > 0 ? b.size[2] - z : z; o[1] = y; }
          };
          const planeSize = ax => ax === "z" ? [b.size[0], b.size[1]] : ax === "y" ? [b.size[0], b.size[2]] : [b.size[2], b.size[1]];
          const scaleFor = (w, h) => {
            if (fit === "world") return [1 / texel, 1 / texel];
            if (fit === "stretch") return [1 / (w || 1), 1 / (h || 1)];
            const s = 1 / (Math.max(w, h) || 1); return [s, s];
          };
          const fin = (uv, i, u, v) => { uv[i] = u * su + ou; uv[i + 1] = v * sv + ov; };
          const tmp = [0, 0];
          if (type === "planar") {
            const [w, h] = planeSize(axis), [ku, kv] = scaleFor(w, h), uv = new Float32Array(nv * 2);
            const cu = fit === "aspect" ? (1 - w * ku) / 2 : 0, cv = fit === "aspect" ? (1 - h * kv) / 2 : 0;
            for (let i = 0; i < nv; i++) { planar(i, axis, 1, tmp); fin(uv, i * 2, tmp[0] * ku + cu, tmp[1] * kv + cv); }
            return setUV(m, uv, ch);
          }
          const nc = idx.length, cuv = new Float32Array(nc * 2);
          if (type === "box") {
            const w = Math.max(b.size[0], b.size[1], b.size[2]), [ku, kv] = scaleFor(w, w);
            for (let t = 0; t < nc; t += 3) {
              const a = idx[t] * 3, bb = idx[t + 1] * 3, cc = idx[t + 2] * 3;
              const ux = p[bb] - p[a], uy = p[bb + 1] - p[a + 1], uz = p[bb + 2] - p[a + 2], vx = p[cc] - p[a], vy = p[cc + 1] - p[a + 1], vz = p[cc + 2] - p[a + 2];
              const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, ax_ = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
              const ax = az >= ax_ && az >= ay ? "z" : ay >= ax_ ? "y" : "x", sg = (ax === "z" ? nz : ax === "y" ? ny : nx) >= 0 ? 1 : -1;
              for (let k = 0; k < 3; k++) { planar(idx[t + k], ax, sg, tmp); fin(cuv, (t + k) * 2, tmp[0] * ku, tmp[1] * kv); }
            }
            return splitByCorner(m, cuv, ch);
          }
          // cylindrical / spherical: angle around an axis, seam at the back (or bottom), fixed per triangle
          const sz = b.size, ax = type === "sph" ? "y" : type === "polar" ? (sz[1] <= sz[0] && sz[1] <= sz[2] ? "y" : sz[2] <= sz[0] ? "z" : "x") : axis;   // polar: seen along the thinnest side
          const along = ax === "x" ? 0 : ax === "y" ? 1 : 2, c0 = b.center;
          const polar = type === "polar", ang = new Float32Array(nv), hv = new Float32Array(nv), rad = new Float32Array(nv);
          let rSum = 0, rMax = 0, qx = cx, qy = cy, qz = cz;
          if (polar) {   // polar: true center of the surface (area-weighted), not the bounding box (odd segment counts are not symmetric)
            let A = 0, sx = 0, sy = 0, sz2 = 0;
            for (let t = 0; t < nc; t += 3) {
              const a = idx[t] * 3, bb = idx[t + 1] * 3, cc = idx[t + 2] * 3;
              const ux = p[bb] - p[a], uy = p[bb + 1] - p[a + 1], uz = p[bb + 2] - p[a + 2], vx = p[cc] - p[a], vy = p[cc + 1] - p[a + 1], vz = p[cc + 2] - p[a + 2];
              const ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
              A += ar; sx += ar * (p[a] + p[bb] + p[cc]) / 3; sy += ar * (p[a + 1] + p[bb + 1] + p[cc + 1]) / 3; sz2 += ar * (p[a + 2] + p[bb + 2] + p[cc + 2]) / 3;
            }
            if (A > EPS) { qx = sx / A; qy = sy / A; qz = sz2 / A; }
            // a vertex very close to that center (the tip of a fan, even after noise) becomes the exact center
            const pl = (i, X, Y, Z) => ax === "y" ? Math.hypot(X - p[i], Z - p[i + 2]) : ax === "z" ? Math.hypot(X - p[i], Y - p[i + 1]) : Math.hypot(Y - p[i + 1], Z - p[i + 2]);
            let best = -1, bd = Infinity; for (let i = 0; i < nv * 3; i += 3) { const d = pl(i, qx, qy, qz); if (d < bd) { bd = d; best = i; } }
            const half = 0.5 * Math.max(ax === "x" ? 0 : sz[0], ax === "y" ? 0 : sz[1], ax === "z" ? 0 : sz[2]);
            if (best >= 0 && bd < 0.06 * half) { qx = p[best]; qy = p[best + 1]; qz = p[best + 2]; }
          }
          let seamA = 0;
          if (polar) {   // Unreal angle of the seam -> angle in this projection plane (internal axes)
            const us = +c.p("useam") || 0, so = +c.p("seamOld"), d = ((us - (-90 - so)) % 360 + 360) % 360;
            seamA = (so >= 0 && (d < 1e-6 || d > 360 - 1e-6) ? so : ax === "y" ? -90 - us : ax === "z" ? 180 - us : us) * Math.PI / 180;
          }
          for (let i = 0; i < nv; i++) {
            const dx = p[i * 3] - qx, dy = p[i * 3 + 1] - qy, dz = p[i * 3 + 2] - qz;
            let a, r;
            if (polar) {   // angle from +X (the start of Disc / Ring), seam at "Seam angle"
              if (ax === "y") { a = Math.atan2(-dz, dx); r = Math.hypot(dx, dz); } else if (ax === "z") { a = Math.atan2(dy, dx); r = Math.hypot(dx, dy); } else { a = Math.atan2(dy, dz); r = Math.hypot(dz, dy); }
              let u = (a - seamA) / TAU; u -= Math.floor(u); ang[i] = u;
            } else {
            if (ax === "y") { a = Math.atan2(dx, dz); r = Math.hypot(dx, dz); }
            else if (ax === "z") { a = Math.atan2(dx, dy); r = Math.hypot(dx, dy); }
            else { a = Math.atan2(-dz, dy); r = Math.hypot(dz, dy); }
            ang[i] = a / TAU + 0.5; } rad[i] = r; rSum += r; if (r > rMax) rMax = r;
            if (type === "sph") { const R3 = Math.hypot(dx, dy, dz); hv[i] = R3 > EPS ? 0.5 + Math.asin(Math.max(-1, Math.min(1, dy / R3))) / Math.PI : 0.5; }
            else hv[i] = b.size[along] > EPS ? (p[i * 3 + along] - b.min[along]) / b.size[along] : 0;
          }
          if (polar) { const top = c.p("pc") !== "bottom"; for (let i = 0; i < nv; i++) { const q = rMax > EPS ? rad[i] / rMax : 0; hv[i] = top ? 1 - q : q; } }
          const rAvg = nv ? rSum / nv : 1;
          let ku = 1, kv = 1;
          if (fit === "world") { ku = TAU * rAvg / texel; kv = (type === "sph" ? Math.PI * rAvg : polar ? rMax : b.size[along]) / texel; }
          const pole = rMax * 1e-4 + EPS;
          const SEAM = 1e-4;
          if (polar) {   // polar: pick the turning direction so the texture is not mirrored (front faces = positive UV area)
            let pos = 0, neg = 0;
            for (let t = 0; t < nc; t += 3) {
              const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
              if (rad[i0] < pole || rad[i1] < pole || rad[i2] < pole) continue;
              const a0 = ang[i0], a1 = ang[i1], a2 = ang[i2]; if (Math.max(a0, a1, a2) - Math.min(a0, a1, a2) > 0.5) continue;
              const ar = (a1 - a0) * (hv[i2] - hv[i0]) - (hv[i1] - hv[i0]) * (a2 - a0); if (ar > 1e-12) pos++; else if (ar < -1e-12) neg++;
            }
            if (neg > pos) for (let i = 0; i < nv; i++) ang[i] = 1 - ang[i];
          }
          for (let t = 0; t < nc; t += 3) {
            const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
            const p0 = rad[i0] < pole, p1 = rad[i1] < pole, p2 = rad[i2] < pole;
            let u0 = ang[i0], u1 = ang[i1], u2 = ang[i2];
            // corners exactly on the seam (U 0 or 1 is ambiguous): put them on the side of the triangle's other corners
            const onS = u => u < SEAM || u > 1 - SEAM, s0 = !p0 && onS(u0), s1 = !p1 && onS(u1), s2 = !p2 && onS(u2);
            if (s0 || s1 || s2) {
              let sum = 0, cnt = 0;
              if (!p0 && !s0) { sum += u0; cnt++; } if (!p1 && !s1) { sum += u1; cnt++; } if (!p2 && !s2) { sum += u2; cnt++; }
              if (cnt) { const side = sum / cnt >= 0.5 ? 1 : 0; if (s0) u0 = side; if (s1) u1 = side; if (s2) u2 = side; }
            }
            // triangles that really cross the seam: unwrap past 1 (poles ignored, their angle is undefined)
            let mx = -1, mn = 2; if (!p0) { mx = Math.max(mx, u0); mn = Math.min(mn, u0); } if (!p1) { mx = Math.max(mx, u1); mn = Math.min(mn, u1); } if (!p2) { mx = Math.max(mx, u2); mn = Math.min(mn, u2); }
            if (mx - mn > 0.5) { if (u0 < 0.5) u0 += 1; if (u1 < 0.5) u1 += 1; if (u2 < 0.5) u2 += 1; }
            // poles / axis: the angle is undefined there, take the mean of the other corners
            if (p0 && !(p1 && p2)) u0 = p1 ? u2 : p2 ? u1 : (u1 + u2) / 2;
            if (p1 && !(p0 && p2)) u1 = p0 ? u2 : p2 ? u0 : (u0 + u2) / 2;
            if (p2 && !(p0 && p1)) u2 = p0 ? u1 : p1 ? u0 : (u0 + u1) / 2;
            fin(cuv, t * 2, u0 * ku, hv[i0] * kv); fin(cuv, t * 2 + 2, u1 * ku, hv[i1] * kv); fin(cuv, t * 2 + 4, u2 * ku, hv[i2] * kv);
          }
          void c0;
          return splitByCorner(m, cuv, ch);
        } },

      /* ---------- UV Remap Range ---------- */
      muvremap: { title: "UV Remap (Atlas / Cell)", cat: "muv", kw: "uv remap range atlas trim sheet subuv flipbook cell frame sub rect region crop",
        desc: "Squeezes the 0–1 UVs into one part of the texture: a free rectangle, one cell of a flipbook sheet, or one row of a trim sheet.",
        inputs: MIN, outputs: MOUT,
        params: [
          S("ch", "Channel", [["0", "UV 0 (main)"], ["1", "UV 1 (second)"]], "0", "Which UV set this node reads and writes. UV 0 = TexCoord[0] in Unreal (the main texture). UV 1 = TexCoord[1], e.g. a second mask that scrolls differently; it starts as a copy of UV 0."),
          S("mode", "Use", [["rect", "Rectangle"], ["cell", "Flipbook cell"], ["row", "Trim sheet row"]], "rect",
            "Rectangle: any area (min/max U and V). Flipbook cell: one frame of a cols × rows sheet. Trim sheet row: one horizontal band, full width."),
          { t: "custom", label: "Area", tip: "Pick the area visually.", render: remapPicker },
          R("uMin", "U min", 0, 1, 0.005, 0, "Left edge of the area used, 0 = left of the texture.", { when: p => p.mode === "rect" }),
          R("uMax", "U max", 0, 1, 0.005, 1, "Right edge of the area used, 1 = right of the texture.", { when: p => p.mode === "rect" }),
          R("vMin", "V min", 0, 1, 0.005, 0, "Bottom edge of the area used, 0 = bottom of the texture.", { when: p => p.mode === "rect" }),
          R("vMax", "V max", 0, 1, 0.005, 1, "Top edge of the area used, 1 = top of the texture.", { when: p => p.mode === "rect" }),
          R("cols", "Columns", 1, 16, 1, 4, "Number of frames across the sheet (Sub Image Size X in Unreal).", { when: p => p.mode === "cell" }),
          R("rows", "Rows", 1, 16, 1, 4, "Number of frames down the sheet (Sub Image Size Y in Unreal).", { when: p => p.mode === "cell" }),
          R("cell", "Cell index", 0, 63, 1, 0, "Which frame to use. 0 = top-left, then left to right, row by row (same order as Unreal SubUV).", { when: p => p.mode === "cell" }),
          R("trimRows", "Rows", 1, 32, 1, 4, "How many equal horizontal bands the trim sheet has.", { when: p => p.mode === "row" }),
          R("row", "Row index", 0, 31, 1, 0, "Which band to use. 0 = the top one.", { when: p => p.mode === "row" }),
          R("inset", "Inset", 0, 0.2, 0.002, 0, "Shrinks the area a little so mipmaps don't bleed from the neighbour cell. 0.02 = 2% of the area on each side."),
          C("fit", "Fit current UVs first", true, "Squeezes the incoming UVs into 0–1 before remapping, so tiled UVs (from UV by Length) stay inside the area. Off: 0–1 maps to the area, the rest goes outside.")],
        eval: c => {
          const m = needMesh(c), src = getUV(m, chOf(c)), out = new Float32Array(src.length), r = remapRect(c.node.p);
          let su = 1, sv = 1, ou = 0, ov = 0;
          if (c.p("fit") !== false) { const b = uvBounds(src); su = 1 / Math.max(b.u1 - b.u0, EPS); sv = 1 / Math.max(b.v1 - b.v0, EPS); ou = -b.u0 * su; ov = -b.v0 * sv; }
          const du = r.u1 - r.u0, dv = r.v1 - r.v0;
          for (let i = 0; i < src.length; i += 2) { out[i] = r.u0 + (src[i] * su + ou) * du; out[i + 1] = r.v0 + (src[i + 1] * sv + ov) * dv; }
          return setUV(m, out, chOf(c));
        } },

      /* ---------- UV Fade -> Vertex Color ---------- */
      muvfade: { title: "UV Fade → Vertex Color", cat: "muv", kw: "uv gradient fade vertex color alpha soft ends falloff mask opacity edge",
        desc: "Writes a soft fade into the vertex color, from the UVs: transparent ends along U, soft edges across V. In Unreal, multiply Opacity by the A output of a Vertex Color node.",
        inputs: MIN, outputs: MOUT,
        params: [
          S("ch", "Channel", [["0", "UV 0 (main)"], ["1", "UV 1 (second)"]], "0", "Which UV set drives the fade. UV 0 = TexCoord[0] in Unreal, UV 1 = TexCoord[1]."),
          R("fin", "Fade start", 0, 1, 0.01, 0.15, "Part of the length (U) that fades in at the start. 0.15 = the first 15% goes from transparent to opaque."),
          R("fout", "Fade end", 0, 1, 0.01, 0.3, "Part of the length (U) that fades out at the end. 0.3 = the last 30% fades to transparent (a slash tail)."),
          R("fside", "Edge fade (V)", 0, 0.5, 0.01, 0, "Softens both long edges of the strip (across V). 0.2 = 20% of the width fades on each side."),
          S("curve", "Curve", [["smooth", "Smooth"], ["linear", "Linear"], ["sharp", "Sharp (squared)"], ["soft", "Soft (square root)"]], "smooth", "Shape of the fade. Smooth is the usual choice; Sharp keeps the strip transparent longer."),
          S("range", "Measure", [["piece", "Each piece 0 → 1"], ["raw", "Raw UV (per tile)"]], "piece", "Each piece: the fade spans the whole strip even if its UVs are tiled. Raw UV: the fade repeats with every tile."),
          S("write", "Write to", [["a", "Alpha only"], ["rgb", "Color only (gray)"], ["rgba", "Color and alpha"]], "a", "Which vertex color channels receive the fade."),
          C("mult", "Multiply existing", true, "Multiplies with the vertex color already on the mesh. Off: replaces it."),
          C("inv", "Invert", false, "Opaque ends, transparent middle.")],
        eval: c => {
          const m = needMesh(c), src = getUV(m, chOf(c)), nv = src.length / 2, out = new Float32Array(nv * 4);
          const fin = +c.p("fin") || 0, fout = +c.p("fout") || 0, fside = +c.p("fside") || 0, curve = c.p("curve"), write = c.p("write"), mult = c.p("mult") !== false, inv = !!c.p("inv");
          const memoKey = [fin, fout, fside, curve, write, mult, inv, c.p("range") !== "raw"].join("|"), oldC = m.colors && m.colors.length === nv * 4 ? m.colors : null, pm = fadeMemo.get(src);
          if (pm && pm.idx === m.indices && pm.old === oldC && pm.key === memoKey) return Object.assign({}, m, { colors: pm.out });   // only positions changed upstream: same colors
          let comp = null, mins = null;
          if (c.p("range") !== "raw") {
            const cc = components(m); comp = cc.comp; mins = new Float32Array(cc.count * 4).fill(Infinity);
            for (let k = 0; k < cc.count; k++) { mins[k * 4 + 2] = -Infinity; mins[k * 4 + 3] = -Infinity; }
            for (let i = 0; i < nv; i++) { const k = comp[i] * 4, u = src[i * 2], v = src[i * 2 + 1]; if (u < mins[k]) mins[k] = u; if (v < mins[k + 1]) mins[k + 1] = v; if (u > mins[k + 2]) mins[k + 2] = u; if (v > mins[k + 3]) mins[k + 3] = v; }
          }
          const shape = x => { x = clamp01(x); return curve === "linear" ? x : curve === "sharp" ? x * x : curve === "soft" ? Math.sqrt(x) : smooth(x); };
          const old = m.colors && m.colors.length === nv * 4 ? m.colors : null;
          for (let i = 0; i < nv; i++) {
            let u = src[i * 2], v = src[i * 2 + 1];
            if (comp) { const k = comp[i] * 4; u = (u - mins[k]) / Math.max(mins[k + 2] - mins[k], EPS); v = (v - mins[k + 1]) / Math.max(mins[k + 3] - mins[k + 1], EPS); }
            else { u -= Math.floor(u); v -= Math.floor(v); }
            let f = 1;
            if (fin > 0) f *= shape(u / fin);
            if (fout > 0) f *= shape((1 - u) / fout);
            if (fside > 0) f *= shape(v / fside) * shape((1 - v) / fside);
            if (inv) f = 1 - f;
            const o = i * 4;
            for (let k = 0; k < 4; k++) {
              const base = old ? old[o + k] : 1, hit = k === 3 ? write !== "rgb" : write !== "a";
              out[o + k] = hit ? (mult ? base * f : f) : base;
            }
          }
          fadeMemo.set(src, { idx: m.indices, old: oldC, key: memoKey, out });
          return Object.assign({}, m, { colors: out });
        } }
    };
  });

  /* ======================= UV layout view ======================= */
  function roundRect(g, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawChecker(g, x, y, w, h, n) {
    g.fillStyle = "#1b1f2c"; g.fillRect(x, y, w, h); g.fillStyle = "#232838";
    for (let j = 0; j < n; j++) for (let i = (j & 1); i < n; i += 2) g.fillRect(x + w * i / n, y + h * j / n, w / n + .5, h / n + .5);
  }
  /* Default view: the 0–1 square plus every UV, clamped so a huge tiling doesn't make the square tiny. */
  function autoView(mesh, fit, channel) {
    let u0 = 0, v0 = 0, u1 = 1, v1 = 1; const uvs = mesh && (channel === 1 ? mesh.uv2 : mesh.uvs);
    if (fit !== "square" && uvs && uvs.length) {
      const b = uvBounds(uvs);
      u0 = Math.max(-3, Math.min(0, b.u0)); v0 = Math.max(-3, Math.min(0, b.v0)); u1 = Math.min(4, Math.max(1, b.u1)); v1 = Math.min(4, Math.max(1, b.v1));
    }
    return { cx: (u0 + u1) / 2, cy: (v0 + v1) / 2, span: Math.max(u1 - u0, v1 - v0) * 1.22 };
  }
  const FONT = `"Manrope", "Segoe UI", system-ui, sans-serif`;
  const pathMemo = new WeakMap();   // uv array -> edge paths in UV space (layouts never change once evaluated)
  function render(g, mesh, opts) {
    opts = opts || {};
    const cv = g.canvas, W = cv.width, Hh = cv.height;
    const dpr = opts.dpr || (cv.clientWidth ? W / cv.clientWidth : (window.devicePixelRatio || 1));
    const view = opts.view || autoView(mesh, opts.fit, opts.channel);
    const scale = Math.min(W, Hh) / view.span, ox = W / 2 - view.cx * scale, oy = Hh / 2 + view.cy * scale;
    const X = u => ox + u * scale, Y = v => oy - v * scale;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, Hh);
    roundRect(g, 0, 0, W, Hh, 12 * dpr); g.fillStyle = "#0c0e14"; g.fill(); g.clip();
    // outside: soft diagonal hatch
    g.strokeStyle = "rgba(255,255,255,.025)"; g.lineWidth = dpr; g.beginPath();
    for (let k = -Hh; k < W; k += 12 * dpr) { g.moveTo(k, Hh); g.lineTo(k + Hh, 0); }
    g.stroke();
    const sx0 = X(0), sy0 = Y(1), sz = scale;
    const tex = opts.texture && opts.texture.width ? opts.texture : null;
    const bg = opts.background || (tex ? "texture" : "checker");
    // texture repeats faintly outside the square (shows how tiling will look)
    if (bg === "texture" && tex && opts.tileOutside !== false) {
      const iu0 = Math.floor(view.cx - view.span), iu1 = Math.ceil(view.cx + view.span), iv0 = Math.floor(view.cy - view.span), iv1 = Math.ceil(view.cy + view.span);
      if ((iu1 - iu0) * (iv1 - iv0) <= 100) { g.globalAlpha = .22; for (let j = iv0; j < iv1; j++) for (let i = iu0; i < iu1; i++) if (i || j) g.drawImage(tex, X(i), Y(j + 1), sz, sz); g.globalAlpha = 1; }
    }
    // integer tile grid outside
    g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = dpr; g.beginPath();
    for (let i = Math.floor(view.cx - view.span); i <= Math.ceil(view.cx + view.span); i++) { g.moveTo(X(i), 0); g.lineTo(X(i), Hh); }
    for (let j = Math.floor(view.cy - view.span); j <= Math.ceil(view.cy + view.span); j++) { g.moveTo(0, Y(j)); g.lineTo(W, Y(j)); }
    g.stroke();
    // the 0–1 square
    g.save(); roundRect(g, sx0, sy0, sz, sz, 4 * dpr); g.clip();
    if (bg === "texture" && tex) { g.fillStyle = "#000"; g.fillRect(sx0, sy0, sz, sz); g.drawImage(tex, sx0, sy0, sz, sz); g.fillStyle = "rgba(12,14,20,.35)"; g.fillRect(sx0, sy0, sz, sz); }
    else if (bg === "checker") drawChecker(g, sx0, sy0, sz, sz, 8);
    else { g.fillStyle = "#161922"; g.fillRect(sx0, sy0, sz, sz); }
    g.strokeStyle = "rgba(255,255,255,.06)"; g.beginPath();
    for (let i = 1; i < 4; i++) { g.moveTo(X(i / 4), sy0); g.lineTo(X(i / 4), sy0 + sz); g.moveTo(sx0, Y(i / 4)); g.lineTo(sx0 + sz, Y(i / 4)); }
    g.stroke();
    const fb = opts.flipbook;
    if (fb && fb.cols > 0 && fb.rows > 0) {
      g.strokeStyle = "rgba(95,224,196,.55)"; g.lineWidth = dpr; g.beginPath();
      for (let i = 1; i < fb.cols; i++) { g.moveTo(X(i / fb.cols), sy0); g.lineTo(X(i / fb.cols), sy0 + sz); }
      for (let j = 1; j < fb.rows; j++) { g.moveTo(sx0, Y(j / fb.rows)); g.lineTo(sx0 + sz, Y(j / fb.rows)); }
      g.stroke();
      const cw = sz / fb.cols;
      if (cw > 18 * dpr && fb.cols * fb.rows <= 256) {
        g.font = `600 ${Math.min(11, cw / 4 / dpr) * dpr}px ${FONT}`; g.fillStyle = "rgba(95,224,196,.75)"; g.textBaseline = "top"; g.textAlign = "left";
        for (let k = 0; k < fb.cols * fb.rows; k++) g.fillText(String(k), sx0 + (k % fb.cols) * cw + 3 * dpr, sy0 + Math.floor(k / fb.cols) * sz / fb.rows + 3 * dpr);
      }
    }
    g.restore();
    roundRect(g, sx0, sy0, sz, sz, 4 * dpr); g.strokeStyle = "rgba(154,136,255,.55)"; g.lineWidth = 1.5 * dpr; g.stroke();
    // triangles
    const info = { triangles: 0, outside: 0, bounds: null, view, toScreen: (u, v) => [X(u) / dpr, Y(v) / dpr], toUV: (x, y) => [(x * dpr - ox) / scale, (oy - y * dpr) / scale] };
    const uv = mesh && (opts.channel === 1 ? mesh.uv2 : mesh.uvs), idx = mesh && mesh.indices;
    let msg = null;
    if (!mesh || !idx) msg = "No mesh";
    else if (!uv || !uv.length) msg = "This mesh has no UVs";
    else {
      // edges as separate segments (no joins): ~50x faster than closed sub-paths on CPU canvases. Fill (outside tint) uses triangles.
      const nt = idx.length / 3, lo = -1e-4, hi = 1 + 1e-4;
      info.triangles = nt; info.bounds = uvBounds(uv);
      const pc = pathMemo.get(uv), wantQ = !!(opts.quads && AF.mesh && AF.mesh.quadPairs);
      let inP, outP, outF;
      if (pc && pc.idx === idx && pc.quads === wantQ && (!wantQ || pc.pos === mesh.positions)) { ({ inP, outP, outF } = pc); info.outside = pc.outside; if (pc.nq != null) info.quads = pc.nq; }
      else {
      inP = new Path2D(); outP = new Path2D(); outF = new Path2D();
      // Quads: hide the diagonal of each pair of triangles that forms a quad, when both sides agree on its UVs (no UV seam along it)
      let skip = null;
      if (opts.quads && AF.mesh && AF.mesh.quadPairs) {
        const qd = AF.mesh.quadPairs(mesh); skip = new Int8Array(nt).fill(-1); let nq = 0;
        const eq = (i, j) => Math.abs(uv[i * 2] - uv[j * 2]) < 1e-6 && Math.abs(uv[i * 2 + 1] - uv[j * 2 + 1]) < 1e-6;
        for (let t = 0; t < nt; t++) { const u = qd.pair[t]; if (u < t) continue; const k = qd.diag[t], ku = qd.diag[u];
          const e0 = idx[t * 3 + k], e1 = idx[t * 3 + (k + 1) % 3], f0 = idx[u * 3 + ku], f1 = idx[u * 3 + (ku + 1) % 3];
          if (eq(e0, f1) && eq(e1, f0)) { skip[t] = k; skip[u] = ku; nq++; } }
        info.quads = nq;
      }
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t] * 2, b = idx[t + 1] * 2, c = idx[t + 2] * 2;
        const ua = uv[a], va = uv[a + 1], ub = uv[b], vb = uv[b + 1], uc = uv[c], vc = uv[c + 1];
        const out = ua < lo || ua > hi || va < lo || va > hi || ub < lo || ub > hi || vb < lo || vb > hi || uc < lo || uc > hi || vc < lo || vc > hi;
        const P = out ? outP : inP;
        const xa = ua, ya = va, xb = ub, yb = vb, xc = uc, yc = vc;   // UV space: the view transform is applied when stroking
        const sk = skip ? skip[t / 3] : -1;
        if (sk !== 0) { P.moveTo(xa, ya); P.lineTo(xb, yb); } if (sk !== 1) { P.moveTo(xb, yb); P.lineTo(xc, yc); } if (sk !== 2) { P.moveTo(xc, yc); P.lineTo(xa, ya); }
        if (out) { info.outside++; outF.moveTo(xa, ya); outF.lineTo(xb, yb); outF.lineTo(xc, yc); }
      }
      pathMemo.set(uv, { idx, quads: wantQ, pos: mesh.positions, inP, outP, outF, outside: info.outside, nq: info.quads });
      }
      const dense = nt > 6000 ? .45 : nt > 1500 ? .65 : .85;
      g.save(); g.setTransform(scale, 0, 0, -scale, ox, oy);   // UV -> canvas pixels (same mapping as X() / Y())
      if (opts.highlightOutside !== false && info.outside) { g.fillStyle = "rgba(255,143,107,.10)"; g.fill(outF); }
      g.lineWidth = (nt > 6000 ? 1 : Math.max(1, dpr)) / scale; g.lineCap = "butt";
      g.strokeStyle = `rgba(184,170,255,${dense})`; g.stroke(inP);
      if (info.outside) { g.strokeStyle = opts.highlightOutside !== false ? `rgba(255,143,107,${dense})` : `rgba(184,170,255,${dense})`; g.stroke(outP); }
      g.restore();
    }
    // labels
    const fs = 10.5 * dpr; g.font = `700 ${fs}px ${FONT}`; g.textBaseline = "alphabetic";
    g.fillStyle = "rgba(149,156,178,.9)";
    g.textAlign = "left"; g.fillText("0", sx0 + 3 * dpr, sy0 + sz + fs + 3 * dpr);
    g.textAlign = "right"; g.fillText("1", sx0 + sz - 2 * dpr, sy0 + sz + fs + 3 * dpr); g.fillText("1", sx0 - 4 * dpr, sy0 + fs);
    if (sz > 90 * dpr) {
      g.textAlign = "center"; g.fillStyle = "#9a88ff"; g.fillText("U →", sx0 + sz / 2, Math.min(Hh - 4 * dpr, sy0 + sz + fs + 3 * dpr));
      g.save(); g.translate(Math.max(fs, sx0 - 6 * dpr), sy0 + sz / 2); g.rotate(-Math.PI / 2); g.fillText("V →", 0, 0); g.restore();
    }
    if (opts.labels !== false) {
      let txt = msg;
      if (!txt) txt = (info.quads ? `${info.quads.toLocaleString("en-US")} quads · ${(info.triangles - 2 * info.quads).toLocaleString("en-US")} tris` : `${info.triangles.toLocaleString("en-US")} tris`) + (info.outside ? ` · ${Math.round(100 * info.outside / Math.max(1, info.triangles))}% outside 0–1` : "");
      g.font = `600 ${10.5 * dpr}px ${FONT}`; const tw = g.measureText(txt).width + 16 * dpr, th = 20 * dpr, px = W - tw - 8 * dpr, py = 8 * dpr;
      roundRect(g, px, py, tw, th, th / 2); g.fillStyle = "rgba(29,33,48,.92)"; g.fill();
      g.fillStyle = info.outside && !msg ? "#ff8f6b" : "#959cb2"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(txt, px + 8 * dpr, py + th / 2 + .5);
    }
    g.restore();
    return info;
  }
  AF.uvView = { render, autoView, remapRect };
  AF.uvTools = { getUV, uvBounds, components, splitByCorner };
})();
