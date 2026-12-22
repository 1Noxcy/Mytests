/* VFX All-in-One · ex-ink.js (v117, v118, v121) — ready-made ink examples and the pages of the ink nodes in the Nodes guide.
 * Ink is black: its Output is Color + alpha, for a Translucent material (Additive cannot darken). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, FP = AF.flipbookPresets = AF.flipbookPresets || {}, TP = AF.texturePresets = AF.texturePresets || {};
  if (!AF.presetGraph) return;
  const INK = [[0, "#040408"], [1, "#040408"]];   // v121: the same black up to the transparent edge. A lighter start draws a pale rim around the ink on a dark background
  const OUT = more => Object.assign({ lo: 0.015, hi: 0.95, gamma: 1, edge: 0.03, alphaMode: "color", ramp: INK }, more || {});
  const S84 = { cols: 8, rows: 4, cell: 256, fps: 30, quality: 2 };
  const flip = (key, name, mode, more, fn) => { FP[key] = AF.presetGraph(key, Object.assign({ name, mode }, S84, more), fn); };
  const tex = (key, name, fn) => { TP[key] = AF.presetGraph("tex:" + key, { name, cell: 1024, output: "image" }, fn); };

  flip("inkDash", "Ink dash 8×4 (Ink Smoke)", "oneshot", {}, n => {
    const s = n("ik_smoke", { form: "dash", play: "once", len: 0.86, wid: 0.135, curl: 0.42, curls: 3, det: 0.4, stretch: 2.6, spread: 1.3, threads: 14, wispy: 0.75, dens: 5, draw: 0.3, life: 0.8, seed: 3 });
    const d = n("ik_splat", { size: 0, drops: 0.2, dsize: 0.5, reach: 0.55, el: 2, angle: 0, damt: 1, offX: -0.3, bleed: 0, wash: 0, rough: 0.1, grow: "life", gtime: 0.35, seed: 8 });
    const f = n("curve", { v0: 1.2, v1: 0, delay: 0.25, dur: 0.4, ease: "in" }), k = n("mul", {}, { a: d, b: f }), m = n("max", {}, { a: s, b: k });
    n("output", OUT(), { value: m });
  });
  flip("inkTrail", "Ink trail, flows forever 8×4 (Ink Smoke)", "loop", { fps: 24 }, n => {
    const s = n("ik_smoke", { form: "dash", play: "flow", len: 0.88, wid: 0.13, curl: 0.42, curls: 3, det: 0.35, stretch: 2.5, spread: 1.6, threads: 12, wispy: 0.75, dens: 4.5, seed: 3 });
    n("output", OUT(), { value: s });
  });
  flip("inkPlume", "Ink rising like smoke 8×4 (Ink Smoke)", "loop", { fps: 20 }, n => {
    const s = n("ik_smoke", { form: "dash", play: "flow", angle: -90, len: 0.9, wid: 0.055, curl: 0.3, curls: 4, det: 0.4, stretch: 1.5, spread: 4, threads: 12, wispy: 0.7, dens: 4, seed: 3 });
    n("output", OUT(), { value: s });
  });
  flip("inkPuff", "Ink puff 8×4 (Ink Smoke + Ink Splat)", "oneshot", {}, n => {
    const s = n("ik_smoke", { form: "burst", play: "once", len: 0.64, curl: 0.17, curls: 3, det: 0.15, stretch: 1, threads: 6, soft: 0.9, wispy: 0.7, dens: 4.5, draw: 0.22, life: 1, seed: 3 });
    const d = n("ik_splat", { size: 0.05, needles: 14, nlen: 2, drops: 0.5, dsize: 0.7, reach: 0.42, el: 1, bleed: 0, wash: 0, grow: "life", gtime: 0.22, seed: 11 });
    const f = n("curve", { v0: 1.3, v1: 0, delay: 0.2, dur: 0.35, ease: "in" }), k = n("mul", {}, { a: d, b: f }), m = n("max", {}, { a: s, b: k });
    n("output", OUT(), { value: m });
  });
  flip("inkRing", "Ink shockwave 8×4 (Ink Smoke)", "oneshot", {}, n => {
    const s = n("ik_smoke", { form: "ring", play: "once", len: 0.85, wid: 0.075, curl: 0.13, curls: 6, det: 0.15, stretch: 1, spread: 1.4, threads: 10, soft: 0.9, wispy: 0.6, dens: 4.5, draw: 0.5, life: 1, seed: 6 });
    n("output", OUT(), { value: s });
  });
  flip("inkSlash", "Ink slash that turns to smoke 8×4 (Brush Stroke + Ink Smoke)", "oneshot", {}, n => {
    const b = n("ik_brush", { len: 1.05, wid: 0.2, bend: 150, t0: 0.35, t1: 0.7, hairs: 22, dry: 0.65, edge: 0.6, spat: 0.25, offY: -0.13, grow: "life", draw: 0.22, hold: 1, seed: 2 });
    const s = n("ik_smoke", { form: "in", play: "once", curl: 0.1, curls: 4, det: 0.5, stretch: 1.8, threads: 14, wispy: 0.55, dens: 5, life: 1, seed: 5 }, { x: b });
    n("output", OUT(), { value: s });
  });
  flip("inkRune", "Rune dissolving into ink 8×4 (Text + Ink Smoke)", "oneshot", {}, n => {
    const t = n("tx_text", { text: "f", font: "runes", lay: "line", size: 0.5, stroke: 0.1 }), b = n("ik_bleed", { radius: 9, amt: 0.5, fib: 0.8, wash: 0.15, rim: 0.1, seed: 3 }, { x: t });
    const s = n("ik_smoke", { form: "in", play: "once", curl: 0.24, curls: 3, det: 0.5, stretch: 1, dy: 0.12, threads: 16, wispy: 0.65, dens: 4.5, life: 1, seed: 9 }, { x: b });
    n("output", OUT(), { value: s });
  });
  flip("inkSplatAtlas", "Ink stains atlas 2×2 (Random atlas, Ink Splat)", "loop", { cols: 2, rows: 2, cell: 512, fps: 8, vary: true, stillT: 0, varyMoment: 0 }, n => {
    const d = n("ik_splat", { size: 0.13, wob: 0.6, needles: 15, nlen: 0.9, drops: 0.55, reach: 0.38, wash: 0.35, bleed: 0.12, seed: 4 });
    n("output", OUT(), { value: d });
  });
  flip("inkWispAtlas", "Ink wisps atlas 4×4 (Random atlas, Ink Smoke)", "loop", { cols: 4, rows: 4, cell: 512, fps: 8, vary: true, stillT: 0.5, varyMoment: 0 }, n => {
    const s = n("ik_smoke", { form: "dash", play: "once", len: 0.86, wid: 0.12, curl: 0.4, curls: 3, det: 0.25, stretch: 2.2, spread: 1.6, threads: 10, wispy: 0.8, soft: 0.6, dens: 4.5, draw: 0.3, life: 0.8, seed: 3 });
    n("output", OUT(), { value: s });
  });
  flip("inkImpact", "Ink stain that hits a wall and drips 8×4 (Ink Splat)", "oneshot", {}, n => {
    const d = n("ik_splat", { size: 0.12, needles: 16, nlen: 0.9, drops: 0.5, reach: 0.33, drips: 6, dlen: 0.4, offY: 0.12, wash: 0.5, bleed: 0.2, grow: "life", gtime: 0.14, seed: 4 }), f = n("curve", { v0: 1, v1: 0, delay: 0.72, dur: 0.27, ease: "inout" }), k = n("mul", {}, { a: d, b: f });
    n("output", OUT(), { value: k });
  });

  tex("inkStain", "Ink stain with drips (decal, Ink Splat)", n => {
    const d = n("ik_splat", { size: 0.15, wob: 0.7, needles: 18, nlen: 0.9, drops: 0.6, reach: 0.36, drips: 7, dlen: 0.4, offY: 0.1, wash: 0.6, bleed: 0.25, seed: 5 });
    n("output", OUT({ edge: 0.02 }), { value: d });
  });
  tex("inkStroke", "Dry brush stroke (Brush Stroke, for a slash mesh)", n => {
    const b = n("ik_brush", { len: 0.92, wid: 0.34, hairs: 34, dry: 0.75, edge: 0.6, spat: 0.25, t0: 0.12, t1: 0.35, seed: 6 });
    n("output", OUT({ lo: 0, hi: 1, edge: 0.02 }), { value: b });
  });
  tex("inkEnso", "Ensō circle on wet paper (Brush Stroke + Ink Bleed)", n => {
    const b = n("ik_brush", { len: 1.95, wid: 0.13, bend: 335, angle: 25, hairs: 26, dry: 0.7, edge: 0.5, spat: 0.2, t0: 0.05, t1: 0.3, seed: 4 });
    const w = n("ik_bleed", { radius: 16, amt: 0.75, fib: 0.7, wash: 0.22, rim: 0.3, seed: 2 }, { x: b });
    n("output", OUT({ lo: 0, hi: 1, edge: 0.02 }), { value: w });
  });

  /* ready-made effect (Effect space): a dash toward +X, the front of an Unreal character */
  AF.inkEffects = {
    inkdash: { name: "Ink dash", dur: 1.3, bg: "paper", layers: [
      { name: "Dash", mesh: "mesh:dashCards", tex: "inkDash", life: 0.85, mscale: 1.15, s0: 1, s1: 1.04, px: 150, pz: 95, blend: "alpha", sub: "life", fout: 0.1 },
      { name: "Wisps", mesh: "mesh:dashCards", tex: "inkDash", delay: 0.06, life: 1.1, mscale: 0.85, s0: 0.9, s1: 1.2, px: 90, pz: 80, roll: 40, blend: "alpha", alpha: 0.5, sub: "life", fout: 0.2 },
      { name: "Burst at the start", tex: "inkPuff", life: 0.95, size: 230, s0: 0.8, s1: 1.1, px: -110, pz: 90, rotRand: true, blend: "alpha", sub: "life", fout: 0.1 },
      { name: "Stain on the ground", tex: "tex:inkStain", life: 1.25, size: 210, s0: 0.85, s1: 1, px: -110, pz: 1, align: "ground", blend: "alpha", alpha: 0.9, fin: 0.04, fout: 0.35 } ] }
  };
  Object.assign(AF.nodeGuide = AF.nodeGuide || {}, {
    ik_smoke: "The ink dash of a ninja: Form Dash, Draw time 0.3, Curl 0.4, Stretch 2.6, in a One-shot flipbook on a sprite placed behind the character. Life = Flows forever gives the trail that follows a projectile. Plug a rune or a slash into Shape and it dissolves into smoke. For wisps picked at random by each particle, choose Random atlas: every cell gets its own Seed (example Ink wisps atlas 4×4). Pack Body and Threads in two channels to color them separately in Unreal. Translucent material, never Additive: black ink would be invisible. The color of the ink is the ramp of the Output: keep its first color as dark as the last one, or a pale rim shows on a dark background.",
    ik_splat: "Stains for an ink style: a 2×2 Random atlas so every hit is different, a decal on the ground, a stain that runs down a wall (Drips). With Size 0 only the drops are left: put them in front of a dash, with Throw 1.",
    ik_brush: "An ink slash: Bend 150, Drawing = Draws itself. The finished stroke at 1024 px is a texture for a slash mesh (Sweep once along U in the Effect space). Bend 335 draws an ensō circle for a magic seal.",
    ik_bleed: "Text, a rune or a stroke drunk by wet paper: put it just before the Output. Over the life, the halo grows: a title card, a map, a seal being printed."
  });
})();
