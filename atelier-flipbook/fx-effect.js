/* VFX All-in-One · fx-effect.js — "Effect" workspace (v111): several layers played together, like the emitters of one Niagara system.
 * A layer = a source (an example, the graph being edited, or its own graph) + a spawn + a motion + a look.
 *   sprite layer: flipbook / texture on particles;  mesh layer: a mesh with a texture on it.
 * Everything is in Unreal units and axes: centimeters, X forward, Y right, Z up, rotations as Roll / Pitch / Yaw.
 * The motion is a closed formula of the time (no simulation step): scrubbing, looping and the GIF give exactly the same frames.
 * Saved in the project (P.effect). Export: textures, meshes, materials (script) and the Niagara values of every emitter. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  let app = null, host = null;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), D2R = Math.PI / 180;

  /* ======================= settings of a layer ======================= */
  const R = (k, label, min, max, step, def, tip, when) => ({ k, t: "range", label, min, max, step, def, tip, when });
  const S = (k, label, opts, def, tip, when) => ({ k, t: "select", label, opts, def, tip, when });
  const C = (k, label, def, tip, when) => ({ k, t: "check", label, def, tip, when });
  const COL = (k, label, def, tip, when) => ({ k, t: "color", label, def, tip, when });
  const G = label => ({ t: "group", label });
  const spr = L => !isMeshLayer(L), msh = L => isMeshLayer(L);
  const glo = L => msh(L) && L.blend !== "lit", unl = L => L.blend !== "lit", dis = L => unl(L) && !!L.dis;
  /* v133: a texture that flows. Everything that a Panner needs: a still texture (a flipbook cannot flow: the next frame would come into the picture) */
  const SLOTS = ["dis", "tex2", "dst", "msk"], SLOTN = { dis: "Dissolve texture (optional)", tex2: "Second texture (optional)", dst: "Distortion texture (optional)", msk: "Mask texture (optional)" };
  const still = L => { const b = unl(L) && baked(L.tex); return !!b && b.frames <= 1; };
  /* which sides of a texture repeat: a texture that only slides sideways is held at its top and at its bottom, so its foot never shows above its head (Clamp in Unreal) */
  const pol = L => L.uvm === "polar" && still(L) && !(msh(L) && L.sweep);
  const reps = (L, k) => k === "msk" ? { u: false, v: false } : k === "tex2" ? { u: !!(L.t2X || L.t2U !== 1 || msh(L) || pol(L)), v: !!(L.t2Y || L.t2V !== 1) } : k === "tex" ? { u: !!(L.panX || L.tileU !== 1 || L.panU || L.prnd || msh(L) || pol(L)), v: !!(L.panY || L.tileV !== 1 || L.prnd || L.swap) } : { u: true, v: true };
  const flows = L => still(L) && (!!L.dst || (!L.sweep || spr(L)) && (!!(L.panX || L.panY || L.prnd) || L.uvm === "polar" || L.tileU !== 1 || L.tileV !== 1 || msh(L)));
  const FIELDS = [
    G("Spawn"),
    S("spawn", "Spawn", [["burst", "Burst (all at once)"], ["rate", "Rate (for a while)"], ["loop", "Rate (continuous)"]], "burst", "Burst: Spawn Burst Instantaneous. Rate: Spawn Rate during Emit time. Continuous: Spawn Rate that never stops (fire, aura)."),
    R("count", "Count", 1, 300, 1, 1, "Particles spawned at once.", L => L.spawn === "burst"),
    R("rate", "Rate /s", 0.5, 200, 0.5, 20, "Particles spawned per second.", L => L.spawn !== "burst"),
    R("emit", "Emit time s", 0.02, 5, 0.01, 0.5, "How long the emitter keeps spawning.", L => L.spawn === "rate"),
    R("delay", "Delay s", 0, 5, 0.01, 0, "When the layer starts. You can also drag its bar in the timeline.", L => L.spawn !== "loop"),
    R("life", "Lifetime s", 0.03, 6, 0.01, 0.6, "How long each particle lives."),
    R("lifeVar", "Lifetime random", 0, 0.9, 0.01, 0, "Random variation of the lifetime: 0.3 = ±30 %."),
    G("Size"),
    R("size", "Size cm", 1, 800, 1, 100, "Size of the sprite, in centimeters. The character on the ground is 180 cm tall.", spr),
    R("mscale", "Mesh scale", 0.05, 5, 0.01, 1, "Scale of the mesh.", msh),
    R("sizeVar", "Size random", 0, 0.9, 0.01, 0, "Random size per particle: 0.3 = ±30 %."),
    R("s0", "Size at birth", 0, 3, 0.01, 1, "Multiplier of the size when the particle is born."),
    R("s1", "Size at death", 0, 4, 0.01, 1, "Multiplier of the size when it dies."),
    S("ease", "Size curve", [["lin", "Linear"], ["out", "Fast then slow (impact)"], ["in", "Slow then fast"], ["pop", "Pop, then hold"]], "out", "How the size goes from birth to death. Fast then slow is the classic explosion curve. Pop, then hold: full size in the first 12 % of the life, then it stays (domes, pools)."),
    R("stretch", "Stretch", 0.1, 12, 0.05, 1, "Height of the sprite compared with its width. With Velocity alignment: long sparks.", spr),
    C("bottom", "Anchor at the bottom", false, "The sprite stands on its position instead of being centered on it (flames, lightning): Pivot in UV Space = 0.5, 1 in the Sprite Renderer.", spr),
    G("Position"),
    R("px", "X forward cm", -1000, 1000, 1, 0, "Offset of the emitter along X (forward)."),
    R("py", "Y right cm", -1000, 1000, 1, 0, "Offset of the emitter along Y (right)."),
    R("pz", "Z up cm", -200, 600, 1, 0, "Height of the emitter."),
    S("shape", "Spawn shape", [["point", "Point"], ["sphere", "Sphere"], ["ring", "Ring on the ground"], ["disc", "Disc on the ground"]], "point", "Where particles appear (Shape Location)."),
    R("radius", "Shape radius cm", 0, 500, 1, 50, "Radius of the spawn shape.", L => L.shape !== "point"),
    G("Motion"),
    R("emx", "Emitter moves along X cm/s", -2000, 2000, 1, 0, "The place where particles are born moves forward while the layer spawns: a trail of mist behind a wave, smoke behind a projectile. The particles already born stay where they are.", L => L.spawn === "rate"),
    S("vel", "Velocity", [["none", "None"], ["cone", "Cone, upward (Z)"], ["conex", "Cone, forward (X)"], ["radial", "Outward from the center"]], "none", "Add Velocity: In Cone or From Point."),
    R("speed", "Speed cm/s", -3000, 3000, 1, 300, "Speed at birth. Negative = the other way: back along X, or toward the center.", L => L.vel !== "none"),
    R("speedVar", "Speed random", 0, 1, 0.01, 0.4, "Random speed per particle: 0.4 = ±40 %.", L => L.vel !== "none"),
    R("cone", "Cone angle °", 0, 360, 1, 60, "Full opening of the cone. 0 = a straight jet, 180 = a half sphere.", L => L.vel === "cone" || L.vel === "conex"),
    R("flat", "Flatten to the ground", 0, 1, 0.01, 0, "Removes the vertical part of the outward velocity: 1 = everything slides on the ground (dust, shock wave).", L => L.vel === "radial"),
    R("grav", "Gravity cm/s²", -2000, 2000, 10, 0, "Z acceleration. -980 = real gravity (falls), positive = rises."),
    R("drag", "Drag", 0, 15, 0.1, 0, "Slows the particles down: a high drag with a high speed gives a punchy burst."),
    R("orbit", "Orbit °/s", -720, 720, 1, 0, "Turns the particles around the vertical axis of the effect."),
    R("turb", "Turbulence cm", 0, 200, 1, 0, "Wavy motion that grows with age. In Niagara: Curl Noise Force (tune it by eye).", spr),
    G("Rotation"),
    S("align", "Facing", [["cam", "Camera"], ["vel", "Along the velocity"], ["ground", "Flat on the ground"]], "cam", "Sprite Renderer: Facing camera, Velocity aligned, or Custom facing (0, 0, 1) to lie on the ground.", spr),
    C("rotRand", "Random start rotation", false, "Each particle starts at a random angle.", L => msh(L) || L.align !== "vel"),
    R("rot", "Rotation °", -180, 180, 1, 0, "Start angle of the sprite.", L => spr(L) && L.align !== "vel" && !L.rotRand),
    R("spin", "Spin °/s", -720, 720, 1, 0, "Rotation speed, random between minus and plus this value when Random start rotation is on.", L => msh(L) || L.align !== "vel"),
    S("spax", "Spin axis", [["z", "Z, like a top"], ["x", "X, like a drill"]], "z", "Around which axis of the mesh it turns. X: an arrow, a drill, a bullet that flies forward along X.", L => msh(L) && !L.rotRand && L.spin !== 0),
    R("roll", "Roll ° (X)", -180, 180, 1, 0, "Rotation around X, like the Rotation of an Unreal actor.", msh),
    R("pitch", "Pitch ° (Y)", -180, 180, 1, 0, "Rotation around Y, like the Rotation of an Unreal actor.", msh),
    R("yaw", "Yaw ° (Z)", -180, 180, 1, 0, "Rotation around Z, like the Rotation of an Unreal actor.", msh),
    G("Look"),
    S("blend", "Blend", [["add", "Additive (light)"], ["alpha", "Translucent"], ["lit", "Lit, opaque (rocks)"]], "add", "Blend Mode of the material. Additive for light and energy, Translucent for smoke and decals, Lit for debris meshes."),
    COL("c0", "Color at birth", "#ffffff", "Particle Color at the start of the life. White keeps the colors of the texture."),
    COL("c1", "Color at death", "#ffffff", "Particle Color at the end of the life."),
    R("bright", "Brightness", 0, 30, 0.1, 1, "Multiplies the color. Above 1 it glows (Bloom), like an Emissive above 1 in Unreal."),
    R("alpha", "Opacity", 0, 1, 0.01, 1, "Overall opacity of the layer."),
    R("fin", "Fade in", 0, 1, 0.01, 0, "Part of the life used to appear."),
    R("fout", "Fade out", 0, 1, 0.01, 0.4, "Part of the life used to disappear."),
    S("sub", "Flipbook frames", [["life", "Whole sheet over the life"], ["fps", "At the flipbook FPS (loops)"], ["rand", "One random frame"]], "life", "Sub UV Animation. A Random atlas always uses one random frame.", L => { const b = baked(texSrc(L)); return !!b && b.frames > 1; }),
    C("step", "Frames without blending", false, "Shows one frame at a time instead of mixing it with the next one: clean borders on a drawn shape that moves fast. Use many frames.", L => { const b = L.blend !== "lit" && baked(texSrc(L)); return !!b && b.frames > 1 && !byTime(L, b) && L.sub === "life" && !b.vary; }),
    R("panU", "Scroll U /life", -4, 4, 0.05, 0, "The texture slides along the mesh by this many tiles during the life.", L => msh(L) && L.blend !== "lit"),
    C("sweep", "Sweep once along U", false, "The texture crosses the mesh once, from one end to the other: the classic slash.", L => msh(L) && L.blend !== "lit"),
    C("swap", "Swap U and V", false, "Turns the texture a quarter on the mesh.", L => msh(L) && L.blend !== "lit"),
    C("face1", "Front faces only", false, "Hides the faces that look away from the camera: a dome or a sphere no longer shows its back through its front. Two Sided off in the material.", glo),
    C("cap", "Texture follows the view (MatCap)", false, "The texture stays in front of the camera, bent by the shape of the mesh: the inside of a smoke dome, a glass ball. In Unreal: normal turned from World to View space, then used as UV. Needs a smooth mesh.", glo),
    C("rim", "Rim (Fresnel)", false, "Lights the border of a round mesh, seen from any side: shields, domes, energy balls. A Fresnel node in the material.", glo),
    R("rpow", "Rim thinness", 0.3, 10, 0.1, 3, "Exponent of the Fresnel. High = a thin line on the border.", L => glo(L) && L.rim),
    R("rhard", "Rim hardness", 0, 1, 0.01, 0, "0 = the soft border of a Fresnel. 1 = a drawn line with a clean inner side, like the outline of a water dome or a cartoon bubble.", L => glo(L) && L.rim),
    R("rmin", "Opacity at the center", 0, 1, 0.01, 0.2, "What is left of the layer where the mesh faces the camera. 0 = only the rim, 1 = the rim only changes the color.", L => glo(L) && L.rim),
    COL("cr", "Rim color", "#7dffd0", "Color of the border, multiplied by Brightness. The texture does not tint it, it only cuts it out (alpha).", L => glo(L) && L.rim),
    G("Texture that flows (Panner)"),
    R("panX", "Speed X", -4, 4, 0.01, 0, "The texture slides on its own, all the time: tiles per second, like Speed X of a Panner node in an Unreal material. Positive = the pattern goes to the left. One texture is enough: lighter than a flipbook, and never jerky. The texture must be seamless.", L => still(L) && !(msh(L) && L.sweep)),
    R("panY", "Speed Y", -4, 4, 0.01, 0, "Tiles per second, like Speed Y of a Panner node. Positive = the pattern goes up.", L => still(L) && !(msh(L) && L.sweep)),
    S("uvm", "Layout", [["flat", "Flat, as drawn"], ["polar", "Around the center (polar)"]], "flat", "Around the center: the texture is rolled up around the middle, its left and right sides touch. Speed X turns it, Speed Y sucks it to the center (positive) or throws it out (negative). Portals, whirlpools, shock rings, petals: one small seamless texture is enough. The second texture is rolled up too.", L => still(L) && !(msh(L) && L.sweep)),
    R("ptw", "Twist", -3, 3, 0.05, 0, "Turns the outside more than the center: a spiral. In turns.", L => still(L) && !(msh(L) && L.sweep) && L.uvm === "polar"),
    R("tileU", "Tiling U", 0.1, 10, 0.05, 1, "Repeats the texture from left to right (along the mesh).", L => msh(L) ? unl(L) : still(L)),
    R("tileV", "Tiling V", 0.1, 10, 0.05, 1, "Repeats the texture from the top to the bottom (across the mesh).", still),
    C("prnd", "Random start per particle", false, "Each particle starts at another place of the texture: several flames or puffs with one texture and no visible copy. Particle Random node in the material.", L => still(L) && !(msh(L) && L.sweep)),
    R("dsU", "Distortion U", -0.5, 0.5, 0.005, 0.06, "How much the Distortion texture (above) pushes the texture (and the second one) to the sides. 0.05 = water, 0.2 = fire.", L => still(L) && !!L.dst),
    R("dsV", "Distortion V", -0.5, 0.5, 0.005, 0.06, "How much the Distortion texture (above) pushes the texture up and down.", L => still(L) && !!L.dst),
    R("dsT", "Distortion tiling", 0.1, 10, 0.05, 1, "Repeats the distortion texture.", L => still(L) && !!L.dst),
    R("dsX", "Distortion speed X", -4, 4, 0.01, 0, "The distortion flows too, in tiles per second. Another speed than the texture gives the feeling of water.", L => still(L) && !!L.dst),
    R("dsY", "Distortion speed Y", -4, 4, 0.01, 0.2, "The distortion flows too, in tiles per second. Positive = up.", L => still(L) && !!L.dst),
    S("t2m", "Second texture", [["mul", "Multiplies the texture"], ["add", "Adds its light"], ["cut", "Cuts the opacity"]], "mul", "What the Second texture (above) does. Two textures that flow at different speeds never show their repetition: the classic trick for fire, water and energy.", L => unl(L) && !!L.tex2),
    R("t2s", "Second strength", 0, 1, 0.01, 1, "0 = no effect, 1 = full.", L => unl(L) && !!L.tex2),
    R("t2b", "Second boost", 0.5, 6, 0.05, 2, "Multiplies the second texture. 2 gives back the light lost when two textures are multiplied.", L => unl(L) && !!L.tex2),
    R("t2U", "Second tiling U", 0.1, 10, 0.05, 1, "Repeats the second texture from left to right.", L => unl(L) && !!L.tex2),
    R("t2V", "Second tiling V", 0.1, 10, 0.05, 1, "Repeats the second texture from the top to the bottom.", L => unl(L) && !!L.tex2),
    R("t2X", "Second speed X", -4, 4, 0.01, 0, "Tiles per second. Positive = the pattern goes to the left.", L => unl(L) && !!L.tex2),
    R("t2Y", "Second speed Y", -4, 4, 0.01, 0, "Tiles per second. Positive = the pattern goes up.", L => unl(L) && !!L.tex2),
    C("mbend", "Distortion bends the mask", true, "The border of the Mask texture moves with the distortion: a living flame or a living wave. Off: the shape stays still.", L => still(L) && !!L.dst && !!L.msk),
    G("Colors and dissolve"),
    C("duo", "Two colors (Lerp)", false, "The brightness of the texture goes from the dark color to the Particle Color, like a Lerp in the material: a deep color in the thin parts, a bright one in the core.", unl),
    COL("c2", "Dark color", "#1b3cff", "A of the Lerp: the color of the dark parts of the texture. Multiplied by Brightness.", L => unl(L) && L.duo),
    R("cmix", "Bright part", 0.2, 6, 0.05, 1.5, "How soon the bright color comes. Low = the dark color wins, high = the bright one.", L => unl(L) && L.duo),
    R("d0", "Dissolve at birth", 0, 1, 0.01, 0, "Needs a Dissolve texture (above). 0 = whole, 1 = eaten away.", dis),
    R("d1", "Dissolve at death", 0, 1, 0.01, 1, "Needs a Dissolve texture (above). 1 = all eaten away at the end of the life.", dis),
    R("dfrom", "Dissolve from", 0, 0.95, 0.01, 0.2, "Part of the life after which it starts to be eaten away.", dis),
    R("dsoft", "Dissolve softness", 0.01, 1, 0.01, 0.15, "Low = a sharp, stylized cut. High = a soft fade.", dis),
    S("dax", "Dissolve side", [["u", "Along U, from the start"], ["v", "From the top"], ["b", "From the bottom"]], "u", "Which side is eaten first, with Dissolve from one side.", dis),
    R("dtail", "Dissolve from one side", 0, 1, 0.01, 0.4, "0 = eaten everywhere at once. 1 = eaten from one side to the other. Along U: a slash that vanishes behind the blade. From the top: a wall of water that sinks.", dis),
    R("dpX", "Dissolve speed X", -4, 4, 0.01, 0, "The dissolve texture flows, in tiles per second: with a Dissolve at birth of 0.3, holes that move, for fire.", dis),
    R("dpY", "Dissolve speed Y", -4, 4, 0.01, 0, "The dissolve texture flows, in tiles per second. Positive = up.", dis),
    R("dtu", "Dissolve tiling U", 0.1, 10, 0.05, 1, "Repeats the dissolve texture along the mesh.", dis),
    R("dtv", "Dissolve tiling V", 0.1, 10, 0.05, 1, "Repeats the dissolve texture across the mesh.", dis),
    R("edge", "Edge glow", 0, 30, 0.1, 0, "Lights the border that is being eaten.", dis),
    COL("ce", "Edge color", "#bfe4ff", "Color of the glowing border.", L => dis(L) && L.edge > 0)
  ];
  /* what moves in the picture of a layer, written in the list of layers: a texture that slides (Panner) or the frames of a flipbook */
  const pans = L => flows(L) && !(msh(L) && L.sweep) && !!(L.panX || L.panY || L.dst && (L.dsX || L.dsY)) || unl(L) && !!(L.tex2 && (L.t2X || L.t2Y) || L.dis && (L.dpX || L.dpY));
  const kind = L => { const b = unl(L) && baked(L.tex); return pans(L) ? '<em class="pan">Panner</em> · ' : b && b.frames > 1 ? `Flipbook ${b.cols}×${b.rows} · ` : ""; };
  /* v125: threshold of the dissolve at u. The mask is saturate((noise - threshold) / softness), as in the exported material */
  const dissAt = (L, u) => { const k = u <= L.dfrom ? 0 : (u - L.dfrom) / (1 - L.dfrom); return (L.d0 + (L.d1 - L.d0) * k) * (1 + L.dsoft) - L.dsoft; };
  const BYK = {}; FIELDS.forEach(f => { if (f.k) BYK[f.k] = f; });

  function cleanSrc(s, mesh) {
    if (!s || typeof s !== "object") return null;
    if (typeof s.key === "string" && /^(tex:|mesh:)?[A-Za-z0-9_]{1,60}$/.test(s.key)) return (s.key.startsWith("mesh:") === !!mesh) ? { key: s.key } : null;
    if (s.cur) return { cur: true };
    if (s.data && typeof s.data === "object" && Array.isArray(s.data.nodes) && (s.data.kind === "mesh") === !!mesh) return { data: s.data, name: String(s.name || s.data.name || "My graph").slice(0, 60) };
    return null;
  }
  const isMeshLayer = L => !!(L && L.mesh);
  const texSrc = L => L.tex;
  function cleanLayer(o, i) {
    const L = { id: Number.isFinite(+o.id) ? +o.id : i + 1, name: String(o.name || "Layer").slice(0, 40), on: o.on !== false };
    L.mesh = cleanSrc(o.mesh, true); L.tex = cleanSrc(o.tex, false) || (L.mesh ? null : { key: "tex:softGlow" }); SLOTS.forEach(k => { L[k] = cleanSrc(o[k], false); });
    FIELDS.forEach(f => { if (!f.k) return; const v = o[f.k];
      if (f.t === "range") L[f.k] = v !== undefined && Number.isFinite(+v) ? clamp(+v, -1e5, 1e5) : f.def;
      else if (f.t === "select") L[f.k] = f.opts.some(x => x[0] === v) ? v : f.def;
      else if (f.t === "check") L[f.k] = v === undefined ? f.def : !!v;
      else L[f.k] = /^#[0-9a-f]{6}$/i.test(v) ? v : f.def; });
    L.life = Math.max(0.03, L.life); L.count = clamp(Math.round(L.count), 1, 2000); L.rate = clamp(L.rate, 0.1, 1000); L.emit = Math.max(0.01, L.emit); L.delay = Math.max(0, L.delay); L.drag = Math.max(0, L.drag);
    return L;
  }
  function clean(e) {
    if (!e || typeof e !== "object" || !Array.isArray(e.layers)) return undefined;
    const out = { name: String(e.name || "Effect").slice(0, 60), dur: clamp(+e.dur || 2, 0.1, 20), loop: !!e.loop, layers: e.layers.slice(0, 24).filter(l => l && typeof l === "object").map(cleanLayer) };
    const seen = new Set(); out.layers.forEach(l => { while (seen.has(l.id)) l.id++; seen.add(l.id); });
    if (e.edit && typeof e.edit === "object" && Number.isFinite(+e.edit.id) && e.edit.main && Array.isArray(e.edit.main.nodes)) out.edit = { id: +e.edit.id, what: e.edit.what === "mesh" || SLOTS.includes(e.edit.what) ? e.edit.what : "tex", main: e.edit.main };
    return out;
  }

  /* ======================= ready-made effects ======================= */
  /* v125: redone. Few layers, each with one job: a shape you can read, a dark color and a bright one, a dissolve instead of a plain fade, a real smoke */
  const READY = {
    explosion: { name: "Explosion", dur: 2.6, cam: { dist: 900, tz: 150 }, layers: [
      { name: "Flash", tex: "tex:blastStar", life: 0.07, size: 760, s0: 0.8, s1: 1.05, pz: 95, bright: 1.1, fout: 0.1 },
      { name: "Flash, light", tex: "tex:softGlow", life: 0.28, size: 760, s0: 0.8, pz: 100, bright: 0.9, c0: "#ffb050", c1: "#d8300a", fout: 0.9 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.05, count: 60, life: 0.85, lifeVar: 0.45, size: 7, stretch: 11, sizeVar: 0.5, s1: 0.15, ease: "lin", pz: 60, vel: "cone", cone: 190, speed: 1250, speedVar: 0.6, drag: 2.4, grav: -800, align: "vel", bright: 9, c0: "#ffd890", c1: "#ff4a12", fout: 0.4 },
      { name: "Firelight on the smoke", tex: "tex:softGlow", delay: 0.75, life: 1.2, size: 430, s0: 0.9, s1: 0.8, pz: 70, bright: 0.22, c0: "#ff7a20", c1: "#d02a04", fin: 0.15, fout: 0.8 },
      { name: "Fire, heart", tex: "u3Blast", delay: 0.02, count: 5, life: 1, lifeVar: 0.15, size: 330, sizeVar: 0.2, s0: 0.75, s1: 1.15, pz: 120, shape: "sphere", radius: 45, vel: "radial", speed: 130, drag: 2, grav: 260, rotRand: true, spin: 14, blend: "alpha", bright: 1.05, fout: 0.3 },
      { name: "Mushroom, cap on fire", tex: "u3Blast", delay: 0.05, count: 11, life: 1.35, lifeVar: 0.15, size: 220, sizeVar: 0.25, s0: 0.7, s1: 1.2, pz: 150, shape: "ring", radius: 60, vel: "radial", flat: 1, speed: 260, speedVar: 0.2, drag: 3, grav: 230, rotRand: true, spin: 20, blend: "alpha", bright: 1.05, fout: 0.35 },
      { name: "Mushroom, cap of soot", tex: "u3Smoke", delay: 0.42, count: 26, life: 2.0, lifeVar: 0.15, size: 185, sizeVar: 0.25, s0: 0.45, s1: 1.35, pz: 205, shape: "ring", radius: 85, vel: "radial", flat: 1, speed: 170, speedVar: 0.25, drag: 2.6, grav: 40, blend: "alpha", bright: 1, c0: "#fbe4d8", c1: "#645a5c", fin: 0.25, fout: 0.45, dis: "tex:wispHoles", d0: 0, d1: 1, dfrom: 0.45, dsoft: 0.65, dtail: 0.12, dax: "b", alpha: 0.85 },
      { name: "Mushroom, top", tex: "u3Smoke", delay: 0.4, count: 16, life: 2.05, lifeVar: 0.15, size: 205, sizeVar: 0.2, s0: 0.45, s1: 1.3, pz: 215, shape: "disc", radius: 95, vel: "cone", cone: 60, speed: 130, speedVar: 0.4, drag: 2, grav: 30, blend: "alpha", bright: 1, c0: "#8c7a78", c1: "#4c464c", fin: 0.25, fout: 0.45, dis: "tex:wispHoles", d0: 0, d1: 1, dfrom: 0.5, dsoft: 0.65, dtail: 0.12, dax: "b", alpha: 0.85 },
      { name: "Mushroom, foot", tex: "u3Smoke", delay: 0.34, count: 26, life: 2.15, lifeVar: 0.12, size: 140, sizeVar: 0.3, s0: 0.5, s1: 1.3, pz: 18, shape: "disc", radius: 28, vel: "cone", cone: 12, speed: 360, speedVar: 0.98, drag: 1.7, blend: "alpha", c0: "#fff0e4", c1: "#6e605c", fin: 0.2, fout: 0.45, dis: "tex:wispHoles", d0: 0, d1: 1, dfrom: 0.5, dsoft: 0.65, dtail: 0.12, dax: "b", bright: 1, alpha: 0.9 },
      { name: "Burning stones", mesh: "mesh:debrisTrails", tex: "tex:sootTrail", dis: "tex:dissolveWisps", delay: 0.03, life: 0.62, mscale: 1.15, s1: 1, sweep: true, blend: "alpha", bright: 1.2, d0: 0, d1: 0.7, dfrom: 0.6, dsoft: 0.2, dtail: 0.6, dtu: 2, fout: 0.15 },
      { name: "Stones", mesh: "mesh:rockChunk", count: 18, life: 1.4, lifeVar: 0.3, mscale: 0.36, sizeVar: 0.65, s1: 0.5, ease: "in", pz: 40, vel: "cone", cone: 130, speed: 760, speedVar: 0.5, grav: -1400, rotRand: true, spin: 420, blend: "lit", c0: "#5a4a42", c1: "#5a4a42", fout: 0, delay: 0.08 },
      { name: "Dust on the ground", tex: "fl2SoftDust", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.6, dtail: 0, delay: 0.03, count: 36, life: 1.25, lifeVar: 0.3, size: 205, sizeVar: 0.3, stretch: 0.75, s0: 0.3, s1: 1.35, pz: 24, shape: "ring", radius: 80, vel: "radial", flat: 1, speed: 840, speedVar: 0.3, drag: 4, grav: 25, blend: "alpha", c0: "#fff0e4", c1: "#4a403c", alpha: 0.5, fin: 0.05, fout: 0.6 },
      { name: "Shock ring", tex: "tex:heatRing", delay: 0.02, life: 0.26, size: 900, s0: 0.15, s1: 1, pz: 6, align: "ground", bright: 0.9, c0: "#ffd9a0", c1: "#ff6a20", fout: 0.8 },
      { name: "Embers in the ground", tex: "tex:blastEmbers", delay: 0.05, life: 2.4, size: 560, pz: 4, align: "ground", bright: 1.8, duo: true, c0: "#ffb040", c1: "#ff4a10", c2: "#a01400", cmix: 1.3, fout: 0.8, tex2: "tex:perlin", t2m: "mul", t2s: 0.8, t2b: 2.1, t2X: 0.15, t2Y: 0.2 },
      { name: "Warm light on the ground", tex: "tex:softGlow", life: 1.5, size: 800, pz: 3, align: "ground", bright: 0.85, c0: "#ff9a40", c1: "#b82a08", fout: 0.95 },
      { name: "Scorched ground", tex: "tex:blastBurn", delay: 0.03, life: 2.57, size: 640, s0: 0.5, s1: 1, ease: "pop", pz: 2, align: "ground", blend: "alpha", fout: 0.25 },
      { name: "Dark ground", tex: "tex:softGlow", life: 2.6, size: 800, pz: 1, align: "ground", blend: "alpha", c0: "#040203", c1: "#040203", alpha: 0.8, fin: 0.05, fout: 0.25 } ] },
    slash: { name: "Sword slash", dur: 0.9, cam: { yaw: 14, pitch: -10, dist: 520, tz: 85 }, layers: [
      { name: "Hit star", tex: "tex:thinStar", delay: 0.1, life: 0.13, size: 330, s0: 0.75, s1: 1, ease: "pop", px: 10, py: -118, pz: 50, rot: 28, bright: 1.8, c0: "#eaf6ff", c1: "#5ab0ff", fout: 0.6 },
      { name: "Thin slashes", mesh: "mesh:slashThreads", tex: "tex:cleaveBlade", delay: 0.04, life: 0.36, mscale: 1.12, s1: 1.05, pz: -12, roll: 62, yaw: 88, sweep: true, bright: 1.6, duo: true, c0: "#d8f2ff", c1: "#7ac4ff", c2: "#1f4cff", cmix: 1.4, fout: 0.3 },
      { name: "Edge", mesh: "mesh:slashBlade", tex: "tex:raggedBlade", dis: "tex:dissolveWisps", life: 0.4, mscale: 1.1, s1: 1.04, pz: -12, roll: 62, yaw: 88, sweep: true, bright: 1.35, duo: true, c0: "#d8f4ff", c1: "#a8e0ff", c2: "#0c38ff", cmix: 0.95, d1: 0.9, dfrom: 0.45, dsoft: 0.12, dtail: 0.5, dtu: 2, edge: 0, fout: 0.2 },
      { name: "Afterglow", mesh: "mesh:slashBlade", tex: "tex:raggedBlade", dis: "tex:dissolveWisps", delay: 0.1, life: 0.6, mscale: 1.09, s1: 1.08, ease: "lin", pz: -11, roll: 62, yaw: 88, bright: 1.4, duo: true, c0: "#5ac4ff", c1: "#3a50ff", c2: "#2208a0", cmix: 1.2, d0: 0.1, d1: 1, dfrom: 0, dsoft: 0.07, dtail: 0.5, dtu: 2, edge: 2.5, ce: "#8fd8ff", fin: 0.12, fout: 0.1 },
      { name: "Dark behind the blade", mesh: "mesh:slashBlade", tex: "tex:raggedBlade", dis: "tex:dissolveWisps", delay: 0.05, life: 0.45, mscale: 1.13, pz: -14, roll: 62, yaw: 88, blend: "alpha", alpha: 0.85, c0: "#050a30", c1: "#050a30", d0: 0, d1: 1, dfrom: 0.2, dsoft: 0.2, dtail: 0.5, dtu: 2, fin: 0.25, fout: 0.2 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.1, count: 26, life: 0.45, lifeVar: 0.5, size: 5, sizeVar: 0.5, stretch: 10, s1: 0.1, ease: "lin", px: 10, py: -112, pz: 52, vel: "cone", cone: 200, speed: 620, speedVar: 0.6, drag: 3.4, grav: -700, align: "vel", bright: 8, c0: "#d8f0ff", c1: "#2f7dff" },
      { name: "Cut in the ground", tex: "tex:fl2ArcCut", delay: 0.1, life: 0.78, size: 310, s0: 0.6, s1: 1, ease: "pop", px: -10, py: -6, pz: 3, rot: 0, align: "ground", bright: 1.1, duo: true, c0: "#d8f2ff", c1: "#3a7cff", c2: "#1420c0", cmix: 1.4, fout: 0.75, stretch: 0.5 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.06, life: 0.5, size: 420, py: -60, pz: 2, align: "ground", bright: 0.45, c0: "#5aa8ff", c1: "#1a30ff", fin: 0.08, fout: 0.85 } ] },
    campfire: { name: "Campfire", dur: 2, loop: true, cam: { dist: 330, tz: 52, pitch: -12 }, layers: [
      { name: "Embers", tex: "tex:softGlow", spawn: "loop", rate: 12, life: 1.6, lifeVar: 0.4, size: 4, sizeVar: 0.5, s1: 0.1, ease: "lin", pz: 25, shape: "disc", radius: 18, vel: "cone", cone: 30, speed: 110, speedVar: 0.4, turb: 20, bright: 16, c0: "#ffc26a", c1: "#ff3c0a", fout: 0.4 },
      { name: "Flames", tex: "campFlames", spawn: "loop", rate: 3, life: 1, size: 145, sizeVar: 0.12, s0: 0.95, s1: 1, bottom: true, shape: "disc", radius: 6, pz: 3, blend: "alpha", bright: 1.7, fin: 0.35, fout: 0.4, sub: "fps" },
      { name: "Logs", mesh: "mesh:campLogs", spawn: "loop", rate: 0.5, life: 2, blend: "lit", c0: "#4a3020", c1: "#4a3020", fout: 0 },
      { name: "Glow", tex: "tex:softGlow", spawn: "loop", rate: 9, life: 0.5, size: 260, sizeVar: 0.12, pz: 45, bright: 0.12, c0: "#ff8a30", c1: "#ff5a10", fin: 0.5, fout: 0.5 },
      { name: "Smoke", tex: "smokeAtlas", spawn: "loop", rate: 4, life: 2.6, lifeVar: 0.2, size: 70, sizeVar: 0.3, s0: 0.5, s1: 2, ease: "lin", pz: 80, vel: "cone", cone: 10, speed: 80, turb: 14, rotRand: true, spin: 20, blend: "alpha", c0: "#6a6260", c1: "#3a383c", alpha: 0.2, fin: 0.35, fout: 0.6 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 9, life: 0.5, size: 420, sizeVar: 0.1, pz: 1, align: "ground", bright: 0.35, c0: "#ff8a30", c1: "#ff5a10", fin: 0.5, fout: 0.5 } ] },
    torch: { name: "Torch", dur: 2, loop: true, cam: { dist: 420, tz: 130, pitch: -6 }, layers: [
      { name: "Embers", tex: "tex:softGlow", spawn: "loop", rate: 7, life: 1.2, lifeVar: 0.4, size: 3, sizeVar: 0.5, s1: 0.1, ease: "lin", pz: 135, shape: "disc", radius: 6, vel: "cone", cone: 26, speed: 95, speedVar: 0.4, turb: 14, bright: 16, c0: "#ffc26a", c1: "#ff3c0a", fout: 0.4 },
      { name: "Flame", tex: "torchFlame", spawn: "loop", rate: 2, life: 1.5, size: 95, sizeVar: 0.08, stretch: 1.1, bottom: true, pz: 112, blend: "alpha", bright: 1.8, fin: 0.35, fout: 0.35, sub: "fps" },
      { name: "Handle", mesh: "mesh:torchStick", spawn: "loop", rate: 0.5, life: 2, blend: "lit", c0: "#5a3a22", c1: "#5a3a22", fout: 0 },
      { name: "Glow", tex: "tex:softGlow", spawn: "loop", rate: 9, life: 0.5, size: 240, sizeVar: 0.12, pz: 150, bright: 0.14, c0: "#ff8a30", c1: "#ff5a10", fin: 0.5, fout: 0.5 },
      { name: "Smoke", tex: "smokeAtlas", spawn: "loop", rate: 4, life: 1.8, lifeVar: 0.2, size: 34, sizeVar: 0.3, s0: 0.5, s1: 2, ease: "lin", pz: 200, vel: "cone", cone: 8, speed: 75, turb: 10, rotRand: true, spin: 20, blend: "alpha", c0: "#5a5450", c1: "#3a383c", alpha: 0.18, fin: 0.35, fout: 0.6 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 9, life: 0.5, size: 380, sizeVar: 0.1, pz: 1, align: "ground", bright: 0.12, c0: "#ff8a30", c1: "#ff5a10", fin: 0.5, fout: 0.5 } ] },
    heal: { name: "Heal aura", dur: 2.6, loop: true, cam: { dist: 600, tz: 95, pitch: -20 }, layers: [
      { name: "Crosses, big", tex: "tex:boldPlus", spawn: "rate", delay: 0.45, emit: 1.15, rate: 9, life: 1, lifeVar: 0.1, size: 46, sizeVar: 0.25, s0: 0.2, s1: 0.75, ease: "pop", pz: 35, shape: "ring", radius: 74, vel: "cone", cone: 0, speed: 105, speedVar: 0.25, drag: 0.5, blend: "alpha", bright: 1.5, fin: 0.05, fout: 0.3 },
      { name: "Crosses, small", tex: "tex:boldPlus", spawn: "rate", delay: 0.4, emit: 1.3, rate: 11, life: 0.85, lifeVar: 0.15, size: 17, sizeVar: 0.35, s0: 0.3, s1: 0.6, ease: "pop", pz: 15, shape: "ring", radius: 105, vel: "cone", cone: 0, speed: 130, speedVar: 0.35, drag: 0.4, blend: "alpha", bright: 1.5, fin: 0.05, fout: 0.3 },
      { name: "Star of the bloom", tex: "tex:fourStar", delay: 0.02, life: 0.3, size: 230, s0: 0.4, pz: 14, bright: 1.6, c0: "#fffbd0", c1: "#6aff8a", fout: 0.7 },
      { name: "Pulse rising", mesh: "mesh:pulseRing", tex: "tex:pulseBand", spawn: "rate", delay: 0.3, emit: 1.3, rate: 1.6, life: 0.95, s0: 1.1, s1: 0.62, ease: "in", pz: -40, vel: "cone", cone: 0, speed: 215, speedVar: 0, drag: 0.1, tileU: 2, bright: 1.05, duo: true, c0: "#fff6a8", c1: "#d8ff8a", c2: "#12b04e", cmix: 1.1, fin: 0.12, fout: 0.45 },
      { name: "Ribbons rising", mesh: "mesh:healSpiral", tex: "tex:ribbonHead", delay: 0.28, life: 1.15, sweep: true, bright: 0.95, duo: true, c0: "#eaff9a", c1: "#b8ff7a", c2: "#0a9a48", cmix: 1, fout: 0.2 },
      { name: "Ribbons rising again", mesh: "mesh:healSpiral", tex: "tex:ribbonHead", delay: 0.95, life: 1.2, yaw: 90, sweep: true, bright: 0.95, duo: true, c0: "#ffe88a", c1: "#e0ff7a", c2: "#4a9a1a", cmix: 1, fout: 0.2 },
      { name: "Leaves floating", tex: "tex:leafBit", spawn: "rate", delay: 0.35, emit: 1.3, rate: 13, life: 1.05, lifeVar: 0.2, size: 15, sizeVar: 0.4, s0: 0.6, s1: 0.5, pz: 10, shape: "ring", radius: 90, vel: "cone", cone: 20, speed: 120, speedVar: 0.4, orbit: 60, rotRand: true, spin: 200, blend: "alpha", bright: 1.3, fin: 0.1, fout: 0.3 },
      { name: "Golden motes", tex: "tex:softGlow", spawn: "rate", delay: 0.2, emit: 1.6, rate: 34, life: 0.8, lifeVar: 0.3, size: 6, sizeVar: 0.6, s1: 0, ease: "lin", pz: 5, shape: "disc", radius: 120, vel: "cone", cone: 0, speed: 130, speedVar: 0.4, bright: 6, c0: "#fff6a0", c1: "#4aff7a", fin: 0.15 },
      { name: "Crown of leaves, opening", mesh: "mesh:leafCrown", tex: "tex:leafCard", dis: "tex:drawOrder", life: 0.4, s0: 0.55, s1: 1, ease: "out", blend: "alpha", bright: 1.25, d0: 1, d1: 0, dfrom: 0, dsoft: 0.12, dtail: 0, edge: 1.5, ce: "#fff6a0", fout: 0 },
      { name: "Crown of leaves", mesh: "mesh:leafCrown", tex: "tex:leafCard", dis: "tex:inkEaten", delay: 0.4, life: 1.95, s0: 1, s1: 1.07, ease: "lin", blend: "alpha", bright: 1.25, d1: 1, dfrom: 0.62, dsoft: 0.12, dtail: 0.3, edge: 2.5, ce: "#fff08a", fout: 0.08 },
      { name: "Flower, opening", tex: "tex:healFlower", align: "ground", blend: "alpha", dis: "tex:growOut", life: 0.5, size: 380, s0: 0.75, s1: 1, rot: -14, spin: 28, pz: 4, bright: 1.35, d0: 1, d1: 0, dfrom: 0, dsoft: 0.12, dtail: 0, edge: 2, ce: "#fff6a0", fout: 0 },
      { name: "Flower on the ground", tex: "tex:healFlower", align: "ground", blend: "alpha", dis: "tex:dissolveWisps", delay: 0.5, life: 1.95, size: 380, spin: 8, pz: 4, bright: 1.35, d1: 1, dfrom: 0.6, dsoft: 0.2, dtail: 0, edge: 2, ce: "#fff6a0", fout: 0.05 },
      { name: "Wave of life", tex: "tex:windRing", delay: 0.05, life: 0.6, size: 520, s0: 0.25, s1: 1, pz: 6, align: "ground", bright: 0.9, c0: "#f0ffb0", c1: "#1ec85a", fout: 0.8 },
      { name: "Light on the body", tex: "tex:softGlow", delay: 0.2, life: 2.1, size: 150, stretch: 2, pz: 90, bright: 0.35, c0: "#b8ff8a", c1: "#2ee07a", fin: 0.3, fout: 0.4 },
      { name: "Light on the ground", tex: "tex:softGlow", life: 2.5, size: 560, pz: 3, align: "ground", bright: 0.28, c0: "#8aff7a", c1: "#2ed07a", fin: 0.1, fout: 0.3 },
      { name: "Dark ground", tex: "tex:softGlow", life: 2.5, size: 560, pz: 1, align: "ground", blend: "alpha", c0: "#02140c", c1: "#02140c", alpha: 0.85, fin: 0.1, fout: 0.25 } ] },
    lightning: { name: "Lightning strike", dur: 1.6, cam: { dist: 860, tz: 190, pitch: -10 }, layers: [
      { name: "First thread", tex: "skyBolts", life: 0.07, size: 640, bottom: true, pz: -12, sub: "rand", bright: 1.2, c0: "#9a7aff", c1: "#c8b8ff", fin: 0.3, fout: 0 },
      { name: "Strike", tex: "skyBolts", delay: 0.07, life: 0.17, size: 660, bottom: true, pz: -12, step: true, bright: 2.4, duo: true, c0: "#f4f4ff", c1: "#b8a8ff", c2: "#4a1cff", cmix: 1.5, fout: 0.3 },
      { name: "Second strike", tex: "skyBolts", delay: 0.31, life: 0.09, size: 640, rot: 0, py: 8, pz: -12, bottom: true, sub: "rand", bright: 2.2, duo: true, c0: "#f4f4ff", c1: "#c8b8ff", c2: "#5a2aff", cmix: 1.4, fout: 0.4 },
      { name: "Hit", tex: "boltStar", delay: 0.07, life: 0.14, size: 420, pz: 40, step: true, bright: 1.8, duo: true, c0: "#fff4e0", c1: "#a890ff", c2: "#5a20ff", cmix: 1.4, fout: 0.3 },
      { name: "Second hit", tex: "boltStar", delay: 0.31, life: 0.1, size: 300, rot: 70, pz: 40, step: true, bright: 1.6, duo: true, c0: "#f4f0ff", c1: "#a890ff", c2: "#5a20ff", cmix: 1.4, fout: 0.3 },
      { name: "Flash", tex: "tex:softGlow", delay: 0.07, life: 0.12, size: 560, pz: 50, bright: 1, c0: "#d0c4ff", c1: "#5a3cff", fout: 0.8 },
      { name: "Sparks", tex: "tex:sparkStreak", delay: 0.07, count: 46, life: 0.7, lifeVar: 0.45, size: 5, stretch: 10, s1: 0.1, ease: "lin", pz: 8, vel: "cone", cone: 150, speed: 950, speedVar: 0.6, drag: 1.8, grav: -1300, align: "vel", bright: 11, c0: "#fff0d8", c1: "#7a5cff" },
      { name: "Stones", mesh: "mesh:rockChunk", delay: 0.08, count: 14, life: 0.9, lifeVar: 0.25, mscale: 0.26, sizeVar: 0.7, s1: 0.4, ease: "in", vel: "cone", cone: 110, speed: 560, speedVar: 0.5, grav: -1500, rotRand: true, spin: 420, blend: "lit", c0: "#4a4858", c1: "#4a4858", fout: 0 },
      { name: "Late arcs in the smoke", tex: "boltStar", spawn: "rate", delay: 0.42, emit: 0.6, rate: 11, life: 0.1, lifeVar: 0.3, size: 190, sizeVar: 0.4, pz: 34, shape: "disc", radius: 95, rotRand: true, sub: "rand", bright: 1.7, duo: true, c0: "#f4f0ff", c1: "#a890ff", c2: "#5a20ff", cmix: 1.4, fout: 0.4 },
      { name: "Smoke that rises", tex: "u2StormSmoke", dis: "tex:dissolveWisps", d0: 0, d1: 1, dfrom: 0.3, dsoft: 0.5, dtail: 0, delay: 0.1, count: 8, life: 1.3, lifeVar: 0.15, size: 200, sizeVar: 0.3, s0: 0.35, s1: 1.35, pz: 40, shape: "disc", radius: 25, vel: "cone", cone: 40, speed: 330, speedVar: 0.6, drag: 3, grav: 40, blend: "alpha", bright: 1, c0: "#ffffff", c1: "#8a7ac0", alpha: 0.8, fin: 0.12, fout: 0.4 },
      { name: "Smoke on the ground", tex: "u2StormSmoke", dis: "tex:dissolveWisps", d0: 0, d1: 1, dfrom: 0.25, dsoft: 0.5, dtail: 0, delay: 0.09, count: 20, life: 1.25, lifeVar: 0.15, size: 190, sizeVar: 0.35, stretch: 0.75, s0: 0.35, s1: 1.4, pz: 30, shape: "ring", radius: 45, vel: "radial", flat: 0.95, speed: 480, speedVar: 0.35, drag: 4.5, blend: "alpha", bright: 1, c0: "#ffffff", c1: "#8a7ac0", alpha: 0.85, fin: 0.1, fout: 0.4 },
      { name: "Crawl on the ground", tex: "boltCrawl", delay: 0.08, life: 0.7, size: 600, s0: 0.5, s1: 1, pz: 5, align: "ground", step: true, bright: 1.7, duo: true, c0: "#e8e0ff", c1: "#8a6aff", c2: "#3a10e0", cmix: 1.5, fout: 0.7 },
      { name: "Burning cracks", tex: "tex:boltCracks", delay: 0.07, life: 1.45, size: 460, s0: 0.75, s1: 1, ease: "pop", pz: 4, align: "ground", bright: 1.9, duo: true, c0: "#d8ccff", c1: "#6a3cff", c2: "#2a08c0", cmix: 1.2, fout: 0.85, tex2: "tex:perlin", t2m: "mul", t2s: 0.8, t2b: 2.1, t2U: 1.5, t2V: 1.5, t2X: 0.2, t2Y: 0.3 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.07, life: 0.5, size: 760, pz: 3, align: "ground", bright: 0.8, c0: "#9a8aff", c1: "#3a1cff", fout: 0.95 },
      { name: "Burnt ground", tex: "tex:stoneCracks", delay: 0.07, life: 1.5, size: 460, s0: 0.75, s1: 1, ease: "pop", pz: 2, align: "ground", blend: "alpha", bright: 0.45, c0: "#8a88b0", c1: "#8a88b0", fout: 0.25 },
      { name: "Dark ground", tex: "tex:softGlow", life: 1.6, size: 720, pz: 1, align: "ground", blend: "alpha", c0: "#030208", c1: "#030208", alpha: 0.9, fin: 0.05, fout: 0.25 } ] },
    slam: { name: "Ground slam", dur: 2, cam: { dist: 800, tz: 80, pitch: -17 }, layers: [
      { name: "Flash", tex: "tex:impactFlash", life: 0.07, size: 620, pz: 45, bright: 1.7, c0: "#fff0d0", c1: "#ffa040", fout: 0.3 },
      { name: "Orange light", tex: "tex:softGlow", life: 0.3, size: 620, s0: 0.7, pz: 40, bright: 1.1, c0: "#ff9a3a", c1: "#d8400a", fout: 0.85 },
      { name: "Embers", tex: "tex:sparkStreak", count: 34, life: 0.6, lifeVar: 0.5, size: 5, stretch: 8, s1: 0.1, ease: "lin", pz: 12, vel: "cone", cone: 140, speed: 950, speedVar: 0.6, drag: 2.4, grav: -900, align: "vel", bright: 9, c0: "#ffe0a0", c1: "#ff6a1a" },
      { name: "Stones", mesh: "mesh:rockChunk", count: 26, life: 1.15, lifeVar: 0.25, mscale: 0.36, sizeVar: 0.75, s1: 0.5, ease: "in", shape: "ring", radius: 90, vel: "cone", cone: 75, speed: 680, speedVar: 0.5, grav: -1500, rotRand: true, spin: 420, blend: "lit", c0: "#7a6656", c1: "#7a6656", fout: 0 },
      { name: "Dust skirt, front", tex: "fl2SoftDust", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.6, dtail: 0, count: 38, life: 0.95, lifeVar: 0.3, size: 215, sizeVar: 0.3, stretch: 0.68, s0: 0.35, s1: 1.4, pz: 26, shape: "ring", radius: 95, vel: "radial", flat: 1, speed: 900, speedVar: 0.3, drag: 4.2, grav: 40, blend: "alpha", bright: 1.1, c0: "#fff0e4", c1: "#5a504a", alpha: 0.5, fin: 0.05, fout: 0.6 },
      { name: "Dust thrown up", tex: "fl2SoftDust", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.6, dtail: 0, count: 22, life: 0.95, lifeVar: 0.3, size: 190, sizeVar: 0.3, stretch: 1.25, s0: 0.3, s1: 1.35, pz: 20, shape: "disc", radius: 45, vel: "cone", cone: 46, speed: 760, speedVar: 0.45, drag: 3.6, grav: -140, blend: "alpha", c0: "#fff0e4", c1: "#4a403a", alpha: 0.5, fin: 0.05, fout: 0.6 },
      { name: "Dark dust that stays", tex: "fl2SoftDust", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.6, dtail: 0, delay: 0.08, count: 20, life: 1.5, lifeVar: 0.25, size: 240, sizeVar: 0.3, stretch: 0.7, s0: 0.5, s1: 1.4, pz: 34, shape: "ring", radius: 130, vel: "radial", flat: 0.9, speed: 420, speedVar: 0.5, drag: 3, grav: 30, blend: "alpha", bright: 0.5, c0: "#b8a898", c1: "#5a524c", alpha: 0.35, fin: 0.2, fout: 0.6 },
      { name: "Painted stone", mesh: "mesh:stoneCrater", tex: "tex:stoneFacets", life: 1.55, mscale: 1.006, s0: 0.25, s1: 1, ease: "pop", pz: -6, cap: true, face1: true, blend: "alpha", c0: "#ffffff", c1: "#8a8280", fout: 0 },
      { name: "Slabs pushed up", mesh: "mesh:stoneCrater", life: 1.55, s0: 0.25, s1: 1, ease: "pop", pz: -6, blend: "lit", c0: "#3a302a", c1: "#3a302a", fout: 0 },
      { name: "Slabs sinking", mesh: "mesh:stoneCrater", delay: 1.55, life: 0.45, s0: 1, s1: 0.8, ease: "in", pz: -6, grav: -1100, blend: "lit", c0: "#3a302a", c1: "#3a302a", fout: 0 },
      { name: "Shock ring", tex: "tex:shockwave", life: 0.15, size: 700, s0: 0.3, s1: 1.1, pz: 5, align: "ground", bright: 0.55, c0: "#ffd8a0", c1: "#a05a28", fout: 0.8 },
      { name: "Fire in the cracks", tex: "tex:hotCracks", life: 1.5, size: 760, s0: 0.55, s1: 1, ease: "pop", pz: 4, align: "ground", bright: 2.6, duo: true, c0: "#ffc060", c1: "#ff6a1a", c2: "#c81e00", cmix: 1.2, fout: 0.75, tex2: "tex:perlin", t2m: "mul", t2s: 0.7, t2b: 2.1, t2U: 2, t2V: 2, t2X: 0.15, t2Y: 0.25 },
      { name: "Broken ground", tex: "tex:stoneCracks", life: 2, size: 760, s0: 0.55, s1: 1, ease: "pop", pz: 3, align: "ground", blend: "alpha", fout: 0.2 },
      { name: "Fire light on the ground", tex: "tex:softGlow", life: 0.7, size: 720, pz: 2, align: "ground", bright: 0.9, c0: "#ff9a40", c1: "#c83a08", fout: 0.9 },
      { name: "Dark ground", tex: "tex:softGlow", life: 2, size: 800, pz: 1, align: "ground", blend: "alpha", c0: "#050302", c1: "#050302", alpha: 0.95, fin: 0.03, fout: 0.25 } ] },
    portal: { name: "Arcane portal", dur: 2, loop: true, cam: { dist: 560, tz: 115 }, layers: [
      { name: "Sparkles", tex: "tex:starGlint", spawn: "loop", rate: 14, life: 0.9, lifeVar: 0.4, size: 20, sizeVar: 0.6, s0: 0.2, s1: 0, pz: 125, shape: "sphere", radius: 95, vel: "radial", speed: 60, bright: 5, c0: "#ffffff", c1: "#a35cff", fin: 0.2 },
      { name: "Core", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 90, pz: 125, bright: 1.2, c0: "#9fd8ff", c1: "#9fd8ff", fin: 0.5, fout: 0.5 },
      { name: "Vortex", tex: "tex:portalArms", tex2: "tex:perlin", t2m: "mul", t2b: 2.2, t2s: 0.7, t2X: -0.1, t2Y: 0.35, uvm: "polar", ptw: 0.6, panX: 0.12, panY: 0.22, tileV: 0.5, msk: "tex:discMask", spawn: "loop", rate: 1, life: 2, size: 225, pz: 125, bright: 1.5, c0: "#c79cff", c1: "#c79cff", fin: 0.5, fout: 0.5 },
      { name: "Halo", tex: "tex:rimWaves", dst: "tex:perlin", dsU: 0.05, dsV: 0.06, dsX: 0.15, dsY: 0.2, uvm: "polar", panX: -0.15, tileU: 2, spawn: "loop", rate: 1, life: 2, size: 270, pz: 125, blend: "add", bright: 1.6, fin: 0.5, fout: 0.5 },
      { name: "Glow", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 520, pz: 125, bright: 0.22, c0: "#7a3cff", c1: "#7a3cff", fin: 0.5, fout: 0.5 },
      { name: "Mist", tex: "smokeAtlas", spawn: "loop", rate: 7, life: 2.2, lifeVar: 0.2, size: 90, sizeVar: 0.3, s0: 0.6, s1: 1.4, pz: 14, shape: "disc", radius: 60, vel: "radial", flat: 1, speed: 45, rotRand: true, spin: 12, blend: "alpha", c0: "#7a55c8", c1: "#3a2470", alpha: 0.28, fin: 0.35, fout: 0.55 },
      { name: "Light on the ground", tex: "tex:softGlow", spawn: "loop", rate: 1, life: 2, size: 480, pz: 1, align: "ground", bright: 0.45, c0: "#7a3cff", c1: "#7a3cff", fin: 0.5, fout: 0.5 } ] },
    ice: { name: "Ice burst", dur: 2.4, cam: { dist: 700, tz: 95, pitch: -15 }, layers: [
      { name: "Flash", tex: "tex:thinStar", delay: 0.05, life: 0.11, size: 560, pz: 95, bright: 2, c0: "#e8fbff", c1: "#6fd0ff", fout: 0.6 },
      { name: "Shatter, flash", tex: "tex:thinStar", delay: 1.68, life: 0.12, size: 420, pz: 95, rot: 20, bright: 1.3, c0: "#e0f8ff", c1: "#4ab0ff", fout: 0.6 },
      { name: "Cold light", tex: "tex:softGlow", delay: 0.05, life: 0.35, size: 520, pz: 70, bright: 0.9, c0: "#5ac8ff", c1: "#1a5cff", fout: 0.85 },
      { name: "Frost dust", tex: "tex:starGlint", delay: 0.08, count: 30, life: 1.2, lifeVar: 0.4, size: 20, sizeVar: 0.6, s0: 0.7, s1: 0, ease: "lin", pz: 70, vel: "radial", speed: 420, speedVar: 0.6, drag: 2.6, grav: -70, bright: 3.4, c0: "#ffffff", c1: "#5ab0ff", fout: 0.4 },
      { name: "Shatter, ice dust", tex: "tex:starGlint", delay: 1.68, count: 50, life: 0.68, lifeVar: 0.3, size: 17, sizeVar: 0.6, s0: 1, s1: 0, ease: "lin", pz: 95, shape: "sphere", radius: 80, vel: "radial", speed: 230, speedVar: 0.6, drag: 1.5, grav: -160, bright: 2.2, c0: "#ffffff", c1: "#4aa8ff", fout: 0.4 },
      { name: "Flakes that fall", tex: "tex:starGlint", spawn: "rate", delay: 0.4, emit: 1.2, rate: 26, life: 0.9, lifeVar: 0.3, size: 13, sizeVar: 0.5, s0: 1, s1: 0.3, ease: "lin", pz: 190, shape: "disc", radius: 120, vel: "cone", cone: 60, speed: -70, speedVar: 0.5, grav: -90, turb: 22, bright: 1.8, c0: "#e8fbff", c1: "#5ab8ff", fin: 0.2, fout: 0.4 },
      { name: "Shards", mesh: "mesh:iceShard", delay: 0.05, count: 18, life: 0.9, lifeVar: 0.3, mscale: 0.4, sizeVar: 0.7, s1: 0.2, ease: "in", pz: 40, vel: "cone", cone: 140, speed: 700, speedVar: 0.5, grav: -1300, rotRand: true, spin: 460, blend: "lit", c0: "#8ad0f4", c1: "#8ad0f4", fout: 0 },
      { name: "Shatter, big pieces", mesh: "mesh:iceShard", delay: 1.68, count: 46, life: 0.68, lifeVar: 0.12, mscale: 0.9, sizeVar: 0.65, s1: 0, ease: "in", pz: 85, shape: "sphere", radius: 65, vel: "radial", speed: 330, speedVar: 0.5, grav: -760, rotRand: true, spin: 300, blend: "lit", c0: "#6cc0f0", c1: "#a8e4ff", fout: 0 },
      { name: "Cracks", mesh: "mesh:iceBloom", tex: "tex:u1IceCracks", dis: "tex:perlin", delay: 1.3, life: 0.46, mscale: 1.02, s1: 1.02, face1: true, tileU: 3, tileV: 2, bright: 0.7, c0: "#7adcff", c1: "#d8f8ff", d0: 1, d1: 0, dfrom: 0, dsoft: 0.2, dtail: 0.6, dax: "b", fout: 0.15 },
      { name: "Glint that sweeps", mesh: "mesh:iceBloom", tex: "tex:u1GlintBand", delay: 0.35, life: 1.33, mscale: 1.014, s1: 1, cap: true, face1: true, panX: 0.85, bright: 0.55, c0: "#c8f4ff", c1: "#c8f4ff", fin: 0.15, fout: 0.05 },
      { name: "Light inside", mesh: "mesh:iceBloom", tex: "tex:iceGlow", delay: 0.05, life: 1.63, mscale: 1.012, s0: 0.1, s1: 1, ease: "pop", face1: true, tileU: 1, bright: 0.9, c0: "#8af0ff", c1: "#4aa4ff", fin: 0, fout: 0.1, panU: 0.06 },
      { name: "Painted facets", mesh: "mesh:iceBloom", tex: "tex:iceFacets", delay: 0.05, life: 1.98, mscale: 1.006, s0: 0.1, s1: 1, ease: "pop", cap: true, face1: true, blend: "alpha", bright: 1.15, tex2: "tex:iceDepths", t2m: "mul", t2s: 0.85, t2b: 2, fout: 0, dis: "tex:shardBreak", d0: 0, d1: 1, dfrom: 0.82, dsoft: 0.06, dtail: 0.25, dax: "v", dtu: 3, dtv: 2, edge: 2.5, ce: "#8ae0ff" },
      { name: "Crystals", mesh: "mesh:iceBloom", delay: 0.05, life: 1.63, s0: 0.1, s1: 1, ease: "pop", blend: "lit", c0: "#2a70b8", c1: "#2a70b8", fout: 0 },
      { name: "Cold breath", tex: "coldPuffs", dis: "tex:wispHoles", d0: 0, d1: 0.9, dfrom: 0.15, dsoft: 0.6, dtail: 0, delay: 0.05, count: 22, life: 0.7, lifeVar: 0.25, size: 95, sizeVar: 0.45, stretch: 0.7, s0: 0.3, s1: 1.5, pz: 20, shape: "ring", radius: 60, vel: "radial", flat: 1, speed: 820, speedVar: 0.35, drag: 4, blend: "alpha", bright: 1.1, c0: "#d8f8ff", c1: "#6ab0e0", alpha: 0.42, fin: 0.06, fout: 0.7 },
      { name: "Shatter, cold cloud", tex: "coldPuffs", dis: "tex:wispHoles", d0: 0, d1: 0.95, dfrom: 0.1, dsoft: 0.7, dtail: 0, delay: 1.68, count: 14, life: 0.68, lifeVar: 0.15, size: 130, sizeVar: 0.4, s0: 0.4, s1: 1.4, pz: 60, shape: "sphere", radius: 50, vel: "radial", speed: 260, speedVar: 0.4, drag: 3, blend: "alpha", c0: "#d8f8ff", c1: "#8cc4e8", alpha: 0.35, fin: 0.08, fout: 0.6, bright: 1.15 },
      { name: "Cold mist that flows", tex: "tex:u1ColdFlow", uvm: "polar", dst: "tex:perlin", dsU: 0.05, dsV: 0.08, dsX: 0.1, dsY: -0.3, delay: 0.35, life: 1.95, size: 680, s0: 0.7, s1: 1.08, ease: "lin", spin: 14, pz: 8, align: "ground", blend: "alpha", bright: 1, c0: "#a8e4ff", c1: "#5aa4dc", alpha: 0.6, fin: 0.25, fout: 0.4, panX: 0.03, panY: -0.35, msk: "tex:u1MistDisc", mbend: false, ptw: 0.15 },
      { name: "Frost wave", tex: "frostRing", delay: 0.04, life: 0.45, size: 620, s0: 0.5, s1: 1, pz: 6, align: "ground", blend: "alpha", bright: 1.3, c0: "#a8e4ff", c1: "#3a8ce0", alpha: 0.8, fout: 0.3 },
      { name: "Ferns of frost", tex: "tex:frostFerns", life: 2.38, size: 560, s0: 0.12, s1: 1, ease: "out", pz: 4, align: "ground", bright: 0.75, c0: "#e0f8ff", c1: "#7ac8ff", fout: 0.1, dis: "tex:shardBreak", d0: 0, d1: 1, dfrom: 0.75, dsoft: 0.3, dtail: 0 },
      { name: "Sheet of frost", tex: "tex:frostSheet", life: 2.38, size: 560, s0: 0.12, s1: 1, ease: "out", pz: 3, align: "ground", blend: "alpha", alpha: 0.85, fout: 0.1, dis: "tex:shardBreak", d0: 0, d1: 1, dfrom: 0.75, dsoft: 0.2, dtail: 0 },
      { name: "Light on the ground", tex: "tex:softGlow", delay: 0.04, life: 0.7, size: 700, pz: 2, align: "ground", bright: 0.45, c0: "#6ad0ff", c1: "#1a5cff", fout: 0.9 },
      { name: "Dark ground", tex: "tex:softGlow", life: 2.4, size: 760, pz: 1, align: "ground", blend: "alpha", c0: "#020814", c1: "#020814", alpha: 0.85, fin: 0.1, fout: 0.2 } ] }
  };
  Object.assign(READY, AF.inkEffects || {}, AF.refEffects || {});   // v117: ex-ink.js ; v125: presets-ref.js
  const CAM0 = { yaw: 20, pitch: -12, dist: 640, tx: 0, ty: 0, tz: 90 };   // every ready effect says how it is best seen
  function fromReady(k) { const r = JSON.parse(JSON.stringify(READY[k])); V.bg = r.bg || (V.bg === "paper" ? "dark" : V.bg); Object.assign(cam, CAM0, r.cam || {});   // black ink needs a light background, light needs a dark one
    r.layers.forEach((l, i) => { l.id = i + 1; if (typeof l.tex === "string") l.tex = { key: l.tex }; SLOTS.forEach(k => { if (typeof l[k] === "string") l[k] = { key: l[k] }; }); if (typeof l.mesh === "string") l.mesh = { key: l.mesh }; }); return clean(r); }

  /* ======================= motion: position, size, color of every particle at time t ======================= */
  const rnd = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const lin = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.pow(v / 255, 2.2)); };
  const easeS = (m, u) => m === "out" ? 1 - Math.pow(1 - u, 3) : m === "in" ? u * u : m === "pop" ? 1 - Math.pow(1 - Math.min(1, u / .12), 3) : u;
  const spanOf = L => L.life * (1 + L.lifeVar) + (L.spawn === "rate" ? L.emit : 0);
  /* calls out(particle) for every particle alive. t: seconds; loop: the effect repeats every dur and continuous layers are already running */
  function particles(L, t, dur, loop, out) {
    const maxLife = L.life * (1 + L.lifeVar);
    const one = (i, cyc, born) => {
      const s = L.id * 101 + cyc * 7919, life = L.life * (1 + (rnd(i, s, 1) * 2 - 1) * L.lifeVar), age = t - born;
      if (age < 0 || age >= life) return;
      const u = age / life, a1 = rnd(i, s, 2) * Math.PI * 2, r2 = rnd(i, s, 3), r3 = rnd(i, s, 4);
      let ox = 0, oy = 0, oz = 0, dx, dy, dz;
      const cz = r2 * 2 - 1, sz = Math.sqrt(1 - cz * cz); dx = sz * Math.cos(a1); dy = sz * Math.sin(a1); dz = cz;   // random direction
      if (L.shape === "sphere") { const q = Math.cbrt(r3) * L.radius; ox = dx * q; oy = dy * q; oz = dz * q; }
      else if (L.shape === "ring" || L.shape === "disc") { const q = L.shape === "ring" ? L.radius : Math.sqrt(r3) * L.radius; dx = Math.cos(a1); dy = Math.sin(a1); dz = 0; ox = dx * q; oy = dy * q; }
      let vx = 0, vy = 0, vz = 0;
      if (L.vel !== "none") {
        const sp = L.speed * (1 + (rnd(i, s, 5) * 2 - 1) * L.speedVar);
        if (L.vel === "radial") { let z = dz * (1 - L.flat), k = 1 / (Math.hypot(dx, dy, z) || 1); vx = dx * k * sp; vy = dy * k * sp; vz = z * k * sp; }
        else { const half = clamp(L.cone, 0, 360) * 0.5 * D2R, c = 1 - rnd(i, s, 6) * (1 - Math.cos(half)), q = Math.sqrt(Math.max(0, 1 - c * c)), b = rnd(i, s, 7) * Math.PI * 2, e1 = Math.cos(b) * q * sp, e2 = Math.sin(b) * q * sp;
          if (L.vel === "cone") { vx = e1; vy = e2; vz = c * sp; } else { vx = c * sp; vy = e1; vz = e2; } }
      }
      const k = L.drag; let f, h;   // drag k: v' = g - k v, solved exactly
      if (k > 1e-3) { const e = Math.exp(-k * age); f = (1 - e) / k; h = L.grav * (age - f) / k; } else { f = age; h = 0.5 * L.grav * age * age; }
      let x = ox + vx * f, y = oy + vy * f, z = oz + vz * f + h;
      const e = k > 1e-3 ? Math.exp(-k * age) : 1; let wx = vx * e, wy = vy * e, wz = vz * e + (k > 1e-3 ? L.grav * (1 - e) / k : L.grav * age);
      if (L.turb && !L.mesh) { const p = rnd(i, s, 8) * 20, q = L.turb * u; x += (Math.sin(age * 2.7 + p) + 0.5 * Math.sin(age * 5.9 + p * 2.1)) * q; y += (Math.sin(age * 3.1 + p * 1.7) + 0.5 * Math.sin(age * 6.7 + p)) * q; z += Math.sin(age * 4.3 + p * 1.3) * q * 0.4; }
      if (L.orbit) { const w = L.orbit * age * D2R, c = Math.cos(w), n = Math.sin(w); [x, y] = [x * c - y * n, x * n + y * c]; [wx, wy] = [wx * c - wy * n, wx * n + wy * c]; }
      const sv = 1 + (rnd(i, s, 9) * 2 - 1) * L.sizeVar, sc = sv * (L.s0 + (L.s1 - L.s0) * easeS(L.ease, u));
      let a = L.alpha; if (L.fin > 0 && u < L.fin) a *= u / L.fin; if (L.fout > 0 && u > 1 - L.fout) a *= (1 - u) / L.fout;
      out({ x: x + L.px + (L.spawn === "rate" && L.emx ? L.emx * i / L.rate : 0), y: y + L.py, z: z + L.pz, vx: wx, vy: wy, vz: wz, u, age, sc, a, i, s, spin: L.rotRand ? (rnd(i, s, 10) * 2 - 1) * L.spin : L.spin, r0: L.rotRand ? rnd(i, s, 11) * 360 : 0, rx: rnd(i, s, 12), ry: rnd(i, s, 13), rf: rnd(i, s, 14) });
    };
    if (L.spawn === "loop") {
      const a = Math.floor((t - maxLife) * L.rate), b = Math.floor(t * L.rate), n0 = loop ? a : Math.max(0, a);
      for (let i = n0; i <= b; i++) { const born = i / L.rate; if (!loop && born > dur) break; one(i, 0, born); }
      return;
    }
    const cycles = []; if (loop) { const c1 = Math.floor(t / dur); for (let c = c1; c >= c1 - Math.ceil((L.delay + spanOf(L)) / dur); c--) cycles.push(c); } else cycles.push(0);
    for (const c of cycles) { const t0 = c * dur + L.delay;
      if (L.spawn === "burst") { if (t >= t0 && t < t0 + maxLife) for (let i = 0; i < L.count; i++) one(i, c, t0); }
      else { const n = Math.max(1, Math.floor(L.emit * L.rate)); for (let i = Math.max(0, Math.floor((t - t0 - maxLife) * L.rate)); i < n && t0 + i / L.rate <= t; i++) one(i, c, t0 + i / L.rate); } }
  }
  /* FRotationMatrix of Unreal (degrees): rows = where X, Y, Z of the object go */
  function ueRot(roll, pitch, yaw) {
    const sr = Math.sin(roll * D2R), cr = Math.cos(roll * D2R), sp = Math.sin(pitch * D2R), cp = Math.cos(pitch * D2R), sy = Math.sin(yaw * D2R), cy = Math.cos(yaw * D2R);
    return [cp * cy, cp * sy, sp, sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp, -(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp];
  }

  /* ======================= sources: rendered once, kept until they change ======================= */
  const cache = new Map();   // source key -> { status, canvas, cols, rows, frames, fps, vary, mode, name } | { status, mesh frames }
  const dataIds = new WeakMap(); let dataN = 0;
  function keyOf(s) { if (!s) return ""; if (s.key) return s.key; if (s.cur) return "cur"; if (!dataIds.has(s.data)) dataIds.set(s.data, hash(JSON.stringify(s.data))); return "own:" + dataIds.get(s.data); }
  function hash(t) { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length; }
  const baked = s => { const c = s && cache.get(keyOf(s)); return c && c.ok ? c : null; };
  function projectOf(s) { return s.key ? host.presetProject(s.key) : s.cur ? host.currentProject() : s.data; }
  function srcName(s) { if (!s) return "none"; if (s.cur) return "Graph being edited"; if (s.key) return host.presetName(s.key); return s.name || "My graph"; }
  let queue = [], baking = false; const again = new Set();
  function want(s) { if (!s) return; const k = keyOf(s); if (cache.has(k) || queue.some(q => q.k === k)) return; queue.push({ k, s }); if (!baking) { baking = true; setTimeout(bakeNext, 0); } }
  const used = k => { const e = fx(); return !!e && e.layers.some(l => (l.tex && keyOf(l.tex) === k) || (l.mesh && keyOf(l.mesh) === k) || SLOTS.some(x => l[x] && keyOf(l[x]) === k)); };
  function bakeNext() {
    let q = queue.shift(); while (q && !used(q.k)) q = queue.shift();   // the effect was changed meanwhile: its old sources are not needed any more
    if (!q) { baking = false; ui.busy(); return; }
    ui.busy(srcName(q.s)); 
    const failed = err => { console.warn("effect source", q.k, err); return { ok: false, err: err.message || String(err) }; };
    const done = e => { const old = cache.get(q.k); if (old) freeGpu(old); cache.set(q.k, e); dirty = true; ui.layers(); if (ui.fields) ui.inspector(); bakeNext(); };
    /* v119: a texture is rendered a few frames at a time, the effect keeps playing meanwhile */
    const run = job => { try {
        if (!on || host.busy()) return setTimeout(run, 120, job);   // another workspace or an export owns the graphics card
        if (!used(q.k)) { job.free(); return bakeNext(); }
        const b = job.step(); if (!b) return setTimeout(run, 4, job);
        if (b.waitImages && !again.has(q.k)) { again.add(q.k); setTimeout(() => { cache.delete(q.k); want(q.s); }, 700); }   // imported images load after the first render
        done(Object.assign({ ok: true, name: srcName(q.s) }, b));
      } catch (err) { job.free(); done(failed(err)); } };
    setTimeout(() => {
      let e = { ok: false, err: "" };
      try { const pr = projectOf(q.s); if (!pr) throw new Error("this example no longer exists");
        if (pr.kind === "mesh") { const m = host.bakeMesh(pr); e = { ok: true, mesh: m, name: srcName(q.s) }; }
        else return run(host.bakeSteps(pr)); }
      catch (err) { e = failed(err); }
      done(e);
    }, 16);
  }
  function freeGpu(e) { if (!gl) return; if (e.gtex) { gl.deleteTexture(e.gtex); e.gtex = null; } if (e.gpu) { e.gpu.forEach(m => { gl.deleteVertexArray(m.vao); m.bufs.forEach(b => gl.deleteBuffer(b)); }); e.gpu = null; } }

  /* ======================= renderer: HDR, bloom, filmic tone curve ======================= */
  let cv = null, gl = null, G2 = null, W = 0, H = 0, FBO = null, fmtHDR = null;
  const VS_SPR = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec3 c; layout(location=2) in vec3 r; layout(location=3) in vec3 u; layout(location=4) in vec4 col; layout(location=5) in vec3 f; layout(location=6) in vec2 g;
uniform mat4 VP; out vec2 v; out vec4 k; out vec4 w; flat out vec3 fr; flat out vec2 pr;
void main(){ v = q; pr = g; k = col; fr = f; vec3 p = c + r * (q.x - .5) + u * (q.y - .5); gl_Position = VP * vec4(p, 1.); w = vec4(p, gl_Position.w); }`;
  /* same sums as the exported materials: color = texture x Particle Color, opacity = texture alpha (or the mask) x Particle Color.A */
  const LOOK = `uniform sampler2D T, Q, T2, DT, MK; uniform vec3 grid; uniform int gray, add, over; out vec4 o;
/* v133, the flowing texture. UV as in Unreal (V goes down). tn = tiling, offset | t2, td = tiling, offset | tb = distortion U, V, it bends the mask, flowing | tm = second: 0 none 1 multiply 2 add 3 cut, strength, boost, mask on | gg = gray of T2, DT, MK, Q
   dq = dissolve tiling, Lerp on, bright part | dz = dissolve scroll, side */
uniform vec4 tn, t2, td, tb, tm, dq; uniform ivec4 gg; uniform vec3 dz, c2, ce; uniform vec2 rl;   // rl = rolled up around the center, twist
vec4 cell(vec2 p, float i){ float n = grid.x * grid.y; i = mod(i, n); vec2 g = vec2(mod(i, grid.x), floor(i / grid.x)); vec2 e = grid.xy / vec2(textureSize(T, 0)) * .5; p = clamp(p, e, 1. - e); return textureLod(T, vec2((g.x + p.x) / grid.x, (g.y + 1. - p.y) / grid.y), 0.); }
float val(vec4 t, int g){ return g == 1 ? t.r : pow(max(t.r, 0.), 2.2); }
vec2 bend(vec2 q){ return tb.x == 0. && tb.y == 0. ? vec2(0.) : (val(texture(DT, q * td.xy + td.zw), gg.y) - .5) * tb.xy; }
vec2 roll(vec2 q){ if (rl.x < .5) return q; vec2 d = q - .5; float l = length(d) * 2.; return vec2(atan(d.y, d.x) / 6.2831853 + .5 + rl.y * l, l); }
vec4 smp(sampler2D s, vec2 p){ return rl.x < .5 ? texture(s, p) : textureLod(s, p, 0.); }   // no mip maps around the center: they would draw a line where the two sides touch
/* p: UV of the texture, r: UV of the picture or of the mesh (both with V up), rf: random number of the particle, th: threshold of the dissolve */
void surf(vec2 p, vec2 r, vec3 fr, float rf, vec4 ds, vec4 k, out vec3 tc, out float ta, out vec3 pc, out float A){
  vec2 q = vec2(r.x, 1. - r.y), bd = bend(q); vec4 a;
  if (tb.w > .5) a = smp(T, roll(vec2(p.x, 1. - p.y)) * tn.xy + tn.zw + rf * vec2(1., .73) + bd); else { a = cell(p, fr.x); if (fr.z > 0.) a = mix(a, cell(p, fr.y), fr.z); }
  tc = gray == 1 ? a.rrr : pow(max(a.rgb, 0.), vec3(2.2)); ta = gray == 1 ? (add == 1 ? 1. : a.r) : a.a; A = k.a; pc = k.rgb;
  if (tm.x > .5) { vec4 b = smp(T2, roll(q) * t2.xy + t2.zw + (tm.x < 2.5 ? bd : vec2(0.))); vec3 c = gg.x == 1 ? b.rrr : pow(max(b.rgb, 0.), vec3(2.2));
    if (tm.x < 1.5) { vec3 m = mix(vec3(1.), c * tm.z, tm.y); tc *= m; if (gray == 1 && add == 0) ta = min(ta * m.r, 1.); } else if (tm.x < 2.5) { tc += c * tm.z * tm.y; if (gray == 1 && add == 0) ta = min(ta + c.r * tm.z * tm.y, 1.); } else A *= mix(1., min((gg.x == 1 ? b.r : b.a) * tm.z, 1.), tm.y); }
  if (tm.w > .5) { vec4 m = texture(MK, clamp(q + bd * tb.z, .002, .998)); A *= gg.z == 1 ? m.r : m.a; }
  if (dq.z > .5) pc = mix(c2, pc, clamp(tc.r * dq.w, 0., 1.));
  if (ds.w > .5) { float n = val(texture(Q, q * dq.xy + dz.xy), gg.w), s = dz.z < .5 ? q.x : dz.z < 1.5 ? q.y : 1. - q.y, m = clamp((mix(n, s, ds.z) - ds.x) / ds.y, 0., 1.); pc += ce * 4. * m * (1. - m); A *= m; } }
void put(vec3 c, float a){ if (over == 1) { o = vec4(.055, .018, .004, 0.); return; } o = vec4(c * a, add == 1 ? 0. : a); }`;
  const FS_SPR = `#version 300 es
precision highp float; in vec2 v; in vec4 k; in vec4 w; flat in vec3 fr; flat in vec2 pr; uniform vec2 soft; uniform vec4 ds; ${LOOK}
/* soft: height of the camera, fade distance. Depth Fade of Unreal: how far the floor is behind this pixel, along the view */
void main(){ float d = 1.; if (soft.y > 0.) { if (w.z <= 0.) discard; d = clamp(w.w * w.z / max(soft.x - w.z, 1e-3) / soft.y, 0., 1.); if (w.z >= soft.x) d = 1.; }
  vec3 tc, pc; float ta, A; surf(v, v, fr, pr.y, vec4(pr.x, ds.yzw), vec4(k.rgb, k.a * d), tc, ta, pc, A); put(tc * pc, ta * A); }`;
  const VS_MSH = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 t; layout(location=3) in vec4 vc;
uniform mat4 VP; uniform mat3 M; uniform vec3 P0; uniform float sc; out vec2 v; out vec3 N, w; out vec4 vcol;
void main(){ v = t; vcol = vc; N = M * n; w = M * (p * sc) + P0; gl_Position = VP * vec4(w, 1.); }`;
  const FS_MSH = `#version 300 es
precision highp float; in vec2 v; in vec3 N, w; in vec4 vcol; uniform vec4 k, uv; uniform vec3 fr, eye; uniform float rnd; uniform int lit, sweep, swp, wrap; uniform vec4 ds, rm; uniform vec3 cr, VR, VU; uniform int one, cap; ${LOOK}
void main(){
  if (lit == 1) { vec3 n = normalize(N); if (dot(n, eye - w) < 0.) n = -n; vec3 L = normalize(vec3(-.45, -.5, .8)); float d = max(dot(n, L), 0.), h = .5 + .5 * n.z;
    o = over == 1 ? vec4(.055, .018, .004, 0.) : vec4(k.rgb * (.95 * d + .16 * h + .05), 1.); return; }
  vec3 V = normalize(eye - w), nn = normalize(N); float fc = dot(nn, V); if (one == 1 && fc < 0.) discard; if (fc < 0.) { nn = -nn; fc = -fc; }
  vec2 p = swp == 1 ? v.yx : v; if (cap == 1) p = .5 + .5 * vec2(dot(nn, VR), dot(nn, VU)); p.x = p.x * uv.x + uv.y; if (sweep == 1 && (p.x < 0. || p.x > 1.)) discard; if (wrap == 1) p.x = fract(p.x);
  /* ds = threshold, softness, from one side, on. Same nodes as meshMatPy */
  vec3 tc, pc; float ta, A; surf(p, v, fr, rnd, ds, k, tc, ta, pc, A); A *= vcol.a;
  /* rm = on, exponent, opacity at the center, hardness: Fresnel, then saturate((f - h/2) / (1 - 0.94 h)) ; opacity x Lerp(center, 1, Fresnel) ; color to the rim color */
  vec3 c = tc * pc; if (rm.x > .5) { float f = clamp((pow(1. - clamp(fc, 0., 1.), rm.y) - .5 * rm.w) / (1. - .94 * rm.w), 0., 1.); A *= mix(rm.z, 1., f); c = mix(c, cr, f); }
  put(c * vcol.rgb, ta * A); }`;
  const VS_LIN = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 c; uniform mat4 VP; out vec4 k; void main(){ k = c; gl_Position = VP * vec4(p, 1.); }`;
  const FS_LIN = `#version 300 es
precision mediump float; in vec4 k; uniform float ink; out vec4 o; void main(){ float a = min(k.a * (1. + ink), 1.); o = vec4(mix(k.rgb, vec3(.12), ink) * a, a); }`;
  /* v125: a real floor. It hides what is under it and the sprites melt into it, like on the floor of a level */
  const VS_FLR = `#version 300 es
layout(location=0) in vec2 q; uniform mat4 VP; out vec2 p; void main(){ p = (q * 2. - 1.) * 2600.; gl_Position = VP * vec4(p, 0., 1.); }`;
  const FS_FLR = `#version 300 es
precision highp float; in vec2 p; uniform vec3 bg, col; out vec4 o;
void main(){ float r = length(p) / 1000.; vec2 t = floor(p / 100.); float c = mod(t.x + t.y, 2.); vec2 f = fwidth(p / 100.); c = mix(.5, c, clamp(1.4 - 2. * max(f.x, f.y), 0., 1.));
  o = vec4(mix(bg, col * (.93 + .14 * c), exp(-r * r * 1.9)), 1.); }`;
  const VS_FS = `#version 300 es
layout(location=0) in vec2 q; out vec2 v; void main(){ v = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
  const FS_DOWN = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D T; uniform vec2 px; uniform int first; out vec4 o;
vec3 s(vec2 d){ vec3 c = min(texture(T, v + d * px).rgb, vec3(40.)); if (first == 1) { float l = max(c.r, max(c.g, c.b)); c *= max(l - .8, 0.) / max(l, 1e-4); c /= 1. + max(c.r, max(c.g, c.b)) * .12; } return c; }
void main(){ o = vec4((s(vec2(-1,-1)) + s(vec2(1,-1)) + s(vec2(-1,1)) + s(vec2(1,1))) * .125 + s(vec2(0)) * .25 + (s(vec2(-2,0)) + s(vec2(2,0)) + s(vec2(0,-2)) + s(vec2(0,2))) * .0625, 1.); }`;
  const FS_UP = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D T; uniform vec2 px; out vec4 o;
void main(){ vec3 c = texture(T, v).rgb * .25; for (int i = -1; i <= 1; i += 2) { c += texture(T, v + vec2(float(i), 0.) * px).rgb * .125 + texture(T, v + vec2(0., float(i)) * px).rgb * .125; for (int j = -1; j <= 1; j += 2) c += texture(T, v + vec2(float(i), float(j)) * px).rgb * .0625; } o = vec4(c, 1.); }`;
  const FS_OUT = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D T, B; uniform float bloom, ue; uniform int raw; out vec4 o;
void main(){ vec3 c = texture(T, v).rgb;
  if (raw == 1) { float h = clamp(c.r / .055 / 12., 0., 1.); vec3 g = mix(vec3(.03,.05,.03), vec3(.1,.75,.2), smoothstep(0.,.25,h)); g = mix(g, vec3(.95,.8,.1), smoothstep(.25,.55,h)); g = mix(g, vec3(1.,.12,.08), smoothstep(.55,.9,h)); o = vec4(mix(g, vec3(1.), smoothstep(.97,1.,h)), 1.); return; }
  c += texture(B, v).rgb * bloom; c *= ue; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.); }`;
  function prog(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("effect shader: " + gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("effect link: " + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; }
  const FL = 18; let inst = new Float32Array(FL * 512);
  function initGL() {
    gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }); if (!gl) return false;
    const ok = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"); gl.getExtension("OES_texture_float_linear");
    fmtHDR = ok ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    G2 = { spr: prog(VS_SPR, FS_SPR), msh: prog(VS_MSH, FS_MSH), lin: prog(VS_LIN, FS_LIN), flr: prog(VS_FLR, FS_FLR), down: prog(VS_FS, FS_DOWN), up: prog(VS_FS, FS_UP), out: prog(VS_FS, FS_OUT) };
    G2.none = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G2.none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    G2.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G2.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    G2.ib = gl.createBuffer(); G2.vao = gl.createVertexArray(); gl.bindVertexArray(G2.vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, G2.ib); let off = 0; [[1, 3], [2, 3], [3, 3], [4, 4], [5, 3], [6, 2]].forEach(([l, n]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, FL * 4, off * 4); gl.vertexAttribDivisor(l, 1); off += n; });
    G2.fs = gl.createVertexArray(); gl.bindVertexArray(G2.fs); gl.bindBuffer(gl.ARRAY_BUFFER, G2.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // floor (1 m squares, X red, Y green) and the 180 cm character
    const L = [], ln = (a, b, c, fa) => { L.push(...a, ...c, a[3] === undefined ? fa : fa, ...b, ...c, fa); };
    const seg = (a, b, c, al) => { const N = 10; for (let i = 0; i < N; i++) { const p = i / N, q = (i + 1) / N, m = t => a.map((v, j) => v + (b[j] - v) * t), P = m(p), Q = m(q), fd = V => Math.max(0, 1 - Math.hypot(V[0], V[1]) / 1000); L.push(...P, ...c, al * fd(P), ...Q, ...c, al * fd(Q)); } };
    for (let i = -10; i <= 10; i++) { seg([i * 100, -1000, 0], [i * 100, 1000, 0], i ? [.36, .38, .44] : [.16, .7, .22], i ? .09 : .34); seg([-1000, i * 100, 0], [1000, i * 100, 0], i ? [.36, .38, .44] : [.85, .16, .16], i ? .09 : .34); }
    G2.nGrid = L.length / 7;
    const c = [.62, .66, .75], ring = (z, r, h) => { for (let i = 0; i < 24; i++) { const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI; L.push(Math.cos(a) * r, Math.sin(a) * (h || r), z, ...c, .5, Math.cos(b) * r, Math.sin(b) * (h || r), z, ...c, .5); } };
    const prof = [[0, 9], [8, 10], [45, 11], [80, 16], [100, 17], [125, 21], [143, 20], [150, 7], [156, 8], [166, 11], [176, 8], [180, 1]];
    prof.forEach(([z, r]) => ring(z, r * .62, r)); for (let j = 0; j < 8; j++) { const a = j / 4 * Math.PI; for (let i = 0; i < prof.length - 1; i++) { const p = prof[i], q = prof[i + 1]; L.push(Math.cos(a) * p[1] * .62, Math.sin(a) * p[1], p[0], ...c, .5, Math.cos(a) * q[1] * .62, Math.sin(a) * q[1], q[0], ...c, .5); } }
    G2.nChar = L.length / 7 - G2.nGrid;
    G2.lv = gl.createVertexArray(); gl.bindVertexArray(G2.lv); G2.lb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G2.lb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(L), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null); return true;
  }
  const tgt = (w, h, depth) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, fmtHDR[0], w, h, 0, fmtHDR[1], fmtHDR[2], null);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let rb = null; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    return { t, fb, rb, w, h }; };
  function targets(w, h) {
    if (FBO && FBO.w === w && FBO.h === h) return; if (FBO) [FBO.main, ...FBO.mips].forEach(x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.fb); if (x.rb) gl.deleteRenderbuffer(x.rb); });
    FBO = { w, h, main: tgt(w, h, true), mips: [] }; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); FBO.mips.push(tgt(a, b)); }
  }
  function gpuTex(e) {
    if (e.gtex) return e.gtex; const t = e.gtex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e.canvas); const one = e.frames <= 1, wr = one ? gl.REPEAT : gl.CLAMP_TO_EDGE; if (one) gl.generateMipmap(gl.TEXTURE_2D);   // a still texture can tile and flow: Wrap and mip maps, as in Unreal
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, one ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr); return t;
  }
  function wrapT(L, k) { const w = reps(L, k); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w.u ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w.v ? gl.REPEAT : gl.CLAMP_TO_EDGE); }
  function gpuMesh(e) {
    if (e.gpu) return e.gpu;
    return e.gpu = e.mesh.map(m => { const n = m.positions.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), nr = m.normals && m.normals.length === n * 3 ? m.normals : AF.mesh.computeNormals({ positions: m.positions, indices: m.indices }).normals;
      for (let i = 0; i < n * 3; i += 3) { P[i] = m.positions[i + 2]; P[i + 1] = -m.positions[i]; P[i + 2] = m.positions[i + 1]; N[i] = nr[i + 2]; N[i + 1] = -nr[i]; N[i + 2] = nr[i + 1]; }   // internal axes -> Unreal (same as the FBX: front = +X)
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const bufs = [];
      const at = (l, sz, d) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, 0, 0); };
      at(0, 3, P); at(1, 3, N); at(2, 2, m.uvs && m.uvs.length === n * 2 ? Float32Array.from(m.uvs) : new Float32Array(n * 2)); at(3, 4, m.colors && m.colors.length === n * 4 ? Float32Array.from(m.colors) : new Float32Array(n * 4).fill(1));
      const ib = gl.createBuffer(); bufs.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint32Array.from(m.indices), gl.STATIC_DRAW); gl.bindVertexArray(null);
      return { vao, bufs, n: m.indices.length }; });
  }
  /* camera, Unreal axes (left-handed: right = up x forward) */
  const cam = Object.assign({}, CAM0);
  function camera(asp) {
    const cy = Math.cos(cam.yaw * D2R), sy = Math.sin(cam.yaw * D2R), cp = Math.cos(cam.pitch * D2R), sp = Math.sin(cam.pitch * D2R);
    const F = [cp * cy, cp * sy, sp], Rr = [-sy, cy, 0], U = [-sp * cy, -sp * sy, cp], E = [cam.tx - F[0] * cam.dist, cam.ty - F[1] * cam.dist, cam.tz - F[2] * cam.dist];
    const f = 1 / Math.tan(22 * D2R), n = 5, z = 20000, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], A = f / Math.min(asp, 1.8) * Math.min(1, asp / 1.0) ;
    const sx = asp >= 1 ? f / asp : f, s2 = asp >= 1 ? f : f * asp, q = (z + n) / (z - n), w = -2 * z * n / (z - n);
    const VP = new Float32Array([Rr[0] * sx, U[0] * s2, F[0] * q, F[0], Rr[1] * sx, U[1] * s2, F[1] * q, F[1], Rr[2] * sx, U[2] * s2, F[2] * q, F[2], -d(Rr, E) * sx, -d(U, E) * s2, -d(F, E) * q + w, -d(F, E)]);
    return { VP, R: Rr, U, F, E };
  }
  const V = { grid: true, char: true, bloom: 0.55, ue: false, over: false, bg: "dark" }; const BGS = { dark: [.0065, .007, .009], black: [0, 0, 0], mid: [.045, .05, .06], day: [.24, .3, .38], paper: [.8, .77, .7] }, FLOORS = { dark: [.021, .022, .026], black: [.010, .010, .011], mid: [.085, .09, .1], day: [.33, .33, .32], paper: [.62, .59, .53] };
  const softOf = L => L.mesh || L.align === "ground" ? 0 : Math.round(Math.min(80, Math.max(2, L.size * .2)));   // DepthFadeDistance of the exported material
  const stats = { n: 0, layers: {} };
  function draw(t, w, h, fx, o) {
    o = o || {}; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } targets(w, h);
    const C0 = camera(w / h), bg = V.over && !o.clean ? [0, 0, 0] : BGS[V.bg] || BGS.dark, over = V.over && !o.clean ? 1 : 0; stats.n = 0; stats.layers = {};
    gl.bindFramebuffer(gl.FRAMEBUFFER, FBO.main.fb); gl.viewport(0, 0, w, h); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clearColor(...bg, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const floor = V.grid && !over && !o.clean && C0.E[2] > 1;
    if (floor) { gl.useProgram(G2.flr.p); gl.uniformMatrix4fv(G2.flr.u.VP, false, C0.VP); gl.uniform3f(G2.flr.u.bg, ...bg); gl.uniform3f(G2.flr.u.col, ...(FLOORS[V.bg] || FLOORS.dark)); gl.bindVertexArray(G2.fs); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (!over && !o.clean) { gl.depthMask(false); gl.useProgram(G2.lin.p); gl.uniformMatrix4fv(G2.lin.u.VP, false, C0.VP); gl.uniform1f(G2.lin.u.ink, V.bg === "paper" ? 1 : 0); gl.bindVertexArray(G2.lv); if (V.grid) gl.drawArrays(gl.LINES, 0, G2.nGrid);
      if (V.char) { const M = C0.VP.slice(), ox = -60, oy = -190; for (let i = 0; i < 4; i++) M[12 + i] += C0.VP[i] * ox + C0.VP[4 + i] * oy; gl.uniformMatrix4fv(G2.lin.u.VP, false, M); gl.drawArrays(gl.LINES, G2.nGrid, G2.nChar); } }
    const solo = o.clean ? null : soloId, L0 = fx.layers.filter(l => (solo != null ? l.id === solo : l.on));
    const order = L0.filter(l => l.mesh && l.blend === "lit").concat(L0.filter(l => !(l.mesh && l.blend === "lit")).reverse());   // opaque first, then the bottom of the list to its top
    for (const L of order) {
      const te = L.tex ? baked(L.tex) : null, me = L.mesh ? baked(L.mesh) : null, lit = L.mesh && L.blend === "lit"; if (L.mesh ? !me : !te) continue; if (L.mesh && !lit && !te) continue;
      const c0 = lin(L.c0), c1 = lin(L.c1), P = []; particles(L, t, fx.dur, fx.loop, p => { if (P.length < 3000) P.push(p); }); stats.n += P.length; stats.layers[L.id] = P.length; if (!P.length) continue;
      const add = L.blend === "add", G = L.mesh ? G2.msh : G2.spr; gl.useProgram(G.p); gl.uniformMatrix4fv(G.u.VP, false, C0.VP); gl.uniform1i(G.u.T, 0); gl.uniform1i(G.u.over, over);
      if (te) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gpuTex(te)); gl.uniform3f(G.u.grid, te.cols, te.rows, 0); gl.uniform1i(G.u.gray, te.mode === "gray" ? 1 : 0); } else { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G2.none); }
      gl.uniform1i(G.u.add, add ? 1 : 0); gl.depthMask(!!lit); if (over) gl.blendFunc(gl.ONE, gl.ONE); else if (lit) gl.blendFunc(gl.ONE, gl.ZERO); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const frameOf = p => { if (!te || te.frames <= 1) return [0, 0, 0]; const n = te.frames; if (te.vary || L.sub === "rand") return [Math.floor(p.rf * n) % n, 0, 0];
        if (L.sub === "fps") { const f = ((byTime(L, te) ? L.delay + p.age : p.age) * te.fps + (L.count > 1 || L.rate > 2 ? p.rf * n : 0)) % n, i = Math.floor(f); return [i, (i + 1) % n, f - i]; }
        const f = p.u * (n - 1), i = Math.min(n - 1, Math.floor(f)); if (L.step && L.blend !== "lit") return [Math.min(n - 1, Math.floor(p.u * n)), 0, 0]; return [i, Math.min(n - 1, i + 1), f - i]; };
      if (te && te.frames <= 1) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gpuTex(te)); wrapT(L, "tex"); }
      const slot = (k, i, n) => { const e = !lit && L[k] ? baked(L[k]) : null; gl.uniform1i(G.u[n], i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, e ? gpuTex(e) : G2.none); if (e && e.frames <= 1) wrapT(L, k); return e; }, ga = e => e && e.mode === "gray" ? 1 : 0, fr1 = v => v - Math.floor(v);
      const qe = slot("dis", 1, "Q"), e2 = slot("tex2", 2, "T2"), ed = slot("dst", 3, "DT"), em = slot("msk", 4, "MK"), fw = flows(L), sld = fw && !(L.mesh && L.sweep); gl.activeTexture(gl.TEXTURE0);
      const rolled = fw && pol(L); gl.uniform2f(G.u.rl, rolled ? 1 : 0, L.ptw); gl.uniform4f(G.u.tn, L.mesh && !rolled ? 1 : L.tileU, L.tileV, sld ? fr1(L.panX * t) : 0, sld ? fr1(L.panY * t) : 0); gl.uniform4f(G.u.t2, L.t2U, L.t2V, fr1(L.t2X * t), fr1(L.t2Y * t)); gl.uniform4f(G.u.td, L.dsT, L.dsT, fr1(L.dsX * t), fr1(L.dsY * t));
      gl.uniform4f(G.u.tb, ed && fw ? L.dsU : 0, ed && fw ? L.dsV : 0, L.mbend ? 1 : 0, fw ? 1 : 0); gl.uniform4f(G.u.tm, e2 ? { mul: 1, add: 2, cut: 3 }[L.t2m] : 0, L.t2s, L.t2b, em ? 1 : 0); gl.uniform4i(G.u.gg, ga(e2), ga(ed), ga(em), ga(qe));
      gl.uniform4f(G.u.dq, L.dtu, L.dtv, L.duo && !lit ? 1 : 0, L.cmix); gl.uniform3f(G.u.dz, fr1(L.dpX * t), fr1(L.dpY * t), { u: 0, v: 1, b: 2 }[L.dax]); gl.uniform3f(G.u.c2, ...lin(L.c2).map(v => v * L.bright)); gl.uniform3f(G.u.ce, ...lin(L.ce).map(v => v * L.edge));
      const colOf = p => [0, 1, 2].map(j => (c0[j] + (c1[j] - c0[j]) * p.u) * L.bright);
      if (L.mesh) {
        const g = gpuMesh(me); gl.uniform1i(G.u.lit, lit ? 1 : 0); gl.uniform3fv(G.u.eye, C0.E); gl.uniform1i(G.u.sweep, L.sweep ? 1 : 0); gl.uniform1i(G.u.swp, L.swap ? 1 : 0); gl.uniform1i(G.u.wrap, L.sweep || fw ? 0 : 1);
        gl.uniform4f(G.u.rm, L.rim && !lit ? 1 : 0, L.rpow, L.rmin, L.rhard || 0); gl.uniform3f(G.u.cr, ...lin(L.cr).map(v => v * L.bright)); gl.uniform3f(G.u.VR, ...C0.R); gl.uniform3f(G.u.VU, ...C0.U); gl.uniform1i(G.u.one, L.face1 && !lit ? 1 : 0); gl.uniform1i(G.u.cap, L.cap && !lit ? 1 : 0);
        for (const p of P) { const m = g[Math.min(g.length - 1, Math.floor(p.u * g.length))], sp = p.spin * p.age, q = L.rotRand ? ueRot(p.rx * 360 + sp, p.ry * 360 + sp * .7, p.r0 + sp * .4) : L.spax === "x" ? ueRot(L.roll + sp, L.pitch, L.yaw) : ueRot(L.roll, L.pitch, L.yaw + sp);
          gl.uniformMatrix3fv(G.u.M, false, q); gl.uniform3f(G.u.P0, p.x, p.y, p.z); gl.uniform1f(G.u.sc, L.mscale * p.sc); gl.uniform1f(G.u.rnd, L.prnd && sld ? p.rf : 0); gl.uniform4f(G.u.ds, dissAt(L, p.u), L.dsoft, L.dtail, qe ? 1 : 0); const c = colOf(p); gl.uniform4f(G.u.k, c[0], c[1], c[2], p.a);
          const f = frameOf(p); gl.uniform3f(G.u.fr, f[0], f[1], f[2]); gl.uniform4f(G.u.uv, rolled ? 1 : L.tileU, L.sweep ? L.tileU - (L.tileU + 1) * easeS("out", p.u) * 1 - 0 : L.panU * p.u, 0, 0);
          gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
        continue;
      }
      gl.uniform2f(G.u.soft, C0.E[2], floor ? softOf(L) : 0); gl.uniform4f(G.u.ds, 0, L.dsoft, L.dtail, qe ? 1 : 0);
      if (L.blend === "alpha") P.sort((a, b) => (b.x - a.x) * C0.F[0] + (b.y - a.y) * C0.F[1] + (b.z - a.z) * C0.F[2]);   // Sort Mode: View Depth
      if (inst.length < P.length * FL) inst = new Float32Array(P.length * FL * 2);
      P.forEach((p, i) => { const k = i * FL, sz = L.size * p.sc, hgt = sz * L.stretch; let r, u;
        if (L.align === "vel") { const v = [p.vx, p.vy, p.vz], a = v[0] * C0.R[0] + v[1] * C0.R[1] + v[2] * C0.R[2], b = v[0] * C0.U[0] + v[1] * C0.U[1] + v[2] * C0.U[2], l = Math.hypot(a, b) || 1, ca = b / l, sa = a / l; const full = Math.hypot(...v) || 1, fs = Math.max(.25, l / full);
          u = C0.U.map((q, j) => (q * ca + C0.R[j] * sa) * hgt * fs); r = C0.R.map((q, j) => (q * ca - C0.U[j] * sa) * sz); }
        else { const an = ((L.rotRand ? p.r0 : L.rot) + p.spin * p.age) * D2R, c = Math.cos(an), n = Math.sin(an), X = L.align === "ground" ? [0, 1, 0] : C0.R, Y = L.align === "ground" ? [1, 0, 0] : C0.U;
          r = X.map((q, j) => (q * c - Y[j] * n) * sz); u = X.map((q, j) => (q * n + Y[j] * c) * hgt); }
        const up = L.bottom ? .5 : 0, c = colOf(p), f = frameOf(p);
        inst.set([p.x + u[0] * up, p.y + u[1] * up, p.z + u[2] * up, ...r, ...u, c[0], c[1], c[2], p.a, ...f, qe ? dissAt(L, p.u) : 0, L.prnd && sld ? p.rf : 0], k); });
      gl.bindBuffer(gl.ARRAY_BUFFER, G2.ib); gl.bufferData(gl.ARRAY_BUFFER, inst.subarray(0, P.length * FL), gl.DYNAMIC_DRAW); gl.bindVertexArray(G2.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, P.length);
    }
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(G2.fs); gl.activeTexture(gl.TEXTURE0);
    if (!over && V.bloom > 0) {
      gl.useProgram(G2.down.p); gl.uniform1i(G2.down.u.T, 0); let s = FBO.main; FBO.mips.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(G2.down.u.px, 1 / s.w, 1 / s.h); gl.uniform1i(G2.down.u.first, i ? 0 : 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); s = m; });
      gl.useProgram(G2.up.p); gl.uniform1i(G2.up.u.T, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = FBO.mips.length - 1; i > 0; i--) { const a = FBO.mips[i], b = FBO.mips[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(G2.up.u.px, 1 / a.w, 1 / a.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(G2.out.p); gl.uniform1i(G2.out.u.T, 0); gl.uniform1i(G2.out.u.B, 1); gl.uniform1f(G2.out.u.bloom, V.bloom * (V.ue ? .08 : .5)); gl.uniform1f(G2.out.u.ue, V.ue ? .72 : 1);   /* v126: "Unreal look", set by eye on captures of the default level of UE 5.8.4 */ gl.uniform1i(G2.out.u.raw, over);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, FBO.mips[0].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FBO.main.t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  }

  /* ======================= state ======================= */
  let on = false, playing = true, time = 0, last = 0, speed = 1, dirty = true, selId = null, soloId = null, tab = "set";
  const fx = () => app.P.effect, layer = () => { const e = fx(); return e && e.layers.find(l => l.id === selId) || null; };
  const edit = () => app.beginEdit(), changed = () => { dirty = true; host.persist(); if (root && fx()) fx().layers.forEach(L => { const i = root.querySelector(`.fxr[data-id="${L.id}"] [data-kind]`), k = kind(L); if (i && i.dataset.kind !== k) { i.innerHTML = k; i.dataset.kind = k; } }); };
  const nextId = e => Math.max(0, ...e.layers.map(l => l.id)) + 1;
  function setEffect(e, msg) { edit(); app.P.effect = e; selId = e.layers[0] ? e.layers[0].id : null; soloId = null; time = 0; playing = true; changed(); refresh(); const bs = root && q("#fxBg"); if (bs) bs.value = V.bg; if (msg) app.toast(msg); }
  function request() { const e = fx(); if (!e) return; e.layers.forEach(l => { want(l.tex); want(l.mesh); SLOTS.forEach(k => want(l[k])); }); }

  /* ======================= screen ======================= */
  let root = null; const q = s => root.querySelector(s);
  const ICO = d => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const EYE = ICO('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'), EYEX = ICO('<path d="M4 4l16 16M9.5 6a9.6 9.6 0 0 1 2.500-.5C18 5.500 21.500 12 21.500 12a17 17 0 0 1-3 3.700M6 7.800A17 17 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-1"/>');
  const css = `.fxspace { position: relative; grid-column: 2; grid-row: 2; z-index: 6; display: none; min-height: 0; min-width: 0; gap: 8px; grid-template-columns: 236px minmax(0,1fr) 316px; grid-template-rows: minmax(0,1fr) auto; }
.app.fx-on > .fxspace { display: grid; } .app.fx-on > .dockarea { display: none; }
.app.fx-on #preset, .app.fx-on #libBtn, .app.fx-on #linkGraphs, .app.fx-on #railAssets, .app.fx-on [data-rail="libBtn"], .app.fx-on #railGuide, .app.fx-on #sbSheet, .app.fx-on #sbNodes, .app.fx-on .sb-st { display: none; }
.fxp { display: flex; flex-direction: column; min-height: 0; min-width: 0; border-radius: var(--r-lg); background: #0b0b0c; border: 1px solid rgba(255,255,255,.07); overflow: hidden; }
.fxh { flex: none; display: flex; align-items: center; gap: 6px; padding: 9px 10px 9px 14px; border-bottom: 1px solid rgba(255,255,255,.05); } .fxh b { font-weight: 600; font-size: 12.5px; } .fxh .grow { flex: 1; } .fxh .btn { padding: 4px 10px; font-size: 12px; }
.fxl { flex: 1; overflow: auto; padding: 6px; display: flex; flex-direction: column; gap: 2px; } .fxl .hint { padding: 12px 10px; }
.fxr { display: grid; grid-template-columns: 34px minmax(0,1fr) auto; gap: 9px; align-items: center; padding: 5px 6px; border-radius: 10px; cursor: pointer; border: 1px solid transparent; } .fxr:hover { background: rgba(255,255,255,.045); } .fxr.on { background: rgba(214,179,112,.11); border-color: rgba(214,179,112,.32); } .fxr.off .fxt, .fxr.off canvas { opacity: .35; } .fxr.over { border-color: var(--gold); }
.fxr canvas { width: 34px; height: 34px; border-radius: 7px; background: #000; } .fxt { min-width: 0; } .fxt b { display: block; font-weight: 500; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .fxt small { display: block; color: var(--dim); font-size: 10.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fxt i, .fxt em { font-style: normal; } .fxt .pan { color: var(--gold); }
.fxr .fb { width: 24px; height: 24px; padding: 0; border: 0; border-radius: 7px; background: none; color: var(--muted); cursor: pointer; display: inline-grid; place-items: center; font-size: 11px; font-weight: 700; } .fxr .fb:hover { background: rgba(255,255,255,.09); color: var(--fg); } .fxr .fb.act { background: var(--gold); color: #1a1206; }
.fxadd { flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px; border-top: 1px solid rgba(255,255,255,.05); }
.fxv { position: relative; } .fxv canvas.fxc { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; } .fxv canvas.fxc:active { cursor: grabbing; }
.fxtb { position: absolute; top: 10px; left: 10px; right: 10px; display: flex; gap: 6px; flex-wrap: wrap; pointer-events: none; } .fxtb > * { pointer-events: auto; } .fxtb .grow { flex: 1; pointer-events: none; }
.fxseg { display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: rgba(16,16,18,.82); border: 1px solid rgba(255,255,255,.09); backdrop-filter: blur(12px); align-items: center; } .fxseg button { border: 0; background: none; border-radius: 999px; padding: 4px 11px; font-size: 11.5px; color: var(--muted); cursor: pointer; } .fxseg button:hover { color: var(--fg); } .fxseg button[aria-pressed=true] { background: rgba(255,255,255,.11); color: var(--fg); } .fxseg label { display: flex; align-items: center; gap: 7px; font-size: 11.5px; color: var(--muted); padding: 0 10px; } .fxseg input[type=range] { width: 70px; } .fxseg select { border: 0; background-color: #17171a; font-size: 11.5px; padding: 3px 22px 3px 9px; border-radius: 999px; }
.fxax { position: absolute; left: 12px; bottom: 10px; width: 74px; height: 74px; pointer-events: none; } .fxst { position: absolute; right: 14px; bottom: 11px; font: 11px var(--mono); color: var(--dim); pointer-events: none; text-align: right; } .fxbusy { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); padding: 6px 14px; border-radius: 999px; background: rgba(16,16,18,.9); border: 1px solid rgba(214,179,112,.4); font-size: 12px; color: var(--gold-hi); }
.fxi { flex: 1; overflow: auto; padding: 4px 10px 14px; } .fxi .fxg { font-size: 11px; font-weight: 600; color: var(--gold); letter-spacing: .04em; margin: 14px 2px 4px; cursor: pointer; user-select: none; display: flex; justify-content: space-between; } .fxi .fxg::after { content: "▾"; color: var(--dim); } .fxi .fxg.shut::after { content: "▸"; }
.fxadd { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; } .fxadd .btn { padding: 5px 9px; font-size: 11.5px; } .fxseam { margin: 8px 2px 0; } .fxseam .btn { padding: 3px 9px; font-size: 11.5px; } .fxsrc { display: grid; gap: 6px; padding: 10px; border: 1px solid rgba(255,255,255,.07); border-radius: 12px; background: rgba(255,255,255,.025); margin-top: 8px; } .fxsrc > div { display: flex; align-items: center; gap: 9px; min-width: 0; } .fxsrc canvas { width: 46px; height: 46px; border-radius: 9px; background: #000; flex: none; } .fxsrc .fxt { flex: 1; } .fxsrc .btn { padding: 4px 10px; font-size: 11.5px; } .fxsrc .bt { flex-wrap: wrap; gap: 5px; }
.fxcol { display: flex; gap: 8px; align-items: center; } .fxcol input[type=color] { width: 46px; height: 26px; padding: 0; border: 1px solid var(--line-2); border-radius: 7px; background: none; cursor: pointer; } .fxcol code { font: 11.5px var(--mono); color: var(--muted); }
.fxname { width: 100%; } .fxn { font-size: 12px; line-height: 1.5; } .fxn h4 { margin: 14px 0 4px; font-size: 12px; color: var(--gold-hi); font-weight: 600; } .fxn dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; margin: 0; } .fxn dt { color: var(--muted); } .fxn dd { margin: 0; font: 11.5px/1.55 var(--mono); text-align: right; overflow-wrap: anywhere; }
.fxtl { grid-column: 1 / -1; } .fxtr { flex: none; display: flex; align-items: center; gap: 8px; padding: 7px 12px; border-bottom: 1px solid rgba(255,255,255,.05); } .fxtr .grow { flex: 1; } .fxtr label { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; } .fxtr input[type=number] { width: 62px; } .fxtr .play { width: 32px; height: 32px; border-radius: 50%; border: 0; background: #f5f5f7; color: #000; display: grid; place-items: center; cursor: pointer; } .fxtr .tm { font: 12px var(--mono); color: var(--muted); min-width: 96px; }
.fxtl .fxtw { overflow: auto; max-height: 188px; } .fxtl canvas { display: block; width: 100%; touch-action: none; }
.fxmenu { position: fixed; z-index: 70; min-width: 220px; max-height: 60vh; overflow: auto; padding: 6px; border-radius: 14px; background: rgba(18,18,20,.98); border: 1px solid rgba(255,255,255,.1); box-shadow: 0 30px 60px -20px #000; } .fxmenu button { display: flex; width: 100%; gap: 9px; align-items: center; padding: 8px 10px; border: 0; border-radius: 9px; background: none; text-align: left; cursor: pointer; } .fxmenu button:hover, .fxmenu button:focus-visible { background: rgba(214,179,112,.14); outline: none; } .fxmenu small { color: var(--dim); margin-left: auto; }
.fxpick .lgrid { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); } .fxback { position: fixed; z-index: 40; left: 50%; bottom: 40px; transform: translateX(-50%); display: flex; gap: 10px; align-items: center; padding: 8px 8px 8px 18px; border-radius: 999px; background: rgba(18,18,20,.97); border: 1px solid rgba(214,179,112,.5); box-shadow: 0 20px 50px -16px #000; font-size: 13px; }
.fxready { position: absolute; inset: 0; display: grid; place-content: center; gap: 18px; text-align: center; background: radial-gradient(circle at 50% 40%, rgba(22,20,16,.9), rgba(6,6,7,.97)); padding: 20px; overflow: auto; } .fxready h2 { margin: 0; font-size: 26px; letter-spacing: -.03em; font-weight: 700; } .fxready p { margin: 0; color: var(--muted); }
@media (max-width: 1250px) { .fxspace { grid-template-columns: 190px minmax(0,1fr) 280px; } } @media (max-width: 900px) { .fxspace { grid-column: 1; grid-template-columns: 1fr; grid-template-rows: auto 60vh auto auto; } }
html.phone .app.fx-on > .fxspace { display: flex; flex-direction: column; grid-column: 1; grid-row: 2; gap: 6px; overflow-y: auto; } html.phone .fxspace > * { flex: none; } html.phone .fxspace > .fxv { order: -2; height: 46%; min-height: 220px; } html.phone .fxspace > .fxtl { order: -1; } html.phone .fxready { place-content: start stretch; gap: 10px; padding: 16px 12px; } html.phone .fxready h2 { font-size: 20px; } html.phone .fxl { max-height: 240px; } html.phone .fxtr { flex-wrap: wrap; } html.phone .fxr .fb { width: 32px; height: 32px; } html.phone.land .app.fx-on > .fxspace { grid-column: 2; } html.phone.land .fxspace > .fxv { height: 78%; min-height: 0; }`;

  const loadReady = k => k ? setEffect(fromReady(k), READY[k].name + " loaded (Ctrl+Z brings the previous effect back)") : setEffect(clean({ name: "Effect", dur: 2, layers: [] }));   // null: an empty effect
  function mountUI() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    root = document.createElement("section"); root.className = "fxspace"; root.setAttribute("aria-label", "Effect");
    root.innerHTML = `<div class="fxp"><div class="fxh"><b>Layers</b><span class="grow"></span><button class="btn" id="fxReady" aria-haspopup="dialog" data-tip="Complete effects to start from, with pictures: explosion, slash, fire, heal, lightning…">Ready-made ▾</button></div><div class="fxl" id="fxL"></div>
        <div class="fxadd"><button class="btn" id="fxAddS" data-tip="New layer: a flipbook or a texture on particles (Sprite Renderer).">+ Sprite</button><button class="btn" id="fxAddM" data-tip="New layer: a mesh with a texture on it, or solid debris (Mesh Renderer).">+ Mesh</button></div></div>
      <div class="fxp fxv" id="fxV"><canvas class="fxc" id="fxC"></canvas><div class="fxtb"><div class="fxseg"><button data-cam="3">3/4</button><button data-cam="f" data-tip="Seen from behind the character: X goes away from you, Y to the right.">Back</button><button data-cam="r" data-tip="Seen from the side: X to the right.">Side</button><button data-cam="t">Top</button></div>
        <div class="fxseg"><button data-v="grid" aria-pressed="true" data-tip="Floor: one square = 1 m. Red = X forward, green = Y right.">Floor</button><button data-v="char" aria-pressed="true" data-tip="A 180 cm character for scale.">Character</button><button data-v="over" aria-pressed="false" data-tip="Overdraw: how many layers of particles each pixel pays for. Green is fine, yellow is a lot, red to white is too much (big, transparent sprites on top of each other).">Overdraw</button></div><span class="grow"></span>
        <div class="fxseg"><label data-tip="Strength of the halo in the view only. Not exported.">Bloom <input type="range" id="fxBloom" min="0" max="1.5" step="0.01" value="0.55"></label><label data-tip="A weaker halo and darker mid tones, close to the default Bloom and tone mapper of Unreal. View only, not exported."><input type="checkbox" id="fxUe"> Unreal look</label><select id="fxBg" aria-label="Background"><option value="dark">Dark</option><option value="black">Black</option><option value="mid">Dusk</option><option value="day">Day</option><option value="paper">Paper</option></select></div></div>
        <canvas class="fxax" id="fxAx" width="148" height="148"></canvas><div class="fxst" id="fxSt"></div><div class="fxbusy" id="fxBusy" hidden></div><div class="fxready" id="fxStart" hidden></div></div>
      <div class="fxp"><div class="fxh"><div class="fxseg" role="tablist"><button data-t="set" aria-pressed="true">Settings</button><button data-t="nia" aria-pressed="false" data-tip="What to type in Niagara for this layer, module by module.">Niagara</button></div></div><div class="fxi" id="fxI"></div></div>
      <div class="fxp fxtl"><div class="fxtr"><button class="play" id="fxPlay" aria-label="Play or pause" data-tip="Play / pause (Space)"></button><button class="btn icon" id="fxRe" aria-label="Restart" data-tip="Restart (Home)">${ICO('<path d="M4 12a8 8 0 1 0 2.500-5.800"/><path d="M4 4v4.500h4.500"/>')}</button><span class="tm" id="fxT"></span><select id="fxSp" aria-label="Speed"><option value="0.1">0.1×</option><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option></select><span class="grow"></span>
        <label>Name <input type="text" id="fxName" maxlength="60" style="width:150px"></label><label data-tip="Length of the effect: Loop Duration of the emitters.">Duration s <input type="number" id="fxDur" min="0.1" max="20" step="0.1"></label><label class="check" data-tip="Endless effect (fire, aura): continuous layers are already running at the start and the bursts come back every Duration."><input type="checkbox" id="fxLoop"> Loops forever</label><button class="btn" id="fxGif" data-tip="Animated GIF of the view, to share it (Discord, portfolio).">GIF</button></div><div class="fxtw"><canvas id="fxTl"></canvas></div></div>`;
    document.querySelector(".app").appendChild(root); cv = q("#fxC");
    q("#fxReady").onclick = () => AF.fxGallery.open({ ready: READY, pick: loadReady });   // pictures: fx-gallery.js
    q("#fxAddS").onclick = () => picker(false, s => addLayer({ tex: s, name: srcName(s) })); q("#fxAddM").onclick = () => picker(true, s => addLayer({ mesh: s, tex: { key: "tex:trail" }, name: srcName(s), life: 1, blend: /rock|snow|ice|debris|rubble/i.test(s.key || "") ? "lit" : "add" }));
    root.querySelectorAll("[data-cam]").forEach(b => b.onclick = () => { Object.assign(cam, { 3: { yaw: 20, pitch: -12 }, f: { yaw: 0, pitch: -8 }, r: { yaw: -90, pitch: -5 }, t: { yaw: 0, pitch: -89 } }[b.dataset.cam], { tx: 0, ty: 0, tz: 90 }); dirty = true; });
    root.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { const k = b.dataset.v; V[k] = !V[k]; b.setAttribute("aria-pressed", V[k]); dirty = true; });
    root.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; root.querySelectorAll("[data-t]").forEach(x => x.setAttribute("aria-pressed", x === b)); ui.inspector(); });
    q("#fxBloom").oninput = e => { V.bloom = +e.target.value; dirty = true; }; q("#fxUe").onchange = e => { V.ue = e.target.checked; dirty = true; }; q("#fxBg").onchange = e => { V.bg = e.target.value; dirty = true; };
    q("#fxPlay").onclick = () => { playing = !playing; ui.play(); }; q("#fxRe").onclick = () => { time = 0; playing = true; ui.play(); dirty = true; }; q("#fxSp").onchange = e => { speed = +e.target.value; };
    q("#fxName").onchange = e => { edit(); fx().name = e.target.value.trim().slice(0, 60) || "Effect"; changed(); }; q("#fxDur").onchange = e => { edit(); fx().dur = clamp(+e.target.value || 2, 0.1, 20); e.target.value = fx().dur; changed(); }; q("#fxLoop").onchange = e => { edit(); fx().loop = e.target.checked; time = 0; changed(); };
    q("#fxGif").onclick = makeGif;
    /* camera: left drag = orbit, right or middle drag = pan, wheel = zoom */
    let dr = null; cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); dr = { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey }; });
    cv.addEventListener("pointermove", e => { if (!dr) return; const dx = e.clientX - dr.x, dy = e.clientY - dr.y; dr.x = e.clientX; dr.y = e.clientY;
      if (dr.pan) { const c = camera(1), k = cam.dist * .81 / cv.clientHeight; ["tx", "ty", "tz"].forEach((a, i) => cam[a] += (-c.R[i] * dx + c.U[i] * dy) * k); } else { cam.yaw += dx * .4; cam.pitch = clamp(cam.pitch - dy * .3, -89, 60); } dirty = true; });
    ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => dr = null)); cv.addEventListener("wheel", e => { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * .001), 60, 6000); dirty = true; }, { passive: false });
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; }); cv.addEventListener("webglcontextrestored", () => { FBO = null; cache.forEach(c => { c.gtex = null; c.gpu = null; }); initGL(); dirty = true; });
    timelineEvents();
    window.addEventListener("keydown", e => { if (!on || document.querySelector(".modal, .start, .cpal") || e.ctrlKey || e.metaKey || e.altKey) return; const g = (e.target.tagName || "").toLowerCase(); if (g === "textarea" || g === "select" || (g === "input" && !/^(range|checkbox|color)$/.test(e.target.type))) return;
      if (e.target.closest && e.target.closest(".fxg")) return;   // the gallery has its own keys
      if (e.code === "Space") { e.preventDefault(); e.stopImmediatePropagation(); playing = !playing; ui.play(); } else if (e.key === "Home") { e.preventDefault(); time = 0; dirty = true; } else if (e.key === "Delete" && layer()) { e.preventDefault(); removeLayer(selId); } else if (e.key === "f" || e.key === "F") { Object.assign(cam, { tx: 0, ty: 0, tz: 90, dist: 780 }); dirty = true; } }, true);
  }
  function menu(at, items) { closeMenu(); const m = document.createElement("div"); m.className = "fxmenu"; items.forEach(([a, b, f]) => { const x = document.createElement("button"); x.type = "button"; x.innerHTML = `<span>${esc(a)}</span><small>${esc(b)}</small>`; x.onclick = () => { closeMenu(); f(); }; m.appendChild(x); });
    document.body.appendChild(m); const r = at.getBoundingClientRect(); m.style.left = clamp(r.left, 8, innerWidth - m.offsetWidth - 8) + "px"; m.style.top = clamp(r.bottom + 6, 8, innerHeight - m.offsetHeight - 8) + "px"; setTimeout(() => { document.addEventListener("pointerdown", out, true); document.addEventListener("keydown", key, true); }, 0); m.querySelector("button").focus();
    function out(e) { if (!m.contains(e.target)) closeMenu(); } function key(e) { if (e.key === "Escape") { e.stopPropagation(); closeMenu(); } } menu.off = () => { document.removeEventListener("pointerdown", out, true); document.removeEventListener("keydown", key, true); m.remove(); }; }
  function closeMenu() { if (menu.off) { menu.off(); menu.off = null; } }

  /* choose a source: thumbnails of the examples, my presets, or the graph open in the other tabs */
  /* v133: is the border of a still texture visible once it repeats? The jump from the last column to the first one is compared with the jumps inside the picture. { u, v } = true when it repeats without a cut */
  function seamless(e) {
    if (!e || !e.canvas || e.frames > 1) return null; if (e.seam) return e.seam;
    const N = 128, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(e.canvas, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data;
    const px = (x, y) => { const i = (y * N + x) * 4, a = d[i + 3] / 255; return [d[i] * a, d[i + 1] * a, d[i + 2] * a, d[i + 3]]; }, dif = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    const test = at => { let edge = 0, ins = 0; for (let j = 0; j < N; j++) { edge += dif(at(N - 1, j), at(0, j)); let m = 0; for (let i = 7; i < N - 1; i += 8) m += dif(at(i, j), at(i + 1, j)); ins += m / 15; } return edge / N < 3 + 2.2 * ins / N; };
    return e.seam = { u: test((i, j) => px(i, j)), v: test((i, j) => px(j, i)) };
  }
  /* which borders of a slot come into the picture when it flows or repeats */
  const needs = { tex: L => ({ u: pol(L) || L.panX || L.tileU !== 1 || L.panU || L.prnd || L.dst, v: L.panY || L.tileV !== 1 || L.prnd || L.dst }), tex2: L => ({ u: L.t2X || L.t2U !== 1, v: L.t2Y || L.t2V !== 1 }), dst: L => ({ u: L.dsX || L.dsT !== 1, v: L.dsY || L.dsT !== 1 }), dis: L => ({ u: L.dpX || L.dtu !== 1, v: L.dpY || L.dtv !== 1 }) };
  const cut = (L, k) => { const e = baked(L[k]), s = e && seamless(e), n = needs[k](L); return !!s && (k !== "tex" || flows(L) && !(L.mesh && L.sweep)) && !!((n.u && !s.u) || (n.v && !s.v)); };
  function makeSeamless(L, k) { const d = JSON.parse(JSON.stringify(projectOf(L[k]))); d.seam = "blend"; d.seamW = .25; d.seamStyle = "soft"; edit(); L[k] = { data: d, name: (srcName(L[k]).replace(/ \(seamless\)$/, "") + " (seamless)").slice(0, 60) }; changed(); refresh(); app.toast("Seamless: the borders of the texture are now cross-faded"); }
  /* the optional textures of a layer: the ones in use as cards, the others as buttons */
  function extras(L, src, box) {
    SLOTS.forEach(k => { if (L[k]) src(k); }); const te = baked(L.tex), row = document.createElement("div"); row.className = "fxadd";
    [["tex2", "+ Second texture", "A second texture, multiplied, added or used to cut the first one. Each one flows at its own speed."], ["dst", "+ Distortion", "A noise that pushes the texture around: water, heat, fire. Needs a still texture (not a flipbook)."], ["msk", "+ Mask", "The still shape in which the texture flows: a flame, a wave, a soft border."], ["dis", "+ Dissolve", "A noise that eats the layer away."]].forEach(([k, n, tip]) => {
      if (L[k] || (k === "dst" && !still(L))) return; const b = document.createElement("button"); b.className = "btn"; b.textContent = n; b.dataset.tip = tip; b.dataset.slot = k; b.onclick = () => picker(false, x => { edit(); L[k] = x; takeSpeed(L, k); changed(); refresh(); }, true); row.appendChild(b); });
    if (row.children.length) box.appendChild(row);
    const note = (html, btn, go) => { const p = document.createElement("p"); p.className = "hint fxseam"; p.innerHTML = html; if (btn) { const b = document.createElement("button"); b.className = "btn"; b.textContent = btn; b.onclick = go; p.append(" ", b); } box.appendChild(p); };
    ["tex", "tex2", "dst", "dis"].forEach(k => { if (L[k] && cut(L, k)) note(`<b>${esc(srcName(L[k]))}</b> is not seamless: a line shows where it repeats.`, "Make it seamless", () => makeSeamless(L, k)); });
    if (te && te.frames > 1 && L.sub === "fps") note("This layer loops a flipbook. If its shape does not change, one seamless texture with <b>Speed X</b> and <b>Speed Y</b> is lighter and smoother.");
  }
  function picker(mesh, done, img) {
    const m = document.createElement("div"); m.className = "modal"; const th = AF.libThumbsBuiltin || {}; let filt = "";
    const cur = host.currentProject(), curOk = (cur.kind === "mesh") === mesh, items = host.presetList(mesh), mine = host.myPresets(mesh);
    m.innerHTML = `<div class="box lib fxpick" role="dialog" aria-label="Choose a source"><div class="lhead"><b>${mesh ? "Choose a mesh" : img ? "Choose a texture" : "Choose a flipbook or a texture"}</b><input type="search" placeholder="Search: smoke, spark, ring…" aria-label="Search" autocomplete="off"></div><div class="lgrid"></div><div class="lfoot"><span class="hint">Flipbooks and textures can be mixed in the same effect.</span><button class="btn" data-x>Close</button></div></div>`;
    const grid = m.querySelector(".lgrid"), inp = m.querySelector("input");
    const drawG = () => { const w = filt.toLowerCase().split(/\s+/).filter(Boolean), ok = n => w.every(x => n.toLowerCase().includes(x)); grid.innerHTML = ""; const put = (name, img, tag, s) => { if (!ok(name + " " + tag)) return; const b = document.createElement("button"); b.className = "lcard"; b.innerHTML = `<span class="lth">${img ? `<img alt="" src="${esc(img)}">` : esc(name.slice(0, 2).toUpperCase())}</span><span class="lname">${esc(name)}</span><span class="ltag">${esc(tag)}</span>`; b.onclick = () => { m.remove(); done(s()); }; grid.appendChild(b); };
      if (curOk && (!img || cur.output === "image")) put("My open graph: " + (cur.name || "graph"), null, "copy of the graph open in the other tabs", () => ({ data: host.currentProject(), name: String(cur.name || "My graph").slice(0, 60) }));
      mine.filter(p => !img || p.data.output === "image").forEach(p => put(p.name, null, "my preset", () => ({ data: JSON.parse(JSON.stringify(p.data)), name: p.name }))); items.filter(i => !img || i.key.startsWith("tex:")).forEach(i => put(i.name, th[i.key], i.tag, () => ({ key: i.key }))); if (!grid.children.length) grid.innerHTML = `<p class="hint">Nothing matches.</p>`; };
    inp.oninput = () => { filt = inp.value; drawG(); }; m.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") m.remove(); }; m.querySelector("[data-x]").onclick = () => m.remove(); m.onclick = e => { if (e.target === m) m.remove(); };
    drawG(); document.body.appendChild(m); inp.focus();
  }
  function addLayer(o) { const e = fx(); edit(); const l = cleanLayer(Object.assign({ id: nextId(e) }, o), 0); l.id = nextId(e); if (l.mesh) { l.size = 100; } else l.pz = 80; takeSpeed(l, "tex"); e.layers.unshift(l); selId = l.id; time = 0; playing = true; changed(); refresh(); }
  function removeLayer(id) { const e = fx(), i = e.layers.findIndex(l => l.id === id); if (i < 0) return; edit(); e.layers.splice(i, 1); selId = (e.layers[i] || e.layers[i - 1] || {}).id ?? null; if (soloId === id) soloId = null; changed(); refresh(); }

  const ui = {
    busy(n) { if (!root) return; const b = q("#fxBusy"); b.hidden = !n; if (n) b.textContent = "Rendering “" + n + "”…"; },
    play() { q("#fxPlay").innerHTML = playing ? '<svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor"/></svg>' : '<svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.500 1l8 5-8 5z" fill="currentColor"/></svg>'; },
    thumb(c, L, what) { const g = c.getContext("2d"), s = what ? L[what] : L.mesh || L.tex, e = baked(s); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); if (!s) return;
      const src = s.key && (AF.libThumbsBuiltin || {})[s.key]; if (src) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, c.width, c.height); im.src = src; return; }
      if (e && e.canvas) { const f = Math.floor(e.frames * .4), w = e.canvas.width / e.cols, h = e.canvas.height / e.rows; g.drawImage(e.canvas, (f % e.cols) * w, Math.floor(f / e.cols) * h, w, h, 0, 0, c.width, c.height); } else { g.fillStyle = "#d6b370"; g.font = `600 ${c.width * .3}px Inter, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(L.mesh ? "3D" : "FX", c.width / 2, c.height / 2); } },
    layers() {
      const e = fx(), box = root && q("#fxL"); if (!e || !box) return; box.innerHTML = e.layers.length ? "" : `<p class="hint">No layer yet. Add a sprite or a mesh below, or open Ready-made.</p>`;
      e.layers.forEach(L => { const r = document.createElement("div"), s = L.mesh || L.tex, c = cache.get(keyOf(s)); r.className = "fxr" + (L.id === selId ? " on" : "") + (L.on ? "" : " off"); r.dataset.id = L.id; r.draggable = true; r.tabIndex = 0;
        r.innerHTML = `<canvas width="68" height="68"></canvas><div class="fxt"><b>${esc(L.name)}</b><small>${c && !c.ok ? "⚠ " + esc(c.err || "error") : `<i data-kind>${kind(L)}</i>` + esc((L.mesh ? "Mesh · " : "") + { add: "Additive", alpha: "Translucent", lit: "Lit" }[L.blend])}</small></div><span><button class="fb${soloId === L.id ? " act" : ""}" data-a="solo" aria-label="Solo" data-tip="Solo: see this layer alone.">S</button><button class="fb" data-a="eye" aria-label="Show or hide" data-tip="Show / hide this layer. Hidden layers are not exported.">${L.on ? EYE : EYEX}</button></span>`;
        ui.thumb(r.querySelector("canvas"), L);
        r.onclick = ev => { const a = ev.target.closest("[data-a]"); if (a && a.dataset.a === "eye") { edit(); L.on = !L.on; changed(); ui.layers(); return; } if (a) { soloId = soloId === L.id ? null : L.id; dirty = true; ui.layers(); return; } if (selId !== L.id) { selId = L.id; dirty = true; ui.layers(); ui.inspector(); } };
        r.oncontextmenu = ev => { ev.preventDefault(); selId = L.id; ui.layers(); ui.inspector(); menu({ getBoundingClientRect: () => ({ left: ev.clientX, bottom: ev.clientY }) }, [["Duplicate", "", () => dup(L)], ["Delete", "Del", () => removeLayer(L.id)]]); };
        r.ondragstart = ev => { ev.dataTransfer.setData("text/fxl", L.id); ev.dataTransfer.effectAllowed = "move"; }; r.ondragover = ev => { ev.preventDefault(); r.classList.add("over"); }; r.ondragleave = () => r.classList.remove("over");
        r.ondrop = ev => { ev.preventDefault(); r.classList.remove("over"); const id = +ev.dataTransfer.getData("text/fxl"), a = e.layers.findIndex(l => l.id === id), b = e.layers.indexOf(L); if (a < 0 || a === b) return; edit(); e.layers.splice(b, 0, e.layers.splice(a, 1)[0]); changed(); ui.layers(); };
        box.appendChild(r); });
    },
    shut: new Set(),
    inspector() {
      const box = root && q("#fxI"), L = layer(); if (!box) return; const top = box.scrollTop; box.innerHTML = ""; if (!L) { box.innerHTML = `<p class="hint" style="padding:14px 6px">Select a layer to edit it.</p>`; return; }
      if (tab === "nia") { box.innerHTML = `<div class="fxn"><p class="hint">Type these values in a Niagara emitter. Module names are those of Unreal 5; not generated by Unreal, so check them against your version.</p>${niagara(L).map(([h, rows]) => `<h4>${esc(h)}</h4><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl>`).join("")}<p><button class="btn" id="fxCopy">Copy as text</button></p></div>`; q("#fxCopy").onclick = async () => { try { await navigator.clipboard.writeText(niagaraText(L)); app.toast("Copied"); } catch (e) { app.toast("Copy blocked by the browser: the same text is in the export"); } }; return; }
      const nm = document.createElement("input"); nm.type = "text"; nm.className = "fxname"; nm.value = L.name; nm.maxLength = 40; nm.setAttribute("aria-label", "Layer name"); nm.style.marginTop = "8px"; nm.onchange = () => { edit(); L.name = nm.value.trim() || "Layer"; changed(); ui.layers(); }; box.appendChild(nm);
      const src = what => { const s = L[what], d = document.createElement("div"); d.className = "fxsrc"; d.innerHTML = `<div><canvas width="92" height="92"></canvas><div class="fxt"><small>${SLOTN[what] ? SLOTN[what] : what === "mesh" ? "Mesh" : L.mesh ? "Texture on the mesh" : "Flipbook / texture"}</small><b>${esc(srcName(s))}</b></div></div><div class="bt"><button class="btn" data-c>Change…</button><button class="btn" data-e data-tip="Opens the graph of this layer in its workspace. A button brings you back here and updates the layer.">Edit its graph</button></div>`; ui.thumb(d.querySelector("canvas"), L, what);
        d.querySelector("[data-c]").onclick = () => picker(what === "mesh", n => { edit(); L[what] = n; takeSpeed(L, what); changed(); refresh(); }, !!SLOTN[what]); const eb = d.querySelector("[data-e]"); eb.disabled = !s; eb.onclick = () => editGraph(L, what);
        if (SLOTN[what] && s) { const x = document.createElement("button"); x.className = "btn"; x.textContent = "Remove"; x.onclick = () => { edit(); L[what] = null; changed(); refresh(); }; d.querySelector(".bt").appendChild(x); } box.appendChild(d); };
      if (L.mesh) src("mesh"); if (!(L.mesh && L.blend === "lit")) src("tex"); if (unl(L)) extras(L, src, box);
      let grp = null, vis = true;
      FIELDS.forEach(f => { if (f.t === "group") { grp = document.createElement("div"); grp.className = "fxg"; grp.textContent = f.label; vis = !ui.shut.has(f.label); grp.classList.toggle("shut", !vis); grp.onclick = () => { ui.shut.has(f.label) ? ui.shut.delete(f.label) : ui.shut.add(f.label); ui.inspector(); }; box.appendChild(grp); return; }
        if (!vis || (f.when && !f.when(L)) || (f.k === "blend" && false)) return;
        if (f.t === "color") { const r = document.createElement("div"); r.className = "row wide"; r.dataset.tip = f.tip; r.innerHTML = `<label for="fxf_${f.k}">${f.label}</label><span class="fxcol"><input type="color" id="fxf_${f.k}" value="${L[f.k]}"><code>${L[f.k]}</code></span>`; const i = r.querySelector("input"); let open = false; i.oninput = () => { if (!open) { open = true; edit(); } L[f.k] = i.value; r.querySelector("code").textContent = i.value; changed(); }; i.onchange = () => { open = false; }; box.appendChild(r); return; }
        const g = f.k === "blend" && !L.mesh ? Object.assign({}, f, { opts: f.opts.slice(0, 2) }) : f; box.appendChild(host.fieldRow(g, L, null, (ff, rebuild) => { if (f.k === "life") L.life = Math.max(.03, L.life); if (f.k === "count") L.count = clamp(Math.round(L.count), 1, 2000); if (f.k === "rate") L.rate = clamp(L.rate, .1, 1000); if (f.k === "drag") L.drag = Math.max(0, L.drag); changed(); if (rebuild) requestAnimationFrame(() => { ui.inspector(); ui.layers(); }); })); });
      const b = document.createElement("div"); b.className = "fxadd"; b.style.border = 0; b.innerHTML = `<button class="btn">Duplicate</button><button class="btn">Delete</button>`; b.children[0].onclick = () => dup(L); b.children[1].onclick = () => removeLayer(L.id); box.appendChild(b); ui.fields = true; box.scrollTop = top;
    },
    top() { const e = fx(); if (!e) return; q("#fxName").value = e.name; q("#fxDur").value = e.dur; q("#fxLoop").checked = e.loop; ui.play();
      const s = q("#fxStart"); s.hidden = !!e.layers.length; if (s.hidden) AF.fxGallery.stop(s); else AF.fxGallery.start(s, { ready: READY, pick: loadReady }); }
  };
  function dup(L) { const e = fx(); edit(); const c = cleanLayer(JSON.parse(JSON.stringify(L)), 0); c.id = nextId(e); c.name = (L.name + " copy").slice(0, 40); e.layers.splice(e.layers.indexOf(L), 0, c); selId = c.id; changed(); refresh(); }
  let seenFx = null;
  function refresh() { if (!on) return; const e = fx(); seenFx = e; if (e && !e.layers.some(l => l.id === selId)) selId = e.layers[0] ? e.layers[0].id : null; request(); ui.top(); ui.layers(); ui.inspector(); dirty = true; }

  /* timeline: one bar per layer. Bright = spawning, faded = the last particles. Drag a bar = delay, its right end = emit time / lifetime */
  const ROW = 22, LX = 132, RX = 14; let tlKey = "";
  const tlScale = () => { const e = fx(), w = q("#fxTl").clientWidth - LX - RX; return { w, x: t => LX + t / e.dur * w, t: x => (x - LX) / w * e.dur }; };
  function drawTl() {
    const e = fx(), c = q("#fxTl"), dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = Math.max(1, e.layers.length) * ROW + 24; if (!w) return;
    const now = e.loop ? time % e.dur : Math.min(time, e.dur), k = [w, h, now.toFixed(3), selId, soloId, e.dur, e.layers.map(l => [l.id, l.on, l.name, l.delay, l.emit, l.life, l.lifeVar, l.spawn, l.c0].join()).join(";")].join("|"); if (k === tlKey) return; tlKey = k;
    c.style.height = h + "px"; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } const g = c.getContext("2d"), S0 = tlScale(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.font = "11px Inter, sans-serif"; g.textBaseline = "middle";
    const st = [.05, .1, .25, .5, 1, 2, 5].find(s => s / e.dur * S0.w > 44) || 5; g.fillStyle = "#77777f"; g.strokeStyle = "rgba(255,255,255,.06)"; g.beginPath(); for (let t = 0; t <= e.dur + 1e-6; t += st) { const x = Math.round(S0.x(t)) + .5; g.moveTo(x, 18); g.lineTo(x, h); g.fillText(+t.toFixed(2) + " s", x + 3, 10); } g.stroke();
    e.layers.forEach((L, i) => { const y = 22 + i * ROW, dim = !L.on || (soloId != null && soloId !== L.id); g.globalAlpha = dim ? .3 : 1; g.fillStyle = L.id === selId ? "#f3dfae" : "#a5a5ad"; g.save(); g.beginPath(); g.rect(0, y, LX - 10, ROW); g.clip(); g.fillText(L.name, 12, y + ROW / 2); g.restore();
      const a = S0.x(L.spawn === "loop" ? 0 : L.delay), b = S0.x(L.spawn === "loop" ? e.dur : L.delay + (L.spawn === "rate" ? L.emit : L.life)), z = S0.x(Math.min(e.dur, L.spawn === "loop" ? e.dur : L.delay + spanOf(L))); g.save(); g.beginPath(); g.rect(LX, y, S0.w, ROW); g.clip();
      const rr = (x0, x1, al) => { g.globalAlpha = al * (dim ? .3 : 1); g.beginPath(); g.roundRect(x0, y + 4, Math.max(4, x1 - x0), ROW - 8, 5); g.fill(); }; g.fillStyle = L.id === selId ? "#d6b370" : "#6d6d78"; rr(a, Math.max(z, b), .32); rr(a, b, .95); g.restore(); g.globalAlpha = 1; });
    const x = S0.x(now); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 4); g.lineTo(x, h); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - 5, 2); g.lineTo(x + 5, 2); g.lineTo(x, 10); g.fill();
  }
  function timelineEvents() {
    const c = q("#fxTl"); let d = null; const at = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const hit = p => { const E = fx(), i = Math.floor((p.y - 22) / ROW), L = E.layers[i], S0 = tlScale(); if (!L || p.y < 22) return null; if (p.x < LX) return { L }; if (L.spawn === "loop") return { L }; const a = S0.x(L.delay), b = S0.x(L.delay + (L.spawn === "rate" ? L.emit : L.life)); return Math.abs(p.x - b) < 6 ? { L, m: "end" } : p.x > a - 3 && p.x < b ? { L, m: "move" } : null; };
    c.addEventListener("pointerdown", e => { const p = at(e), h = hit(p); c.setPointerCapture(e.pointerId); if (h) { if (selId !== h.L.id) { selId = h.L.id; ui.layers(); ui.inspector(); } if (!h.m) return; d = { m: h.m, L: h.L, x: p.x, v: h.m === "move" ? h.L.delay : h.L.spawn === "rate" ? h.L.emit : h.L.life, k: h.m === "move" ? "delay" : h.L.spawn === "rate" ? "emit" : "life", go: false }; }
      else { d = { m: "scrub" }; playing = false; ui.play(); time = clamp(tlScale().t(p.x), 0, fx().dur); dirty = true; } });
    c.addEventListener("pointermove", e => { const p = at(e); if (!d) { const h = hit(p); c.style.cursor = h && h.m ? (h.m === "end" ? "ew-resize" : "grab") : "default"; return; }
      if (d.m === "scrub") { time = clamp(tlScale().t(p.x), 0, fx().dur); dirty = true; return; } if (!d.go) { if (Math.abs(p.x - d.x) < 3) return; d.go = true; edit(); d.L = fx().layers.find(l => l.id === d.L.id); } d.L[d.k] = Math.max(d.k === "delay" ? 0 : .03, Math.round((d.v + (p.x - d.x) / tlScale().w * fx().dur) * 100) / 100); changed(); });
    ["pointerup", "pointercancel"].forEach(n => c.addEventListener(n, () => { if (d && d.go) ui.inspector(); d = null; }));
  }
  function drawAxes() { const c = q("#fxAx"), g = c.getContext("2d"), C0 = camera(1); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 74, 74); g.font = "600 10px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 2;
    [["X", [1, 0, 0], "#ff5a5a"], ["Y", [0, 1, 0], "#58d468"], ["Z", [0, 0, 1], "#5a9bff"]].map(([n, a, k]) => { const d = b => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return { n, k, x: d(C0.R), y: d(C0.U), z: d(C0.F) }; }).sort((a, b) => b.z - a.z).forEach(o => { const x = 37 + o.x * 25, y = 37 - o.y * 25; g.strokeStyle = g.fillStyle = o.k; g.beginPath(); g.moveTo(37, 37); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillStyle = "#0b0b0c"; g.fillText(o.n, x, y + .5); }); }

  let drawnAt = -1e9, recording = false, axKey = "", txKey = "";
  AF.loop.busy(() => on && (playing || dirty || baking || recording));
  function frame(now) {
    if (!on) return false; const dt = Math.min(.1, last ? (now - last) / 1000 : 0); last = now; if (recording || host.busy()) return; const e = fx(); if (!e) return close();
    if (e !== seenFx) refresh();   // undo / redo gave a new object
    if (playing) { time += dt * speed; if (!e.loop && time > e.dur + .35) time = 0; }
    const v = q("#fxV"), dpr = Math.min(1.5, devicePixelRatio || 1), w = Math.max(16, Math.round(v.clientWidth * dpr)), h = Math.max(16, Math.round(v.clientHeight * dpr));
    const wait = baking && now - drawnAt < 160 && w === W && h === H;   // while its layers are being rendered they have the graphics card for themselves: the view follows at 6 images per second
    if (gl && !wait && (playing || dirty || w !== W || h !== H)) { drawnAt = now; W = w; H = h; dirty = false; try { draw(time, w, h, e); } catch (x) { console.error(x); gl = null; app.toast("The effect view stopped: " + x.message); return; } const ak = cam.yaw + "|" + cam.pitch; if (ak !== axKey) { axKey = ak; drawAxes(); } const s = `${stats.n} particle${stats.n > 1 ? "s" : ""}`; if (q("#fxSt").textContent !== s) q("#fxSt").textContent = s; }
    const tx = `${(e.loop ? time % e.dur : Math.min(time, e.dur)).toFixed(2)} / ${e.dur.toFixed(2)} s`; if (tx !== txKey) { txKey = tx; q("#fxT").textContent = tx; } drawTl();
  }

  function open() {
    if (on) return; if (app.P.effect && app.P.effect.edit) { finishEdit(true); return; }
    if (!root) mountUI(); if (!app.P.effect) app.P.effect = clean({ name: "Effect", dur: 2, layers: [] });
    cache.delete("cur"); on = true; document.querySelector(".app").classList.add("fx-on"); host.tab(true); if (!gl && !initGL()) app.toast("This view needs WebGL2."); last = 0; time = 0; dirty = true; tlKey = ""; refresh(); axKey = txKey = ""; AF.loop.add(frame);
  }
  function close() { if (!on) return; on = false; closeMenu(); document.querySelector(".app").classList.remove("fx-on"); host.tab(false); }

  /* edit the graph of a layer in its own workspace, then come back: the graph that was open is put aside and restored */
  /* v133: the scroll of the preview (Output node of a texture) and the speeds of the layer are the same setting, seen from the two workspaces */
  const SPD = { tex: ["panX", "panY"], tex2: ["t2X", "t2Y"], dst: ["dsX", "dsY"], dis: ["dpX", "dpY"] };
  function takeSpeed(L, k, always) { const g = L[k] && projectOf(L[k]), s = SPD[k]; if (!g || !s || g.output !== "image" || (!always && !(g.pvx || g.pvy))) return; L[s[0]] = +g.pvx || 0; L[s[1]] = +g.pvy || 0; }
  function editGraph(L, what) { const pr = projectOf(L[what]); if (!pr) return; const main = host.currentProject(), e = JSON.parse(JSON.stringify(fx())); e.edit = { id: L.id, what, main }; edit(); close(); const g = JSON.parse(JSON.stringify(pr)); if (g.output === "image" && SPD[what]) { g.pvx = L[SPD[what][0]]; g.pvy = L[SPD[what][1]]; } host.loadGraph(g, clean(e)); banner(); }
  function finishEdit(reopen) { const e = app.P.effect, ed = e && e.edit; if (!ed) return; const L = e.layers.find(l => l.id === ed.id), g = host.currentProject(), okKind = (g.kind === "mesh") === (ed.what === "mesh"); edit();
    if (L && okKind) L[ed.what] = { data: g, name: String(g.name || L.name).slice(0, 60) }; if (L && okKind && ed.what !== "mesh") takeSpeed(L, ed.what, true); delete e.edit; host.loadGraph(ed.main, clean(e)); banner(); selId = ed.id; if (reopen) open(); if (!okKind) app.toast("The layer kept its " + ed.what + ": the open graph is of another kind."); }
  function banner() { const old = document.querySelector(".fxback"); if (old) old.remove(); const e = app.P.effect; if (!e || !e.edit) return; const L = e.layers.find(l => l.id === e.edit.id), d = document.createElement("div"); d.className = "fxback"; d.innerHTML = `<span>Editing the layer <b>${esc(L ? L.name : "")}</b> of “${esc(e.name)}”</span><button class="btn primary">Back to the effect</button>`; d.querySelector("button").onclick = () => finishEdit(true); document.body.appendChild(d); }

  /* ======================= Niagara values ======================= */
  const n2 = v => String(+(+v).toFixed(3)), rng = (v, r) => r > 0 ? [v * (1 - r), v * (1 + r)].sort((a, b) => a - b).map(n2).join(" to ") : n2(v);
  const rgbL = h => lin(h).map(v => n2(v)).join(", ");
  const safeN = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\([^)]*\)?/g, "").replace(/\b\d+\s*[×x]\s*\d+\b/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 32) || "Layer";
  /* v126, seen in UE 5.8.4: a slow Spawn Rate waits 1 / rate seconds before its first particle, so a loop layer of a few particles spawns them with bursts, at the start of the loop. A mesh that never fades lives 0.1 s longer than the loop: with the same length, one frame is empty */
  const once = L => { const N = L.rate * fx().dur; return L.spawn === "loop" && fx().loop && N > .99 && N < 4.01 && Math.abs(N - Math.round(N)) < .01; }, stays = L => once(L) && !L.lifeVar && L.life * L.rate < 1.01 && (L.blend === "lit" || (!L.fin && !L.fout));
  const curve = f => [0, .1, .25, .5, 1].map(u => `(${u}, ${n2(f(u))})`).join(" ");
  function niagara(L, mat, sm) {
    const e = fx(), te = baked(L.tex), out = [], C1 = [L.px, L.py, L.pz], lit = L.mesh && L.blend === "lit"; mat = mat || (lit ? `MI_${safeN(e.name)}_Lit` : "MI_" + safeN(srcName(L.tex))); sm = sm || "SM_" + safeN(srcName(L.mesh));
    out.push(["Emitter State", [["Local Space", "ticked, in the Emitter Properties: the effect turns and moves with its actor"], ["Life Cycle Mode", "Self"], ["Loop Behavior", e.loop ? "Infinite" : "Once"], ["Loop Duration", n2(L.spawn === "rate" && !e.loop ? L.emit : e.dur)], ...(L.spawn === "rate" && !e.loop && L.delay ? [["Loop Delay", n2(L.delay)]] : [])]]);
    if (L.spawn === "burst") out.push(["Spawn Burst Instantaneous", [["Spawn Count", n2(L.count)], ["Spawn Time", n2(L.delay)]]]);
    else if (once(L)) { const N = Math.round(L.rate * e.dur); for (let i = 0; i < N; i++) out.push(["Spawn Burst Instantaneous" + (N > 1 ? ` (${i + 1} of ${N})` : ""), [["Spawn Count", "1"], ["Spawn Time", n2(i * e.dur / N)]]]); }
    else out.push(["Spawn Rate", [["Spawn Rate", L.spawn === "rate" && e.loop ? `${n2(L.rate)}, only from ${n2(L.delay)} s to ${n2(L.delay + L.emit)} s of the loop (curve on Emitter.LoopedAge)` : n2(L.rate)]]]);
    const ini = [["Lifetime", stays(L) ? n2(L.life + .1) + " (0.1 s more than the loop: no empty frame)" : rng(L.life, L.lifeVar)]];
    if (L.mesh) ini.push(["Mesh Scale", L.sizeVar ? "random uniform, " + rng(L.mscale, L.sizeVar) : n2(L.mscale)]); else ini.push(["Sprite Size", L.stretch === 1 ? rng(L.size, L.sizeVar) + " (uniform)" : `X ${rng(L.size, L.sizeVar)} · Y = X × ${n2(L.stretch)}`]);
    if (!L.mesh && L.align !== "vel") ini.push(["Sprite Rotation", L.rotRand ? "Random" : n2(L.rot) + "°"]); out.push(["Initialize Particle", ini]);
    const mvs = L.spawn === "rate" && L.emx, off = mvs ? `X = ${n2(L.px)} + ${n2(L.emx)} × ${e.loop && L.delay ? `(Emitter.LoopedAge - ${n2(L.delay)})` : "Emitter.LoopedAge"} (Make Vector: the emitter moves forward), Y = ${n2(L.py)}, Z = ${n2(L.pz)}` : C1.map(n2).join(", ");
    if (L.shape !== "point") out.push(["Shape Location", [["Shape Primitive", { sphere: "Sphere", ring: "Ring / Disc, Disc Coverage 0", disc: "Ring / Disc, Disc Coverage 1" }[L.shape]], [L.shape === "sphere" ? "Sphere Radius" : "Ring Radius", n2(L.radius)], ["Offset", off]]]);
    else if (C1.some(v => v) || mvs) out.push(["Shape Location (or Initialize Particle: Position Offset)", [["Position offset", off]]]);
    /* v122, read on the particles in UE 5.8.4: the mesh modules count in turns (axis x turns, turns per second), only the rotation of the Mesh Renderer is in degrees */
    if (L.mesh && L.rotRand) out.push(["Initial Mesh Orientation", [["Orientation Mode", "None"], ["Use Rotation Vector", "ticked"], ["Rotation", "-0.5, -0.5, -0.5 to 0.5, 0.5, 0.5 (in turns: random on the 3 axes)"]]]);
    if (L.vel === "radial") out.push(["Add Velocity", [["Velocity Mode", "From Point"], ["Velocity Speed", rng(L.speed, L.speedVar)], ["Origin", C1.map(n2).join(", ")]]], ...(L.flat ? [["Set Parameters (just after Add Velocity)", [["Particles.Velocity", L.flat === 1 ? "X and Y unchanged, Z = 0" : "X and Y unchanged, Z × " + n2(1 - L.flat)], ["", `for example Multiply Vector: Particles.Velocity by 1, 1, ${n2(1 - L.flat)}`]]]] : []));
    else if (L.vel !== "none") out.push(["Add Velocity", [["Velocity Mode", "In Cone"], ["Velocity Speed", rng(L.speed, L.speedVar)], ["Cone Axis", L.vel === "cone" ? "0, 0, 1" : "1, 0, 0"], ["Cone Angle", n2(L.cone) + "° (full opening)"]]]);
    if (L.grav) out.push(["Gravity Force", [["Gravity", `0, 0, ${n2(L.grav)}`]]]); if (L.drag) out.push(["Drag", [["Drag", n2(L.drag)]]]); if (L.turb && !L.mesh) out.push(["Curl Noise Force", [["Noise Strength", "by eye, for about " + n2(L.turb) + " cm of drift at the end of the life"]]]);
    if (L.orbit) out.push(["Rotate Around Point", [["Rotation Rate", `${+(L.orbit / 360).toFixed(3)} (turns per second, = ${n2(L.orbit)} °/s)`], ["Axis", "0, 0, 1"], ["Center", `${n2(L.px)}, ${n2(L.py)}, ${n2(L.pz)}`]]]); if (L.vel !== "none" || L.grav || L.drag || L.turb) out.push(["Solve Forces and Velocity", [["", "last module of Particle Update"]]]);
    const turns = v => String(+(v / 360).toFixed(3)), pm = f => L.rotRand ? `${f(-Math.abs(L.spin))} to ${f(Math.abs(L.spin))}` : f(L.spin);
    if (L.spin && L.mesh) out.push(["Update Mesh Orientation", [["Rotation Rate", `${pm(turns)} (turns per second, = ${pm(n2)} °/s)`], ["Rotation Vector", L.rotRand ? "0.779, 0.545, 0.311" : L.spax === "x" ? "1, 0, 0 (around X, like a drill)" : "0, 0, 1"]]]);
    else if (L.spin && L.align !== "vel") out.push(["Sprite Rotation Rate", [["Rotation Rate", pm(n2) + " °/s"]]]);
    if (L.s0 !== 1 || L.s1 !== 1) out.push([L.mesh ? "Scale Mesh Size" : "Scale Sprite Size", [["Curve (time, value)", curve(u => L.s0 + (L.s1 - L.s0) * easeS(L.ease, u))]]]);
    const mul = rgb => rgb.map(v => n2(v * L.bright)).join(", "); out.push(["Color (curve over Normalized Age)", [["RGB at 0", mul(lin(L.c0))], ["RGB at 1", mul(lin(L.c1))], ...(lit ? [] : [["Alpha keys", [[0, L.fin > 0 ? 0 : L.alpha], ...(L.fin > 0 ? [[L.fin, L.alpha]] : []), ...(L.fout > 0 && 1 - L.fout > L.fin ? [[1 - L.fout, L.alpha]] : []), [1, L.fout > 0 ? 0 : L.alpha]].map(k => `(${k.map(n2).join(", ")})`).join(" ")]])]]);
    const sub = te ? [["Use Start / End Frame", "both ticked (End Frame is 63 otherwise)"], ["Start / End Frame", `0 / ${te.frames - 1}`], ["Define SubUV Setup Manually", "Manual"], ["Manual SubImage Size", `${te.cols}, ${te.rows}`], ["Blending Enabled On Renderer", te.vary || L.sub === "rand" || L.mesh || (L.step && L.sub === "life") ? "unticked" : "ticked"]] : [];
    if (!lit && te && te.frames > 1) out.push(["Sub UV Animation", te.vary || L.sub === "rand" ? [["Mode", "Random"], ...sub, ["", "set it in Particle Spawn (one frame per particle)"]] : byTime(L, te) ? [["", `not needed: the material plays the frames with Time, ${n2(te.fps)} per second`]] : L.sub === "fps" ? [["Mode", "Infinite Loop"], ["Playback Mode", "Loops Per Second"], ["Play Rate", n2(te.fps / Math.max(1, te.frames - 1))], ...sub] : [["Mode", "Linear"], ...sub]]);
    const pan = L.mesh && !lit && (L.sweep || L.panU);   // one module is enough for both (read in UE 5.8.4)
    if (pan || dis(L)) out.push(["Dynamic Material Parameters", [...(pan ? [["Index 0 Param 1 (UV offset)", "curve " + curve(u => L.sweep ? L.tileU - (L.tileU + 1) * easeS("out", u) : L.panU * u)]] : []),
      ...(dis(L) ? [["Write Parameter Index 1", "Float"], ["Index 1 Param 1 (dissolve)", "curve " + [0, ...(L.dfrom > 0 ? [L.dfrom] : []), 1].map(u => `(${n2(u)}, ${n2(dissAt(L, u))})`).join(" ") + ", linear keys"]] : [])]]);
    if (L.prnd && flows(L) && !(L.mesh && L.sweep)) out.push(["Set Parameters (Particle Spawn)", [["Particles.MaterialRandom", "Random Range Float, 0 to 1 (each particle starts at another place of the texture)"]]]);
    if (flows(L) && !(L.mesh && L.sweep) && (L.panX || L.panY)) out.push(["Scroll of the texture", [["", `nothing to add: the Panner node of the material does it, SpeedX ${n2(L.panX)}, SpeedY ${n2(L.panY)} (tiles per second)`]]]);
    if (L.mesh) out.push(["Mesh Renderer", [["Mesh", sm], ...(L.rotRand || !(L.roll || L.pitch || L.yaw) ? [] : [["Meshes > Rotation", `Roll ${n2(L.roll)}, Pitch ${n2(L.pitch)}, Yaw ${n2(L.yaw)} (degrees)`]]), ["Override Material", mat], ...(!lit && te && te.frames > 1 && !byTime(L, te) ? [["Sub Image Size", `${te.cols}, ${te.rows}`]] : []), ["Facing Mode", "Default"], ["Sort Order Hint", String(e.layers.length - 1 - e.layers.indexOf(L))]]]);
    else out.push(["Sprite Renderer", [["Material", mat], ["Alignment", L.align === "vel" ? "Velocity Aligned" : "Unaligned"], ["Facing Mode", L.align === "ground" ? "Custom Facing Vector (Particles.SpriteFacing = 0, 0, 1)" : "Face Camera"], ...(te && te.frames > 1 ? [["Sub Image Size", `${te.cols}, ${te.rows}`], ["Sub UV Blending", te.vary || L.sub === "rand" || (L.step && L.sub === "life") ? "off" : "on"]] : []), ...(L.bottom ? [["Pivot in UV Space", "0.5, 1"]] : []), ["Sort Order Hint", String(e.layers.length - 1 - e.layers.indexOf(L))]]]);
    return out;
  }
  const niagaraText = (L, mat, sm) => `EMITTER  ${L.name}\r\n` + niagara(L, mat, sm).map(([h, r]) => `  ${h}\r\n` + r.map(([a, b]) => `    ${(a + (a ? ":" : "")).padEnd(30)} ${b}\r\n`).join("")).join("");

  /* ======================= export ======================= */
  /* v128: a flipbook on a mesh that needs its own UV (MatCap, tiling, scroll): Particle SubUV cannot do it, so the material reads the frames with Time */
  const byTime = (L, te) => !!(L.mesh && L.blend !== "lit" && te && te.frames > 1 && L.sub === "fps" && !te.vary && (L.cap || L.tileU !== 1 || L.panU));
  /* material of a texture on a mesh: UV (tiling, offset driven by Dynamic Parameter 1) -> Texture Sample (or Particle SubUV for a flipbook) -> Emissive / Opacity */
  /* v125: the dissolve mask, saturate((noise - threshold) / softness). Written twice in the graph (edge glow above, opacity below) so that no wire crosses it; its parameters share their names, so one value moves both */
  function dissPy(o, id, y) {
    const J = JSON.stringify, q = o.rich;
    return [`    # dissolve (${id})`, `    dt${id} = ${o.map}.get(${J(q.dis)})`, `    if dt${id} is None:`, `        problem(${J(q.dis + " was not imported, no dissolve in " + o.mat)})`,
      `    uv${id} = node(unreal.MaterialExpressionTextureCoordinate, ${q.dpx || q.dpy ? -3600 : -3300}, ${y})`, `    uv${id}.set_editor_property("u_tiling", ${n2(q.dtu)})`, `    uv${id}.set_editor_property("v_tiling", ${n2(q.dtv)})`,
      ...(q.dpx || q.dpy ? panPy("d" + id, -3300, y, "uv" + id, y + 130, "Dissolve", q.dpx, q.dpy) : []), `    ns${id} = node(unreal.MaterialExpressionTextureSample, -3000, ${y})`, `    if dt${id} is not None:`, `        ns${id}.set_editor_property("texture", dt${id})`, `    ns${id}.set_editor_property("sampler_type", unreal.MaterialSamplerType.${q.disGray ? "SAMPLERTYPE_LINEAR_GRAYSCALE" : "SAMPLERTYPE_COLOR"})`, `    link(${q.dpx || q.dpy ? "pnd" : "uv"}${id}, "", ns${id}, "UVs")`,
      `    uu${id} = node(unreal.MaterialExpressionTextureCoordinate, -3000, ${y + 260})`, `    mu${id} = node(unreal.MaterialExpressionComponentMask, -2750, ${y + 260})`, `    mu${id}.set_editor_property("r", ${q.dax === "u" ? "True" : "False"})`, `    mu${id}.set_editor_property("g", ${q.dax === "u" ? "False" : "True"})`, `    link(uu${id}, "", mu${id}, "")`, ...(q.dax === "b" ? [`    mi${id} = node(unreal.MaterialExpressionOneMinus, -2600, ${y + 260})`, `    link(mu${id}, "", mi${id}, "")`, `    mu${id} = mi${id}   # from the bottom: V goes down in Unreal`] : []),
      `    ta${id} = node(unreal.MaterialExpressionScalarParameter, -2750, ${y + 400})`, `    ta${id}.set_editor_property("parameter_name", "DissolveFromTail")`, `    ta${id}.set_editor_property("default_value", ${n2(q.dtail)})`,
      `    lp${id} = node(unreal.MaterialExpressionLinearInterpolate, -2450, ${y})`, `    link(ns${id}, "R", lp${id}, "A")`, `    link(mu${id}, "", lp${id}, "B")`, `    link(ta${id}, "", lp${id}, "Alpha")`,
      `    dy${id} = node(unreal.MaterialExpressionDynamicParameter, -2450, ${y + 200})`, `    dy${id}.set_editor_property("parameter_index", 1)`,
      `    sb${id} = node(unreal.MaterialExpressionSubtract, -2150, ${y})`, `    link(lp${id}, "", sb${id}, "A")`, `    link(dy${id}, "", sb${id}, "B")   # Dynamic Material Parameters: Index 1 Param 1`,
      `    so${id} = node(unreal.MaterialExpressionScalarParameter, -2150, ${y + 200})`, `    so${id}.set_editor_property("parameter_name", "DissolveSoftness")`, `    so${id}.set_editor_property("default_value", ${n2(q.dsoft)})`,
      `    dv${id} = node(unreal.MaterialExpressionDivide, -1850, ${y})`, `    link(sb${id}, "", dv${id}, "A")`, `    link(so${id}, "", dv${id}, "B")`, `    k${id} = node(unreal.MaterialExpressionSaturate, -1600, ${y})`, `    link(dv${id}, "", k${id}, "")`, `    note(k${id}, "Dissolve mask: 1 = still there, 0 = eaten")`];
  }
  /* v133: every UV and every speed of a flowing texture. TexCoord (tiling) -> Panner -> Texture Sample. The speeds are parameters: they can be changed in the Material Instance */
  const spdPy = (id, x, y, label, vx, vy) => [`    sx${id} = node(unreal.MaterialExpressionScalarParameter, ${x - 500}, ${y})`, `    sx${id}.set_editor_property("parameter_name", "${label}SpeedX")`, `    sx${id}.set_editor_property("default_value", ${n2(vx)})`, `    sy${id} = node(unreal.MaterialExpressionScalarParameter, ${x - 500}, ${y + 100})`, `    sy${id}.set_editor_property("parameter_name", "${label}SpeedY")`, `    sy${id}.set_editor_property("default_value", ${n2(vy)})`,
    `    sv${id} = node(unreal.MaterialExpressionAppendVector, ${x - 250}, ${y})`, `    link(sx${id}, "", sv${id}, "A")`, `    link(sy${id}, "", sv${id}, "B")`];
  const panPy = (id, x, y, from, yy, label, vx, vy) => [...spdPy(id, x, yy, label, vx, vy), `    pn${id} = node(unreal.MaterialExpressionPanner, ${x}, ${y})`, `    pn${id}.set_editor_property("speed_x", ${n2(vx)})`, `    pn${id}.set_editor_property("speed_y", ${n2(vy)})`, `    link(${from}, "", pn${id}, "Coordinate")`, `    link(sv${id}, "", pn${id}, "Speed")`, `    note(pn${id}, "Panner: the texture flows (${label}SpeedX, ${label}SpeedY, in tiles per second)")`];
  const smpPy = (o, id, x, y, file, gray, uv) => [`    f${id} = ${o.map}.get(${JSON.stringify(file)})`, `    if f${id} is None:`, `        problem(${JSON.stringify(file + " was not imported, one texture is missing in " + o.mat)})`, `    sm${id} = node(unreal.MaterialExpressionTextureSample, ${x}, ${y})`, `    if f${id} is not None:`, `        sm${id}.set_editor_property("texture", f${id})`, `    sm${id}.set_editor_property("sampler_type", unreal.MaterialSamplerType.${gray ? "SAMPLERTYPE_LINEAR_GRAYSCALE" : "SAMPLERTYPE_COLOR"})`, ...(uv ? [`    link(${uv}, "", sm${id}, "UVs")`] : [])];
  /* the distortion: (noise - 0.5) x strength, added to the UV of the texture (and of the mask, where the same chain is written again so that no wire crosses the graph) */
  const bendPy = (o, id, y) => { const d = o.flow.dst, mv = d.x || d.y; return [`    # distortion (${id})`, `    tc${id} = node(unreal.MaterialExpressionTextureCoordinate, -4650, ${y})`, `    tc${id}.set_editor_property("u_tiling", ${n2(d.t)})`, `    tc${id}.set_editor_property("v_tiling", ${n2(d.t)})`, ...(mv ? panPy(id, -4350, y, "tc" + id, y + 130, "Distortion", d.x, d.y) : []), ...smpPy(o, id, -4100, y, d.file, d.gray, (mv ? "pn" : "tc") + id),
    `    hb${id} = node(unreal.MaterialExpressionSubtract, -3800, ${y})`, `    link(sm${id}, "R", hb${id}, "A")`, `    hb${id}.set_editor_property("const_b", 0.5)`,
    `    du${id} = node(unreal.MaterialExpressionScalarParameter, -3800, ${y + 130})`, `    du${id}.set_editor_property("parameter_name", "DistortionU")`, `    du${id}.set_editor_property("default_value", ${n2(d.u)})`, `    dw${id} = node(unreal.MaterialExpressionScalarParameter, -3800, ${y + 230})`, `    dw${id}.set_editor_property("parameter_name", "DistortionV")`, `    dw${id}.set_editor_property("default_value", ${n2(d.v)})`, `    da${id} = node(unreal.MaterialExpressionAppendVector, -3600, ${y + 130})`, `    link(du${id}, "", da${id}, "A")`, `    link(dw${id}, "", da${id}, "B")`,
    `    bd${id} = node(unreal.MaterialExpressionMultiply, -3400, ${y})`, `    link(hb${id}, "", bd${id}, "A")`, `    link(da${id}, "", bd${id}, "B")`, `    note(bd${id}, "Distortion: how much the noise pushes the UV")`]; };
  /* v133: the UV rolled up around the center: angle (0 to 1) + twist x radius, radius (0 to 1) */
  const rollPy = (id, x, y, from, tw) => [`    # around the center (${id})`, `    ph${id} = node(unreal.MaterialExpressionSubtract, ${x}, ${y})`, `    link(${from}, "", ph${id}, "A")`, `    ph${id}.set_editor_property("const_b", 0.5)`, `    px${id} = node(unreal.MaterialExpressionComponentMask, ${x + 180}, ${y})`, `    px${id}.set_editor_property("r", True)`, `    px${id}.set_editor_property("g", False)`, `    link(ph${id}, "", px${id}, "")`, `    py${id} = node(unreal.MaterialExpressionComponentMask, ${x + 180}, ${y - 110})`, `    py${id}.set_editor_property("r", False)`, `    py${id}.set_editor_property("g", True)`, `    link(ph${id}, "", py${id}, "")`,
    `    pt${id} = node(unreal.MaterialExpressionArctangent2Fast, ${x + 380}, ${y - 60})`, `    link(py${id}, "", pt${id}, "Y")`, `    link(px${id}, "", pt${id}, "X")`, `    pq${id} = node(unreal.MaterialExpressionDivide, ${x + 560}, ${y - 60})`, `    link(pt${id}, "", pq${id}, "A")`, `    pq${id}.set_editor_property("const_b", 6.283185)`, `    pl${id} = node(unreal.MaterialExpressionLength, ${x + 380}, ${y + 90})`, `    link(ph${id}, "", pl${id}, "")`, `    pr${id} = node(unreal.MaterialExpressionMultiply, ${x + 560}, ${y + 90})`, `    link(pl${id}, "", pr${id}, "A")`, `    pr${id}.set_editor_property("const_b", 2.0)`,
    `    pw${id} = node(unreal.MaterialExpressionMultiply, ${x + 740}, ${y + 20})`, `    link(pr${id}, "", pw${id}, "A")`, `    pw${id}.set_editor_property("const_b", ${n2(tw)})   # twist, in turns`, `    pa${id} = node(unreal.MaterialExpressionAdd, ${x + 900}, ${y - 60})`, `    link(pq${id}, "", pa${id}, "A")`, `    link(pw${id}, "", pa${id}, "B")`, `    pv${id} = node(unreal.MaterialExpressionAppendVector, ${x + 1060}, ${y})`, `    link(pa${id}, "", pv${id}, "A")`, `    link(pr${id}, "", pv${id}, "B")`, `    note(pv${id}, "Rolled up around the center: U = angle + twist, V = distance to the center")`];
  const mip0 = v => [`    # no mip maps around the center: they would draw a line where the two sides touch`, `    ${v}.set_editor_property("mip_value_mode", unreal.TextureMipValueMode.TMVM_MIP_LEVEL)`, `    ${v}.set_editor_property("const_mip_value", 0)`];
  /* second texture: the value of its light or of its opacity, with its own Panner */
  const secPy = (o, y) => { const t = o.flow.t2, cut = t.mode === "cut", mv = t.x || t.y, pin = t.gray ? "R" : cut ? "A" : "RGB", bn = o.flow.dst && !cut, last = mv ? "pns" : "tcs", dx = bn ? -900 : 0, rl = o.flow.roll;   // the distortion pushes the second texture too
    return [`    # second texture`, `    tcs = node(unreal.MaterialExpressionTextureCoordinate, ${(rl ? -5100 : -3000) + dx}, ${y})`, ...(rl ? [] : [`    tcs.set_editor_property("u_tiling", ${n2(t.u)})`, `    tcs.set_editor_property("v_tiling", ${n2(t.v)})`]), ...(rl ? [...rollPy("s", -4900 + dx, y, "tcs", o.flow.tw), `    tvs = node(unreal.MaterialExpressionConstant2Vector, ${-3180 + dx}, ${y + 110})`, `    tvs.set_editor_property("r", ${n2(t.u)})`, `    tvs.set_editor_property("g", ${n2(t.v)})`, `    tms = node(unreal.MaterialExpressionMultiply, ${-3000 + dx}, ${y})`, '    link(pvs, "", tms, "A")', '    link(tvs, "", tms, "B")', "    tcs = tms"] : []), ...(mv ? panPy("s", -2700 + dx, y, "tcs", y + 130, "Second", t.x, t.y) : []), ...(bn ? [`    ba2 = node(unreal.MaterialExpressionAdd, -2950, ${y})`, `    link(${last}, "", ba2, "A")`, '    link(bda, "", ba2, "B")'] : []), ...smpPy(o, "s", -2450, y, t.file, t.gray, bn ? "ba2" : last), ...(rl ? mip0("sms") : []),
      `    b2 = node(unreal.MaterialExpressionMultiply, -2150, ${y})`, `    link(sms, "${pin}", b2, "A")`, `    b2.set_editor_property("const_b", ${n2(t.mode === "add" ? t.b * t.s : t.b)})`, ...(cut ? [`    c2 = node(unreal.MaterialExpressionSaturate, -1980, ${y})`, '    link(b2, "", c2, "")', "    b2 = c2"] : []),
      ...(t.mode === "add" ? [] : [`    l2 = node(unreal.MaterialExpressionLinearInterpolate, -1830, ${y})`, '    l2.set_editor_property("const_a", 1.0)', '    link(b2, "", l2, "B")', `    l2.set_editor_property("const_alpha", ${n2(t.s)})`, `    note(l2, "Second texture x boost, by its strength")`, "    b2 = l2"])]; };
  /* v131: Rim hardness: saturate((Fresnel - h / 2) / (1 - 0.94 h)), the Fresnel moves to the left to make room */
  function hardPy(x, v, low) {
    if (!x.rhard) return []; const y = low ? 620 : -640, X = low ? -1250 : -980;
    return [`    hs${low} = node(unreal.MaterialExpressionSubtract, ${X + 180}, ${y})`, `    link(${v}, "", hs${low}, "A")`, `    hs${low}.set_editor_property("const_b", ${n2(x.rhard * 0.5)})`, `    hd${low} = node(unreal.MaterialExpressionDivide, ${X + 330}, ${y})`, `    link(hs${low}, "", hd${low}, "A")`, `    hd${low}.set_editor_property("const_b", ${n2(Math.max(0.06, 1 - 0.94 * x.rhard))})`, `    hc${low} = node(unreal.MaterialExpressionSaturate, ${X + 480}, ${y})`, `    link(hd${low}, "", hc${low}, "")`, `    note(hc${low}, "Rim hardness: a clean inner side")`, `    ${v} = hc${low}`];
  }
  const shiftX = (a, d) => d ? a.map(l => l.replace(/(node\(unreal\.\w+, )(-?\d+)/, (m, h, v) => h + (+v + d))) : a;
  /* after the tiling: Panner, random start, distortion */
  function flowPy(o) { const w = o.flow, out = [];
    if (w.px || w.py) out.push(...panPy("t", -2900, 60, "add", 760, "", w.px, w.py), "    add = pnt");
    if (w.rnd) out.push("    # random start per particle", "    pr = node(unreal.MaterialExpressionParticleRandom, -3150, 1080)", "    pk = node(unreal.MaterialExpressionConstant2Vector, -3150, 1180)", '    pk.set_editor_property("r", 1.0)', '    pk.set_editor_property("g", 0.73)', "    pm = node(unreal.MaterialExpressionMultiply, -2850, 1080)", '    link(pr, "", pm, "A")', '    link(pk, "", pm, "B")', "    pd = node(unreal.MaterialExpressionAdd, -2600, 60)", '    link(add, "", pd, "A")', '    link(pm, "", pd, "B")', '    note(pd, "Each particle starts at another place of the texture")', "    add = pd");
    if (w.dst) out.push(...bendPy(o, "a", -520), "    bu = node(unreal.MaterialExpressionAdd, -2300, 60)", '    link(bda, "", bu, "A")', '    link(add, "", bu, "B")', "    add = bu");
    return out; }
  function maskPy(o, y) { const w = o.flow, b = w.dst && w.msk.bend; return ["    # mask", ...(b ? [...bendPy(o, "m", y), `    tm = node(unreal.MaterialExpressionTextureCoordinate, -3400, ${y + 200})`, `    ma = node(unreal.MaterialExpressionAdd, -3000, ${y})`, '    link(bdm, "", ma, "A")', '    link(tm, "", ma, "B")', `    mc2 = node(unreal.MaterialExpressionSaturate, -2800, ${y})`, '    link(ma, "", mc2, "")', '    note(mc2, "The mask never repeats")'] : []), ...smpPy(o, "m" + (b ? "k" : ""), -2450, y, w.msk.file, w.msk.gray, b ? "mc2" : ""), ...(b ? ["    smm = smmk"] : [])]; }
  /* Particle Color.A x Vertex Color.A (a sprite has no Vertex Color); further to the left when a mask or a cut is multiplied after it */
  function pvPy(o, gone) { const x = gone ? -1900 : -1300; return [`    pca = node(unreal.MaterialExpressionParticleColor, ${x}, 420)`, ...(o.sprite ? ["    pv = pca"] : [`    vca = node(unreal.MaterialExpressionVertexColor, ${x}, 640)`, `    pv = node(unreal.MaterialExpressionMultiply, ${gone ? -1600 : -1000}, 460)`, '    link(pca, "A", pv, "A")', '    link(vca, "A", pv, "B")'])]; }
  function meshMatPy(o) {
    const J = JSON.stringify, q = o.rich, x = o.look || {}, own = o.flip && x.time, sub = o.flip && !own, w = o.flow, tw = w && w.t2 && w.t2.mode !== "cut", cutp = w && w.t2 && w.t2.mode === "cut", comp = own || tw, far = !q && (comp || x.rim), S = o.sprite, gone = !!(cutp || (w && w.msk)), TX = w ? -1750 : -1300, D = own && (tw || gone || (q && q.duo)) ? -870 : 0, DY = own ? -2500 : -1500, bare = S && !gone && o.gray && o.add && !(q && q.dis), X = q ? [-260, -30] : far ? [-560, -120] : [-900, -600];
    return ["", `# ---- ${o.mat}: ${o.layer} (${o.sprite ? "sprite" : "texture on a mesh"}${o.flow && (o.flow.px || o.flow.py) ? ", the texture flows with a Panner" : ""})`, `def build_${o.fn}():`, `    tex = ${o.map}.get(${J(o.file)})`, "    if tex is None:", `        problem("${o.file} was not imported, ${o.mat} not made.")`, "        return",
      "    mel = unreal.MaterialEditingLibrary", "    tools = unreal.AssetToolsHelpers.get_asset_tools()", `    path = DEST + "/${o.mat}"`, "    if unreal.EditorAssetLibrary.does_asset_exist(path):", "        mat = unreal.EditorAssetLibrary.load_asset(path)", "        mel.delete_all_material_expressions(mat)", "    else:", `        mat = tools.create_asset("${o.mat}", DEST, unreal.Material, unreal.MaterialFactoryNew())`,
      `    mat.set_editor_property("blend_mode", unreal.BlendMode.${o.add ? "BLEND_ADDITIVE" : "BLEND_TRANSLUCENT"})`, '    mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)', `    mat.set_editor_property("two_sided", ${x.face1 || S ? "False" : "True"})`, `    mat.set_editor_property("used_with_niagara_${S ? "sprites" : "mesh_particles"}", True)`, "    def node(cls, x, y):", "        return mel.create_material_expression(mat, cls, x, y)", "    def note(expr, text):   # the explanation is written on the node (Desc): the size of a comment box cannot be set from Python", "        try:", '            expr.set_editor_property("desc", text)', "        except Exception:", "            pass", `    link, pin = wiring(mel, "${o.mat}")`,
      ...(sub ? [`    ts = node(unreal.MaterialExpressionParticleSubUV, ${TX}, 0)`, '    ts.set_editor_property("blend", ' + (x.step ? "False" : "True") + ')'] : [...shiftX([
        ...shiftX([...shiftX([...(x.cap ? ["    # MatCap: the normal, seen from the camera, gives the UV", "    nw = node(unreal.MaterialExpressionPixelNormalWS, -3700, 0)", "    tv = node(unreal.MaterialExpressionTransform, -3500, 0)", '    tv.set_editor_property("transform_source_type", unreal.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_WORLD)', '    tv.set_editor_property("transform_type", unreal.MaterialVectorCoordTransform.TRANSFORM_VIEW)', '    link(nw, "", tv, "")', "    rg = node(unreal.MaterialExpressionComponentMask, -3300, 0)", '    rg.set_editor_property("r", True)', '    rg.set_editor_property("g", True)', '    link(tv, "", rg, "")',
          "    hv = node(unreal.MaterialExpressionConstant2Vector, -3300, 140)", '    hv.set_editor_property("r", 0.5)', '    hv.set_editor_property("g", -0.5)', "    mc = node(unreal.MaterialExpressionMultiply, -3100, 0)", '    link(rg, "", mc, "A")', '    link(hv, "", mc, "B")', "    hf = node(unreal.MaterialExpressionConstant, -3100, 160)", '    hf.set_editor_property("r", 0.5)', "    uv = node(unreal.MaterialExpressionAdd, -2700, 0)", '    link(mc, "", uv, "A")', '    link(hf, "", uv, "B")', '    note(uv, "MatCap: UV = view space normal x (0.5, -0.5) + 0.5")'] : ["    uv = node(unreal.MaterialExpressionTextureCoordinate, -2700, 0)"])], w && w.roll ? -1200 : 0), ...(o.swap ? ["    # U and V swapped: G then R", "    g = node(unreal.MaterialExpressionComponentMask, -2500, -40)", '    g.set_editor_property("r", False)', '    g.set_editor_property("g", True)', "    r = node(unreal.MaterialExpressionComponentMask, -2500, 60)", '    r.set_editor_property("r", True)', '    r.set_editor_property("g", False)', '    link(uv, "", g, "")', '    link(uv, "", r, "")', "    sw = node(unreal.MaterialExpressionAppendVector, -2300, 0)", '    link(g, "", sw, "A")', '    link(r, "", sw, "B")', "    s1 = node(unreal.MaterialExpressionOneMinus, -2100, -60)", '    link(sw, "", s1, "")', '    note(s1, "U and V swapped, turned the same way as in the app")', "    uv = s1"] : []), ...(w && w.roll ? [...rollPy("0", -3600, 0, "uv", w.tw), "    uv = pv0"] : [])], o.swap ? -200 : 0),
        "    tile = node(unreal.MaterialExpressionConstant2Vector, -2300, 160)", `    tile.set_editor_property("r", ${n2(o.tile)})`, `    tile.set_editor_property("g", ${n2(o.tileV || 1)})`, "    mul = node(unreal.MaterialExpressionMultiply, -2100, 40)", '    link(uv, "", mul, "A")', '    link(tile, "", mul, "B")',
        ...(w && !o.sweep && !o.panU ? ["    add = mul"] : ["    # Param1 = offset along U (Dynamic Material Parameters in Niagara)", "    dyn = node(unreal.MaterialExpressionDynamicParameter, -2300, 320)", "    zero = node(unreal.MaterialExpressionConstant, -2300, 560)", "    off = node(unreal.MaterialExpressionAppendVector, -2100, 340)", '    link(dyn, "", off, "A")   # first output = Param1 (its name is not known yet on a new node)', '    link(zero, "", off, "B")', "    add = node(unreal.MaterialExpressionAdd, -1850, 60)", '    link(mul, "", add, "A")', '    link(off, "", add, "B")', '    note(add, "UV: tiling, then offset (Dynamic Parameter Param1 = the sweep / scroll)")'])], w ? -1400 : 0), ...(w ? flowPy(o) : []),
        ...(own ? shiftX(["    # flipbook read with Time: UV in one frame, then two frames blended", ...["a", "b"].flatMap((k, i) => { const y = i ? 1300 : -1100; return [
            `    ti${k} = node(unreal.MaterialExpressionTime, -2900, ${y})`, `    fp${k} = node(unreal.MaterialExpressionScalarParameter, -2900, ${y + 120})`, `    fp${k}.set_editor_property("parameter_name", "FramesPerSecond")`, `    fp${k}.set_editor_property("default_value", ${n2(x.fps)})`, `    ft${k} = node(unreal.MaterialExpressionMultiply, -2700, ${y})`, `    link(ti${k}, "", ft${k}, "A")`, `    link(fp${k}, "", ft${k}, "B")`,
            ...(i ? [`    n1b = node(unreal.MaterialExpressionAdd, -2560, ${y})`, '    link(ftb, "", n1b, "A")', '    n1b.set_editor_property("const_b", 1.0)', "    fb = n1b"] : ["    fa = fta"]),
            `    fl${k} = node(unreal.MaterialExpressionFloor, -2400, ${y})`, `    link(f${k}, "", fl${k}, "")`,
            `    co${k} = node(unreal.MaterialExpressionDivide, -2240, ${y})`, `    link(fl${k}, "", co${k}, "A")`, `    co${k}.set_editor_property("const_b", ${n2(x.cols)})   # columns`, `    cu${k} = node(unreal.MaterialExpressionFrac, -2080, ${y})`, `    link(co${k}, "", cu${k}, "")`,
            `    rf${k} = node(unreal.MaterialExpressionFloor, -2080, ${y + 140})`, `    link(co${k}, "", rf${k}, "")`, `    rd${k} = node(unreal.MaterialExpressionDivide, -1920, ${y + 140})`, `    link(rf${k}, "", rd${k}, "A")`, `    rd${k}.set_editor_property("const_b", ${n2(x.rows)})   # rows`, `    rv${k} = node(unreal.MaterialExpressionFrac, -1760, ${y + 140})`, `    link(rd${k}, "", rv${k}, "")`,
            `    ce${k} = node(unreal.MaterialExpressionAppendVector, -1600, ${y})`, `    link(cu${k}, "", ce${k}, "A")`, `    link(rv${k}, "", ce${k}, "B")`, `    note(ce${k}, "Corner of the ${i ? "next" : "current"} frame in the sheet")`]; }),
          "    fu = node(unreal.MaterialExpressionFrac, -1680, 60)", '    link(add, "", fu, "")', "    gr = node(unreal.MaterialExpressionConstant2Vector, -1680, 220)", `    gr.set_editor_property("r", ${n2(x.cols)})`, `    gr.set_editor_property("g", ${n2(x.rows)})`, "    inn = node(unreal.MaterialExpressionDivide, -1510, 60)", '    link(fu, "", inn, "A")', '    link(gr, "", inn, "B")',
          ...["a", "b"].flatMap((k, i) => [`    u${k} = node(unreal.MaterialExpressionAdd, -1330, ${i * 300})`, `    link(inn, "", u${k}, "A")`, `    link(ce${k}, "", u${k}, "B")`, `    t${k} = node(unreal.MaterialExpressionTextureSample, -1150, ${i * 300})`, `    link(u${k}, "", t${k}, "UVs")`, `    t${k}.set_editor_property("texture", tex)`, `    t${k}.set_editor_property("sampler_type", unreal.MaterialSamplerType.${o.gray ? "SAMPLERTYPE_LINEAR_GRAYSCALE" : "SAMPLERTYPE_COLOR"})`]),
          "    mxt = node(unreal.MaterialExpressionTime, -1480, -500)", "    mxf = node(unreal.MaterialExpressionScalarParameter, -1480, -390)", '    mxf.set_editor_property("parameter_name", "FramesPerSecond")', `    mxf.set_editor_property("default_value", ${n2(x.fps)})`, "    mxm = node(unreal.MaterialExpressionMultiply, -1300, -120)", '    link(mxt, "", mxm, "A")', '    link(mxf, "", mxm, "B")', "    mxr = node(unreal.MaterialExpressionFrac, -1130, -120)", '    link(mxm, "", mxr, "")',
          "    tl = node(unreal.MaterialExpressionLinearInterpolate, -950, 0)", '    link(ta, "RGBA", tl, "A")', '    link(tb, "RGBA", tl, "B")', '    link(mxr, "", tl, "Alpha")', '    note(tl, "Current frame to next frame")',
          "    ts = node(unreal.MaterialExpressionComponentMask, -780, 0)", '    link(tl, "", ts, "")', `    for c in "rgb": ts.set_editor_property(c, ${o.gray ? 'c == "r"' : "True"})`, "    tsa = node(unreal.MaterialExpressionComponentMask, -780, 300)", '    link(tl, "", tsa, "")', `    for c in "rgba": tsa.set_editor_property(c, c == "${o.gray ? "r" : "a"}")`], D)
        : [`    ts = node(unreal.MaterialExpressionTextureSample, ${TX}, 0)`, '    link(add, "", ts, "UVs")', ...(w && w.roll ? mip0("ts") : [])])]),
      ...(own ? [] : ['    ts.set_editor_property("texture", tex)']), own ? "" : `    ts.set_editor_property("sampler_type", unreal.MaterialSamplerType.${o.gray ? "SAMPLERTYPE_LINEAR_GRAYSCALE" : "SAMPLERTYPE_COLOR"})`, `    tx = ts${own ? "a" : ""}`, ...(tw ? [...secPy(o, own ? -1750 : -900), `    cb = node(unreal.MaterialExpression${w.t2.mode === "add" ? "Add" : "Multiply"}, -1450, 0)`, `    link(ts, "${own ? "" : o.gray ? "R" : "RGB"}", cb, "A")`, '    link(b2, "", cb, "B")', `    note(cb, "${w.t2.mode === "add" ? "+" : "x"} second texture")`, "    ts = cb", ...(o.gray ? ["    tx = cb"] : [])] : []), "    pc = node(unreal.MaterialExpressionParticleColor, -1300, -260)",
      ...(q && q.duo ? ["    # Lerp: DarkColor in the dark parts of the texture, Particle Color in the bright ones", "    dk = node(unreal.MaterialExpressionVectorParameter, -1300, -520)", '    dk.set_editor_property("parameter_name", "DarkColor")', `    dk.set_editor_property("default_value", unreal.LinearColor(${q.c2.map(n2).join(", ")}, 1.0))`,
        "    gn = node(unreal.MaterialExpressionScalarParameter, -1300, -130)", '    gn.set_editor_property("parameter_name", "BrightPart")', `    gn.set_editor_property("default_value", ${n2(q.cmix)})`, "    ga = node(unreal.MaterialExpressionMultiply, -1060, -110)", '    link(gn, "", ga, "A")', '    link(ts, "' + (comp ? "" : "R") + '", ga, "B")', "    gs = node(unreal.MaterialExpressionSaturate, -880, -110)", '    link(ga, "", gs, "")',
        "    lc = node(unreal.MaterialExpressionLinearInterpolate, -700, -400)", '    link(dk, "", lc, "A")', '    link(pc, "RGB", lc, "B")', '    link(gs, "", lc, "Alpha")', '    note(lc, "Two colors: Lerp between DarkColor and Particle Color, driven by the texture")', "    pc = lc"] : []),
      ...(q && q.dis && q.ce ? shiftX([...dissPy(o, "1", DY), "    ko = node(unreal.MaterialExpressionOneMinus, -1350, " + (DY + 140) + ")", '    link(k1, "", ko, "")', "    ke = node(unreal.MaterialExpressionMultiply, -1150, " + (DY + 0) + ")", '    link(k1, "", ke, "A")', '    link(ko, "", ke, "B")', "    ec = node(unreal.MaterialExpressionVectorParameter, -1150, " + (DY + 200) + ")", '    ec.set_editor_property("parameter_name", "EdgeColor")', `    ec.set_editor_property("default_value", unreal.LinearColor(${q.ce.map(n2).join(", ")}, 1.0))`,
        "    ex = node(unreal.MaterialExpressionMultiply, -900, " + (DY + 0) + ")", '    link(ke, "", ex, "A")', '    link(ec, "", ex, "B")', `    ea = node(unreal.MaterialExpressionAdd, ${x.rim && !q.duo ? "-660, -420" : "-480, -700"})`, '    link(ex, "", ea, "A")', `    link(pc, "${q.duo ? "" : "RGB"}", ea, "B")`, '    note(ea, "+ glowing border of the dissolve")', "    pc = ea"], x.rim && !q.duo ? -400 : 0) : []),   // with a rim, on the left of the row of the Fresnel
      `    em = node(unreal.MaterialExpressionMultiply, ${X[0]}, -160)`, `    link(pc, "${q && (q.duo || (q.dis && q.ce)) ? "" : "RGB"}", em, "A")`, `    link(ts, "${comp ? "" : o.gray ? "R" : "RGB"}", em, "B")`, ...(x.rim ? ["    # rim: a Fresnel goes to the rim color", "    fr = node(unreal.MaterialExpressionFresnel, " + (x.rhard ? -980 : -560) + ", -640)", `    fr.set_editor_property("exponent", ${n2(x.rpow)})`, '    fr.set_editor_property("base_reflect_fraction", 0.0)', ...hardPy(x, "fr", 0), "    rc = node(unreal.MaterialExpressionVectorParameter, -560, -860)", '    rc.set_editor_property("parameter_name", "RimColor")', `    rc.set_editor_property("default_value", unreal.LinearColor(${x.cr.map(n2).join(", ")}, 1.0))`, `    er = node(unreal.MaterialExpressionLinearInterpolate, ${q ? -30 : -330}, -260)`, '    link(em, "", er, "A")', '    link(rc, "", er, "B")', '    link(fr, "", er, "Alpha")', '    note(er, "Rim (Fresnel): the border takes RimColor")', "    em = er"] : []), ...(S ? ['    note(em, "Emissive = texture x Particle Color")', '    pin(em, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)'] : [`    vc = node(unreal.MaterialExpressionVertexColor, ${far ? -330 : x.rim ? -30 : X[0]}, ${far || x.rim ? -480 : -360})`, `    ev = node(unreal.MaterialExpressionMultiply, ${x.rim && q ? 180 : X[1]}, -260)`, '    link(vc, "RGB", ev, "A")', '    link(em, "", ev, "B")', '    note(ev, "Emissive = texture x Particle Color x Vertex Color")', '    pin(ev, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)']),
      ...pvPy(o, gone, cutp), ...(gone ? [...(w.msk ? [...maskPy(o, own ? 2600 : 2100), "    p2 = node(unreal.MaterialExpressionMultiply, -1350, 480)", `    link(pv, "${S ? "A" : ""}", p2, "A")`, `    link(smm, "${w.msk.gray ? "R" : "A"}", p2, "B")`, '    note(p2, "x mask: the still shape")', "    pv = p2"] : []), ...(cutp ? [...secPy(o, own ? 2000 : 1500), "    p1 = node(unreal.MaterialExpressionMultiply, -1150, 480)", `    link(pv, "${S && !w.msk ? "A" : ""}", p1, "A")`, '    link(b2, "", p1, "B")', '    note(p1, "x second texture: it cuts the opacity")', "    pv = p1"] : [])] : []),
      ...(o.gray && o.add ? ['    op = pv'] : [`    op = node(unreal.MaterialExpressionMultiply, ${own ? -590 : -700}, 300)`, own ? '    link(tsa, "", op, "A")' : `    link(tx, "${tw && o.gray ? "" : o.gray ? "R" : "A"}", op, "A")`, `    link(pv, "${S && !gone ? "A" : ""}", op, "B")`]),
      ...(x.rim ? ["    # what is left in the center", "    f2 = node(unreal.MaterialExpressionFresnel, " + (x.rhard ? -1250 : -900) + ", 620)", `    f2.set_editor_property("exponent", ${n2(x.rpow)})`, '    f2.set_editor_property("base_reflect_fraction", 0.0)', ...hardPy(x, "f2", 1), "    oc = node(unreal.MaterialExpressionScalarParameter, -900, 500)", '    oc.set_editor_property("parameter_name", "OpacityAtCenter")', `    oc.set_editor_property("default_value", ${n2(x.rmin)})`, "    ol = node(unreal.MaterialExpressionLinearInterpolate, -650, 520)", '    link(oc, "", ol, "A")', '    ol.set_editor_property("const_b", 1.0)', '    link(f2, "", ol, "Alpha")', "    ro = node(unreal.MaterialExpressionMultiply, -390, 400)", '    link(op, "", ro, "A")', '    link(ol, "", ro, "B")', "    op = ro"] : []),
      ...(o.sweep && !o.flip ? ["    # one pass only: nothing outside U 0..1  (1 - |floor(U)|)", "    mu = node(unreal.MaterialExpressionComponentMask, -1600, 860)", '    mu.set_editor_property("r", True)', '    mu.set_editor_property("g", False)', '    link(add, "", mu, "")', "    fl = node(unreal.MaterialExpressionFloor, -1400, 860)", '    link(mu, "", fl, "")', "    ab = node(unreal.MaterialExpressionAbs, -1200, 860)", '    link(fl, "", ab, "")', "    st = node(unreal.MaterialExpressionSaturate, -1000, 860)", '    link(ab, "", st, "")', "    om = node(unreal.MaterialExpressionOneMinus, -800, 860)", '    link(st, "", om, "")', `    on = node(unreal.MaterialExpressionMultiply, ${x.rim ? -190 : -400}, 400)`, '    link(op, "", on, "A")', '    link(om, "", on, "B")', "    op = on"] : []),
      ...(q && q.dis ? [...dissPy(o, "2", gone ? 3300 : own ? 2000 : 1300), `    od = node(unreal.MaterialExpressionMultiply, ${S ? -450 : x.rim ? 0 : -150}, ${S ? 600 : 860})`, `    link(op, "${S && !gone && o.gray && o.add ? "A" : ""}", od, "A")`, '    link(k2, "", od, "B")', "    op = od"] : []), ...(S && o.fade ? ["    fd = node(unreal.MaterialExpressionScalarParameter, -450, 780)", '    fd.set_editor_property("parameter_name", "DepthFadeDistance")', `    fd.set_editor_property("default_value", ${o.fade})`, "    df = node(unreal.MaterialExpressionDepthFade, -200, 560)", `    df.set_editor_property("fade_distance_default", ${o.fade})`, `    link(op, "${bare ? "A" : ""}", df, "")   # first input = Opacity`, '    link(fd, "", df, "FadeDistance")', "    op = df"] : []),
      `    note(op, "Opacity = Particle Color.A${S ? "" : " x Vertex Color.A"}${o.gray && o.add ? "" : " x texture"}${o.sweep && !o.flip ? " x inside U 0..1" : ""}${q && q.dis ? " x dissolve" : ""}${cutp ? " x second texture" : ""}${w && w.msk ? " x mask" : ""}${S && o.fade ? ", soft where it touches the ground" : ""}")`, `    pin(op, "${bare && !o.fade ? "A" : ""}", unreal.MaterialProperty.MP_OPACITY)`, "    mel.recompile_material(mat)", "    unreal.EditorAssetLibrary.save_asset(path)", `    mi_path = DEST + "/${o.mi}"`, "    if unreal.EditorAssetLibrary.does_asset_exist(mi_path):", "        mi = unreal.EditorAssetLibrary.load_asset(mi_path)", "    else:", `        mi = tools.create_asset("${o.mi}", DEST, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())`, "    mel.set_material_instance_parent(mi, mat)", "    unreal.EditorAssetLibrary.save_asset(mi_path)", `    unreal.log("VFX All-in-One: material " + path)`, `build_${o.fn}()`];
  }
  /* v121: rocks, ice, debris: opaque Default Lit, Base Color = Particle Color, like the preview (the FBX brings its own material, without the Niagara mesh usage) */
  function litMatPy(o) {
    return ["", `# ---- ${o.mat}: opaque meshes (${o.layers}). Plug your own rock textures into it if you have some`, `def build_${o.mat}():`, "    mel = unreal.MaterialEditingLibrary", "    tools = unreal.AssetToolsHelpers.get_asset_tools()", `    path = DEST + "/${o.mat}"`,
      "    if unreal.EditorAssetLibrary.does_asset_exist(path):", "        mat = unreal.EditorAssetLibrary.load_asset(path)", "        mel.delete_all_material_expressions(mat)", "    else:", `        mat = tools.create_asset("${o.mat}", DEST, unreal.Material, unreal.MaterialFactoryNew())`,
      '    mat.set_editor_property("used_with_niagara_mesh_particles", True)', "    def node(cls, x, y):", "        return mel.create_material_expression(mat, cls, x, y)", `    link, pin = wiring(mel, "${o.mat}")`,
      "    pc = node(unreal.MaterialExpressionParticleColor, -900, -120)", "    pin(pc, \"RGB\", unreal.MaterialProperty.MP_BASE_COLOR)   # not x Vertex Color: on a rock they are masks, not a color",
      "    ro = node(unreal.MaterialExpressionScalarParameter, -550, 220)", '    ro.set_editor_property("parameter_name", "Roughness")', '    ro.set_editor_property("default_value", 0.85)', '    pin(ro, "", unreal.MaterialProperty.MP_ROUGHNESS)',
      "    mel.recompile_material(mat)", "    unreal.EditorAssetLibrary.save_asset(path)", `    mi_path = DEST + "/${o.mi}"`, "    if unreal.EditorAssetLibrary.does_asset_exist(mi_path):", "        mi = unreal.EditorAssetLibrary.load_asset(mi_path)", "    else:", `        mi = tools.create_asset("${o.mi}", DEST, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())`,
      "    mel.set_material_instance_parent(mi, mat)", "    unreal.EditorAssetLibrary.save_asset(mi_path)", `    unreal.log("VFX All-in-One: material " + path)`, `build_${o.mat}()`];
  }
  async function buildExport(prog, size) {
    const e = fx(), ls = e.layers.filter(l => l.on), base = safeN(e.name), files = [], enc = new TextEncoder(), texs = new Map(), meshes = new Map(), names = new Set(), uniq = n => { let x = n, k = 2; while (names.has(x.toLowerCase())) x = n + "_" + k++; names.add(x.toLowerCase()); return x; };
    if (!ls.length) throw new Error("no visible layer to export"); let i = 0; const mats = [], blocks = [], needMesh = []; let litM = null;
    for (const L of ls) { prog(i++ / ls.length, L.name); const lit = L.mesh && L.blend === "lit"; let T = null, M = null;
      if (!lit && L.tex) { const k = keyOf(L.tex); T = texs.get(k); if (!T) { T = await host.exportTexture(projectOf(L.tex), uniq("T_" + safeN(srcName(L.tex))), size); texs.set(k, T); files.push({ name: `${base}/${T.file}`, blob: T.blob }); } }
      if (L.mesh) { const k = keyOf(L.mesh); M = meshes.get(k); if (!M) { M = { name: uniq("SM_" + safeN(srcName(L.mesh))) }; const r = await host.exportMesh(projectOf(L.mesh), M.name); M.animated = r.animated; files.push({ name: `${base}/${r.file}`, blob: r.blob }); meshes.set(k, M); needMesh.push(M.name + ".fbx"); } }
      let D = null; if (dis(L)) { const k = keyOf(L.dis); D = texs.get(k); if (!D) { D = await host.exportTexture(projectOf(L.dis), uniq("T_" + safeN(srcName(L.dis))), size); texs.set(k, D); files.push({ name: `${base}/${D.file}`, blob: D.blob }); } }
      const more = {}; for (const k of ["tex2", "dst", "msk"]) if (unl(L) && L[k] && (k !== "dst" || still(L))) { const y = keyOf(L[k]); let X = texs.get(y); if (!X) { X = await host.exportTexture(projectOf(L[k]), uniq("T_" + safeN(srcName(L[k]))), size); texs.set(y, X); files.push({ name: `${base}/${X.file}`, blob: X.blob }); } more[k] = { file: X.file, gray: X.mode === "gray" }; }
      const sl = flows(L) && !(L.mesh && L.sweep), fl = { px: sl ? L.panX : 0, py: sl ? L.panY : 0, rnd: sl && L.prnd, roll: sl && pol(L), tw: L.ptw, tv: still(L) ? L.tileV : 1, dst: more.dst ? { ...more.dst, t: L.dsT, x: L.dsX, y: L.dsY, u: L.dsU, v: L.dsV } : null, t2: more.tex2 ? { ...more.tex2, mode: L.t2m, s: L.t2s, b: L.t2b, u: L.t2U, v: L.t2V, x: L.t2X, y: L.t2Y } : null, msk: more.msk ? { ...more.msk, bend: L.mbend } : null };
      const flow = fl.px || fl.py || fl.rnd || fl.roll || fl.dst || fl.t2 || fl.msk ? fl : null, deep = unl(L) && !L.mesh && !!(flow || L.duo || D || (still(L) && (L.tileU !== 1 || L.tileV !== 1)));   // deep: a sprite that needs the full material
      for (const k of ["tex", "dis", "tex2", "dst", "msk"]) { const X = L[k] && !lit && texs.get(keyOf(L[k])); if (X && X.frames <= 1) { const w = reps(L, k), a = X.rep || (X.rep = { u: false, v: false }); a.u = a.u || w.u; a.v = a.v || w.v; } }
      const rich = unl(L) && (L.duo || D) ? { dis: D && D.file, disGray: D && D.mode === "gray", duo: L.duo, c2: lin(L.c2).map(v => v * L.bright), cmix: L.cmix, dsoft: L.dsoft, dtail: L.dtail, dtu: L.dtu, dtv: L.dtv, dax: L.dax, dpx: L.dpX, dpy: L.dpY, ce: L.edge > 0 ? lin(L.ce).map(v => v * L.edge * 4) : null } : null;
      const te = L.tex && baked(L.tex), look = unl(L) && !L.mesh ? { step: L.step } : glo(L) ? { step: L.step, rim: L.rim, cap: L.cap, face1: L.face1, ...(L.rim ? { rpow: L.rpow, rmin: L.rmin, rhard: L.rhard || 0, cr: lin(L.cr).map(v => v * L.bright) } : {}), ...(byTime(L, te) ? { time: true, fps: te.fps, cols: te.cols, rows: te.rows } : {}) } : null;
      let mi = ""; if (lit) { if (!litM) { const nm = uniq("M_" + base + "_Lit"); litM = { mat: nm, mi: "MI_" + nm.slice(2), names: [] }; } litM.names.push(L.name); mi = litM.mi; }
      if (T) { const add = L.blend === "add", flat = !L.mesh && L.align === "ground", id = [T.name, add, flat, !!L.mesh, (L.mesh || deep) && [L.sweep, !!L.panU, L.swap, L.tileU, L.tileV, JSON.stringify(rich), JSON.stringify(look), JSON.stringify(flow)].join()].join("|"); let m = mats.find(x => x.id === id);
        if (!m) { const nm = uniq("M_" + T.name.slice(2) + (L.mesh ? "_Mesh" : deep ? "_Flow" : "") + (mats.some(x => x.T === T && !x.mesh === !L.mesh) ? (add ? "_Add" : "_Alpha") : "") + (flat ? "_Ground" : "")); m = { id, T, mesh: !!L.mesh, deep, flow, add, name: nm, mi: "MI_" + nm.slice(2), L, rich, look, fade: 0 }; mats.push(m); }
        if (!L.mesh && !flat) m.fade = Math.max(m.fade, softOf(L)); mi = m.mi; }
      blocks.push(niagaraText(L, mi, M && M.name)); }
    prog(1, "script"); const J = JSON.stringify, all = [...texs.values()];
    const py = ["# VFX All-in-One - whole effect: imports the textures and the meshes, then builds the materials (Editor Python).", '# In Unreal: Tools > Execute Python Script... and pick this file ("Python Editor Script Plugin" enabled).', "# It also builds the Niagara System, from the values of the .txt (plugins Niagara Toolsets and Toolset Registry).", "import os", "import unreal", "", `DEST = "/Game/VFX/${base}"   # change the Content Browser folder here`, 'HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else r"C:/path/to/the/unzipped/folder"', "", "# file, compression, sRGB, sides that repeat (Wrap): u, v, uv or none", "TEXTURES = [", ...all.map(t => `    (${J(t.file)}, "${t.mode === "gray" ? "TC_GRAYSCALE" : "TC_DEFAULT"}", ${t.mode === "gray" ? "False" : "True"}, "${t.rep ? (t.rep.u ? "u" : "") + (t.rep.v ? "v" : "") : ""}"),`), "]", `MESHES = [${needMesh.map(J).join(", ")}]`, "", "def task(name):", "    t = unreal.AssetImportTask()", '    t.set_editor_property("filename", os.path.join(HERE, name))', '    t.set_editor_property("destination_path", DEST)', '    t.set_editor_property("automated", True)', '    t.set_editor_property("replace_existing", True)', '    t.set_editor_property("save", True)', "    return t", "", "IMPORTED = {}", "tasks = [task(f[0]) for f in TEXTURES]", "mesh_tasks = [task(f) for f in MESHES]", "unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks(tasks + mesh_tasks)", "for (name, comp, srgb, rep), t in zip(TEXTURES, tasks):", '    for path in t.get_editor_property("imported_object_paths"):', "        tex = unreal.EditorAssetLibrary.load_asset(path)", "        if not isinstance(tex, unreal.Texture2D):", "            continue", '        tex.set_editor_property("compression_settings", getattr(unreal.TextureCompressionSettings, comp))', '        tex.set_editor_property("srgb", srgb)', '        tex.set_editor_property("lod_group", unreal.TextureGroup.TEXTUREGROUP_EFFECTS)', "        # Clamp on the sides that do not repeat: the border of the texture never comes back on the other side", '        tex.set_editor_property("address_x", unreal.TextureAddress.TA_WRAP if "u" in rep else unreal.TextureAddress.TA_CLAMP)', '        tex.set_editor_property("address_y", unreal.TextureAddress.TA_WRAP if "v" in rep else unreal.TextureAddress.TA_CLAMP)', "        unreal.EditorAssetLibrary.save_asset(path)", "        IMPORTED[name] = tex", "", "# Nanite is on by default for an imported mesh, and it cannot draw a translucent or additive material", "for t in mesh_tasks:", '    for path in t.get_editor_property("imported_object_paths"):', "        mesh = unreal.EditorAssetLibrary.load_asset(path)", "        if not isinstance(mesh, unreal.StaticMesh):", "            continue", "        try:", '            nanite = mesh.get_editor_property("nanite_settings")', '            nanite.set_editor_property("enabled", False)', "            unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem).set_nanite_settings(mesh, nanite, True)", "            unreal.EditorAssetLibrary.save_asset(path)", "        except Exception as x:", '            unreal.log_warning("VFX All-in-One: turn Nanite off by hand on " + path + " (" + str(x) + ")")', "        # the normals of the file are the right ones: recomputed, they smooth the facets of rocks and crystals", "        try:", "            editor = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)", "            build = editor.get_lod_build_settings(mesh, 0)", '            build.set_editor_property("recompute_normals", False)', "            editor.set_lod_build_settings(mesh, 0, build)", "            unreal.EditorAssetLibrary.save_asset(path)", "        except Exception as x:", '            unreal.log_warning("VFX All-in-One: untick Recompute Normals (LOD 0, Build Settings) by hand on " + path + " (" + str(x) + ")")', "", "MAT_DEST = DEST", ...AF.unreal.spriteMaterialDef()];
    mats.forEach(m => { const gray = m.T.mode === "gray", flip = m.T.frames > 1; if (m.mesh || m.deep) py.push(...meshMatPy({ sprite: !m.mesh, fade: m.fade, flow: m.flow, tileV: still(m.L) ? m.L.tileV : 1, panU: m.L.panU, mat: m.name, mi: m.mi, fn: m.name, layer: m.L.name, file: m.T.file, map: "IMPORTED", gray, add: m.add, flip, sweep: m.mesh && m.L.sweep, swap: m.mesh && m.L.swap, tile: m.L.tileU, rich: m.rich, look: m.look })); else py.push("", `# ---- ${m.name}: ${m.L.name}`, ...AF.unreal.spriteMaterialVars({ file: m.T.file, name: m.name, flip, gray, add: m.add, fade: m.fade }), "build_material()"); });
    if (litM) py.push(...litMatPy({ mat: litM.mat, mi: litM.mi, layers: litM.names.join(", ") }));
    py.push("", "if PROBLEMS:", `    unreal.log_warning("VFX All-in-One: ${base} imported in " + DEST + " with " + str(len(PROBLEMS)) + " problem(s): " + " | ".join(PROBLEMS))`, "else:", `    unreal.log("VFX All-in-One: ${base} ready in " + DEST)`, "", "", "# ---- the Niagara System, from the values of the .txt", "BUILD_NIAGARA = True   # False: only the textures, the meshes and the materials", "", "def build_niagara():", `    name, builder, notes = "NS_${base}", os.path.join(HERE, "vfx_niagara_build.py"), os.path.join(HERE, "${base}_Niagara.txt")`, "    if not (os.path.exists(builder) and os.path.exists(notes)):", '        return unreal.log("VFX All-in-One: vfx_niagara_build.py or the .txt is missing next to this script, no Niagara System built")',
      "    registry = getattr(unreal, \"ToolsetRegistry\", None)", '    if registry is None or not registry.is_toolset_registered("NiagaraToolsets.NiagaraToolset_System"):', '        return unreal.log("VFX All-in-One: to build " + name + " by itself, turn on the plugins Niagara Toolsets and Toolset Registry, restart Unreal and run this script again. Or follow the .txt by hand")', '    if unreal.EditorAssetLibrary.does_asset_exist(DEST + "/" + name):', '        return unreal.log("VFX All-in-One: " + name + " already exists, left as it is. Rename or delete it to build it again")', "    tools = {}", '    with open(builder, encoding="utf-8") as f:', '        exec(compile(f.read(), builder, "exec"), tools)', '    with open(notes, encoding="utf-8") as f:', "        tools[\"build\"](f.read(), DEST, DEST, name)", "", "if BUILD_NIAGARA:", "    build_niagara()", "");
    const txt = [`${e.name} - Niagara values (VFX All-in-One)`, "", `1. Run ${base}_import_unreal.py in Unreal (Tools > Execute Python Script): textures, meshes and materials land in /Game/VFX/${base}.`, `2. The same script builds the Niagara System NS_${base} by itself (count about one minute, the editor does not answer meanwhile) when two plugins shipped with Unreal 5.8 are on: Niagara Toolsets and Toolset Registry (Edit > Plugins, then restart). They are experimental. If NS_${base} already exists, the script leaves it alone: rename or delete it to build it again. Without these plugins, create it by hand: one empty emitter per block below (${ls.length}), and type the values.`, `3. System: ${e.loop ? "Loop Behavior Infinite" : "Loop Behavior Once"}, Loop Duration ${n2(e.dur)} s. Units are centimeters, X forward, Y right, Z up.`, "Ranges (\"a to b\") = Random Range. Curves are (time, value) over the life of the particle (Normalized Age).", ...(([...meshes.values()].some(m => m.animated)) ? ["A mesh of this effect is animated: the FBX holds its first frame. For the animation, export that mesh alone as a VAT from the Mesh tab."] : []), ...(meshes.size ? ["Meshes: the script turns Nanite off (Nanite cannot draw a translucent or additive material) and Recompute Normals off (it would smooth the facets of rocks and crystals)."] : []), "Halos look weaker in Unreal than in the app: the Bloom of the app is stronger than the default one of Unreal. Raise Bloom Intensity in a Post Process Volume, or the RGB of the Color module. The Unreal look box, under the view of the app, shows the effect with a weaker halo.", ...(mats.some(m => m.rich && m.rich.dis) ? ["Dissolve: in the same Dynamic Material Parameters module, set Write Parameter Index 1 to Float, then fill Index 1 Param 1. Its colors and softness are parameters of the Material Instance."] : []), ...(mats.some(m => m.flow && (m.flow.px || m.flow.py)) ? ["Textures that flow: the material moves them with a Panner node, nothing to add in Niagara. SpeedX and SpeedY (tiles per second) are parameters of the Material Instance."] : []), ...(mats.some(m => m.look && m.look.time) ? ["Flipbooks read with Time: these materials play their frames alone (parameter FramesPerSecond), no Sub UV Animation module and no Sub Image Size."] : []), ...(mats.some(m => m.look && m.look.rim) ? ["Rim: RimColor and OpacityAtCenter are parameters of the Material Instance, the Exponent is in the Fresnel nodes."] : []), "Dark smoke looks darker in Unreal than in the app: the tone mapper of Unreal crushes the blacks more. Raise the RGB of its Color module if it is too dark.", "Written by the app, not by Unreal: module names can differ a little with your version.", "", "=".repeat(72), "", blocks.join("\r\n")].join("\r\n");
    files.push({ name: `${base}/${base}_import_unreal.py`, data: enc.encode(py.join("\r\n")) }, { name: `${base}/${base}_Niagara.txt`, data: enc.encode(txt) }, { name: `${base}/vfx_niagara_build.py`, data: enc.encode(AF.niagaraPy) });
    return { name: `FX_${base}.zip`, blob: await AF.unreal.zip(files), files: files.map(f => f.name), mats };
  }
  function exportDialog() {
    const e = fx(); if (!e || !e.layers.some(l => l.on)) return app.toast("Add a layer first."); const n = e.layers.filter(l => l.on).length, m = document.createElement("div"); m.className = "modal xp"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Export the effect");
    m.innerHTML = `<div class="box"><div class="xp-h"><b>Export “${esc(e.name)}”</b><span class="xp-sub">${n} emitter${n > 1 ? "s" : ""}</span></div><p class="xp-info">A .zip with every texture (1024 px for a still image), the meshes in FBX, a script that imports them and builds the materials, and the Niagara values of each emitter. With the plugins Niagara Toolsets and Toolset Registry turned on in Unreal 5.8, the script also builds the Niagara System.</p><div class="xp-go"><button type="button" class="xp-card xp-ue" id="fxGo"><i>${(AF.XP_ICON || {}).ue || ""}</i><b>Export for Unreal Engine</b><small>Textures, meshes, materials and Niagara System, by script</small></button></div><div class="xp-foot"><span class="xp-lab">Flipbook frame</span><select id="fxSize" aria-label="Flipbook frame size"><option value="128">128 px</option><option value="256" selected>256 px</option><option value="512">512 px</option></select><span class="grow"></span><button class="btn" id="exCancel" type="button">Cancel</button></div></div>`;
    document.body.appendChild(m); const go = m.querySelector("#fxGo"), sm = go.querySelector("small"); go.focus(); m.querySelector("#exCancel").onclick = () => { if (!m.classList.contains("working")) m.remove(); };
    go.onclick = async () => { m.classList.add("working"); go.disabled = true; try { const r = await buildExport((f, t) => { sm.textContent = `${Math.round(f * 100)} % · ${t}`; }, +m.querySelector("#fxSize").value); AF.effect._last = r; m.remove(); await app.offer(r.name, r.blob); } catch (x) { m.remove(); app.toast("Export failed: " + x.message); console.error(x); } dirty = true; };
  }
  const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v - 7.5) / 2);   // GIF = 256 colours: a 4x4 pattern hides the steps in the glows
  async function makeGif() {
    const e = fx(), b = q("#fxGif"); if (recording || !gl || !e.layers.length) return; recording = true; b.disabled = true; const w = 480, h = 360, fps = 25, D = e.loop ? e.dur : e.dur + .2, N = Math.min(150, Math.round(D * fps)), fr = [], px = new Uint8Array(w * h * 4);
    try { for (let i = 0; i < N; i++) { draw((e.loop ? e.dur * 3 : 0) + i / N * D, w, h, e, { clean: true }); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const o = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0, s = (h - 1 - y) * w * 4, d = y * w * 3; x < w; x++, s += 4, d += 3) { const k = DITHER[(y & 3) * 4 + (x & 3)]; o[d] = Math.max(0, Math.min(255, px[s] + k)); o[d + 1] = Math.max(0, Math.min(255, px[s + 1] + k)); o[d + 2] = Math.max(0, Math.min(255, px[s + 2] + k)); } fr.push(o); if (i % 5 === 0) { b.textContent = `${Math.round(i / N * 100)} %`; await new Promise(r => setTimeout(r)); } }
      await app.offer("FX_" + safeN(e.name) + ".gif", host.gifEncode(w, h, fr, Math.max(2, Math.round(D / N * 100)))); } catch (x) { app.toast("GIF failed: " + x.message); }
    recording = false; b.disabled = false; b.textContent = "GIF"; dirty = true;
  }

  AF.effect = { clean, exportDialog, open, close, get on() { return on; }, get editing() { return !!(app && app.P.effect && app.P.effect.edit); }, mount(a, h) { app = a; host = h; banner(); }, banner, ready: READY, fromReady, setEffect, particles, ueRot, FIELDS, niagara, niagaraText, buildExport, cam, view: V, camera,
    renderAt(t, w, h) { draw(t, w || cv.width, h || cv.height, fx()); return cv; }, seamless, pause(t) { playing = false; if (t != null) time = t; dirty = true; ui.play(); }, get baking() { return baking; }, host: () => host, cache, stats, refresh, finishEdit, editGraph, _last: null };
})();
