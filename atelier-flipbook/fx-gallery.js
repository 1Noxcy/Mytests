/* VFX All-in-One · fx-gallery.js: the picture gallery of the ready-made effects (Effect workspace: Ready-made button and empty start panel).
   AF.fxFamilies: effect -> family. An effect can also carry its own fam: "Ice", which wins. Pictures: lib-thumbs-fx.js. Loaded before fx-effect.js. */
(function () { "use strict";
  const AF = window.AF = window.AF || {};
  const FIRE = "Fire & explosions", ICE = "Ice", WATER = "Water", BOLT = "Lightning", LIGHT = "Light", DARK = "Shadow & magic", WIND = "Nature & wind", BLADE = "Slashes & weapons", ZONE = "Shields & zones", INK = "Ink", OTHER = "Other";
  const ORDER = AF.fxFamilyOrder = [FIRE, ICE, WATER, BOLT, LIGHT, DARK, WIND, BLADE, ZONE, INK, OTHER];
  const put = (fam, keys) => keys.split(" ").forEach(k => { if (!AF.fxFamilies[k]) AF.fxFamilies[k] = fam; }); AF.fxFamilies = AF.fxFamilies || {};
  put(FIRE, "explosion campfire torch flamecurtain rollingstrike orbital slam");
  put(ICE, "ice icearrow frozentomb icestorm crystalwall");
  put(WATER, "watererosion waterswirl greatwave watercove watertide geysercircle");
  put(BOLT, "lightning thundercleave piercingbeam");
  put(LIGHT, "heal starblessing sunburst prismlaser holyverdict skylaser blindingflare fallingstar moonstrike");
  put(DARK, "portal soulwisps blackhole cursedground voidcircle spiritorb shadowsphere shadowrush decaybloom mirrorrift comet novapulse");
  put(WIND, "windlift mistorb spiritbird snakebite thornring");
  put(BLADE, "slash goldencleave giantsword spinningaxe bladeforest thornfield");
  put(ZONE, "poisondome prismwall signalcage");
  put(INK, "inkdash");
  const famOf = (k, r) => (r && typeof r.fam === "string" && r.fam) || AF.fxFamilies[k] || OTHER;
  const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"), plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

  const css = `
.fxg { display: grid; grid-template-rows: auto auto minmax(0,1fr); gap: 12px; min-height: 0; text-align: left; }
.fxg-h { display: flex; gap: 12px; align-items: center; } .fxg-h > b { font-size: 17px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; }
.fxg-s { position: relative; flex: 1; min-width: 0; } .fxg-s svg { position: absolute; left: 13px; top: 50%; margin-top: -7px; color: var(--dim); pointer-events: none; }
.fxg-s input { width: 100%; box-sizing: border-box; background: rgba(255,255,255,.045); border: 1px solid var(--line-2); border-radius: 999px; padding: 9px 14px 9px 36px; color: inherit; font: inherit; } .fxg-s input:focus { outline: none; border-color: var(--gold); background: rgba(214,179,112,.05); } .fxg-s input::placeholder { color: var(--muted); }
.fxg-x { flex: none; width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--line-2); background: rgba(255,255,255,.04); display: grid; place-items: center; cursor: pointer; color: var(--muted); } .fxg-x:hover { color: var(--fg); border-color: rgba(214,179,112,.6); }
.fxg-c { display: flex; flex-wrap: wrap; gap: 6px; } .fxg-c button { flex: none; border: 1px solid var(--line-2); background: rgba(255,255,255,.02); color: var(--muted); border-radius: 999px; padding: 5px 11px; font-size: 12px; cursor: pointer; white-space: nowrap; transition: color .15s, border-color .15s; } .fxg-c button:hover { color: var(--fg); border-color: rgba(214,179,112,.5); }
.fxg-c small { margin-left: 6px; font: 10.5px var(--mono); color: var(--dim); } .fxg-c button[aria-pressed=true] { background: var(--gold); border-color: transparent; color: #1a1206; font-weight: 600; } .fxg-c button[aria-pressed=true] small { color: rgba(26,18,6,.72); }
.fxg-g { position: relative; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(178px, 1fr)); grid-auto-rows: max-content; gap: 14px 12px; align-content: start; padding: 3px 5px 10px 3px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--line-2) transparent; }
.fxg-k { position: relative; display: block; min-width: 0; padding: 0 0 9px; overflow: hidden; border: 1px solid rgba(255,255,255,.075); border-radius: 14px; background: #121214; color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color .2s, transform .3s var(--ease), background-color .2s; }
.fxg-k:hover { border-color: rgba(214,179,112,.6); background: #191713; transform: translateY(-2px); } .fxg-k:focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; border-color: transparent; background: #191713; } .fxg-k.first { border-color: rgba(214,179,112,.75); }
.fxg-p { display: grid; place-items: center; aspect-ratio: 4 / 3; background: radial-gradient(circle at 50% 45%, #211f1b, #0f0f11 75%) center / 100% 100% no-repeat; color: var(--gold-lo); }
.fxg-p.pic { background-size: 800% 100%; background-position: calc(var(--i) * 100% / 7) 0; }
.fxg-n { display: block; margin: 9px 11px 1px; font-size: 13px; font-weight: 600; letter-spacing: -.005em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .fxg-m { display: block; margin: 0 11px; font-size: 11.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fxg-k.none .fxg-p { border-bottom: 1px dashed rgba(255,255,255,.12); } .fxg-e { grid-column: 1 / -1; padding: 48px 12px; text-align: center; color: var(--muted); } .fxg-e p { margin: 0 0 14px; }
.fxg-f { display: flex; align-items: center; gap: 14px; color: var(--dim); font-size: 11.5px; } .fxg-f .grow { flex: 1; } .fxg-f kbd { font: 10.5px var(--mono); padding: 1px 5px; border: 1px solid var(--line-2); border-radius: 5px; color: var(--muted); }
@media (prefers-reduced-motion: no-preference) { .fxg-k:hover .pic, .fxg-k:focus-visible .pic { animation: fxgPlay var(--d) steps(8) infinite; animation-delay: calc(var(--d) * var(--i) / -8); } }
@keyframes fxgPlay { from { background-position: 0 0; } to { background-position: 114.2857% 0; } }
.modal .box.fxgal { max-width: 1240px; height: min(88vh, 900px); max-height: 100%; padding: 18px 18px 12px; overflow: hidden; grid-template-columns: minmax(0,1fr); grid-template-rows: minmax(0,1fr) auto; }
.fxready.pick { background: radial-gradient(circle at 50% 0, #15130f, #0a0a0b 60%); place-content: stretch; grid-template-columns: minmax(0, 1100px); justify-content: center; grid-template-rows: auto minmax(0,1fr); gap: 16px; overflow: hidden; padding: 28px 20px 14px; }
html.phone .fxg { gap: 10px; } html.phone .fxg-h > b { display: none; } html.phone .fxg-x { width: 40px; height: 40px; } html.phone .fxg-s input { font-size: 16px; padding-top: 8px; padding-bottom: 8px; }
html.phone .fxg-c { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -14px; padding: 0 14px; } html.phone .fxg-c::-webkit-scrollbar { display: none; } html.phone .fxg-c button { padding: 8px 13px; }
html.phone .fxg-g { grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; } html.phone.land .fxg-g { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); } html.phone .fxg-f { display: none; } html.phone .modal .box.fxgal { height: 100%; padding: 12px 14px 0; }
html.phone .fxready.pick { padding: 14px 14px 0; gap: 10px; } html.phone .fxready.pick p { display: none; } html.phone:not(.land) .fxspace > .fxv:has(> .fxready.pick:not([hidden])) { height: 82%; } html.phone .fxv:has(> .fxready.pick:not([hidden])) > .fxtb { display: none; }`;
  const FX = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 6.100L20 11l-6.1 1.900L12 19l-1.9-6.100L4 11l6.1-1.900z"/></svg>', PLUS = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  let styled = false; const style = () => { if (styled) return; styled = true; const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); };

  /* the gallery itself, built when it is shown. o: { ready, pick(key | null), empty: also the Empty effect card, title, close } */
  function build(o) {
    style(); const R = o.ready, items = Object.keys(R).map(k => ({ k, r: R[k], fam: famOf(k, R[k]) })), count = {}; items.forEach(i => count[i.fam] = (count[i.fam] || 0) + 1);
    const fams = ORDER.filter(f => count[f]).concat(Object.keys(count).filter(f => !ORDER.includes(f)).sort()); let fam = "", io = null;
    const el = document.createElement("div"); el.className = "fxg";
    el.innerHTML = `<div class="fxg-h">${o.title ? `<b>${esc(o.title)}</b>` : ""}<div class="fxg-s"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="4.5"/><path d="M9.5 9.500L13 13"/></svg><input type="search" placeholder="Search ${items.length} effects${AF.phone && AF.phone() ? "" : ": ice, sword, beam…"}" aria-label="Search the effects" autocomplete="off" spellcheck="false" enterkeyhint="go"></div>${o.close ? `<button type="button" class="fxg-x" aria-label="Close"><svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9"/></svg></button>` : ""}</div>
      <div class="fxg-c" role="group" aria-label="Families">${[["", "All", items.length]].concat(fams.map(f => [f, f, count[f]])).map(([f, n, c]) => `<button type="button" data-f="${esc(f)}" aria-pressed="${!f}" aria-label="${esc(n)}, ${plural(c, "effect")}">${esc(n)}<small>${c}</small></button>`).join("")}</div>
      <div class="fxg-g" role="group" aria-label="Ready-made effects"></div><span class="sr" role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></span>`;
    const inp = el.querySelector("input"), grid = el.querySelector(".fxg-g"), say = el.querySelector("[role=status]"), chips = [...el.querySelectorAll("[data-f]")], cards = () => [...grid.querySelectorAll(".fxg-k")];
    /* a picture is decoded when its card comes near the screen, not before */
    const show = c => { const p = c.firstElementChild, u = (AF.fxThumbs || {})[c.dataset.r]; if (!u) { if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => show(c), { once: true }); return; } const i = (AF.fxStill || {})[c.dataset.r]; p.style.setProperty("--i", Number.isFinite(i) ? i : 3); p.style.setProperty("--d", Math.min(3.2, Math.max(.9, (+R[c.dataset.r].dur || 2) * .79)).toFixed(2) + "s"); p.style.backgroundImage = `url("${u}")`; p.classList.add("pic"); p.textContent = ""; };
    const words = () => inp.value.toLowerCase().split(/\s+/).filter(Boolean);
    function draw() {
      const w = words(), hit = i => w.every(x => (i.r.name + " " + i.fam + " " + i.k).toLowerCase().includes(x)), found = items.filter(hit), list = found.filter(i => !fam || i.fam === fam);
      if (io) io.disconnect(); grid.scrollTop = 0; chips.forEach(b => b.setAttribute("aria-pressed", b.dataset.f === fam));
      grid.innerHTML = (o.empty && !fam && !w.length ? `<button type="button" class="fxg-k none" data-r=""><span class="fxg-p">${PLUS}</span><span class="fxg-n">Empty effect</span><span class="fxg-m">Start from zero</span></button>` : "") + list.map((i, n) => { const m = plural(i.r.layers.length, "layer") + " · " + (i.r.loop ? "loop" : (+i.r.dur || 2) + " s");
        return `<button type="button" class="fxg-k${w.length && !n ? " first" : ""}" data-r="${esc(i.k)}" title="${esc(i.r.name)}" aria-label="${esc(i.r.name + ", " + i.fam + ", " + m.replace(" · ", ", "))}"><span class="fxg-p">${FX}</span><span class="fxg-n">${esc(i.r.name)}</span><span class="fxg-m">${esc(m)}</span></button>`; }).join("");
      if (!list.length) { grid.innerHTML = `<div class="fxg-e"><p>Nothing matches “${esc(inp.value.trim())}”${fam ? " in " + esc(fam) : ""}.</p><button type="button" class="btn">${found.length ? "Show " + plural(found.length, "result") + " in all families" : "Show all effects"}</button></div>`; grid.querySelector(".btn").onclick = () => { if (!found.length) inp.value = ""; fam = ""; draw(); inp.focus(); }; }
      const cs = cards(); cs.forEach((c, i) => c.tabIndex = i ? -1 : 0); say.textContent = plural(list.length, "effect");
      io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); show(e.target); } }), { root: grid, rootMargin: "300px 0px" }); cs.forEach(c => io.observe(c));
    }
    const go = c => o.pick(c.dataset.r || null);
    grid.onclick = e => { const c = e.target.closest(".fxg-k"); if (c) go(c); };
    grid.addEventListener("focusin", e => { const c = e.target.closest(".fxg-k"); if (c) cards().forEach(x => x.tabIndex = x === c ? 0 : -1); });
    chips.forEach(b => b.onclick = () => { fam = b.dataset.f; draw(); b.scrollIntoView({ block: "nearest", inline: "nearest" }); });
    inp.oninput = draw;
    el.addEventListener("keydown", e => {
      if (e.key === "Escape" || e.ctrlKey || e.metaKey || e.altKey) return; const cs = cards(), at = e.target, i = cs.indexOf(at), to = c => { if (c) { e.preventDefault(); c.focus(); c.scrollIntoView({ block: "nearest" }); } };
      if (e.key !== "Tab") e.stopPropagation();
      if (at === inp) { if (e.key === "Enter") { e.preventDefault(); if ((words().length || fam) && cs[0]) go(cs[0]); } else if (e.key === "ArrowDown") to(cs[0]); return; }
      const f = chips.indexOf(at); if (f >= 0) { if (e.key === "ArrowRight") to(chips[f + 1]); else if (e.key === "ArrowLeft") to(chips[f - 1]); else if (e.key === "ArrowDown") to(cs[0]); else if (e.key === "ArrowUp") to(inp); return; }
      if (i < 0) return; const cols = cs.findIndex(c => c.offsetTop > cs[0].offsetTop), n = cols < 0 ? cs.length : cols;
      if (e.key === "ArrowRight") to(cs[i + 1]); else if (e.key === "ArrowLeft") to(cs[i - 1]); else if (e.key === "ArrowDown") to(cs[i + n] || (Math.floor(i / n) < Math.floor((cs.length - 1) / n) ? cs[cs.length - 1] : null)); else if (e.key === "ArrowUp") to(i < n ? inp : cs[i - n]); else if (e.key === "Home") to(cs[0]); else if (e.key === "End") to(cs[cs.length - 1]);
      else if (e.key.length === 1 && e.key !== " ") inp.focus();   // typing on a card goes on in the search field
    });
    draw(); return { el, inp, off: () => io && io.disconnect() };
  }

  /* the large panel of the Ready-made button */
  function open(o) {
    if (document.querySelector(".fxgal") || (AF.press && AF.press.held)) return; const from = document.activeElement;
    const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div class="box fxgal" role="dialog" aria-modal="true" aria-label="Ready-made effects"></div>`; const box = m.firstChild;
    const close = back => { g.off(); m.remove(); if (back && from && from.isConnected) from.focus(); };
    const g = build({ ready: o.ready, title: "Ready-made effects", empty: true, close: true, pick: k => { close(); o.pick(k); } }); box.appendChild(g.el);
    const foot = document.createElement("div"); foot.className = "fxg-f"; foot.innerHTML = `<span>Click an effect to load it. Ctrl+Z brings the previous one back.</span><span class="grow"></span><span><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> move &nbsp; <kbd>Enter</kbd> load &nbsp; <kbd>Esc</kbd> close</span>`; box.appendChild(foot);
    g.el.querySelector(".fxg-x").onclick = () => close(true); m.onclick = e => { if (e.target === m) close(true); };
    m.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); close(true); } else if (e.key === "Tab") { const f = [...m.querySelectorAll("input, button")].filter(x => x.tabIndex >= 0), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
    document.body.appendChild(m); if (AF.phone && AF.phone()) { box.tabIndex = -1; box.style.outline = "none"; box.focus(); } else g.inp.focus();   // phone: look at the pictures first, the keyboard comes when the field is tapped
  }
  /* the empty start panel: the same cards in the view. Kept while the effect stays empty, so a search is not lost */
  let panel = null;
  function start(host, o) { if (panel && host.contains(panel.el)) return; host.classList.add("pick"); host.innerHTML = `<div><h2>Build a whole effect</h2><p>Each layer is an emitter: a flipbook, a texture or a mesh. Start from one of these, or add your own layer ${AF.phone && AF.phone() ? "below" : "on the left"}.</p></div>`; panel = build({ ready: o.ready, pick: o.pick }); host.appendChild(panel.el); }
  function stop(host) { if (panel) { panel.off(); panel = null; host.innerHTML = ""; } }
  AF.fxGallery = { open, start, stop, famOf };
})();
