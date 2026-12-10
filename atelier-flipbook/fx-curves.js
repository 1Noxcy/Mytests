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
  const COL = { line: "#9a88ff", fill: "rgba(154,136,255,.16)", grid: "rgba(255,255,255,.07)", bg: "rgba(17,19,27,.92)" };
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
      x.fillStyle = "#ffd479"; x.strokeStyle = "rgba(17,19,27,.9)"; x.lineWidth = 1;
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
.cv-host > .cv-lab { position: absolute; top: 2px; left: 6px; font: 600 10px/1.2 var(--ui, Manrope, sans-serif); color: var(--muted, #959cb2); pointer-events: none; }
.cv-host > .cv-lab.r { left: auto; right: 6px; }
.ncurve { position: absolute; pointer-events: none; border-radius: 0 0 9px 9px; }
.ncurve.full { border-radius: 9px; }
.cv-card { margin: 2px 14px 10px; display: grid; gap: 4px; }
.cv-card .cv-host { height: 82px; border-radius: var(--r-sm, 9px); border: 1px solid var(--line, #2a2f3f); }
.cv-card .cv-cap { font-size: 11px; color: var(--muted, #959cb2); }
.anim-ed .cv-host.cv-anim { height: 84px; border-radius: 8px; border: 1px solid var(--line, #2a2f3f); cursor: crosshair; }`;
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
    if (onAddKey) host.addEventListener("dblclick", e => {
      e.preventDefault(); e.stopPropagation(); const m = pl.map; if (!m) return;
      const r = pl.cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const t = clamp01((px - m.pL) / Math.max(1, m.cw - m.pL - m.pR)), v = m.lo + (m.hi - m.lo) * (m.ch - m.pb - py) / Math.max(1, m.ch - m.pt - m.pb);
      onAddKey(t, v);
    });
    animPlots.add(pl); dirtyPlots = true; return host;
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

  AF.curves = { drawer, anim, specOf, SPECS, redraw: () => { over.forEach(o => o.key = ""); if (drawerPlot) drawerPlot.key = ""; animPlots.forEach(p => p.key = ""); redrawAll(true); } };
})();
