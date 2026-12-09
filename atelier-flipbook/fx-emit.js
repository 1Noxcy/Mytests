/* Atelier Flipbook · fx-emit.js — "Emitter" preview: the flipbook played on many particles, like a Niagara sprite emitter.
 * Each particle plays the sheet over its life (Sub UV Linear), or keeps one random cell in Variations mode.
 * Display only, never exported. Settings: rate, life, size, speed, spread, gravity, spin, blend. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const sec = document.querySelector('section.view[aria-label="Combined result"]'); if (!sec) return;
  const vh = sec.querySelector(".vh"), stage = sec.querySelector(".stage"), pv = sec.querySelector("#pv"); if (!vh || !stage || !pv) return;
  const css = document.createElement("style");
  css.textContent = `.emcv { position: absolute; border-radius: var(--r-md); background: #07080c; }
.embar { position: absolute; left: 8px; right: 8px; bottom: 8px; display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 4px 10px; background: rgba(20,23,33,.94); border: 1px solid var(--line-2); border-radius: 14px; padding: 7px 10px; z-index: 4; font-size: 11px; color: var(--muted); }
.embar label { display: grid; gap: 2px; min-width: 0; } .embar label span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.embar input[type=range] { width: 100%; } .embar .emrow { grid-column: 1 / -1; display: flex; gap: 10px; align-items: center; justify-content: space-between; }
.embar select { font-size: 11px; padding: 2px 6px; } .embar.min > label { display: none; } .embar.min { left: 50%; right: auto; transform: translateX(-50%); display: flex; border-radius: 999px; padding: 4px 6px 4px 12px; }
.embar .emrow > span { white-space: nowrap; } .embar select { width: auto; }`;
  document.head.appendChild(css);
  const btn = document.createElement("button"); btn.className = "pill"; btn.textContent = "Emitter"; btn.style.cursor = "pointer";
  btn.dataset.tip = "Plays the flipbook on many particles, like a Niagara sprite emitter: see how it reads in motion, with overlap, spin and gravity. Display only.";
  let tools = stage.querySelector(".stools"); if (!tools) { tools = document.createElement("div"); tools.className = "stools"; stage.appendChild(tools); }
  tools.appendChild(btn);
  const cv = document.createElement("canvas"); cv.className = "emcv"; cv.hidden = true; const g = cv.getContext("2d");
  const bar = document.createElement("div"); bar.className = "embar min"; bar.hidden = true;
  const S = { rate: 6, life: 0, size: 0.35, speed: 0.25, spread: 25, grav: 0, spin: true, blend: "auto", sizeVar: 0.3 };
  const sl = (k, label, min, max, step, tip) => `<label data-tip="${tip}"><span>${label} <b data-v="${k}"></b></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}"></label>`;
  bar.innerHTML = sl("rate", "Rate /s", 0.5, 40, 0.5, "Particles spawned per second.") + sl("life", "Life s", 0, 6, 0.05, "Particle lifetime. 0 = the flipbook length (frames ÷ FPS), the speed you see in the editor.") +
    sl("size", "Size", 0.05, 1, 0.01, "Sprite size, relative to the view.") + sl("sizeVar", "Size random", 0, 1, 0.01, "Random size variation per particle.") +
    sl("speed", "Speed", 0, 1.5, 0.01, "Start velocity, upward.") + sl("spread", "Spread°", 0, 180, 1, "Cone angle of the start velocity.") +
    sl("grav", "Gravity", -2, 2, 0.01, "Pulls particles down (positive) or up (negative).") +
    `<label data-tip="Random start rotation and a slow spin, like Initialize Particle > Sprite Rotation."><span>Spin</span><input type="checkbox" data-k="spin"></label>` +
    `<div class="emrow"><span><b style="color:var(--fg)">Emitter</b> <span data-n></span></span><select data-k="blend" aria-label="Blend"><option value="auto">Auto blend</option><option value="alpha">Translucent</option><option value="add">Additive</option></select><button class="btn" data-min type="button">Settings</button></div>`;
  stage.appendChild(cv); stage.appendChild(bar);
  bar.querySelectorAll("[data-k]").forEach(inp => { const k = inp.dataset.k;
    if (inp.type === "checkbox") inp.checked = S[k]; else inp.value = S[k];
    const show = () => { const b = bar.querySelector(`[data-v="${k}"]`); if (b) b.textContent = k === "life" && !S.life ? "auto" : (+S[k]).toFixed(k === "spread" ? 0 : 2); };
    inp.addEventListener("input", () => { S[k] = inp.type === "checkbox" ? inp.checked : inp.tagName === "SELECT" ? inp.value : +inp.value; show(); }); show();
    inp.addEventListener("keydown", e => e.stopPropagation()); });
  bar.querySelector("[data-min]").onclick = e => { const m = bar.classList.toggle("min"); e.target.textContent = m ? "Settings" : "Hide settings"; };
  let on = false, parts = [], last = 0, acc = 0, seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const place = () => { if (!on) return; const s = stage.getBoundingClientRect(), r = pv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(cv.style, { left: r.left - s.left + "px", top: r.top - s.top + "px", width: r.width + "px", height: r.height + "px" });
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  function frame(now) {
    if (!on) return; requestAnimationFrame(frame);
    const app = AF.app; if (!app || !app.getTextureSheet) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now;
    const sh = app.getTextureSheet(), P = app.P, src = sh && sh.canvas; if (!src || !src.width) return;
    const cols = sh.cols || 1, rows = sh.rows || 1, n = Math.max(1, sh.frames || cols * rows), vary = !!P.vary;
    const life = S.life > 0 ? S.life : Math.max(0.2, n > 1 && !vary ? n / Math.max(1, sh.fps || 30) : 1.5);
    acc += S.rate * dt; while (acc >= 1 && parts.length < 400) { acc -= 1;
      const a = (rnd() * 2 - 1) * S.spread * Math.PI / 180, sp = S.speed * (0.7 + 0.6 * rnd());
      parts.push({ x: 0.5 + (rnd() - 0.5) * 0.05, y: 0.72, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, age: 0, rot: S.spin ? rnd() * Math.PI * 2 : 0, vr: S.spin ? (rnd() - 0.5) * 1.2 : 0, s: 1 + (rnd() * 2 - 1) * S.sizeVar, cell: Math.floor(rnd() * n) }); }
    const W = cv.width, H = cv.height, cw = src.width / cols, ch = src.height / rows;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.fillStyle = "#07080c"; g.fillRect(0, 0, W, H);
    const out = app.outputNode && app.outputNode(), gray = out && out.p && (out.p.alphaMode === "gray" || out.p.alphaMode === "black");
    g.globalCompositeOperation = S.blend === "add" || (S.blend === "auto" && gray) ? "lighter" : "source-over";   // a grayscale mask has no alpha: additive, like an emissive mask in Unreal
    parts = parts.filter(p => (p.age += dt) < life);
    for (const p of parts) { p.vy += S.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const i = vary ? p.cell : Math.min(n - 1, Math.floor(p.age / life * n)), cx = i % cols, cy = Math.floor(i / cols), sz = S.size * p.s * Math.min(W, H);
      g.setTransform(Math.cos(p.rot), Math.sin(p.rot), -Math.sin(p.rot), Math.cos(p.rot), p.x * W, p.y * H);
      try { g.drawImage(src, cx * cw, cy * ch, cw, ch, -sz / 2, -sz / 2, sz, sz); } catch (e) {} }
    const nb = bar.querySelector("[data-n]"); if (nb) nb.textContent = `${parts.length} particles · life ${life.toFixed(2)} s`;
  }
  const ro = new ResizeObserver(place); ro.observe(stage); ro.observe(pv);
  function setOn(v) { on = v; cv.hidden = !v; bar.hidden = !v; btn.classList.toggle("on", v); parts = []; acc = 0; last = 0; if (v) { if (AF.subuvView && AF.subuvView.on) AF.subuvView.setOn(false); place(); requestAnimationFrame(frame); } }
  btn.onclick = () => setOn(!on);
  AF.emitter = { setOn, get on() { return on; }, settings: S, count: () => parts.length };
})();

/* ---- "Blend" view: the flipbook played with Sub UV blending (cross-fade between frames, like Niagara's Sub UV Blending Enabled), with a speed control ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const sec = document.querySelector('section.view[aria-label="Combined result"]'); if (!sec) return;
  const stage = sec.querySelector(".stage"), pv = sec.querySelector("#pv"); if (!stage || !pv) return;
  let tools = stage.querySelector(".stools"); if (!tools) { tools = document.createElement("div"); tools.className = "stools"; stage.appendChild(tools); }
  const btn = document.createElement("button"); btn.className = "pill"; btn.textContent = "Blend"; btn.style.cursor = "pointer";
  btn.dataset.tip = "Plays the flipbook with Sub UV blending, like Niagara with Sub UV Blending Enabled: each frame cross-fades into the next. See whether your frame count is enough, at normal speed or slowed down. Display only.";
  tools.appendChild(btn);
  const cv = document.createElement("canvas"); cv.className = "emcv"; cv.hidden = true; const g = cv.getContext("2d");
  const bar = document.createElement("div"); bar.className = "embar min"; bar.hidden = true;
  bar.innerHTML = `<div class="emrow"><span><b style="color:var(--fg)">Sub UV</b> <span data-n></span></span><select data-k="mode" aria-label="Blending"><option value="blend">Blending on</option><option value="off">Blending off</option><option value="ab">Side by side</option></select><select data-k="speed" aria-label="Speed"><option value="1">Speed 1×</option><option value="0.5">0.5×</option><option value="0.25">0.25×</option><option value="0.1">0.1×</option></select></div>`;
  stage.appendChild(cv); stage.appendChild(bar);
  const S = { mode: "blend", speed: 1 };
  bar.querySelectorAll("select").forEach(s => { s.onchange = () => { S[s.dataset.k] = s.dataset.k === "speed" ? +s.value : s.value; }; s.addEventListener("keydown", e => e.stopPropagation()); });
  let on = false, clock = 0, last = 0;
  const place = () => { if (!on) return; const s = stage.getBoundingClientRect(), r = pv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(cv.style, { left: r.left - s.left + "px", top: r.top - s.top + "px", width: r.width + "px", height: r.height + "px" });
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  function cell(src, i, cols, cw, ch, x, y, w, h, a) { g.globalAlpha = a; try { g.drawImage(src, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch, x, y, w, h); } catch (e) {} }
  function frame(now) {
    if (!on) return; requestAnimationFrame(frame);
    const app = AF.app; if (!app || !app.getTextureSheet) return;
    const dt = last ? (now - last) / 1000 : 0; last = now;
    const sh = app.getTextureSheet(), src = sh && sh.canvas; if (!src || !src.width) return;
    const cols = sh.cols || 1, rows = sh.rows || 1, n = Math.max(1, sh.frames || cols * rows), fps = Math.max(1, sh.fps || 30), loop = app.P.mode === "loop";
    clock += dt * fps * S.speed; let f = loop ? clock % n : Math.min(clock % (n + fps * 0.5), n - 1);   // one-shot: holds the last frame half a second, then restarts
    const i0 = Math.floor(f), i1 = loop ? (i0 + 1) % n : Math.min(i0 + 1, n - 1), k = f - i0, cw = src.width / cols, ch = src.height / rows, W = cv.width, H = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.fillStyle = "#07080c"; g.fillRect(0, 0, W, H);
    const draw = (blend, x, w) => { const s = Math.min(w, H), oy = (H - s) / 2, ox = x + (w - s) / 2;
      if (!blend) { cell(src, i0, cols, cw, ch, ox, oy, s, s, 1); return; }
      cell(src, i0, cols, cw, ch, ox, oy, s, s, 1); cell(src, i1, cols, cw, ch, ox, oy, s, s, k); };   // cross-fade like the Particle SubUV node with Blend ticked
    if (S.mode === "ab") { draw(false, 0, W / 2); draw(true, W / 2, W / 2); g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255,.6)"; g.font = `${Math.round(11 * (W / cv.clientWidth || 1))}px system-ui`; const sc = W / cv.clientWidth || 1; g.fillText("off", 8 * sc, H - 52 * sc); g.fillText("blending", W / 2 + 8 * sc, H - 52 * sc); g.fillRect(W / 2 - 0.5 * sc, 0, sc, H); }
    else draw(S.mode === "blend", 0, W);
    g.globalAlpha = 1;
    const nb = bar.querySelector("[data-n]"); if (nb) nb.textContent = `frame ${i0 + 1} / ${n}`;
  }
  const ro = new ResizeObserver(place); ro.observe(stage); ro.observe(pv);
  function setOn(v) { on = v; cv.hidden = !v; bar.hidden = !v; btn.classList.toggle("on", v); last = 0; if (v) { if (AF.emitter && AF.emitter.on) AF.emitter.setOn(false); place(); requestAnimationFrame(frame); } }
  btn.onclick = () => setOn(!on);
  AF.subuvView = { setOn, get on() { return on; }, settings: S };
})();
