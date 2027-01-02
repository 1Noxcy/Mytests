/* Basic examples of the online version. Written for it: none of them comes from the library of the full tool.
   Replaces every presets-*.js and ex-*.js file, and the ready-made effects of fx-effect.js. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, LAYOUT = AF.baseLayout || {};
  const GRAY = [[0, "#000000"], [1, "#ffffff"]], FIRE = [[0, "#200400"], [0.35, "#c02a00"], [0.65, "#ff9020"], [1, "#fff2c0"]], SMOKE = [[0, "#22242a"], [1, "#d8dce4"]], BLUE = [[0, "#001040"], [0.5, "#2080ff"], [1, "#ffffff"]];
  const OUT = (alphaMode, ramp, more) => Object.assign({ alphaMode, ramp: ramp || GRAY, edge: 0.03 }, more);
  /* n(type, settings, { input: node or [node, "pin"] }) adds a node. Places: layout-base.js, written by ranger.mjs */
  const graph = (key, meta, fn) => () => {
    const nodes = [], links = [], at = LAYOUT[key] || [];
    fn((type, p, ins) => { const id = nodes.length + 1, q = at[id - 1] || [(id - 1) * 260, 40]; nodes.push({ id, type, x: q[0], y: q[1], preview: true, p: p || {} });
      Object.entries(ins || {}).forEach(([ti, s]) => links.push(Array.isArray(s) ? { from: s[0].id, fo: s[1], to: id, ti } : { from: s.id, fo: "out", to: id, ti })); return { id }; });
    return Object.assign({}, meta, { nodes, links });
  };
  const F = AF.flipbookPresets = {}, T = AF.texturePresets = {}, M = AF.meshPresets = Object.assign({}, AF.meshPresets);
  const flip = (key, name, mode, fn, more) => { F[key] = graph(key, Object.assign({ name, mode, cols: 4, rows: 4, cell: 256, fps: 16, quality: 2 }, more), fn); };
  const tex = (key, name, fn, more) => { T[key] = graph("tex:" + key, Object.assign({ name, cell: 1024, output: "image" }, more), fn); };
  const mesh = (key, name, fn) => { M[key] = graph("mesh:" + key, { name }, n => n("meshout", {}, { mesh: fn(n) })); };

  /* ======== flipbooks ======== */
  flip("flame", "Basic flame", "loop", n => { const f = n("vg_flame", { soft: 0.4, turb: 0.4 }); n("output", OUT("color", FIRE), { value: f }); }, { cols: 8, fps: 24 });
  flip("baseSmoke", "Basic smoke puff", "oneshot", n => { const s = n("vg_smoke"); n("output", OUT("color", SMOKE, { hi: 0.55 }), { value: s }); });
  flip("baseFireball", "Basic fireball", "oneshot", n => { const f = n("vg_fireball"); n("output", OUT("color", FIRE), { value: f, alpha: [f, "alpha"] }); });
  flip("baseSparks", "Basic rising sparks", "loop", n => { const e = n("vg_embers"); n("output", OUT("black", FIRE), { value: e }); });
  flip("baseWave", "Basic ring wave", "oneshot", n => { const s = n("vg_shock"); n("output", OUT("gray"), { value: s }); });
  flip("baseOrb", "Basic energy ball", "loop", n => { const o = n("vg_orb"); n("output", OUT("black", BLUE), { value: o }); });

  /* ======== textures ======== */
  tex("softGlow", "Basic glow", n => { const g = n("gradient", { kind: "radial" }), c = n("ax_remap", { curve: "in", pow: 2 }, { x: g }); n("output", OUT("gray", GRAY, { edge: 0 }), { value: c }); });
  tex("baseDisc", "Basic disc", n => { const s = n("shape", { shape: "circle", size: 0.4, soft: 0.02 }); n("output", OUT("gray"), { value: s }); });
  tex("baseRing", "Basic ring", n => { const s = n("shape", { shape: "ring", size: 0.38, thick: 0.03, soft: 0.04 }); n("output", OUT("gray"), { value: s }); });
  tex("baseRays", "Basic rays", n => { const s = n("ax_rays", { flick: 0 }); n("output", OUT("gray"), { value: s }); });
  tex("trail", "Basic streak (bright edge on one side)", n => { const v = n("gradient", { kind: "linear" }), u = n("gradient", { kind: "linear", rot: -90 }), e = n("ax_remap", { curve: "in", pow: 2 }, { x: v }), f = n("ax_remap", { i0: 0, i1: 0.9, curve: "smooth" }, { x: u }), m = n("mul", {}, { a: e, b: f }); n("output", OUT("gray", GRAY, { edge: 0 }), { value: m }); });
  tex("baseNoise", "Basic noise (tileable)", n => { const z = n("noise", { evolve: 0 }); n("output", OUT("gray", GRAY, { edge: 0 }), { value: z }); }, { seam: "wrap" });
  tex("baseCells", "Basic cells (tileable)", n => { const c = n("ax_cells"); n("output", OUT("gray", GRAY, { edge: 0 }), { value: c }); }, { seam: "wrap" });
  tex("baseNormal", "Basic normal map (tileable)", n => { const z = n("noise", { evolve: 0 }); n("output", OUT("normal", GRAY, { edge: 0, ntile: true }), { value: z }); }, { seam: "wrap" });

  /* ======== meshes (cm, X forward, Y right, Z up) ======== */
  mesh("basePlane", "Basic plane", n => n("mplane", { w: 100, h: 100 }));
  mesh("baseSphere", "Basic sphere", n => n("msphere", { r: 50 }));
  mesh("baseTube", "Basic open cylinder", n => n("mcylinder", { rb: 50, rt: 50, h: 100, seg: 48 }));
  mesh("baseCone", "Basic cone", n => n("mcylinder", { rb: 50, rt: 0, h: 100, seg: 48 }));
  mesh("baseFlatRing", "Basic flat ring", n => n("mdisc", { ro: 100, ri: 60, seg: 64, uvmode: "polar" }));
  mesh("baseArc", "Basic arc (for a slash)", n => { const c = n("mcarc", { r: 100, ua0: 0, ua1: -180 }); return n("msweep", { width: 55, segs: 64, shape: "taper", taperLen: 0.5, double: true }, { curve: c }); });
  mesh("baseRock", "Basic rock", n => n("mdebchunk", { style: "stone", size: 40 }));

  /* ======== effects ======== */
  const GROUND = { align: "ground", pz: 2 };
  AF.refEffects = {
    explosion: { name: "Basic explosion", fam: "Basics", dur: 1.4, cam: { dist: 620 }, layers: [
      { name: "Flash", tex: "tex:softGlow", life: 0.15, size: 380, pz: 70, bright: 1.5, c0: "#ffffff", c1: "#ff9a30", fout: 0.7 },
      { name: "Fireball", tex: "baseFireball", life: 0.8, size: 260, pz: 80, blend: "alpha" },
      { name: "Sparks", tex: "tex:softGlow", count: 20, life: 0.7, lifeVar: 0.3, size: 7, pz: 40, vel: "cone", cone: 160, speed: 500, grav: -900, s1: 0, bright: 4, c0: "#ffe0a0", c1: "#ff6010" },
      { name: "Smoke", tex: "baseSmoke", delay: 0.15, count: 5, life: 1.1, size: 200, pz: 80, vel: "radial", speed: 90, rotRand: true, blend: "alpha", c0: "#8a8a8a", c1: "#505050", alpha: 0.8, fin: 0.2 },
      { name: "Ring on the ground", tex: "tex:baseRing", life: 0.4, size: 480, s0: 0.2, s1: 1, c0: "#ffd0a0", c1: "#ff7020", ...GROUND } ] },
    baseFire: { name: "Basic fire", fam: "Basics", dur: 2, loop: true, cam: { dist: 380, tz: 60 }, layers: [
      { name: "Flame", tex: "flame", spawn: "loop", rate: 3, life: 1, size: 140, bottom: true, fin: 0.3, fout: 0.4, sub: "fps" },
      { name: "Sparks", tex: "tex:softGlow", spawn: "loop", rate: 8, life: 1.2, size: 4, pz: 40, shape: "disc", radius: 15, vel: "cone", cone: 25, speed: 110, s1: 0, bright: 5, c0: "#ffd080", c1: "#ff5010" },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 2, life: 1, size: 300, bright: 0.3, c0: "#ff8a30", c1: "#ff8a30", fin: 0.5, fout: 0.5, ...GROUND } ] },
    baseHit: { name: "Basic hit", fam: "Basics", dur: 0.6, cam: { dist: 420 }, layers: [
      { name: "Rays", tex: "tex:baseRays", life: 0.16, size: 240, s0: 0.4, pz: 90, bright: 1.6, c0: "#ffffff", c1: "#80c0ff" },
      { name: "Ring", tex: "tex:baseRing", life: 0.3, size: 220, s0: 0.2, pz: 90, c0: "#d0e8ff", c1: "#4090ff" },
      { name: "Sparks", tex: "tex:softGlow", count: 14, life: 0.4, lifeVar: 0.3, size: 5, stretch: 6, align: "vel", pz: 90, vel: "radial", speed: 420, drag: 3, s1: 0, bright: 4, c0: "#ffffff", c1: "#4090ff" } ] },
    baseSlash: { name: "Basic slash", fam: "Basics", dur: 0.6, cam: { yaw: 14, dist: 460 }, layers: [
      { name: "Slash", mesh: "mesh:baseArc", tex: "tex:trail", life: 0.4, mscale: 1.1, pz: 90, roll: 55, yaw: 88, sweep: true, bright: 2, c0: "#ffffff", c1: "#60a8ff", fout: 0.4 } ] },
    baseAura: { name: "Basic aura", fam: "Basics", dur: 2, loop: true, cam: { dist: 480 }, layers: [
      { name: "Ring on the ground", tex: "tex:baseRing", spawn: "loop", rate: 1, life: 2, size: 220, c0: "#80ffb0", c1: "#20c060", fin: 0.3, fout: 0.5, ...GROUND },
      { name: "Motes rising", tex: "tex:softGlow", spawn: "loop", rate: 14, life: 1.4, size: 7, pz: 5, shape: "ring", radius: 80, vel: "cone", cone: 0, speed: 90, s1: 0, bright: 3, c0: "#d0ffe0", c1: "#20d070", fin: 0.2 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 300, bright: 0.3, c0: "#40e080", c1: "#40e080", fin: 0.5, fout: 0.5, ...GROUND } ] }
  };
})();
