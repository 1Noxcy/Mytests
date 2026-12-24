/* VFX All-in-One · presets-vat.js (v140) — Giant rose and Crimson bloom with Vertex Animation Textures: what grows and what opens is one mesh that really moves, not phases that replace each other.
 * The two effects of the v139 stay as they are; these are variants next to them. Textures of the v139, new meshes. Times in seconds of the effect, minus the delay of the layer. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit, K = AF.meshKit, Q = AF.refKit; if (!T || !K || !Q || !AF.refEffects || !AF.refEffects.giantrose || !AF.refEffects.crimsonbloom) return;
  const { move, sweep, RIB } = K, { gem, all, COLOR, radial, remap, mul } = Q, TUBE = { profile: "tube", facing: "follow", up: "Z" }, A5 = { blend: "alpha" };
  // an animated example: number of frames, one shot or loop, length in seconds
  const mesh = (key, name, frames, secs, loop, fn) => { K.add(key, name, fn); const f = AF.meshPresets[key]; AF.meshPresets[key] = () => Object.assign(f(), { meshFrames: frames, meshLoop: loop, fps: Math.max(1, Math.round(frames / secs)) }); };
  const old = (k, names) => AF.refEffects[k].layers.filter(l => !names.includes(l.name)).map(l => Object.assign({}, l)), edit = (L, name, p) => { const l = L.find(x => x.name === name); if (l) Object.assign(l, p); };

  /* ======== giant rose ======== */
  const D0 = 0.2, LIFE = 3.5, TB = 2.35 - D0, FR = 80, SECS = { secs: LIFE };   // stems, leaves, flower: the same clock
  const byHeight = (n, m) => K.fade(n, n("muvproj", { type: "planar", axis: "z", fit: "stretch" }, { mesh: m }), 0, 0, 0, { write: "rgba", mult: false });
  const curl = (n, turns, r0, r1, h, ua0, amt, seed) => n("mcnoise", { amt, size: 90, seed, pin0: 0.05, pin1: 0.1, n: 60 }, { curve: n("mcspiral", { turns, r0, r1, h, ua0, res: 40, dir: "ccw" }) });
  // g0: starts to grow, gd: how long, r0: goes back into the ground
  const stem = (n, c, radius, w0, w1, thorns, seed, sides, g0, gd, r0) => {
    const t = sweep(n, c, TUBE, { radius, segs: 54, sides, shape: "ramp", wStart: w0, wEnd: w1, ease: "lin" }), th = n("mscatter", { count: thorns, seed, dist: 9, size: 1.1, sizeR: 0.5, tilt: 22, sink: 2, keep: true }, { mesh: t, piece: gem(n, [[0, 0], [1, 0.05], [0, 1]], 3.6, 18, 3) }), W = r0 + gd - g0;
    return n("mgrow", { motion: "growback", along: "auto", t0: g0 / LIFE, t1: (r0 + gd) / LIFE, hold: (r0 - g0 - gd) / W, ease: "inout", tip: 0.16, grow2: 0.5, thin: 0.45 }, { mesh: byHeight(n, th), path: c });
  };
  const BIG = { usx: 1.12, usy: 1.12, usz: 1.12 }, sway = (n, m, p) => n("msway", Object.assign({}, SECS, { h: 372, pow: 1.5, amt: 9, dir: 60, n: 3, wav: 0, sh: 0 }, p), { mesh: m });
  mesh("vatRoseTrunk", "Rose trunk that grows (VAT)", FR, LIFE, false, n => sway(n, move(n, all(n, [
    stem(n, curl(n, 0.55, 15, 7, 335, 0, 26, 3), 21, 1.35, 0.7, 16, 2, 8, 0.22, 0.44, TB + 0.1), stem(n, curl(n, 0.7, 24, 9, 335, 120, 26, 3), 13, 1.5, 0.6, 18, 5, 8, 0.16, 0.46, TB + 0.14), stem(n, curl(n, 0.6, 22, 9, 335, 240, 26, 3), 15, 1.4, 0.6, 16, 9, 8, 0.2, 0.44, TB + 0.12)]), BIG)));
  const leaf = (n, len, w, a, x, z, up) => move(n, sweep(n, n("mcedit", { pts: [[0, 0], [0.3, 0.3 * up], [0.65, 0.42 * up], [1, 0.22 * up]].map(p => [p[0], p[1], 1]), mode: "smooth", size: len * 2, plane: "yz", uePlane: true, closed: false }), RIB, { align: "center", up: "Y", roll: 0, width: w, segs: 14, wsegs: 2, shape: "taper", wStart: 0.1, wEnd: 0, taperLen: 0.5 }), { ux: x * Math.cos(a), uy: x * Math.sin(a), uz: z, yaw: a * 57.3 - 90 });
  mesh("vatRoseVines", "Rose vines that grow (VAT)", FR, LIFE, false, n => sway(n, move(n, all(n, [
    stem(n, curl(n, 0.7, 52, 98, 300, 60, 46, 11), 11, 1.4, 0.1, 15, 3, 6, 0, 0.62, TB + 0.06), stem(n, curl(n, 0.8, 100, 48, 285, 200, 44, 5), 11, 1.4, 0.14, 15, 7, 6, 0.06, 0.62, TB + 0.1), stem(n, curl(n, 0.6, 44, 118, 250, 310, 46, 17), 10, 1.4, 0.1, 13, 12, 6, 0.1, 0.6, TB + 0.04), stem(n, curl(n, 0.75, 84, 70, 320, 130, 40, 23), 9, 1.4, 0.12, 15, 15, 6, 0.03, 0.66, TB + 0.12),
    n("mappear", { ...SECS, t0: 0.18, t1: 0.85, td: 0.42, go: "up", foot: "axis", over: 2.2, bend: 75, out: true, t2: TB + 0.02, t3: TB + 0.12, to: 0.22 }, { mesh: byHeight(n, all(n, [[170, 20, 0.5, 90, 4, 0.3], [160, 18, 2.6, 95, 3, 0.35], [150, 20, 4.4, 90, 4, 0.3], [120, 24, 1.3, 26, 150, 0.7], [125, 22, 4.5, 24, 185, 0.6], [115, 24, 2.9, 20, 230, 0.8], [130, 24, 0.1, 18, 262, 0.5], [110, 22, 5.6, 22, 210, 0.7], [130, 30, 1.75, 20, 300, 1]].map(L => leaf(n, ...L)))) })]), BIG), { sh: 34, ts: TB, hz: 2.6, calm: 4, down: 0.25 }));
  const FLY = { end: "fly", tb: TB, ga: 0.42, gt: 0.3, seed: 4 }, ONTOP = { uz: 372, yaw: 25, roll: -16, pitch: 12 };
  mesh("vatRose", "Rose that blooms (VAT)", FR, LIFE, false, n => sway(n, move(n, n("mbloom", { ...SECS, ...FLY, rows: 4, n0: 6, n1: 3, len0: 214, len1: 178, wid0: 236, wid1: 120, r0: 7, vary: 0.4, a0: 86, b0: 14, a1: 24, b1: -20, cup: 1.05, ruf: 0.35, ca: 58, cb: -58, ccup: 1.7, cs: 0.74,
    ta: 0.6, tg: 0.24, to: 0.84, td: 0.6, wave: 0.1, over: 1.7, br: 5, brn: 3, late: 0.08, sp: 980, up: 0.45, drag: 2.7, grav: -330, spin: 0.55, end1: 0, sv: 12, su: 6, atlas: "4", dark: 0.3 }), ONTOP)));
  mesh("vatRoseSepals", "Rose sepals that open (VAT)", FR, LIFE, false, n => sway(n, move(n, n("mbloom", { ...SECS, ...FLY, seed: 9, rows: 1, n0: 7, len0: 158, wid0: 78, r0: 6, vary: 0.45, a0: 92, b0: 158, cup: 0.5, ruf: 0.12, ca: 48, cb: -30, ccup: 1.1, cs: 0.6,
    ta: 0.56, tg: 0.22, to: 0.74, td: 0.55, over: 2.4, br: 6, brn: 4, late: 0.05, ga: 0.2, sp: 620, up: 0.1, drag: 2.4, grav: -520, spin: 0.7, end1: 0, sv: 10, su: 4, dark: 0.3 }), Object.assign({}, ONTOP, { uz: 374 }))));
  mesh("vatGrassRing", "Rings of grass in the wind (VAT)", 64, 3.1, false, n => n("msway", { secs: 3.1, h: 0, pow: 1.4, amt: 9, dir: 40, n: 4, wav: 1, sh: 46, ts: 2.27, hz: 2.4, calm: 4.5, down: 0.6 }, { mesh: K.merge(n, K.cyl(n, 228, 330, 42, { seg: 80, hseg: 4 }), K.cyl(n, 165, 262, 52, { seg: 64, hseg: 4 }), K.cyl(n, 112, 176, 40, { seg: 48, hseg: 4 })) }));
  mesh("vatPetalFlap", "Petal that flaps (VAT, loops)", 16, 0.8, true, n => move(n, n("mbloom", { secs: 0.8, rows: 1, n0: 1, len0: 40, wid0: 34, r0: 0, vary: 0, a0: 40, b0: 85, cup: 0.8, ruf: 0.4, ta: 0, tg: 0, to: 0, td: 0.02, over: 0, cs: 1, ca: 40, cb: 85, ccup: 0.8, br: 48, brn: 1, sv: 6, su: 4, atlas: "4", dark: 0.15 }), { ux: -15, uz: -12 }));
  T.add("vatStemSkin", "Living stem (deep green, light side, thin dark border, for MatCap)", n => {
    const r = radial(n), xy = c => [n("split", {}), c], l = n("add", {}, { a: mul(n, n("oneminus", {}, { x: xy("x") }), 0.6), b: mul(n, xy("y"), 0.4) });
    n("output", COLOR([[0, "#0c2820"], [0.25, "#1c5c3c"], [0.5, "#459a50"], [0.75, "#94d878"], [1, "#e4fcc0"]], { edge: 0 }), { value: mul(n, remap(n, l, 0.22, 0.8, { o0: 0.28, o1: 0.95 }), remap(n, r, 0.06, 0.2, { o0: 0.1 })), alpha: n("constant", { value: 1 }) });
  });
  {
    const L = old("giantrose", ["Petals that fall", "Rose, open petals", "Rose, heart", "Rose, inside of the petals", "Leaves under the rose", "Vines, growing", "Vines", "Trunk, growing", "Trunk", "Grass that stands"]), PLAY = { delay: D0, life: LIFE, blend: "mask", fout: 0 }, at = L.findIndex(l => l.name === "Rays behind the rose");
    const ST = { ...PLAY, tex: "tex:vatStemSkin", cap: true, tex2: "tex:g5StemFiber", t2m: "mul", t2b: 1.15 };
    edit(L, "Petals of the burst", { count: 90 }); edit(L, "Burst, torn heart", { life: 0.42, size: 440 }); for (const k of ["Burst, cross of light", "Burst, white heart", "Burst, red light"]) edit(L, k, { front: true }); edit(L, "Light in the flower", { front: true, delay: 1.75, life: 0.6 });
    L.splice(at, 0,
      { name: "Petals that fall (VAT)", mesh: "mesh:vatPetalFlap", tex: "tex:g5RosePetal", blend: "mask", vplay: 2.4, delay: TB + D0 + 0.02, count: 34, life: 1.45, lifeVar: 0.2, sizeVar: 0.45, s0: 1, s1: 0.7, ease: "in", pz: 420, shape: "sphere", radius: 70, vel: "radial", speed: 820, speedVar: 0.6, drag: 2.2, grav: -230, rotRand: true, spin: 200, bright: 1.1, c0: "#ffd0dc", c1: "#ff90a8", fout: 0 },
      { name: "Rose (VAT)", mesh: "mesh:vatRose", tex: "tex:g5RosePetal", ...PLAY, bk: true, cb: "#c87890", bright: 1.12 },
      { name: "Leaves under the rose (VAT)", mesh: "mesh:vatRoseSepals", tex: "tex:g5Sepal", ...PLAY },
      { name: "Vines and leaves (VAT)", mesh: "mesh:vatRoseVines", ...ST }, { name: "Trunk (VAT)", mesh: "mesh:vatRoseTrunk", ...ST });
    const g = AF.refEffects.giantrose.layers.find(l => l.name === "Grass that stands"); L.splice(L.findIndex(l => l.name === "Circle of grass"), 0, Object.assign({}, g, { name: "Grass in the wind (VAT)", mesh: "mesh:vatGrassRing" }));
    AF.refEffects.giantrosevat = Object.assign({}, AF.refEffects.giantrose, { name: "Giant rose VAT", layers: L });
  }

  /* ======== crimson bloom ======== */
  const CL = 3.3, OPEN = 0.5, CP = { secs: CL, vary: 0.25, r0: 5, ta: 0, tg: 0.34, over: 1.6, br: 2.5, brn: 3, end: "fly", ga: 0.1, gt: 0.35, tb: 2.15, late: 0.12, sp: 330, up: 0.9, drag: 1.1, grav: 40, spin: 0.03, flap: 0.15, end1: 0.6, pin: 1, foot: "u", ccup: 1.35, cup: 0.35, ruf: 0.12, sv: 14, su: 6 };
  mesh("vatBloomIn", "Lotus that blooms, inside (VAT)", 72, CL, false, n => n("mbloom", { ...CP, seed: 3, rows: 2, n0: 8, n1: 6, len0: 335, len1: 265, wid0: 180, wid1: 140, a0: 56, b0: 38, a1: 34, b1: -4, ca: 38, cb: -34, cs: 0.62, to: OPEN + 0.03, td: 0.55, wave: 0.07, dark: 0.1 }));
  mesh("vatBloomOut", "Lotus that blooms, outside (VAT)", 72, CL, false, n => n("mbloom", { ...CP, seed: 8, rows: 1, n0: 9, len0: 400, wid0: 200, a0: 84, b0: 74, ca: 46, cb: -34, cs: 0.64, to: OPEN, td: 0.6, late: 0.14, dark: 0 }));
  {
    const L = old("crimsonbloom", ["Bud", "Petals, heart", "Petals, middle", "Petals, outside"]), PLAY = { blend: "mask", delay: 0, life: CL, spin: 5, pz: 8, dis: "tex:wispHoles", d0: 0, d1: 1, dfrom: 0.74, dsoft: 0.06, dtail: 0.35, dax: "u", edge: 1.5, ce: "#ffb060", fout: 0 };
    for (const k of ["Flash", "Heart of light"]) edit(L, k, { front: true });
    L.splice(L.findIndex(l => l.name === "Long threads of light"), 0, { name: "Flower, inside (VAT)", mesh: "mesh:vatBloomIn", tex: "tex:g6PetalIn", ...PLAY, bright: 1 }, { name: "Flower, outside (VAT)", mesh: "mesh:vatBloomOut", tex: "tex:g6PetalOut", ...PLAY, bright: 1.15 });
    AF.refEffects.crimsonbloomvat = Object.assign({}, AF.refEffects.crimsonbloom, { name: "Crimson bloom VAT", layers: L });
  }
  // in the gallery, each variant stands right after the effect it comes from
  const E = AF.refEffects, all0 = Object.entries(E), at = k => all0.find(e => e[0] === k); for (const [k] of all0) delete E[k];
  for (const [k, v] of all0) { if (/^(giantrose|crimsonbloom)vat$/.test(k)) continue; E[k] = v; const w = at(k + "vat"); if (w) E[w[0]] = w[1]; }
})();
