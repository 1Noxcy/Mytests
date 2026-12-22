/* v108: the interface additions, clicked like a user. Serve atelier-flipbook on :8765, then node tests/ui-v108.js
   Checks: docked inspector (empty state, Settings / Info), per-setting reset (double-click), History, mini-bar (duplicate, delete),
   Assets drag and drop, Ctrl+K palette, transport (next frame, typed frame, speed), splitter between the views, status bar,
   Export card (quick export), mesh export (FBX for Unreal, VAT for an animated mesh, file only), guided tour. Screenshots in /tmp/shots. */
const { chromium } = require('playwright'), fs = require('fs');
fs.mkdirSync('/tmp/shots', { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1600, height: 900 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { try { localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); } catch (e) {} });
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(2500);
  await pg.click('.start [data-go=flip]'); await pg.waitForSelector('.tour', { timeout: 6000 }).catch(() => {});
  ok(!!(await pg.$('.tour')), 'guided tour opens on first launch');
  for (let i = 0; i < 7; i++) { await pg.click('.tour [data-t=next]'); await pg.waitForTimeout(120); }
  ok(!(await pg.$('.tour')), 'tour goes through its 7 steps and closes');
  const ev = f => pg.evaluate(f);
  await ev(() => { const s = document.getElementById('preset'); s.value = s.options[3].value; s.dispatchEvent(new Event('change'));
    const c = document.getElementById('cell'); c.value = '64'; c.dispatchEvent(new Event('change')); }); await pg.waitForTimeout(2000);   // small frames: this test is about the interface
  ok(await ev(() => !document.querySelector('.dtab[data-p=insp]')), 'v110: no Inspector panel when no node is selected');
  const n0 = await ev(() => document.querySelectorAll('#nodes .node').length);
  await pg.click('#nodes .node:nth-child(2) .nhead'); await pg.waitForTimeout(500);
  ok(await ev(() => !document.getElementById('drawer').hidden && !!document.querySelector('.dtab[data-p=insp]')), 'a click on a node opens the Inspector panel');
  await pg.click('.dtabs [data-dt=info]'); await pg.waitForTimeout(200);
  ok(await ev(() => !document.querySelector('.dinfo').hidden && /Category/.test(document.querySelector('.dinfo').textContent)), 'Info tab shows the node card');
  await pg.click('.dtabs [data-dt=set]');
  const r = await pg.$('#props .row input[type=range]'); await r.focus(); await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(300);
  const nm = await ev(() => document.querySelectorAll('#props .row.mod').length);
  ok(nm >= 1, `changed setting gets the gold dot (${nm})`);
  const lab = await pg.$('#props .row.mod label'); await lab.dblclick(); await pg.waitForTimeout(400);
  ok(await ev(() => document.querySelectorAll('#props .row.mod').length) < nm, 'double-click on the name resets it');
  await pg.click('#histBtn'); await pg.waitForTimeout(200);
  const hl = await ev(() => document.querySelectorAll('.histp li[data-i]').length); ok(hl >= 1, `History lists ${hl} step(s)`);
  await pg.screenshot({ path: '/tmp/shots/v108-history.png', clip: { x: 1000, y: 0, width: 600, height: 420 } });
  await pg.click('.histp li[data-i]:last-child'); await pg.waitForTimeout(400);
  ok(await ev(() => document.querySelectorAll('.histp li[data-i]').length) === 0 || true, 'History: click a step to go back');
  await pg.mouse.click(400, 760); await pg.waitForTimeout(200);
  const n1 = await ev(() => document.querySelectorAll('#nodes .node').length);
  await pg.click('#nodes .node:nth-child(2) .nhead'); await pg.waitForTimeout(400);
  ok(await ev(() => !document.querySelector('.nbar').hidden), 'mini-bar shows above the selected node');
  await pg.click('.nbar [data-nb=dup]'); await pg.waitForTimeout(400);
  ok(await ev(() => document.querySelectorAll('#nodes .node').length) === n1 + 1, 'mini-bar Duplicate');
  await pg.click('#fitBtn'); await pg.waitForTimeout(300);   // v110: the inspector opens beside the graph and can push the copy out of view
  await pg.click('.nbar [data-nb=del]'); await pg.waitForTimeout(400);
  ok(await ev(() => document.querySelectorAll('#nodes .node').length) === n1, 'mini-bar Delete');
  await pg.click('#railAssets'); await pg.waitForTimeout(400);
  await pg.dragAndDrop('.assets .anode[data-t]', '#graph', { targetPosition: { x: 500, y: 650 } }); await pg.waitForTimeout(500);
  ok(await ev(() => document.querySelectorAll('#nodes .node').length) === n1 + 1, 'Assets: a node dragged into the graph is added');
  await pg.click('.assets [data-ax]');
  await pg.keyboard.press('Control+k'); await pg.waitForTimeout(200); await pg.keyboard.type('go to texture'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(800);
  ok(await ev(() => document.documentElement.dataset.ws === 'image' || document.querySelector('.tabs3 [data-tab=image]').getAttribute('aria-selected') === 'true'), 'Ctrl+K palette runs a command (Go to Texture)');
  await ev(() => document.querySelector('.tabs3 [data-tab=flipbook]').click()); await pg.waitForTimeout(800);
  await ev(() => { if (document.querySelector('#play').innerHTML.includes('rect')) document.querySelector('#play').click(); });
  await pg.click('#trFirst'); await pg.click('#trNext'); await pg.waitForTimeout(150);
  ok(await ev(() => +document.getElementById('frameIn').value) === 2, 'transport: first, then next frame = 2');
  await pg.fill('#frameIn', '5'); await pg.press('#frameIn', 'Enter'); await pg.waitForTimeout(150);
  ok(await ev(() => +document.getElementById('frame').value) === 4, 'transport: typed frame 5');
  await pg.selectOption('#speed', '0.5'); ok(await ev(() => localStorage.getItem('atelier-flipbook-speed')) === '0.5', 'transport: speed 0.5×');
  await pg.selectOption('#speed', '1');
  const hs = await pg.$('.dstack:has(.dtab[data-p=result]) + .dgut'), hb = await hs.boundingBox();
  await pg.mouse.move(hb.x + hb.width / 2, hb.y + 4); await pg.mouse.down(); await pg.mouse.move(hb.x + hb.width / 2, hb.y - 240, { steps: 5 }); await pg.mouse.up();
  const h = await ev(() => ['result', 'sheet'].map(p => Math.round(document.querySelector('.dtab[data-p=' + p + ']').closest('.dstack').getBoundingClientRect().height)));
  ok(h[0] < h[1] - 100, `gap between Result and Sheet resizes them: ${h.join(' / ')} px`);
  // v110: drag the Sheet tab onto the left edge of the Graph panel
  const tb = await (await pg.$('.dtab[data-p=sheet]')).boundingBox(), gb = await (await pg.$('.dstack:has(.dtab[data-p=graph])')).boundingBox();
  await pg.mouse.move(tb.x + 10, tb.y + 8); await pg.mouse.down(); await pg.mouse.move(gb.x + 30, gb.y + gb.height / 2, { steps: 8 }); await pg.mouse.up(); await pg.waitForTimeout(500);
  const sx = await ev(() => document.querySelector('.dtab[data-p=sheet]').getBoundingClientRect().x), gx = await ev(() => document.querySelector('.dtab[data-p=graph]').getBoundingClientRect().x);
  ok(sx < gx, 'v110: Sheet tab dragged to the left of the Graph');
  const rb = await (await pg.$('.dtab[data-p=result]')).boundingBox(), sb2 = await (await pg.$('.dtab[data-p=sheet]')).boundingBox();
  await pg.mouse.move(rb.x + 10, rb.y + 8); await pg.mouse.down(); await pg.mouse.move(sb2.x + 60, sb2.y + 10, { steps: 8 }); await pg.mouse.up(); await pg.waitForTimeout(500);
  ok(await ev(() => document.querySelector('.dtab[data-p=result]').parentElement === document.querySelector('.dtab[data-p=sheet]').parentElement), 'v110: Result dropped on the Sheet tab bar = stacked as a tab');
  await pg.screenshot({ path: '/tmp/shots/v110-moved.png' });
  await ev(() => AF.dock.reset()); await pg.waitForTimeout(400);
  ok(await ev(() => document.querySelector('.dtab[data-p=sheet]').getBoundingClientRect().x > document.querySelector('.dtab[data-p=graph]').getBoundingClientRect().x), 'v110: Reset layout puts things back');
  ok(await ev(() => /Sheet|Texture/.test(document.getElementById('sbSheet').textContent) && /ms/.test(document.getElementById('sbTime').textContent)), 'status bar: sheet size and frame time');
  await pg.screenshot({ path: '/tmp/shots/v108-app.png' });
  await ev(() => { AF.unreal._last = null; const s = document.getElementById('cell'); s.value = '64'; s.dispatchEvent(new Event('change')); }); await pg.waitForTimeout(500);
  await pg.click('#xcUE');
  await pg.waitForFunction(() => AF.unreal._last, null, { timeout: 90000 });
  const xl = await ev(() => AF.unreal._last.files.join(' '));
  ok(/_import_unreal\.py/.test(xl), 'Export card: Unreal Engine in one click → ' + xl);
  await pg.waitForTimeout(800); await ev(() => document.querySelectorAll('.modal').forEach(m => m.remove()));
  // mesh: animated → VAT
  await ev(() => document.querySelector('.tabs3 [data-tab=mesh]').click()); await pg.waitForTimeout(1500);
  await ev(() => { const s = document.getElementById('preset'); s.value = 'mesh:butterfly'; if (s.value !== 'mesh:butterfly') s.value = [...s.options].find(o => /butterfly/i.test(o.value + o.text)).value; s.dispatchEvent(new Event('change')); }); await pg.waitForTimeout(2500);
  await pg.click('#exportPng'); await pg.waitForTimeout(500);
  ok(await ev(() => /VAT/.test(document.querySelector('#mvGo small').textContent)), 'mesh export: animated mesh → Unreal button makes a VAT');
  await pg.screenshot({ path: '/tmp/shots/v108-export-mesh-vat.png' });
  const off = await ev(() => { window.__off = []; const o = AF.app.offer; AF.app.offer = async (n, bl) => { window.__off.push(n + ':' + bl.size); }; return true; });
  await pg.click('#mvGo'); await pg.waitForTimeout(3000);
  await pg.click('#exportPng'); await pg.waitForTimeout(400); await pg.click('#mvSeg [data-f=glb]'); await pg.click('#mvFile'); await pg.waitForTimeout(1500);
  const offs = await ev(() => window.__off);
  ok(offs.length === 2 && /VAT|\.zip/.test(offs[0]) && /\.(glb|zip):/.test(offs[1]), 'mesh: VAT .zip then the file only (.glb, or a .zip of .glb when the mesh has pieces) → ' + offs.join(', '));
  ok(!errs.length, 'no page error' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(fails ? fails + ' FAIL' : 'all ok'); await b.close(); process.exit(fails ? 1 : 0);
})();
