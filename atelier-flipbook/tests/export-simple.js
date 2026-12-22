/* v108: the simplified Export (two buttons) in the three tabs. Writes the exports to /tmp/xp and screenshots to /tmp/shots.
   Serve atelier-flipbook on :8765, then node tests/export-simple.js ; then python3 -I tests/basic-material-check.py /tmp/xp/flip-ue_*.zip
   and python3 -I tests/packed-material-check.py /tmp/xp/packed-ue_*.zip */
const { chromium } = require('playwright'), fs = require('fs'); fs.mkdirSync('/tmp/xp', { recursive: true }); fs.mkdirSync('/tmp/shots', { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1500, height: 900 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { try { localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); localStorage.setItem('atelier-flipbook-tour-v1', '1'); } catch (e) {} });
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(2500);
  await pg.click('.start [data-go=flip]').catch(() => {}); await pg.waitForTimeout(1200);
  const grab = async (tag, sel) => {
    await pg.evaluate(() => AF.unreal._last = null);
    await pg.click(sel);
    await pg.waitForFunction(() => AF.unreal._last, null, { timeout: 90000 });
    const l = await pg.evaluate(async () => ({ name: AF.unreal._last.name, files: AF.unreal._last.files, zip: Array.from(new Uint8Array(await AF.unreal._last.blob.arrayBuffer())) }));
    fs.writeFileSync('/tmp/xp/' + tag + '_' + l.name, Buffer.from(l.zip)); console.log(tag, l.name, l.files.join(' '));
    await pg.waitForTimeout(800); await pg.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.remove()));
  };
  // flipbook
  await pg.click('#exportPng'); await pg.waitForTimeout(700);
  await pg.screenshot({ path: '/tmp/shots/xp-flip.png' });
  await pg.evaluate(() => { const s = document.getElementById('exSize'); s.value = '128'; s.dispatchEvent(new Event('change')); });
  await grab('flip-ue', '#exUE');
  await pg.click('#exportPng'); await pg.waitForTimeout(500);
  await pg.evaluate(() => { const s = document.getElementById('exSize'); s.value = '128'; s.dispatchEvent(new Event('change')); });
  await grab('flip-file', '#exFile');
  // texture packed
  await pg.evaluate(() => document.querySelector('.tabs3 [data-tab="image"]').click()); await pg.waitForTimeout(800);
  await pg.evaluate(() => { const s = document.getElementById('preset'); s.value = 'tex:packedMask'; s.dispatchEvent(new Event('change')); }); await pg.waitForTimeout(2500);
  await pg.click('#exportPng'); await pg.waitForTimeout(700);
  await pg.screenshot({ path: '/tmp/shots/xp-tex.png' });
  await pg.evaluate(() => { const s = document.getElementById('exSize'); s.value = '256'; s.dispatchEvent(new Event('change')); });
  await grab('packed-ue', '#exUE');
  // mesh
  await pg.evaluate(() => document.querySelector('.tabs3 [data-tab="mesh"]').click()); await pg.waitForTimeout(2500);
  await pg.click('#exportPng'); await pg.waitForTimeout(700);
  await pg.screenshot({ path: '/tmp/shots/xp-mesh.png' });
  const r = await pg.evaluate(() => [...document.querySelectorAll('.modal .xp-card b')].map(x => x.textContent));
  console.log('mesh cards', r);
  console.log('errors:', errs.length ? errs : 'none'); await b.close();
})();
