/* v115: Path Stroke and the start-up guard. node tests/path-guard-check.js [images | guard] [folder of an older version, to compare the images]
   1. every Path Stroke example and mode renders (and, with an older folder, gives the same image) ; 2. after a crash, or on a phone coming from a version without the guard, the tool starts, the project is set aside and can be opened again. */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const here = path.join(__dirname, '..'), part = process.argv[2], old = process.argv[3]; let fails = 0; fs.mkdirSync('/tmp/shots', { recursive: true }); const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const serve = dir => new Promise(r => { const s = http.createServer((q, a) => { try { const f = path.join(dir, q.url.split('?')[0]), d = fs.readFileSync(f); a.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html'); a.end(d); } catch (e) { a.statusCode = 404; a.end(); } }).listen(0, () => r({ s, url: `http://127.0.0.1:${s.address().port}/index.html` })); });
const KEY = 'atelier-flipbook-nodes-v1', BOOT = 'atelier-flipbook-boot';
const MODES = [['closed, fill, mirror', 'Diamond', { fillA: 0.6, mirror: true, glowA: 0.5 }], ['circle, dash', 'Circle', { mode: '3', dash: 0.3, speed: 2 }], ['wave, draw on, tapers', 'Wave', { mode: '1', taperS: 0.3, taperE: 0.4, soft: 0.01 }], ['rune, erase', 'Rune', { mode: '2' }],
  ['gothic, half drawn', 'Gothic frame', { draw: 0.55, mirror: true, width: 0.03 }], ['slash, stiff', 'Arc (slash)', { tension: 0.4, width: 0.06, fillA: 1 }], ['along output', 'S curve', {}, 'along'], ['fill output', 'Circle', { mirror: true }, 'fill'], ['animated points', 'Wave', {}, 'out', { x2: { mode: 'linear', a: 0.2, b: 0.6, ease: 'out' }, width: { mode: 'linear', a: 0.01, b: 0.05, ease: 'out' } }]];
async function render(b, url) {
  const p = await b.newPage(), errs = [], out = {}; p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(1200); await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const grab = f => p.evaluate(f.fn, f.a), fin = `(() => { const P = window.__atelier.P; P.cell = 128; if (P.output !== 'image') { P.cols = Math.min(P.cols, 4); P.rows = Math.min(P.rows, 2); } AF.app.structChanged(); })()`;
  await p.addScriptTag({ content: `window.__shot = async () => { ${fin}; const bl = await window.__atelier.exportAt(128, 2); const im = await createImageBitmap(bl), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return Array.from(x.getImageData(0, 0, c.width, c.height).data); };` });
  for (const k of ['pathDrawArrow', 'pathRuneDash', 'pathArcsAtlas', 'tex:pathArrow', 'tex:pathGothic']) out[k] = await grab({ fn: async k => { document.getElementById('preset').onchange({ target: { value: k } }); return window.__shot(); }, a: k });
  for (const m of MODES) out[m[0]] = await grab({ fn: async ([, shape, set, pin, anim]) => { const A = AF.app; document.getElementById('preset').onchange({ target: { value: 'pathDrawArrow' } }); const P = A.P, n = P.nodes.find(n => n.type === 'sk_path'), o = P.nodes.find(n => n.type === 'output');
    Object.assign(n.p, { mode: '0', draw: 1, speed: 1, mirror: false, taperS: 0, taperE: 0, tension: 1, glowA: 0, width: 0.02 }); AF.pathPoints.set(n.p, AF.pathShapes[shape].pts); Object.assign(n.p, set); if (anim) n.anim = anim; o.p.alphaMode = 'gray'; P.links = P.links.filter(l => l.to !== o.id); P.links.push({ from: n.id, fo: pin || 'out', to: o.id, ti: 'value' }); A.structChanged(); return window.__shot(); }, a: m });
  await p.close(); return { out, errs };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), A = await serve(here), O = old && await serve(old);
  if (part !== 'guard') {
  const [N, B] = await Promise.all([render(b, A.url), O ? render(b, O.url) : null]); ok(!N.errs.length, 'no error ' + N.errs.join(' | '));
  for (const k in N.out) { const a = N.out[k]; let lit = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 60) lit++; let msg = `${k}: ${lit} lit pixels`, good = lit > 50;
    if (B) { const c = B.out[k]; let mx = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - c[i]); if (d > mx) mx = d; if (d > 3) n++; } good = good && a.length === c.length && n / a.length < 0.002; msg += `, versus the older version: ${n} values differ by more than 3 of ${a.length}, largest ${mx}`; } ok(good, msg); }
  }
  if (part !== 'images') {
  const phone = async (store, init) => { const c = await b.newContext({ ...devices['Pixel 7'] }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.addInitScript(s => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); }, store); await p.goto(A.url); await p.waitForTimeout(1500); return { c, p, errs }; };
  const base = { 'atelier-flipbook-tour-v1': '1', 'atelier-flipbook-coach-v1': '1' };
  /* a project with a Path Stroke, as the page saves it */
  const t = await phone({ ...base, [BOOT]: 'ok' }); await t.p.evaluate(() => document.getElementById('preset').onchange({ target: { value: 'pathArcsAtlas' } })); await t.p.evaluate(() => { const c = document.getElementById('cell'); c.value = '64'; c.dispatchEvent(new Event('change')); }); let raw = ''; for (let i = 0; i < 40 && !/sk_path/.test(raw); i++) { await t.p.waitForTimeout(300); raw = await t.p.evaluate(k => localStorage.getItem(k) || '', KEY); } ok(/sk_path/.test(raw), 'project saved'); await t.c.close();
  const types = p => p.evaluate(() => window.__atelier.P.nodes.map(n => n.type)), asides = p => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('atelier-flipbook-aside-')).map(k => localStorage.getItem(k)));
  for (const [name, store] of [['version without the guard', {}], ['after a crash', { [BOOT]: 'busy' }]]) {
    const { c, p, errs } = await phone({ ...base, [KEY]: raw, ...store }); ok(!(await types(p)).includes('sk_path') && await p.isVisible('.modal.aside'), name + ': starts without the project, and says so'); const l = await asides(p); ok(l.length === 1 && l[0] === raw, name + ': project kept whole');
    await p.screenshot({ path: `/tmp/shots/aside-${name.replace(/\W+/g, '-')}.png` });
    await p.tap('.modal.aside [data-a=later]'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/shots/start.png' }); ok(await p.isVisible('.start [data-aside]'), name + ': still reachable from the start screen');
    await p.tap('.start [data-aside]'); await p.tap('.modal.aside [data-a=open]'); await p.waitForTimeout(300); ok((await types(p)).includes('sk_path') && (await asides(p)).length === 1, name + ': opened, and kept aside until it is drawn');
    let s = ''; for (let i = 0; i < 60 && s !== 'ok'; i++) { await p.waitForTimeout(500); s = await p.evaluate(k => localStorage.getItem(k), BOOT); } ok(s === 'ok' && !(await asides(p)).length && /sk_path/.test(await p.evaluate(k => localStorage.getItem(k), KEY)), name + ': drawn, back to being the current project'); await p.screenshot({ path: '/tmp/shots/opened.png' });
    await p.reload(); await p.waitForTimeout(1200); ok((await types(p)).includes('sk_path') && !await p.isVisible('.modal.aside'), name + ': the next start opens it normally'); ok(!errs.length, name + ': no error ' + errs.join(' | ')); await c.close();
  }
  }
  await b.close(); A.s.close(); if (O) O.s.close(); console.log(fails ? fails + ' FAILED' : 'all good'); process.exit(fails ? 1 : 0);
})();
