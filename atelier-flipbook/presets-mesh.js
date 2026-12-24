/* VFX All-in-One · presets-mesh.js (v112) — every ready-made mesh of the Mesh tab ("mesh:<key>"), redrawn. Only "basic" (the empty starter) lives in mesh-core.js.
 * n(type, parameters, { input: node }) ; nodes placed by presets-layout.js. Units cm, Unreal axes: X forward, Y right, Z up. What shoots (muzzles, beams, bolts, trails) goes along +X.
 * UV rule: U along the length / around, V across. Soft ends = UV Fade → Vertex Color (alpha), to multiply with Opacity in the Unreal material. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const P = AF.meshPresets = AF.meshPresets || {};
  const add = (key, name, fn) => {
    P[key] = () => {
      const nodes = [], links = [], pos = (AF.presetLayout || {})["mesh:" + key] || [];
      const n = (type, p, ins, more) => {
        const id = nodes.length + 1, at = pos[id - 1] || [(id - 1) * 280, 40];
        nodes.push(Object.assign({ id, type, x: at[0], y: at[1], p: p || {} }, more || {}));
        Object.entries(ins || {}).forEach(([ti, s]) => links.push({ from: s.id, fo: "out", to: id, ti })); return { id };
      };
      const m = fn(n); n("meshout", {}, { mesh: m.main || m }); if (m.side) m.side.forEach(f => f()); return { name, nodes, links };
    };
  };
  const RIB = { profile: "ribbon", align: "left", facing: "fixed", up: "Z", double: true }, TUBE = { profile: "tube", facing: "follow", up: "Z" };
  const arc = (n, r, ua0, ua1, p) => n("mcarc", Object.assign({ r, ua0, ua1, n: 96, plane: "xz", uoff: 0 }, p || {}));
  const sweep = (n, c, base, p) => n("msweep", Object.assign({}, base, p), { curve: c });
  const move = (n, m, p) => n("mxform", Object.assign({ ux: 0, uy: 0, uz: 0, roll: 0, pitch: 0, yaw: 0 }, p), { mesh: m });
  const fade = (n, m, fin, fout, fside, p) => n("muvfade", Object.assign({ ch: "0", fin, fout, fside, curve: "smooth", range: "piece", write: "a", mult: true, inv: false }, p || {}), { mesh: m });
  const merge = (n, a, b, c, d) => n("mmerge", {}, Object.assign({ a, b }, c ? { c } : {}, d ? { d } : {}));
  const cyl = (n, rb, rt, h, p) => n("mcylinder", Object.assign({ rb, rt, h, seg: 64, hseg: 16, sweep: 360, open: true, pivot: "base" }, p || {}));
  const torus = (n, R, r, p) => n("mtorus", Object.assign({ R, r, seg: 96, sides: 12, sweep: 360 }, p || {}));

  /* ======== slashes and trails ======== */
  add("default", "Slash (simple)", n => sweep(n, arc(n, 100, -30, -210), RIB, { width: 46, segs: 96, wsegs: 3, shape: "taper", wStart: 0, wEnd: 0.05, taperLen: 0.5, ease: "out" }));
  // the blade bends like a bowl and a thin second streak follows it
  add("slash", "Slash", n => {
    const a = sweep(n, arc(n, 120, -10, -240), RIB, { width: 58, segs: 128, wsegs: 5, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out", twist: 0.1 }), b = sweep(n, arc(n, 134, -30, -215, { uoff: 7 }), RIB, { width: 9, segs: 96, wsegs: 1, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out", twist: 0.1 });
    return move(n, fade(n, merge(n, a, b), 0.06, 0.45, 0), { uz: 100, roll: 18 });
  });
  // v125: for a texture with a sharp edge at V = 1 (Slash Trail): the ribbon is wide in the middle and thin at both ends, the blade edge outside
  add("slashBlade", "Slash blade (crescent, edge outside)", n => move(n, sweep(n, arc(n, 128, 10, -190), RIB, { width: 78, segs: 128, wsegs: 6, shape: "taper", wStart: 0, wEnd: 0.05, taperLen: 0.5, ease: "out", twist: 0.04 }), { uz: 100 }));
  add("crescentWide", "Crescent (wide)", n => move(n, sweep(n, arc(n, 90, -20, -160), RIB, { width: 70, segs: 96, wsegs: 5, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out", twist: 0.05 }), { uz: 100 }));
  add("crescentThin", "Crescent (thin, vertical)", n => {
    const S = (r, a0, a1, width) => sweep(n, arc(n, r, a0, a1, { plane: "xy" }), RIB, { up: "X", width, segs: 128, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "inout" });
    return fade(n, merge(n, S(150, -160, -380, 20), S(162, -185, -350, 4), S(124, -200, -365, 6)), 0.08, 0.35, 0);
  });
  add("spinSlash", "Spin Slash (360°)", n => {
    const S = (r, a0, a1, width, uoff) => sweep(n, arc(n, r, a0, a1, { n: 128, uoff }), RIB, { width, segs: 128, wsegs: 4, shape: "ramp", wStart: 0, wEnd: 1, ease: "out", twist: 0.04 });
    return move(n, fade(n, merge(n, S(112, -90, -430, 54, 0), S(126, -130, -425, 7, 10), S(50, -170, -420, 12, -8)), 0.35, 0.04, 0), { uz: 100 });
  });
  // head at +X (U = 0), thin tail behind (U = 1). UV 0 = 0..1 mask, UV 1 = tiles every 100 cm for a panning noise
  add("trail", "Trail Ribbon (straight)", n => {
    const c = n("mcline", { ux0: 150, uy0: 0, uz0: 0, ux1: -150, uy1: 0, uz1: 0, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", up: "Y", roll, width: 40, segs: 64, wsegs: 2, shape: "ramp", wStart: 1, wEnd: 0.08, ease: "in" });
    return fade(n, n("muvlen", { ch: "1", along: "u", mode: "world", texel: 100, whole: true }, { mesh: merge(n, S(0), S(90)) }), 0.05, 0.6, 0.15);
  });
  // two bands turning around a character (roll 90 = the ribbon faces outward)
  add("spiral", "Magic Swirl (spiral ribbon)", n => {
    const S = (ua0, r0, r1, width) => sweep(n, n("mcspiral", { turns: 2.25, r0, r1, h: 220, res: 64, dir: "ccw", ua0 }), RIB, { align: "center", width, segs: 200, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.35, ease: "inout", roll: 90 });
    return fade(n, merge(n, S(-90, 55, 38, 34), S(90, 60, 42, 12)), 0.2, 0.3, 0);
  });

  /* ======== shock waves, rings, ground ======== */
  // a flat ring on the ground + a flared crown: the wave has some height seen from the side
  add("shockwave", "Shockwave", n => {
    const flat = n("mdisc", { ro: 160, ri: 95, seg: 128, rings: 6, orient: "up", uvmode: "radial", ustart: -90 }), crown = cyl(n, 118, 150, 30, { seg: 128, hseg: 6 }), low = cyl(n, 100, 116, 14, { seg: 128, hseg: 4 });
    return fade(n, merge(n, flat, crown, low), 0, 0, 0.35);
  });
  add("energyRing", "Energy ring (thin torus, flat)", n => merge(n, torus(n, 80, 3.2, { seg: 128 }), torus(n, 92, 0.9, { seg: 128, sides: 8 }), torus(n, 68, 0.9, { seg: 128, sides: 8 })));
  // round card (less overdraw than a square): UV 0 = flat texture, UV 1 = polar, which drives the soft rim
  add("decal", "Ground Decal (disc card)", n => fade(n, n("muvproj", { ch: "1", type: "polar", axis: "z", pc: "top", fit: "stretch" }, { mesh: n("mdisc", { ro: 150, ri: 0, seg: 64, rings: 8, orient: "up", uvmode: "planar", ustart: -90 }) }), 0, 0, 0.12, { ch: "1" }));
  // two frames, four crystals and the inner surface (planar UVs for a swirl material), base on the ground
  add("portal", "Portal (ring + surface)", n => {
    const frame = merge(n, torus(n, 100, 7, { sides: 16 }), torus(n, 114, 2.2), torus(n, 89, 1.6)), up = move(n, frame, { pitch: -90 }), disc = n("mdisc", { ro: 92, ri: 0, seg: 96, rings: 12, orient: "front", uvmode: "planar", ustart: -180 });
    const gem = (uy, uz, roll) => move(n, n("mdebchunk", { style: "ice", size: 34, ilen: 1.8, icuts: 0, ipoint: 0.6, seed: 3 }), { uy, uz, roll });
    return move(n, merge(n, up, disc, merge(n, gem(0, 114, 0), gem(0, -114, 180), gem(114, 0, 90), gem(-114, 0, -90))), { uz: 132 });
  });

  /* ======== shields, spheres, pillars ======== */
  add("dome", "Half Dome (shield / impact)", n => {
    const d = n("msphere", { r: 100, seg: 64, rings: 24, cut: 0 }), rim = n("mdisc", { ro: 128, ri: 100, seg: 64, rings: 4, orient: "up", uvmode: "radial", ustart: -90 });
    return merge(n, d, fade(n, rim, 0, 0, 0.45));
  });
  add("shieldDome", "Shield dome (half sphere, for Shield Impact)", n => merge(n, n("msphere", { r: 120, seg: 64, rings: 32, cut: 0, sweep: 360, inside: false }), torus(n, 120, 2.4), torus(n, 127, 0.9, { sides: 8 })));
  add("sphere", "Energy Sphere", n => {
    const s = n("msphere", { r: 50, seg: 64, rings: 32, cut: -90 }), r1 = move(n, torus(n, 66, 1.4, { sides: 8 }), { roll: 24, pitch: 18 }), r2 = move(n, torus(n, 74, 0.9, { sides: 8 }), { roll: -38, pitch: 12 });
    return move(n, merge(n, s, r1, r2), { uz: 78 });
  });
  add("pillar", "Aura Pillar (open cylinder)", n => fade(n, merge(n, cyl(n, 74, 58, 280, { hseg: 24 }), cyl(n, 50, 44, 230, { hseg: 24 }), cyl(n, 105, 72, 26, { hseg: 6 })), 0, 0, 0.4));
  add("auraPillar", "Aura pillar (wobbly, for Rising Aura)", n => {
    const S = (r, h, amount, seed) => n("mnoise", { amount, scale: 55, oct: 2, seed, evo: 1, mode: "normal" }, { mesh: n("mtaper", { axis: "Z", s0: 1, s1: 0.62, ease: "out" }, { mesh: cyl(n, r, r, h, { hseg: 24 }) }) });
    return fade(n, merge(n, S(62, 190, 6, 3), S(46, 150, 5, 8)), 0, 0, 0.4);
  });

  /* ======== tornado, whirlwind ======== */
  // two strands turning in the same funnel, thin at both ends
  add("tornado", "Tornado", n => {
    const S = (ua0, radius, turns) => sweep(n, n("mcspiral", { turns, r0: 10, r1: 85, h: 300, res: 64, dir: "ccw", ua0 }), TUBE, { radius, segs: 200, sides: 12, shape: "taper", wStart: 0.1, wEnd: 0.05, taperLen: 0.5, ease: "inout" });
    return merge(n, S(-90, 11, 3.5), S(90, 7.5, 3.5), S(0, 4, 4));
  });
  add("whirlwind", "Whirlwind cone (twisted, for Tornado)", n => {
    const S = (rb, rt, h, angle, seed) => n("mnoise", { amount: 5, scale: 70, oct: 2, seed, evo: 1, mode: "normal" }, { mesh: n("mtwist", { angle, axis: "Z" }, { mesh: n("mtaper", { axis: "Z", s0: rb / rt, s1: 1, ease: "in" }, { mesh: cyl(n, rt, rt, h, { hseg: 32 }) }) }) });
    return fade(n, merge(n, S(18, 95, 240, -260, 2), S(10, 62, 205, -360, 7)), 0, 0, 0.3);
  });

  /* ======== muzzle, beams, lightning: along +X, the firing direction ======== */
  add("cone", "Muzzle Cone", n => {
    const S = (rt, h, s0) => n("mtaper", { axis: "Z", s0, s1: 1, ease: "lin" }, { mesh: cyl(n, rt, rt, h, { seg: 48 }) });
    return move(n, fade(n, merge(n, S(26, 70, 0.04), S(12, 88, 0.06)), 0, 0, 0.35), { pitch: -90 });
  });
  // three double-sided cards rolled 0 / 60 / 120 degrees + one facing the shooter: reads from every angle
  add("xcards", "Muzzle X-Cards (3 planes)", n => {
    const c = n("mcline", { ux0: 0, uy0: 0, uz0: 0, ux1: 80, uy1: 0, uz1: 0, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", width: 42, segs: 8, wsegs: 2, shape: "const", roll });
    return merge(n, S(0), S(60), S(120), move(n, n("mdisc", { ro: 22, ri: 0, seg: 32, rings: 2, orient: "front", uvmode: "planar", ustart: -180 }), { ux: 14 }));
  });
  // v117: two crossed cards along +X, square like one flipbook cell: a dash or a streak drawn left to right goes forward, and reads from every side
  add("dashCards", "Dash cards along X (2 crossed planes)", n => {
    const c = n("mcline", { ux0: -200, uy0: 0, uz0: 0, ux1: 200, uy1: 0, uz1: 0, n: 2 }), S = roll => sweep(n, c, RIB, { align: "center", width: 400, segs: 4, wsegs: 2, shape: "const", roll });
    return merge(n, S(0), S(90));
  });
  // bright core + wide soft shell + a flare at the start
  add("beam", "Beam", n => {
    const c = cyl(n, 6, 6, 600, { seg: 24, hseg: 32 }), shell = n("mnoise", { amount: 3, scale: 80, oct: 2, seed: 4, mode: "normal" }, { mesh: cyl(n, 17, 17, 600, { seg: 32, hseg: 48 }) }), flare = n("mtaper", { axis: "Z", s0: 1, s1: 0.45, ease: "out" }, { mesh: cyl(n, 38, 38, 60, { seg: 32 }) });
    return move(n, fade(n, merge(n, c, shell, flare), 0, 0, 0.12), { pitch: -90 });
  });
  add("helixBeam", "Beam (double helix)", n => {
    const S = (ua0, r, radius, turns) => sweep(n, n("mcspiral", { turns, r0: r, r1: r, h: 600, res: 40, dir: "ccw", ua0 }), TUBE, { radius, segs: 256, sides: 8, shape: "taper", wStart: 0.05, wEnd: 0.05, taperLen: 0.2, ease: "out" });
    return move(n, merge(n, cyl(n, 7, 7, 600, { seg: 24, hseg: 8 }), S(-90, 18, 3, 4), S(-270, 18, 3, 4), S(0, 27, 1, 5)), { pitch: -90 });
  });
  // a main bolt and two branches: bent curves (not a bent tube), so the thickness stays clean
  add("lightning", "Lightning Bolt (jagged)", n => {
    const S = (a, b, amt, size, seed, radius, pin1) => sweep(n, n("mcnoise", { amt, size, seed, pin0: 0, pin1, resample: true, n: 26 }, { curve: n("mcline", { ux0: a[0], uy0: a[1], uz0: a[2], ux1: b[0], uy1: b[1], uz1: b[2], n: 2 }) }), TUBE, { radius, segs: 160, sides: 6, shape: "taper", wStart: 0.5, wEnd: 0, taperLen: 0.5, ease: "out" });
    return move(n, merge(n, S([-200, 0, 0], [200, 0, 0], 42, 90, 7, 4, 0), S([-60, 0, 0], [90, 55, 85], 26, 60, 3, 2.2, 0.3), S([30, 0, 0], [150, -60, -70], 24, 55, 12, 1.8, 0.3)), { uz: 100 });
  });

  /* ======== animated: export as a VAT ======== */
  // still 5 × 5 points per wing (50 vertices): only narrower at the body, so the outline is a wing and the bounds do not change
  add("butterfly", "Butterfly wings flapping (VAT)", n => {
    const w = n("mtaper", { axis: "Y", s0: 1, s1: 0.45, ease: "out" }, { mesh: n("mplane", { w: 40, h: 30, sx: 4, sy: 4, orient: "up" }) }), side = move(n, w, { uy: -20 });
    const flap = n("mxform", { ux: 0, uy: 0, uz: 0, roll: 0, pitch: 0, yaw: 0 }, { mesh: side }, { anim: { roll: { mode: "osc", a: -55, b: 55, cycles: 2, phase: 0, ease: "smooth", keys: [] } } });
    return merge(n, flap, move(n, flap, { usy: -1 }));
  });
  add("pipeBulge", "Pipe with water bulge (VAT)", n => {
    const c = n("mcedit", { pts: [[-0.95, -0.35, 1], [-0.5, 0.35, 1], [0, 0, 1], [0.5, -0.35, 1], [0.95, 0.35, 1]], mode: "smooth", res: 24, size: 300, plane: "xz", uePlane: true, closed: false }), t = sweep(n, c, TUBE, { radius: 11, segs: 180, sides: 24, shape: "const" });
    return move(n, n("mbulge", { along: "auto", scale: 1.9, width: 0.17, motion: "auto", cycles: 1, count: 1, pin: 0.05 }, { mesh: t, path: c }), { uz: 40 });
  });
  add("vineWrap", "Vines growing around a character (VAT)", n => {
    const V = (p, radius, t0, t1) => { const c = n("mcvine", p), m = sweep(n, c, TUBE, { radius, segs: 220, sides: 8, shape: "ramp", wStart: 1.5, wEnd: 0.4, ease: "lin" }); return n("mgrow", { motion: "grow", t0, t1, ease: "out", tip: 0.1, grow2: 0.35, thin: 0.55 }, { mesh: m, path: c }); };
    const m = merge(n, V({ seed: 1, ua0: 0, turns: 2.2, crawl: 160 }, 3.8, 0, 0.8), V({ seed: 7, ua0: 180, turns: 2.6, r0: 38, r1: 20, h: 150, crawl: 120 }, 2.9, 0.12, 0.92), V({ seed: 12, ua0: 90, turns: 3.4, r0: 36, r1: 23, h: 165, crawl: 140, wob: 12 }, 1.6, 0.2, 1));
    return { main: m, side: [() => n("mwitness", { src: "man", alpha: 0.45 })] };
  });
  add("rootTravel", "Root crawling toward a target (VAT)", n => {
    const V = (uy0, amt, seed, radius, t0, slen) => { const c = n("mcnoise", { amt, size: 70, seed, pin0: 0.05, pin1: 0, n: 160 }, { curve: n("mcline", { ux0: -300, uy0, uz0: 0, ux1: 0, uy1: 0, uz1: 0, n: 64 }) }), m = sweep(n, c, TUBE, { radius, segs: 180, sides: 8, shape: "const" }); return n("mgrow", { motion: "travel", slen, t0, t1: 1, ease: "inout", tip: 0.14 }, { mesh: m, path: c }); };
    return { main: merge(n, V(0, 18, 3, 5, 0, 0.5), V(14, 26, 9, 2.6, 0.04, 0.4), V(-16, 24, 21, 2, 0.08, 0.35)), side: [() => n("mwitness", { src: "man", alpha: 0.4 })] };
  });

  /* ======== debris ======== */
  const MAN = n => [() => n("mwitness", { src: "man", ux: -170, alpha: 0.4 })];
  const debris = (n, p) => n("mdebris", Object.assign({ svar: 0.75, pvar: 0.45 }, p));
  add("rockBurst", "Rock debris burst (VAT)", n => ({ main: debris(n, { layout: "burst", style: "stone", count: 22, size: 48, sdetail: 0, cuts: 13, height: 180, air: 0.42, spread: 42, bounces: 2, bounce: 0.32, spin: 2, stagger: 0.05, seed: 4 }), side: MAN(n) }));
  add("snowBurst", "Snow impact debris (VAT)", n => ({ main: debris(n, { layout: "burst", style: "snow", count: 24, size: 40, flat: 0.12, height: 130, air: 0.42, spread: 62, bounces: 0, bounce: 0.05, spin: 1, end: "shrink", t1: 0.6, stagger: 0.07, seed: 2 }), side: MAN(n) }));
  add("iceBurst", "Ice shards burst (VAT)", n => ({ main: debris(n, { layout: "burst", style: "ice", count: 20, size: 56, ilen: 2.8, ipoint: 0.7, height: 180, air: 0.4, spread: 46, bounces: 1, bounce: 0.25, spin: 2, end: "sink", t1: 0.8, seed: 5 }), side: MAN(n) }));
  add("rubblePile", "Rubble pile (stones)", n => debris(n, { layout: "pile", style: "stone", count: 44, size: 34, radius: 85, svar: 0.85, sdetail: 1, cuts: 14, seed: 6 }));
  add("rockChunk", "Rock chunk (Niagara mesh particle)", n => n("mdebchunk", { style: "stone", size: 40, sdetail: 2, cuts: 14, depth: 0.4, rough: 0.02, seed: 1 }));
  add("snowClump", "Snow clump (Niagara mesh particle)", n => n("mdebchunk", { style: "snow", size: 30, flat: 0.12, ndetail: 4, nlumps: 0.2, ncuts: 3, ncrumb: 0.03, seed: 1 }));
  add("iceShard", "Ice shard (Niagara mesh particle)", n => n("mdebchunk", { style: "ice", size: 42, ilen: 2.6, ipoint: 0.8, seed: 3 }));
  add("campLogs", "Campfire logs and stones", n => {
    const log = (seed, a, lean) => move(n, n("mnoise", { amount: 1.2, scale: 14, oct: 2, seed, mode: "normal" }, { mesh: cyl(n, 5.5, 4.5, 58, { seg: 12, hseg: 8, open: false }) }), { ux: -26 * Math.cos(a * Math.PI / 180), uy: -26 * Math.sin(a * Math.PI / 180), uz: 3, pitch: -lean * Math.cos(a * Math.PI / 180), roll: lean * Math.sin(a * Math.PI / 180) });
    const stone = i => { const q = i * 40 * Math.PI / 180, r = 46 + (i * 5 % 4); return move(n, n("mdebchunk", { style: "stone", size: 17 + (i * 7 % 5) * 1.6, sdetail: 1, cuts: 12, pivot: "bottom", seed: i + 3 }), { ux: Math.cos(q) * r, uy: Math.sin(q) * r, uz: -2, yaw: i * 77 }); };
    const all = [0, 1, 2, 3, 4].map(i => log(i + 1, i * 72 + 12, 58)).concat([0, 1, 2, 3, 4, 5, 6, 7, 8].map(stone)); let m = null;
    for (let i = 0; i < all.length; i += 3) { const g = all.slice(i, i + 3); m = m ? merge(n, m, ...g) : merge(n, ...g); } return m;
  });
  add("torchStick", "Torch handle", n => merge(n, cyl(n, 3, 4.2, 118, { seg: 12, hseg: 6, open: false }), move(n, cyl(n, 6, 8.5, 17, { seg: 12, open: false }), { uz: 108 })));
  // v125: spikes of ice coming out of the ground, the tallest in the middle, the others leaning outward
  add("iceSpikes", "Ice spikes on the ground", n => {
    const S = (seed, size, x, y, lean, dir) => move(n, move(n, n("mdebchunk", { style: "ice", size, ilen: 3.4, ipoint: 0.85, seed }), { pitch: 90, uz: size * 0.42 }), { ux: x, uy: y, uz: -6, roll: lean * Math.sin(dir * Math.PI / 180), pitch: -lean * Math.cos(dir * Math.PI / 180) });
    const ring = (k, r, size, lean, turn) => Array.from({ length: k }, (_, i) => { const a = turn + i * 360 / k + (i % 2 ? 14 : -9), q = a * Math.PI / 180, z = size * (0.8 + 0.4 * ((i * 7 + k) % 5) / 5); return S(i * 3 + k, z, Math.cos(q) * r, Math.sin(q) * r, lean, a); });
    const all = [S(2, 150, 0, 0, 4, 40), ...ring(4, 26, 105, 22, 20), ...ring(7, 58, 66, 42, 0)]; let m = null;
    for (let i = 0; i < all.length; i += 3) { const g = all.slice(i, i + 3); m = m ? merge(n, m, ...g) : merge(n, ...g); } return m;
  });
  add("debrisRow", "Debris variations (row, one FBX per chunk)", n => debris(n, { layout: "row", style: "stone", count: 6, size: 34, sdetail: 1, cuts: 14, svar: 0.45, gap: 14, seed: 3 }));
  // each chunk shows another cell of a 2×2 texture atlas (moss, cracks, snow…)
  add("debrisAtlas", "Debris, a random atlas cell per chunk (UV Atlas per Piece)", n => n("muvpiece", { ch: "0", cols: 2, rows: 2, order: "rand", fit: true, inset: 0.01, seed: 2 }, { mesh: debris(n, { layout: "pile", style: "stone", count: 18, size: 32, radius: 60, svar: 0.7, cuts: 13, seed: 3 }) }));
  AF.meshKit = { add, arc, sweep, move, fade, merge, cyl, torus, RIB };   // for presets-ref.js
})();
