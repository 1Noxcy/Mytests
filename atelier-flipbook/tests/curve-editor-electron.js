/* VFX All-in-One · curve editor check in the Electron app (v93). Run: cd desktop && node sync-web.js, then (Linux) xvfb-run node atelier-flipbook/tests/curve-editor-electron.js.
 * Double-click, middle-click, + Key and the Draw tool must each add keys. */
const { _electron } = require('playwright');
(async () => {
  const app = await _electron.launch({ executablePath: require(require('path').resolve(__dirname, '../../desktop') + '/node_modules/electron'), args: [require('path').resolve(__dirname, '../../desktop') + '', '--no-sandbox','--user-data-dir=' + require('os').tmpdir() + '/vfx-ud' + Date.now(),'--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'], cwd: require('path').resolve(__dirname, '../../desktop') + '' });
  const pg = await app.firstWindow(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.waitForTimeout(4000);
  await pg.evaluate(() => document.querySelectorAll('.start').forEach(s => s.remove()));
  const nid = await pg.evaluate(() => __atelier.P.nodes.find(n => n.type === "shape").id);
  await pg.click(`[data-id="${nid}"]`); await pg.waitForTimeout(500);
  await pg.click('.akey >> nth=0'); await pg.waitForTimeout(400);
  await pg.click('.cv-big >> nth=0'); await pg.waitForTimeout(600);
  const st = async () => pg.evaluate(id => JSON.stringify(__atelier.P.nodes.find(n => n.id === id).anim.size.keys), nid);
  const box = await (await pg.$('.cve canvas')).boundingBox();
  await pg.mouse.dblclick(box.x + box.width * 0.3, box.y + box.height * 0.3); await pg.waitForTimeout(300); console.log("dblclick:", await st());
  await pg.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.6, { button: 'middle' }); await pg.waitForTimeout(300); console.log("middle:", await st());
  await pg.click('.cve-add'); await pg.waitForTimeout(200); console.log("+key:", await st());
  await pg.keyboard.press('d'); await pg.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.5); await pg.mouse.down();
  for (let i = 0; i <= 20; i++) await pg.mouse.move(box.x + box.width * (0.1 + 0.3 * i / 20), box.y + box.height * (0.5 - 0.3 * i / 20));
  await pg.mouse.up(); await pg.waitForTimeout(300); console.log("draw:", (JSON.parse(await st())).length, "keys");
  await pg.screenshot({ path: '' + require('os').tmpdir() + '/curve-editor.png' });
  console.log("errors:", errs.length ? errs : "none"); await app.close();
})();
