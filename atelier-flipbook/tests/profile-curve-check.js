/* VFX All-in-One · Travelling Bulge profile curve (v96): a key added in the curve must lie on the drawn curve. Serve atelier-flipbook on :8765, then node tests/profile-curve-check.js; look at the saved image. */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const pg = await b.newPage({ viewport: { width: 1600, height: 950 } }); const errs=[];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(`http://localhost:${process.argv[2]||8765}/index.html`); await pg.waitForTimeout(3000);
  await pg.evaluate(() => { document.querySelectorAll('.start,.modal').forEach(s => s.remove()); document.querySelector('.tabs3 [data-tab="mesh"]').click(); });
  await pg.waitForTimeout(800);
  await pg.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.remove()); const s = document.getElementById('preset'); s.value = 'mesh:pipeBulge'; s.dispatchEvent(new Event('change')); });
  await pg.waitForTimeout(2500);
  const id = await pg.evaluate(() => __atelier.P.nodes.find(n => n.type === 'mbulge').id);
  await pg.click(`[data-id="${id}"] .nhead, [data-id="${id}"]`, { position: { x: 30, y: 8 } }); await pg.waitForTimeout(800);
  const cv = await pg.$('.agr-pf canvas'); await cv.scrollIntoViewIfNeeded(); const bx = await cv.boundingBox();
  console.log('before', await pg.evaluate(id => JSON.stringify(__atelier.P.nodes.find(n => n.id === id).p.prof), id));
  // add a key at x≈0.25 high
  await pg.mouse.dblclick(bx.x + 30 + (bx.width - 40) * (0.04 + 0.25) / 1.08, bx.y + 8 + (bx.height - 24) * 0.1); await pg.waitForTimeout(500);
  console.log('after', await pg.evaluate(id => JSON.stringify(__atelier.P.nodes.find(n => n.id === id).p.prof), id));
  await cv.screenshot({ path: require('os').tmpdir() + '/bulge' + (process.argv[2] || 8765) + '.png' });
  console.log(errs); await b.close();
})();
