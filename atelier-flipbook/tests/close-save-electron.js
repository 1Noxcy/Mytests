/* VFX All-in-One · v104: unsaved-work prompt on close + Ctrl+S to the same file, in the Electron app.
 * Run: cd desktop && node sync-web.js, then (Linux) xvfb-run node atelier-flipbook/tests/close-save-electron.js */
const { _electron } = require('playwright'); const path = require('path'), fs = require('fs'), os = require('os');
(async () => {
  const D = path.resolve(__dirname, '../../desktop'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vfx-close-'));
  const app = await _electron.launch({ executablePath: require(D + '/node_modules/electron'), args: [D, '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--user-data-dir=' + path.join(tmp, 'ud')] });
  const pg = await app.firstWindow(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const out = [], ok = (c, s) => out.push((c ? 'PASS ' : 'FAIL ') + s);
  await pg.waitForTimeout(4000); await pg.click('.start [data-go=flip]').catch(() => {}); await pg.waitForTimeout(1200);
  // clean project: closing would not ask. Make an edit first.
  await pg.evaluate(() => { AF.app.beginEdit(); AF.app.P.nodes[0].x += 40; AF.app.structChanged(); });
  ok(await pg.evaluate(() => document.getElementById('saveProj').classList.contains('dirty')), 'edit marks the project unsaved');
  // Save to a known path through the desktop bridge (Ctrl+S path, no dialog)
  const file = path.join(tmp, 'proj.json');
  const r = await pg.evaluate(f => window.vfxDesktop.saveProject({ filename: 'proj.json', text: JSON.stringify(AF.app.P), path: f }), file);
  ok(r && r.path === file && fs.existsSync(file) && JSON.parse(fs.readFileSync(file, 'utf8')).nodes, 'saveProject with a path writes the file without a dialog');
  // close request while dirty -> the page asks, the window stays
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await pg.waitForTimeout(800);
  ok(await pg.evaluate(() => !!document.querySelector('.modal [data-a="save"]')), 'closing with unsaved work shows Save / Don\'t save / Cancel');
  await pg.click('.modal [data-a="cancel"]'); await pg.waitForTimeout(500);
  ok((await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === 1, 'Cancel keeps the window open');
  // second close -> Don't save -> the window closes
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await pg.waitForTimeout(800);
  const closed = new Promise(res => app.on('close', () => res(true)));
  await pg.click('.modal [data-a="no"]').catch(() => {});
  ok(await Promise.race([closed, new Promise(res => setTimeout(() => res(false), 5000))]), "Don't save closes the app");
  console.log(out.join('\n')); console.log('errors:', errs.length ? errs : 'none');
  try { await app.close(); } catch (e) {}
})();
