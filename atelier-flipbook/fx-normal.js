/* VFX All-in-One · fx-normal.js (v113) — normal maps inside the graph: Height to Normal and Normal Blend.
 * A normal is carried as a color, DirectX like Unreal (Y−): flat = 0.5, 0.5, 1. Plug the result into Packed RGBA of an Output in Normal map mode:
 * the Output only turns the green channel for OpenGL when asked. GLSL functions are prefixed nm_. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureNodes || !AF.registerTextureGlsl) return;
  AF.registerTextureGlsl(`
/* ---- fx-normal.js ---- */
vec3 nm_un(vec4 c, float k){ vec3 n=c.rgb*2.-1.; n.xy*=k; n.z=max(n.z,1e-3); return normalize(n); }
/* mode: 0 reoriented (RNM), 1 whiteout, 2 UDN, 3 linear */
vec4 nm_blend(vec4 a, vec4 b, float mode, float ka, float kb){ vec3 A=nm_un(a,ka), B=nm_un(b,kb), n;
  if(mode<0.5){ vec3 t=A+vec3(0.,0.,1.), u=B*vec3(-1.,-1.,1.); n=t*dot(t,u)/t.z-u; }
  else if(mode<1.5) n=vec3(A.xy+B.xy,A.z*B.z); else if(mode<2.5) n=vec3(A.xy+B.xy,A.z); else n=A+B;
  n.z=max(n.z,1e-3); return vec4(normalize(n)*0.5+0.5,1.); }
`);
  AF.colorNodeTypes = Object.assign(AF.colorNodeTypes || {}, { nm_from: 1, nm_blend: 1 });
  AF.normalNodeTypes = { nm_from: 1, nm_blend: 1 };
  AF.registerTextureNodes(H => {
    const { R, S, C, FX_TILE } = H, FLAT = "vec4(0.5,0.5,1.,1.)", nin = (c, n) => { const e = c.in(n); return e === "0." ? FLAT : e; };
    return {
      nm_from: { title: "Height to Normal", cat: "fx", kw: "height to normal map normalfromheight bump relief sobel detail normale hauteur",
        desc: "Turns a height (white = high) into a normal map inside the graph, like Unreal's NormalFromHeightmap. Make one for the big shapes and one for the small details, mix them with Normal Blend, then plug the result into Packed RGBA on the Output: it switches to Normal map by itself.",
        inputs: [{ n: "x", t: "f", label: "Height" }], outputs: [{ n: "out", t: "c4", label: "Normal" }, { n: "slope", t: "f", label: "Slope" }],
        params: [R("str", "Strength", 0, 64, 0.1, 8, "How strong the relief looks. 0 = flat.", { softMax: 24 }), R("blur", "Soften", 0, 32, 0.25, 0, "Blurs the height first, in pixels of a 512 px frame: keeps the big shapes and drops the grain.", { softMax: 12 }),
          C("inv", "Invert the height", false, "White becomes the bottom: cracks and scratches instead of ridges."), FX_TILE],
        fx: c => { const A = c.input("x"), t = c.p("tile");
          const H1 = c.stage([A], `outC = fxGauss(${c.tx(A)}, vUv, vec2(1.,0.), ${c.p("blur")}, 1., ${t});`), H2 = c.stage([H1], `outC = fxGauss(${c.tx(H1)}, vUv, vec2(0.,1.), ${c.p("blur")}, 1., ${t});`);
          const N = c.stage([H2], `vec3 n=fxNormal(${c.tx(H2)}, vUv, vec4(0.,1.,1.,0.), ${c.p("str")}, ${t}); if(${c.p("inv")}>0.5) n.xy=-n.xy; n.y=-n.y; outC=vec4(n*0.5+0.5, 1.);`);
          const o = `texture(${c.tx(N)}, vUv)`; return c.out([N], { out: `vec4(${o}.rgb,1.)`, slope: `clamp(1.-(${o}.b*2.-1.),0.,1.)` }); } },
      nm_blend: { title: "Normal Blend", cat: "blend", kw: "normal blend combine detail reoriented rnm whiteout udn blendangle corrected normals mix normale mélange",
        desc: "Adds the details of one normal map on top of another, like Unreal's BlendAngleCorrectedNormals. Never mix normals with a Lerp or an Add: they get flat. Mask shows the detail only where it is white.",
        inputs: [{ n: "a", t: "c4", label: "Base" }, { n: "b", t: "c4", label: "Detail" }, { n: "m", t: "f", label: "Mask", def: 1 }], outputs: [{ n: "out", t: "c4", label: "Normal" }],
        params: [S("mode", "Method", [["0", "Reoriented (best)"], ["1", "Whiteout"], ["2", "UDN (cheap)"], ["3", "Linear (flattens)"]], "0", "Reoriented bends the detail along the base, it is what Unreal's BlendAngleCorrectedNormals does. Whiteout and UDN are cheaper versions. Linear is there to compare."),
          R("ka", "Base strength", 0, 4, 0.01, 1, "Strength of the base normal.", { softMax: 2 }), R("kb", "Detail strength", 0, 4, 0.01, 1, "Strength of the detail normal.", { softMax: 2 })],
        code: c => `nm_blend(${nin(c, "a")}, ${nin(c, "b")}, ${c.p("mode")}, ${c.p("ka")}, ${c.p("kb")}*clamp(${c.in("m")},0.,1.))` }
    };
  });
})();
