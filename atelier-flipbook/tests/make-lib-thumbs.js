/* VFX All-in-One · renders the Library preview of every example (v94). Serve atelier-flipbook on :8765, then
 *   node tests/make-lib-thumbs.js flipbook,image,mesh   (KEYS=a,b to redo some, EXTRA=15000 for the fluid examples, MESHFRAME=0.3 to show an animated mesh mid-way)
 *   python3 tests/pack-lib-thumbs.py <out dir> lib-thumbs.js */
const { chromium } = require('playwright');
const OUT = process.env.OUT || require('os').tmpdir() + '/lib-thumbs'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const pg = await b.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { try { localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); } catch (e) {} });   // v104: no Flipbook/Texture graph question
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(3000);
  await pg.evaluate(() => document.querySelectorAll('.start').forEach(s => s.remove()));
  const only = process.argv[2] ? process.argv[2].split(',') : ['flipbook','image','mesh'];
  const res = {};
  for (const tab of only) {
    await pg.evaluate(t => { document.querySelectorAll('.modal').forEach(m => m.remove()); document.querySelector(`.tabs3 [data-tab="${t}"]`).click(); }, tab); await pg.waitForTimeout(800);
    await pg.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.remove()));
    const keys = await pg.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value).filter(v => v && !v.startsWith('my:')));
    const lim = +process.argv[3] || keys.length;
    for (const k of keys.slice(0, lim).filter(k => !process.env.KEYS || process.env.KEYS.split(',').includes(k))) {
      const t0 = Date.now();
      await pg.evaluate(k => { const s = document.getElementById('preset'); s.value = k; s.dispatchEvent(new Event('change')); document.querySelectorAll('.modal').forEach(m => m.remove()); }, k);
      if (tab !== 'mesh') {
        await pg.waitForTimeout(150);
        await pg.evaluate(() => { const P = __atelier.P; if (P.cell > 256) { const c = document.getElementById('cell'); c.value = "256"; c.dispatchEvent(new Event('change')); } });
        await pg.waitForFunction(() => { const P = __atelier.P; return __atelier.cellStatus() >= (P.output === 'image' ? 1 : P.cols * P.rows); }, null, { timeout: 60000 }).catch(() => console.log('timeout', k));
        await pg.waitForTimeout(+process.env.EXTRA || 0);
        if (tab === 'flipbook') await pg.evaluate(() => { const f = document.getElementById('frame'); f.value = Math.floor(+f.max * 0.4); f.dispatchEvent(new Event('input')); });
        await pg.waitForTimeout(500);
        const du = await pg.evaluate(() => document.getElementById('pv').toDataURL('image/png')); require('fs').writeFileSync(`${OUT}/${k.replace(/[^a-z0-9_-]/gi,'_')}.png`, Buffer.from(du.split(',')[1], 'base64'));
      } else {
        await pg.waitForTimeout(2500);
        if (process.env.MESHFRAME) { await pg.evaluate(fr => { const f = document.getElementById('frame'); f.value = Math.floor(+f.max * fr); f.dispatchEvent(new Event('input')); }, +process.env.MESHFRAME); await pg.waitForTimeout(1200); }   // animated meshes (v97: debris bursts mid-flight)
        await pg.evaluate(() => { const v = document.getElementById('meshViewport'); v.querySelectorAll('*').forEach(e => { if (e.tagName !== 'CANVAS' && !e.querySelector('canvas')) e.style.visibility = 'hidden'; }); });
        await (await pg.$('#meshViewport')).screenshot({ path: `${OUT}/${k.replace(/[^a-z0-9_-]/gi,'_')}.png` });
      }
      res[k] = k.replace(/[^a-z0-9_-]/gi,'_') + '.png';
      console.log(tab, k, Date.now() - t0, 'ms');
    }
  }
  require('fs').writeFileSync(OUT + '/index-'+only.join('_')+'.json', JSON.stringify(res));
  console.log('errors', errs.slice(0,5)); await b.close();
})();
