"""v111: runs the script of a whole effect (Effect workspace > Export) against a fake `unreal` module and checks every material it builds.
   python3 -I tests/effect-material-check.py /tmp/xp/FX_<name>.zip   (zip made by tests/effect-check.js)
   Does NOT prove the Unreal API names: only Unreal can (pas encore testé dans Unreal)."""
import sys, types, zipfile, os, tempfile, itertools

nodes, links, props, assets = [], [], {}, {}

class Obj:
    def __init__(self, name=""):
        self.p = {}; self.name = name
    def set_editor_property(self, k, v):
        if k in ("size_x", "size_y"): raise Exception("Failed to find property '%s'" % k)   # like UE 5.8.4: not readable from Python
        self.p[k] = v
    def get_editor_property(self, k): return self.p.get(k, [])

class Expr(Obj):
    pass

def mk(name):
    return type(name, (Expr,), {})

u = types.ModuleType("unreal")
for n in ["MaterialExpressionTextureSample", "MaterialExpressionParticleSubUV", "MaterialExpressionComment", "MaterialExpressionNamedRerouteDeclaration",
          "MaterialExpressionNamedRerouteUsage", "MaterialExpressionScalarParameter", "MaterialExpressionParticleColor", "MaterialExpressionMultiply",
          "MaterialExpressionDynamicParameter", "MaterialExpressionSubtract", "MaterialExpressionDivide", "MaterialExpressionSaturate",
          "MaterialExpressionLinearInterpolate", "MaterialExpressionTextureCoordinate", "MaterialExpressionConstant2Vector", "MaterialExpressionConstant", "MaterialExpressionAppendVector",
          "MaterialExpressionAdd", "MaterialExpressionComponentMask", "MaterialExpressionVertexColor", "MaterialExpressionFloor", "MaterialExpressionAbs", "MaterialExpressionOneMinus", "MaterialExpressionDepthFade", "MaterialExpressionVectorParameter",
          "MaterialExpressionFresnel", "MaterialExpressionPixelNormalWS", "MaterialExpressionTransform", "MaterialExpressionTime", "MaterialExpressionFrac", "MaterialExpressionPanner", "MaterialExpressionParticleRandom", "MaterialExpressionArctangent2Fast", "MaterialExpressionLength", "MaterialExpressionTwoSidedSign", "MaterialExpressionMin", "MaterialExpressionVertexInterpolator", "MaterialExpressionNormalize"]:
    setattr(u, n, mk(n))
class Enum:
    def __getattr__(self, k): return k
for n in ["TextureCompressionSettings", "TextureGroup", "TextureAddress", "BlendMode", "MaterialShadingModel", "MaterialSamplerType", "MaterialProperty", "MaterialVectorCoordTransformSource", "MaterialVectorCoordTransform", "TextureMipValueMode", "TextureFilter", "TextureMipGenSettings"]:
    setattr(u, n, Enum())
class Texture2D(Obj): pass
class StaticMesh(Obj): pass
class Material(Obj): pass
class MaterialInstanceConstant(Obj): pass
u.Texture2D, u.Material, u.MaterialInstanceConstant = Texture2D, Material, MaterialInstanceConstant
u.StaticMesh = StaticMesh; u.StaticMeshEditorSubsystem = "sm"; nanite_off = set(); normals_kept = set()
u.get_editor_subsystem = lambda c: types.SimpleNamespace(set_nanite_settings=lambda mesh, n, apply: nanite_off.add(mesh) if n.p["enabled"] is False else None,
    get_lod_build_settings=lambda mesh, lod: Obj(), set_lod_build_settings=lambda mesh, lod, s: normals_kept.add(mesh) if lod == 0 and s.p.get("recompute_normals") is False else None)
u.MaterialFactoryNew = u.MaterialInstanceConstantFactoryNew = lambda: None
class Task(Obj): pass
u.AssetImportTask = Task
class Tools:
    def import_asset_tasks(self, tasks):
        for t in tasks:
            path = t.p["destination_path"] + "/" + os.path.splitext(os.path.basename(t.p["filename"]))[0]
            assets[path] = Texture2D(path) if t.p["filename"].endswith(".png") else StaticMesh(path); assets[path].p["nanite_settings"] = Obj(); assert os.path.exists(t.p["filename"]), "missing file " + t.p["filename"]; t.p["imported_object_paths"] = [path]
    def create_asset(self, name, dest, cls, f):
        a = cls(dest + "/" + name); assets[dest + "/" + name] = a; return a
u.AssetToolsHelpers = types.SimpleNamespace(get_asset_tools=lambda: Tools())
u.LinearColor = u.Vector = lambda *a: a
u.EditorAssetLibrary = types.SimpleNamespace(load_asset=lambda p: assets[p], save_asset=lambda p: True, does_asset_exist=lambda p: p in assets)
def create_expr(mat, cls, x, y):
    e = cls(); e.x, e.y, e.mat = x, y, mat; nodes.append(e); return e
named, warnings = set(), []
def out_names(e):
    named.add(id(e)); return []
def connect(a, ao, b, bi):
    assert a in nodes and b in nodes, "wire to a node that was not made"
    if type(a).__name__ == "MaterialExpressionDynamicParameter" and ao and id(a) not in named: return False   # like UE 5.8.4: no output name on a new node
    links.append((a, ao, b, bi)); return True
def connect_prop(a, ao, prop):
    assert (a.mat, prop) not in props, "material pin wired twice: " + prop
    props[(a.mat, prop)] = (a, ao); return True
u.MaterialEditingLibrary = types.SimpleNamespace(create_material_expression=create_expr, connect_material_expressions=connect, connect_material_property=connect_prop,
    get_material_expression_output_names=out_names, recompile_material=lambda m: None, delete_all_material_expressions=lambda m: None, set_material_instance_parent=lambda mi, m: mi.set_editor_property("parent", m))
u.log = lambda s: print("  [unreal]", s); u.log_warning = lambda s: (warnings.append(s), print("  [unreal warning]", s))
sys.modules["unreal"] = u

zp = sys.argv[1]
tmp = tempfile.mkdtemp(); zipfile.ZipFile(zp).extractall(tmp)
d = os.path.join(tmp, os.listdir(tmp)[0])
py = [f for f in os.listdir(d) if f.endswith("_import_unreal.py")][0]
exec(compile(open(os.path.join(d, py), encoding="utf-8").read(), py, "exec"), {"__file__": os.path.join(d, py), "__name__": "__main__"})
txt = open(os.path.join(d, [f for f in os.listdir(d) if f.endswith("_Niagara.txt")][0]), encoding="utf-8").read()
fails = []
def check(ok, msg):
    if not ok: fails.append(msg); print("FAIL " + msg)
files = [f for f in os.listdir(d) if f.endswith((".png", ".fbx"))]
check(len(files) == len([a for a in assets.values() if isinstance(a, (Texture2D, StaticMesh))]), "every file of the zip is imported")
mats = [a for a in assets.values() if isinstance(a, Material)]
mis = {k.rsplit("/", 1)[1]: a for k, a in assets.items() if isinstance(a, MaterialInstanceConstant)}
check(len(mats) == len(mis), "one instance per material")
used_mi = {l.split(":", 1)[1].strip() for l in txt.splitlines() if l.strip().startswith(("Material:", "Override Material:"))}
check(all(m in mis or m.startswith("your ") for m in used_mi), "every material named in the Niagara values exists: " + ", ".join(sorted(used_mi - set(mis))))
W = 160
def cross(s, t):
    (p1, p2), (p3, p4) = s, t
    if p1 == p3 or p1 == p4 or p2 == p3 or p2 == p4: return False
    k = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    return k(p1, p2, p3) * k(p1, p2, p4) < 0 and k(p3, p4, p1) * k(p3, p4, p2) < 0
for m in mats:
    N = [n for n in nodes if n.mat is m]; L = [l for l in links if l[0].mat is m]; PR = {k[1]: v for k, v in props.items() if k[0] is m}
    lit = m.name.endswith("_Lit"); cut = m.p.get("blend_mode") == "BLEND_MASKED"
    check(("MP_BASE_COLOR" in PR and "MP_ROUGHNESS" in PR and m.p.get("used_with_niagara_mesh_particles")) if lit else ("MP_EMISSIVE_COLOR" in PR and ("MP_OPACITY_MASK" if cut else "MP_OPACITY") in PR and ("MP_OPACITY" in PR) != cut), m.name + ": material pins wired")
    if lit: check(not any("VertexColor" in type(n).__name__ for n in N), m.name + ": no Vertex Color (masks on a rock)")
    if m.p.get("used_with_niagara_sprites"): check(any("DepthFade" in type(n).__name__ for n in N) != ("_Ground" in m.name), m.name + ": Depth Fade, except flat on the ground")
    check(m.p.get("used_with_niagara_sprites") or m.p.get("used_with_niagara_mesh_particles"), m.name + ": usage flag")
    used = {id(n.p["declaration"]) for n in N if "declaration" in n.p} | {id(l[0]) for l in L} | {id(v[0]) for v in PR.values()}
    lost = [type(n).__name__ for n in N if id(n) not in used and "Comment" not in type(n).__name__]
    check(not lost or lost == ["MaterialExpressionTextureSample"], m.name + ": unused nodes " + ", ".join(lost))
    check(all(a.x < b.x for a, _, b, _ in L), m.name + ": every wire goes left to right")
    seg = [((a.x + W, a.y + 40), (b.x, b.y + 40)) for a, _, b, _ in L] + [((a.x + W, a.y + 40), (0, {"MP_BASE_COLOR": 0, "MP_ROUGHNESS": 100, "MP_EMISSIVE_COLOR": 40, "MP_OPACITY": 120, "MP_OPACITY_MASK": 140, "MP_WORLD_POSITION_OFFSET": 400}[p])) for p, (a, _) in PR.items()]
    cr = [(seg[i], seg[j]) for i, j in itertools.combinations(range(len(seg)), 2) if cross(seg[i], seg[j])]
    check(not cr, m.name + f": {len(cr)} crossing wires {cr}")
check(len(nanite_off) == len([a for a in assets.values() if isinstance(a, StaticMesh)]), "Nanite off on every mesh")
check(normals_kept == nanite_off, "Recompute Normals off on every mesh")
check(not warnings, "no warning from the script: " + " | ".join(warnings))
print(f"{os.path.basename(zp)}: {len(files)} files, {len(mats)} materials, {txt.count('EMITTER  ')} emitters, {len(fails)} problem(s)")
sys.exit(1 if fails else 0)
