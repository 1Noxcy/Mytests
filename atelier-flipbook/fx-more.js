/* VFX All-in-One · fx-more.js (v104) — extension module (see mesh-core.js for the contract).
 * Owner: texture + mesh nodes.
 *   Math like Unreal's Material Editor: Fmod, Sine / Cosine (Period), If, Step, Floor / Ceil / Round / Truncate, Sqrt, Distance.
 *   UV: Arc Bend (straight strip -> curved swipe), Wrap Mode (Repeat / Mirror / Clamp / Border, like Unreal sampler address modes),
 *       Bump Offset (parallax, like Unreal's BumpOffset), Random Tile (per-tile rotation / flip / offset to break repetition).
 *   Mesh: UV Atlas per Piece (each debris chunk / merged piece gets its own cell of a random-atlas flipbook).
 * GLSL functions are prefixed um_ / uw_. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureGlsl || !AF.registerTextureNodes) return;

  AF.registerTextureGlsl(`
/* ---- fx-more.js ---- */
float um_fmod(float a, float b){ return abs(b)<1e-6 ? 0. : a-b*trunc(a/b); }
float um_round(float x, float m){ return m<0.5 ? floor(x) : (m<1.5 ? ceil(x) : (m<2.5 ? floor(x+0.5) : trunc(x))); }
float um_if(float a, float b, float gt, float eq, float lt, float th){ return abs(a-b)<=th ? eq : (a>b ? gt : lt); }
/* Arc Bend: A = start deg, sweep deg, radius, thickness ; B = center x, center y, clockwise, 0. Returns (u along, v across, mask, 0) */
vec4 uw_arc(vec2 uv, vec4 A, vec4 B){ vec2 q=uv-0.5-B.xy; float r=length(q), a=degrees(atan(q.y,q.x));
  float s=B.z>0.5 ? A.x-a : a-A.x; s=mod(s,360.); float sw=max(abs(A.y),1e-3); float u=s/sw;
  if(u>1.){ float back=(s-360.)/sw; if(abs(back)<u-1.) u=back; }   /* just before the start: negative u instead of a big one, so masks fade cleanly */
  float th=max(A.w,1e-4), v=(r-(A.z-0.5*th))/th;
  float m=step(0.,u)*step(u,1.)*step(0.,v)*step(v,1.); return vec4(u,v,m,0.); }
vec2 uw_wrap1(vec2 x, float m){ return m<0.5 ? vec2(fract(x.x),1.) : (m<1.5 ? vec2(1.-abs(mod(x.x,2.)-1.),1.) : (m<2.5 ? vec2(clamp(x.x,0.,1.),1.) : vec2(x.x, step(0.,x.x)*step(x.x,1.)))); }
vec3 uw_wrap(vec2 uv, float mu, float mv){ vec2 a=uw_wrap1(vec2(uv.x,0.),mu), b=uw_wrap1(vec2(uv.y,0.),mv); return vec3(a.x,b.x,a.y*b.y); }
/* Bump offset: A = ratio, reference, view angle deg, tilt deg */
vec2 uw_bump(vec2 uv, float h, vec4 A){ float a=radians(A.z); return uv+vec2(cos(a),sin(a))*(h-A.y)*A.x*tan(radians(clamp(A.w,0.,85.))); }
/* Random tile: A = tiles x, tiles y, rotation mode (0 none, 1 90° steps, 2 free), flip ; B = offset random, scale random, seed, 0 */
vec4 uw_tile(vec2 uv, vec4 A, vec4 B){ vec2 n=max(floor(A.xy+0.5),1.), p=uv*n, c=floor(p), f=fract(p); vec2 cid=mod(c,n);
  vec3 h3=hcell(vec3(cid,13.),B.z), g3=hcell(vec3(cid,14.),B.z); vec4 h=vec4(h3,g3.x); vec2 q=f-0.5; vec2 o=g3.yz;
  if(A.z>0.5&&A.z<1.5){ float k=floor(h.x*4.); q=rot2(k*1.5707963)*q; } else if(A.z>1.5) q=rot2(h.x*6.2831853)*q;
  if(A.w>0.5&&h.y>0.5) q.x=-q.x; q/=mix(1.,0.5+h.w,B.y); q+=(o-0.5)*B.x; return vec4(q+0.5, h.z, 0.); }
`);

  AF.registerTextureNodes(H => {
    const { R, S, C, UVIN } = H;
    const F = (n, label, def) => ({ n, t: "f", label, def });
    const OUT = [{ n: "out", t: "f", label: "" }];
    return {
      /* ---------------- Math (Unreal names) ---------------- */
      um_fmod: { title: "Fmod", cat: "math", kw: "fmod modulo mod remainder reste % repeat",
        desc: "The remainder of A ÷ B, like Unreal's Fmod: repeats a ramp every B. Keeps the sign of A (negative stays negative).",
        inputs: [F("a", "A", 0), F("b", "B", 1)], outputs: OUT, params: [], code: c => `um_fmod(${c.in("a")},${c.in("b")})` },
      um_sine: { title: "Sine / Cosine", cat: "math", kw: "sine sin cosine cos wave oscillate period sinus onde",
        desc: "Unreal's Sine and Cosine with a Period: one full wave each time the input grows by Period. Turn on 0 to 1 to get a value ready for a mask.",
        inputs: [F("x", "X", 0)], outputs: OUT,
        params: [S("fn", "Function", [["0", "Sine"], ["1", "Cosine"]], "0", "Sine starts at 0, Cosine starts at 1."),
          R("period", "Period", 0.01, 10, 0.01, 1, "How much the input must grow for one full wave. Unreal's default is 1."),
          C("unit", "0 to 1", false, "Remaps -1…1 to 0…1, so the result can feed a mask or the Output directly.")],
        code: c => { const w = `(${c.in("x")}*6.2831853/max(${c.p("period")},1e-4))`, v = `(${c.p("fn")}<0.5?sin(${w}):cos(${w}))`; return `(${c.p("unit")}>0.5?${v}*0.5+0.5:${v})`; } },
      um_if: { title: "If", cat: "math", kw: "if compare condition test branch greater less equal si comparer",
        desc: "Compares A and B like Unreal's If node and outputs one of three values: A > B, A = B (within Threshold) or A < B.",
        inputs: [F("a", "A", 0), F("b", "B", 0.5), F("gt", "A > B", 1), F("eq", "A = B", 1), F("lt", "A < B", 0)], outputs: OUT,
        params: [R("th", "Threshold", 0, 0.5, 0.0005, 0.0001, "How close A and B must be to count as equal.")],
        code: c => `um_if(${c.in("a")},${c.in("b")},${c.in("gt")},${c.in("eq")},${c.in("lt")},${c.p("th")})` },
      um_step: { title: "Step", cat: "math", kw: "step threshold hard cut binary seuil",
        desc: "1 where X is at least Y, else 0: a hard cut, like HLSL step(). Threshold (SmoothStep) gives the soft version.",
        inputs: [F("y", "Y", 0.5), F("x", "X", 0)], outputs: OUT, params: [], code: c => `step(${c.in("y")},${c.in("x")})` },
      um_round: { title: "Floor / Ceil / Round", cat: "math", kw: "floor ceil round truncate integer stairs steps arrondi entier",
        desc: "Whole numbers: Floor rounds down, Ceil up, Round to the nearest, Truncate toward 0. Multiply before and divide after to get stairs (Posterize does this in one node).",
        inputs: [F("x", "X", 0)], outputs: OUT,
        params: [S("m", "Mode", [["0", "Floor"], ["1", "Ceil"], ["2", "Round"], ["3", "Truncate"]], "0", "Which rounding.")],
        code: c => `um_round(${c.in("x")},${c.p("m")})` },
      um_sqrt: { title: "Square Root", cat: "math", kw: "sqrt square root racine",
        desc: "√X: widens a gradient's bright part (the opposite of Power 2).", inputs: [F("x", "X", 0)], outputs: OUT, params: [], code: c => `sqrt(max(${c.in("x")},0.))` },
      um_dist: { title: "Distance (to a point)", cat: "math", kw: "distance length radial point circle gradient longueur",
        desc: "The distance between the UVs and a point, like Unreal's Distance node: 0 on the point, growing outward. Divide by a radius and OneMinus it for a round gradient.",
        inputs: [UVIN], outputs: OUT,
        params: [R("px", "Point X", -0.5, 1.5, 0.005, 0.5, "The point, 0 = left, 1 = right."), R("py", "Point Y", -0.5, 1.5, 0.005, 0.5, "The point, 0 = bottom, 1 = top.")],
        code: c => `distance(${c.in("uv")},vec2(${c.p("px")},${c.p("py")}))` },

      /* ---------------- UV ---------------- */
      uv_arc: { title: "Arc Bend (UV)", cat: "coord", kw: "arc bend curve swipe slash crescent ring strip polar band courbe arc virgule",
        desc: "Bends the straight frame into an arc: U runs along the arc (0 at Start, 1 at the end of the Sweep), V across it (0 inside, 1 outside). Plug it into a Gradient, a Noise or a Path Stroke to curve them into a slash, a crescent or a ring segment. Mask = 1 inside the band.",
        inputs: [UVIN], outputs: [{ n: "uv", t: "v", label: "UV" }, { n: "mask", t: "f", label: "Mask" }],
        params: [R("start", "Start°", -360, 360, 1, 200, "Where the arc begins, in degrees. 0 = right, 90 = top (texture axes)."),
          R("sweep", "Sweep°", 1, 360, 1, 140, "How far the arc runs, in degrees. 360 = a full ring."),
          C("cw", "Clockwise", true, "On: the arc runs clockwise from Start, like a right-handed sword swing seen from the front."),
          R("rad", "Radius", 0.02, 0.8, 0.005, 0.32, "Distance from the center to the middle of the band."),
          R("th", "Thickness", 0.01, 1, 0.005, 0.22, "Width of the band. V goes 0 → 1 across it."),
          R("cx", "Center X", -0.5, 0.5, 0.005, 0, "Moves the center left / right."), R("cy", "Center Y", -0.5, 0.5, 0.005, 0, "Moves the center down / up.")],
        code: c => { const e = `uw_arc(${c.in("uv")}, vec4(${c.p("start")},${c.p("sweep")},${c.p("rad")},${c.p("th")}), vec4(${c.p("cx")},${c.p("cy")},${c.p("cw")},0.))`; return { uv: `(${e}).xy`, mask: `(${e}).z` }; } },
      uv_wrap: { title: "UV Wrap Mode", cat: "coord", kw: "wrap clamp mirror repeat border address mode tiling sampler bord miroir",
        desc: "What happens outside 0–1, per axis, like Unreal's sampler address modes: Wrap repeats, Mirror flips every other copy (no seams), Clamp stretches the edge, Border keeps the UVs and gives a Mask that is 0 outside.",
        inputs: [UVIN], outputs: [{ n: "uv", t: "v", label: "UV" }, { n: "mask", t: "f", label: "Mask" }],
        params: [S("mu", "Horizontal", [["0", "Wrap"], ["1", "Mirror"], ["2", "Clamp"], ["3", "Border"]], "1", "Mode along X."),
          S("mv", "Vertical", [["0", "Wrap"], ["1", "Mirror"], ["2", "Clamp"], ["3", "Border"]], "1", "Mode along Y.")],
        code: c => { const e = `uw_wrap(${c.in("uv")}, ${c.p("mu")}, ${c.p("mv")})`; return { uv: `(${e}).xy`, mask: `(${e}).z` }; } },
      uv_bump: { title: "Bump Offset (Parallax)", cat: "coord", kw: "bump offset parallax depth height fake 3d ice layers relief profondeur glace",
        desc: "Shifts the UVs by a height map, like Unreal's BumpOffset: high parts move toward the viewer, low parts away. Sample the same pattern again through these UVs to fake depth (ice layers, deep cracks, sci-fi panels).",
        inputs: [UVIN, F("h", "Height", 0.5)], outputs: [{ n: "out", t: "v", label: "UV" }],
        params: [R("ratio", "Height ratio", -0.2, 0.2, 0.001, 0.05, "How strong the depth is. Unreal's default is 0.05. Negative = sunken instead of raised."),
          R("ref", "Reference plane", 0, 1, 0.01, 0.5, "The height that does not move (0.5 by default, like Unreal)."),
          R("ang", "View direction°", -180, 180, 1, 90, "Where the camera looks from, in degrees. 90 = from above the frame."),
          R("tilt", "View tilt°", 0, 85, 1, 45, "How grazing the view is. 0 = straight on (no shift), 60+ = strong parallax.")],
        code: c => `uw_bump(${c.in("uv")}, ${c.in("h")}, vec4(${c.p("ratio")},${c.p("ref")},${c.p("ang")},${c.p("tilt")}))` },
      uv_tilerand: { title: "Random Tile (UV)", cat: "coord", kw: "random tile rotate flip offset break repetition bombing stochastic variation carreaux aléatoire",
        desc: "Splits the frame into tiles and gives each one a random rotation, flip, offset and size, to break visible repetition (texture bombing). UV is 0–1 inside each tile: plug a Shape, an Image or a pattern into it. Random = one value per tile.",
        inputs: [UVIN], outputs: [{ n: "uv", t: "v", label: "UV" }, { n: "id", t: "f", label: "Random" }],
        params: [R("nx", "Tiles X", 1, 32, 1, 4, "Number of tiles across."), R("ny", "Tiles Y", 1, 32, 1, 4, "Number of tiles down."),
          S("rot", "Rotation", [["0", "None"], ["1", "90° steps"], ["2", "Any angle"]], "1", "90° steps keep straight edges (stones, panels); Any angle suits round things."),
          C("flip", "Random flip", true, "Mirrors about half of the tiles."),
          R("off", "Offset random", 0, 1, 0.01, 0, "Slides the content of each tile by a random amount."),
          R("sc", "Size random", 0, 1, 0.01, 0, "Makes some tiles bigger, some smaller."),
          R("seed", "Seed", 0, 99, 1, 1, "Another random layout.")],
        code: c => { const e = `uw_tile(${c.in("uv")}, vec4(${c.p("nx")},${c.p("ny")},${c.p("rot")},${c.p("flip")}), vec4(${c.p("off")},${c.p("sc")},${c.p("seed")},0.))`; return { uv: `(${e}).xy`, id: `(${e}).z` }; } }
    };
  });

  /* ---------------- Mesh: UV Atlas per Piece ---------------- */
  if (AF.registerMeshNodes) AF.registerMeshNodes(H => {
    const { R, S, C } = H;
    const isMesh = m => m && m.positions && m.indices;
    /* pieces: mesh.parts when there are several, else connected parts of the triangles */
    function pieces(m) {
      const nv = m.positions.length / 3;
      if (m.parts && m.parts.length > 1) return m.parts.map(q => ({ v0: q.v0, nv: q.nv }));
      const par = new Int32Array(nv).map((_, i) => i), f = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      const I = m.indices; for (let i = 0; i < I.length; i += 3) { const a = f(I[i]), b = f(I[i + 1]), c = f(I[i + 2]); par[b] = a; par[f(c)] = a; }
      const map = new Map(), out = []; for (let v = 0; v < nv; v++) { const r = f(v); let k = map.get(r); if (k === undefined) { k = out.length; map.set(r, k); out.push({ list: [] }); } out[k].list.push(v); }
      return out;
    }
    const rnd = s => { s = Math.sin(s * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
    return {
      muvpiece: { title: "UV Atlas per Piece", cat: "muv", kw: "uv atlas per piece chunk debris random cell flipbook variation random atlas subuv morceau",
        desc: "Gives every piece of the mesh (each debris chunk, each mesh plugged into Merge) its own cell of an atlas: pair it with a Random-atlas flipbook from the Flipbook tab so every chunk shows another variant. Cells are counted like Unreal SubUV: 0 = top-left.",
        inputs: [{ n: "mesh", t: "m", label: "Mesh" }], outputs: [{ n: "out", t: "m", label: "Mesh" }],
        params: [S("ch", "Channel", [["0", "UV 0 (main)"], ["1", "UV 1 (second)"]], "0", "Which UV set is written. UV 1 = TexCoord[1] in Unreal."),
          R("cols", "Columns", 1, 16, 1, 2, "Number of cells across the atlas (Sub Image Size X)."), R("rows", "Rows", 1, 16, 1, 2, "Number of cells down the atlas (Sub Image Size Y)."),
          S("order", "Pick", [["rand", "Random"], ["seq", "In order"]], "rand", "Random: each piece gets a random cell. In order: piece 1 gets cell 0, piece 2 cell 1…"),
          C("fit", "Fit each piece", true, "Squeezes each piece's own UVs into its cell. Off: the 0–1 UVs are mapped into the cell as they are."),
          R("inset", "Inset", 0, 0.2, 0.002, 0.01, "Keeps a small margin inside each cell so mipmaps don't bleed from the neighbour."),
          R("seed", "Seed", 0, 99, 1, 1, "Another random pick.")],
        eval: c => {
          const m = c.in("mesh"); if (!isMesh(m)) throw new Error("Plug a mesh into the Mesh input.");
          const ch = c.p("ch") === "1" ? 1 : 0, nv = m.positions.length / 3;
          const src = ch === 1 && m.uv2 && m.uv2.length === nv * 2 ? m.uv2 : (m.uvs && m.uvs.length === nv * 2 ? m.uvs : new Float32Array(nv * 2));
          const out = new Float32Array(src.length), cols = Math.max(1, c.p("cols") | 0), rows = Math.max(1, c.p("rows") | 0), n = cols * rows, ins = Math.max(0, +c.p("inset") || 0);
          pieces(m).forEach((pc, k) => {
            const vs = pc.list || Array.from({ length: pc.nv }, (_, i) => pc.v0 + i);
            const cell = c.p("order") === "seq" ? k % n : Math.floor(rnd(k * 7.31 + (+c.p("seed") || 0) * 13.7) * n) % n;
            const cx = cell % cols, cy = Math.floor(cell / cols); let u0 = cx / cols, u1 = (cx + 1) / cols, v1 = 1 - cy / rows, v0 = 1 - (cy + 1) / rows;
            const du = (u1 - u0) * ins, dv = (v1 - v0) * ins; u0 += du; u1 -= du; v0 += dv; v1 -= dv;
            let a0 = 0, a1 = 1, b0 = 0, b1 = 1;
            if (c.p("fit") !== false) { a0 = b0 = Infinity; a1 = b1 = -Infinity; vs.forEach(v => { const u = src[v * 2], w = src[v * 2 + 1]; if (u < a0) a0 = u; if (u > a1) a1 = u; if (w < b0) b0 = w; if (w > b1) b1 = w; }); if (!(a1 > a0)) { a0 = 0; a1 = 1; } if (!(b1 > b0)) { b0 = 0; b1 = 1; } }
            vs.forEach(v => { out[v * 2] = u0 + (src[v * 2] - a0) / (a1 - a0) * (u1 - u0); out[v * 2 + 1] = v0 + (src[v * 2 + 1] - b0) / (b1 - b0) * (v1 - v0); });
          });
          return Object.assign({}, m, ch === 1 ? { uv2: out } : { uvs: out });
        } }
    };
  });

  /* ---------- examples ---------- */
  const TP = AF.texturePresets = AF.texturePresets || {};
  TP.arcSlash = () => ({ name: "Curved slash from a straight gradient (Arc Bend)", output: "image", cell: 1024, nodes: [
      { id: 1, type: "uv_arc", x: 0, y: 0, preview: true, p: { start: 210, sweep: 150, cw: true, rad: 0.3, th: 0.2, cx: 0, cy: -0.05 } },
      { id: 2, type: "split", x: 240, y: 0, preview: true, p: {} },
      { id: 3, type: "power", x: 460, y: -60, preview: true, p: { in_b: 1.6 } },
      { id: 4, type: "um_sine", x: 460, y: 120, preview: true, p: { fn: "0", period: 2, unit: false } },
      { id: 5, type: "mul", x: 680, y: 0, preview: true, p: {} },
      { id: 6, type: "mul", x: 880, y: 60, preview: true, p: {} },
      { id: 7, type: "output", x: 1100, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: [[0, "#000000"], [0.5, "#3a7bff"], [1, "#eaf6ff"]] } }],
    links: [{ from: 1, fo: "uv", to: 2, ti: "uv" }, { from: 2, fo: "x", to: 3, ti: "a" }, { from: 2, fo: "y", to: 4, ti: "x" }, { from: 3, fo: "out", to: 5, ti: "a" }, { from: 4, fo: "out", to: 5, ti: "b" },
      { from: 5, fo: "out", to: 6, ti: "a" }, { from: 1, fo: "mask", to: 6, ti: "b" }, { from: 6, fo: "out", to: 7, ti: "value" }] });
})();

/* ---- v105: practical examples for the v104 nodes (asked by Julien: every new node gets an example that shows what it is for) ---- */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  const TP = AF.texturePresets = AF.texturePresets || {}, FP = AF.flipbookPresets = AF.flipbookPresets || {}, MP = AF.meshPresets = AF.meshPresets || {};
  const N = (id, type, x, y, p) => ({ id, type, x, y, preview: true, p: p || {} });
  const L = (from, fo, to, ti) => ({ from, fo, to, ti });
  const OUT = (ramp, mode, extra) => Object.assign({ lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: mode || "black", ramp: ramp || [[0, "#000000"], [1, "#ffffff"]] }, extra || {});

  /* Fmod + Step + Ceil: a UI energy bar cut into segments, each segment one step brighter */
  TP.segBar = () => ({ name: "Segmented energy bar (Fmod + Step + Ceil)", output: "image", cell: 512, nodes: [
      N(1, "uv", 0, 120), N(2, "split", 200, 120),
      N(3, "mul", 400, 40, { in_b: 8 }),
      N(4, "um_fmod", 600, -40, { in_b: 1 }), N(5, "um_step", 800, -40, { in_y: 0.1 }),
      N(6, "um_round", 600, 160, { m: "1" }), N(7, "div", 800, 160, { in_b: 8 }),
      N(8, "mul", 1000, 60),
      N(9, "output", 1220, 60, OUT([[0, "#000000"], [0.01, "#ff2d3c"], [0.5, "#ffd23a"], [1, "#5cff7a"]], "black"))],
    links: [L(1, "out", 2, "uv"), L(2, "x", 3, "a"), L(3, "out", 4, "a"), L(4, "out", 5, "x"), L(3, "out", 6, "x"), L(6, "out", 7, "a"), L(5, "out", 8, "a"), L(7, "out", 8, "b"), L(8, "out", 9, "value")] });

  /* Distance + Sine (+ Square Root): rings that run outward, looping */
  FP.pulseRings = () => ({ name: "Pulsing rings 4×4 (Distance + Sine, loop)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 16, quality: 2, nodes: [
      N(1, "um_dist", 0, 0, { px: 0.5, py: 0.5 }), N(2, "time", 0, 240),
      N(3, "sub", 220, 60), N(4, "um_sine", 440, 60, { fn: "0", period: 0.125, unit: true }), N(5, "power", 660, 60, { in_b: 4 }),
      N(6, "mul", 220, 300, { in_b: 2.1 }), N(7, "oneminus", 440, 300), N(8, "saturate", 660, 300), N(9, "um_sqrt", 860, 300),
      N(10, "mul", 1060, 140),
      N(11, "output", 1280, 140, OUT([[0, "#000000"], [0.45, "#1d6bff"], [1, "#e8f6ff"]], "black"))],
    links: [L(1, "out", 3, "a"), L(2, "out", 3, "b"), L(3, "out", 4, "x"), L(4, "out", 5, "a"), L(1, "out", 6, "a"), L(6, "out", 7, "x"), L(7, "out", 8, "x"), L(8, "out", 9, "x"), L(5, "out", 10, "a"), L(9, "out", 10, "b"), L(10, "out", 11, "value")] });

  /* If: cel-shaded (toon) cloud, two flat tones instead of a gradient */
  TP.toonCloud = () => ({ name: "Toon cloud in two tones (If)", output: "image", cell: 512, nodes: [
      N(1, "noise", 0, 0, { kind: "fbm", freq: 3, oct: 4, evolve: 0, seed: 7 }),
      N(2, "shape", 0, 260, { shape: "circle", size: 0.34, soft: 0.25 }),
      N(3, "mul", 220, 120), N(4, "um_if", 440, 120, { in_b: 0.22, in_gt: 1, in_eq: 1, in_lt: 0 }),
      N(5, "um_if", 440, 360, { in_b: 0.08, in_gt: 0.55, in_eq: 0.55, in_lt: 0 }), N(6, "max", 660, 200),
      N(7, "output", 880, 200, OUT([[0, "#000000"], [0.5, "#7d8fc4"], [1, "#ffffff"]], "gray"))],
    links: [L(1, "out", 3, "a"), L(2, "out", 3, "b"), L(3, "out", 4, "a"), L(3, "out", 5, "a"), L(4, "out", 6, "a"), L(5, "out", 6, "b"), L(6, "out", 7, "value")] });

  /* UV Wrap Mode = Mirror: one motif becomes a symmetric ornament */
  TP.mirrorOrnament = () => ({ name: "Mirrored ornament from one motif (UV Wrap Mode)", output: "image", cell: 1024, nodes: [
      N(1, "uv", 0, 0), N(2, "transform", 200, 0, { scale: 0.5 }), N(3, "uv_wrap", 420, 0, { mu: "1", mv: "1" }),
      N(4, "ms_shape", 640, 0, { kind: "spiral", size: 0.36, thick: 0.05, turns: 2, offX: 0.12, offY: 0.1 }),
      N(5, "st_glow", 860, 0, { thr: 0.3, radius: 10, amt: 1.2 }),
      N(6, "output", 1080, 0, OUT([[0, "#000000"], [0.5, "#d6b370"], [1, "#fff6dc"]], "black"))],
    links: [L(1, "out", 2, "uv"), L(2, "out", 3, "uv"), L(3, "uv", 4, "uv"), L(4, "out", 5, "x"), L(5, "out", 6, "value")] });

  /* Bump Offset: cracks deep under the ice surface move against the surface cracks (fake depth, like a parallax material) */
  TP.iceDepth = () => ({ name: "Ice with deep cracks (Bump Offset)", output: "image", cell: 1024, seam: "wrap", nodes: [
      N(1, "uv", 0, 160), N(2, "noise", 220, 320, { kind: "fbm", freq: 3, oct: 3, evolve: 0, seed: 5 }),
      N(3, "uv_bump", 440, 200, { ratio: -0.12, ref: 0.5, ang: 90, tilt: 55 }),
      N(4, "ax_cells", 660, 200, { kind: "crack", freq: 3, thick: 0.03, soft: 0.04, seed: 8 }), N(5, "mul", 880, 200, { in_b: 0.45 }),
      N(6, "ax_cells", 660, -40, { kind: "crack", freq: 5, thick: 0.01, soft: 0.004, seed: 3 }),
      N(7, "max", 1100, 80),
      N(8, "output", 1320, 80, OUT([[0, "#06213a"], [0.45, "#3d8fc9"], [1, "#f2fbff"]], "black"))],
    links: [L(1, "out", 2, "uv"), L(1, "out", 3, "uv"), L(2, "out", 3, "h"), L(3, "out", 4, "uv"), L(4, "out", 5, "a"), L(1, "out", 6, "uv"), L(6, "out", 7, "a"), L(5, "out", 7, "b"), L(7, "out", 8, "value")] });

  /* Random Tile: a leaf pattern where every tile turns, flips and shifts, so the repetition is gone */
  TP.randomLeaves = () => ({ name: "Leaf pattern without repetition (Random Tile)", output: "image", cell: 1024, seam: "wrap", nodes: [
      N(1, "uv", 0, 0), N(2, "uv_tilerand", 220, 0, { nx: 5, ny: 5, rot: "2", flip: true, off: 0.25, sc: 0.3, seed: 4 }),
      N(3, "shape", 460, -40, { shape: "drop", size: 0.3, soft: 0.01, tip: 2.4 }),
      N(4, "lerp", 460, 220, { in_a: 0.35, in_b: 1 }), N(5, "mul", 680, 60),
      N(6, "output", 900, 60, OUT([[0, "#0b1a08"], [0.5, "#3f8a2c"], [1, "#d8f27a"]], "color"))],
    links: [L(1, "out", 2, "uv"), L(2, "uv", 3, "uv"), L(2, "id", 4, "alpha"), L(3, "out", 5, "a"), L(4, "out", 5, "b"), L(5, "out", 6, "value")] });

  /* Splash, with its groups of settings: wobbly jets, long orbs, streaky droplets (ink) */
  TP.inkSplat = () => ({ name: "Ink splat: wobbly jets and long orbs (Splash)", output: "image", cell: 1024, nodes: [
      N(1, "sp_splash", 0, 0, { size: 0.13, wobble: 0.45, wdet: 1.6, spread: 1.1, soft: 0.05, seed: 12, spikes: 20, slen: 1.1, swid: 0.6, stip: 0.2, svar: 1, swob: 0.55,
        tips: 0.9, tw: 0.8, tl: 1.8, tgap: 1, twob: 0.35, drops: 44, dsize: 0.9, dvar: 1, dlen: 2, dwob: 0.5 }),
      N(2, "output", 300, 0, OUT([[0, "#000000"], [1, "#ffffff"]], "gray"))],
    links: [L(1, "out", 2, "value")] });

  /* Flipbook versions (v105): the same nodes, animated */
  FP.inkBurst = () => ({ name: "Ink burst 4×4 (Splash groups, one-shot)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 16, quality: 2, nodes: [
      N(1, "sp_splash", 0, 0, { size: 0.12, wobble: 0.45, wdet: 1.6, spread: 1.1, soft: 0.06, seed: 21, spikes: 18, slen: 1, swid: 0.6, stip: 0.2, svar: 1, swob: 0.5,
        tips: 0.85, tw: 0.8, tl: 1.6, tgap: 0.9, twob: 0.3, drops: 40, dsize: 0.9, dvar: 1, dlen: 1.8, dwob: 0.5, grow: "life", gtime: 0.35 }),
      N(2, "output", 300, 0, OUT([[0, "#000000"], [0.5, "#1b1030"], [1, "#4a2a7a"]], "gray"))],
    links: [L(1, "out", 2, "value")] });
  FP.chargeBar = () => ({ name: "Charge bar filling up 4×4 (Fmod + Step, UI)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 16, quality: 2, nodes: [
      N(1, "uv", 0, 120), N(2, "split", 200, 120), N(3, "mul", 400, 40, { in_b: 8 }),
      N(4, "um_fmod", 600, -40, { in_b: 1 }), N(5, "um_step", 800, -40, { in_y: 0.1 }),
      N(6, "um_round", 600, 160, { m: "1" }), N(7, "div", 800, 160, { in_b: 8 }),
      N(8, "time", 600, 320), N(9, "um_step", 800, 320),
      N(10, "mul", 1000, 0), N(11, "mul", 1200, 120),
      N(12, "output", 1420, 120, OUT([[0, "#000000"], [0.01, "#ff2d3c"], [0.5, "#ffd23a"], [1, "#5cff7a"]], "black"))],
    links: [L(1, "out", 2, "uv"), L(2, "x", 3, "a"), L(3, "out", 4, "a"), L(4, "out", 5, "x"), L(3, "out", 6, "x"), L(6, "out", 7, "a"),
      L(2, "x", 9, "y"), L(8, "out", 9, "x"), L(5, "out", 10, "a"), L(7, "out", 10, "b"), L(10, "out", 11, "a"), L(9, "out", 11, "b"), L(11, "out", 12, "value")] });
  FP.toonSmoke = () => ({ name: "Toon smoke puff 4×4 (If, two tones)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 16, quality: 2, nodes: [
      N(1, "vg_smoke", 0, 120, { seed: 5 }),
      N(2, "um_if", 260, 0, { in_b: 0.4, in_gt: 1, in_eq: 1, in_lt: 0 }), N(3, "um_if", 260, 260, { in_b: 0.12, in_gt: 0.5, in_eq: 0.5, in_lt: 0 }),
      N(4, "max", 500, 120),
      N(5, "output", 720, 120, OUT([[0, "#000000"], [0.5, "#8a8fa8"], [1, "#f4f1ea"]], "gray"))],
    links: [L(1, "out", 2, "a"), L(1, "out", 3, "a"), L(2, "out", 4, "a"), L(3, "out", 4, "b"), L(4, "out", 5, "value")] });
  FP.leafAtlas = () => ({ name: "Leaf patterns atlas 2×2 (Random atlas, Random Tile)", cols: 2, rows: 2, cell: 256, mode: "loop", vary: true, stillT: 0, varyMoment: 0, fps: 8, quality: 2, nodes: [
      N(1, "uv", 0, 0), N(2, "uv_tilerand", 220, 0, { nx: 3, ny: 3, rot: "2", flip: true, off: 0.25, sc: 0.3, seed: 4 }),
      N(3, "shape", 460, -40, { shape: "drop", size: 0.3, soft: 0.01, tip: 2.4 }),
      N(4, "lerp", 460, 220, { in_a: 0.35, in_b: 1 }), N(5, "mul", 680, 60),
      N(6, "output", 900, 60, OUT([[0, "#0b1a08"], [0.5, "#3f8a2c"], [1, "#d8f27a"]], "color"))],
    links: [L(1, "out", 2, "uv"), L(2, "uv", 3, "uv"), L(2, "id", 4, "alpha"), L(3, "out", 5, "a"), L(4, "out", 5, "b"), L(5, "out", 6, "value")] });

  /* UV Atlas per Piece: each debris chunk shows another cell of a 2×2 texture atlas (moss, cracks, snow…) */
  MP.debrisAtlas = () => ({ name: "Debris, a random atlas cell per chunk (UV Atlas per Piece)", nodes: [
      { id: 1, type: "mdebris", x: 0, y: 40, p: { layout: "pile", style: "stone", count: 10, size: 24, seed: 3 } },
      { id: 2, type: "muvpiece", x: 300, y: 40, p: { ch: "0", cols: 2, rows: 2, order: "rand", fit: true, inset: 0.01, seed: 2 } },
      { id: 3, type: "meshout", x: 580, y: 40, p: {} }],
    links: [{ from: 1, fo: "out", to: 2, ti: "mesh" }, { from: 2, fo: "out", to: 3, ti: "mesh" }] });
})();
