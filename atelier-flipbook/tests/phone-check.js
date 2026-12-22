/* v114: the phone layout, used with a finger. Serve atelier-flipbook on :8765, then node tests/phone-check.js
   Portrait, a short screen, landscape and a small tablet: nothing overlaps or leaves the screen in any workspace; tabs, node tap, node drag,
   wiring, More menu, playback settings, Assets, Library, guide, export, Effect, subgraph; rotation and on-screen keyboard; the desktop layout is left alone.
   Screenshots in /tmp/shots/phone-*.png */
const { chromium, devices } = require('playwright'), fs = require('fs');
fs.mkdirSync('/tmp/shots', { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const DESK = JSON.stringify({ d: 'row', c: [{ s: ['graph', 'insp'], w: 60 }, { d: 'col', w: 40, c: [{ s: ['out'], w: 1 }, { s: ['result', 'v3d'], w: 50 }, { s: ['sheet', 'uv'], w: 50 }, { s: ['time'], w: 1 }, { s: ['export'], w: 1 }] }] });
/* visible big blocks: inside the screen, not on top of each other; controls inside their panel */
const layout = () => { const bad = [], vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden', R = e => e.getBoundingClientRect(), nm = e => e.id || e.className;
  const B = [...document.querySelectorAll('.topbar, .rail, .dstack, .fxspace')].filter(vis);
  B.forEach((a, i) => { const r = R(a); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(nm(a) + ' leaves the screen'); if (r.width < 40 || r.height < 30) bad.push(nm(a) + ' is crushed');
    B.slice(i + 1).forEach(b => { const q = R(b); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) bad.push(nm(a) + ' over ' + nm(b)); }); });
  document.querySelectorAll('.topbar .btn, .topbar select, .rail button, .timeline > *, .docbar select, .xcard button').forEach(e => { if (!vis(e) || !R(e).width) return; const p = R(e.closest('.topbar, .rail, .dstack')), r = R(e); if (r.left < p.left - 1 || r.right > p.right + 1 || (r.bottom > p.bottom + 1 && !e.closest('.rail'))) bad.push('control outside its panel: ' + nm(e)); });
  const pv = document.getElementById('pv'); if (vis(pv)) { const r = R(pv), p = R(pv.parentElement); if (r.bottom > p.bottom + 1 || r.top < p.top - 1 || r.right > p.right + 1) bad.push('preview is cut'); if (r.width < 90) bad.push('preview is tiny: ' + r.width); }
  if (document.scrollingElement.scrollWidth > innerWidth + 1) bad.push('page scrolls sideways'); return bad; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const small = () => { const c = document.getElementById('cell'); c.value = '64'; c.dispatchEvent(new Event('change')); };
  async function open(name, opt) {
    const c = await b.newContext(opt), pg = await c.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
    await pg.addInitScript(d => { try { localStorage.setItem('atelier-flipbook-tabgraph', 'keep'); localStorage.setItem('atelier-flipbook-tour-v1', '1'); if (!localStorage.getItem('atelier-flipbook-dock-v1')) localStorage.setItem('atelier-flipbook-dock-v1', d); } catch (e) {} }, DESK);
    await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(1500); await pg.evaluate(() => document.querySelector('.start [data-go=flip]').click()); await pg.waitForTimeout(1200); await pg.evaluate(small); await pg.waitForTimeout(400);
    const shot = n => pg.screenshot({ path: `/tmp/shots/phone-${name}-${n}.png` });
    const chk = async w => { const r = await pg.evaluate(layout); ok(!r.length, `${name}: ${w}${r.length ? ' -> ' + r.join('; ') : ''}`); };
    return { c, pg, errs, shot, chk };
  }
  const P7 = devices['Pixel 7'], tabs = async t => { for (const [id, n] of [['[data-tab=image]', 'Texture'], ['[data-tab=mesh]', 'Mesh'], ['#tabEffect', 'Effect'], ['[data-tab=flipbook]', 'Flipbook']]) { await t.pg.tap('.rail ' + id); await t.pg.waitForTimeout(1200); await t.chk(n); await t.shot(n); } };
  async function sizes(name, opt) { const t = await open(name, opt); await tabs(t); ok(!t.errs.length, `${name}: no console error ${t.errs.slice(0, 3).join(' | ')}`); await t.c.close(); }
  async function finger() {
    const t = await open('portrait', { ...P7 }), { pg } = t, ev = (f, a) => pg.evaluate(f, a), wait = n => pg.waitForTimeout(n), on = () => ev(() => [...document.querySelectorAll('.dtab.on')].map(x => x.dataset.p).join());
    await tabs(t);
    await ev(() => document.getElementById('preset').onchange({ target: { value: 'flame' } })); await wait(1500); await ev(small);
    for (const p of ['out', 'export', 'sheet', 'result', 'graph']) { await pg.tap(`.dtab[data-p=${p}]`); await wait(350); ok((await on()).split(',').includes(p), 'tab ' + p + ' opens'); await t.chk('panel ' + p); await t.shot(p); }
    /* load an example while the graph is hidden: it is framed when it comes back */
    await pg.tap('.dtab[data-p=export]'); await ev(() => { const s = document.getElementById('preset'); s.onchange({ target: { value: 'flame' } }); }); await ev(small); await wait(700); await pg.tap('.dtab[data-p=graph]'); await wait(500);
    const box = i => ev(i => { const n = window.__atelier.P.nodes[i], g = document.getElementById('graph').getBoundingClientRect(), v = window.__atelier.view; return { x: g.left + v.x + (n.x + 60) * v.z, y: g.top + v.y + (n.y + 14) * v.z, z: v.z, nx: n.x, id: n.id, g: { l: g.left, r: g.right, t: g.top, b: g.bottom } }; }, i);
    const nN = await ev(() => window.__atelier.P.nodes.length); let inside = 0; for (let i = 0; i < nN; i++) { const q = await box(i); if (q.x > q.g.l && q.x < q.g.r && q.y > q.g.t && q.y < q.g.b) inside++; } ok(inside === nN, `graph framed after a hidden load (${inside}/${nN} nodes in view)`);
    /* bigger zoom around a node, then tap and drag it */
    await ev(() => { const n = window.__atelier.P.nodes[1], v = window.__atelier.view, g = document.getElementById('graph'); v.z = .8; v.x = 60 - n.x * .8; v.y = 120 - n.y * .8; window.__atelier.applyView(); }); await wait(200);
    const cdp = await t.c.newCDPSession(pg), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const drag = async (a, z, n = 8) => { await touch('touchStart', [a]); for (let i = 1; i <= n; i++) { await touch('touchMove', [[a[0] + (z[0] - a[0]) * i / n, a[1] + (z[1] - a[1]) * i / n]]); await wait(16); } await touch('touchEnd', []); await wait(350); };
    let q = await box(1); await drag([q.x, q.y], [q.x + 70, q.y + 40]); let q2 = await box(1); ok(q2.nx - q.nx > 40 && (await on()).includes('graph'), `dragging a node moves it and stays on the graph (${q2.nx - q.nx})`); await t.shot('graph-zoom');
    await pg.touchscreen.tap(q2.x, q2.y); await wait(500); ok((await on()).includes('insp'), 'tapping a node opens its Inspector'); await t.chk('panel insp'); await t.shot('insp');
    await pg.tap('.dtab[data-p=graph]'); await wait(300); ok(await ev(() => !document.querySelector('.nbar').hidden), 'back on the graph the node is still selected, with its mini-bar');
    /* pinch */
    const z0 = await ev(() => window.__atelier.view.z); await touch('touchStart', [[150, 660], [250, 660]]); for (let i = 1; i <= 6; i++) await touch('touchMove', [[150 - i * 8, 660], [250 + i * 8, 660]]); await touch('touchEnd', []); await wait(200); ok(await ev(() => window.__atelier.view.z) > z0 * 1.2, 'pinch zooms');
    /* wire: unplug everything, then drag from a pin to a pin on a new two-node graph */
    
    await ev(() => { window.__atelier.fitAll(false); }); await wait(200);
    const wire = await ev(() => { const P = window.__atelier.P, out = P.nodes.find(n => n.type === 'output'), l = P.links.find(l => l.to === out.id); return l && { from: l.from, to: l.to }; });
    ok(!!wire, 'the example has a wire to its Output');
    await ev(w => { const n = window.__atelier.P.nodes.find(n => n.id === w.to), v = window.__atelier.view; v.z = .7; v.x = 230 - n.x * .7; v.y = 110 - n.y * .7; window.__atelier.applyView(); }, wire); await wait(200);
    const pin = await ev(w => { const n = window.__atelier.P.nodes.find(n => n.id === w.to), e = [...document.querySelectorAll('#nodes .node')].find(e => +e.dataset.id === n.id); const p = e && e.querySelector('.pin.in.on'); if (!p) return null; const r = p.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, wire);
    if (pin) { const L0 = await ev(() => window.__atelier.P.links.length); await drag(pin, [pin[0] - 90, pin[1] + 130]); const L1 = await ev(() => window.__atelier.P.links.length); ok(L1 === L0 - 1, `pulling a wire off a pin with a finger works (${L0} -> ${L1})`); await t.shot('after-wire'); await ev(() => { document.querySelectorAll('.search').forEach(s => s.hidden = true); }); await pg.tap('#undo'); await wait(400); ok(await ev(() => window.__atelier.P.links.length) === L0, 'Undo puts it back'); } else ok(false, 'input pin found');
    /* + Node */
    await pg.tap('#addNodeBtn'); await wait(400); const inScr = s => ev(s => { const e = [...document.querySelectorAll(s)].find(e => e.getClientRects().length); if (!e) return 'absent'; const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 ? '' : [r.left, r.top, r.right, r.bottom].map(Math.round).join(); }, s);
    const see = async (s, n) => { const r = await inScr(s); ok(r === '', `${n} fits the screen ${r}`); await t.shot(n.replace(/\W+/g, '-')); };
    await see('#search', 'node search'); await pg.keyboard.press('Escape'); await wait(200);
    /* More menu */
    for (const [id, sel, n] of [['histBtn', '.histp', 'History'], ['railGuide', '.guide', 'Nodes guide'], ['helpBtn', '.modal .box', 'Shortcuts']]) { await pg.tap('.phmore'); await wait(200); if (id === 'histBtn') await see('.phmenu', 'More menu'); await pg.tap(`.phmenu [data-for=${id}]`); await wait(700); ok(await ev(() => document.querySelector('.phmenu').hidden), 'the menu closes'); await see(sel, n); if (id === 'histBtn') await pg.touchscreen.tap(200, 830); else await pg.keyboard.press('Escape'); await wait(300); }
    ok(!(await pg.$('.modal')), 'windows closed');
    await pg.tap('.tl-more'); await wait(300); await t.chk('playback settings open'); ok(await ev(() => document.getElementById('fps').getClientRects().length > 0), 'FPS is reachable'); await t.shot('playback'); await pg.tap('.tl-more');
    const n0 = await ev(() => window.__atelier.P.nodes.length); await pg.tap('.dtab[data-p=export]'); await pg.tap('#railAssets'); await wait(500); await see('.assets', 'Assets'); await pg.tap('.assets .anode >> nth=1'); await wait(500); ok(await ev(() => window.__atelier.P.nodes.length) === n0 + 1 && await ev(() => document.querySelector('.assets').hidden), 'tapping a card adds the node');
    await pg.tap('.rail [data-rail=libBtn]'); await wait(700); await see('.box.lib', 'Library'); await pg.keyboard.press('Escape'); await wait(200);
    await pg.tap('#exportPng'); await wait(600); await see('.modal .box', 'Export window'); await pg.keyboard.press('Escape'); await wait(200);
    /* subgraph bar, custom code */
    const lib = await ev(() => ['subCampfire', 'codeShield'].filter(k => AF.flipbookPresets[k]).map(k => [k, k])); ok(lib.length >= 2, 'examples: ' + lib.map(x => x[1]).join());
    for (const [v, n] of lib) { await pg.tap('.dtab[data-p=graph]'); await ev(v => document.getElementById('preset').onchange({ target: { value: v } }), v); await wait(1200); await ev(small);
      const id = await ev(() => { const n = window.__atelier.P.nodes.find(n => n.type === 'cc_code' || n.type === "sg_gflame"); return n && n.id; });
      const sub = /campfire/i.test(n); await ev(id => { const n = window.__atelier.P.nodes.find(n => n.id === id), v = window.__atelier.view; v.z = .8; v.x = 40 - n.x * .8; v.y = 90 - n.y * .8; window.__atelier.applyView(); }, id); await wait(200);
      const h = await ev(id => { const e = [...document.querySelectorAll('#nodes .node')].find(e => +e.dataset.id === id).querySelector('.nhead').getBoundingClientRect(); return [e.x + 40, e.y + e.height / 2]; }, id);
      await pg.touchscreen.tap(...h); if (sub) { await wait(60); await pg.touchscreen.tap(...h); } await wait(700);
      if (sub) { ok((await on()).includes('graph'), 'a double tap stays on the graph'); await see('.sgbar', 'Subgraph bar'); } else await see('.row.code textarea', 'Custom Code field'); }
    /* keyboard: the screen gets low, the field keeps the focus */
    await pg.tap('.row.code textarea').catch(() => {}); await ev(() => { const e = document.querySelector('.row.code textarea'); if (e) e.focus(); }); await pg.setViewportSize({ width: 412, height: 420 }); await wait(500);
    ok(await ev(() => document.activeElement && document.activeElement.tagName === 'TEXTAREA' && AF.phone() === 'port'), 'on-screen keyboard: still portrait, the field keeps the focus'); await t.shot('keyboard'); await pg.setViewportSize({ width: 412, height: 839 });
    /* rotation, and a phone never rewrites the desktop layout */
    await pg.setViewportSize({ width: 863, height: 360 }); await wait(500); ok(await ev(() => AF.phone()) === 'land', 'rotation: landscape layout'); await t.chk('after rotation');
    await pg.setViewportSize({ width: 1500, height: 900 }); await wait(500); ok(await ev(() => AF.phone()) === '' && await ev(() => localStorage.getItem('atelier-flipbook-dock-v1')) === DESK && await ev(() => AF.dock.tree().c.length) === 2, 'the saved desktop layout is untouched and comes back');
    ok(!t.errs.length, 'portrait: no console error ' + t.errs.slice(0, 3).join(' | ')); await t.c.close();
  }
  const run = f => f.catch(e => ok(false, 'stopped: ' + e.message.split('\n').slice(0, 3).join(' ')));
  const only = process.argv[2];   // finger or sizes: one half only
  await Promise.all([...(only === 'sizes' ? [] : [() => run(finger())]), ...(only === 'finger' ? [] : [() => run(sizes('short', { ...P7, viewport: { width: 360, height: 600 } })), () => run(sizes('landscape', { ...devices['Pixel 7 landscape'] })), () => run(sizes('tablet', { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }))])].map(f => f()));
  await b.close(); console.log(fails ? fails + ' failure(s)' : 'phone-check: all good'); process.exit(fails ? 1 : 0);
})();
