/* VFX All-in-One · fx-curves.js — "value over time" curves, the way VFX artists read them.
 * - On the node: the curve drawn over its thumbnail (time nodes: full size, other nodes: a band at the bottom), with a dot at the current frame.
 * - In the drawer: a bigger "Over time" curve under the settings.
 * - In the stopwatch editor: the curve of every animated setting.
 * Display only: 2D canvas, redrawn when the graph changes or the frame moves. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const app = () => AF.app;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ease = (t, m) => { t = clamp01(t); return m === "in" ? t * t : m === "out" ? 1 - (1 - t) * (1 - t) : m === "inout" ? t * t * (3 - 2 * t) : t; };
  const loop = () => { const P = app().P; return P.kind === "mesh" ? !!P.meshLoop : P.mode === "loop"; };
  /* value of a setting at time t: follows the stopwatch animation when there is one */
  function pv(n, k, t) {
    const s = n.anim && n.anim[k];
    if (s && AF.anim && AF.anim.sample) { try { return AF.anim.sample(s, t, loop(), AF.anim.fieldOf ? AF.anim.fieldOf(app().DEFS[n.type], k) : null); } catch (e) {} }
    return +n.p[k];
  }

  /* curve specs per node type: { label, f(t), band? (true = drawn as a band at the bottom of the thumbnail) } */
  const SPECS = {
    time: n => ({ label: "Time", f: t => t, lo: 0, hi: 1 }),
    curve: n => ({ label: "Value", f: t => { const v0 = pv(n, "v0", t), v1 = pv(n, "v1", t), d = pv(n, "delay", t), du = Math.max(pv(n, "dur", t), 1e-3); return v0 + (v1 - v0) * ease((t - d) / du, n.p.ease); } }),
    pulse: n => ({ label: "Value", f: t => { const lo = pv(n, "lo", t), hi = pv(n, "hi", t); return lo + (hi - lo) * (0.5 + 0.5 * Math.sin((t * pv(n, "cycles", t) + pv(n, "phase", t)) * Math.PI * 2)); } }),
    rotator: n => ({ label: "Angle°", band: true, f: t => pv(n, "angle", t) + pv(n, "turns", t) * 360 * t }),
    transform: n => (+n.p.scaleEnd === 1 && !(n.anim && (n.anim.scaleEnd || n.anim.scale))) ? null :
      ({ label: "Scale", band: true, f: t => pv(n, "scale", t) * (1 + (pv(n, "scaleEnd", t) - 1) * ease(t, n.p.ease)) }),
    ero_node: n => n.p.mode === "manual"
      ? (n.anim && n.anim.amt ? { label: "Erosion", band: true, lo: 0, hi: 1, f: t => pv(n, "amt", t) } : null)
      : { label: "Erosion", band: true, lo: 0, hi: 1, f: t => { const e0 = pv(n, "e0", t), e1 = pv(n, "e1", t); return e0 + (e1 - e0) * Math.pow(clamp01(t), Math.max(pv(n, "curve", t), 0.05)); } }
  };
  function specOf(n) {
    const d = app().DEFS[n.type]; let s = null;
    if (SPECS[n.type]) { try { s = SPECS[n.type](n); } catch (e) { s = null; } }
    else if (d && typeof d.curve === "function") { try { s = d.curve(n, { pv, ease }); } catch (e) { s = null; } }
    return s;
  }

  /* ---------- plots: the curve is drawn once (graph change / resize), only a small DOM dot moves with the frame ----------
     (redrawing 2D canvases every frame competes with the WebGL work on a software GPU: 25 s vs 15 s to fill 60 thumbnails) */
  const COL = { get line() { return window.AF.acc(); }, get fill() { return window.AF.acc(.16); }, grid: "rgba(255,255,255,.07)", bg: "rgba(19,19,22,.92)" };
  const fmt = v => !Number.isFinite(v) ? "–" : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
  const tNow = () => { const a = app(); try { return a.frameT(a.frame); } catch (e) { return 0; } };
  /* a plot = host element (position: relative) holding a canvas, a vertical line, a dot and an optional label */
  function makePlot(host, labels) {
    const cv = document.createElement("canvas"), ln = document.createElement("i"), dot = document.createElement("b");
    ln.className = "cv-ln"; dot.className = "cv-dot"; host.classList.add("cv-host"); host.append(cv, ln, dot);
    let lab = null; if (labels) { lab = document.createElement("span"); lab.className = "cv-lab"; const r = document.createElement("span"); r.className = "cv-lab r"; r.textContent = "time →"; host.append(lab, r); }
    return { host, cv, ln, dot, lab, key: "", map: null, spec: null, lastT: NaN, labels };
  }
  function drawPlot(pl, spec, key) {
    pl.spec = spec;
    const cv = pl.cv, dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    const k = key + "|" + cw + "x" + ch + "|" + dpr; if (k === pl.key) return; pl.key = k; pl.lastT = NaN;
    const w = Math.round(cw * dpr), h = Math.round(ch * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const x = cv.getContext("2d"); x.clearRect(0, 0, w, h); x.fillStyle = COL.bg; x.fillRect(0, 0, w, h);
    const N = Math.max(24, Math.min(160, cw >> 1)), ys = new Float32Array(N + 1);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i <= N; i++) { const v = +spec.f(i / N); ys[i] = Number.isFinite(v) ? v : 0; lo = Math.min(lo, ys[i]); hi = Math.max(hi, ys[i]); }
    if (spec.lo !== undefined) lo = Math.min(lo, spec.lo); if (spec.hi !== undefined) hi = Math.max(hi, spec.hi);
    if (hi - lo < 1e-6) { lo -= 0.5; hi += 0.5; }
    if (spec.pad) { const e = (hi - lo) * spec.pad; lo -= e; hi += e; }   // room above / below the curve to place new keys
    const pt = 6 + (pl.labels ? 11 : 0), pb = 6, pL = 6, pR = 6;   // CSS px
    const X = a => pL + (cw - pL - pR) * a, Y = v => ch - pb - (ch - pt - pb) * (v - lo) / (hi - lo);
    pl.map = { X, Y, lo, hi, pt, pb, pL, pR, cw, ch };
    x.save(); x.scale(dpr, dpr);
    x.strokeStyle = COL.grid; x.lineWidth = 1; x.beginPath();
    [0, 0.5, 1].forEach(a => { x.moveTo(X(a), pt); x.lineTo(X(a), ch - pb); });
    if (lo < 0 && hi > 0) { x.moveTo(pL, Y(0)); x.lineTo(cw - pR, Y(0)); }
    x.stroke();
    x.beginPath(); for (let i = 0; i <= N; i++) { const px = X(i / N), py = Y(ys[i]); i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.lineWidth = 2; x.strokeStyle = COL.line; x.lineJoin = "round"; x.stroke();
    x.lineTo(X(1), ch - pb); x.lineTo(X(0), ch - pb); x.closePath(); x.fillStyle = COL.fill; x.fill();
    if (spec.keys) { const ks = spec.keys(); if (ks && ks.length) {   // keyframes: small diamonds on the curve
      x.fillStyle = "#ffd479"; x.strokeStyle = "rgba(19,19,22,.9)"; x.lineWidth = 1;
      ks.forEach(kv => { const px = X(kv[0]), py = Y(kv[1]); x.beginPath(); x.moveTo(px, py - 4.5); x.lineTo(px + 4.5, py); x.lineTo(px, py + 4.5); x.lineTo(px - 4.5, py); x.closePath(); x.fill(); x.stroke(); }); } }
    x.restore();
    Object.assign(pl.ln.style, { top: pt + "px", height: (ch - pt - pb) + "px" });
  }
  function movePlot(pl, t) {
    if (!pl.map || !pl.spec || t === pl.lastT) return; pl.lastT = t;
    const u = clamp01(t), v = +pl.spec.f(u), m = pl.map, px = m.X(u), py = m.Y(Number.isFinite(v) ? v : m.lo);
    if (Math.abs(px - (pl.px || -99)) < 0.4 && Math.abs(py - (pl.py || -99)) < 0.4 && !pl.lab) return; pl.px = px; pl.py = py;   // no sub-pixel moves
    pl.dot.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; pl.ln.style.transform = `translateX(${px.toFixed(1)}px)`;
    if (pl.lab) pl.lab.textContent = `${pl.spec.label}: ${fmt(v)}`;
  }

  /* ---------- CSS ---------- */
  const st = document.createElement("style");
  st.textContent = `
.cv-host { position: relative; overflow: hidden; }
.cv-host > canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.cv-host > .cv-ln { position: absolute; left: 0; width: 1px; background: rgba(95,224,196,.35); pointer-events: none; will-change: transform; }
.cv-host > .cv-dot { position: absolute; left: -3.5px; top: -3.5px; width: 7px; height: 7px; border-radius: 50%; background: #5fe0c4; box-shadow: 0 0 6px rgba(95,224,196,.7); pointer-events: none; will-change: transform; }
.cv-host > .cv-lab { position: absolute; top: 2px; left: 6px; font: 600 10px/1.2 var(--ui, Manrope, sans-serif); color: var(--muted, #9b9ba3); pointer-events: none; }
.cv-host > .cv-lab.r { left: auto; right: 6px; }
.ncurve { position: absolute; pointer-events: none; border-radius: 0 0 9px 9px; }
.ncurve.full { border-radius: 9px; }
.cv-card { margin: 2px 14px 10px; display: grid; gap: 4px; }
.cv-card .cv-host { height: 82px; border-radius: var(--r-sm, 9px); border: 1px solid var(--line, #2d2d32); }
.cv-card .cv-cap { font-size: 11px; color: var(--muted, #9b9ba3); }
.cv-host > .cv-big { position: absolute; right: 4px; bottom: 4px; width: 22px; height: 22px; border-radius: 6px; border: 1px solid var(--line, #2d2d32); background: rgba(19,19,22,.85); color: var(--text, #e6e8f0); font-size: 13px; line-height: 1; cursor: pointer; padding: 0; }
.cv-host > .cv-big:hover { border-color: var(--accent); color: #fff; }
.cve-ov { position: fixed; inset: 0; z-index: 9000; background: rgba(6,7,12,.6); display: grid; place-items: center; }
.cve { width: min(1100px, 94vw); height: min(640px, 86vh); display: grid; grid-template-rows: auto 1fr auto; gap: 8px; padding: 12px; border-radius: 14px; background: var(--panel, #19191c); border: 1px solid var(--line, #2d2d32); box-shadow: 0 20px 60px rgba(0,0,0,.5); }
.cve-h { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cve-h .cve-t { color: var(--muted, #9b9ba3); font-size: 12px; }
.cve-h .cve-sp { flex: 1; }
.cve-modes { display: flex; gap: 3px; }
.cve-m { padding: 4px 8px; font-size: 11px; }
.cve-m.on, .cve-m.on:disabled { background: var(--accent); color: #0e0e10; font-weight: 700; opacity: 1; }
.cve-f { display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--muted, #9b9ba3); }
.cve-f input { width: 72px; }
.cve-c { position: relative; min-height: 0; border-radius: 10px; overflow: hidden; border: 1px solid var(--line, #2d2d32); }
.cve-c canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: crosshair; touch-action: none; }
.cve-help { font-size: 11px; color: var(--muted, #9b9ba3); }
.cve { grid-template-rows: auto auto 1fr auto; }
.cve-p { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
.cve-p .lbl { font-size: 11px; color: var(--muted, #9b9ba3); margin-right: 2px; }
.cve-p .btn { padding: 3px 9px; font-size: 11.5px; }
.cve-p .btn.anim::before { content: "◆ "; color: #ffd479; }
.cve-p .btn.on { background: var(--accent); color: #0e0e10; font-weight: 700; }
.cve-tool.on { background: #5fe0c4; color: #0e0e10; font-weight: 700; }
.anim-ed .cv-host.cv-anim { height: 84px; border-radius: 8px; border: 1px solid var(--line, #2d2d32); cursor: crosshair; }`;
  document.head.appendChild(st);

  /* ---------- node overlays (re-synced only when the graph changes) ---------- */
  const over = new Map();   // node id -> plot
  function syncNodes() {
    const a = app(); if (!a || !a.nodeEls) return;
    const seen = new Set(), v = a.version;
    a.nodeEls.forEach((el, id) => {
      const n = a.node(id); if (!n) return; const sp = a.P.kind === "mesh" ? null : specOf(n), prev = sp && el.querySelector(".nprev");
      let o = over.get(id);
      if (!sp || !prev) { if (o) { o.host.remove(); over.delete(id); } return; }
      seen.add(id);
      if (!o || o.host.parentElement !== el) { if (o) o.host.remove(); const host = document.createElement("div"); host.className = "ncurve"; el.appendChild(host); o = makePlot(host, false); over.set(id, o); }
      const full = !sp.band, H = full ? prev.offsetHeight : Math.round(prev.offsetHeight * 0.36);
      o.host.classList.toggle("full", full);
      Object.assign(o.host.style, { left: prev.offsetLeft + "px", top: (prev.offsetTop + prev.offsetHeight - H) + "px", width: prev.offsetWidth + "px", height: H + "px" });
      drawPlot(o, sp, "v" + v);
    });
    over.forEach((o, id) => { if (!seen.has(id)) { o.host.remove(); over.delete(id); } });
  }

  /* ---------- drawer ---------- */
  let drawerPlot = null, drawerNode = null;
  function drawer(box, n) {
    drawerPlot = null; drawerNode = null;
    const sp = specOf(n); if (!sp) return;
    const card = document.createElement("div"); card.className = "cv-card";
    card.dataset.tip = "How this value changes over the animation: left = first frame, right = last frame. The green dot is the current frame. In Unreal this is the curve you would draw in Niagara or in a Curve asset.";
    const cap = document.createElement("div"); cap.className = "cv-cap"; cap.textContent = "Over time";
    const host = document.createElement("div"); card.append(cap, host); box.appendChild(card);
    drawerPlot = makePlot(host, true); drawerNode = n.id; dirtyPlots = true;
  }
  /* stopwatch editor: the curve of one animated setting */
  const animPlots = new Set();
  function anim(n, f, k, onAddKey) {
    const host = document.createElement("div"); host.className = "cv-anim";
    host.dataset.tip = "The animated value over the whole animation (left = first frame, right = last). The green dot is the current frame." + (onAddKey ? " Double-click anywhere on the graph to add a key there (time and value), like in Unreal's curve editor. Double-click a key to move it to the clicked value." : "");
    const pl = makePlot(host, true);
    pl.spec = { label: f.label || k, f: t => pv(n, k, t), pad: onAddKey ? 0.2 : 0, keys: () => n.anim && n.anim[k] && n.anim[k].mode === "keys" ? n.anim[k].keys : null };
    if (onAddKey && onAddKey.open) { const bt = document.createElement("button"); bt.className = "cv-big"; bt.type = "button"; bt.textContent = "⤢"; bt.setAttribute("aria-label", "Open the curve editor");
      bt.dataset.tip = "Open the big Curve Editor (like Unreal's): middle-click to add keys, drag them, tangents, zoom and pan."; bt.addEventListener("click", e => { e.stopPropagation(); onAddKey.open(); }); bt.addEventListener("dblclick", e => e.stopPropagation()); host.appendChild(bt); }
    if (onAddKey) host.addEventListener("dblclick", e => {
      e.preventDefault(); e.stopPropagation(); const m = pl.map; if (!m) return;
      const r = pl.cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const t = clamp01((px - m.pL) / Math.max(1, m.cw - m.pL - m.pR)), v = m.lo + (m.hi - m.lo) * (m.ch - m.pb - py) / Math.max(1, m.ch - m.pt - m.pb);
      (onAddKey.add || onAddKey)(t, v);
    });
    animPlots.add(pl); dirtyPlots = true; return host;
  }


  /* ---------- Curve Editor (big window, like Unreal's Curve Editor) ----------
   * Middle-click or double-click: add a key there · click a key: select (Shift / Ctrl: add to the selection) · drag: move it (time snaps to frames, Shift locks the axis)
   * drag on empty space: box select · drag a tangent handle: set the slope (key becomes User, Alt: Break) · Delete: remove · F: frame all
   * wheel: zoom (Ctrl: value only, Shift: time only) · right-drag (or middle-drag): pan · click the time ruler: go to that frame · Esc: close */
  const KM = [["auto", "Auto", "Smooth curve through the neighbours (Unreal Auto)."], ["user", "User", "Your own slope: drag a handle, both sides move together."], ["break", "Break", "Separate in and out slopes: each handle moves alone."],
    ["flat", "Flat", "Flat tangents: eases in and out of the key."], ["linear", "Linear", "Straight line to the next key."], ["constant", "Constant", "Holds the value until the next key (step)."]];
  let edOpen = null;
  function openEditor(n, f, k, api) {
    if (edOpen) edOpen.close();
    const a = app(), A = AF.anim, label = (f.label || k).replace(/<[^>]*>/g, "");
    const ov = document.createElement("div"); ov.className = "cve-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Curve editor");
    ov.innerHTML = `<div class="cve"><div class="cve-h"><b>Curve Editor</b><span class="cve-t"></span><span class="cve-sp"></span>
      <span class="cve-modes">${KM.map(m => `<button class="btn cve-m" data-m="${m[0]}" data-tip="${m[2]} Applies to the selected keys.">${m[1]}</button>`).join("")}</span>
      <label class="cve-f" data-tip="Frame of the selected key">Frame <input type="number" step="1" class="cve-fr"></label><label class="cve-f" data-tip="Value of the selected key">Value <input type="number" step="any" class="cve-v"></label>
      <button class="btn cve-add" data-tip="Add a key at the current frame (K), on the curve's value there.">+ Key</button><button class="btn cve-tool" data-tip="Draw tool (D): hold the left button and draw the curve freely; keys are placed along your stroke. Click again to go back to the selection tool.">✎ Draw</button>
      <button class="btn cve-fit" data-tip="Frame all (F)">Frame all</button><button class="btn icon cve-x" aria-label="Close the curve editor (Esc)" data-tip="Close (Esc)">×</button></div>
      <div class="cve-p"></div>
      <div class="cve-c"><canvas></canvas></div>
      <div class="cve-help">Middle-click or double-click: add a key · + Key / K: key at the current frame · ✎ Draw / D: draw the curve by hand · Click: select (Shift: add) · Drag: move (Shift: one axis) · Drag empty space: box select · Handles: tangents (Alt: break) · Auto…Constant: tangent of the selected keys (all keys when none is selected) · Delete: remove · Wheel: zoom (Ctrl: value, Shift: time) · Right-drag: pan · Ruler: go to frame · F: frame all</div></div>`;
    document.body.appendChild(ov);
    ov.querySelector(".cve-t").textContent = `${(a.DEFS[n.type] && a.DEFS[n.type].title) || n.type} · ${label}`;
    const cv = ov.querySelector("canvas"), host = ov.querySelector(".cve-c"), ctx = cv.getContext("2d");
    const spec = () => n.anim && n.anim[k];
    const keys = () => { const s = spec(); return s && s.mode === "keys" ? s.keys : null; };
    const N = () => api.frames(), loopOn = () => api.loop(), tOfF = fr => loopOn() ? fr / N() : fr / Math.max(1, N() - 1), fOfT = t => t * (loopOn() ? N() : N() - 1);
    const val = t => { const s = spec(); return s ? A.sample(s, t, loopOn(), null) : +n.p[k]; };
    let sel = new Set(), view = null, drag = null, hover = null, tool = "select";
    const PADL = 56, PADB = 26, PADT = 10, PADR = 14;
    const W = () => cv.clientWidth, H = () => cv.clientHeight;
    const X = t => PADL + (t - view.t0) / (view.t1 - view.t0) * (W() - PADL - PADR), Y = v => PADT + (view.v1 - v) / (view.v1 - view.v0) * (H() - PADT - PADB);
    const T = x => view.t0 + (x - PADL) / (W() - PADL - PADR) * (view.t1 - view.t0), Vv = y => view.v1 - (y - PADT) / (H() - PADT - PADB) * (view.v1 - view.v0);
    function fit() {
      let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 200; i++) { const v = val(i / 200); lo = Math.min(lo, v); hi = Math.max(hi, v); }
      (keys() || []).forEach(kv => { lo = Math.min(lo, kv[1]); hi = Math.max(hi, kv[1]); });
      if (!(hi - lo > 1e-6)) { const c = Number.isFinite(lo) ? lo : 0, d = Math.max(1, Math.abs(c) * 0.5); lo = c - d; hi = c + d; }
      const m = (hi - lo) * 0.15; view = { t0: -0.04, t1: 1.04, v0: lo - m, v1: hi + m }; draw();
    }
    const nice = span => { const p = Math.pow(10, Math.floor(Math.log10(span))), r = span / p; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p; };
    function draw() {
      if (!view) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = W(), h = H(); if (!w || !h || !view) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.fillStyle = "#11131b"; ctx.fillRect(0, 0, w, h);
      // animation range
      ctx.fillStyle = window.AF.acc(.05); ctx.fillRect(X(0), PADT, X(1) - X(0), h - PADT - PADB);
      ctx.font = "11px var(--mono, monospace)"; ctx.textBaseline = "middle";
      // value grid
      const vs = nice((view.v1 - view.v0) / 6); ctx.strokeStyle = "rgba(255,255,255,.06)"; ctx.fillStyle = "#9b9ba3"; ctx.lineWidth = 1; ctx.textAlign = "right";
      for (let v = Math.ceil(view.v0 / vs) * vs; v <= view.v1; v += vs) { const y = Math.round(Y(v)) + 0.5; ctx.beginPath(); ctx.moveTo(PADL, y); ctx.lineTo(w - PADR, y); ctx.stroke(); ctx.fillText(fmt(+v.toFixed(6)), PADL - 6, y); }
      if (view.v0 < 0 && view.v1 > 0) { ctx.strokeStyle = "rgba(255,255,255,.16)"; const y = Math.round(Y(0)) + 0.5; ctx.beginPath(); ctx.moveTo(PADL, y); ctx.lineTo(w - PADR, y); ctx.stroke(); }
      // frame grid + ruler
      const nF = N(), fspan = fOfT(view.t1) - fOfT(view.t0), fs = Math.max(1, nice(fspan / 10)); ctx.textAlign = "center";
      for (let fr = Math.max(0, Math.ceil(fOfT(view.t0) / fs) * fs); fr <= Math.min(fOfT(view.t1), loopOn() ? nF : nF - 1); fr += fs) { const x = Math.round(X(tOfF(fr))) + 0.5; ctx.strokeStyle = fr === 0 || fr === (loopOn() ? nF : nF - 1) ? window.AF.acc(.35) : "rgba(255,255,255,.05)";
        ctx.beginPath(); ctx.moveTo(x, PADT); ctx.lineTo(x, h - PADB); ctx.stroke(); ctx.fillStyle = "#9b9ba3"; ctx.fillText(String(Math.round(fr) + 1), x, h - PADB / 2); }
      ctx.fillStyle = "rgba(255,255,255,.03)"; ctx.fillRect(PADL, h - PADB, w - PADL - PADR, PADB);
      // curve
      ctx.save(); ctx.beginPath(); ctx.rect(PADL, PADT, w - PADL - PADR, h - PADT - PADB); ctx.clip();
      ctx.beginPath(); const steps = Math.max(100, Math.round(w)); for (let i = 0; i <= steps; i++) { const t = view.t0 + (view.t1 - view.t0) * i / steps, tt = Math.max(0, Math.min(1, t)), x = X(t), y = Y(val(tt)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = window.AF.acc(); ctx.lineWidth = 2; ctx.stroke();
      // current frame
      const ct = tNow(), cx = X(ct); ctx.strokeStyle = "rgba(95,224,196,.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, PADT); ctx.lineTo(cx, h - PADB); ctx.stroke();
      ctx.fillStyle = "#5fe0c4"; ctx.beginPath(); ctx.arc(cx, Y(val(ct)), 4, 0, 7); ctx.fill();
      // keys + handles
      const ks = keys(), s = spec();
      if (ks) ks.forEach((kv, i) => { const x = X(kv[0]), y = Y(kv[1]), on = sel.has(kv);
        if (on && kmodeOf(kv) !== "linear" && kmodeOf(kv) !== "constant") { const sl = A.keySlopes(ks, i, loopOn(), s.ease); [[-1, sl[0]], [1, sl[1]]].forEach(([dir, m]) => { const hp = handlePos(kv, dir, m);
          ctx.strokeStyle = "rgba(255,212,121,.6)"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(hp[0], hp[1]); ctx.stroke(); ctx.fillStyle = "#ffd479"; ctx.beginPath(); ctx.arc(hp[0], hp[1], 3.5, 0, 7); ctx.fill(); }); }
        ctx.fillStyle = on ? "#ffffff" : hover === kv ? "#ffe6a8" : "#ffd479"; ctx.strokeStyle = "#11131b"; ctx.lineWidth = 1.5; const r = on ? 6 : 5;
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); ctx.stroke(); });
      if (drag && drag.kind === "box") { ctx.fillStyle = window.AF.acc(.12); ctx.strokeStyle = window.AF.acc(.7); const x0 = Math.min(drag.x0, drag.x1), y0 = Math.min(drag.y0, drag.y1); ctx.fillRect(x0, y0, Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); ctx.strokeRect(x0 + 0.5, y0 + 0.5, Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); }
      if (drag && drag.kind === "draw" && drag.pts.length > 1) { ctx.strokeStyle = "#5fe0c4"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); drag.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.setLineDash([]); }
      ctx.restore();
      if (!ks) { ctx.fillStyle = "#9b9ba3"; ctx.textAlign = "left"; ctx.fillText(`${(spec() && spec().mode) || ""} curve: middle-click or double-click to start placing keys (the current shape is kept).`, PADL + 10, PADT + 14); }
      syncFields();
    }
    const kmodeOf = kv => kv[2] || (spec() && spec().ease === "linear" ? "linear" : "flat");
    const HL = 46;   // handle length in px
    function handlePos(kv, dir, m) { const px = (view.t1 - view.t0) / (W() - PADL - PADR), pv = (view.v1 - view.v0) / (H() - PADT - PADB);
      const dx = 1, dy = -m * px / pv, l = Math.hypot(dx, dy); return [X(kv[0]) + dir * HL * dx / l, Y(kv[1]) + dir * HL * dy / l]; }
    function syncFields() {
      const fr = ov.querySelector(".cve-fr"), vv = ov.querySelector(".cve-v"), one = sel.size === 1 ? [...sel][0] : null;
      [fr, vv].forEach(i => i.disabled = !one); if (one && document.activeElement !== fr) fr.value = Math.round(fOfT(one[0])) + 1; if (one && document.activeElement !== vv) vv.value = +one[1].toFixed(4);
      if (!one) { fr.value = ""; vv.value = ""; }
      const tgt = sel.size ? [...sel] : (keys() || []);
      ov.querySelectorAll(".cve-m").forEach(b => { b.disabled = false; b.classList.toggle("on", !!tgt.length && tgt.every(kv => kmodeOf(kv) === b.dataset.m)); });
    }
    const stp = f.step > 0 ? f.step : 0.001, clampV = v => { v = Math.max(f.min ?? -1e6, Math.min(f.max ?? 1e6, v)); return +(Math.round(v / stp) * stp).toFixed(6); };
    const snapT = t => api.snapT(Math.max(0, Math.min(1, t)));
    let edited = false;
    const begin = () => { if (!edited) { api.beginEdit(); edited = true; } if (!keys()) api.toKeys(); };
    const changed = (rebuild) => { const ks = keys(); if (ks) ks.sort((p, q) => p[0] - q[0]); api.commit(!!rebuild); dirtyPlots = true; draw(); };
    const end = () => { if (edited) { edited = false; api.commit(true); } };
    function addKey(x, y) {
      begin(); const ks = keys(), t = snapT(T(x)), v = clampV(Vv(y)); let kv = ks.find(e => Math.abs(e[0] - t) < 1e-6);
      if (kv) kv[1] = v; else { kv = [t, v, "auto"]; ks.push(kv); } sel = new Set([kv]); changed(); end();
    }
    /* hand-drawn stroke -> keys: one sample per frame under the stroke, simplified (Ramer–Douglas–Peucker, 4 px), replacing the keys in that time range */
    function strokeToKeys(pts) {
      if (pts.length < 2) { const [x, y] = pts[0]; addKey(x, y); return; }
      const sp = pts.map(([x, y]) => [Math.max(0, Math.min(1, T(x))), Vv(y), x, y]).sort((a, b) => a[0] - b[0]);
      const ta = sp[0][0], tb = sp[sp.length - 1][0], fa = Math.round(fOfT(ta)), fb = Math.round(fOfT(tb)); if (fb <= fa) { addKey(sp[0][2], sp[0][3]); return; }
      const valAt = t => { let i = 0; while (i < sp.length - 2 && sp[i + 1][0] < t) i++; const a = sp[i], b = sp[i + 1] || a, d = b[0] - a[0]; return d > 1e-9 ? a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (t - a[0]) / d)) : a[1]; };
      const smp = []; for (let fr = fa; fr <= fb; fr++) { const t = snapT(tOfF(fr)); if (smp.length && Math.abs(smp[smp.length - 1][0] - t) < 1e-9) continue; smp.push([t, clampV(valAt(t))]); }
      const keep = new Uint8Array(smp.length); keep[0] = keep[smp.length - 1] = 1;
      const rdp = (i, j) => { if (j <= i + 1) return; const ax = X(smp[i][0]), ay = Y(smp[i][1]), bx = X(smp[j][0]), by = Y(smp[j][1]); let best = -1, bd = 4;
        for (let k = i + 1; k < j; k++) { const px = X(smp[k][0]), py = Y(smp[k][1]), L = Math.hypot(bx - ax, by - ay) || 1, d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / L; if (d > bd) { bd = d; best = k; } }
        if (best > 0) { keep[best] = 1; rdp(i, best); rdp(best, j); } };
      rdp(0, smp.length - 1);
      begin(); const ks = keys(), t0 = smp[0][0], t1 = smp[smp.length - 1][0];
      const left = ks.filter(kv => kv[0] < t0 - 1e-6 || kv[0] > t1 + 1e-6); ks.length = 0; left.forEach(kv => ks.push(kv));
      sel = new Set(); smp.forEach((q, i) => { if (keep[i]) { const kv = [q[0], q[1], "auto"]; ks.push(kv); sel.add(kv); } });
      changed(); end();
    }
    function addNow() { const t = snapT(api.now ? api.now() : tNow()); begin(); const ks = keys(), v = clampV(val(t)); let kv = ks.find(e => Math.abs(e[0] - t) < 1e-6); if (kv) kv[1] = v; else { kv = [t, v, "auto"]; ks.push(kv); } sel = new Set([kv]); changed(); end(); }
    const setTool = tl => { tool = tl; ov.querySelector(".cve-tool").classList.toggle("on", tl === "draw"); cv.style.cursor = tl === "draw" ? "cell" : "crosshair"; };
    const pick = (x, y) => { const ks = keys(); if (!ks) return null; let best = null, bd = 9; ks.forEach(kv => { const d = Math.hypot(X(kv[0]) - x, Y(kv[1]) - y); if (d < bd) { bd = d; best = kv; } }); return best; };
    const pickHandle = (x, y) => { const ks = keys(); if (!ks) return null; const s = spec(); let r = null;
      ks.forEach((kv, i) => { if (!sel.has(kv) || kmodeOf(kv) === "linear" || kmodeOf(kv) === "constant") return; const sl = A.keySlopes(ks, i, loopOn(), s.ease);
        [[-1, sl[0]], [1, sl[1]]].forEach(([dir, m]) => { const hp = handlePos(kv, dir, m); if (Math.hypot(hp[0] - x, hp[1] - y) < 7) r = { kv, dir }; }); }); return r; };
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("pointerdown", e => {
      const [x, y] = pos(e); cv.setPointerCapture(e.pointerId);
      if (e.button === 2 || e.button === 1) { drag = { kind: "pan", x, y, v: Object.assign({}, view), moved: false, mid: e.button === 1 }; e.preventDefault(); return; }
      if (y > H() - PADB) { drag = { kind: "scrub" }; api.setTime(snapT(T(x))); draw(); return; }
      if (tool === "draw" && e.button === 0) { drag = { kind: "draw", pts: [[x, y]] }; draw(); return; }
      const hd = pickHandle(x, y); if (hd) { begin(); drag = { kind: "handle", hd, alt: e.altKey }; return; }
      const kv = pick(x, y);
      if (kv) { if (e.shiftKey || e.ctrlKey || e.metaKey) { if (sel.has(kv) && (e.ctrlKey || e.metaKey)) sel.delete(kv); else sel.add(kv); } else if (!sel.has(kv)) sel = new Set([kv]);
        drag = { kind: "move", x, y, start: [...sel].map(q => [q, q[0], q[1]]), lock: null, moved: false }; draw(); return; }
      if (!(e.shiftKey || e.ctrlKey)) sel.clear(); drag = { kind: "box", x0: x, y0: y, x1: x, y1: y, add: e.shiftKey || e.ctrlKey, base: new Set(sel) }; draw();
    });
    cv.addEventListener("pointermove", e => {
      const [x, y] = pos(e);
      if (!drag) { if (tool === "draw") return; const h = pick(x, y); if (h !== hover) { hover = h; cv.style.cursor = h ? "grab" : "crosshair"; draw(); } return; }
      if (drag.kind === "pan") { if (Math.hypot(x - drag.x, y - drag.y) > 3) drag.moved = true; const dt = (x - drag.x) / (W() - PADL - PADR) * (drag.v.t1 - drag.v.t0), dv = (y - drag.y) / (H() - PADT - PADB) * (drag.v.v1 - drag.v.v0);
        view = { t0: drag.v.t0 - dt, t1: drag.v.t1 - dt, v0: drag.v.v0 + dv, v1: drag.v.v1 + dv }; draw(); return; }
      if (drag.kind === "scrub") { api.setTime(snapT(T(x))); draw(); return; }
      if (drag.kind === "draw") { const l = drag.pts[drag.pts.length - 1]; if (Math.hypot(x - l[0], y - l[1]) >= 2) drag.pts.push([x, y]); draw(); return; }
      if (drag.kind === "box") { drag.x1 = x; drag.y1 = y; const ks = keys() || [], x0 = Math.min(drag.x0, x), x1 = Math.max(drag.x0, x), y0 = Math.min(drag.y0, y), y1 = Math.max(drag.y0, y);
        sel = new Set(drag.add ? drag.base : []); ks.forEach(kv => { const kx = X(kv[0]), ky = Y(kv[1]); if (kx >= x0 && kx <= x1 && ky >= y0 && ky <= y1) sel.add(kv); }); draw(); return; }
      if (drag.kind === "handle") { const kv = drag.hd.kv, dx = (x - X(kv[0])) * drag.hd.dir, px = (view.t1 - view.t0) / (W() - PADL - PADR), pv = (view.v1 - view.v0) / (H() - PADT - PADB);
        const m = dx > 2 ? -((y - Y(kv[1])) * drag.hd.dir) / dx * pv / px : (y < Y(kv[1])) === (drag.hd.dir > 0) ? 1e4 : -1e4;
        const ks = keys(), i = ks.indexOf(kv), sl = A.keySlopes(ks, i, loopOn(), spec().ease);
        if (drag.alt || kv[2] === "break") { kv[2] = "break"; kv[3] = drag.hd.dir < 0 ? m : sl[0]; kv[4] = drag.hd.dir > 0 ? m : sl[1]; } else { kv[2] = "user"; kv[3] = m; kv[4] = m; }
        changed(); return; }
      if (drag.kind === "move") { if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 3) return; if (!drag.moved) { begin(); drag.moved = true; }
        let dt = T(x) - T(drag.x), dv = Vv(y) - Vv(drag.y);
        if (e.shiftKey) { if (!drag.lock) drag.lock = Math.abs(x - drag.x) > Math.abs(y - drag.y) ? "t" : "v"; if (drag.lock === "t") dv = 0; else dt = 0; } else drag.lock = null;
        drag.start.forEach(([kv, t0, v0]) => { kv[0] = snapT(t0 + dt); kv[1] = clampV(v0 + dv); });
        const ks = keys(); ks.sort((p, q) => p[0] - q[0]);
        for (let i = ks.length - 1; i > 0; i--) if (Math.abs(ks[i][0] - ks[i - 1][0]) < 1e-6) { const drop = sel.has(ks[i]) ? i - 1 : i; if (!sel.has(ks[drop])) ks.splice(drop, 1); }   // a moved key replaces the one it lands on
        changed(); }
    });
    const up = e => {
      const [x, y] = pos(e);
      if (drag && drag.kind === "pan" && drag.mid && !drag.moved) { drag = null; addKey(x, y); return; }   // middle-click: add a key (Unreal)
      if (drag && (drag.kind === "move" || drag.kind === "handle")) { drag = null; end(); draw(); return; }
      if (drag && drag.kind === "draw") { const pts = drag.pts; drag = null; strokeToKeys(pts); return; }
      drag = null; draw();
    };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { drag = null; end(); draw(); });
    cv.addEventListener("dblclick", e => { const [x, y] = pos(e); if (y > H() - PADB || pick(x, y)) return; addKey(x, y); });
    cv.addEventListener("wheel", e => { e.preventDefault(); const [x, y] = pos(e), z = Math.exp((e.deltaY > 0 ? 1 : -1) * 0.12), t = T(x), v = Vv(y);
      if (!e.ctrlKey) { view.t0 = t + (view.t0 - t) * z; view.t1 = t + (view.t1 - t) * z; }
      if (!e.shiftKey) { view.v0 = v + (view.v0 - v) * z; view.v1 = v + (view.v1 - v) * z; } draw(); }, { passive: false });
    const delSel = () => { const ks = keys(); if (!ks || !sel.size) return; const left = ks.filter(kv => !sel.has(kv)); if (!left.length) { api.toast("A curve keeps at least one key."); return; }
      begin(); ks.length = 0; left.forEach(kv => ks.push(kv)); sel.clear(); changed(); end(); };
    const onKey = e => { if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { if (e.key === "Escape") e.target.blur(); return; }
      if (e.key === "Escape") { e.preventDefault(); close(); } else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); delSel(); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); fit(); }
      else if ((e.key === "k" || e.key === "K") && !e.ctrlKey && !e.metaKey) { e.preventDefault(); addNow(); }
      else if ((e.key === "d" || e.key === "D") && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setTool(tool === "draw" ? "select" : "draw"); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); sel = new Set(keys() || []); draw(); }
      e.stopPropagation(); };
    window.addEventListener("keydown", onKey, true);
    ov.querySelectorAll(".cve-m").forEach(b => b.onclick = () => { begin(); const ks = keys(), s = spec(), tgt = sel.size ? [...sel] : ks.slice();
      tgt.forEach(kv => { const m = b.dataset.m; if ((m === "user" || m === "break") && kv[2] !== "user" && kv[2] !== "break") { const sl = A.keySlopes(ks, ks.indexOf(kv), loopOn(), s.ease); kv[3] = sl[0]; kv[4] = sl[1]; if (m === "user") kv[4] = kv[3]; }
        kv[2] = m; if (m !== "user" && m !== "break") kv.length = 3; }); changed(); end(); });
    const fr = ov.querySelector(".cve-fr"), vv = ov.querySelector(".cve-v");
    fr.onchange = () => { const one = sel.size === 1 && [...sel][0]; if (!one || !Number.isFinite(+fr.value)) return; begin(); one[0] = snapT(tOfF(Math.round(+fr.value) - 1)); changed(); end(); };
    vv.onchange = () => { const one = sel.size === 1 && [...sel][0]; if (!one || !Number.isFinite(+vv.value)) return; begin(); one[1] = clampV(+vv.value); changed(); end(); };
    ov.querySelector(".cve-fit").onclick = fit;
    ov.querySelector(".cve-add").onclick = addNow;
    ov.querySelector(".cve-tool").onclick = () => setTool(tool === "draw" ? "select" : "draw");
    cv.addEventListener("mousedown", e => { if (e.button === 1) e.preventDefault(); });   // Windows: no autoscroll on middle-click
    cv.addEventListener("auxclick", e => e.preventDefault());
    { const pr = ov.querySelector(".cve-p"), list = api.params ? api.params() : [];
      if (list.length > 1 && api.switchTo) { pr.innerHTML = `<span class="lbl">Curves of this node:</span>`;
        list.forEach(q => { const b = document.createElement("button"); b.className = "btn" + (q.k === k ? " on" : q.on ? " anim" : ""); b.textContent = q.label.replace(/<[^>]*>/g, "");
          b.dataset.tip = q.k === k ? "The curve you are editing." : q.on ? "Animated: open its curve." : "Not animated yet: click to animate it and draw its curve here.";
          if (q.k !== k) b.onclick = () => { close(); api.switchTo(q.k); }; pr.appendChild(b); }); }
      else pr.hidden = true; }
    function close() { window.removeEventListener("keydown", onKey, true); ro.disconnect(); ov.remove(); edOpen = null; cancelAnimationFrame(raf); api.commit(true); }
    ov.querySelector(".cve-x").onclick = close; ov.addEventListener("pointerdown", e => { if (e.target === ov) close(); });
    const ro = new ResizeObserver(() => draw()); ro.observe(host);
    let raf = 0, lastT = NaN; const tick = () => { raf = requestAnimationFrame(tick); const t = tNow(); if (t !== lastT && !drag) { lastT = t; draw(); } }; raf = requestAnimationFrame(tick);
    try { fit(); } catch (e) { console.error("curve editor fit", e); view = { t0: -0.04, t1: 1.04, v0: -1, v1: 1 }; }
    requestAnimationFrame(() => { try { fit(); } catch (e) { console.error("curve editor fit", e); } });
    edOpen = { close, n, k };
    return edOpen;
  }

  /* ---------- loop: curves on graph change, dots on frame change ---------- */
  let lastVer = -1, lastKind = "", lastCount = -1, dirtyPlots = false, lastNodeMove = 0;
  function redrawAll(force) {
    const a = app(); if (!a) return;
    const v = a.version, cnt = a.nodeEls ? a.nodeEls.size : 0;
    if (force || v !== lastVer || a.P.kind !== lastKind || cnt !== lastCount || dirtyPlots) {
      lastVer = v; lastKind = a.P.kind; lastCount = cnt; dirtyPlots = false; syncNodes();
      if (drawerPlot && drawerPlot.host.isConnected) { const n = a.node(drawerNode), sp = n && specOf(n); if (sp) drawPlot(drawerPlot, sp, "v" + v); }
      animPlots.forEach(pl => { if (!pl.host.isConnected) { animPlots.delete(pl); return; } drawPlot(pl, pl.spec, "v" + v); });
      if (force) { over.forEach(o => o.key = ""); }
    }
    const t = tNow(), now = performance.now();
    if (now - lastNodeMove > 66) { lastNodeMove = now; over.forEach(o => movePlot(o, t)); }   // node dots: 15 fps like the thumbnails
    if (drawerPlot && drawerPlot.host.isConnected) movePlot(drawerPlot, t);
    animPlots.forEach(pl => movePlot(pl, t));
  }
  function tick() { try { redrawAll(false); } catch (e) {} requestAnimationFrame(tick); }
  requestAnimationFrame(tick);

  AF.curves = { drawer, anim, specOf, SPECS, openEditor, redraw: () => { over.forEach(o => o.key = ""); if (drawerPlot) drawerPlot.key = ""; animPlots.forEach(p => p.key = ""); redrawAll(true); } };
})();
