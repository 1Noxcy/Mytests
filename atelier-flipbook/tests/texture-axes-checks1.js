const dot = { t: "shape", p: { shape: "circle", size: 0.08, soft: 0.004 } };
const dotAt = (x, y) => ({ t: "shape", p: { shape: "circle", size: 0.08, offX: x, offY: y } });
const V = (label, chain) => ({ label, chain });
module.exports = [
  { name: "shape Position X/Y", variants: [V("0", [dot]), V("X+.2", [dotAt(0.2, 0)]), V("Y+.2", [dotAt(0, 0.2)])] },
  { name: "shape line Rotation 0/30", variants: [V("0", [{ t: "shape", p: { shape: "line", rot: 0 } }]), V("30", [{ t: "shape", p: { shape: "line", rot: 30 } }])] },
  { name: "shape drop Rotation 0/90", variants: [V("0", [{ t: "shape", p: { shape: "drop", rot: 0 } }]), V("90", [{ t: "shape", p: { shape: "drop", rot: 90 } }])] },
  { name: "gradient radial Position", variants: [V("0", [{ t: "gradient", p: { kind: "radial", scale: 0.3 } }]), V("X+.2", [{ t: "gradient", p: { kind: "radial", scale: 0.3, offX: 0.2 } }]), V("Y+.2", [{ t: "gradient", p: { kind: "radial", scale: 0.3, offY: 0.2 } }])] },
  { name: "gradient linear Rotation 0/90", variants: [V("0", [{ t: "gradient", p: { kind: "linear" } }]), V("90", [{ t: "gradient", p: { kind: "linear", rot: 90 } }])] },
  { name: "ms_shape Position", variants: [V("0", [{ t: "ms_shape", p: { kind: "heart" } }]), V("X+.2", [{ t: "ms_shape", p: { kind: "heart", offX: 0.2 } }]), V("Y+.2", [{ t: "ms_shape", p: { kind: "heart", offY: 0.2 } }])] },
  { name: "ms_shape slash Rotation 0/90", variants: [V("0", [{ t: "ms_shape", p: { kind: "slash" } }]), V("90", [{ t: "ms_shape", p: { kind: "slash", rot: 90 } }])] },
  { name: "Transform UV Position (dot after)", variants: [V("0", [{ t: "transform" }, dot]), V("X+.2", [{ t: "transform", p: { offX: 0.2 } }, dot]), V("Y+.2", [{ t: "transform", p: { offY: 0.2 } }, dot])] },
  { name: "Transform UV Rotation 0/90 (dot at +X)", variants: [V("0", [{ t: "transform" }, dotAt(0.25, 0)]), V("90", [{ t: "transform", p: { rot: 90 } }, dotAt(0.25, 0)])] },
  { name: "Rotator Angle 0/90 (dot at +X)", variants: [V("0", [{ t: "rotator", p: { turns: 0 } }, dotAt(0.25, 0)]), V("90", [{ t: "rotator", p: { turns: 0, angle: 90 } }, dotAt(0.25, 0)])] },
  { name: "Kaleido center", variants: [V("0", [{ t: "ax_kaleido" }, dotAt(0.25, 0)]), V("cx+.2", [{ t: "ax_kaleido", p: { cx: 0.7 } }, dotAt(0.25, 0)])] },
  { name: "ax_rays center", variants: [V("def", [{ t: "ax_rays" }]), V("cx+.2", [{ t: "ax_rays", p: { cx: 0.7 } }]), V("cy+.2", [{ t: "ax_rays", p: { cy: 0.7 } }])] },
  { name: "ax_wave rings center", variants: [V("def", [{ t: "ax_wave", p: { dir: "rings" } }]), V("cx", [{ t: "ax_wave", p: { dir: "rings", cx: 0.8 } }]), V("cy", [{ t: "ax_wave", p: { dir: "rings", cy: 0.8 } }])] },
  { name: "ax_arc center + start 0/90", variants: [V("def", [{ t: "ax_arc", p: { start: 0 } }]), V("cx", [{ t: "ax_arc", p: { cx: 0.7, start: 0 } }]), V("cy", [{ t: "ax_arc", p: { cy: 0.7, start: 0 } }]), V("st90", [{ t: "ax_arc", p: { start: 90 } }])] },
  { name: "sp_splash center + dir", variants: [V("def", [{ t: "sp_splash" }]), V("cx", [{ t: "sp_splash", p: { cx: 0.7 } }]), V("cy", [{ t: "sp_splash", p: { cy: 0.7 } }]), V("dir0", [{ t: "sp_splash", p: { dir: 0, damt: 1 } }]), V("dir90", [{ t: "sp_splash", p: { dir: 90, damt: 1 } }])] },
  { name: "vg_shield impact", variants: [V("def", [{ t: "vg_shield" }]), V("ix", [{ t: "vg_shield", p: { ix: 0.8 } }]), V("iy", [{ t: "vg_shield", p: { iy: 0.8 } }])] },
  { name: "lg_bolt start/end", variants: [V("def", [{ t: "lg_bolt" }]), V("x+", [{ t: "lg_bolt", p: { ax: 0.7, bx: 0.7 } }]), V("y+", [{ t: "lg_bolt", p: { ay: 0.7, by: 0.7 } }])] },
  { name: "vg_clock start 0/90", variants: [V("0", [{ t: "vg_clock", p: { mode: "manual", amt: 0.25, start: 0 } }]), V("90", [{ t: "vg_clock", p: { mode: "manual", amt: 0.25, start: 90 } }]), V("ccw", [{ t: "vg_clock", p: { mode: "manual", amt: 0.25, start: 0, dir: "-1" } }])] },
  { name: "vg_slash start 0/90", variants: [V("0", [{ t: "vg_slash", p: { start: 0 } }]), V("90", [{ t: "vg_slash", p: { start: 90 } }])] },
  { name: "st_scratch angle 0/30", variants: [V("0", [{ t: "st_scratch", p: { ang: 0, spread: 0 } }]), V("30", [{ t: "st_scratch", p: { ang: 30, spread: 0 } }])] },
  { name: "dblur trail angle 0/90", variants: [V("0", [dot, { t: "dblur", p: { len: 0.2, angle: 0, oneSide: true } }]), V("90", [dot, { t: "dblur", p: { len: 0.2, angle: 90, oneSide: true } }])] },
];
