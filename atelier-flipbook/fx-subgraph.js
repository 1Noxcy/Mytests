/* VFX All-in-One · fx-subgraph.js (v113) — Subgraph: several nodes grouped into one, with its own pins and settings, like a Material Function.
 *
 *   P.subs[key] = { name, desc, nodes, links, frames }      the definitions, saved with the project
 *   DEFS["sg_" + key]                                       the node made from a definition (pins from the Input / Output nodes inside, settings from the pinned ones)
 *   P.subPath / P.subRoot                                   while a subgraph is open: the instances walked through, and the whole graph kept aside
 *
 * The shaders never see a subgraph: flat() opens every instance into a flat graph. An inner node gets the id "<instance>s<node>" ("12s3"), so two
 * instances never share a value. Everything that compiles goes through flat(); everything that edits works on P.nodes / P.links. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const LIB_KEY = "atelier-flipbook-subs";
  const KINDS = { f: { t: "f", name: "Value" }, v: { t: "v", name: "UV" }, c: { t: "c4", name: "Color" } };
  const letter = t => t === "c4" ? "c" : t === "v" ? "v" : "f";
  const clean = s => String(s == null ? "" : s).replace(/[<>&"]/g, "").trim().slice(0, 40);
  const isIn = t => /^sg_in[fvc]$/.test(t), isOut = t => /^sg_out[fvc]$/.test(t);

  if (AF.registerTextureNodes) AF.registerTextureNodes(H => {
    const o = {}, name = (d, tip) => ({ k: "name", t: "text", label: "Name", def: d, tip, max: 40, relabel: true });
    Object.entries(KINDS).forEach(([k, { t, name: nm }]) => {
      o["sg_in" + k] = { title: "Subgraph Input · " + nm, cat: "sub", hidden: true, guide: true, inner: true, anim: true, kw: "subgraph input pin function entrée",
        desc: `Only inside a subgraph: an input pin of the subgraph node (${nm}). The order of the pins follows the height of the Input nodes in the graph, from top to bottom.`,
        titleOf: n => "Input · " + (clean(n.p.name) || nm), inputs: [], outputs: [{ n: "out", t, label: "" }],
        params: [name(nm, "Name written on the pin of the subgraph node."), ...(k === "f" ? [H.R("def", "Default", -2, 2, 0.01, 0, "Value used while nothing is plugged into this pin.")] : [])],
        code: () => t === "f" ? "0." : t === "v" ? "vUv" : "vec4(0.)" };
      o["sg_out" + k] = { title: "Subgraph Output · " + nm, cat: "sub", hidden: true, guide: true, inner: true, kw: "subgraph output pin function result sortie",
        desc: `Only inside a subgraph: an output pin of the subgraph node (${nm}). The first Output from the top is the one shown on the node's preview.`,
        titleOf: n => "Output · " + (clean(n.p.name) || nm), inputs: [{ n: "x", t, label: nm }], outputs: [], params: [name(nm, "Name written on the pin of the subgraph node.")], code: c => c.in("x") };
      /* what the pins become in the flat graph: a node that passes its input through */
      o["sgv_" + k] = { title: "Subgraph pin", cat: "sub", hidden: true, inputs: [{ n: "x", t, label: "", def: t === "f" ? 0 : undefined }], outputs: [{ n: "out", t, label: "" }],
        code: c => { const e = c.in("x"); return t === "c4" && e === "0." ? "vec4(0.)" : e; } };
    });
    o.sg_new = { title: "Subgraph", cat: "sub", kw: "subgraph group function material function reuse template macro sous graphe groupe fonction",
      desc: "Several nodes in one, with its own pins and settings, like a Material Function in Unreal. Select nodes and press Ctrl+G to group them, or add an empty one here. Double-click it to open it. Inside, right-click the name of a slider to make it a setting of the subgraph. Save to My subgraphs keeps it for every project.",
      inputs: [{ n: "x", t: "f", label: "In", def: 0 }], outputs: [{ n: "out", t: "f", label: "Out" }], code: c => c.in("x") };
    return o;
  });

  function attach(H) {
    const { DEFS } = H;
    const dup = x => JSON.parse(JSON.stringify(x));
    const lib = () => { try { const o = JSON.parse(localStorage.getItem(LIB_KEY)); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
    const keyOf = n => n && DEFS[n.type] && DEFS[n.type].subKey || null;
    const isInst = n => !!keyOf(n);
    const newKey = () => "g" + Math.random().toString(36).slice(2, 9);
    const path = P => P.subPath || [];
    const last = P => { const p = path(P); return p.length ? p[p.length - 1] : null; };
    const root = P => path(P).length ? P.subRoot : P;
    const graphOf = (P, key) => { const c = last(P); return c && c.key === key ? P : (P.subs || {})[key]; };
    const deps = (g, seen = new Set()) => { ((g && g.nodes) || []).forEach(n => { const k = String(n.type).startsWith("sg_g") ? n.type.slice(3) : null; if (k && !seen.has(k)) { seen.add(k); deps(H.P && graphOf(H.P, k), seen); } }); return seen; };

    /* ---------- the node made from a definition ---------- */
    function pins(g, test) { return g.nodes.filter(n => test(n.type)).sort((a, b) => a.y - b.y || a.x - b.x || a.id - b.id); }
    function makeDef(key, sub, g) {
      const ins = pins(g, isIn), outs = pins(g, isOut), params = [], ex = g.nodes.filter(n => n.expose && n.expose.length && DEFS[n.type]);
      ex.sort((a, b) => a.y - b.y || a.x - b.x);
      ex.forEach(n => { const D = DEFS[n.type]; if (ex.length > 1) params.push({ t: "group", label: titleOf(n) });
        n.expose.forEach(k => { const f = D.params.find(x => x.k === k && x.t === "range"); if (!f) return; const q = "p" + n.id + "_" + k;
          params.push(Object.assign({}, f, { k: q, label: typeof f.label === "function" ? f.label(n.p) : f.label, def: Number.isFinite(+n.p[k]) ? +n.p[k] : f.def, when: undefined })); }); });
      params.push({ t: "group", label: "Subgraph" }, { t: "custom", label: "Subgraph", render: c => panel(key, c), tip: "Rename, open, copy or save this subgraph." });
      const d = { title: clean(sub.name) || "Subgraph", cat: "sub", domain: "texture", subKey: key, kw: "subgraph group function my " + clean(sub.name).toLowerCase(), desc: clean2(sub.desc) || "A subgraph: double-click it to open it. Its settings are the sliders pinned inside.",
        inputs: ins.map(n => ({ n: "i" + n.id, t: KINDS[n.type.slice(-1)].t, label: clean(n.p.name) || KINDS[n.type.slice(-1)].name, def: n.type === "sg_inf" ? +n.p.def || 0 : undefined })),
        outputs: outs.map(n => ({ n: "o" + n.id, t: KINDS[n.type.slice(-1)].t, label: outs.length > 1 || clean(n.p.name) !== KINDS[n.type.slice(-1)].name ? clean(n.p.name) : "" })),
        params, anim: g.nodes.some(n => !isIn(n.type) && H.isAnim(n)), code: () => "0." };
      d.sig = "|" + JSON.stringify([d.title, d.inputs, d.outputs]);
      Object.defineProperty(d, "hidden", { get() { const P = H.P; if (!P || P.kind !== "texture") return true; if (!(P.subs && P.subs[key]) && !lib()[key]) return true;
        return path(P).some(x => x.key === key || deps(graphOf(P, key)).has(x.key)); } });   // a subgraph cannot contain itself
      AF.colorNodeTypes = AF.colorNodeTypes || {}; const t = "sg_" + key; if (d.outputs[0] && d.outputs[0].t === "c4") AF.colorNodeTypes[t] = 1; else delete AF.colorNodeTypes[t];
      return d;
    }
    const clean2 = s => String(s || "").replace(/[<>]/g, "").slice(0, 300);
    const titleOf = n => DEFS[n.type].titleOf ? DEFS[n.type].titleOf(n) : DEFS[n.type].title;
    /* definitions in the order "what they use first", loops removed */
    function order(subs) {
      const out = [], st = {}; const go = k => { if (st[k] || !subs[k]) return; st[k] = 1;
        subs[k].nodes = (Array.isArray(subs[k].nodes) ? subs[k].nodes : []).filter(n => { const q = n && String(n.type).startsWith("sg_g") ? n.type.slice(3) : null; if (!q) return true; if (st[q] === 1) return false; go(q); return true; }); st[k] = 2; out.push(k); };
      Object.keys(subs).forEach(go); return out;
    }
    function register(P) { if (P && P.subs) order(P.subs).forEach(k => { DEFS["sg_" + k] = makeDef(k, P.subs[k], graphOf(P, k)); }); }
    function regLib() { const L = lib(); try { order(L).forEach(k => { if (!DEFS["sg_" + k]) { H.normalizeGraph(L[k], "texture"); DEFS["sg_" + k] = makeDef(k, L[k], L[k]); } }); } catch (e) { console.error("My subgraphs", e); } }

    /* ---------- project file ---------- */
    function cleanProject(d) {
      const raw = d.subs && typeof d.subs === "object" && !Array.isArray(d.subs) ? d.subs : {}, subs = {};
      Object.keys(raw).slice(0, 200).forEach(k => { if (/^g[a-z0-9]{1,20}$/i.test(k) && raw[k] && typeof raw[k] === "object") subs[k] = raw[k]; });
      const cur = Array.isArray(d.subPath) && d.subPath.length ? d.subPath[d.subPath.length - 1].key : null;
      if (cur && subs[cur]) { subs[cur].nodes = d.nodes; subs[cur].links = d.links; subs[cur].frames = d.frames; }
      order(subs).forEach(k => { const s = subs[k]; H.normalizeGraph(s, "texture"); s.nodes = s.nodes.filter(n => n.type !== "output"); const ids = new Set(s.nodes.map(n => n.id)); s.links = s.links.filter(l => ids.has(l.from) && ids.has(l.to));
        s.frames = H.cleanFrames(s.frames); s.name = clean(s.name) || "Subgraph"; s.desc = clean2(s.desc); DEFS["sg_" + k] = makeDef(k, s, s); });
      d.subs = subs;
      /* an open subgraph (undo while editing inside): check the way back to the whole graph */
      let ok = d.kind === "texture" && Array.isArray(d.subPath) && d.subPath.length && d.subRoot && Array.isArray(d.subRoot.nodes);
      if (ok) { H.normalizeGraph(d.subRoot, "texture"); d.subRoot.frames = H.cleanFrames(d.subRoot.frames); let g = d.subRoot;
        d.subPath = d.subPath.map(x => ({ id: +x.id, key: String(x.key), view: x.view })); for (const x of d.subPath) { const n = g && g.nodes.find(m => m.id === x.id); if (!n || n.type !== "sg_" + x.key || !subs[x.key]) { ok = false; break; } g = subs[x.key]; } 
        if (ok) { d.nodes = g.nodes; d.links = g.links; d.frames = g.frames; } else { d.nodes = d.subRoot.nodes; d.links = d.subRoot.links; d.frames = d.subRoot.frames; } }
      if (!ok) { delete d.subPath; delete d.subRoot; }
    }
    const ids = d => [...Object.values(d.subs || {}).flatMap(s => s.nodes.map(n => n.id)), ...(d.subRoot ? d.subRoot.nodes.map(n => n.id) : [])];
    function sync(P = H.P) { const c = P && last(P); if (!c || !P.subs[c.key]) return; const s = P.subs[c.key]; s.nodes = P.nodes; s.links = P.links; s.frames = P.frames; pushExposed(P); }
    function outer(P) { if (!path(P).length) return P; sync(P); const o = Object.assign({}, P, { nodes: P.subRoot.nodes, links: P.subRoot.links, frames: P.subRoot.frames }); delete o.subPath; delete o.subRoot; return o; }

    /* ---------- flat graph ---------- */
    let cache = null, isDirty = true;
    const dirty = () => { isDirty = true; };
    function flat() {
      const P = H.P;
      if (cache && !isDirty && cache.P === P && cache.pn === P.nodes && cache.pl === P.links && cache.nn === P.nodes.length && cache.nl === P.links.length) return cache;
      if (isDirty) { sync(P); register(P); fillMissing(P); isDirty = false; }
      const nodes = [], links = [], map = new Map(), copies = [];
      const add = (from, fo, to, ti) => { const l = { from, fo, to, ti }; links.push(l); map.set(to + "|" + ti, l); };
      (function open(g, pre, inst, stack) {
        const cid = id => pre ? pre + id : id;
        g.nodes.forEach(n => {
          const id = cid(n.id), key = keyOf(n);
          if (key) {
            const s = graphOf(P, key); if (!s || stack.includes(key)) return;
            const fi = { id, type: n.type, p: pre ? Object.assign({}, n.p) : n.p, anim: n.anim, vary: n.vary, src: n, inst }; if (pre) copies.push(fi);
            if (n.bypass) { const D = DEFS[n.type]; D.outputs.forEach(o => { const v = { id: id + "s" + o.n.slice(1), type: "sgv_" + letter(o.t), p: { in_x: 0 }, inst: fi, virtual: true }; nodes.push(v);
              const src = D.inputs.filter(i => i.t === o.t).map(i => g.links.find(l => l.to === n.id && l.ti === i.n)).find(Boolean); if (src) linkIn(g, pre, src, v.id, "x"); }); return; }
            open(s, id + "s", fi, stack.concat(key)); return;
          }
          if (isIn(n.type) || isOut(n.type)) { const v = { id, type: "sgv_" + n.type.slice(-1), p: { in_x: 0 }, src: n, inst, virtual: isIn(n.type) ? "in" : "out" }; nodes.push(v); copies.push(v); return; }
          if (!pre) { nodes.push(n); return; }
          const c = Object.assign({}, n, { id, p: Object.assign({}, n.p), src: n, inst }); nodes.push(c); copies.push(c);
        });
        g.links.forEach(l => {
          const b = g.nodes.find(n => n.id === l.to); if (!b) return; const kb = keyOf(b);
          if (kb && b.bypass) return;
          linkIn(g, pre, l, kb ? cid(b.id) + "s" + l.ti.slice(1) : cid(b.id), kb ? "x" : l.ti);
        });
      })(root(P), "", null, []);
      function linkIn(g, pre, l, to, ti) { const a = g.nodes.find(n => n.id === l.from); if (!a) return; const id = pre ? pre + a.id : a.id; if (keyOf(a)) add(id + "s" + l.fo.slice(1), "out", to, ti); else add(id, l.fo, to, ti); }
      cache = { P, pn: P.nodes, pl: P.links, nn: P.nodes.length, nl: P.links.length, nodes, links, copies, byId: new Map(nodes.map(n => [n.id, n])), linkOf: (id, pin) => map.get(id + "|" + pin) };
      values(cache); return cache;
    }
    /* values of the inner nodes: their own, then the settings of the instance they are in */
    function values(c) {
      c.copies.forEach(n => {
        const s = n.src, I = n.inst;
        if (n.virtual) { n.p.in_x = n.virtual === "in" && I ? num(I.p["in_i" + s.id], s.p.def) : 0; return; }
        Object.keys(s.p).forEach(k => { n.p[k] = s.p[k]; }); n.img = s.img; n.anim = s.anim; n.vary = s.vary;
        if (!I || !s.expose) return; let an = null, va = null;
        s.expose.forEach(k => { const q = "p" + s.id + "_" + k; n.p[k] = num(I.p[q], s.p[k]);
          an = an || Object.assign({}, s.anim); va = va || Object.assign({}, s.vary);
          if (I.anim && I.anim[q]) an[k] = I.anim[q]; else delete an[k]; if (I.vary && I.vary[q]) va[k] = I.vary[q]; else delete va[k]; });
        n.anim = an && Object.keys(an).length ? an : undefined; n.vary = va && Object.keys(va).length ? va : undefined;
      });
    }
    const num = (v, d) => Number.isFinite(+v) && v !== undefined && v !== null ? +v : +d || 0;
    function refresh() { const P = H.P; if (path(P).length) pushExposed(P); const f = flat(); values(f); }
    /* The open subgraph and the node it was opened from share the same values: change the slider inside, the node follows */
    const pairs = g => g.nodes.flatMap(n => n.type === "sg_inf" ? [[n, "def", "in_i" + n.id]] : (n.expose || []).map(k => [n, k, "p" + n.id + "_" + k]));
    function instChain(P) { let g = P.subRoot; return path(P).map(x => { const n = g.nodes.find(m => m.id === x.id); g = graphOf(P, x.key); return n; }); }
    function copyPair(from, fk, to, tk) { to.p[tk] = from.p[fk]; ["anim", "vary"].forEach(w => { const v = from[w] && from[w][fk]; if (v) { to[w] = Object.assign({}, to[w], { [tk]: v }); } else if (to[w] && to[w][tk]) { const o = Object.assign({}, to[w]); delete o[tk]; if (Object.keys(o).length) to[w] = o; else delete to[w]; } }); }
    function pushExposed(P) { const c = instChain(P), I = c[c.length - 1]; if (I) pairs(P).forEach(([n, k, q]) => copyPair(n, k, I, q));
      for (let i = c.length - 2; i >= 0; i--) if (c[i]) pairs(graphOf(P, path(P)[i].key)).forEach(([n, k, q]) => copyPair(n, k, c[i], q)); }   // a setting that goes through several levels
    function fillMissing(P) { const all = [root(P), ...Object.values(P.subs || {}), ...Object.values(P.other || {})]; if (path(P).length) all.push(P);
      all.forEach(g => { if (!g || !g.nodes) return; g.nodes.forEach(n => { const D = DEFS[n.type]; if (!D || !D.subKey) return;
        D.params.forEach(f => { if (f.k && !(f.k in n.p)) n.p[f.k] = f.def; }); D.inputs.forEach(i => { if (i.def !== undefined && !(("in_" + i.n) in n.p)) n.p["in_" + i.n] = i.def; }); });
        const by = new Map(g.nodes.map(n => [n.id, n])), okL = l => { const a = by.get(l.from), b = by.get(l.to); if (!a || !b) return true;   // a pin removed inside: its wires go with it
          return (!keyOf(a) || DEFS[a.type].outputs.some(o => o.n === l.fo)) && (!keyOf(b) || DEFS[b.type].inputs.some(i => i.n === l.ti)); };
        if (g.links && !g.links.every(okL)) g.links = g.links.filter(okL); }); }
    function vid(id) { const P = H.P, pre = path(P).map(x => x.id + "s").join(""), n = P.nodes.find(m => m.id === id), k = keyOf(n); if (k) { const o = DEFS[n.type].outputs[0]; return pre + id + "s" + (o ? o.n.slice(1) : "0"); } return pre ? pre + id : id; }

    /* ---------- open / close ---------- */
    function setGraph(P, g) { P.nodes = g.nodes; P.links = g.links; P.frames = g.frames || []; }
    function enter(id) {
      const P = H.P, n = P.nodes.find(m => m.id === id), key = keyOf(n); if (!key) return; sync(P);
      if (!path(P).length) { P.subRoot = { nodes: P.nodes, links: P.links, frames: P.frames || [] }; P.subPath = []; }
      const g = P.subs[key]; if (!g) return;
      pairs(g).forEach(([m, k, q]) => { if (q in n.p) copyPair(n, q, m, k); });   // open with the values of this node
      P.subPath.push({ id, key, view: { x: H.view.x, y: H.view.y, z: H.view.z } }); setGraph(P, g); go(); requestAnimationFrame(() => H.fitAll(false));
    }
    function go() { H.sel = new Set(); H.resetPreview(); dirty(); H.structChanged(); }
    function pop(P) { sync(P); const x = P.subPath.pop(); if (P.subPath.length) setGraph(P, P.subs[last(P).key]); else { setGraph(P, P.subRoot); delete P.subRoot; delete P.subPath; } return x; }
    function exitTo(depth) { const P = H.P; let x = null; while (path(P).length > depth) x = pop(P); if (!x) return; go(); H.sel = new Set([x.id]); if (x.view) { Object.assign(H.view, x.view); H.applyView(); } H.render(); H.drawer(); }
    const exit = () => exitTo(path(H.P).length - 1);
    function leave() { const P = H.P; let x = null; while (path(P).length) x = pop(P); if (x) { H.sel = new Set(); H.resetPreview(); if (x.view) Object.assign(H.view, x.view); dirty(); } }

    /* ---------- group / ungroup ---------- */
    function freshName(P) { const used = new Set(Object.values(P.subs).map(s => s.name)); let i = 1; while (used.has("Subgraph " + i)) i++; return "Subgraph " + i; }
    function group() {
      const P = H.P; if (P.kind === "mesh") return H.toast("Subgraphs work in the Flipbook and Texture graphs.");
      const list = P.nodes.filter(n => H.sel.has(n.id) && n.type !== "output" && !isIn(n.type) && !isOut(n.type)); if (!list.length) return H.toast("Select the nodes to group first (drag around them), then Ctrl+G.");
      const S = new Set(list.map(n => n.id)), next = id => P.links.filter(l => l.from === id).map(l => l.to);
      const seen = new Set(), st = list.flatMap(n => next(n.id)).filter(id => !S.has(id));
      while (st.length) { const x = st.pop(); if (S.has(x)) return H.toast("These nodes can't be grouped: one wire leaves the group and comes back into it. Select the nodes in between too."); if (seen.has(x)) continue; seen.add(x); st.push(...next(x)); }
      H.beginEdit(); P.subs = P.subs || {};
      const key = newKey(), x0 = Math.min(...list.map(n => n.x)), y0 = Math.min(...list.map(n => n.y)), x1 = Math.max(...list.map(n => n.x + H.NODE_W(n))), y1 = Math.max(...list.map(n => n.y));
      const g = { name: freshName(P), desc: "", nodes: list.slice(), links: P.links.filter(l => S.has(l.from) && S.has(l.to)), frames: [] }, by = id => P.nodes.find(n => n.id === id);
      const lab = (n, pin, side) => { const D = DEFS[n.type], q = D[side].find(i => i.n === pin); return clean((q && q.label) || (side === "outputs" ? titleOf(n) : "")); };
      const mk = (type, x, y, p) => { const n = { id: H.nextId(), type, x, y, preview: true, p: Object.assign(H.defaults(type), p), img: null }; g.nodes.push(n); return n; };
      const inL = P.links.filter(l => !S.has(l.from) && S.has(l.to)), outL = P.links.filter(l => S.has(l.from) && !S.has(l.to)), I = new Map(), O = new Map(), wires = [];
      const instId = H.nextId(), yOf = id => by(id).y; inL.sort((a, b) => yOf(a.to) - yOf(b.to)); outL.sort((a, b) => yOf(a.from) - yOf(b.from));
      const kin = l => { const a = by(l.from), t = H.outType(a, l.fo); return letter(t); };
      inL.forEach(l => { const s = l.from + "|" + l.fo; if (!I.has(s)) { const k = kin(l), pn = lab(by(l.to), l.ti, "inputs"), nm = k === "f" && !/^[A-Z]\w{3,}/.test(pn) ? clean(titleOf(by(l.from))) : pn; const n = mk("sg_in" + k, x0 - 260, y0 + I.size * 260, { name: nm || KINDS[k].name }); I.set(s, n.id); wires.push({ from: l.from, fo: l.fo, to: instId, ti: "i" + n.id }); }
        g.links.push({ from: I.get(s), fo: "out", to: l.to, ti: l.ti }); });
      const addOut = (id, fo) => { const s = id + "|" + fo; if (!O.has(s)) { const k = letter(H.outType(by(id), fo)), n = mk("sg_out" + k, x1 + 70, y0 + O.size * 110, { name: lab(by(id), fo, "outputs") || KINDS[k].name }); O.set(s, n.id); g.links.push({ from: id, fo, to: n.id, ti: "x" }); } return O.get(s); };
      outL.forEach(l => { wires.push({ from: instId, fo: "o" + addOut(l.from, l.fo), to: l.to, ti: l.ti }); });
      if (!O.size) list.filter(n => !g.links.some(l => l.from === n.id) && DEFS[n.type].outputs.length).slice(0, 4).forEach(n => addOut(n.id, n.type === "reroute" ? "out" : DEFS[n.type].outputs[0].n));
      P.nodes = P.nodes.filter(n => !S.has(n.id)); P.links = P.links.filter(l => !S.has(l.from) && !S.has(l.to));
      P.subs[key] = g; DEFS["sg_" + key] = makeDef(key, g, g);
      P.nodes.push({ id: instId, type: "sg_" + key, x: Math.round((x0 + x1) / 2 - 90), y: Math.round((y0 + y1) / 2), preview: true, p: H.defaults("sg_" + key), img: null }); P.links.push(...wires);
      H.sel = new Set([instId]); dirty(); H.structChanged(); H.toast(`${list.length} node${list.length > 1 ? "s" : ""} grouped. Double-click the subgraph to open it.`);
    }
    function ungroup(id) {
      const P = H.P, n = P.nodes.find(m => m.id === id), key = keyOf(n), g = key && P.subs[key]; if (!g) return; H.beginEdit();
      const map = new Map(), ins = P.links.filter(l => l.to === id), outs = P.links.filter(l => l.from === id), src = dup(g.nodes);
      const xs = src.map(m => m.x), ys = src.map(m => m.y), dx = n.x + 90 - (Math.min(...xs) + Math.max(...xs)) / 2, dy = n.y - (Math.min(...ys) + Math.max(...ys)) / 2, extra = [];
      src.forEach(m => { (m.expose || []).forEach(k => copyPair(n, "p" + m.id + "_" + k, m, k)); if (isOut(m.type)) return;
        if (isIn(m.type)) { if (m.type === "sg_inf" && !ins.some(l => l.ti === "i" + m.id) && g.links.some(l => l.from === m.id)) extra.push(m); return; }
        const c = Object.assign({}, m, { id: H.nextId(), x: Math.round(m.x + dx), y: Math.round(m.y + dy) }); delete c.expose; map.set(m.id, c.id); P.nodes.push(c); });
      extra.forEach(m => { const c = { id: H.nextId(), type: "constant", x: Math.round(m.x + dx), y: Math.round(m.y + dy), preview: true, img: null, p: Object.assign(H.defaults("constant"), { value: +n.p["in_i" + m.id] || 0 }) }; P.nodes.push(c); map.set(m.id, c.id); });
      const from = l => { if (map.has(l.from)) return { from: map.get(l.from), fo: l.fo }; const w = ins.find(q => q.ti === "i" + l.from); return w ? { from: w.from, fo: w.fo } : null; };
      const add = []; g.links.forEach(l => { if (!map.has(l.to)) return; const f = from(l); if (f) add.push(Object.assign(f, { to: map.get(l.to), ti: l.ti })); });
      outs.forEach(l => { const w = g.links.find(q => "o" + q.to === l.fo && q.ti === "x"), f = w && from(w); if (f) add.push(Object.assign(f, { to: l.to, ti: l.ti })); });
      P.nodes = P.nodes.filter(m => m !== n); P.links = P.links.filter(l => l.from !== id && l.to !== id).concat(add); H.sel = new Set(map.values()); dirty(); H.structChanged(); H.toast("Ungrouped: the nodes are back in the graph.");
    }
    function unique(id) { const P = H.P, n = P.nodes.find(m => m.id === id), key = keyOf(n); if (!key) return; H.beginEdit(); const k = newKey(), s = dup(P.subs[key]); s.name = clean(s.name + " copy"); P.subs[k] = s; DEFS["sg_" + k] = makeDef(k, s, s); n.type = "sg_" + k; dirty(); H.structChanged(); H.toast("This node now has its own copy: changing it no longer changes the others."); }
    function saveLib(key) { const P = H.P; sync(P); const L = lib(); [key, ...deps(P.subs[key])].forEach(k => { if (P.subs[k]) L[k] = dup(P.subs[k]); }); try { localStorage.setItem(LIB_KEY, JSON.stringify(L)); H.toast(`“${P.subs[key].name}” saved. Find it in every project in the node search, under Subgraphs.`); } catch (e) { H.toast("Not saved: the browser storage is full."); } }
    function dropLib(key) { const L = lib(); delete L[key]; try { localStorage.setItem(LIB_KEY, JSON.stringify(L)); } catch (e) {} H.toast("Removed from My subgraphs. Projects that use it keep it."); }
    /* called for every node added to the graph: brings a saved definition into the project, and turns the "Subgraph" entry into a new empty one */
    function adopt(type) {
      const P = H.P; P.subs = P.subs || {};
      if (type === "sg_new") { const key = newKey(), a = H.nextId(), b = H.nextId(); P.subs[key] = { name: freshName(P), desc: "", frames: [], nodes: [{ id: a, type: "sg_inf", x: 0, y: 0, preview: true, p: { name: "Value", def: 0 }, img: null }, { id: b, type: "sg_outf", x: 460, y: 0, preview: true, p: { name: "Value" }, img: null }], links: [{ from: a, fo: "out", to: b, ti: "x" }] };
        DEFS["sg_" + key] = makeDef(key, P.subs[key], P.subs[key]); return "sg_" + key; }
      const key = DEFS[type] && DEFS[type].subKey; if (!key || P.subs[key]) return type;
      const L = lib(); const bring = k => { if (P.subs[k]) return; const s = L[k] ? dup(L[k]) : snapshots.get(k); if (!s) return; P.subs[k] = dup(s); s.nodes.forEach(n => { if (String(n.type).startsWith("sg_g")) bring(n.type.slice(3)); H.minId(n.id); }); }; bring(key); register(P); return type;
    }
    const snapshots = new Map();   // definitions copied with Ctrl+C, to paste them in another project
    const remember = list => list.forEach(n => { const k = keyOf(n); if (k && H.P.subs[k]) { sync(H.P); [k, ...deps(H.P.subs[k])].forEach(q => { if (H.P.subs[q]) snapshots.set(q, dup(H.P.subs[q])); }); } });

    /* ---------- interface ---------- */
    function rename(key, v) { const s = H.P.subs[key]; if (!s) return; s.name = clean(v) || "Subgraph"; dirty(); H.structChanged(); }
    function panel(key, { node, beginEdit }) {
      const P = H.P, s = P.subs[key], el = document.createElement("div"); el.className = "sgpanel"; if (!s) return el;
      const count = JSON.stringify([root(P).nodes, Object.values(P.subs).map(x => x.nodes)]).split(`"type":"sg_${key}"`).length - 1, saved = !!lib()[key];
      el.innerHTML = `<label class="sgname">Name<input type="text" maxlength="40"></label><textarea rows="2" maxlength="300" placeholder="What it does (shown in the node search)" aria-label="Description"></textarea>
        <div class="sgb"><button class="btn" data-a="open">Open</button><button class="btn" data-a="save">${saved ? "Update in My subgraphs" : "Save to My subgraphs"}</button>${saved ? `<button class="btn" data-a="drop">Remove from My subgraphs</button>` : ""}${count > 1 ? `<button class="btn" data-a="uniq">Make a separate copy</button>` : ""}<button class="btn" data-a="ung">Ungroup</button></div>
        <p class="hint">${count > 1 ? `Used <b>${count} times</b> in this project: a change inside changes all of them, each one keeps its own settings.` : "Double-click the node to open it. Inside, right-click the name of a slider to make it a setting here."}</p>`;
      const i = el.querySelector("input"), t = el.querySelector("textarea"); i.value = s.name; t.value = s.desc || "";
      i.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") i.blur(); }; t.onkeydown = e => e.stopPropagation();
      i.onchange = () => { beginEdit(); rename(key, i.value); }; t.onchange = () => { beginEdit(); s.desc = clean2(t.value); dirty(); H.persist(); };
      el.onclick = e => { const b = e.target.closest("[data-a]"); if (!b) return; ({ open: () => enter(node.id), save: () => { saveLib(key); H.drawer(); }, drop: () => { dropLib(key); H.drawer(); }, uniq: () => unique(node.id), ung: () => ungroup(node.id) })[b.dataset.a](); };
      return el;
    }
    function menu(id) {
      const n = H.node(id), r = [];
      if (isInst(n)) { const k = keyOf(n); r.push(["Open the subgraph", "Double-click", () => enter(id)], ["Make a separate copy", "", () => unique(id)], ["Save to My subgraphs", "", () => saveLib(k)], ["Ungroup", "", () => ungroup(id)]); }
      if (n && n.type !== "output" && !DEFS[n.type].inner) r.push(["Group into a subgraph", "Ctrl+G", () => group()]);
      return r;
    }
    let barEl = null;
    function bar() {
      const P = H.P, g = H.graphEl(), on = path(P).length > 0; g.parentElement.classList.toggle("insub", on);
      if (!on) { if (barEl) { barEl.remove(); barEl = null; } return; }
      if (!barEl) { barEl = document.createElement("div"); barEl.className = "sgbar"; barEl.setAttribute("aria-label", "Open subgraph"); g.parentElement.appendChild(barEl);
        barEl.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.d !== undefined) exitTo(+b.dataset.d); else if (b.dataset.pin) addPin(b.dataset.pin); }; }
      const crumbs = path(P).map((x, i) => i === path(P).length - 1 ? `<b>${P.subs[x.key].name}</b>` : `<button data-d="${i + 1}">${P.subs[x.key].name}</button>`);
      const add = (s, l) => `<span class="sgadd">${l}${Object.entries(KINDS).map(([k, v]) => `<button data-pin="sg_${s}${k}" title="Add an ${l.toLowerCase().replace("+ ", "")} pin: ${v.name}">${v.name}</button>`).join("")}</span>`;
      barEl.innerHTML = `<button data-d="0">Whole graph</button><i>›</i>${crumbs.join("<i>›</i>")}<span class="sgsep"></span>${add("in", "+ Input")}${add("out", "+ Output")}<span class="sgsep"></span><button class="sgdone" data-d="${path(P).length - 1}" title="Go back (Esc)">Done</button>`;
    }
    function addPin(type) {
      const P = H.P, side = isIn(type), same = P.nodes.filter(n => side ? isIn(n.type) : isOut(n.type)); H.beginEdit();
      const xs = P.nodes.map(n => n.x), x = same.length ? same[0].x : side ? Math.min(0, ...xs) - 260 : Math.max(0, ...xs) + 280, y = same.length ? Math.max(...same.map(n => n.y)) + (side ? 260 : 110) : 0;
      const n = H.addNode(type, x, y); H.sel = new Set([n.id]); dirty(); H.structChanged(n.id);
    }
    const css = document.createElement("style"); css.textContent = `
.sgbar{position:absolute;left:50%;transform:translateX(-50%);top:62px;z-index:7;display:flex;align-items:center;gap:6px;padding:5px 6px 5px 10px;border-radius:999px;background:rgba(22,22,24,.94);border:1px solid rgba(214,179,112,.45);font-size:12.5px;white-space:nowrap;max-width:calc(100% - 24px);overflow-x:auto;scrollbar-width:none}
.sgbar button{background:none;border:0;color:var(--muted);padding:5px 9px;border-radius:999px;cursor:pointer;font:inherit}.sgbar button:hover{background:rgba(255,255,255,.08);color:var(--fg)}.sgbar b{color:#d6b370;font-weight:600;padding:0 4px}.sgbar i{color:var(--dim);font-style:normal}
.sgbar .sgsep{width:1px;height:18px;background:rgba(255,255,255,.12)}.sgbar .sgadd{color:var(--dim);display:inline-flex;align-items:center;gap:0}.sgbar .sgdone{background:#d6b370;color:#1a1206;font-weight:600;padding:5px 14px}.sgbar .sgdone:hover{background:#ecd096;color:#1a1206}
.insub .graph{box-shadow:inset 0 0 0 1px rgba(214,179,112,.35)}
.sgpanel{display:grid;gap:8px;padding:6px 14px 10px}.sgpanel .sgname{display:grid;grid-template-columns:70px 1fr;align-items:center;color:var(--muted)}.sgpanel textarea{resize:vertical;width:100%;box-sizing:border-box;font:inherit;background:rgba(255,255,255,.05);color:var(--fg);border:1px solid var(--line-2);border-radius:10px;padding:7px 10px}.sgpanel .sgb{display:flex;flex-wrap:wrap;gap:6px}.sgpanel p{margin:0}
.row.code{display:grid;grid-template-columns:1fr;gap:6px;padding:4px 14px}.row.code textarea{width:100%;box-sizing:border-box;font:12px/1.5 var(--mono);background:#0d0d0f;color:#ece6d8;border:1px solid var(--line-2);border-radius:10px;padding:9px 11px;resize:vertical;tab-size:2;white-space:pre;overflow:auto}.row.code textarea:focus{outline:none;border-color:#d6b370}.row.code .cerr{font-size:11.5px;color:#8fd19e;white-space:pre-wrap}.row.code .cerr.bad{color:#ff9a8a}`;
    document.head.appendChild(css);
    regLib();
    return { flat, dirty, refresh, vid, cleanProject, ids, leave, sync, outer, isInst, enter, exit, exitTo, menu, group, ungroup, unique, adopt, remember, register, bar, saveLib, titleOf };
  }
  AF.sub = { attach };
})();
