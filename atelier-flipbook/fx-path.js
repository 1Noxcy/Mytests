/* VFX All-in-One · fx-path.js (v104) — extension module (see mesh-core.js for the contract).
 * Owner: texture nodes.
 *   sk_path  "Path Stroke": vector strokes drawn point by point (smooth or sharp corners, several strokes, closed shapes,
 *            mirror, width per point, tapers, glow, draw-on / erase / travelling dash over the animation).
 *            Made for glyphs and ability line art (arrow, gothic frame, runes) like the ones painted by hand in Krita.
 *   sk_outline "Outline (Stroke)": turns any mask into its contour line (outside, inside or centered), with a glow.
 * Points are stored as hidden range params (x0..x15, y0..y15, w0..w15, f0..f15, np) so editing never recompiles the shader.
 * Point flags f: +1 sharp corner, +2 the stroke ends here (the next point starts a new one), +4 close this stroke. */
(function () {
  "use strict";
  const AF = window.AF = window.AF || {};
  if (!AF.registerTextureGlsl || !AF.registerTextureNodes) return;
  const NP = 16, SUB = 12;

  AF.registerTextureGlsl(`
/* ---- fx-path.js ---- */
#define PK_N ${NP}
#define PK_SUB ${SUB}
#define PK_LSUB 6
float pk_fl(float f, float b){ return mod(floor(f/b+1e-3),2.); }
vec2 pk_h(vec2 p0, vec2 p1, vec2 m0, vec2 m1, float t){ float t2=t*t, t3=t2*t; return (2.*t3-3.*t2+1.)*p0+(t3-2.*t2+t)*m0+(-2.*t3+3.*t2)*p1+(t3-t2)*m1; }
/* distance from uv to the part [a,b] (in path length units) of the segment q->p that spans [g0,g1]; 1e3 when outside */
vec2 pk_clip(vec2 uv, vec2 q, vec2 p, float g0, float g1, float a, float b, float wq, float wp){
  float lo=max(g0,a), hi=min(g1,b); if(hi<=lo) return vec2(1e3,0.);
  float L=max(g1-g0,1e-6), t0=(lo-g0)/L, t1=(hi-g0)/L; vec2 A=mix(q,p,t0), B=mix(q,p,t1), d=B-A;
  float h=clamp(dot(uv-A,d)/max(dot(d,d),1e-12),0.,1.); float t=mix(t0,t1,h);
  return vec2(length(uv-A-d*h)-0.5*mix(wq,wp,t), g0+(g1-g0)*t); }
float pk_tp(float s, vec4 B, bool cl){ if(cl) return 1.; return (B.x>1e-4?smoothstep(0.,B.x,s):1.)*(B.y>1e-4?smoothstep(0.,B.y,1.-s):1.); }
/* returns (stroke signed distance, global along 0..1, inside a closed stroke 0/1, 0). A = n, width, tension, softness ; B = taper start, taper end, mode, draw ; C = dash, speed, 0, 0 */
vec4 pk_eval(vec2 uv, vec3 P[PK_N], float F[PK_N], vec4 A, vec4 B, vec4 C){
  int n=int(clamp(A.x,2.,float(PK_N))+0.5); int st[PK_N]; int en[PK_N]; float SL[PK_N]; float SS[PK_N]; float LC[PK_N]; float LS[PK_N];
  int s0=0; for(int i=0;i<PK_N;i++){ st[i]=0; en[i]=0; SL[i]=0.; SS[i]=0.; LC[i]=0.; LS[i]=0.; if(i>=n) continue; st[i]=s0; if(pk_fl(F[i],2.)>0.5||i==n-1) s0=i+1; }
  int e0=n-1; for(int i=PK_N-1;i>=0;i--){ if(i>=n) continue; if(pk_fl(F[i],2.)>0.5) e0=i; en[i]=e0; }
  vec2 M[PK_N];
  for(int i=0;i<PK_N;i++){ M[i]=vec2(0.); if(i>=n) continue; if(pk_fl(F[i],1.)>0.5) continue;
    bool cl=pk_fl(F[en[i]],4.)>0.5; int a=i==st[i]?(cl?en[i]:i):i-1; int b=i==en[i]?(cl?st[i]:i):i+1; M[i]=(P[b].xy-P[a].xy)*0.5*A.z; }
  /* pass 1: lengths (global running length LC at each segment start, subpath running length LS, subpath total SS) */
  float tot=0., sub=0.;
  for(int i=0;i<PK_N;i++){ if(i>=n) break; if(i==st[i]) sub=0.;
    bool cl=pk_fl(F[en[i]],4.)>0.5; int j=i==en[i]?(cl?st[i]:-1):i+1; LC[i]=tot; LS[i]=sub;
    if(j>=0){ vec2 q=P[i].xy; float l=0.; for(int k=1;k<=PK_LSUB;k++){ vec2 p=pk_h(P[i].xy,P[j].xy,M[i],M[j],float(k)/float(PK_LSUB)); l+=length(p-q); q=p; } SL[i]=l; tot+=l; sub+=l; }   /* lengths: 6 chords are plenty for "along" */
    if(i==en[i]) for(int k=0;k<PK_N;k++){ if(k>=n) break; if(st[k]==st[i]) SS[k]=sub; } }
  tot=max(tot,1e-6);
  /* drawn window [wa, wb] on the global length, mode 0 static (Draw), 1 draw on, 2 draw then erase, 3 travelling dash (loops) */
  float u=clamp(uT*max(C.y,0.),0.,1.), wa=0., wb=B.w*tot; float mode=B.z; bool wrap=false;
  if(mode>0.5&&mode<1.5){ wb=u*tot; }
  else if(mode>1.5&&mode<2.5){ float k=uT*2.; wb=min(k,1.)*tot; wa=max(k-1.,0.)*tot; }
  else if(mode>2.5){ float c=fract(uT*max(floor(C.y+0.5),1.)); wa=(c-C.x*0.5)*tot; wb=(c+C.x*0.5)*tot; wrap=true; }
  float best=1e3, al=0., inside=0.;
  for(int i=0;i<PK_N;i++){ if(i>=n) break;
    bool cl=pk_fl(F[en[i]],4.)>0.5; int j=i==en[i]?(cl?st[i]:-1):i+1; if(j<0) continue;
    vec2 q=P[i].xy; float sl=SL[i], ss=max(SS[i],1e-6);
    /* v105: skip the segment when its Bezier hull is farther than the best distance so far (the curve stays inside its hull).
       A closed stroke also counts crossings for the fill: only a segment whose hull spans uv.y on the right of uv can cross. */
    { vec2 b1=P[i].xy+M[i]/3., b2=P[j].xy-M[j]/3., lo=min(min(P[i].xy,P[j].xy),min(b1,b2)), hi=max(max(P[i].xy,P[j].xy),max(b1,b2));
      vec2 dd=max(max(lo-uv,uv-hi),0.); bool far=length(dd)-A.y*4.>best;
      if(far && (!cl || uv.y<lo.y || uv.y>hi.y || uv.x>hi.x)) continue; }
    for(int k=1;k<=PK_SUB;k++){ float t=float(k)/float(PK_SUB), t0=float(k-1)/float(PK_SUB); vec2 p=pk_h(P[i].xy,P[j].xy,M[i],M[j],t);
      if(cl && (q.y>uv.y)!=(p.y>uv.y) && uv.x<q.x+(uv.y-q.y)*(p.x-q.x)/(p.y-q.y)) inside=1.-inside;
      float g0=LC[i]+sl*t0, g1=LC[i]+sl*t, s0=(LS[i]+sl*t0)/ss, s1=(LS[i]+sl*t)/ss;   /* along: by parameter inside a segment (no length per piece) */
      float w0=A.y*mix(P[i].z,P[j].z,smoothstep(0.,1.,t0))*pk_tp(s0,B,cl), w1=A.y*mix(P[i].z,P[j].z,smoothstep(0.,1.,t))*pk_tp(s1,B,cl);
      vec2 r=pk_clip(uv,q,p,g0,g1,wa,wb,w0,w1);
      if(wrap){ vec2 r2=pk_clip(uv,q,p,g0,g1,wa+tot,wb+tot,w0,w1); if(r2.x<r.x) r=r2; r2=pk_clip(uv,q,p,g0,g1,wa-tot,wb-tot,w0,w1); if(r2.x<r.x) r=r2; }
      if(r.x<best){ best=r.x; al=r.y/tot; }
      q=p; } }
  return vec4(best, al, inside, 0.); }
vec4 sk_path(vec2 uv, vec3 P[PK_N], float F[PK_N], vec4 A, vec4 B, vec4 C, vec4 D){
  vec4 r=pk_eval(uv,P,F,A,B,C);
  if(D.x>0.5){ vec4 m=pk_eval(vec2(1.-uv.x,uv.y),P,F,A,B,C); if(m.x<r.x){ r.x=m.x; r.y=m.y; } r.z=max(r.z,m.z); }
  float aa=max(fwidth(r.x),1e-4), soft=A.w;
  float core=1.-smoothstep(-aa,aa+soft,r.x), glow=D.z*exp(-max(r.x,0.)/max(D.y,1e-4))*(r.x<1e2?1.:0.);
  float fill=r.z*D.w; float v=clamp(max(max(core,glow),fill),0.,1.);
  return vec4(v, r.x<1e2?r.y:0., r.z, core); }
/* Outline from the jump-flood seeds: A = width (px of 512), side (0 outside, 1 inside, 2 centered), softness px, glow px ; B = glow amount */
float sk_outline(sampler2D s, vec2 uv, vec4 A, vec4 B, float tile){ ivec2 sz=textureSize(s,0); vec4 e=texelFetch(s,clamp(ivec2(uv*vec2(sz)),ivec2(0),sz-1),0);
  vec2 d; float dIn=1e3, dOut=1e3, h=0.5/float(sz.x);
  if(e.x>-5.){ d=uv-e.xy; if(tile>0.5) d-=floor(d+0.5); dIn=length(d); }
  if(e.z>-5.){ d=uv-e.zw; if(tile>0.5) d-=floor(d+0.5); dOut=length(d); }
  float sd=(dIn<=dOut ? -max(dOut-h,0.) : max(dIn-h,0.))*512.;   /* signed distance to the edge in px of a 512 frame, negative inside */
  float w=max(A.x,0.01), c = A.y<0.5 ? sd-0.5*w : (A.y<1.5 ? -sd-0.5*w : sd); float x=abs(c)-0.5*w, aa=max(fwidth(x),0.35);
  float core=1.-smoothstep(-aa,aa+A.z,x), glow=B.x*exp(-max(x,0.)/max(A.w,0.01));
  return clamp(max(core,glow*(A.w>0.01?1.:0.)),0.,1.); }
`);

  /* ---------- shapes for the editor's Shape menu (x, y, width, flags) ---------- */
  const S_ = 1, BRK = 2, CLS = 4;
  const SHAPES = {
    "S curve": { mirror: false, w: 0.02, pts: [[0.2, 0.2, 0.6, 0], [0.4, 0.62, 1, 0], [0.62, 0.38, 1, 0], [0.8, 0.8, 0.6, 0]] },
    "Line": { mirror: false, w: 0.02, pts: [[0.15, 0.5, 1, 0], [0.85, 0.5, 1, 0]] },
    "Arc (slash)": { mirror: false, w: 0.05, taperS: 0.35, taperE: 0.35, pts: [[0.12, 0.3, 0.6, 0], [0.32, 0.7, 1, 0], [0.68, 0.78, 1, 0], [0.9, 0.5, 0.6, 0]] },
    "Wave": { mirror: false, w: 0.015, pts: [[0.05, 0.5, 1, 0], [0.2, 0.65, 1, 0], [0.35, 0.35, 1, 0], [0.5, 0.65, 1, 0], [0.65, 0.35, 1, 0], [0.8, 0.65, 1, 0], [0.95, 0.5, 1, 0]] },
    "Circle": { mirror: false, w: 0.015, pts: [[0.5, 0.85, 1, 0], [0.85, 0.5, 1, 0], [0.5, 0.15, 1, 0], [0.15, 0.5, 1, CLS]] },
    "Diamond": { mirror: false, w: 0.015, pts: [[0.5, 0.88, 1, S_], [0.75, 0.5, 1, S_], [0.5, 0.12, 1, S_], [0.25, 0.5, 1, S_ | CLS]] },
    "Arrow": { mirror: true, w: 0.0115, glowW: 0.008, glowA: 0.75, pts: [
      [0.5, 0.962, 0.45, S_], [0.548, 0.82, 1, 0], [0.563, 0.69, 1, S_], [0.5, 0.684, 1, S_ | BRK],
      [0.5, 0.684, 1, 0], [0.5, 0.09, 1, S_ | BRK],
      [0.5, 0.272, 1, 0], [0.443, 0.183, 1, S_ | BRK],
      [0.5, 0.183, 1, 0], [0.443, 0.094, 1, S_ | BRK]] },
    "Gothic frame": { mirror: true, w: 0.022, glowW: 0.009, glowA: 0.75, taperE: 0, pts: [
      [0.5, 0.947, 1.6, 0], [0.56, 0.932, 1, 0], [0.655, 0.935, 1, 0], [0.682, 0.968, 0.2, S_], [0.69, 0.905, 1.1, S_], [0.705, 0.8, 1.7, 0],
      [0.69, 0.62, 1, 0], [0.697, 0.36, 1.2, 0], [0.712, 0.28, 1.6, 0], [0.703, 0.11, 0.08, S_ | BRK],
      [0.578, 0.935, 0.55, 0], [0.566, 0.82, 0.4, 0], [0.574, 0.76, 0.4, 0], [0.61, 0.675, 0.4, 0], [0.66, 0.58, 0.38, 0], [0.686, 0.47, 0.12, BRK]] },
    "Spike": { mirror: true, w: 0.05, pts: [[0.5, 0.92, 0.05, S_], [0.53, 0.6, 1, 0], [0.5, 0.12, 0.05, S_ | BRK]] },
    "Rune": { mirror: false, w: 0.016, pts: [[0.5, 0.88, 1, S_], [0.5, 0.12, 1, S_ | BRK], [0.3, 0.7, 1, S_], [0.5, 0.5, 1, S_], [0.7, 0.3, 1, S_ | BRK], [0.3, 0.3, 1, S_], [0.7, 0.7, 1, S_ | BRK]] }
  };
  const getPts = p => { const n = Math.max(2, Math.min(NP, Math.round(+p.np || 2))), out = [];
    for (let i = 0; i < n; i++) out.push([+p["x" + i] || 0, +p["y" + i] || 0, p["w" + i] === undefined ? 1 : +p["w" + i], Math.round(+p["f" + i] || 0)]);
    return out; };
  const setPts = (p, pts) => { p.np = pts.length; for (let i = 0; i < NP; i++) { const q = pts[i] || [0, 0, 1, 0]; p["x" + i] = +(+q[0]).toFixed(4); p["y" + i] = +(+q[1]).toFixed(4); p["w" + i] = +(+q[2]).toFixed(3); p["f" + i] = q[3] | 0; } };
  AF.pathShapes = SHAPES; AF.pathPoints = { get: getPts, set: setPts };

  /* same curve as the shader, for the editor */
  function strokes(pts, tension) {
    const n = pts.length, st = [], en = []; let s0 = 0;
    for (let i = 0; i < n; i++) { st[i] = s0; if ((pts[i][3] & BRK) || i === n - 1) s0 = i + 1; }
    let e0 = n - 1; for (let i = n - 1; i >= 0; i--) { if (pts[i][3] & BRK) e0 = i; en[i] = e0; }
    const M = pts.map((q, i) => { if (q[3] & S_) return [0, 0]; const cl = !!(pts[en[i]][3] & CLS), a = i === st[i] ? (cl ? en[i] : i) : i - 1, b = i === en[i] ? (cl ? st[i] : i) : i + 1;
      return [(pts[b][0] - pts[a][0]) * 0.5 * tension, (pts[b][1] - pts[a][1]) * 0.5 * tension]; });
    const segs = [];
    for (let i = 0; i < n; i++) { const cl = !!(pts[en[i]][3] & CLS), j = i === en[i] ? (cl ? st[i] : -1) : i + 1; if (j < 0) continue;
      const line = []; for (let k = 0; k <= SUB; k++) { const t = k / SUB, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2, s = t * t * (3 - 2 * t);
        line.push([a * pts[i][0] + b * M[i][0] + c * pts[j][0] + d * M[j][0], a * pts[i][1] + b * M[i][1] + c * pts[j][1] + d * M[j][1], pts[i][2] + (pts[j][2] - pts[i][2]) * s]); }
      segs.push({ i, j, line }); }
    return { segs, st, en };
  }

  /* ---------- editor (custom field) ---------- */
  const traceImg = new Map();   // node id -> Image used as a tracing reference (this session only, not saved)
  function pathEditor({ node, p, onChange, beginEdit }) {
    const wrap = document.createElement("div"); wrap.style.cssText = "display:flex;flex-direction:column;gap:6px";
    const mk = (size) => {
      const cv = document.createElement("canvas"); cv.width = size * 2; cv.height = size * 2; cv.style.cssText = `width:${size}px;height:${size}px;max-width:100%;aspect-ratio:1;border-radius:10px;background:#0b0b0d;touch-action:none;cursor:crosshair;display:block`;
      return cv;
    };
    let selI = -1, hot = -1, dragI = -1;
    const bars = [];
    function render(cv) {
      const g = cv.getContext("2d"), W = cv.width, H = cv.height, X = x => x * W, Y = y => (1 - y) * H, acc = AF.acc ? AF.acc(1) : "#d6b370";
      g.clearRect(0, 0, W, H);
      const im = traceImg.get(node.id); if (im && im.complete) { g.globalAlpha = 0.35; g.drawImage(im, 0, 0, W, H); g.globalAlpha = 1; }
      g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 1; for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(X(k / 10), 0); g.lineTo(X(k / 10), H); g.moveTo(0, Y(k / 10)); g.lineTo(W, Y(k / 10)); g.stroke(); }
      if (p.mirror) { g.strokeStyle = "rgba(255,255,255,.25)"; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(X(0.5), 0); g.lineTo(X(0.5), H); g.stroke(); g.setLineDash([]); }
      const pts = getPts(p), sk = strokes(pts, +p.tension), wpx = Math.max(1, (+p.width || 0.02) * W);
      const draw = (mir) => { g.lineCap = "round"; g.strokeStyle = mir ? "rgba(255,255,255,.45)" : "#fff";
        sk.segs.forEach(s => { for (let k = 1; k < s.line.length; k++) { const a = s.line[k - 1], b = s.line[k]; g.lineWidth = Math.max(1, wpx * (a[2] + b[2]) / 2);
          g.beginPath(); g.moveTo(X(mir ? 1 - a[0] : a[0]), Y(a[1])); g.lineTo(X(mir ? 1 - b[0] : b[0]), Y(b[1])); g.stroke(); } }); };
      if (p.mirror) draw(true); draw(false);
      pts.forEach((q, i) => { const x = X(q[0]), y = Y(q[1]), r = i === hot || i === selI ? 9 : 6.5; g.lineWidth = 2;
        g.fillStyle = i === selI ? acc : "#1c1c20"; g.strokeStyle = i === selI || i === hot ? "#fff" : acc;
        g.beginPath(); if (q[3] & S_) g.rect(x - r, y - r, r * 2, r * 2); else g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        if (q[3] & BRK) { g.strokeStyle = "rgba(255,120,120,.9)"; g.beginPath(); g.arc(x, y, r + 5, 0, Math.PI * 2); g.stroke(); }
        if (i === 0 || sk.st[i] === i) { g.fillStyle = "rgba(255,255,255,.7)"; g.font = `${Math.round(W / 26)}px Inter, sans-serif`; g.fillText(String(i + 1), x + r + 4, y - r - 2); } });
    }
    /* v105: Ctrl+Z / Ctrl+Y replace the node's settings object: always work on the live one */
    const live = () => { const n = AF.app && AF.app.node && AF.app.node(node.id); if (n && n.p && n.p !== p) { p = n.p; selI = Math.min(selI, getPts(p).length - 1); dragI = -1; } };
    const delSel = () => { live(); const pts = getPts(p); if (selI < 0 || selI >= pts.length) return;
      if (pts.length <= 2) { (AF.app && AF.app.toast || (() => {}))("A Path Stroke needs at least 2 points."); return; }
      beginEdit(); const was = pts[selI][3]; pts.splice(selI, 1); if (was & BRK && selI > 0) pts[selI - 1][3] |= BRK; selI = Math.min(selI, pts.length - 1); setPts(p, pts); redraw(); onChange(false); };
    const all = []; const redraw = () => { live(); all.forEach(render); bars.forEach(f => f()); };
    function attach(cv) {
      all.push(cv);
      const pos = e => { const r = cv.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height; if (e.shiftKey) { x = Math.round(x * 40) / 40; y = Math.round(y * 40) / 40; } return [Math.max(-0.2, Math.min(1.2, x)), Math.max(-0.2, Math.min(1.2, y))]; };
      const near = e => { const [x, y] = pos(e), r = cv.getBoundingClientRect(), tol = 12 / r.width; let b = -1, bd = tol; getPts(p).forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; b = i; } }); return b; };
      /* add a point where the mouse is: on the line = inserted between its two points, elsewhere = after the selected point (or at the end) */
      const addAt = e => { const pts = getPts(p);
        if (pts.length >= NP) { (AF.app && AF.app.toast || (() => {}))(`A Path Stroke holds ${NP} points. Use a second Path Stroke node and combine them with Max.`); return -1; }
        const [x, y] = pos(e), sk = strokes(pts, +p.tension); let best = null, bd = 0.04, at;
        sk.segs.forEach(s => s.line.forEach(q => { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = s; } }));
        if (best && best.j === best.i + 1) { at = best.i + 1; pts.splice(at, 0, [x, y, (pts[best.i][2] + pts[best.j][2]) / 2, 0]); }
        else { at = selI >= 0 && selI < pts.length ? selI + 1 : pts.length; const f = at > 0 && at === selI + 1 ? pts[selI][3] & (BRK | CLS) : 0; if (f) pts[selI][3] &= ~(BRK | CLS); pts.splice(at, 0, [x, y, 1, f]); }
        setPts(p, pts); selI = at; return at; };
      cv.addEventListener("auxclick", e => { if (e.button === 1) e.preventDefault(); });
      cv.addEventListener("mousedown", e => { if (e.button === 1) e.preventDefault(); });   // no autoscroll / paste on the wheel button
      cv.addEventListener("pointerdown", e => {
        if (e.button === 1) {   // middle click (wheel button), like Unreal's Curve Editor: adds a point here, keep the button down to place it
          e.preventDefault(); e.stopPropagation(); beginEdit(); const i = near(e) >= 0 ? near(e) : addAt(e);
          if (i >= 0) { selI = i; dragI = i; cv.setPointerCapture(e.pointerId); onChange(false); } redraw(); return; }
        if (e.button !== 0) return; const i = near(e); selI = i; if (i >= 0) { dragI = i; beginEdit(); cv.setPointerCapture(e.pointerId); } e.preventDefault(); redraw(); });
      cv.addEventListener("pointermove", e => { if (dragI < 0) { const h = near(e); if (h !== hot) { hot = h; redraw(); } return; }
        const [x, y] = pos(e), pts = getPts(p); pts[dragI][0] = x; pts[dragI][1] = y; setPts(p, pts); redraw(); onChange(false); });
      const end = () => { dragI = -1; }; cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
      cv.addEventListener("dblclick", e => { const i = near(e), pts = getPts(p); beginEdit();
        if (i >= 0) { if (pts.length <= 2) return; const was = pts[i][3]; pts.splice(i, 1); if (was & BRK && i > 0) pts[i - 1][3] |= BRK; selI = -1; }
        else { addAt(e); return redraw(), onChange(false); }
        setPts(p, pts); redraw(); onChange(false); });
      cv.addEventListener("wheel", e => { const i = near(e); if (i < 0) return; e.preventDefault(); e.stopPropagation(); beginEdit(); const pts = getPts(p);
        pts[i][2] = Math.max(0, Math.min(4, pts[i][2] * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); if (pts[i][2] < 0.02 && e.deltaY > 0) pts[i][2] = 0; setPts(p, pts); redraw(); onChange(false); }, { passive: false });
      cv.addEventListener("contextmenu", e => { const i = near(e); if (i < 0) return; e.preventDefault(); e.stopPropagation(); beginEdit(); const pts = getPts(p); pts[i][3] ^= S_; selI = i; setPts(p, pts); redraw(); onChange(false); });
      cv.tabIndex = 0;
      cv.addEventListener("keydown", e => {   // v105: Ctrl / Cmd shortcuts (Ctrl+Z…) go to the app untouched, and only a key that changes a point makes an undo step
        if (selI < 0 || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
        if (!(k === "delete" || k === "backspace" || k === "s" || k === "b" || k === "c" || e.key.startsWith("Arrow"))) return;
        e.preventDefault(); e.stopPropagation();
        if (k === "delete" || k === "backspace") { delSel(); return; }
        const pts = getPts(p); if (selI >= pts.length) return; beginEdit();
        if (k === "s") pts[selI][3] ^= S_; else if (k === "b") pts[selI][3] ^= BRK; else if (k === "c") { const e2 = strokes(pts, 1).en[selI]; pts[e2][3] ^= CLS; }
        else { const st = e.shiftKey ? 0.025 : 0.004; if (k === "arrowleft") pts[selI][0] -= st; if (k === "arrowright") pts[selI][0] += st; if (k === "arrowup") pts[selI][1] += st; if (k === "arrowdown") pts[selI][1] -= st; }
        setPts(p, pts); redraw(); onChange(false); });
      ["pointerdown", "pointermove", "dblclick", "wheel", "contextmenu", "keydown"].forEach(t => cv.addEventListener(t, live, true));   // after Ctrl+Z the node has new settings: edit those
    }
    const cv = mk(244); attach(cv); wrap.appendChild(cv);
    const btn = (txt, tip, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.style.cssText = "padding:3px 8px;font-size:11.5px"; b.textContent = txt; b.dataset.tip = tip; b.onclick = e => { live(); fn(e); }; return b; };
    const flagBtn = (txt, tip, bit) => { const b = btn(txt, tip, () => { if (selI < 0) return; beginEdit(); const pts = getPts(p); if (bit === CLS) { const e2 = strokes(pts, 1).en[selI]; pts[e2][3] ^= CLS; } else pts[selI][3] ^= bit; setPts(p, pts); redraw(); onChange(false); });
      bars.push(() => { const pts = getPts(p); b.disabled = selI < 0 || selI >= pts.length; const on = selI >= 0 && selI < pts.length && (bit === CLS ? !!(pts[strokes(pts, 1).en[selI]][3] & CLS) : !!(pts[selI][3] & bit)); b.classList.toggle("primary", on); }); return b; };
    const row = document.createElement("div"); row.style.cssText = "display:flex;flex-wrap:wrap;gap:5px;align-items:center";
    const delB = btn("Delete point", "Removes the selected point (Del key, or double-click the point). Ctrl+Z brings it back.", () => delSel());
    bars.push(() => { const n = getPts(p).length; delB.disabled = selI < 0 || selI >= n || n <= 2; });
    row.append(flagBtn("Sharp", "Selected point: sharp corner (S). Right-click a point does the same.", S_), flagBtn("End stroke", "Selected point: the stroke stops here, the next point starts a new stroke (B). Lets one node draw several separate lines.", BRK), flagBtn("Close", "Closes the stroke of the selected point into a loop (C). A closed stroke can also be filled.", CLS), delB);
    const shp = document.createElement("select"); shp.setAttribute("aria-label", "Shape"); shp.dataset.tip = "Starts from a ready-made shape (replaces the points).";
    shp.innerHTML = `<option value="">Shape…</option>` + Object.keys(SHAPES).map(k => `<option>${k}</option>`).join(""); shp.style.cssText = "font-size:11.5px;padding:3px 6px";
    shp.onchange = () => { const s = SHAPES[shp.value]; shp.value = ""; if (!s) return; beginEdit(); setPts(p, s.pts); p.mirror = !!s.mirror; p.width = s.w;
      if (s.glowW !== undefined) p.glowW = s.glowW; if (s.glowA !== undefined) p.glowA = s.glowA; p.taperS = s.taperS || 0; p.taperE = s.taperE || 0; selI = -1; redraw(); onChange(true); };
    const fileIn = document.createElement("input"); fileIn.type = "file"; fileIn.accept = "image/*"; fileIn.hidden = true;
    fileIn.onchange = () => { const f = fileIn.files[0]; if (!f) return; const im = new Image(); im.onload = () => { traceImg.set(node.id, im); redraw(); }; im.src = URL.createObjectURL(f); fileIn.value = ""; };
    const big = btn("⤢", "Bigger editor.", () => openBig());
    row.append(shp, btn("Trace…", "Shows one of your images under the points, to trace over a drawing (this session only, never saved or exported). Click again with Shift to remove it.", e => { if (e.shiftKey) { traceImg.delete(node.id); redraw(); } else fileIn.click(); }), big, fileIn);
    const help = document.createElement("div"); help.className = "hint"; help.style.cssText = "font-size:11px;color:var(--dim);line-height:1.4";
    help.textContent = "Drag a point · Middle click (wheel button): add a point, keep it down to place it · Click a point then Delete point (or Del) to remove it · Double-click: add (on the line = insert) or remove · Ctrl+Z undoes the last change · Wheel on a point: its width · Right-click: sharp corner · Shift: snap · Keys: S sharp, B end stroke, C close, arrows nudge.";
    wrap.append(row, help);
    function openBig() {
      const m = document.createElement("div"); m.className = "modal"; m.style.zIndex = 60;
      const box = document.createElement("div"); box.className = "box"; box.style.cssText = "max-width:min(92vw,760px);display:flex;flex-direction:column;gap:8px;align-items:center";
      const t = document.createElement("b"); t.textContent = "Path Stroke · points";
      const size = Math.max(320, Math.min(window.innerHeight - 200, window.innerWidth - 120, 680)); const c2 = mk(size); attach(c2);
      const close = btn("Done", "Close the big editor.", () => { all.splice(all.indexOf(c2), 1); m.remove(); });
      box.append(t, c2, close); m.appendChild(box); m.addEventListener("pointerdown", e => { if (e.target === m) close.click(); }); document.body.appendChild(m); redraw(); c2.focus();
      m.addEventListener("keydown", e => { const k = e.key.toLowerCase(); if (!(e.ctrlKey || e.metaKey) || !AF.app) return;   // the app ignores shortcuts while a window is open: undo / redo here
        if (k === "z" && !e.shiftKey && AF.app.undo) { e.preventDefault(); e.stopPropagation(); AF.app.undo(); }
        else if ((k === "y" || (k === "z" && e.shiftKey)) && AF.app.redo) { e.preventDefault(); e.stopPropagation(); AF.app.redo(); } });
      let seen = AF.app && AF.app.version; const follow = () => { if (!m.isConnected) return; const v = AF.app && AF.app.version; if (v !== seen) { seen = v; redraw(); } requestAnimationFrame(follow); }; requestAnimationFrame(follow);   // Ctrl+Z while the big editor is open
    }
    redraw();
    return wrap;
  }

  AF.registerTextureNodes(H => {
    const { R, S, C, UVIN } = H, HIDE = { when: () => false };
    const hidden = [R("np", "Points", 2, NP, 1, 4, "", HIDE)];
    const def = SHAPES["S curve"].pts;
    for (let i = 0; i < NP; i++) { const q = def[i] || [0.5, 0.5, 1, 0];
      hidden.push(R("x" + i, "x" + i, -0.5, 1.5, 0.0001, q[0], "", HIDE), R("y" + i, "y" + i, -0.5, 1.5, 0.0001, q[1], "", HIDE), R("w" + i, "w" + i, 0, 4, 0.001, q[2], "", HIDE), R("f" + i, "f" + i, 0, 7, 1, q[3], "", HIDE)); }
    const arr = (c, f) => Array.from({ length: NP }, (_, i) => f(i)).join(",");
    return {
      sk_path: { title: "Path Stroke (Spline)", cat: "gen", anim: true, kw: "path spline stroke line curve bezier draw vector glyph rune arrow frame outline line art pen calligraphy trace chemin trait courbe flèche dessin",
        desc: "Draws lines through points you place: smooth curves or sharp corners, several separate strokes in one node, closed shapes, a width per point, tapered ends, a glow, and Mirror for symmetric designs. Over the animation it can draw itself, draw then erase, or send a dash travelling along the line. Made for glyphs, arrows, frames, runes and the line art of abilities. Along = 0 at the start of the line, 1 at its end (plug it into a gradient). Fill = inside the closed strokes.",
        inputs: [UVIN], outputs: [{ n: "out", t: "f", label: "Stroke" }, { n: "along", t: "f", label: "Along" }, { n: "fill", t: "f", label: "Fill" }, { n: "core", t: "f", label: "Core" }],
        params: [{ t: "custom", label: "Points", tip: "Place the points of the line. Hover the hint below the editor for every gesture.", render: pathEditor },
          R("width", "Width", 0.001, 0.2, 0.0005, 0.02, "Line thickness, as a part of the frame (0.01 = 10 px on a 1024 frame). Each point multiplies it by its own width (mouse wheel on a point).", { softMax: 0.08 }),
          C("mirror", "Mirror (symmetry)", false, "Draws a mirrored copy on the other side of the vertical center line. Draw only the right half of a symmetric design."),
          R("tension", "Smoothness", 0, 1.5, 0.01, 1, "How round the curves are between smooth points. 0 = straight lines everywhere."),
          R("taperS", "Taper start", 0, 1, 0.01, 0, "Thins the start of each stroke to a point, over this part of its length."),
          R("taperE", "Taper end", 0, 1, 0.01, 0, "Thins the end of each stroke to a point, over this part of its length."),
          R("soft", "Softness", 0, 0.05, 0.0005, 0, "Blurs the edge of the line."),
          R("glowW", "Glow size", 0.0005, 0.1, 0.0005, 0.006, "How far the glow spreads around the line, as a part of the frame.", { softMax: 0.04 }),
          R("glowA", "Glow amount", 0, 1, 0.01, 0, "Brightness of the glow. 0 = a clean line (best before a Glow node or for a mask)."),
          R("fillA", "Fill", 0, 1, 0.01, 0, "Fills the inside of the closed strokes with this value."),
          S("mode", "Animate", [["0", "Still (use Draw)"], ["1", "Draw on"], ["2", "Draw then erase"], ["3", "Travelling dash"]], "0", "Still: the line is drawn up to Draw. Draw on: it draws itself over the animation. Draw then erase: drawn during the first half, erased during the second. Travelling dash: a piece of line runs along the path and loops."),
          R("draw", "Draw", 0, 1, 0.005, 1, "Still mode: how much of the line is drawn, from its first point. Animate it with a curve for custom timing.", { when: p => p.mode === "0" }),
          R("speed", "Speed", 0.1, 4, 0.05, 1, "Draw modes: 1 = the drawing lasts the whole animation, 2 = twice as fast (finished halfway). Travelling dash: number of laps (whole numbers loop).", { when: p => p.mode !== "0" }),
          R("dash", "Dash length", 0.02, 1, 0.01, 0.25, "Travelling dash: length of the moving piece, as a part of the whole line.", { when: p => p.mode === "3" }),
          ...hidden],
        code: c => {
          const P = `vec3[${NP}](${arr(c, i => `vec3(${c.p("x" + i)},${c.p("y" + i)},${c.p("w" + i)})`)})`, F = `float[${NP}](${arr(c, i => c.p("f" + i))})`;
          const e = `sk_path(${c.in("uv")}, ${P}, ${F}, vec4(${c.p("np")},${c.p("width")},${c.p("tension")},${c.p("soft")}), vec4(${c.p("taperS")},${c.p("taperE")},${c.p("mode")},${c.p("draw")}), vec4(${c.p("dash")},${c.p("speed")},0.,0.), vec4(${c.p("mirror")},${c.p("glowW")},${c.p("glowA")},${c.p("fillA")}))`;
          return { out: `(${e}).x`, along: `(${e}).y`, fill: `(${e}).z`, core: `(${e}).w` };
        } },
      sk_outline: { title: "Outline (Stroke)", cat: "fx", kw: "outline stroke contour border edge line glow neon silhouette contour trait bordure néon",
        desc: "Turns any shape into its contour line: around it (Outside), inside its edge (Inside) or right on it (Centered), with an optional glow. Neon signs, glyph outlines, the white border of an arrow head.",
        inputs: [{ n: "x", t: "f", label: "In" }], outputs: [{ n: "out", t: "f", label: "" }],
        params: [R("w", "Width", 0.25, 64, 0.25, 4, "Thickness of the line, in pixels of a 512 px frame.", { softMax: 24 }),
          S("side", "Side", [["0", "Outside"], ["1", "Inside"], ["2", "Centered"]], "2", "Where the line sits compared to the edge of the shape."),
          R("soft", "Softness", 0, 16, 0.1, 0, "Blurs the line, in pixels of a 512 px frame."),
          R("glowW", "Glow size", 0, 64, 0.25, 0, "Glow around the line, in pixels of a 512 px frame. 0 = no glow."),
          R("glowA", "Glow amount", 0, 1, 0.01, 0.5, "Brightness of the glow."), H.FX_TILE],
        fx: c => {
          const A = c.input("x"), sz = R => Math.min(R.base, 1024);
          const I = c.stage([A], `outC = fxJfaInit(${c.tx(A)}, vUv);`, { size: sz, fmt: "float" });
          const J = c.stage([I], `outC = fxJfa(${c.tx(I)}, vUv, ${c.p("tile")});`, { size: sz, fmt: "float", iters: R => {
            const n = sz(R); let s = 1; while (s < n / 2) s *= 2;   // full jump flooding: a shortened one leaves wrong distances far from the shape (faint ghost lines)
            const out = []; for (; s >= 1; s /= 2) out.push([s, 0, 0, 0]); out.push([1, 0, 0, 0]); return out; } });
          return c.out([J], `sk_outline(${c.tx(J)}, vUv, vec4(${c.p("w")},${c.p("side")},${c.p("soft")},${c.p("glowW")}), vec4(${c.p("glowA")},0.,0.,0.), ${c.p("tile")})`);
        } }
    };
  });

  /* ---------- examples (Texture tab + Flipbook tab) ---------- */
  const pathNode = (id, x, y, shape, extra) => { const s = SHAPES[shape], p = { mirror: !!s.mirror, width: s.w, tension: 1, taperS: s.taperS || 0, taperE: s.taperE || 0, soft: 0, glowW: s.glowW || 0.006, glowA: s.glowA || 0, fillA: 0, mode: "0", draw: 1, speed: 1, dash: 0.25 };
    setPts(p, s.pts); return { id, type: "sk_path", x, y, preview: true, p: Object.assign(p, extra || {}) }; };
  const outNode = (id, x, ramp) => ({ id, type: "output", x, y: 0, preview: true, p: { lo: 0, hi: 1, gamma: 1, poster: 0, edge: 0, alphaMode: "black", ramp: ramp || [[0, "#000000"], [1, "#ffffff"]] } });
  const TP = AF.texturePresets = AF.texturePresets || {};
  TP.pathArrow = () => ({ name: "Glowing arrow glyph (Path Stroke)", output: "image", cell: 1024, nodes: [pathNode(1, 0, 0, "Arrow"), outNode(2, 320)], links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  TP.pathGothic = () => ({ name: "Gothic ability frame (Path Stroke, mirrored)", output: "image", cell: 1024, nodes: [pathNode(1, 0, 0, "Gothic frame"), outNode(2, 320)], links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  TP.pathOutline = () => ({ name: "Neon outline of a shape (Outline)", output: "image", cell: 1024, nodes: [
      { id: 1, type: "shape", x: 0, y: 0, preview: true, p: { shape: "star", size: 0.3 } },
      { id: 2, type: "sk_outline", x: 260, y: 0, preview: true, p: { w: 3, side: "2", soft: 0, glowW: 6, glowA: 0.6 } }, outNode(3, 520, [[0, "#000000"], [0.5, "#1d7bff"], [1, "#e8f6ff"]])],
    links: [{ from: 1, fo: "out", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "value" }] });
  const FP = AF.flipbookPresets = AF.flipbookPresets || {};
  FP.pathDrawArrow = () => ({ name: "Arrow drawing itself 4×4 (Path Stroke)", cols: 4, rows: 4, cell: 256, mode: "oneshot", fps: 24, quality: 2,
    nodes: [pathNode(1, 0, 0, "Arrow", { mode: "1", speed: 1.2, glowA: 0.6 }), outNode(2, 320, [[0, "#000000"], [0.5, "#ff8a1f"], [1, "#fff6dc"]])], links: [{ from: 1, fo: "out", to: 2, ti: "value" }] });
  FP.pathRuneDash = () => ({ name: "Energy running along a rune 4×4 (Path Stroke)", cols: 4, rows: 4, cell: 256, mode: "loop", fps: 24, quality: 2,
    nodes: [pathNode(1, 0, 0, "Rune", { glowA: 0.25 }), pathNode(2, 0, 300, "Rune", { mode: "3", dash: 0.2, speed: 1, glowA: 0.8, width: 0.022 }),
      { id: 3, type: "max", x: 300, y: 120, preview: true, p: {} }, outNode(4, 520, [[0, "#000000"], [0.4, "#3b1fa8"], [0.75, "#b98bff"], [1, "#ffffff"]])],
    links: [{ from: 1, fo: "out", to: 3, ti: "a" }, { from: 2, fo: "out", to: 3, ti: "b" }, { from: 3, fo: "out", to: 4, ti: "value" }] });
  /* v106: glowing arcs, random atlas 2×2 (electricity or runes for Niagara), after Julien's references: white strokes with a glow, gothic arch.
     Every cell is its own variation: the arch points move (per-setting ranges), the noises get a new seed. */
  const ARCS = [[0.8, 0.1, 0.3, 0], [0.82, 0.4, 1, 0], [0.74, 0.68, 1, 0], [0.5, 0.93, 0.6, S_ | BRK],
    [0.66, 0.16, 0.2, 0], [0.66, 0.46, 0.8, 0], [0.58, 0.64, 0.8, 0], [0.5, 0.74, 0.4, S_ | BRK],
    [0.5, 0.58, 1, S_], [0.56, 0.45, 1, S_], [0.5, 0.32, 1, S_ | BRK]];
  FP.pathArcsAtlas = () => { const arc = pathNode(1, 0, 0, "Gothic frame", { width: 0.011, taperS: 0.3, taperE: 0, glowA: 0 }); setPts(arc.p, ARCS);
    arc.vary = { y3: [0.84, 0.97, 0], x1: [0.7, 0.9, 0], x2: [0.6, 0.84, 0], y2: [0.58, 0.78, 0], x5: [0.58, 0.72, 0], y7: [0.66, 0.84, 0], y8: [0.5, 0.64, 0], x9: [0.53, 0.62, 0], width: [0.008, 0.014, 0] };
    return { name: "Glowing arcs atlas 2×2 (Random atlas, Path Stroke)", cols: 2, rows: 2, cell: 512, mode: "loop", vary: true, stillT: 0.5, varyMoment: 0.3, varyTurn: false, fps: 12, quality: 2,
      nodes: [arc,
        { id: 2, type: "append", x: 260, y: 300, preview: false, p: {} },
        { id: 3, type: "noise", x: 480, y: 300, preview: true, p: { kind: "fbm", freq: 8, oct: 2, evolve: 2, seed: 7 } },
        { id: 4, type: "remap", x: 700, y: 300, preview: true, p: { lo: 0.25, hi: 0.6 } },
        { id: 5, type: "mul", x: 920, y: 0, preview: true, p: {} },
        { id: 6, type: "noise", x: 920, y: 300, preview: true, p: { kind: "fbm", freq: 16, oct: 4, evolve: 2, seed: 3 } },
        { id: 7, type: "distort", x: 1160, y: 0, preview: true, p: { strength: 0.015, mode: "center", angle: 90 }, vary: { strength: [0.004, 0.03, 0] } },
        { id: 8, type: "st_glow", x: 1400, y: 0, preview: true, p: { thr: 0.15, radius: 20, amt: 2.2, core: 1 } },
        Object.assign(outNode(9, 1640), { y: 0 }, { p: Object.assign(outNode(9, 0).p, { alphaMode: "gray", edge: 0.03 }) })],
      links: [{ from: 1, fo: "along", to: 2, ti: "x" }, { from: 2, fo: "out", to: 3, ti: "uv" }, { from: 3, fo: "out", to: 4, ti: "x" },
        { from: 1, fo: "out", to: 5, ti: "a" }, { from: 4, fo: "out", to: 5, ti: "b" },
        { from: 5, fo: "out", to: 7, ti: "src" }, { from: 6, fo: "out", to: 7, ti: "map" }, { from: 7, fo: "out", to: 8, ti: "x" }, { from: 8, fo: "out", to: 9, ti: "value" }] }; };
})();
