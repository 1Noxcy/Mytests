/* Atelier Flipbook · fx-ref.js — reference image over the Combined result (display only, never exported).
 * Drop or pick a PNG / JPG / GIF (an animated GIF of a reference VFX plays), then compare:
 *   Overlay (opacity), Split (wipe line you drag), Difference. Kept for the session only. */
(function () {
  "use strict";
  const sec = document.querySelector('section.view[aria-label="Combined result"]'); if (!sec) return;
  const vh = sec.querySelector(".vh"), stage = sec.querySelector(".stage"), cv = sec.querySelector("#pv"); if (!vh || !stage || !cv) return;
  const css = document.createElement("style");
  css.textContent = `.refwrap { position: absolute; pointer-events: none; border-radius: var(--r-md); overflow: hidden; }
.refwrap img { width: 100%; height: 100%; object-fit: contain; display: block; }
.refline { position: absolute; top: 0; bottom: 0; width: 2px; background: #5fe0c4; box-shadow: 0 0 0 1px rgba(0,0,0,.5); pointer-events: auto; cursor: ew-resize; }
.refline::after { content: "⇔"; position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); background: #5fe0c4; color: #10131c; font-size: 11px; font-weight: 900; border-radius: 999px; padding: 2px 5px; }
.refbar { position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); display: flex; gap: 6px; align-items: center; background: rgba(20,23,33,.92); border: 1px solid var(--line-2); border-radius: 999px; padding: 4px 8px; z-index: 3; font-size: 11.5px; color: var(--muted); white-space: nowrap; }
.refbar select { font-size: 11.5px; padding: 2px 6px; }
.refbar input[type=range] { width: 80px; }
.refbar button { background: none; border: 0; color: var(--muted); cursor: pointer; font-size: 14px; padding: 0 4px; }
.stools { position: absolute; top: 10px; left: 18px; display: flex; gap: 4px; z-index: 5; }
.stools .pill { font-family: var(--mono); font-size: 10.5px; color: var(--muted); background: rgba(29,33,48,.9); border: 1px solid var(--line-2); border-radius: 999px; padding: 2px 8px; }
.stools .pill:hover { color: var(--fg); } .stools .pill.on { color: #10131c; background: #5fe0c4; border-color: transparent; }
.stage.refdrop { outline: 2px dashed #5fe0c4; outline-offset: -6px; }`;
  document.head.appendChild(css);
  stage.style.position = "relative";
  const btn = document.createElement("button"); btn.className = "pill"; btn.textContent = "Ref"; btn.style.cursor = "pointer";
  btn.dataset.tip = "Reference image: put a capture or a GIF of the VFX you want to match over the result (or drop it on the view). Display only: never saved or exported.";
  const file = document.createElement("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true;
  let tools = stage.querySelector(".stools"); if (!tools) { tools = document.createElement("div"); tools.className = "stools"; stage.appendChild(tools); }
  tools.appendChild(btn); vh.appendChild(file);
  const wrap = document.createElement("div"); wrap.className = "refwrap"; wrap.hidden = true;
  const img = document.createElement("img"); img.alt = "Reference"; wrap.appendChild(img);
  const line = document.createElement("div"); line.className = "refline"; line.hidden = true;
  const bar = document.createElement("div"); bar.className = "refbar"; bar.hidden = true;
  bar.innerHTML = `<b style="color:var(--fg)">Ref</b><select aria-label="Compare mode"><option value="over">Overlay</option><option value="split">Split</option><option value="diff">Difference</option></select><input type="range" min="0" max="1" step="0.01" value="0.5" aria-label="Reference opacity"><button title="Pick another image" aria-label="Pick another image">⟳</button><button title="Remove the reference" aria-label="Remove the reference">×</button>`;
  stage.appendChild(wrap); stage.appendChild(line); stage.appendChild(bar);
  const [mode, op, again, close] = bar.querySelectorAll("select,input,button");
  let url = null, split = 0.5;
  const place = () => { if (wrap.hidden) return; const s = stage.getBoundingClientRect(), r = cv.getBoundingClientRect();
    Object.assign(wrap.style, { left: r.left - s.left + "px", top: r.top - s.top + "px", width: r.width + "px", height: r.height + "px" });
    const m = mode.value; wrap.style.opacity = m === "split" ? 1 : op.value; wrap.style.mixBlendMode = m === "diff" ? "difference" : "normal";
    wrap.style.clipPath = m === "split" ? `inset(0 0 0 ${split * 100}%)` : "none";
    line.hidden = m !== "split"; line.style.left = r.left - s.left + split * r.width - 1 + "px"; line.style.top = r.top - s.top + "px"; line.style.height = r.height + "px"; line.style.bottom = "auto";
    op.hidden = m === "split"; };
  const load = f => { if (!f || !/^image\//.test(f.type)) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); img.src = url; wrap.hidden = false; bar.hidden = false; btn.classList.add("on"); requestAnimationFrame(place); };
  const clear = () => { if (url) URL.revokeObjectURL(url); url = null; img.removeAttribute("src"); wrap.hidden = true; bar.hidden = true; line.hidden = true; btn.classList.remove("on"); };
  btn.onclick = () => wrap.hidden ? file.click() : clear();
  file.onchange = () => { load(file.files[0]); file.value = ""; };
  again.onclick = () => file.click(); close.onclick = clear;
  mode.onchange = place; op.oninput = place;
  [mode, op].forEach(el => el.addEventListener("keydown", e => e.stopPropagation()));
  line.onpointerdown = e => { e.preventDefault(); line.setPointerCapture(e.pointerId);
    const mv = ev => { const r = cv.getBoundingClientRect(); split = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); place(); };
    line.onpointermove = mv; line.onpointerup = () => { line.onpointermove = null; }; };
  stage.addEventListener("dragover", e => { if ([...(e.dataTransfer.items || [])].some(i => i.kind === "file")) { e.preventDefault(); stage.classList.add("refdrop"); } });
  stage.addEventListener("dragleave", () => stage.classList.remove("refdrop"));
  stage.addEventListener("drop", e => { stage.classList.remove("refdrop"); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { e.preventDefault(); load(f); } });
  new ResizeObserver(place).observe(stage); new ResizeObserver(place).observe(cv);
  /* Snap: freezes the current result as the reference (A/B look-dev: tweak, then compare with Split) */
  const snap = document.createElement("button"); snap.className = "pill"; snap.textContent = "Snap"; snap.style.cursor = "pointer";
  snap.dataset.tip = "Snapshot: keeps the result as it is now as the reference, in Split mode. Change your graph, then drag the line to compare before / after.";
  tools.insertBefore(snap, btn.nextSibling);
  snap.onclick = () => { try { cv.toBlob(b => { if (!b) return; load(new File([b], "snapshot.png", { type: "image/png" })); mode.value = "split"; split = 0.5; requestAnimationFrame(place);
      if (window.AF && AF.app && AF.app.toast) AF.app.toast("Snapshot kept as the reference: drag the line to compare."); }, "image/png"); } catch (e) {} };
  window.AF = window.AF || {}; window.AF.ref = { load, clear, get on() { return !wrap.hidden; } };
})();
