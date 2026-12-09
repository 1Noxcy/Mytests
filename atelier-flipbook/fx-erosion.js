/* Atelier Flipbook · fx-erosion.js — "Erosion" texture node.
 * A preview of how a particle material dissolves in Unreal: opacity = saturate((mask − erosion) / softness),
 * the erosion going from Start to End over the animation (= the particle's life), like a Dynamic Parameter driven by Niagara.
 * Outputs the eroded mask and the burning edge (for a hot rim color). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;

  AF.registerTextureGlsl(`
/* ---- fx-erosion.js ---- A = start, end, softness, edge width ; B = mode (0 life, 1 manual), manual amount, curve, invert */
float ero_amount(vec4 A, vec4 B){ return B.x < 0.5 ? mix(A.x, A.y, pow(clamp(uT, 0., 1.), max(B.z, 0.05))) : B.y; }
float ero_mask(float m, vec4 B){ return B.w > 0.5 ? 1. - m : m; }
float ero_out(float m, vec4 A, vec4 B){ float e = ero_amount(A, B); return clamp((ero_mask(m, B) - e) / max(A.z, 1e-3), 0., 1.); }
float ero_edge(float m, vec4 A, vec4 B){ float e = ero_amount(A, B), d = ero_mask(m, B) - e; float w = max(A.w, 1e-3);
  return e <= 0.0005 ? 0. : clamp(1. - abs(d - 0.5 * w) / (0.5 * w), 0., 1.) * step(0., d); }
`);

  AF.registerTextureNodes(H => {
    const { R, S, C } = H;
    const LIFE = { when: p => p.mode !== "manual" }, MAN = { when: p => p.mode === "manual" };
    const vk = (c, ...ks) => `vec4(${ks.map(k => typeof k === "number" ? k.toFixed(1) : c.p(k)).join(",")})`;
    return {
      ero_node: { title: "Erosion", cat: "fx", anim: true, kw: "erosion erode dissolve burn fade dynamic parameter dissolution brûler",
        desc: "Preview of how your material will erode in Unreal. It does what the usual particle material does: opacity = saturate((mask − erosion) / softness), with the erosion going from Start to End over the animation, like a Dynamic Parameter driven by the particle's age in Niagara. Use it to judge the dissolve; for the texture you import into Unreal, plug the clean mask into the Output instead (Unreal does the erosion itself).",
        inputs: [{ n: "mask", t: "f", label: "Mask", def: 1 }], outputs: [{ n: "out", t: "f", label: "Eroded" }, { n: "edge", t: "f", label: "Edge" }],
        params: [
          S("mode", "Erosion", [["life", "Over the life"], ["manual", "Manual"]], "life", "Over the life: the erosion goes from Start to End across the animation (frame 1 = particle birth, last frame = death), like a Dynamic Parameter on a curve in Niagara. Manual: one fixed value, to check a single moment (you can animate it with the stopwatch)."),
          R("e0", "Start", 0, 1, 0.01, 0, "Erosion at the particle's birth. 0 = the full mask.", LIFE),
          R("e1", "End", 0, 1, 0.01, 1, "Erosion at the end of the life. 1 = everything is gone.", LIFE),
          R("curve", "Curve", 0.2, 5, 0.05, 1, "How the erosion moves over the life. 1 = steady. Above 1 = keeps the shape longer, then dissolves fast (typical for fire and smoke). Below 1 = starts eating it right away.", LIFE),
          R("amt", "Amount", 0, 1, 0.01, 0.4, "The erosion value (what the Dynamic Parameter would send). 0 = nothing eroded, 1 = all gone.", MAN),
          R("soft", "Softness", 0.005, 1, 0.005, 0.15, "Width of the dissolve edge. Small = sharp, stylized cut. 0.1 to 0.3 = soft, smoky fade."),
          R("edgeW", "Edge width", 0.005, 0.5, 0.005, 0.08, "Thickness of the Edge output: a thin band right where the mask is being eaten. Multiply it by a bright color for a burning rim."),
          C("inv", "Invert mask", false, "Erode the dark parts first instead of the bright ones.")
        ],
        code: c => {
          const A = vk(c, "e0", "e1", "soft", "edgeW"), B = `vec4(${c.p("mode")}, ${c.p("amt")}, ${c.p("curve")}, ${c.p("inv")})`, m = c.in("mask");
          return { out: `ero_out(${m}, ${A}, ${B})`, edge: `ero_edge(${m}, ${A}, ${B})` };
        } }
    };
  });
})();
