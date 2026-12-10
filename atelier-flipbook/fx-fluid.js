/* fx-fluid.js — "Fluid Sim (Smoke / Fire)": a real 2D smoke simulation (stable fluids: buoyancy, vorticity, pressure
 * projection) run once in a Web Worker, stored as a small sheet inside the node (n.img), then replayed over the animation
 * like Flipbook Sample. Outputs Density (smoke) and Heat (temperature, for fire ramps).
 * The simulation reruns by itself (debounced) when one of its settings changes; the sheet is saved with the project.
 */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes) return;

  const SIM_KEYS = ["loop", "src", "rad", "inject", "rate", "buoy", "weight", "vort", "turb", "wind", "diss", "cool", "res", "frames", "speed", "seed", "udir", "sx", "sy"];

  /* ---------- the solver (runs in a worker) ---------- */
  function solver(o, post) {
  const N = o.res, F = o.frames, S = 2, NN = N * N;
  let u = new Float32Array(NN), v = new Float32Array(NN), d = new Float32Array(NN), T = new Float32Array(NN);
  let u0 = new Float32Array(NN), v0 = new Float32Array(NN), d0 = new Float32Array(NN), T0 = new Float32Array(NN);
  const p = new Float32Array(NN), div = new Float32Array(NN), w = new Float32Array(NN);
  const I = (x, y) => x + y * N;
  let s = (o.seed * 2654435761 + 12345) >>> 0; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const G = 6, gx = new Float32Array((G + 1) * (G + 1) * 4); for (let i = 0; i < gx.length; i++) gx[i] = rnd() * 2 - 1;   // coarse random force field, 4 keyframes
  const noise = (x, y, k) => { const fx = x * G, fy = y * G, ix = Math.min(G - 1, Math.floor(fx)), iy = Math.min(G - 1, Math.floor(fy)), tx = fx - ix, ty = fy - iy, b = k * (G + 1) * (G + 1);
    const a = gx[b + ix + iy * (G + 1)], c = gx[b + ix + 1 + iy * (G + 1)], dd = gx[b + ix + (iy + 1) * (G + 1)], f = gx[b + ix + 1 + (iy + 1) * (G + 1)];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); return (a + (c - a) * sx) + ((dd + (f - dd) * sx) - (a + (c - a) * sx)) * sy; };
  const samp = (f, x, y) => { x = Math.max(0, Math.min(N - 1.001, x)); y = Math.max(0, Math.min(N - 1.001, y)); const ix = x | 0, iy = y | 0, tx = x - ix, ty = y - iy, k = I(ix, iy);
    return (f[k] * (1 - tx) + f[k + 1] * tx) * (1 - ty) + (f[k + N] * (1 - tx) + f[k + N + 1] * tx) * ty; };
  const advect = (dst, src, dt) => { for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y); dst[k] = samp(src, x - u[k] * dt, y - v[k] * dt); } };
  const edges = f => { for (let i = 0; i < N; i++) { f[I(i, 0)] = 0; f[I(i, N - 1)] = 0; f[I(0, i)] = 0; f[I(N - 1, i)] = 0; } };
  const WARM = o.loop ? Math.round(F * 0.75) : 0, K = o.loop ? Math.max(2, F >> 2) : 0, REC = F + K;   // Loop: run a while first, record K more frames, cross-fade them into the start
  const out = new Uint8ClampedArray(REC * NN * 2);
  const dt = o.speed * N / 128 / S, srcR = o.rad * N, cx = N * (0.5 + (o.sx || 0)), cy = N * ((o.src === 2 ? 0.5 : o.src === 1 ? 0.08 : 0.16) + (o.sy || 0));
  const ang = (90 - (Number.isFinite(o.udir) ? o.udir : 90)) * Math.PI / 180, ux = Math.sin(ang), uy = Math.cos(ang);   // the way "up" points: buoyancy and emission follow it
  const OB = o.obst || null;
  const steps = (WARM + REC) * S;
  for (let st = 0; st < steps; st++) {
    const t = o.loop ? 0 : st / steps, kf = o.loop ? (Math.floor(st / S / 8) & 3) : Math.min(3, Math.floor(t * 4));
    /* sources */
    if (o.loop || t < o.inject) {
      const fl = 0.7 + 0.3 * Math.sin(st * 0.7 + o.seed);
      if (o.mask) { for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y), mm = o.mask[k]; if (mm <= 0.01) continue;   // source drawn by the graph
          const m = mm * fl * (0.6 + 0.4 * noise(x / N, y / N, kf)); d[k] += o.rate * m * dt; T[k] += o.rate * m * dt; u[k] += 0.8 * m * dt * o.rate * ux; v[k] += 0.8 * m * dt * o.rate * uy; } }
      else for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        let dx = (x - cx) / srcR, dy = (y - cy) / srcR; if (o.src === 1) { dx /= 2.2; dy *= 1.6; }
        const r2 = dx * dx + dy * dy; if (r2 > 1) continue;
        const m = (1 - r2) * fl * (0.6 + 0.4 * noise(x / N, y / N, kf)), k = I(x, y);
        d[k] += o.rate * m * dt; T[k] += o.rate * m * dt;
        if (o.src === 2) { const l = Math.sqrt(r2) + 1e-3; u[k] += dx / l * 8 * m * dt; v[k] += dy / l * 8 * m * dt; }
        else { u[k] += 0.8 * m * dt * o.rate * ux; v[k] += 0.8 * m * dt * o.rate * uy; }
      }
    }
    /* forces: buoyancy, weight, wind, turbulence */
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y);
      const bf = (o.buoy * T[k] - o.weight * d[k]) * dt * 0.5; u[k] += bf * ux; v[k] += bf * uy;
      u[k] += o.wind * 0.05 * dt;
      if (o.turb > 0) { u[k] += o.turb * noise(x / N, y / N, kf) * dt * 0.6 * Math.min(1, d[k] * 4); v[k] += o.turb * noise(y / N, x / N, (kf + 1) & 3) * dt * 0.6 * Math.min(1, d[k] * 4); } }
    /* vorticity confinement */
    if (o.vort > 0) {
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y); w[k] = (v[k + 1] - v[k - 1] - u[k + N] + u[k - N]) * 0.5; }
      for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { const k = I(x, y);
        let nx = (Math.abs(w[k + 1]) - Math.abs(w[k - 1])) * 0.5, ny = (Math.abs(w[k + N]) - Math.abs(w[k - N])) * 0.5; const l = Math.hypot(nx, ny) + 1e-5; nx /= l; ny /= l;
        u[k] += o.vort * ny * w[k] * dt; v[k] -= o.vort * nx * w[k] * dt; }
    }
    /* advect velocity */
    u0.set(u); v0.set(v); { const tu = u, tv = v; u = u0; v = v0; u0 = tu; v0 = tv; }   // u,v now hold the copies (sources for sampling)
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y), px = x - u[k] * dt, py = y - v[k] * dt; u0[k] = samp(u, px, py); v0[k] = samp(v, px, py); }
    { const tu = u, tv = v; u = u0; v = v0; u0 = tu; v0 = tv; }
    edges(u); edges(v); if (OB) for (let k = 0; k < NN; k++) if (OB[k] > 0.5) { u[k] = 0; v[k] = 0; }
    /* project */
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y); div[k] = -0.5 * (u[k + 1] - u[k - 1] + v[k + N] - v[k - N]); p[k] = 0; }
    for (let it = 0; it < 24; it++) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y); p[k] = (div[k] + p[k - 1] + p[k + 1] + p[k - N] + p[k + N]) * 0.25; }
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = I(x, y); u[k] -= 0.5 * (p[k + 1] - p[k - 1]); v[k] -= 0.5 * (p[k + N] - p[k - N]); }
    edges(u); edges(v);
    /* advect density and heat, then fade */
    advect(d0, d, dt); advect(T0, T, dt); { let x = d; d = d0; d0 = x; x = T; T = T0; T0 = x; }
    const kd = Math.max(0, 1 - o.diss * 0.02 * dt), kt = Math.max(0, 1 - o.cool * 0.06 * dt);
    for (let k = 0; k < NN; k++) { d[k] *= kd; T[k] *= kt; }
    edges(d); edges(T); if (OB) for (let k = 0; k < NN; k++) if (OB[k] > 0.5) { d[k] = 0; T[k] = 0; u[k] = 0; v[k] = 0; }
    if ((st + 1) % S === 0 && (st + 1) / S > WARM) { const f = (st + 1) / S - 1 - WARM, base = f * NN * 2;
      for (let k = 0; k < NN; k++) { out[base + k * 2] = Math.min(255, d[k] * 255); out[base + k * 2 + 1] = Math.min(255, T[k] * 255); }
      post({ progress: (f + 1) / REC }); }
  }
  if (K) for (let i = 0; i < K; i++) { const a = i / K, b0 = i * NN * 2, b1 = (F + i) * NN * 2; for (let k = 0; k < NN * 2; k++) out[b0 + k] = out[b0 + k] * a + out[b1 + k] * (1 - a); }
  const res = K ? out.slice(0, F * NN * 2) : out;
  post({ done: true, data: res }, [res.buffer]);
  }
  const workerSrc = "const solver = " + solver.toString() + ";\nself.onmessage = e => solver(e.data, (m, tr) => self.postMessage(m, tr || []));";
  let workerUrl = null;
  function simulate(o, onProgress) {
    return new Promise((res, rej) => {
      const inline = () => setTimeout(() => { try { let r = null; solver(o, m => { if (m.done) r = m.data; }); res(r); } catch (e) { rej(e); } }, 30);   // no worker allowed: run it here (the page pauses a moment)
      let w;
      try { if (!workerUrl) workerUrl = URL.createObjectURL(new Blob([workerSrc], { type: "text/javascript" })); w = new Worker(workerUrl); }
      catch (e) { inline(); return; }
      let alive = false;
      w.onmessage = e => { alive = true; if (e.data.progress != null && onProgress) onProgress(e.data.progress); if (e.data.done) { w.terminate(); res(e.data.data); } };
      w.onerror = e => { w.terminate(); if (!alive) inline(); else rej(new Error(e.message || "simulation failed")); };
      w.postMessage(o);
    });
  }
  function sheetFrom(data, N, F) {
    const cols = Math.ceil(Math.sqrt(F)), rows = Math.ceil(F / cols), c = document.createElement("canvas"); c.width = cols * N; c.height = rows * N;
    const g = c.getContext("2d"), im = g.createImageData(c.width, c.height), px = im.data;
    for (let f = 0; f < F; f++) { const ox = (f % cols) * N, oy = Math.floor(f / cols) * N, base = f * N * N * 2;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = base + (x + y * N) * 2, di = ((oy + N - 1 - y) * c.width + ox + x) * 4;
        px[di] = data[s]; px[di + 1] = data[s + 1]; px[di + 2] = 0; px[di + 3] = 255; } }
    g.putImageData(im, 0, 0); return { url: c.toDataURL("image/png"), cols, rows };
  }

  /* ---------- the node ---------- */
  AF.registerTextureNodes(H => {
    const { R, S, UVIN } = H, HIDE = { when: () => false };
    return {
      vg_fluid: { title: "Fluid Sim (Smoke / Fire)", cat: "gen", usesImage: true, kw: "fluid simulation sim smoke fire explosion plume embergen navier stokes buoyancy vorticity fumée feu simulation fluide",
        desc: "A real smoke simulation (plug any mask in Source shape to emit from it, and one in Obstacle for walls the gas flows around; their node previews are used), like a tiny EmberGen: hot gas rises (buoyancy), curls (vorticity), gets pushed by turbulence and wind, cools and fades. It runs once in the background when you change a Sim setting, then replays over the animation. Density = the smoke, Heat = the temperature (put a fire ramp on it). One-shot effects: puffs, explosions, chimneys.",
        inputs: [UVIN || { n: "uv", t: "v", label: "UV" }, { n: "src", t: "f", label: "Source shape (optional)" }, { n: "obst", t: "f", label: "Obstacle (optional)" }], outputs: [{ n: "out", t: "f", label: "Density" }, { n: "heat", t: "f", label: "Heat" }],
        params: [
          H.C("loop", "Loop (endless)", false, "Emits all the time and makes the last frame flow into the first: chimneys, torches, campfire smoke in Loop mode."),
          S("src", "Source", [["0", "Puff (bottom)"], ["1", "Ground (wide)"], ["2", "Burst (center)"]], "0", "Where the gas comes from. Burst pushes it outward, like an explosion."),
          R("rad", "Source size", 0.03, 0.4, 0.005, 0.1, "Radius of the source."),
          R("inject", "Emit for", 0.02, 1, 0.01, 0.35, "Part of the life during which gas is added. 1 = all the time (a chimney)."),
          R("rate", "Emit rate", 0.1, 6, 0.05, 1.6, "How much gas and heat comes out."),
          R("buoy", "Buoyancy", 0, 4, 0.01, 1.2, "How fast hot gas rises."),
          R("weight", "Weight", 0, 2, 0.01, 0.15, "Thick smoke falls back a little."),
          R("vort", "Vorticity", 0, 3, 0.01, 0.9, "Curls and small swirls."),
          R("turb", "Turbulence", 0, 4, 0.01, 1, "Random pushes that break the plume."),
          R("wind", "Wind", -3, 3, 0.01, 0, "Side push."),
          R("udir", "Up direction°", -180, 180, 1, 90, "Which way the hot gas goes, like every angle of the app: 90 = up, 0 = right (a flamethrower, a jet), 180 = left, -90 = down."),
          R("sx", "Source X", -0.45, 0.45, 0.005, 0, "Moves the source left / right."), R("sy", "Source Y", -0.45, 0.8, 0.005, 0, "Moves the source down / up."),
          R("diss", "Smoke fade", 0, 4, 0.01, 0.6, "How fast the smoke thins out."),
          R("cool", "Cooling", 0, 4, 0.01, 1, "How fast the heat goes away (the fire part shrinks)."),
          S("res", "Sim resolution", [["64", "64 (fast)"], ["96", "96"], ["128", "128 (detailed)"]], "96", "Detail of the simulation. 128 takes a few seconds."),
          S("frames", "Sim frames", [["16", "16"], ["32", "32"], ["64", "64"]], "32", "Frames stored in the node; they are retimed to your grid with blending."),
          R("speed", "Sim speed", 0.25, 3, 0.05, 1, "Time scale of the simulation."),
          R("seed", "Seed", 0, 99, 1, 1, "Another simulation."),
          Object.assign({ t: "text", k: "simSig", label: "", def: "" }, HIDE),
          R("simCols", "Sheet columns", 1, 16, 1, 1, "", HIDE), R("simRows", "Sheet rows", 1, 16, 1, 1, "", HIDE), R("simF", "Sheet frames", 1, 256, 1, 1, "", HIDE)],
        code: c => { const e = `fbs_sample(uImg${c.id}, ${c.in("uv")}, vec4(${c.p("simCols")},${c.p("simRows")},${c.p("simF")},0.), vec4(1.,1.,${c.hasImg ? "1." : "0."},1.-${c.p("loop")}))`;
          return { out: `(${e}).r`, heat: `(${e}).g` }; } }
    };
  });
  setTimeout(() => start(), 0);

  /* ---------- watcher: reruns the simulation when a Sim setting changes ---------- */
  let running = null, timer = 0; const waits = new Map();
  const maskCanvas = (n, pin) => { const A = AF.app, l = A.linkTo(n.id, pin || "src"); if (!l) return null; const el = A.nodeEls.get(l.from), cv = el && el.querySelector("canvas.nprev"); return cv || null; };
  const maskHash = (n, pin) => { const A = AF.app, l = A.linkTo(n.id, pin || "src"); if (!l) return "-"; const seen = new Set(), st = [l.from], parts = [];
    while (st.length) { const id = st.pop(); if (seen.has(id)) continue; seen.add(id); const m = A.node(id); if (!m) continue; parts.push(id + m.type + JSON.stringify(m.p) + (m.img ? m.img.length : 0) + (m.bypass ? "b" : ""));
      A.P.links.forEach(k => { if (k.to === id) { st.push(k.from); parts.push(k.from + ">" + k.fo + ">" + id + k.ti); } }); }
    let h = 0; const str = parts.sort().join(";"); for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h.toString(36); };   // upstream graph, not pixels (an animated source would never settle)
  const tiny = document.createElement("canvas"); tiny.width = tiny.height = 16; const tctx = tiny.getContext("2d", { willReadFrequently: true });
  const drawn = (n, pin) => { const cv = maskCanvas(n, pin); if (!cv) return 0; try { tctx.clearRect(0, 0, 16, 16); tctx.drawImage(cv, 0, 0, 16, 16); const d = tctx.getImageData(0, 0, 16, 16).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 6) return 1; } catch (e) {} return 0; };
  /* the sig also says whether the linked previews are drawn (a node off screen has no preview yet): when it appears, the sim runs again */
  const sigOf = n => SIM_KEYS.map(k => n.p[k]).join("|") + "|m" + maskHash(n, "src") + (AF.app.linkTo(n.id, "src") ? drawn(n, "src") : "") + "|o" + maskHash(n, "obst") + (AF.app.linkTo(n.id, "obst") ? drawn(n, "obst") : "");
  function start() {
    setInterval(() => {
      const A = AF.app; if (!A || !A.P || A.P.kind === "mesh" || running) return;
      const n = A.P.nodes.find(m => m.type === "vg_fluid" && (m.p.simSig !== sigOf(m) || !m.img)); if (!n) return;
      const sig = sigOf(n);
      if (timer && timer.sig === sig && timer.id === n.id) { if (performance.now() - timer.t < 450) return; }
      else { timer = { sig, id: n.id, t: performance.now() }; return; }
      timer = 0; run(n, sig);
    }, 150);
  }
  async function run(n, sig) {
    const A = AF.app, o = {}; SIM_KEYS.forEach(k => o[k] = +n.p[k]); o.loop = !!n.p.loop; o.src = +n.p.src || 0; o.res = +n.p.res || 96; o.frames = +n.p.frames || 32;
    const toMask = cv => { const N = o.res, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"); g.drawImage(cv, 0, 0, N, N);
      const px = g.getImageData(0, 0, N, N).data, m = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) m[x + (N - 1 - y) * N] = px[(y * N + x) * 4] / 255 * px[(y * N + x) * 4 + 3] / 255; return m; };
    const empty = m => { for (let i = 0; i < m.length; i += 7) if (m[i] > 0.02) return false; return true; };
    const oc = maskCanvas(n, "obst"); if (oc) o.obst = toMask(oc);
    const linked = pin => !!A.linkTo(n.id, pin);
    if ((linked("obst") && (!o.obst || empty(o.obst))) || (linked("src") && (!maskCanvas(n, "src") || empty(toMask(maskCanvas(n, "src")))))) {   // a node preview not drawn yet: try again a bit later
      const k = n.id, t = (waits.get(k) || 0) + 1; waits.set(k, t); if (t < 6) return;
      if (t === 6) A.toast("Fluid sim: keep the Source / Obstacle node visible in the graph, its preview is what the sim uses."); }
    waits.delete(n.id);
    const mc = maskCanvas(n, "src"); if (mc) { const N = o.res, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"); g.drawImage(mc, 0, 0, N, N);
      const px = g.getImageData(0, 0, N, N).data, m = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) m[x + (N - 1 - y) * N] = px[(y * N + x) * 4] / 255 * px[(y * N + x) * 4 + 3] / 255; o.mask = m; }
    running = n.id; const t0 = performance.now(); let last = 0;
    try {
      const data = await simulate(o, f => { if (performance.now() - last > 400) { last = performance.now(); A.toast(`Fluid sim… ${Math.round(f * 100)}%`); } });
      const s = sheetFrom(data, o.res, o.frames);
      const cur = A.P.nodes.find(m => m.id === n.id); if (!cur || sigOf(cur) !== sig) return;   // changed again meanwhile: the watcher runs it again
      cur.img = s.url; cur.p.simSig = sig; cur.p.simCols = s.cols; cur.p.simRows = s.rows; cur.p.simF = o.frames;
      A.structChanged(); if (performance.now() - t0 > 900) A.toast("Fluid sim ready.");
    } catch (e) { A.toast("Fluid sim failed: " + e.message); n.p.simSig = sig; }
    finally { running = null; }
  }
  AF.fluid = { simulate, sigOf };

  /* ---------- presets ---------- */
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.fluidFirePuff = () => ({ name: "Fluid sim: fire puff 4×4 (one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "vg_fluid", x: 0, y: 0, preview: true, p: { src: "0", rad: 0.13, inject: 0.4, rate: 2, buoy: 1.2, weight: 0.15, vort: 1, turb: 1.2, wind: 0, diss: 0.6, cool: 0.9, res: "96", frames: "32", speed: 1.4, seed: 1 } },
      { id: 2, type: "output", x: 320, y: 0, preview: true, p: { lo: 0, hi: 0.8, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#2a2422"], [0.3, "#6a3420"], [0.55, "#e0480e"], [0.8, "#ffb43c"], [1, "#fff6d8"]] } }
    ],
    links: [{ from: 1, fo: "heat", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
  FP.fluidSmokeColumn = () => ({ name: "Fluid sim: smoke column 4×4 (Lighting)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "vg_fluid", x: 0, y: 0, preview: true, p: { src: "1", rad: 0.12, inject: 1, rate: 0.55, buoy: 1, weight: 0.1, vort: 1.2, turb: 1.4, wind: 0.4, diss: 0.5, cool: 1.5, res: "96", frames: "32", speed: 1, seed: 4 } },
      { id: 2, type: "st_light", x: 300, y: 0, preview: true, p: { az: 120, el: 40, bump: 10, mode: "1", amb: 0.3, mask: true } },
      { id: 3, type: "output", x: 600, y: 0, preview: true, p: { lo: 0, hi: 0.85, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#1d1f26"], [0.6, "#7d8088"], [1, "#e8e9ee"]] } }
    ],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "value" }, { from: 1, fo: "out", to: 3, ti: "alpha" }] });
  FP.fluidExplosion = () => ({ name: "Fluid sim: explosion 4×4 (Burst)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "vg_fluid", x: 0, y: 0, preview: true, p: { src: "2", rad: 0.12, inject: 0.12, rate: 5, buoy: 0.7, weight: 0.05, vort: 1.4, turb: 1.8, wind: 0, diss: 0.8, cool: 1.2, res: "96", frames: "32", speed: 1.5, seed: 7 } },
      { id: 2, type: "output", x: 320, y: 0, preview: true, p: { lo: 0, hi: 0.75, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#1a1716"], [0.3, "#55301c"], [0.55, "#ea4a10"], [0.8, "#ffc04a"], [1, "#fffbe8"]] } }
    ],
    links: [{ from: 1, fo: "heat", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
})();
(function () {
  const FP = (window.AF || {}).flipbookPresets; if (!FP) return;
  FP.fluidTorchLoop = () => ({ name: "Fluid sim: torch fire (Loop, endless)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 20, quality: 2,
    nodes: [
      { id: 1, type: "vg_fluid", x: 0, y: 0, preview: true, p: { loop: true, src: "0", rad: 0.13, inject: 1, rate: 1.5, buoy: 1.5, weight: 0.05, vort: 0.8, turb: 1, wind: 0, diss: 1, cool: 1.4, res: "96", frames: "32", speed: 1.2, seed: 5 } },
      { id: 2, type: "output", x: 320, y: 0, preview: true, p: { lo: 0, hi: 0.7, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#2a1d18"], [0.3, "#7a2a10"], [0.55, "#e8520f"], [0.8, "#ffc04a"], [1, "#fff8e0"]] } }
    ],
    links: [{ from: 1, fo: "heat", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
  FP.fluidFlamethrower = () => ({ name: "Fluid sim: flamethrower (sideways jet)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [
      { id: 1, type: "vg_fluid", x: 0, y: 0, preview: true, p: { loop: false, src: "0", rad: 0.08, inject: 0.7, rate: 3, buoy: 2.6, weight: 0, vort: 0.6, turb: 0.8, wind: 0, diss: 1, cool: 1.6, res: "96", frames: "32", speed: 1.3, seed: 6, dir: 75, sx: -0.4, sy: 0.3 } },
      { id: 2, type: "output", x: 320, y: 0, preview: true, p: { lo: 0, hi: 0.75, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#241a16"], [0.3, "#7a2a10"], [0.55, "#ec5a12"], [0.8, "#ffc44f"], [1, "#fffbe8"]] } }
    ],
    links: [{ from: 1, fo: "heat", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
  FP.fluidRingFire = () => ({ name: "Fluid sim: fire from a ring (Source shape)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 20, quality: 2,
    nodes: [
      { id: 3, type: "shape", x: -300, y: 120, preview: true, p: { shape: "ring", size: 0.28, soft: 0.02, thick: 0.03 } },
      { id: 1, type: "vg_fluid", x: 0, y: 0, preview: true, p: { src: "0", rad: 0.1, inject: 0.4, rate: 0.6, buoy: 1.3, weight: 0.1, vort: 1.1, turb: 1.2, wind: 0, diss: 0.7, cool: 1.1, res: "96", frames: "32", speed: 1.2, seed: 2 } },
      { id: 2, type: "output", x: 320, y: 0, preview: true, p: { lo: 0, hi: 0.8, gamma: 1, poster: 0, edge: 0.02, alphaMode: "color", acut: 0, ramp: [[0, "#1d1a2a"], [0.3, "#3b2a8a"], [0.55, "#7a4dff"], [0.8, "#4fe3d0"], [1, "#f2fffd"]] } }
    ],
    links: [{ from: 3, fo: "out", to: 1, ti: "src" }, { from: 1, fo: "heat", to: 2, ti: "value" }, { from: 1, fo: "out", to: 2, ti: "alpha" }] });
})();
