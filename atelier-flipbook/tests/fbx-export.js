/* v98: writes test exports (FBX + GLB, split per piece and whole) of an example to OUT (default /tmp/fbx-test), checked by tests/fbx-check.py.
   Serve atelier-flipbook on :8765, then node tests/fbx-export.js [meshPresetKey] */
const { chromium } = require('playwright'), fs = require('fs');
const OUT = process.env.OUT || '/tmp/fbx-test'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const pg = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8765/index.html'); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { document.querySelectorAll('.start,.modal').forEach(s => s.remove()); document.querySelector('.tabs3 [data-tab="mesh"]').click(); }); await pg.waitForTimeout(800);
  const key = process.argv[2] || 'debrisRow';
  await pg.evaluate(k => { const s = document.getElementById('preset'); s.value = 'mesh:' + k; s.dispatchEvent(new Event('change')); }, key); await pg.waitForTimeout(1500);
  const res = await pg.evaluate(async () => {
    const D = AF.meshView._debug, base = Object.assign({}, D.settings.exp, { colors: true, uv2: false, scale: 1, front: 'x' }), out = {};
    const run = async (tag, o) => { const r = D.buildExport(Object.assign({}, base, o, { name: 'SM_Test' })); out[tag] = { files: r.files, zip: Array.from(new Uint8Array(await r.blob.arrayBuffer())) }; };
    await run('split_fbx', { fmt: 'fbx', split: true, pivot: 'center' });
    await run('split_glb', { fmt: 'glb', split: true, pivot: 'center' });
    await run('whole_fbx', { fmt: 'fbx', split: false });
    await run('whole_glb', { fmt: 'glb', split: false });
    await run('whole_fbx_fronty', { fmt: 'fbx', split: false, front: 'y' });
    await run('whole_glb_fronty', { fmt: 'glb', split: false, front: 'y' });
    return out;
  });
  for (const [t, r] of Object.entries(res)) { fs.writeFileSync(`${OUT}/${t}.zip`, Buffer.from(r.zip)); console.log(t, r.files.map(f => f.name).join(' ')); }
  console.log('errors:', errs.length ? errs : 'none'); await b.close();
})();
