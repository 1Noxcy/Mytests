/* VFX All-in-One · presets-erosion.js (v143) — erosion maps made with the Erosion Map node: gray textures that a material eats away.
 * Their Texture Output has Erosion set to "Plays in a loop": the Combined result shows them being eaten. The seamless ones also serve as the Dissolve texture of a layer in the Effect workspace. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {}, T = AF.texKit; if (!T) return;
  const { MASK, WRAP } = T, map = (n, p, ins) => n("er_map", p, ins), out = (n, v) => n("output", MASK({ edge: 0 }), { value: v });
  const play = (pvc, more) => Object.assign({ pve: "play", pvs: 0.04, pvw: 0.12, pvc }, more), tile = (pvc, more) => Object.assign({}, WRAP, play(pvc, more));

  /* ======== seamless ======== */
  T.add("erLiquid", "Erosion map · Liquid (holes, threads, drops)", n => out(n, map(n, { holes: 5, seed: 1 })), tile("water"));
  T.add("erThreads", "Erosion map · Liquid threads along U (splash, slash)", n => out(n, map(n, { holes: 5, stretch: 5, drops: 0.35, round: 0.7, vr: 0.5, warp: 0.06, seed: 4 })), tile("water"));
  T.add("erDrips", "Erosion map · Liquid drips along V (waterfall, slime)", n => out(n, map(n, { holes: 5, stretch: 5, flow: "1", drops: 0.4, round: 0.75, vr: 0.5, warp: 0.05, seed: 8 })), tile("acid"));
  T.add("erFoam", "Erosion map · Water foam (small bubbles)", n => out(n, map(n, { holes: 6, fine: 0.55, drops: 0.1, round: 0.45, vr: 0.7, warp: 0.05, lo: 0.2, seed: 3 })), tile("water", { pvw: 0.2 }));
  T.add("erSmoke", "Erosion map · Smoke (soft torn borders)", n => out(n, map(n, { kind: "1", holes: 3, oct: 5, warp: 0.18, wsize: 3, lo: 0.3, seed: 5 })), tile("white", { pvs: 0.3, pvw: 0.4 }));
  T.add("erShards", "Erosion map · Ice shards (pieces that go one by one)", n => out(n, map(n, { kind: "2", holes: 7, vr: 0.8, warp: 0, seed: 2 })), tile("white", { pvs: 0.02 }));

  /* ======== a shape that melts ======== */
  T.add("erSplash", "Erosion map · Splash that breaks into drops", n => {
    const s = n("sp_splash", { size: 0.17, spikes: 15, slen: 0.62, swid: 0.85, drops: 16, dsize: 0.9, spread: 0.62, wobble: 0.35, swob: 0.35, soft: 0.02, seed: 7 }), b = n("gblur", { radius: 8 }, { x: s }), d = n("mul", {}, { a: s, b });
    out(n, map(n, { holes: 9, drops: 0.6, round: 0.8, vr: 0.4, warp: 0.05, from: "5", fromw: 0.2, rim: 0.7, seed: 6 }, { shape: d }));
  }, play("water"));
  T.add("erSlash", "Erosion map · Water slash (the tail goes first)", n => {
    const arc = n("uv_arc", { start: 200, sweep: 205, cw: true, rad: 0.32, th: 0.24, cx: 0, cy: -0.05 }), sp = n("split", {}, { uv: [arc, "uv"] });
    const w = n("ax_remap", { i0: 0, i1: 1, curve: "bump", pow: 1 }, { x: [sp, "y"] }), tail = n("ax_remap", { i0: 0, i1: 0.72, curve: "out", pow: 1.5 }, { x: [sp, "x"] }), tip = n("ax_remap", { i0: 1, i1: 0.72, curve: "out", pow: 2.2 }, { x: [sp, "x"] }), a = n("mul", {}, { a: w, b: tail }), b = n("mul", {}, { a, b: tip }), cut = n("mul", {}, { a: b, b: [arc, "mask"] }), s = n("ax_remap", { i0: 0.16, i1: 0.8 }, { x: cut });
    out(n, map(n, { holes: 5, stretch: 1.4, drops: 0.5, round: 0.75, warp: 0.04, from: "1", fromw: 0.4, rim: 0.7, seed: 9 }, { uv: [arc, "uv"], shape: s }));
  }, play("water"));
  T.add("erPuddle", "Erosion map · Puddle that dries (border first)", n => {
    const w = n("warp", { strength: 0.12, wscale: 3, evolve: 0, seed: 5 }), s = n("shape", { shape: "circle", size: 0.36, soft: 0.02, inner: 0.35 }, { uv: w });
    out(n, map(n, { holes: 6, drops: 0.4, round: 0.85, from: "6", fromw: 0.4, rim: 0.8, seed: 12 }, { shape: s }));
  }, play("blood"));

  /* ======== an effect without any flipbook: the erosion maps do all the movement ======== */
  const W = { blend: "alpha", duo: true, c2: "#0a4fb4", cmix: 1.1, c0: "#3fb4f4", c1: "#2a8ce6", ce: "#ffffff", bright: 1.1, dsoft: 0.05, dtail: 0, fout: 0 };
  if (AF.refEffects) AF.refEffects.watererosion = { name: "Water that erodes", dur: 1.6, cam: { yaw: 0, pitch: -14, dist: 640, tz: 95 }, layers: [
    { name: "Drops thrown", tex: "tex:g3DropBit", count: 26, life: 0.75, lifeVar: 0.3, size: 13, sizeVar: 0.6, s1: 0.3, pz: 100, vel: "cone", cone: 200, speed: 430, speedVar: 0.5, drag: 1, grav: -900, align: "vel", stretch: 1.6, blend: "alpha", c0: "#e8fbff", c1: "#7fd0ff", fout: 0.15 },
    { ...W, name: "Splash, front", tex: "tex:plainWhite", dis: "tex:erSplash", life: 0.85, size: 330, s0: 0.3, s1: 1.12, ease: "pop", pz: 105, d0: 0.12, d1: 1, dfrom: 0.12, edge: 1.4 },
    { ...W, name: "Splash, dark behind", tex: "tex:plainWhite", dis: "tex:erSplash", delay: 0.03, life: 0.95, size: 400, s0: 0.25, s1: 1.1, ease: "pop", pz: 105, rot: 140, d0: 0.12, d1: 1, dfrom: 0.1, c0: "#1666cc", c1: "#0c3f9c", c2: "#0c3f9c", edge: 0.5, ce: "#6fc4ff" },
    { ...W, name: "Puddle that dries", tex: "tex:plainWhite", dis: "tex:erPuddle", delay: 0.1, life: 1.5, size: 430, s0: 0.3, s1: 1, ease: "pop", pz: 3, align: "ground", c0: "#1a74d0", c1: "#1258b0", d0: 0.12, d1: 1, dfrom: 0.12, edge: 1.2, ce: "#a8e4ff" } ] };
})();
