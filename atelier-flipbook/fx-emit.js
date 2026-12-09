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
  function setOn(v) { on = v; cv.hidden = !v; bar.hidden = !v; btn.classList.toggle("on", v); parts = []; acc = 0; last = 0; if (v) { place(); requestAnimationFrame(frame); } }
  btn.onclick = () => setOn(!on);
  AF.emitter = { setOn, get on() { return on; }, settings: S, count: () => parts.length };
})();
