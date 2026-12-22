/* v113 texture nodes, serve atelier-flipbook on :8765 then: node tests/nodes-check.js
 * every option of every new node compiles ; a feedback frame is the same alone or in order ; Custom Code tells its errors and keeps the last good formula ;
 * a normal map made in the graph leaves untouched ; Beam and Magic Circle loop whatever their speed. */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 900 } }); let bad = 0;
  const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
  p.on('pageerror', e => ok(false, 'page error ' + e.message));
  await p.addInitScript(() => { localStorage.setItem('atelier-flipbook-tour-v1', '1'); localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); });
  await p.goto(process.env.URL || 'http://127.0.0.1:8765/index.html'); await p.click('.start [data-go=flip]'); await p.waitForTimeout(900);
  const load = (nodes, links, o) => p.evaluate(([nodes, links, o]) => { const A = window.AF; A.texturePresets.__t = () => Object.assign({ name: 't', output: 'flipbook', cols: 4, rows: 2, cell: 64, mode: 'loop', fps: 24, quality: 1, nodes: nodes.map(([id, type, q], i) => ({ id, type, x: i * 260, y: 0, p: Object.assign({}, q) })), links: links.map(([f, fo, t, ti]) => ({ from: f, fo, to: t, ti })) }, o); document.getElementById('preset').onchange({ target: { value: 'tex:__t' } }); delete A.texturePresets.__t; }, [nodes, links, o || {}]);
  const px = () => p.evaluate(async () => { let r; try { __atelier.flushSheet(); r = await __atelier.sheetPNG(); } catch (e) { return { err: e.message }; } const im = await createImageBitmap(r instanceof Blob ? r : new Blob([r]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i++) s += i % 4 < 3 ? d[i] : 0; return { s, d: Array.from(d) }; });

  /* 1. every option */
  const list = await p.evaluate(() => Object.keys(AF.app.DEFS).filter(k => /^(as_|fb_|nm_|cc_|tx_)/.test(k)).map(k => ({ k, ins: AF.app.DEFS[k].inputs.map(i => [i.n, i.t]), out: AF.app.DEFS[k].outputs, pr: AF.app.DEFS[k].params.map(q => ({ k: q.k, t: q.t, o: (q.options || q.opts || []).map(x => Array.isArray(x) ? x[0] : x), def: q.def, tip: !!q.tip })) })));
  ok(list.length === 6, 'six texture nodes: ' + list.map(l => l.k).join(' '));
  for (const n of list) {
    ok(n.pr.every(q => q.t === 'group' || q.t === 'image' || q.tip), n.k + ': every field has a tip');
    const sets = [{}]; n.pr.forEach(q => { if (q.o && q.o.length) q.o.forEach(v => sets.push({ [q.k]: v })); else if (typeof q.def === 'boolean') sets.push({ [q.k]: !q.def }); });
    let e = '', c = 0; for (const s of sets) { const src = ['shape', { shape: 'circle', size: 0.3 }], nodes = [[1, ...src], [2, n.k, s], [3, 'output', { alphaMode: n.k.startsWith('nm_') ? 'normal' : 'gray' }]];
      const links = [[1, 'out', 2, (n.ins[0] || [])[0]]].filter(l => l[3] && n.k !== 'nm_blend'); links.push([2, n.out[0].n, 3, n.k.startsWith('nm_') || n.out[0].t === 'c4' ? 'rgba' : 'value']);
      await load(nodes, links); const r = await px(); c++; if (r.err) e += JSON.stringify(s) + ' ' + r.err.slice(0, 160) + '; '; }
    ok(!e, `${n.k}: ${c} variants compile ${e}`);
  }
  /* 2. feedback: same frame alone or after the others */
  await p.evaluate(() => document.getElementById('preset').onchange({ target: { value: 'feedbackWisps' } }));
  await p.evaluate(() => { const c = document.getElementById('cell'); c.value = '64'; c.dispatchEvent(new Event('change')); });
  const A = await px(); await p.evaluate(() => { const f = document.getElementById('frame'); f.value = 17; f.dispatchEvent(new Event('input')); }); await p.evaluate(() => { const c = document.getElementById('cell'); c.value = '128'; c.dispatchEvent(new Event('change')); }); await px(); await p.evaluate(() => { const c = document.getElementById('cell'); c.value = '64'; c.dispatchEvent(new Event('change')); });
  const B = await px(); let mx = 0; for (let i = 0; i < A.d.length; i++) mx = Math.max(mx, Math.abs(A.d[i] - B.d[i])); ok(A.s > 0 && mx <= 2, 'feedback: same sheet whatever the starting frame (max difference ' + mx + ')');
  /* 3. Custom Code */
  const code = async c => { await load([[2, 'cc_code', { code: c }], [3, 'output', { alphaMode: 'gray' }]], [[2, 'out', 3, 'value']]); return px(); };
  const g1 = await code('return UV.x;'), g2 = await code('float3 a = float3(UV, 0);\nreturn saturate(lerp(a.x, 1, frac(Time)));'); ok(!g1.err && g1.s > 0 && !g2.err && g2.s > g1.s, 'HLSL formula runs');
  for (const [c, w] of [['return foo(UV);', 'unknown function'], ['float a = 1;', 'no return'], ['while(true){} return 1;', 'while refused'], ['if (UV.x > 1) { return 1;', 'open brace']]) { const r = await code(c); const m = await p.evaluate(c => { return AF.app.DEFS.cc_code.params[0].check({ code: c, ret: AF.app.DEFS.cc_code.params.find(q => q.k === 'ret').def }); }, c); ok(!r.err && !!m, `error told, nothing breaks: ${w} (${String(m).slice(0, 80)})`); }
  /* 4. normal map untouched: a flat height gives exactly (128,128,255) */
  await load([[1, 'constant', { value: 0.5 }], [2, 'nm_from', {}], [3, 'output', { alphaMode: 'normal' }]], [[1, 'out', 2, 'x'], [2, 'out', 3, 'rgba']]); const N = await px(); ok(!N.err && Math.abs(N.d[0] - 128) <= 1 && Math.abs(N.d[1] - 128) <= 1 && N.d[2] >= 254, 'flat height = flat normal ' + (N.err || N.d.slice(0, 4)));
  /* 5. nodes that jumped at the end of the loop: the last step is no bigger than the others */
  for (const [t, q] of [['vg_beam', { speed: 1, det: 3 }], ['vg_beam', { speed: -5, det: 4 }], ['vg_magic', { spin: 1 }], ['vg_magic', { spin: -1, star: 5, glyphs: 7 }]]) {
    await load([[2, t, q], [3, 'output', { alphaMode: 'gray' }]], [[2, 'out', 3, 'value']], { cols: 8, rows: 8 });
    const M = await px(), fr = f => { const o = []; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) o.push(M.d[(((f >> 3) * 64 + y) * 512 + (f % 8) * 64 + x) * 4]); return o; }, F = [...Array(64).keys()].map(fr), df = (a, c) => a.reduce((s, v, i) => s + Math.abs(v - c[i]), 0), st = F.map((f, i) => df(f, F[(i + 1) % 64])), av = st.reduce((a, c) => a + c) / 64;
    ok(!M.err && M.s > 0 && st[63] < 1.5 * av, `${t} ${JSON.stringify(q)} loops: last step ${st[63]}, average ${Math.round(av)}`); }
  console.log(bad ? bad + ' failed' : 'all good'); await b.close(); process.exit(bad ? 1 : 0);
})();
