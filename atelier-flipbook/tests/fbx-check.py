"""v98: checks the FBX files of tests/fbx-export.js with ufbx (strict reader) and Blender (bpy): the .fbx must land exactly like the .glb
(same size, place and orientation once imported), with its normals, UVs and vertex colors. Run: python tests/fbx-check.py /tmp/fbx-test
(needs pip install ufbx bpy)."""
import sys, os, glob, math
import ufbx, bpy
D = sys.argv[1]; ok = True
def say(c, s):
    global ok; ok &= bool(c); print(("PASS " if c else "FAIL ") + s)
for f in sorted(glob.glob(D + '/*/*.fbx')):
    say(b'1970-01-01 10:00:00:000' in open(f, 'rb').read(), f"{os.path.relpath(f, D)}: CreationTime is the date its FileId was made for (Unreal refuses the file otherwise)")
    sc = ufbx.load_file(f); ms = [m for m in sc.meshes]
    say(len(ms) == 1 and ms[0].num_faces > 0, f"ufbx reads {os.path.relpath(f, D)}: {len(ms)} mesh, {ms[0].num_faces if ms else 0} faces, {ms[0].num_vertices if ms else 0} points")
def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if path.endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=path)
    else: bpy.ops.import_scene.gltf(filepath=path)
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    o = obs[0]; dg = bpy.context.evaluated_depsgraph_get(); oe = o.evaluated_get(dg); me = oe.to_mesh()
    W = o.matrix_world
    pts = [W @ v.co for v in me.vertices]
    mn = [min(p[k] for p in pts) for k in range(3)]; mx = [max(p[k] for p in pts) for k in range(3)]
    # area-weighted mean of world-space face normals pointing away from the centre (outward faces)
    c = [(a + b) / 2 for a, b in zip(mn, mx)]; out = 0; tot = 0
    for poly in me.polygons:
        n = (W.to_3x3() @ poly.normal); p = W @ poly.center
        tot += poly.area; out += poly.area if sum((p[k] - c[k]) * n[k] for k in range(3)) > 0 else 0
    info = dict(n=len(obs), tris=sum(len(p.vertices) - 2 for p in me.polygons), mn=mn, mx=mx, out=out / max(tot, 1e-9), uv=len(me.uv_layers), col=len(me.color_attributes),
                nrm=[tuple((W.to_3x3() @ l.vector).normalized()) for l in me.corner_normals] if hasattr(me, 'corner_normals') else [],
                uvs=sorted(round(l.uv[0], 3) + 10 * round(l.uv[1], 3) for l in me.uv_layers[0].data) if me.uv_layers else [])
    return info
for tag in ['whole', 'whole_fronty'] + [f'split_{i:02d}' for i in range(1, 7)]:
    if tag.startswith('split'):
        i = tag[-2:]; fa, fb = f'{D}/split_fbx/SM_Test_{i}.fbx', f'{D}/split_glb/SM_Test_{i}.glb'
    else:
        sfx = tag[5:]; fa, fb = f'{D}/whole_fbx{sfx}/SM_Test.fbx', f'{D}/whole_glb{sfx}/SM_Test.glb'
    a, b = load(fa), load(fb)
    d = max(max(abs(x - y) for x, y in zip(a['mn'], b['mn'])), max(abs(x - y) for x, y in zip(a['mx'], b['mx'])))
    size = [y - x for x, y in zip(a['mn'], a['mx'])]
    say(d < 1e-3 * max(1, max(size)), f"{tag}: FBX lands like the GLB in Blender (bounds diff {d:.2e} m, size {', '.join(f'{v*100:.1f}' for v in size)} cm)")
    say(a['tris'] == b['tris'], f"{tag}: same triangles {a['tris']} / {b['tris']}")
    if tag.startswith('split'): say(a['out'] > 0.97, f"{tag}: outward faces {a['out']*100:.0f}%")
    else: say(abs(a['out'] - b['out']) < 0.01, f"{tag}: faces face the same way as the GLB ({a['out']*100:.0f}% / {b['out']*100:.0f}% away from the centre of the row)")
    dist = lambda u, L: min(max(abs(x - y) for x, y in zip(u, v)) for v in L)
    near = lambda u, L: dist(u, L) < 0.01   # Blender stores imported normals compressed: about 0.005 of gap
    say(len(a['nrm']) == len(b['nrm']) > 0 and all(near(u, b['nrm']) for u in a['nrm']) and all(near(v, a['nrm']) for v in b['nrm']), f"{tag}: same normals as the GLB ({len(a['nrm'])} corners)")
    say(a['uv'] >= 1 and a['col'] >= 1, f"{tag}: UVs {a['uv']} and vertex colors {a['col']}")
    say(a['uvs'] == b['uvs'], f"{tag}: same UVs as the GLB")
    if tag.startswith('split'):
        cz = [(x + y) / 2 for x, y in zip(a['mn'], a['mx'])]
        say(max(abs(v) for v in cz) < 1e-4, f"{tag}: pivot at the centre of the piece")
print("ALL OK" if ok else "SOME FAILED")
