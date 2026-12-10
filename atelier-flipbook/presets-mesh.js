/* Atelier Flipbook · presets-mesh.js — standard VFX mesh presets (see mesh-core.js for the format).
 * Owner: mesh presets. Units cm, Y-up. UV rule: U along the length / around, V across.
 * Shown in the Mesh tab menu as "mesh:<key>". The 5 base presets (default, slash, shockwave, tornado, beam) live in mesh-geo.js. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const P = AF.meshPresets = AF.meshPresets || {};
  const N = (id, type, x, y, p) => ({ id, type, x, y, p: p || {} });
  const out = (id, x, y) => N(id, "meshout", x, y);
  const L = (from, to, ti) => ({ from, fo: "out", to, ti: ti || "mesh" });
  const X = i => i * 280;   // column spacing of the graph layout

  /* ---- Animated (export it as a VAT: Export > Export VAT) ---- */
  P.butterfly = () => ({ name: "Butterfly wings flapping (VAT)", nodes: [
      N(1, "mplane", X(0), 40, { w: 40, h: 30, sx: 4, sy: 4, orient: "up" }),
      N(2, "mxform", X(1), 40, { tx: 20 }),
      Object.assign(N(3, "mxform", X(2), 40, { rz: 0 }), { anim: { rz: { mode: "osc", a: -55, b: 55, cycles: 2, phase: 0, ease: "smooth", keys: [] } } }),
      N(4, "mxform", X(3), 220, { sx: -1 }),
      N(5, "mmerge", X(4), 40),
      out(6, X(5), 40)],
    links: [L(1, 2), L(2, 3), L(3, 4), L(3, 5, "a"), L(4, 5, "b"), L(5, 6)] });

  /* ---- Shields / volumes ---- */
  P.dome = () => ({ name: "Half Dome (shield / impact)", nodes: [
      N(1, "msphere", X(0), 40, { r: 100, seg: 48, rings: 12, cut: 0 }),
      out(2, X(1), 40)],
    links: [L(1, 2)] });

  P.sphere = () => ({ name: "Energy Sphere", nodes: [
      N(1, "msphere", X(0), 40, { r: 50, seg: 32, rings: 16, cut: -90 }),
      N(2, "mxform", X(1), 40, { ty: 50 }),
      out(3, X(2), 40)],
    links: [L(1, 2), L(2, 3)] });

  P.pillar = () => ({ name: "Aura Pillar (open cylinder)", nodes: [
      N(1, "mcylinder", X(0), 40, { rb: 70, rt: 55, h: 280, seg: 32, hseg: 4, open: true, pivot: "base" }),
      out(2, X(1), 40)],
    links: [L(1, 2)] });

  /* ---- Muzzle flash ---- */
  // apex at the origin, opening toward +X (the firing direction)
  P.cone = () => ({ name: "Muzzle Cone", nodes: [
      N(1, "mcylinder", X(0), 40, { rb: 0, rt: 22, h: 70, seg: 24, hseg: 4, open: true, pivot: "base" }),
      N(2, "mxform", X(1), 40, { rz: -90 }),
      out(3, X(2), 40)],
    links: [L(1, 2), L(2, 3)] });

  // three double-sided cards along +X, rolled 0 / 60 / 120 degrees: reads from every angle
  P.xcards = () => {
    const card = roll => ({ profile: "ribbon", width: 40, segs: 2, wsegs: 1, shape: "const", up: "y", roll, double: true });
    return { name: "Muzzle X-Cards (3 planes)", nodes: [
        N(1, "mcline", X(0), 160, { x0: 0, y0: 0, z0: 0, x1: 80, y1: 0, z1: 0, n: 2 }),
        N(2, "msweep", X(1), 0, card(0)),
        N(3, "msweep", X(1), 160, card(60)),
        N(4, "msweep", X(1), 320, card(120)),
        N(5, "mmerge", X(2), 160),
        out(6, X(3), 160)],
      links: [L(1, 2, "curve"), L(1, 3, "curve"), L(1, 4, "curve"), L(2, 5, "a"), L(3, 5, "b"), L(4, 5, "c"), L(5, 6)] };
  };

  /* ---- Trails / slashes ---- */
  // head at +X (U = 0), thin tail at -X (U = 1). UV 0 = 0..1 mask, UV 1 = tiles every 100 cm for a panning noise.
  P.trail = () => ({ name: "Trail Ribbon (straight)", nodes: [
      N(1, "mcline", X(0), 40, { x0: 150, y0: 0, z0: 0, x1: -150, y1: 0, z1: 0, n: 2 }),
      N(2, "msweep", X(1), 40, { profile: "ribbon", width: 40, segs: 32, wsegs: 1, shape: "ramp", wStart: 1, wEnd: 0.15, ease: "in", up: "z", double: true }),
      N(3, "muvlen", X(2), 40, { ch: "1", along: "u", mode: "world", texel: 100, whole: true }),
      out(4, X(3), 40)],
    links: [L(1, 2, "curve"), L(2, 3), L(3, 4)] });

  // wide crescent lying flat: outer edge = the arc, thick in the middle, pointed ends
  P.crescentWide = () => ({ name: "Crescent (wide)", nodes: [
      N(1, "mcarc", X(0), 40, { r: 90, a0: -70, a1: 70, n: 64, plane: "xz" }),
      N(2, "msweep", X(1), 40, { profile: "ribbon", width: 70, align: "left", segs: 64, wsegs: 2, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "out", double: true }),
      N(3, "mxform", X(2), 40, { ty: 100 }),
      out(4, X(3), 40)],
    links: [L(1, 2, "curve"), L(2, 3), L(3, 4)] });

  // thin overhead swing in the front plane (faces the camera)
  P.crescentThin = () => ({ name: "Crescent (thin, vertical)", nodes: [
      N(1, "mcarc", X(0), 40, { r: 150, a0: -20, a1: 200, n: 96, plane: "xy" }),
      N(2, "msweep", X(1), 40, { profile: "ribbon", width: 16, align: "left", segs: 96, wsegs: 1, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.5, ease: "inout", up: "z", double: true }),
      out(3, X(2), 40)],
    links: [L(1, 2, "curve"), L(2, 3)] });

  // 330 degree spin attack, grows from nothing to full width
  P.spinSlash = () => ({ name: "Spin Slash (360°)", nodes: [
      N(1, "mcarc", X(0), 40, { r: 110, a0: 0, a1: 330, n: 96, plane: "xz" }),
      N(2, "msweep", X(1), 40, { profile: "ribbon", width: 50, align: "left", segs: 96, wsegs: 2, shape: "ramp", wStart: 0, wEnd: 1, ease: "out", double: true }),
      N(3, "mxform", X(2), 40, { ty: 100 }),
      out(4, X(3), 40)],
    links: [L(1, 2, "curve"), L(2, 3), L(3, 4)] });

  // band wrapping around a cylinder (roll 90 = the ribbon faces outward)
  P.spiral = () => ({ name: "Magic Swirl (spiral ribbon)", nodes: [
      N(1, "mcspiral", X(0), 40, { turns: 2.5, r0: 45, r1: 45, h: 220, res: 48, dir: "ccw" }),
      N(2, "msweep", X(1), 40, { profile: "ribbon", width: 35, segs: 192, wsegs: 1, shape: "taper", wStart: 0, wEnd: 0, taperLen: 0.25, ease: "inout", facing: "fixed", up: "y", roll: 90, double: true }),
      out(3, X(2), 40)],
    links: [L(1, 2, "curve"), L(2, 3)] });

  // lightning bolt: thin tube + 3D noise, then stretched across (Y, Z) so the zigzag gets tall
  // without the noise folding the tube along its length. Reads from every angle.
  P.lightning = () => ({ name: "Lightning Bolt (jagged)", nodes: [
      N(1, "mcline", X(0), 40, { x0: -200, y0: 0, z0: 0, x1: 200, y1: 0, z1: 0, n: 2 }),
      N(2, "msweep", X(1), 40, { profile: "tube", radius: 1.5, segs: 160, sides: 6, shape: "taper", wStart: 0.2, wEnd: 0.2, taperLen: 0.3, ease: "out" }),
      N(3, "mnoise", X(2), 40, { amount: 25, scale: 60, oct: 3, seed: 7, mode: "xyz" }),
      N(4, "mxform", X(3), 40, { ty: 100, sy: 3, sz: 3 }),
      out(5, X(4), 40)],
    links: [L(1, 2, "curve"), L(2, 3), L(3, 4), L(4, 5)] });

  /* ---- Beams ---- */
  // core tube + two helix strands, along +X from 0 to 600 cm
  P.helixBeam = () => {
    const strand = a0 => ({ turns: 4, r0: 16, r1: 16, h: 600, a0, res: 32, dir: "ccw" });
    const tube = { profile: "tube", radius: 3, segs: 256, sides: 8, shape: "taper", wStart: 0.2, wEnd: 0.2, taperLen: 0.1, ease: "out", facing: "follow" };
    return { name: "Beam (double helix)", nodes: [
        N(1, "mcylinder", X(1), 0, { rb: 9, rt: 9, h: 600, seg: 16, hseg: 1, open: true, pivot: "base" }),
        N(2, "mcspiral", X(0), 160, strand(0)),
        N(3, "msweep", X(1), 160, tube),
        N(4, "mcspiral", X(0), 320, strand(180)),
        N(5, "msweep", X(1), 320, Object.assign({}, tube)),
        N(6, "mmerge", X(2), 160),
        N(7, "mxform", X(3), 160, { rz: -90 }),
        out(8, X(4), 160)],
      links: [L(2, 3, "curve"), L(4, 5, "curve"), L(1, 6, "a"), L(3, 6, "b"), L(5, 6, "c"), L(6, 7), L(7, 8)] };
  };

  /* ---- Ground / portals ---- */
  // round card: less overdraw than a square quad for a round texture
  P.decal = () => ({ name: "Ground Decal (disc card)", nodes: [
      N(1, "mdisc", X(0), 40, { ro: 150, ri: 0, seg: 32, rings: 1, orient: "up", uvmode: "planar" }),
      out(2, X(1), 40)],
    links: [L(1, 2)] });

  // standing ring frame + inner surface (planar UVs for a swirl material), base on the ground
  P.portal = () => ({ name: "Portal (ring + surface)", nodes: [
      N(1, "mtorus", X(0), 0, { R: 100, r: 7, seg: 64, sides: 12 }),
      N(2, "mxform", X(1), 0, { rx: 90 }),
      N(3, "mdisc", X(1), 180, { ro: 100, ri: 0, seg: 64, rings: 1, orient: "front", uvmode: "planar" }),
      N(4, "mmerge", X(2), 80),
      N(5, "mxform", X(3), 80, { ty: 107 }),
      out(6, X(4), 80)],
    links: [L(1, 2), L(2, 4, "a"), L(3, 4, "b"), L(4, 5), L(5, 6)] });

  /* ---- v80: meshes for the newer flipbooks (Tornado, Aura, Shield, Shards) ---- */
  // open cone, wider at the top, twisted: put the Tornado flipbook or a panning streak texture on it
  P.whirlwind = () => ({ name: "Whirlwind cone (twisted, for Tornado)", nodes: [
      N(1, "mcylinder", X(0), 40, { rb: 18, rt: 90, h: 240, seg: 48, hseg: 24, sweep: 360, open: true, pivot: "base" }),
      N(2, "mtwist", X(1), 40, { angle: 220, axis: "y" }),
      N(3, "muvfade", X(2), 40, { ch: "1", fin: 0.12, fout: 0.3, fside: 0, curve: "smooth", range: "piece", write: "a", mult: true, inv: false }),
      out(4, X(3), 40)],
    links: [L(1, 2), L(2, 3), L(3, 4)] });
  // straight open cylinder that narrows at the top and wobbles: Rising Aura / Heal flipbooks around a character
  P.auraPillar = () => ({ name: "Aura pillar (wobbly, for Rising Aura)", nodes: [
      N(1, "mcylinder", X(0), 40, { rb: 60, rt: 60, h: 180, seg: 48, hseg: 16, sweep: 360, open: true, pivot: "base" }),
      N(2, "mtaper", X(1), 40, { axis: "y", s0: 1, s1: 0.7, ease: "out" }),
      N(3, "mnoise", X(2), 40, { amount: 4, scale: 60, oct: 2, seed: 3, evo: 1, mode: "normal" }),
      N(4, "muvfade", X(3), 40, { ch: "1", fin: 0.05, fout: 0.45, fside: 0, curve: "smooth", range: "piece", write: "a", mult: true, inv: false }),
      out(5, X(4), 40)],
    links: [L(1, 2), L(2, 3), L(3, 4), L(4, 5)] });
  // half sphere for the Shield Impact (Hex) flipbook
  P.shieldDome = () => ({ name: "Shield dome (half sphere, for Shield Impact)", nodes: [
      N(1, "msphere", X(0), 40, { r: 120, seg: 48, rings: 24, cut: 0, sweep: 360, inside: false }),
      out(2, X(1), 40)],
    links: [L(1, 2)] });
  // flat energy ring for Plasma Orb trails or Magic Circle rims
  P.energyRing = () => ({ name: "Energy ring (thin torus, flat)", nodes: [
      N(1, "mtorus", X(0), 40, { R: 80, r: 3, seg: 96, sides: 8, sweep: 360 }),
      out(2, X(1), 40)],
    links: [L(1, 2)] });
})();
