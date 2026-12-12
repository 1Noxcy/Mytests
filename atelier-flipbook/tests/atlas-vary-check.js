/* VFX All-in-One · random atlas per-setting variation check (v93). Serve atelier-flipbook on :8765, then node tests/atlas-vary-check.js. */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1600, height: 950 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(2500);
  await pg.evaluate(() => document.querySelectorAll('.start').forEach(s => s.remove()));
  await pg.selectOption('#cols', '2'); await pg.selectOption('#rows', '2'); await pg.selectOption('#mode', 'vary'); await pg.waitForTimeout(800);
  const nid = await pg.evaluate(() => __atelier.P.nodes.find(n => n.type === "shape").id);
  await pg.click(`[data-id="${nid}"]`); await pg.waitForTimeout(500);
  console.log("vkeys:", (await pg.$$('.vkey')).length);
  await pg.click('.vkey >> nth=0'); await pg.waitForTimeout(400);
  // rotation
  const rows = await pg.$$eval('.row', rs => rs.map(r => (r.querySelector('label.scrub') || {}).textContent));
  const ri = rows.findIndex(t => /Rotation/.test(t || "")); console.log("rotation row", ri);
  const rowEl = (await pg.$$('.row'))[ri]; await (await rowEl.$('.vkey')).click(); await pg.waitForTimeout(400);
  await pg.selectOption('.vary-ed select >> nth=1', '1'); await pg.waitForTimeout(300);
  console.log("vary:", await pg.evaluate(id => JSON.stringify(__atelier.P.nodes.find(n => n.id === id).vary), nid));
  console.log("previews:", await pg.$$eval('.vprev', e => e.map(x => x.textContent)));
  await pg.waitForTimeout(2500);
  await pg.screenshot({ path: '/tmp/t/vary.png' });
  // persistence round-trip via JSON normalize
  const ok = await pg.evaluate(() => { const s = JSON.stringify(__atelier.P); return /"vary":\{/.test(s); }); console.log("in project json:", ok);
  console.log("errors:", errs.length ? errs : "none"); await b.close();
})();
