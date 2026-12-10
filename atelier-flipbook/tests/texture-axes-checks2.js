const dot = { t: "shape", p: { shape: "circle", size: 0.08 } };
const dotAt = (x, y) => ({ t: "shape", p: { shape: "circle", size: 0.08, offX: x, offY: y } });
const V = (label, chain) => ({ label, chain });
module.exports = [
  { name: "Panner Speed X (frames 0→16)", cells: [0, 8], variants: [V("sx+", [{ t: "panner", p: { sx: 1, sy: 0 } }, dot]), V("sy+", [{ t: "panner", p: { sx: 0, sy: 1 } }, dot])] },
  { name: "Particles velocity", cells: [0, 8], variants: [V("vx+", [{ t: "particles", p: { count: 1, vx: 0.5, vy: 0, spread: 0, grav: 0, areaW: 0, areaH: 0, sizeRand: 0, wobA: 0, cycles: 1 } }]), V("vy+", [{ t: "particles", p: { count: 1, vx: 0, vy: 0.5, spread: 0, grav: 0, areaW: 0, areaH: 0, sizeRand: 0, wobA: 0, cycles: 1 } }])] },
  { name: "Lighting direction 0/90", variants: [V("az0", [dot, { t: "st_light", p: { az: 0, el: 30, mode: "0", amb: 0, mask: 0 } }]), V("az90", [dot, { t: "st_light", p: { az: 90, el: 30, mode: "0", amb: 0, mask: 0 } }])] },
  { name: "Fluid source X/Y + up dir", cells: [12], variants: [V("def", [{ t: "vg_fluid" }]), V("sx", [{ t: "vg_fluid", p: { sx: 0.75 } }]), V("sy", [{ t: "vg_fluid", p: { sy: 0.6 } }]), V("dir90", [{ t: "vg_fluid", p: { dir: 90 } }])] },
  { name: "Streaks dir up/right", cells: [0, 8], variants: [V("up", [{ t: "ax_streak", p: { dir: "up" } }]), V("right", [{ t: "ax_streak", p: { dir: "right" } }])] },
  { name: "Rain wind", cells: [0, 8], variants: [V("w0", [{ t: "vg_fall", p: { wind: 0 } }]), V("w+", [{ t: "vg_fall", p: { wind: 0.5 } }])] },
  { name: "Zoom blur center", variants: [V("def", [dotAt(0.25, 0), { t: "zblur", p: { strength: 0.5 } }]), V("cx", [dotAt(0.25, 0), { t: "zblur", p: { strength: 0.5, cx: 0.75 } }])] },
  { name: "Twirl center", variants: [V("def", [{ t: "ax_twirl", p: { cx: 0.5, cy: 0.5 } }, dotAt(0.2, 0)]), V("cy+", [{ t: "ax_twirl", p: { cx: 0.5, cy: 0.7 } }, dotAt(0.2, 0)])] },
  { name: "Mirror center X", variants: [V("def", [{ t: "st_mirror", p: { axis: "x", cx: 0.5 } }, dotAt(0.3, 0)]), V("cx.6", [{ t: "st_mirror", p: { axis: "x", cx: 0.6 } }, dotAt(0.3, 0)])] },
  { name: "Slash Arc start 0/90", variants: [V("0", [{ t: "vg_slash", p: { start: 0 } }]), V("90", [{ t: "vg_slash", p: { start: 90 } }])] },
];
