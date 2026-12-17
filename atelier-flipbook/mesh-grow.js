/* VFX All-in-One · mesh-grow.js — extension module (see mesh-core.js for the contract). v92.
 * Growth / travelling scale along a mesh (vines, roots, a bulge running through a pipe), the witness mesh,
 * UV Skew (texture graph and mesh UVs), and two curves for roots (Vine wrap, Curve Noise).
 * Every result keeps the vertex count and order of its input, so the animation exports as a VAT.
 * Parameters speak Unreal axes (X forward, Y right, Z up); the computation runs in the internal Y-up space of mesh-geo.js.
 *
 * "Along the path" (s = 0 at the start, 1 at the end) and the centre of the cross-section at s come from:
 *   curve  : the curve plugged into the Path pin (closest point on it). Exact for a Sweep of that same curve.
 *   u / v  : the mesh UV (Sweep: U runs along the curve by length). Centre = average of the vertices at the same U (a tube ring).
 *   X Y Z  : an Unreal axis. Centre = average of the vertices in the same slice.
 * The node scales each vertex away from (or toward) that centre: the cross-section grows or shrinks, the length does not slide. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const num = (v, d) => (v === undefined || v === null || v === "" || isNaN(+v)) ? d : +v;
  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
  const toUE = (x, y, z) => [z, -x, y], fromUE = (X, Y, Z) => [-Y, Z, X];
  const UAXI = { X: [2, 1], Y: [0, -1], Z: [1, 1] };   // Unreal axis -> [internal index, sign]
  const easeF = (k, x) => { x = clamp(x, 0, 1); return k === "in" ? x * x : k === "out" ? 1 - (1 - x) * (1 - x) : k === "inout" ? x * x * (3 - 2 * x) : x; };
  const G = () => AF.meshGeo;

  /* ======================= profile curves (keys [x, y, mode]) =======================
   * Same tangents as the Curve Editor of the animation (Unreal's): mode 0 auto, 1 linear, 2 constant, 3 flat.
   * Stored as numbers only (custom fields keep numbers / arrays). */
  const KMODE = ["auto", "linear", "constant", "flat"];
  const profMemo = new WeakMap();
  function profKeys(arr, def) {
    const a = Array.isArray(arr) && arr.length >= 2 ? arr : def;
    let k = profMemo.get(a);
    if (!k) { k = a.map(q => { const o = [clamp(num(q[0], 0), 0, 1), num(q[1], 0)], m = KMODE[q[2] | 0]; if (m && m !== "auto") o[2] = m; else o[2] = "auto"; return o; }).sort((x, y) => x[0] - y[0]); profMemo.set(a, k); }
    return k;
  }
  /* table of 257 samples, so a big mesh does not run the spline per vertex */
  const tabMemo = new WeakMap();
  function profTable(arr, def) {
    const a = Array.isArray(arr) && arr.length >= 2 ? arr : def;
    let t = tabMemo.get(a); if (t) return t;
    const k = profKeys(a, def); t = new Float32Array(257);
    for (let i = 0; i <= 256; i++) t[i] = AF.anim.keysAt(k, i / 256, false, "smooth");
    tabMemo.set(a, t); return t;
  }
  const tab = (t, x) => { x = clamp(x, 0, 1) * 256; const i = Math.min(255, x | 0), f = x - i; return t[i] + (t[i + 1] - t[i]) * f; };

  let cssDone = false;
  function injectCss() {
    if (cssDone || typeof document === "undefined") return; cssDone = true;
    const s = document.createElement("style");
    s.textContent = `.agr-pf{display:grid;gap:6px}
.agr-pf .agr-top{display:flex;align-items:center;gap:6px}
.agr-pf .agr-top b{font-size:12px;font-weight:700;color:var(--muted,#9b9ba3)}
.agr-pf .agr-top .btn{padding:3px 9px;font-size:12px}
.agr-pf canvas,.agr-big canvas{width:100%;display:block;border-radius:var(--r-md,12px);background:var(--field,#121214);border:1px solid var(--line,#27272c);touch-action:none;cursor:crosshair}
.agr-pf canvas{height:130px}
.agr-pf .agr-modes{display:flex;gap:4px;flex-wrap:wrap}.agr-pf .agr-modes .btn,.agr-big .agr-modes .btn{padding:2px 8px;font-size:11px}
.agr-pf .agr-modes .btn.on,.agr-big .agr-modes .btn.on{background:var(--accent,#9a88ff);color:#0e0e10}
.agr-ov{position:fixed;inset:0;z-index:9000;background:rgba(7,7,9,.62);display:grid;place-items:center}
.agr-big{width:min(1100px,92vw);height:min(640px,82vh);background:var(--panel,#18181b);border:1px solid var(--line-2,#35353c);border-radius:16px;display:grid;grid-template-rows:auto 1fr auto;gap:8px;padding:12px}
.agr-big .agr-h{display:flex;gap:8px;align-items:center}.agr-big .agr-h .sp{flex:1}
.agr-big canvas{height:100%}
.agr-big .agr-help{font-size:11.5px;color:var(--dim,#6c6c75)}
.agr-file{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.agr-file .btn{padding:4px 11px;font-size:12px}.agr-file span{font-size:11.5px;color:var(--muted,#9b9ba3)}`;
    document.head.appendChild(s);
  }

  /* One editor drawn in a canvas: used small in the drawer and big in the ⤢ window.
     Middle-click or double-click empty space: add a key. Drag: move. Double-click or right-click a key: remove it.
     Wheel: zoom (big window), middle-drag on empty space: pan. Ends can be locked in x. */
  function profEditor(cv, st, opt, changed, beginEdit, big) {
    const view = { x0: -0.04, x1: 1.04, y0: opt.yMin, y1: opt.yMax };
    let sel = -1, drag = -1, pan = null, dpr = 1, W = 0, H = 0;
    const PADL = big ? 48 : 30, PADB = big ? 24 : 16, PADT = 8, PADR = 10;
    const X = x => PADL + (x - view.x0) / (view.x1 - view.x0) * (W - PADL - PADR), Y = y => PADT + (view.y1 - y) / (view.y1 - view.y0) * (H - PADT - PADB);
    const IX = px => view.x0 + (px - PADL) / (W - PADL - PADR) * (view.x1 - view.x0), IY = py => view.y1 - (py - PADT) / (H - PADT - PADB) * (view.y1 - view.y0);
    const keys = () => st.get();
    function draw() {
      const r = cv.getBoundingClientRect(); if (!r.width) return;
      dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.fillStyle = window.AF.acc(.05); g.fillRect(X(0), PADT, X(1) - X(0), H - PADT - PADB);
      g.lineWidth = 1; g.font = "10px var(--mono, monospace)"; g.fillStyle = "#9b9ba3"; g.textBaseline = "middle";
      const nice = sp => { const p = Math.pow(10, Math.floor(Math.log10(sp))), q = sp / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; };
      const vs = nice((view.y1 - view.y0) / (big ? 6 : 3)); g.textAlign = "right";
      for (let v = Math.ceil(view.y0 / vs) * vs; v <= view.y1 + 1e-9; v += vs) { const y = Math.round(Y(v)) + 0.5; g.strokeStyle = Math.abs(v) < 1e-9 ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.06)"; g.beginPath(); g.moveTo(PADL, y); g.lineTo(W - PADR, y); g.stroke(); g.fillText(+v.toFixed(3), PADL - 4, y); }
      const hs = nice((view.x1 - view.x0) / (big ? 10 : 4)); g.textAlign = "center"; g.textBaseline = "top";
      for (let v = Math.ceil(view.x0 / hs) * hs; v <= view.x1 + 1e-9; v += hs) { const x = Math.round(X(v)) + 0.5; g.strokeStyle = "rgba(255,255,255,.05)"; g.beginPath(); g.moveTo(x, PADT); g.lineTo(x, H - PADB); g.stroke(); g.fillText(+v.toFixed(2), x, H - PADB + 3); }
      if (opt.xHint) { g.textAlign = "left"; g.fillStyle = "rgba(255,255,255,.35)"; g.fillText(opt.xHint, PADL + 4, PADT + 2); }
      const k = profKeys(keys(), opt.def);
      g.strokeStyle = "#5fe0c4"; g.lineWidth = 2.2; g.beginPath();
      for (let i = 0; i <= 200; i++) { const x = i / 200, y = AF.anim.keysAt(k, x, false, "smooth"); i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)); } g.stroke();
      keys().forEach((q, i) => { g.beginPath(); g.arc(X(q[0]), Y(q[1]), i === sel ? 5.5 : 4.2, 0, TAU); g.fillStyle = i === sel ? window.AF.acc() : "#ececef"; g.fill(); g.lineWidth = 2; g.strokeStyle = "rgba(14,14,16,.9)"; g.stroke(); });
      if (st.onSel) st.onSel(sel);
    }
    const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pick = (x, y) => { let b = -1, bd = 10; keys().forEach((q, i) => { const d = Math.hypot(X(q[0]) - x, Y(q[1]) - y); if (d < bd) { bd = d; b = i; } }); return b; };
    const add = (x, y) => {
      const a = keys(); if (a.length >= 32) return;
      const kx = +clamp(IX(x), 0, 1).toFixed(4), ky = +IY(y).toFixed(4); beginEdit();
      a.push([kx, ky, 0]); a.sort((p, q) => p[0] - q[0]); sel = a.findIndex(q => q[0] === kx && q[1] === ky); st.set(a); changed(); draw();
    };
    const del = i => { const a = keys(); if (a.length <= 2) return; beginEdit(); a.splice(i, 1); sel = -1; st.set(a); changed(); draw(); };
    cv.addEventListener("pointerdown", e => {
      const [x, y] = loc(e), i = pick(x, y);
      if (e.button === 1) { e.preventDefault(); if (i < 0 && !big) { add(x, y); return; } if (i < 0) { pan = { x, y, v: Object.assign({}, view), moved: false }; cv.setPointerCapture(e.pointerId); } return; }
      if (e.button === 2) { if (i >= 0) { e.preventDefault(); del(i); } return; }
      if (e.button !== 0) return;
      sel = i; if (i >= 0) { beginEdit(); drag = i; cv.setPointerCapture(e.pointerId); e.preventDefault(); } draw();
    });
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("pointermove", e => {
      const [x, y] = loc(e);
      if (pan) { const dx = (x - pan.x) / (W - PADL - PADR) * (pan.v.x1 - pan.v.x0), dy = (y - pan.y) / (H - PADT - PADB) * (pan.v.y1 - pan.v.y0);
        if (Math.abs(x - pan.x) + Math.abs(y - pan.y) > 3) pan.moved = true;
        view.x0 = pan.v.x0 - dx; view.x1 = pan.v.x1 - dx; view.y0 = pan.v.y0 + dy; view.y1 = pan.v.y1 + dy; draw(); return; }
      if (drag < 0) return;
      const a = keys(), q = a[drag], last = a.length - 1; let kx = clamp(IX(x), 0, 1), ky = IY(y);
      if (e.shiftKey) { kx = Math.round(kx * 20) / 20; ky = Math.round(ky * 20) / 20; }
      if (opt.lockEnds && (drag === 0 || drag === last)) kx = drag === 0 ? 0 : 1;
      else { const lo = drag > 0 ? a[drag - 1][0] + 0.002 : 0, hi = drag < last ? a[drag + 1][0] - 0.002 : 1; kx = clamp(kx, lo, hi); }
      q[0] = +kx.toFixed(4); q[1] = +clamp(ky, opt.yMin - 4, opt.yMax + 4).toFixed(4); st.set(a); changed(); draw();
    });
    const end = e => { if (pan && !pan.moved && e && e.button === 1) { const [x, y] = loc(e); add(x, y); } drag = -1; pan = null; };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", () => { drag = -1; pan = null; });
    cv.addEventListener("dblclick", e => { e.preventDefault(); const [x, y] = loc(e), i = pick(x, y); if (i >= 0) del(i); else add(x, y); });
    if (big) cv.addEventListener("wheel", e => { e.preventDefault(); const [x, y] = loc(e), f = Math.exp(e.deltaY * 0.0015), cx = IX(x), cy = IY(y);
      if (!e.shiftKey) { view.y0 = cy + (view.y0 - cy) * f; view.y1 = cy + (view.y1 - cy) * f; }
      if (!e.ctrlKey) { view.x0 = cx + (view.x0 - cx) * f; view.x1 = cx + (view.x1 - cx) * f; } draw(); }, { passive: false });
    const keydown = e => { if ((e.key === "Delete" || e.key === "Backspace") && sel >= 0 && document.activeElement === cv) { e.preventDefault(); del(sel); } };
    cv.tabIndex = 0; cv.addEventListener("keydown", keydown);
    return { draw, setMode: m => { const a = keys(); if (sel < 0 || !a[sel]) return; beginEdit(); a[sel][2] = m; st.set(a); changed(); draw(); },
      fit: () => { let lo = opt.yMin, hi = opt.yMax; keys().forEach(q => { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }); const m = (hi - lo) * 0.08; view.x0 = -0.04; view.x1 = 1.04; view.y0 = lo - m; view.y1 = hi + m; draw(); },
      sel: () => sel };
  }
  /* custom field: f = profField(k, { label, def, yMin, yMax, lockEnds, xHint, tip }) */
  function profField(k, opt) {
    return { t: "custom", k, label: opt.label, tip: opt.tip, when: opt.when, render: ({ node, p, onChange, beginEdit }) => {
      injectCss();
      if (!Array.isArray(p[k]) || p[k].length < 2) p[k] = opt.def.map(q => q.slice());
      const wrap = document.createElement("div"); wrap.className = "agr-pf";
      wrap.innerHTML = `<div class="agr-top"><b></b><span style="flex:1"></span><button class="btn" data-a="reset" data-tip="Back to the default shape.">Reset</button><button class="btn icon" data-a="big" aria-label="Open the big curve editor" data-tip="Big Curve Editor (like Unreal's): middle-click to add a key, drag to move it, wheel to zoom, middle-drag to pan.">⤢</button></div>
        <canvas aria-label="${opt.label} curve"></canvas><div class="agr-modes"></div>`;
      wrap.querySelector("b").textContent = opt.label;
      const cv = wrap.querySelector("canvas"), modes = wrap.querySelector(".agr-modes");
      const st = { get: () => p[k], set: a => { p[k] = a.map(q => q.slice()); } };   // a new array each time: the curve and the mesh are cached per array (WeakMap), an edit in place kept the old curve
      const changed = () => onChange(false);
      const ed = profEditor(cv, st, opt, changed, beginEdit, false);
      const MB = [["Auto", 0, "Smooth tangents through the key (Unreal's Auto)."], ["Linear", 1, "Straight line to the next key."], ["Constant", 2, "Holds the value until the next key (a step)."], ["Flat", 3, "Flat tangent: eases in and out of the key."]];
      modes.innerHTML = MB.map(m => `<button class="btn" data-m="${m[1]}" data-tip="${m[2]} Applies to the selected key.">${m[0]}</button>`).join("");
      st.onSel = i => { modes.querySelectorAll("button").forEach(b => { b.disabled = i < 0; b.classList.toggle("on", i >= 0 && p[k][i] && (p[k][i][2] | 0) === +b.dataset.m); }); };
      modes.onclick = e => { const b = e.target.closest("button"); if (b) ed.setMode(+b.dataset.m); };
      wrap.querySelector("[data-a=reset]").onclick = () => { beginEdit(); p[k] = opt.def.map(q => q.slice()); changed(); ed.draw(); };
      wrap.querySelector("[data-a=big]").onclick = () => openBig(node, p, k, opt, beginEdit, () => { changed(); ed.draw(); });
      requestAnimationFrame(ed.draw);
      if (typeof ResizeObserver !== "undefined") { const ro = new ResizeObserver(() => { if (!wrap.isConnected) { ro.disconnect(); return; } ed.draw(); }); ro.observe(cv); }
      return wrap;
    } };
  }
  function openBig(node, p, k, opt, beginEdit, changed) {
    const ov = document.createElement("div"); ov.className = "agr-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Curve editor");
    ov.innerHTML = `<div class="agr-big"><div class="agr-h"><b>Curve Editor</b><span class="agr-t" style="color:var(--muted,#9b9ba3)"></span><span class="sp"></span><span class="agr-modes"></span>
      <button class="btn" data-a="fit" data-tip="Frame all (F)">Frame all</button><button class="btn icon" data-a="x" aria-label="Close (Esc)">×</button></div>
      <canvas></canvas><div class="agr-help">Middle-click or double-click: add a key · Click: select · Drag: move (Shift: snap) · Double-click / right-click a key or Delete: remove · Wheel: zoom (Ctrl: value, Shift: position) · Middle-drag: pan · F: frame all · Esc: close</div></div>`;
    document.body.appendChild(ov);
    const d = AF.app && AF.app.DEFS[node.type];
    ov.querySelector(".agr-t").textContent = `${d ? d.title : node.type} · ${opt.label}`;
    const cv = ov.querySelector("canvas"), modes = ov.querySelector(".agr-modes");
    const st = { get: () => p[k], set: a => { p[k] = a.map(q => q.slice()); } };   // a new array each time: the curve and the mesh are cached per array (WeakMap), an edit in place kept the old curve
    const ed = profEditor(cv, st, opt, changed, beginEdit, true);
    modes.innerHTML = [["Auto", 0], ["Linear", 1], ["Constant", 2], ["Flat", 3]].map(m => `<button class="btn" data-m="${m[1]}">${m[0]}</button>`).join("");
    st.onSel = i => modes.querySelectorAll("button").forEach(b => { b.disabled = i < 0; b.classList.toggle("on", i >= 0 && p[k][i] && (p[k][i][2] | 0) === +b.dataset.m); });
    modes.onclick = e => { const b = e.target.closest("button"); if (b) ed.setMode(+b.dataset.m); };
    const close = () => { ov.remove(); window.removeEventListener("keydown", kd, true); };
    const kd = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } else if ((e.key === "f" || e.key === "F") && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); ed.fit(); } };
    window.addEventListener("keydown", kd, true);
    ov.querySelector("[data-a=x]").onclick = close; ov.querySelector("[data-a=fit]").onclick = () => ed.fit();
    ov.addEventListener("pointerdown", e => { if (e.target === ov) close(); });
    requestAnimationFrame(() => { ed.fit(); cv.focus(); });
  }

  /* ======================= along the path =======================
   * info = { s: Float32Array (0..1 per vertex), c: Float32Array (centre per vertex, xyz), at(s, out) centre at s, len (cm) } */
  const alongMemo = new WeakMap();
  function polyline(cv) {
    const pts = cv.points, n = pts.length, closed = !!cv.closed, spans = closed ? n : n - 1, cum = new Float64Array(spans + 1);
    for (let i = 0; i < spans; i++) { const a = pts[i], b = pts[(i + 1) % n]; cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
    return { pts, n, spans, cum, L: cum[spans] };
  }
  function alongInfo(m, mode, curve) {
    let per = alongMemo.get(m.positions); if (!per) { per = []; alongMemo.set(m.positions, per); }
    const hit = per.find(e => e.mode === mode && e.curve === curve && e.uvs === m.uvs); if (hit) return hit.info;
    const info = mode === "curve" ? alongCurve(m, curve) : alongBins(m, mode);
    per.push({ mode, curve, uvs: m.uvs, info }); if (per.length > 6) per.shift();
    return info;
  }
  function alongCurve(m, cv) {
    const pl = polyline(cv); if (!(pl.L > 1e-6)) throw new Error("The Path curve has no length.");
    const P = m.positions, nv = P.length / 3, s = new Float32Array(nv), c = new Float32Array(nv * 3), pts = pl.pts;
    // spatial grid over the segments: each vertex only tests the segments of nearby cells (grows the search when empty)
    const segs = []; for (let i = 0; i < pl.spans; i++) segs.push(i);
    const b = AF.mesh.bounds(m), cell = Math.max(pl.L / Math.max(8, Math.min(256, pl.spans)), 1e-3) * 2;
    const key = (x, y, z) => Math.floor(x / cell) + "," + Math.floor(y / cell) + "," + Math.floor(z / cell), grid = new Map();
    for (const i of segs) { const a = pts[i], q = pts[(i + 1) % pl.n], st = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]) / (cell * 0.5)));
      for (let k = 0; k <= st; k++) { const f = k / st, kk = key(a[0] + (q[0] - a[0]) * f, a[1] + (q[1] - a[1]) * f, a[2] + (q[2] - a[2]) * f); let l = grid.get(kk); if (!l) grid.set(kk, l = new Set()); l.add(i); } }
    void b;
    const test = (i, x, y, z, best) => { const a = pts[i], q = pts[(i + 1) % pl.n], dx = q[0] - a[0], dy = q[1] - a[1], dz = q[2] - a[2], l2 = dx * dx + dy * dy + dz * dz || 1e-12;
      const f = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2, 0, 1), px = a[0] + dx * f, py = a[1] + dy * f, pz = a[2] + dz * f, d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
      if (d < best.d) { best.d = d; best.i = i; best.f = f; best.x = px; best.y = py; best.z = pz; } };
    const best = { d: Infinity, i: 0, f: 0, x: 0, y: 0, z: 0 };
    for (let v = 0; v < nv; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      best.d = Infinity; let found = false;
      for (let r = 1; r <= 3 && !found; r++) {
        const seen = new Set();
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const l = grid.get((cx + i) + "," + (cy + j) + "," + (cz + k)); if (l) l.forEach(sg => { if (!seen.has(sg)) { seen.add(sg); test(sg, x, y, z, best); } }); }
        found = best.d < Infinity;
      }
      if (!found) for (const i of segs) test(i, x, y, z, best);
      const d = pl.cum[best.i] + (pl.cum[best.i + 1] - pl.cum[best.i]) * best.f;
      s[v] = d / pl.L; c[v * 3] = best.x; c[v * 3 + 1] = best.y; c[v * 3 + 2] = best.z;
    }
    const at = (u, o) => { const d = clamp(u, 0, 1) * pl.L; let i = 0; while (i < pl.spans - 1 && pl.cum[i + 1] < d) i++;
      const a = pts[i], q = pts[(i + 1) % pl.n], sp = pl.cum[i + 1] - pl.cum[i], f = sp > 0 ? clamp((d - pl.cum[i]) / sp, 0, 1) : 0;
      o[0] = a[0] + (q[0] - a[0]) * f; o[1] = a[1] + (q[1] - a[1]) * f; o[2] = a[2] + (q[2] - a[2]) * f; return o; };
    return { s, c, at, len: pl.L };
  }
  function alongBins(m, mode) {
    const P = m.positions, nv = P.length / 3, s = new Float32Array(nv), c = new Float32Array(nv * 3);
    if (mode === "u" || mode === "v") {
      if (!m.uvs || m.uvs.length < nv * 2) throw new Error("This mesh has no UVs: choose an axis or plug the curve into Path.");
      const o = mode === "u" ? 0 : 1; let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < nv; i++) { const v = m.uvs[i * 2 + o]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const sp = hi - lo; if (!(sp > 1e-9)) throw new Error("The " + mode.toUpperCase() + " coordinate is the same everywhere: choose another direction.");
      for (let i = 0; i < nv; i++) s[i] = (m.uvs[i * 2 + o] - lo) / sp;
    } else {
      const a = UAXI[mode] || UAXI.Z; let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < nv; i++) { const v = P[i * 3 + a[0]] * a[1]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const sp = hi - lo; if (!(sp > 1e-9)) throw new Error("The mesh is flat along " + mode + ": choose another direction.");
      for (let i = 0; i < nv; i++) s[i] = (P[i * 3 + a[0]] * a[1] - lo) / sp;
    }
    // slices: exact rings when the mesh is built in rings (Sweep, Cylinder), average of a thin slice otherwise
    const K = Math.max(16, Math.min(1024, Math.round(Math.sqrt(nv) * 4))), acc = new Float64Array(K * 4), ss = new Float64Array(K);
    const seen = new Set();   // vertices at the same place (UV seams, normal splits) count once, or the centre would lean toward the seam
    for (let i = 0; i < nv; i++) { const b = Math.min(K - 1, Math.floor(s[i] * K)), key = b + ":" + Math.round(P[i * 3] * 1e3) + "," + Math.round(P[i * 3 + 1] * 1e3) + "," + Math.round(P[i * 3 + 2] * 1e3);
      if (seen.has(key)) continue; seen.add(key); acc[b * 4] += P[i * 3]; acc[b * 4 + 1] += P[i * 3 + 1]; acc[b * 4 + 2] += P[i * 3 + 2]; acc[b * 4 + 3]++; ss[b] += s[i]; }
    const BS = [], BC = [];
    for (let b = 0; b < K; b++) if (acc[b * 4 + 3]) { const n = acc[b * 4 + 3]; BS.push(ss[b] / n); BC.push(acc[b * 4] / n, acc[b * 4 + 1] / n, acc[b * 4 + 2] / n); }
    const nb = BS.length;
    const at = (u, o) => {
      if (u <= BS[0] || nb === 1) { o[0] = BC[0]; o[1] = BC[1]; o[2] = BC[2]; return o; }
      if (u >= BS[nb - 1]) { o[0] = BC[nb * 3 - 3]; o[1] = BC[nb * 3 - 2]; o[2] = BC[nb * 3 - 1]; return o; }
      let lo = 0, hi = nb - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (BS[mid] <= u) lo = mid; else hi = mid; }
      const f = (u - BS[lo]) / Math.max(1e-12, BS[hi] - BS[lo]);
      for (let k = 0; k < 3; k++) o[k] = BC[lo * 3 + k] + (BC[hi * 3 + k] - BC[lo * 3 + k]) * f; return o;
    };
    const o = [0, 0, 0]; for (let i = 0; i < nv; i++) { at(s[i], o); c[i * 3] = o[0]; c[i * 3 + 1] = o[1]; c[i * 3 + 2] = o[2]; }
    let len = 0; for (let b = 1; b < nb; b++) len += Math.hypot(BC[b * 3] - BC[b * 3 - 3], BC[b * 3 + 1] - BC[b * 3 - 2], BC[b * 3 + 2] - BC[b * 3 - 1]);
    return { s, c, at, len };
  }
  function pathOf(c, m) {
    const cv = c.in("path"), mode = c.p("along") || "auto";
    if (cv && Array.isArray(cv.points) && cv.points.length >= 2 && (mode === "auto" || mode === "curve")) return alongInfo(m, "curve", cv);
    if (mode === "curve") throw new Error("Plug the curve (the one the Sweep uses) into the Path pin, or choose another direction.");
    const md = mode === "auto" ? (m.uvs && m.uvs.length ? "u" : "Z") : mode;
    return alongInfo(m, md, null);
  }
  /* writes p' = centre(s') + (p − centre(s)) · k for every vertex; fn(i, s) -> [k, s'] (s' = where the vertex goes along the path) */
  function applyRadial(m, info, fn) {
    const o = G().cloneMesh(m), P = m.positions, Q = o.positions, nv = P.length / 3, tmp = [0, 0, 0], r = [1, 0];
    for (let i = 0; i < nv; i++) {
      fn(i, info.s[i], r); const k = r[0], s2 = r[1];
      let cx = info.c[i * 3], cy = info.c[i * 3 + 1], cz = info.c[i * 3 + 2], tx = cx, ty = cy, tz = cz;
      if (s2 !== info.s[i]) { info.at(s2, tmp); tx = tmp[0]; ty = tmp[1]; tz = tmp[2]; }
      Q[i * 3] = tx + (P[i * 3] - cx) * k; Q[i * 3 + 1] = ty + (P[i * 3 + 1] - cy) * k; Q[i * 3 + 2] = tz + (P[i * 3 + 2] - cz) * k;
    }
    return G().recomputeNormalsKeepEdges(o, m.normals, m.positions);
  }

  /* default curves */
  const BUMP = [[0, 0, 3], [0.5, 1, 3], [1, 0, 3]];           // bell: 0 at both ends, 1 in the middle (flat tangents)
  const TIP = [[0, 0, 0], [0.35, 0.72, 0], [1, 1, 3]];         // tip: pointed, fattens fast then reaches full width
  const ALONG = [["auto", "Auto (Path curve if plugged, else UV U)"], ["curve", "Path curve (plug it)"], ["u", "UV U (Sweep: along the curve)"], ["v", "UV V"], ["X", "Unreal X (forward)"], ["Y", "Unreal Y (right)"], ["Z", "Unreal Z (up)"]];
  const PATH_IN = { n: "path", t: "c", label: "Path (curve)" };

  /* ======================= mesh nodes ======================= */
  AF.registerMeshNodes(H => {
    const { R, S, C } = H;
    const EASES = H.EASES || [["lin", "Linear"], ["in", "Ease in"], ["out", "Ease out"], ["inout", "Ease in-out"]];
    const MESH_IN = { n: "mesh", t: "m", label: "Mesh" }, MESH_OUT = [{ n: "out", t: "m", label: "Mesh" }], CURVE_OUT = [{ n: "out", t: "c", label: "Curve" }];
    const ALONG_F = S("along", "Along", ALONG, "auto", "Which way is “along the mesh”. Auto: the curve plugged into Path when there is one (exact on a Sweep of that curve), else the UV U (a Sweep's U runs along its curve). Axes are Unreal axes.");
    const defs = {
      mbulge: { title: "Travelling Bulge (scale wave)", cat: "mmod", animated: true,
        kw: "bulge travel wave scale pulse pipe tube water bubble peristaltic swallow along vat deform gonfle boule tuyau",
        desc: "A swelling (or a pinch) that travels along the mesh, like a ball of water running through a pipe: only the part under the bulge is scaled, around the centre of its cross-section. Shape it with the Profile curve. Same vertex count on every frame: Export > Export VAT.",
        inputs: [MESH_IN, PATH_IN, { n: "amt", t: "f", label: "Strength ×", def: 1 }], outputs: MESH_OUT,
        params: [ALONG_F,
          R("scale", "Scale", 0, 5, 0.01, 1.8, "Scale of the cross-section at the top of the bulge. 1.8 = 80 % wider. Below 1 = a pinch that travels (a squeeze).", { softMax: 3 }),
          R("width", "Bulge length", 0.01, 1, 0.005, 0.18, "Length of the bulge, as a part of the whole path. 0.2 = a fifth of the pipe."),
          profField("prof", { label: "Profile", def: BUMP, yMin: 0, yMax: 1, lockEnds: false, xHint: "back → front of the bulge",
            tip: "Shape of the bulge from its back (left) to its front (right): 0 = no scale, 1 = full Scale. A key further right makes a bulge that is steep at the front. Big editor: ⤢." }),
          S("motion", "Motion", [["auto", "Travels by itself"], ["manual", "Position (animate it)"]], "auto", "Travels by itself: the bulge goes from the start to the end of the path, Cycles times per animation (loops cleanly). Position: you place it, and the stopwatch of Position animates it (Curve Editor)."),
          R("cycles", "Cycles", 1, 16, 1, 1, "How many times a bulge runs through the whole path per animation. Whole numbers so the loop is seamless.", { when: p => p.motion !== "manual" }),
          R("phase", "Phase", 0, 1, 0.01, 0, "Shifts the start of the travel (0..1 of a cycle).", { when: p => p.motion !== "manual" }),
          R("pos", "Position", -0.2, 1.2, 0.001, 0.5, "Where the bulge is: 0 = just before the start (hidden), 1 = just past the end. Click the stopwatch to animate it with keys.", { when: p => p.motion === "manual" }),
          R("count", "Bulges", 1, 8, 1, 1, "Number of bulges on the path at the same time, evenly spaced (a pumping flow)."),
          C("reverse", "Reverse direction", false, "Travels from the end of the path to its start."),
          R("pin", "Calm ends", 0, 0.5, 0.005, 0, "Fades the bulge out near both ends of the path, so the ends of the pipe never swell (e.g. where it plugs into something). Part of the length.")],
        eval: c => {
          const m = G().withNormals(G().ensureMesh(c.in("mesh"))), info = pathOf(c, m);
          const sc = num(c.p("scale"), 1.8), w = Math.max(1e-3, num(c.p("width"), 0.18)), amt = num(c.in("amt"), 1), cnt = clampI(c.p("count"), 1, 8), pin = num(c.p("pin"), 0), rev = !!c.p("reverse");
          const T = profTable(c.p("prof"), BUMP), ctr = [];
          for (let j = 0; j < cnt; j++) {
            let u = c.p("motion") === "manual" ? num(c.p("pos"), 0.5) - j / cnt : (c.t * clampI(c.p("cycles"), 1, 16) + num(c.p("phase"), 0) + j / cnt);
            if (c.p("motion") !== "manual") u -= Math.floor(u);
            ctr.push(-w / 2 + u * (1 + w));   // 0: the whole bulge is before the start; 1: past the end
          }
          return applyRadial(m, info, (i, s0, r) => {
            const s = rev ? 1 - s0 : s0; let wt = 0;
            for (const cc of ctr) { const x = (s - cc) / w + 0.5; if (x > 0 && x < 1) wt = Math.max(wt, tab(T, x)); }
            if (pin > 0) wt *= easeF("inout", Math.min(s, 1 - s) / pin);
            r[0] = 1 + (sc - 1) * wt * amt; r[1] = s0;
          });
        } },

      mgrow: { title: "Grow Along (vines / roots)", cat: "mmod", animated: true,
        kw: "grow growth reveal vine vines root roots ivy tendril tentacle spline along appear build snake travel crawl scale vat illugen pousse racine liane",
        desc: "Makes a mesh grow along its length, like a vine or a root: past the growing tip the mesh is squeezed into the tip, and the tip is tapered by the Tip shape curve. Nothing slides: it only scales, so it exports as a VAT. Plug a Sweep (tube) of your curve, and that curve into Path.",
        inputs: [MESH_IN, PATH_IN], outputs: MESH_OUT,
        params: [ALONG_F,
          S("motion", "Motion", [["grow", "Grow, then stay"], ["growback", "Grow, then shrink back"], ["growout", "Grow, then let go (the base retracts)"], ["travel", "Travel (a snake of fixed length)"], ["manual", "Manual: Head and Tail (animate them)"]], "grow",
            "Grow: from nothing to the whole mesh. Shrink back: then returns into the base. Let go: then the base retracts toward the end, as if the vine slid away. Travel: a piece of fixed length crawls from start to end (roots that move). Manual: you drive Head and Tail with the stopwatch (Curve Editor)."),
          R("t0", "Start time", 0, 1, 0.01, 0, "When the growth starts, as a part of the animation (0 = first frame).", { when: p => p.motion !== "manual" }),
          R("t1", "End time", 0, 1, 0.01, 0.8, "When the growth (or the whole motion) ends. 0.8 leaves the last fifth of the animation fully grown.", { when: p => p.motion !== "manual" }),
          R("hold", "Hold", 0, 0.9, 0.01, 0.2, "Shrink back / Let go: part of the time spent fully grown in the middle of the motion.", { when: p => p.motion === "growback" || p.motion === "growout" }),
          R("slen", "Snake length", 0.02, 1, 0.005, 0.3, "Travel: length of the moving piece, as a part of the path.", { when: p => p.motion === "travel" }),
          S("ease", "Speed curve", EASES, "out", "How the growth speeds up or slows down. Ease out = shoots out then slows, the classic vine.", { when: p => p.motion !== "manual" }),
          R("head", "Head", -0.1, 1.5, 0.001, 0.6, "Manual: where the growing tip is along the path (0 = start, 1 = end). Animate it with the stopwatch.", { when: p => p.motion === "manual" }),
          R("tail", "Tail", -0.5, 1.5, 0.001, 0, "Manual: where the back end is (0 = the base is there). Raise it to make the base retract.", { when: p => p.motion === "manual" }),
          R("tip", "Tip length", 0, 1, 0.005, 0.12, "Length of the tapered tip, as a part of the path. 0 = flat cut."),
          profField("tipc", { label: "Tip shape", def: TIP, yMin: 0, yMax: 1, lockEnds: true, xHint: "tip (0) → full width (1)",
            tip: "Thickness of the tip from its point (left, 0) to where it reaches full width (right, 1). Keep the left key at 0 for a pointed tip. Big editor: ⤢." }),
          C("taperTail", "Taper the tail too", true, "When the base retracts (Let go, Travel, Manual tail), its end is tapered with the same Tip shape."),
          C("finish", "End fully grown", true, "On: the growth goes past the end so the last tip reaches full width (good when the Sweep already tapers its end). Off: the end stays pointed by the Tip shape."),
          R("grow2", "Thicken behind", 0, 1, 0.005, 0, "IlluGen-style ageing: the vine keeps getting thicker behind the tip over this part of the path. 0 = off."),
          R("thin", "Young thickness", 0, 1, 0.01, 0.5, "With Thicken behind: thickness of the young part, before it has aged (1 = no change).", { when: p => num(p.grow2, 0) > 0 }),
          C("reverse", "Grow from the end", false, "Starts from the end of the path (U = 1) instead of its start.")],
        eval: c => {
          const m = G().withNormals(G().ensureMesh(c.in("mesh"))), info = pathOf(c, m);
          const tip = Math.max(0, num(c.p("tip"), 0.12)), T = profTable(c.p("tipc"), TIP), rev = !!c.p("reverse"), mo = c.p("motion") || "grow";
          const fin = c.p("finish") !== false ? tip : 0, e = c.p("ease") || "out";
          const t0 = num(c.p("t0"), 0), t1 = Math.max(t0 + 1e-4, num(c.p("t1"), 0.8)), u = clamp((c.t - t0) / (t1 - t0), 0, 1);
          let head = 1 + fin, tail = 0, tailT = false;
          if (mo === "grow") head = easeF(e, u) * (1 + fin);
          else if (mo === "growback" || mo === "growout") {
            const hd = clamp(num(c.p("hold"), 0.2), 0, 0.9), a = (1 - hd) / 2;
            if (u < a) head = easeF(e, u / a) * (1 + fin);
            else if (u > a + hd) { const v = easeF(e, (u - a - hd) / a); if (mo === "growback") head = (1 - v) * (1 + fin); else { tail = v * (1 + tip); tailT = true; } }
          } else if (mo === "travel") { const L = num(c.p("slen"), 0.3); head = easeF(e, u) * (1 + L + tip + fin); tail = head - L - tip; tailT = true; }
          else { head = num(c.p("head"), 0.6); tail = num(c.p("tail"), 0); tailT = tail > 0; }
          const tt = c.p("taperTail") !== false && tailT, k0 = tab(T, 0), g2 = num(c.p("grow2"), 0), thin = num(c.p("thin"), 0.5);
          return applyRadial(m, info, (i, s0, r) => {
            const s = rev ? 1 - s0 : s0; let k = 1, s2 = s;
            if (s >= head) { k = k0; s2 = head; }
            else if (s <= tail) { k = tt ? k0 : 0; s2 = tail; }
            else {
              if (tip > 0) k *= tab(T, (head - s) / tip);
              if (tt && tip > 0) k *= tab(T, (s - tail) / tip);
              if (g2 > 0) k *= thin + (1 - thin) * easeF("out", (head - s) / g2);
            }
            r[0] = k; r[1] = rev ? 1 - clamp(s2, 0, 1) : clamp(s2, 0, 1);
          });
        } },

      mcvine: { title: "Vine Wrap (curve around)", cat: "mcurve",
        kw: "vine vines root roots ivy wrap around coil character spiral helix organic noise crawl climb liane racine entoure",
        desc: "A root that crawls on the ground toward a point, then climbs around it (a character, a pillar) in an organic spiral. Unreal axes: it climbs along +Z around the Centre. Feed it to Sweep (tube), then Grow Along. Change the Seed for each extra vine.",
        inputs: [], outputs: CURVE_OUT,
        params: [R("cx", "Centre X", -2000, 2000, 1, 0, "Centre of the coil along Unreal X (forward), in cm. Put it where the witness character stands."),
          R("cy", "Centre Y", -2000, 2000, 1, 0, "Centre of the coil along Unreal Y (right), in cm."),
          R("z0", "Base Z", -1000, 1000, 1, 0, "Height of the ground, Unreal Z, in cm."),
          R("h", "Height", 0, 1000, 1, 170, "How high the vine climbs, in cm. 170 ≈ the top of a mannequin's head.", { softMax: 400 }),
          R("r0", "Radius bottom", 1, 500, 0.5, 35, "Distance from the centre at the bottom of the climb, in cm.", { softMax: 150 }),
          R("r1", "Radius top", 0, 500, 0.5, 22, "Distance from the centre at the top, in cm.", { softMax: 150 }),
          R("turns", "Turns", 0, 12, 0.05, 2.5, "Turns around the centre during the climb."),
          S("dir", "Direction", [["cw", "Clockwise (like Rotate Z)"], ["ccw", "Counter-clockwise"]], "cw", "Turning sense seen from Unreal's Top view. Clockwise = from +X toward +Y, like a positive yaw."),
          R("ua0", "Start angle", -360, 360, 1, 0, "Where the climb starts around the centre: 0 = Unreal +X (in front), 90 = +Y (right)."),
          R("crawl", "Crawl distance", 0, 2000, 1, 150, "Length of the part that crawls on the ground before climbing, in cm. 0 = starts climbing at once.", { softMax: 600 }),
          R("wob", "Wobble", 0, 100, 0.5, 8, "Organic wandering, in cm.", { softMax: 40 }),
          R("wfreq", "Wobble size", 5, 500, 1, 60, "Size of the wandering bends, in cm. Smaller = more wiggly."),
          R("seed", "Seed", 0, 999, 1, 1, "Another wandering pattern (and start offset). Use a different seed per vine."),
          R("n", "Points", 8, 1024, 1, 160, "Number of points. 120–200 is smooth for a Sweep.")],
        eval: c => {
          const n = clampI(c.p("n"), 8, 1024), cx = num(c.p("cx"), 0), cy = num(c.p("cy"), 0), z0 = num(c.p("z0"), 0), h = num(c.p("h"), 170);
          const r0 = num(c.p("r0"), 35), r1 = num(c.p("r1"), 22), turns = num(c.p("turns"), 2.5), dir = c.p("dir") === "ccw" ? -1 : 1, a0 = num(c.p("ua0"), 0) * D2R;
          const crawl = Math.max(0, num(c.p("crawl"), 150)), wob = num(c.p("wob"), 8), wf = 1 / Math.max(1, num(c.p("wfreq"), 60)), seed = clampI(c.p("seed"), 0, 99999);
          const climbLen = Math.hypot(h, turns * TAU * (r0 + r1) / 2), tot = crawl + climbLen || 1, cut = crawl / tot, pts = [], fbm = G().fbm;
          // Unreal: angle a around Z, 0 = +X, 90 = +Y (clockwise from the top, like yaw)
          const ue = (a, r, z) => [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
          const s0 = ue(a0, r0, z0), outA = a0 - dir * 0.6, farP = [s0[0] + Math.cos(outA) * crawl, s0[1] + Math.sin(outA) * crawl, z0];
          for (let i = 0; i < n; i++) {
            const t = i / (n - 1); let P;
            if (t < cut && cut > 0) { const f = t / cut, g = f * f * (3 - 2 * f) * 0.25 + f * 0.75; P = [farP[0] + (s0[0] - farP[0]) * g, farP[1] + (s0[1] - farP[1]) * g, z0]; }
            else { const f = cut < 1 ? (t - cut) / (1 - cut) : 1, a = a0 + dir * turns * TAU * f, r = r0 + (r1 - r0) * f; P = ue(a, r, z0 + h * f); }
            const d = t * tot * wf, fade = Math.min(1, t * tot / 20);   // the root leaves the ground cleanly
            P[0] += wob * fade * fbm(d, 0.5, seed * 1.37, seed, 2); P[1] += wob * fade * fbm(d + 17.3, 3.1, seed * 0.71, seed + 3, 2);
            if (t >= cut) P[2] += wob * 0.6 * fade * fbm(d + 41.7, 7.9, seed * 0.29, seed + 7, 2);
            pts.push(fromUE(P[0], P[1], P[2]));
          }
          return { points: pts, closed: false };
        } },

      mcnoise: { title: "Curve Noise (organic)", cat: "mcurve",
        kw: "curve noise wobble jitter organic root vine wander perturb random bend tremble",
        desc: "Bends any curve with smooth noise so it looks organic (roots, lightning paths, tentacles). The start can stay pinned.",
        inputs: [{ n: "curve", t: "c", label: "Curve" }], outputs: CURVE_OUT,
        params: [R("amt", "Amount", 0, 200, 0.5, 10, "Largest offset, in cm.", { softMax: 60 }),
          R("size", "Noise size", 1, 1000, 1, 60, "Size of the bends along the curve, in cm."),
          R("seed", "Seed", 0, 999, 1, 1, "Another pattern."),
          R("pin0", "Pin start", 0, 1, 0.01, 0.1, "Part of the length at the start that fades in from no noise (keeps a root planted)."),
          R("pin1", "Pin end", 0, 1, 0.01, 0, "Part of the length at the end that fades out to no noise."),
          C("resample", "Resample evenly", true, "Spreads the points evenly along the length first, so the noise is regular."),
          R("n", "Points", 4, 1024, 1, 128, "Points after resampling.", { when: p => p.resample !== false })],
        eval: c => {
          const cv = G().ensureCurve(c.in("curve")), pl = polyline(cv); if (!(pl.L > 1e-6)) throw new Error("The curve has no length.");
          let pts = cv.points.map(q => q.slice());
          if (c.p("resample") !== false) { const n = clampI(c.p("n"), 4, 1024), at = alongCurve({ positions: new Float32Array(0) }, cv).at; pts = []; for (let i = 0; i < n; i++) pts.push(at(i / (n - 1), [0, 0, 0])); }
          const amt = num(c.p("amt"), 10), f = 1 / Math.max(1, num(c.p("size"), 60)), seed = clampI(c.p("seed"), 0, 99999), p0 = num(c.p("pin0"), 0.1), p1 = num(c.p("pin1"), 0), fbm = G().fbm;
          let d = 0; const out = pts.map((q, i) => {
            if (i) d += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1], q[2] - pts[i - 1][2]);
            const t = d / pl.L, w = (p0 > 0 ? easeF("inout", t / p0) : 1) * (p1 > 0 ? easeF("inout", (1 - t) / p1) : 1), x = d * f;
            return [q[0] + amt * w * fbm(x, 1.3, 0, seed, 2), q[1] + amt * w * fbm(x + 19.1, 4.7, 0, seed + 5, 2), q[2] + amt * w * fbm(x + 37.9, 8.3, 0, seed + 11, 2)];
          });
          return { points: out, closed: !!cv.closed, widths: c.p("resample") !== false ? undefined : cv.widths };
        } },

      muvskew: { title: "UV Skew", cat: "muv", kw: "uv skew shear slant italic lean oblique slanted parallelogram cisaillement incliner",
        desc: "Slants the mesh UVs: U shifts in proportion to V (Skew U) and / or V in proportion to U (Skew V), around a pivot. Turns straight stripes of the texture into slanted ones along a trail.",
        inputs: [MESH_IN], outputs: MESH_OUT,
        params: [R("ax", "Skew U°", -80, 80, 0.5, 20, "Slant of U: positive tilts the texture's vertical lines toward +U as V goes up (the top leans right in the UV view)."),
          R("ay", "Skew V°", -80, 80, 0.5, 0, "Slant of V: positive tilts the horizontal lines up as U goes right."),
          R("px", "Pivot U", -1, 2, 0.01, 0.5, "U that stays in place (0.5 = middle)."), R("py", "Pivot V", -1, 2, 0.01, 0.5, "V that stays in place."),
          C("ch2", "Second UV channel", false, "Skews UV channel 1 (TEXCOORD_1) instead of channel 0.")],
        eval: c => {
          const m = G().ensureMesh(c.in("mesh")), ch2 = !!c.p("ch2"), src = ch2 ? m.uv2 : m.uvs;
          if (!src) throw new Error(ch2 ? "This mesh has no second UV channel." : "This mesh has no UVs.");
          const tx = Math.tan(clamp(num(c.p("ax"), 20), -89, 89) * D2R), ty = Math.tan(clamp(num(c.p("ay"), 0), -89, 89) * D2R), px = num(c.p("px"), 0.5), py = num(c.p("py"), 0.5);
          const u = src.slice();
          for (let i = 0; i < u.length; i += 2) { const x = src[i] - px, y = src[i + 1] - py; u[i] = px + x + tx * y; u[i + 1] = py + y + ty * x; }
          return Object.assign({}, m, ch2 ? { uv2: u } : { uvs: u });
        } },

      mwitness: { title: "Witness Mesh (reference)", cat: "mscene", volatile: true,
        kw: "witness reference mannequin character silhouette dummy scale human body proxy capsule import obj glb témoin personnage",
        desc: "Puts a reference in the 3D view, like a character to wrap roots around: a 180 cm mannequin facing +X, Unreal's character capsule, a 100 cm cube, or your own OBJ / GLB. Shown in grey, never exported (it only reaches the export if you plug its output into Mesh Output yourself).",
        inputs: [{ n: "mesh", t: "m", label: "Custom mesh" }], outputs: MESH_OUT,
        params: [S("src", "Shape", [["man", "Mannequin (180 cm, faces +X)"], ["capsule", "Character capsule (r 34, half-height 88)"], ["cube", "Cube 100 cm (Unreal's)"], ["sphere", "Sphere 100 cm"], ["file", "Imported OBJ / GLB"], ["input", "Custom mesh (pin)"]], "man",
            "What to show. Mannequin: a simple 180 cm figure standing on Z = 0 and facing Unreal +X. Capsule: the default Character capsule. Custom mesh: whatever is plugged into the pin. Imported: a file from Unreal or Blender."),
          { t: "custom", k: "fid", label: "File", tip: "Import an OBJ or GLB (glTF binary). Unreal: right-click the asset > Asset Actions > Export (OBJ or glTF/GLB). The file stays in this browser (not in the project file).", when: p => p.src === "file", render: fileField },
          S("up", "File axes", [["ue", "Unreal / Z-up (OBJ from Unreal)"], ["gltf", "glTF / Y-up (GLB, Blender OBJ)"]], "gltf", "How the file's axes are written. GLB files are always Y-up; an OBJ exported from Unreal is Z-up.", { when: p => p.src === "file" }),
          R("unit", "File scale", 0.01, 1000, 0.01, 100, "Multiplies the file's coordinates. GLB is in meters: 100 makes centimeters. OBJ from Unreal is already in cm: 1.", { when: p => p.src === "file", softMax: 200 }),
          R("height", "Height", 1, 1000, 1, 180, "Height in cm (mannequin, capsule).", { when: p => p.src === "man" || p.src === "capsule", softMax: 300 }),
          C("pose", "Arms out (T-pose)", false, "Mannequin: arms straight out instead of the relaxed A-pose.", { when: p => p.src === "man" }),
          R("ux", "Position X", -2000, 2000, 1, 0, "Where it stands along Unreal X (forward), in cm."),
          R("uy", "Position Y", -2000, 2000, 1, 0, "Along Unreal Y (right), in cm."),
          R("uz", "Position Z", -2000, 2000, 1, 0, "Along Unreal Z (up), in cm. 0 = on the ground."),
          R("yaw", "Rotate Z (yaw)", -180, 180, 1, 0, "Turns it around Z like an Unreal actor's yaw: +90 makes it face +Y."),
          R("s", "Scale", 0.01, 20, 0.01, 1, "Uniform scale.", { softMax: 4 }),
          S("col", "Colour", [["grey", "Grey"], ["mint", "Mint"], ["lav", "Lavender"], ["warm", "Skin"]], "grey", "Colour in the 3D view."),
          R("alpha", "Opacity", 0.05, 1, 0.01, 0.55, "Opacity in the 3D view. Lower it to see the effect through the character."),
          C("wire", "Wireframe", false, "Draws its edges too."),
          C("show", "Show in the 3D view", true, "Hides it without deleting the node.")],
        eval: c => witnessMesh(c) }
    };
    Object.values(defs).forEach(d => {   // ctx.p falls back to the field default
      const dv = {}; d.params.forEach(f => { if (f.k) dv[f.k] = f.def; });
      const ev = d.eval; d.eval = ctx => ev(Object.assign(Object.create(ctx), { p: k => { const v = ctx.p(k); return v === undefined ? dv[k] : v; } }));
    });
    return defs;
  });

  /* ======================= witness mesh ======================= */
  /* capsule between two points (internal coords), radius r */
  function capsule(a, b, r, segs, rings) {
    const P = [], I = [], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-6, T = [dx / L, dy / L, dz / L];
    const ref = Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let U = [T[1] * ref[2] - T[2] * ref[1], T[2] * ref[0] - T[0] * ref[2], T[0] * ref[1] - T[1] * ref[0]];
    const ul = Math.hypot(U[0], U[1], U[2]); U = U.map(v => v / ul);
    const V = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];   // U, V, T right-handed
    let nr = 0;
    for (let h = 0; h < 2; h++) for (let j = 0; j <= rings; j++) {   // hemisphere at a (−90°..0°), then at b (0°..90°)
      const ang = h ? (Math.PI / 2) * j / rings : -Math.PI / 2 + (Math.PI / 2) * j / rings, base = h ? b : a, cr = Math.cos(ang) * r, ax = Math.sin(ang) * r;
      for (let i = 0; i <= segs; i++) { const f = TAU * i / segs, cu = Math.cos(f) * cr, sv = Math.sin(f) * cr;
        P.push(base[0] + T[0] * ax + U[0] * cu + V[0] * sv, base[1] + T[1] * ax + U[1] * cu + V[1] * sv, base[2] + T[2] * ax + U[2] * cu + V[2] * sv); }
      nr++;
    }
    const w = segs + 1;   // (around, along) with around = U→V and along = +T: outward = around × along… front face CCW seen from outside
    for (let j = 0; j < nr - 1; j++) for (let i = 0; i < segs; i++) { const p = j * w + i, q = p + 1, s = p + w, t = s + 1; I.push(p, q, t, p, t, s); }
    return AF.mesh.create(P, I, null, null);
  }
  const ueP = (X, Y, Z) => fromUE(X, Y, Z);
  function mannequin(h, tpose) {
    const k = h / 180, cap = (a, b, r) => capsule(ueP(a[0] * k, a[1] * k, a[2] * k), ueP(b[0] * k, b[1] * k, b[2] * k), r * k, 16, 4), parts = [];
    parts.push(cap([0, 0, 100], [0, 0, 128], 15), cap([0, -6, 132], [0, 6, 132], 14), cap([0, -7, 96], [0, 7, 96], 12));   // torso, chest, hips
    parts.push(cap([0, 0, 140], [0, 0, 152], 5.5), cap([0.5, 0, 163], [0.5, 0, 168], 10.5), cap([10, 0, 165], [10.5, 0, 165], 2.2));   // neck, head, nose (faces +X)
    for (const sy of [-1, 1]) {
      parts.push(cap([0, 10 * sy, 90], [1.5, 11 * sy, 50], 7.2), cap([1.5, 11 * sy, 50], [0, 12 * sy, 9], 5.3), cap([-2, 12 * sy, 4.5], [15, 12 * sy, 4], 4.5));   // thigh, calf, foot
      const sh = [0, 19 * sy, 141], el = tpose ? [0, 47 * sy, 141] : [0, 39 * sy, 120], wr = tpose ? [0, 73 * sy, 141] : [0, 56 * sy, 101], hd = tpose ? [0, 82 * sy, 141] : [0, 62 * sy, 94];
      parts.push(cap(sh, el, 5.2), cap(el, wr, 4.2), cap(wr, hd, 4));
    }
    return AF.mesh.merge(parts);
  }
  let simpleMemo = new Map();
  function builtIn(src, h, pose) {
    const key = src + "|" + h + "|" + pose; let m = simpleMemo.get(key); if (m) return m;
    if (src === "man") m = mannequin(h, pose);
    else if (src === "capsule") { const r = 34 * h / 176, hh = 88 * h / 176; m = capsule(ueP(0, 0, r), ueP(0, 0, 2 * hh - r), r, 24, 6); }
    else if (src === "sphere") m = capsule(ueP(0, 0, 50), ueP(0, 0, 50.001), 50, 32, 12);
    else { // cube 100, Unreal's basic cube: pivot at the centre of the bottom face? (Unreal's is centred) -> centred at 50 cm high so it sits on the ground
      const P = [], I = [], f = [[0, 1, 2], [0, 2, 1]];
      void f;
      const face = (o, a, b) => { const n = P.length / 3; P.push(o[0], o[1], o[2], o[0] + a[0], o[1] + a[1], o[2] + a[2], o[0] + a[0] + b[0], o[1] + a[1] + b[1], o[2] + a[2] + b[2], o[0] + b[0], o[1] + b[1], o[2] + b[2]); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      const s = 100, x0 = -50, y0 = 0, z0 = -50;
      face([x0, y0, z0 + s], [s, 0, 0], [0, s, 0]); face([x0 + s, y0, z0], [-s, 0, 0], [0, s, 0]);
      face([x0, y0, z0], [0, 0, s], [0, s, 0]); face([x0 + s, y0, z0 + s], [0, 0, -s], [0, s, 0]);
      face([x0, y0 + s, z0 + s], [s, 0, 0], [0, 0, -s]); face([x0, y0, z0], [s, 0, 0], [0, 0, s]);
      m = AF.mesh.create(P, I, null, null);
    }
    if (simpleMemo.size > 12) simpleMemo = new Map(); simpleMemo.set(key, m); return m;
  }
  function witnessMesh(c) {
    const src = c.p("src") || "man"; let m;
    if (src === "input") { m = c.in("mesh"); if (!m || !m.positions) throw new Error("Plug a mesh into Custom mesh, or choose another Shape."); }
    else if (src === "file") { m = fileMesh(c.p("fid"), c.p("up") === "ue", num(c.p("unit"), 100)); if (!m) throw new Error(fileState(c.p("fid"))); }
    else m = builtIn(src, num(c.p("height"), 180), !!c.p("pose"));
    const s = num(c.p("s"), 1), yw = num(c.p("yaw"), 0) * D2R, T = fromUE(num(c.p("ux"), 0), num(c.p("uy"), 0), num(c.p("uz"), 0));
    if (s === 1 && !yw && !T[0] && !T[1] && !T[2]) return m;
    const mk = s + "|" + yw + "|" + T.join(","), hit = xfMemo.get(m); if (hit && hit.k === mk) return hit.o;
    // Unreal yaw +90 turns +X to +Y; internal: UE X = z, UE Y = -x -> rotation about internal +Y
    const cs = Math.cos(yw), sn = Math.sin(yw), P = m.positions, o = { positions: new Float32Array(P.length), normals: null, uvs: m.uvs, indices: m.indices };
    for (let i = 0; i < P.length; i += 3) { const u = toUE(P[i], P[i + 1], P[i + 2]), X = u[0] * cs - u[1] * sn, Y = u[0] * sn + u[1] * cs, q = fromUE(X * s, Y * s, u[2] * s);
      o.positions[i] = q[0] + T[0]; o.positions[i + 1] = q[1] + T[1]; o.positions[i + 2] = q[2] + T[2]; }
    AF.mesh.computeNormals(o); xfMemo.set(m, { k: mk, o }); return o;
  }
  const xfMemo = new WeakMap();

  /* ---- imported files: kept in IndexedDB (big), the node only stores a number id ---- */
  const files = new Map();   // id -> { name, pos: Float32Array, idx: Uint32Array, state }
  const DB = "atelier-witness", ST = "files";
  const idb = () => new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  async function dbPut(id, v) { try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction(ST, "readwrite"); t.objectStore(ST).put(v, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { /* memory only */ } }
  async function dbGet(id) { try { const db = await idb(); return await new Promise(res => { const r = db.transaction(ST).objectStore(ST).get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); } catch (e) { return null; } }
  function fileState(id) {
    if (!id) return "Import an OBJ or GLB with the button in the settings.";
    const f = files.get(id); if (f && f.state === "loading") return "Loading the imported file…";
    if (!f) { files.set(id, { state: "loading" }); dbGet(id).then(v => { if (v && v.pos) { files.set(id, { name: v.name, pos: new Float32Array(v.pos), idx: new Uint32Array(v.idx), state: "ok" }); } else files.set(id, { state: "missing" }); bump(); }); return "Loading the imported file…"; }
    return "The imported file is not in this browser any more: import it again.";
  }
  const bump = () => { const a = AF.app; if (a && a.paramChanged) a.paramChanged(false); };
  const fileMemo = new Map();
  function fileMesh(id, zUp, unit) {
    const f = id && files.get(id); if (!f || f.state !== "ok") return null;
    const key = id + "|" + zUp + "|" + unit; let m = fileMemo.get(key); if (m) return m;
    const P = new Float32Array(f.pos.length);
    for (let i = 0; i < P.length; i += 3) { const x = f.pos[i] * unit, y = f.pos[i + 1] * unit, z = f.pos[i + 2] * unit;
      if (zUp) { const q = fromUE(x, -y, z); P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2]; }   // Unreal OBJ: (x, y, z) -> UE (x, −y, z)
      else { const q = fromUE(z, x, y); P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2]; } }       // glTF Y-up, +Z forward -> UE (z, x, y)
    m = AF.mesh.computeNormals({ positions: P, indices: f.idx, uvs: null });
    if (fileMemo.size > 6) fileMemo.clear(); fileMemo.set(key, m); return m;
  }
  function parseOBJ(txt) {
    const v = [], idx = []; const lines = txt.split(/\r?\n/);
    for (const ln of lines) {
      if (ln.charCodeAt(0) === 118 && ln.charCodeAt(1) === 32) { const a = ln.trim().split(/\s+/); v.push(+a[1] || 0, +a[2] || 0, +a[3] || 0); }
      else if (ln.charCodeAt(0) === 102 && ln.charCodeAt(1) === 32) {
        const a = ln.trim().split(/\s+/).slice(1).map(t => { const k = parseInt(t, 10); return k < 0 ? v.length / 3 + k : k - 1; });
        for (let i = 1; i + 1 < a.length; i++) idx.push(a[0], a[i], a[i + 1]);
      }
    }
    return { pos: new Float32Array(v), idx: new Uint32Array(idx) };
  }
  function parseGLB(buf) {
    const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("Not a GLB file (glTF binary).");
    let off = 12, json = null, bin = null;
    while (off < buf.byteLength) { const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true), data = buf.slice(off + 8, off + 8 + len);
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(data)); else if (type === 0x004e4942) bin = data; off += 8 + len; }
    if (!json || !bin) throw new Error("The GLB has no mesh data.");
    const acc = i => { const a = json.accessors[i], bv = json.bufferViews[a.bufferView], comp = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType], n = { SCALAR: 1, VEC3: 3, VEC2: 2, VEC4: 4 }[a.type];
      const stride = bv.byteStride || comp * n, base = (bv.byteOffset || 0) + (a.byteOffset || 0), d = new DataView(bin), out = new Float64Array(a.count * n);
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const o = base + k * stride + c * comp;
        out[k * n + c] = a.componentType === 5126 ? d.getFloat32(o, true) : a.componentType === 5125 ? d.getUint32(o, true) : a.componentType === 5123 ? d.getUint16(o, true) : d.getUint8(o); }
      return out; };
    // node transforms (translation / rotation / scale / matrix), applied to every mesh instance
    const mat = nd => { if (nd.matrix) return nd.matrix.slice(); const t = nd.translation || [0, 0, 0], r = nd.rotation || [0, 0, 0, 1], s = nd.scale || [1, 1, 1];
      const [x, y, z, w] = r; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
    const mm = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
    const P = [], I = [];
    const addMesh = (mi, M) => { (json.meshes[mi].primitives || []).forEach(pr => { if (pr.mode !== undefined && pr.mode !== 4) return; if (pr.attributes.POSITION === undefined) return;
      const pos = acc(pr.attributes.POSITION), base = P.length / 3;
      for (let k = 0; k < pos.length; k += 3) { const x = pos[k], y = pos[k + 1], z = pos[k + 2]; P.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]); }
      if (pr.indices !== undefined) acc(pr.indices).forEach(i => I.push(base + i)); else for (let k = 0; k < pos.length / 3; k++) I.push(base + k); }); };
    const walk = (ni, M) => { const nd = json.nodes[ni], W = mm(M, mat(nd)); if (nd.mesh !== undefined) addMesh(nd.mesh, W); (nd.children || []).forEach(c => walk(c, W)); };
    const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], sc = json.scenes && json.scenes[json.scene || 0];
    if (sc && sc.nodes) sc.nodes.forEach(n => walk(n, ID)); else (json.meshes || []).forEach((_, i) => addMesh(i, ID));
    if (!P.length) throw new Error("No triangles found in the GLB.");
    return { pos: new Float32Array(P), idx: new Uint32Array(I) };
  }
  function fileField({ node, p, onChange, beginEdit }) {
    injectCss();
    const wrap = document.createElement("div"); wrap.className = "agr-file";
    wrap.innerHTML = `<button class="btn" data-tip="OBJ or GLB, up to 400 000 triangles.">Import OBJ / GLB…</button><span></span><input type="file" accept=".obj,.glb" hidden>`;
    const lab = wrap.querySelector("span"), inp = wrap.querySelector("input");
    const show = () => { const f = p.fid && files.get(p.fid); lab.textContent = f && f.state === "ok" ? `${f.name} · ${(f.idx.length / 3).toLocaleString("en-US")} tris` : p.fid ? (f && f.state === "loading" ? "loading…" : "not in this browser: import again") : "no file"; };
    wrap.querySelector("button").onclick = () => inp.click();
    inp.onchange = async () => {
      const file = inp.files && inp.files[0]; if (!file) return;
      lab.textContent = "reading…";
      try {
        const glb = /\.glb$/i.test(file.name), d = glb ? parseGLB(await file.arrayBuffer()) : parseOBJ(await file.text());
        if (!d.idx.length) throw new Error("No faces in the file.");
        if (d.idx.length / 3 > 400000) throw new Error("Too many triangles (" + (d.idx.length / 3 | 0) + "): decimate it under 400 000 first.");
        const id = Date.now() % 1e9 + Math.floor(Math.random() * 1000);
        files.set(id, { name: file.name.slice(0, 60), pos: d.pos, idx: d.idx, state: "ok" });
        dbPut(id, { name: file.name.slice(0, 60), pos: d.pos.buffer, idx: d.idx.buffer });
        beginEdit(); p.fid = id; onChange(false); show();
      } catch (e) { lab.textContent = e.message || String(e); }
      inp.value = "";
    };
    if (p.fid && !files.get(p.fid)) fileState(p.fid);
    show(); setTimeout(show, 600);
    return wrap;
  }

  /* what the 3D view draws (mesh-view.js): every visible witness node with its value */
  AF.witnessList = (P, values) => {
    const out = [];
    for (const n of P.nodes) {
      if (n.type !== "mwitness" || (n.p && n.p.show === false)) continue;
      const v = values && values.get(n.id), m = v && v.out; if (!m || !m.positions || !m.indices || !m.indices.length) continue;
      const col = { grey: [0.62, 0.64, 0.7], mint: [0.37, 0.88, 0.77], lav: [0.62, 0.55, 1.0], warm: [0.86, 0.68, 0.56] }[n.p && n.p.col] || [0.62, 0.64, 0.7];
      out.push({ id: n.id, mesh: m, col, alpha: clamp(num(n.p && n.p.alpha, 0.55), 0.05, 1), wire: !!(n.p && n.p.wire) });
    }
    return out;
  };

  /* ======================= texture node: UV Skew ======================= */
  AF.registerTextureGlsl(`
vec2 gr_skew(vec2 uv, vec4 A, float amt){ vec2 d = uv - 0.5 - A.zw; vec2 t = tan(radians(clamp(A.xy * amt, -89., 89.)));
  return vec2(d.x - t.x * d.y, d.y - t.y * d.x) + 0.5 + A.zw; }
`);
  AF.registerTextureNodes(H => {
    const { R, UVIN } = H;
    return {
      gr_skew: { title: "Skew UV", cat: "coord", kw: "skew shear slant italic lean oblique parallelogram cisaillement incliner",
        desc: "Slants the UVs (shear): with Skew X, the higher a point is, the more it shifts sideways, so circles become ovals leaning right and straight lines become diagonals. Plug a Wave into Strength for a wobble, or animate the angles with the stopwatch.",
        inputs: [UVIN, { n: "amt", t: "f", label: "Strength ×", def: 1 }], outputs: [{ n: "out", t: "v", label: "UV" }],
        params: [R("ax", "Skew X°", -80, 80, 0.5, 25, "Horizontal slant in degrees: positive = the top of the pattern leans right (+X), negative = left. 45 = one frame width over one frame height."),
          R("ay", "Skew Y°", -80, 80, 0.5, 0, "Vertical slant in degrees: positive = the right side of the pattern rises (+Y)."),
          R("cx", "Pivot X", -0.5, 0.5, 0.005, 0, "The column that does not move with Skew Y, from the centre (0 = middle of the frame)."),
          R("cy", "Pivot Y", -0.5, 0.5, 0.005, 0, "The row that does not move with Skew X, from the centre (0 = middle, -0.5 = bottom edge stays put).")],
        code: c => `gr_skew(${c.in("uv")}, vec4(${c.p("ax")},${c.p("ay")},${c.p("cx")},${c.p("cy")}), ${c.in("amt")})` }
    };
  });

  /* ======================= examples ======================= */
  const N = (id, type, x, y, p, extra) => Object.assign({ id, type, x, y, p: p || {} }, extra || {});
  const L = (from, to, ti) => ({ from, fo: "out", to, ti: ti || "mesh" });
  const MP = AF.meshPresets = AF.meshPresets || {};
  MP.pipeBulge = () => ({ name: "Pipe with water bulge (VAT)", nodes: [
      N(1, "mcedit", 0, 40, { pts: [[-0.9, -0.5, 1], [-0.3, 0.3, 1], [0.3, -0.2, 1], [0.9, 0.5, 1]], mode: "smooth", res: 16, size: 300, plane: "xz", uePlane: true, closed: false }),
      N(2, "msweep", 300, -150, { profile: "tube", radius: 10, segs: 160, sides: 16, shape: "const", facing: "follow", up: "Z" }),
      N(3, "mbulge", 600, 40, { along: "auto", scale: 1.9, width: 0.16, motion: "auto", cycles: 1, count: 1, pin: 0.04 }),
      N(4, "mxform", 900, 40, { uz: 40 }),
      N(5, "meshout", 1200, 40)],
    links: [L(1, 2, "curve"), L(1, 3, "path"), L(2, 3), L(3, 4), L(4, 5)] });
  MP.vineWrap = () => ({ name: "Vines growing around a character (VAT)", nodes: [
      N(1, "mcvine", 0, 200, { seed: 1, ua0: 0, turns: 2.2, crawl: 160 }),
      N(2, "mcvine", 0, 660, { seed: 7, ua0: 180, turns: 2.6, r0: 38, r1: 20, h: 150, crawl: 120 }),
      N(3, "msweep", 300, -30, { profile: "tube", radius: 3.2, segs: 200, sides: 8, shape: "ramp", wStart: 1.4, wEnd: 0.5, ease: "lin", facing: "follow", up: "Z" }),
      N(4, "msweep", 300, 430, { profile: "tube", radius: 2.6, segs: 200, sides: 8, shape: "ramp", wStart: 1.4, wEnd: 0.5, ease: "lin", facing: "follow", up: "Z" }),
      N(5, "mgrow", 600, 200, { motion: "grow", t0: 0, t1: 0.8, ease: "out", tip: 0.1, grow2: 0.35, thin: 0.55 }),
      N(6, "mgrow", 600, 660, { motion: "grow", t0: 0.12, t1: 0.92, ease: "out", tip: 0.1, grow2: 0.35, thin: 0.55 }),
      N(7, "mmerge", 900, 430),
      N(8, "meshout", 1180, 430),
      N(9, "mwitness", 1180, 560, { src: "man", alpha: 0.45 })],
    links: [L(1, 3, "curve"), L(2, 4, "curve"), L(1, 5, "path"), L(2, 6, "path"), L(3, 5), L(4, 6), L(5, 7, "a"), L(6, 7, "b"), L(7, 8)] });
  MP.rootTravel = () => ({ name: "Root crawling toward a target (VAT)", nodes: [
      N(1, "mcline", 0, 40, { ux0: -300, uy0: 0, uz0: 0, ux1: 0, uy1: 0, uz1: 0, n: 64 }),
      N(2, "mcnoise", 280, 40, { amt: 18, size: 70, seed: 3, pin0: 0.05, pin1: 0, n: 160 }),
      N(3, "msweep", 560, -150, { profile: "tube", radius: 4, segs: 160, sides: 8, shape: "const", facing: "follow", up: "Z" }),
      N(4, "mgrow", 840, 40, { motion: "travel", slen: 0.45, t0: 0, t1: 1, ease: "inout", tip: 0.12 }),
      N(5, "meshout", 1120, 40),
      N(6, "mwitness", 840, 300, { src: "man", alpha: 0.4 })],
    links: [L(1, 2, "curve"), L(2, 3, "curve"), L(2, 4, "path"), L(3, 4), L(4, 5)] });
})();
