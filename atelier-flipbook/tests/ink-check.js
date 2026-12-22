/* v117 ink nodes, serve atelier-flipbook on :8765 then: node tests/ink-check.js [opts | loops | presets]   (nothing = all, about 2 min on a processor)
 * opts: every option of every ink node compiles and draws something ; loops: what flows forever loops, what appears once ends empty, Seed gives another image, angles follow the axes
 * presets: VFX Check finds nothing to fix in the ink examples, black ink gets a paper background and light images keep the dark one */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1500, height: 900 } }); let bad = 0; const part = process.argv[2];
  const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
  p.on('pageerror', e => ok(false, 'page error ' + e.message)); p.on('console', m => { if (/GL_INVALID|does not compile/.test(m.text())) ok(false, m.text().slice(0, 300)); });
  await p.addInitScript(() => { localStorage.setItem('atelier-flipbook-tour-v1', '1'); localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); });
  await p.goto(process.env.URL || 'http://127.0.0.1:8765/index.html'); await p.click('.start [data-go=flip]'); await p.waitForTimeout(700);
  /* one ink node -> a gray sheet of 64 px cells ; returns the sum of every cell, the center of mass of the sheet's cells, and the steps between frames */
  const run = (type, q, o) => p.evaluate(async ([type, q, o]) => { o = Object.assign({ cols: 4, rows: 2, mode: 'oneshot' }, o); const src = AF.app.DEFS[type].inputs.length && (type === 'ik_bleed' || q.form === 'in');
    AF.texturePresets.__t = () => ({ name: 't', output: 'flipbook', cols: o.cols, rows: o.rows, cell: 64, mode: o.mode, fps: 24, quality: 1, nodes: [{ id: 1, type: 'shape', x: 0, y: 0, p: { shape: 'circle', size: 0.2 } }, { id: 2, type, x: 260, y: 0, p: q }, { id: 3, type: 'output', x: 520, y: 0, p: { alphaMode: 'gray', edge: 0 } }], links: (src ? [{ from: 1, fo: 'out', to: 2, ti: 'x' }] : []).concat([{ from: 2, fo: o.fo || 'out', to: 3, ti: 'value' }]) });
    document.getElementById('preset').onchange({ target: { value: 'tex:__t' } }); delete AF.texturePresets.__t;
    try { __atelier.flushSheet(); const r = await __atelier.sheetPNG(), im = await createImageBitmap(r instanceof Blob ? r : new Blob([r])), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, F = [], n = o.cols * o.rows;
      for (let f = 0; f < n; f++) { const a = []; for (let y = 0; y < 64; y++) for (let i = 0; i < 64; i++) a.push(d[((Math.floor(f / o.cols) * 64 + y) * c.width + (f % o.cols) * 64 + i) * 4]); F.push(a); }
      const sum = F.map(a => a.reduce((s, v) => s + v, 0)), step = F.map((a, i) => a.reduce((s, v, k) => s + Math.abs(v - F[(i + 1) % n][k]), 0));
      const com = F.map((a, i) => { let X = 0, Y = 0; a.forEach((v, k) => { X += v * (k % 64 - 31.5); Y -= v * (Math.floor(k / 64) - 31.5); }); return [X / (sum[i] || 1), Y / (sum[i] || 1)]; }); return { sum, step, com, first: F[0] }; } catch (e) { return { err: e.message.slice(0, 300) }; } }, [type, q, o || {}]);
  if (!part || part === 'opts') {
    const list = await p.evaluate(() => Object.keys(AF.app.DEFS).filter(k => /^ik_/.test(k)).map(k => ({ k, out: AF.app.DEFS[k].outputs.map(o => o.n), guide: !!AF.nodeGuide[k], pr: AF.app.DEFS[k].params.map(q => ({ k: q.k, t: q.t, o: (q.opts || []).map(x => x[0]), def: q.def, min: q.min, max: q.max, tip: (q.tip || '').length })) })));
    ok(list.length === 4, 'four ink nodes: ' + list.map(l => l.k).join(' '));
    for (const n of list) { ok(n.guide && n.pr.every(q => q.t === 'group' || q.tip > 10), n.k + ': every field has a tip, the guide has a page');
      const sets = [{}]; n.pr.forEach(q => { q.o.forEach(v => sets.push({ [q.k]: v })); if (q.t === 'range') sets.push({ [q.k]: q.min }, { [q.k]: q.max }); }); let e = [], c = 0;
      for (const s of sets) { const r = await run(n.k, s); c++; if (r.err) e.push(JSON.stringify(s) + ' ' + r.err); else if (!r.sum.some(v => v > 0)) e.push(JSON.stringify(s) + ' is empty'); }
      ok(!e.length, `${n.k}: ${c} settings draw ${e.join(' ; ')}`);
      for (const fo of n.out) { const r = await run(n.k, n.k === 'ik_smoke' ? {} : {}, { fo }); ok(!r.err && r.sum.some(v => v > 0), `${n.k}: output ${fo} ${r.err || ''}`); } }
  }
  if (!part || part === 'loops') {
    for (const form of ['dash', 'burst', 'ring', 'in']) { const r = await run('ik_smoke', { form, play: 'flow' }, { mode: 'loop', cols: 8, rows: 8 }), av = r.step.reduce((a, c) => a + c) / 64; ok(av > 0 && r.step[63] < 1.5 * av, `Ink Smoke ${form} flows and loops: last step ${r.step[63]}, average ${Math.round(av)}`);
      const o = await run('ik_smoke', { form, play: 'once' }, { cols: 8, rows: 4 }), m = Math.max(...o.sum); ok(o.sum[31] < m * 0.02 && o.sum[0] > 0, `Ink Smoke ${form} appears and dissolves: first ${o.sum[0]}, most ${m}, last ${o.sum[31]}`); }
    for (const t of ['ik_smoke', 'ik_splat', 'ik_brush']) { const x = await run(t, { seed: 1 }), y = await run(t, { seed: 2 }); ok(JSON.stringify(x.first) !== JSON.stringify(y.first) || x.sum[3] !== y.sum[3], t + ': another Seed, another image'); }
    /* the head of the dash is on the side of the angle ; positions: X right, Y up */
    for (const [a, i, s] of [[0, 0, 1], [90, 1, 1], [180, 0, -1], [-90, 1, -1]]) { const r = await run('ik_smoke', { play: 'flow', angle: a, curl: 0 }, { mode: 'loop' }); ok(r.com[0][i] * s > 2, `dash at ${a}°: center of the ink ${r.com[0].map(v => v.toFixed(1))}`); const w = await run('ik_splat', { damt: 1, angle: a, size: 0.05 }); ok(w.com[0][i] * s > 1, `throw at ${a}°: ${w.com[0].map(v => v.toFixed(1))}`); }
    for (const t of ['ik_smoke', 'ik_splat', 'ik_brush']) { const r = await run(t, { offX: 0.2, offY: 0.2, grow: 'static', play: 'flow', curl: 0 }), z = await run(t, { grow: 'static', play: 'flow', curl: 0 }); ok(r.com[0][0] > z.com[0][0] + 2 && r.com[0][1] > z.com[0][1] + 2, t + ': Position X goes right, Position Y goes up'); }
    const st = await run('ik_brush', {}), br = await run('ik_brush', { bend: 150 }); ok(br.com[0][1] > -20 && st.sum[0] > 0, 'Brush Stroke bends and stays in the frame');
  }
  if (!part || part === 'presets') {
    const keys = await p.evaluate(() => [...Object.keys(AF.flipbookPresets).filter(k => /^ink/.test(k)), ...Object.keys(AF.texturePresets).filter(k => /^ink/.test(k)).map(k => 'tex:' + k)]); ok(keys.length === 15, keys.length + ' ink examples (13 new)');
    for (const k of keys) { const r = await p.evaluate(async k => { const l = await AF.v111.checkPreset(k); return JSON.stringify(l && l.list ? l.list.map(i => i.t) : l); }, k); ok(r === '[]' || r === undefined, `VFX Check ${k}: ${r}`); }
    const px = k => p.evaluate(async k => { document.getElementById('preset').onchange({ target: { value: k } }); __atelier.flushSheet(); await new Promise(r => setTimeout(r, 600)); const c = document.getElementById('pv'); return [...c.getContext('2d').getImageData(1, 1, 1, 1).data]; }, k);
    /* v121: the exported color is as dark on the transparent edge as in the core, or a pale rim shows on a dark background */
    const rim = k => p.evaluate(async k => { document.getElementById('preset').onchange({ target: { value: k } }); __atelier.flushSheet(); const b = await createImageBitmap(new Blob([await __atelier.sheetPNG()], { type: 'image/png' }), { premultiplyAlpha: 'none' }), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, b.width, b.height).data; let edge = 0, core = 0; for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]); if (d[i + 3] > 250) core = Math.max(core, m); else if (d[i + 3] > 60) edge = Math.max(edge, m); } return [edge, core]; }, k);
    for (const k of ['inkDash', 'inkWispAtlas']) { const [e, c] = await rim(k); ok(e <= c + 4, `${k}: edge ${e}, core ${c}, no pale rim`); }
    const i = await px('inkTrail'), f = await px('flame'); ok(i[0] > 180, 'black ink is shown on paper ' + i); ok(f[0] < 80, 'a flame keeps the dark checker ' + f);
  }
  console.log(bad ? bad + ' failed' : 'all good'); await b.close(); process.exit(bad ? 1 : 0);
})();
