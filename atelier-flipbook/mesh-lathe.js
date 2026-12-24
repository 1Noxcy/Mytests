/* VFX All-in-One · mesh-lathe.js — extension module (see mesh-core.js for the contract). v127.
 * Revolve (Lathe): spins a profile curve around Z (up). Few sides + flat shading = gems, arrow heads, blades; many sides = bowls, waves, vases.
 * The profile is read in the plane "distance to the Z axis / height", so any curve of the graph works; the Side plane of Curve (editable) shows it as it is.
 * Computed in the internal Y-up space of mesh-geo.js (X forward = +z, Z up = +y). */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerMeshNodes) return;
  AF.registerMeshNodes(H => {
    const { R, S } = H, num = (v, d) => (v === undefined || v === null || v === "" || isNaN(+v)) ? d : +v;
    return {
      mrevolve: { title: "Revolve (Lathe)", cat: "mcurve", kw: "revolve lathe spin profile turn gem crystal diamond arrow head blade sword bottle vase bowl wave cone facet low poly tour révolution cristal",
        desc: "Spins a profile curve around Z (up) to make a solid of revolution. Draw the profile with Curve (editable), plane Side: right = away from the axis, up = height. 4 to 8 sides with Flat shading give a cut gem, an arrow head or a blade (flatten it with Transform). UVs: U around, V along the profile (0 at the bottom).",
        inputs: [{ n: "curve", t: "c", label: "Profile" }], outputs: [{ n: "out", t: "m", label: "Mesh" }],
        params: [R("sides", "Sides", 3, 128, 1, 32, "Divisions around the axis. 4 = a blade or an arrow head, 6 = a crystal, 32 and more = round."),
          S("shade", "Shading", [["smooth", "Smooth"], ["flat", "Flat (faceted)"]], "smooth", "Flat shows every facet sharply: crystal, cut metal, low poly. In Unreal, keep Recompute Normals off on the imported mesh."),
          R("sweep", "Angle sweep", 1, 360, 1, 360, "How much of the turn is built, in degrees, centred on +X (forward)."),
          R("turn", "Start angle", -180, 180, 1, 0, "Turns the sides around the axis: 45 with 4 sides puts the faces, not the edges, on the axes.")],
        eval: c => {
          const cv = c.in("curve"); if (!cv || !Array.isArray(cv.points) || cv.points.length < 2) throw new Error("Plug a curve into the Profile input.");
          let pr = cv.points.map(p => [Math.hypot(p[0], p[2]), p[1]]); if (cv.closed) pr.push(pr[0].slice());
          pr = pr.filter((p, i) => !i || Math.hypot(p[0] - pr[i - 1][0], p[1] - pr[i - 1][1]) > 1e-5); if (pr.length < 2) throw new Error("The profile is a single point: move its points apart.");
          if (pr[pr.length - 1][1] < pr[0][1]) pr.reverse();   // from the bottom to the top: the faces look outside
          pr.forEach(p => { if (p[0] < 1e-3) p[0] = 0; });
          const N = Math.max(3, Math.min(128, Math.round(num(c.p("sides"), 32)))), sw = Math.max(1, Math.min(360, num(c.p("sweep"), 360))) * Math.PI / 180, t0 = num(c.p("turn"), 0) * Math.PI / 180, flat = c.p("shade") === "flat", M = pr.length - 1;
          const len = [0]; for (let j = 1; j <= M; j++) len.push(len[j - 1] + Math.hypot(pr[j][0] - pr[j - 1][0], pr[j][1] - pr[j - 1][1]));
          const pt = (i, j) => { const a = t0 - sw / 2 + sw * i / N; return [pr[j][0] * Math.sin(a), pr[j][1], pr[j][0] * Math.cos(a)]; };
          const P = [], Q = [], U = [], I = [], put = (p, n, u, v) => { P.push(p[0], p[1], p[2]); Q.push(n[0], n[1], n[2]); U.push(u, v); return P.length / 3 - 1; };
          if (flat) for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {   // one flat face per side and per segment, with its own vertices
            const a = pt(i, j), b = pt(i + 1, j), d = pt(i, j + 1), e = pt(i + 1, j + 1), x = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], y = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
            let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map(q => q / l);
            const v0 = len[j] / len[M], v1 = len[j + 1] / len[M], A = put(a, n, i / N, v0), B = put(b, n, (i + 1) / N, v0), E = put(e, n, (i + 1) / N, v1), D = put(d, n, i / N, v1);
            if (pr[j][0] > 0) I.push(A, B, E); if (pr[j + 1][0] > 0) I.push(A, E, D);
          } else {
            const nr = pr.map((p, j) => { const a = pr[Math.max(0, j - 1)], b = pr[Math.min(M, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
            for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = t0 - sw / 2 + sw * i / N; put(pt(i, j), [nr[j][0] * Math.sin(a), nr[j][1], nr[j][0] * Math.cos(a)], i / N, len[j] / len[M]); }
            for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1; if (pr[j][0] > 0) I.push(a, b, e); if (pr[j + 1][0] > 0) I.push(a, e, d); }
          }
          return { positions: new Float32Array(P), normals: new Float32Array(Q), uvs: new Float32Array(U), indices: new Uint32Array(I) };
        } }
    };
  });
  if (AF.nodeGuide) AF.nodeGuide.mrevolve = "Spins a profile you draw around Z: an arrow head, a sword blade or a cut crystal with 4 to 6 flat sides, a bowl or a wave with many smooth sides. Flatten it with Transform to get a blade.";
})();
