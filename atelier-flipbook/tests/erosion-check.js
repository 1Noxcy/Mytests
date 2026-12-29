/* v143: Erosion Map node, Erosion of the Texture Output and the material that erodes. Serve atelier-flipbook on :8765, then node tests/erosion-check.js
 * and python3 -I tests/basic-material-check.py on each /tmp/xp/erosion_*.zip */
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1400, height: 850 } }); let bad = 0;
  const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
  p.on('pageerror', e => ok(false, 'page error ' + e.message)); p.on('console', m => { if (m.type() === 'error' || /lean shader refused/.test(m.text())) ok(false, 'console ' + m.text().slice(0, 300)); });
  await p.addInitScript(() => { localStorage.setItem('atelier-flipbook-tour-v1', '1'); localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); });
  await p.goto(process.env.URL || 'http://127.0.0.1:8765/index.html'); await p.click('.start [data-go=tex]'); await p.waitForTimeout(700);
  const load = (q, more, shape) => p.evaluate(([q, more, shape]) => { const nodes = [{ id: 1, type: 'er_map', x: 300, y: 0, p: q }, { id: 2, type: 'output', x: 600, y: 0, p: { alphaMode: 'gray', edge: 0 } }], links = [{ from: 1, fo: 'out', to: 2, ti: 'value' }];
    if (shape) { nodes.push({ id: 3, type: 'shape', x: 0, y: 0, p: { shape: 'circle', size: 0.35, soft: 0.02, inner: 0.5 } }); links.push({ from: 3, fo: 'out', to: 1, ti: 'shape' }); }
    AF.texturePresets.__t = () => Object.assign({ name: 'T', output: 'image', cell: 128, quality: 1, nodes, links }, more || {}); document.getElementById('preset').onchange({ target: { value: 'tex:__t' } }); }, [q, more, shape]);
  const px = () => p.evaluate(async () => { let r; try { __atelier.flushSheet(); r = await __atelier.sheetPNG(); } catch (e) { return { err: e.message }; } const im = await createImageBitmap(r instanceof Blob ? r : new Blob([r]), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, a = []; for (let i = 0; i < d.length; i += 4) a.push(d[i]); return { a, w: c.width }; });
  const part = (a, e) => a.filter(v => (v / 255 - 0.15) / 0.85 < e).length / a.length;

  /* even speed: an erosion of e removes e of the picture. Only true if the shader and the JavaScript table make the same sums */
  for (const [n, q] of Object.entries({ liquid: {}, sharp: { round: 0.1, vr: 1, seed: 7 }, threads: { stretch: 5, holes: 5 }, drips: { stretch: 5, flow: '1', seed: 3 }, foam: { fine: 0.6 }, 'one hole': { holes: 1, warp: 0 }, strongWobble: { warp: 0.4, wsize: 5 }, smoke: { kind: '1' }, shards: { kind: '2', holes: 8 }, fromLeft: { from: '1' }, center: { from: '5', fromw: 0.8 }, border: { from: '6' } })) {
    await load(q); const r = await px(); if (r.err) { ok(false, n + ' ' + r.err.slice(0, 200)); continue; } const v = [0.2, 0.4, 0.6, 0.8].map(e => part(r.a, e)), w = Math.max(...v.map((x, i) => Math.abs(x - 0.2 * (i + 1))));
    ok(w < 0.025, `${n}: ${v.map(x => (x * 100).toFixed(0) + ' %').join(', ')} removed at 20, 40, 60, 80 %`);
    if (!q.from) { let s = 0, m = 0; const { a, w: W } = r; for (let i = 0; i < W; i++) { s += Math.abs(a[i * W] - a[i * W + W - 1]) + Math.abs(a[i] - a[(W - 1) * W + i]); m += Math.abs(a[i * W + 40] - a[i * W + 41]) + Math.abs(a[40 * W + i] - a[41 * W + i]) + Math.abs(a[i * W + 90] - a[i * W + 91]) + Math.abs(a[90 * W + i] - a[91 * W + i]); } ok(s < m + W, `${n}: seamless (${(s / W / 2).toFixed(1)} on the border, ${(m / W / 4).toFixed(1)} inside)`); }
  }
  for (const f of ['2', '3', '4']) { await load({ from: f }); const r = await px(); ok(!r.err, 'side ' + f + ' compiles ' + (r.err || '')); }
  await load({ from: '1', fromw: 1 }); { const { a, w } = await px(), m = x => { let s = 0; for (let y = 0; y < w; y++) s += a[y * w + x]; return s / w; }; ok(m(5) < m(60) && m(60) < m(120), 'Left: the left goes first'); }
  await load({ from: '3', fromw: 1 }); { const { a, w } = await px(), m = y => { let s = 0; for (let x = 0; x < w; x++) s += a[y * w + x]; return s / w; }; ok(m(120) < m(5), 'Bottom: the bottom goes first'); }
  await load({ even: false }); { const r = await px(); ok(!r.err && Math.max(...r.a) > 240 && Math.min(...r.a) < 60, 'Even speed off: whole range ' + (r.err || Math.min(...r.a) + ' to ' + Math.max(...r.a))); }
  await load({}, {}, true); { const { a, w } = await px(); ok(a[0] === 0 && a[w * w / 2 + w / 2] > 30, 'Shape: black outside, filled inside'); }

  /* preview: eaten on screen, the texture does not change ; switched off, the picture is back */
  const view = async (o) => { await p.evaluate(o => Object.assign(AF.app.P, o), o); await p.waitForTimeout(250); return p.evaluate(() => { const c = document.getElementById('pv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 90) n++; return n / (d.length / 4); }); };
  await load({}); const A = await px(), e = []; for (const a of [0, 0.5, 1]) e.push(await view({ pve: 'hand', pva: a })); ok(e[0] > 0.97 && e[1] < 0.8 && e[1] > 0.4 && e[2] < 0.03, 'preview at 0, 0.5, 1: ' + e.map(x => (x * 100).toFixed(0) + ' %').join(', ')); const B = await px(); ok(A.a.every((v, i) => v === B.a[i]), 'the exported texture is the same');
  await view({ pve: 'play' }); const k = await p.evaluate(async () => { const s = new Set(); for (let i = 0; i < 6; i++) { s.add(AF.erosion.amount().toFixed(2)); await new Promise(r => setTimeout(r, 200)); } return [...s]; }); ok(k.length > 3, 'plays in a loop: ' + k.join(' ')); ok(await p.evaluate(() => !document.getElementById('play').hidden || AF.app.P.pve === 'play'), 'play button');
  const cl = await p.evaluate(() => { const d = { pve: 'x', pva: 'a', pvs: null, pvw: 99, pvc: '__proto__x' }; AF.erosion.clean(d); return d; }); ok(cl.pve === 'off' && cl.pva === 0.4 && cl.pvs === 0.04 && cl.pvw === 1 && cl.pvc === 'water', 'wrong values in a file are cleaned');

  /* settings on the Texture Output */
  await p.keyboard.press('f'); await p.waitForTimeout(200); await p.click(`.node[data-id="${await p.evaluate(() => AF.app.outputNode().id)}"] .nhead .t`); await p.waitForTimeout(400);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#props label')].map(x => x.textContent.trim())); ok(['Erosion', 'Softness', 'Edge width', 'Colors'].every(x => rows.includes(x)), 'settings in the panel of the Texture Output');
  await p.screenshot({ path: '/tmp/w/panel.png' }).catch(() => {});

  /* material, with and without Scroll */
  fs.mkdirSync('/tmp/xp', { recursive: true });
  for (const [n, o] of Object.entries({ still: { pve: 'play', pvx: 0, pvy: 0 }, flows: { pve: 'hand', pvx: 0.2, pvy: 0 }, off: { pve: 'off', pvx: 0 } })) {
    const z = await p.evaluate(async o => { Object.assign(AF.app.P, o); AF.unreal._last = null; document.getElementById('exportPng').click(); await new Promise(r => setTimeout(r, 500)); const s = document.getElementById('exSize'); s.value = '256'; s.dispatchEvent(new Event('change')); document.getElementById('exUE').click(); while (!AF.unreal._last) await new Promise(r => setTimeout(r, 50)); const u = new Uint8Array(await AF.unreal._last.blob.arrayBuffer()); document.querySelectorAll('.modal').forEach(m => m.remove()); return { d: Array.from(u), t: new TextDecoder('latin1').decode(u), f: AF.unreal._last.files }; }, o);
    fs.writeFileSync(`/tmp/xp/erosion_${n}.zip`, Buffer.from(z.d)); ok(/ErosionSoftness/.test(z.t) === (n !== 'off') && /ExpressionPanner/.test(z.t) === (n === 'flows'), `export ${n}: ${z.f.join(' ')}`); await p.waitForTimeout(300);
  }
  await b.close(); console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
