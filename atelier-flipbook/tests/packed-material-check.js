/* v107: Texture tab, example "Packed VFX mask (RGBA)": Export dialog with the UE Packed profile and the import sheet,
   then writes the .zip to OUT (default /tmp/packed-test). tests/packed-material-check.py runs its _import_unreal.py
   against a fake "unreal" module and checks the material graph (nodes, wires, no crossing order, pins).
   Serve atelier-flipbook on :8765, then node tests/packed-material-check.js [texturePresetKey] */
const { chromium } = require('playwright'), fs = require('fs');
const OUT = process.env.OUT || '/tmp/packed-test'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { try { localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); } catch (e) {} });
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(2500);
  await pg.click('.start [data-go=flip]').catch(() => {}); await pg.waitForTimeout(300);
  await pg.evaluate(() => document.querySelector('.tabs3 [data-tab="image"]').click()); await pg.waitForTimeout(800);
  const key = process.argv[2] || 'packedMask';
  await pg.evaluate(k => { const s = document.getElementById('preset'); s.value = 'tex:' + k; s.dispatchEvent(new Event('change')); }, key); await pg.waitForTimeout(2500);
  const info = await pg.evaluate(() => { const i = AF.pack.info(); return { packed: i.packed, channels: i.channels, roles: i.roles }; });
  console.log('channels:', info.channels.map(c => `${c.channel}=${c.name}->${c.role}`).join(' '));
  await pg.click('#exportPng'); await pg.waitForTimeout(800);
  await pg.evaluate(() => { const s = document.getElementById('fxuProf'); s.value = 'ue-packed'; s.dispatchEvent(new Event('change')); });
  await pg.evaluate(() => { const c = document.querySelector('[data-x="__sheet"]'); if (!c.checked) c.click(); });
  const sz = await pg.evaluate(() => { const s = document.querySelector('.modal select'); return s && s.value; });
  await pg.click('#exGo');
  await pg.waitForFunction(() => AF.unreal._last, null, { timeout: 60000 });
  const last = await pg.evaluate(async () => ({ name: AF.unreal._last.name, files: AF.unreal._last.files, zip: Array.from(new Uint8Array(await AF.unreal._last.blob.arrayBuffer())) }));
  fs.writeFileSync(`${OUT}/${last.name}`, Buffer.from(last.zip));
  console.log('export:', last.name, last.files.join(' '), 'size', sz);
  console.log('errors:', errs.length ? errs : 'none'); await b.close();
})();
