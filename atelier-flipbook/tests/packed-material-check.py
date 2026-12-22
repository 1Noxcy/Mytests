"""v107: runs the _import_unreal.py of a packed-mask export against a fake `unreal` module and checks the material it builds.
   python3 -I tests/packed-material-check.py /tmp/packed-test/<name>.zip
   Checks: texture settings (Masks, sRGB off), one Texture Sample in Masks, a Named Reroute per used channel in R G B A order,
   Emissive / Opacity / Refraction wired, every wire goes left to right, and no two wires cross. Does NOT prove the Unreal API names:
   only Unreal can (pas encore testé dans Unreal)."""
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
          "MaterialExpressionLinearInterpolate"]:
    setattr(u, n, mk(n))
class Enum:
    def __getattr__(self, k): return k
for n in ["TextureCompressionSettings", "TextureGroup", "TextureAddress", "BlendMode", "MaterialShadingModel", "MaterialSamplerType", "MaterialProperty"]:
    setattr(u, n, Enum())
class Texture2D(Obj): pass
class Material(Obj): pass
class MaterialInstanceConstant(Obj): pass
u.Texture2D, u.Material, u.MaterialInstanceConstant = Texture2D, Material, MaterialInstanceConstant
u.MaterialFactoryNew = u.MaterialInstanceConstantFactoryNew = lambda: None
class Task(Obj): pass
u.AssetImportTask = Task
class Tools:
    def import_asset_tasks(self, tasks):
        for t in tasks:
            path = "/Game/VFX/Textures/" + os.path.splitext(os.path.basename(t.p["filename"]))[0]
            assets[path] = Texture2D(path); t.p["imported_object_paths"] = [path]
    def create_asset(self, name, dest, cls, f):
        a = cls(dest + "/" + name); assets[dest + "/" + name] = a; return a
u.AssetToolsHelpers = types.SimpleNamespace(get_asset_tools=lambda: Tools())
u.EditorAssetLibrary = types.SimpleNamespace(load_asset=lambda p: assets[p], save_asset=lambda p: True, does_asset_exist=lambda p: p in assets)
def create_expr(mat, cls, x, y):
    e = cls(); e.x, e.y = x, y; nodes.append(e); return e
named, warnings = set(), []
def out_names(e):
    named.add(id(e)); return []
def connect(a, ao, b, bi):
    assert a in nodes and b in nodes, "wire to a node that was not made"
    if type(a).__name__ == "MaterialExpressionDynamicParameter" and ao and id(a) not in named: return False   # like UE 5.8.4: no output name on a new node
    links.append((a, ao, b, bi)); return True
def connect_prop(a, ao, prop):
    assert prop not in props, "material pin wired twice: " + prop
    props[prop] = (a, ao); return True
u.MaterialEditingLibrary = types.SimpleNamespace(create_material_expression=create_expr, connect_material_expressions=connect, connect_material_property=connect_prop,
    get_material_expression_output_names=out_names, recompile_material=lambda m: None, delete_all_material_expressions=lambda m: None, set_material_instance_parent=lambda mi, m: mi.set_editor_property("parent", m))
u.log = lambda s: print("  [unreal]", s); u.log_warning = lambda s: (warnings.append(s), print("  [unreal warning]", s))
sys.modules["unreal"] = u

zp = sys.argv[1]
tmp = tempfile.mkdtemp(); zipfile.ZipFile(zp).extractall(tmp)
py = [f for f in os.listdir(tmp) if f.endswith("_import_unreal.py")][0]
src = open(os.path.join(tmp, py), encoding="utf-8").read()
exec(compile(src, py, "exec"), {"__file__": os.path.join(tmp, py), "__name__": "__main__"})

fails = []
def check(ok, msg):
    print(("ok   " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)

texs = [a for a in assets.values() if isinstance(a, Texture2D)]
packed = [t for t in texs if t.p.get("compression_settings") == "TC_MASKS"]
check(len(packed) == 1 and packed[0].p.get("srgb") is False, "packed texture imported with Masks and sRGB off")
mats = [a for a in assets.values() if isinstance(a, Material)]
check(len(mats) == 1, "one material made: " + ", ".join(m.name for m in mats))
m = mats[0].p if mats else {}
check(m.get("blend_mode") == "BLEND_TRANSLUCENT" and m.get("shading_model") == "MSM_UNLIT" and m.get("used_with_niagara_sprites") is True, "Translucent, Unlit, Used with Niagara Sprites")
mis = [a for a in assets.values() if isinstance(a, MaterialInstanceConstant)]
check(len(mis) == 1 and mis[0].p.get("parent") is (mats[0] if mats else None), "material instance with the material as parent: " + ", ".join(x.name for x in mis))
ts = [n for n in nodes if type(n).__name__ in ("MaterialExpressionTextureSample", "MaterialExpressionParticleSubUV")]
check(len(ts) == 1 and ts[0].p.get("sampler_type") == "SAMPLERTYPE_MASKS" and ts[0].p.get("texture") is (packed[0] if packed else None), "one texture sample, Sampler Type Masks, on the packed texture")
decl = [n for n in nodes if type(n).__name__ == "MaterialExpressionNamedRerouteDeclaration"]
dl = [(l[1], l[2].p.get("name"), l[2].y) for l in links if l[2] in decl]
print("     reroutes:", ", ".join(f"{c} -> {nm}" for c, nm, _ in dl))
check(len(dl) == len(decl) and [c for c, _, _ in dl] == sorted([c for c, _, _ in dl], key="RGBA".index) and [y for *_, y in dl] == sorted(y for *_, y in dl), "one Named Reroute per used channel, R G B A from top to bottom")
usages = [n for n in nodes if type(n).__name__ == "MaterialExpressionNamedRerouteUsage"]
check(all(n.p.get("declaration") in decl for n in usages), f"{len(usages)} reroute usages, each pointing to a declaration")
for pin in ["MP_EMISSIVE_COLOR", "MP_OPACITY"]:
    check(pin in props, pin + " wired")
expected_refr = any(nm == "Distortion" for _, nm, _ in dl)
check(("MP_REFRACTION" in props) == expected_refr, "MP_REFRACTION wired" if expected_refr else "no Refraction (no distortion channel)")
used = {id(l[0]) for l in links} | {id(v[0]) for v in props.values()}
dangling = [type(n).__name__ for n in nodes if id(n) not in used and type(n).__name__ not in ("MaterialExpressionComment", "MaterialExpressionTextureSample", "MaterialExpressionParticleSubUV", "MaterialExpressionNamedRerouteDeclaration")]
check(not dangling, "every node feeds something" + (": " + ", ".join(dangling) if dangling else ""))
check(all(l[0].x < l[2].x for l in links), "every wire goes left to right")
# wires as straight segments from the source (right side ~ x + 160) to the target (x); material root at x = 0
W = 160
seg = [((a.x + W, a.y + 40), (b.x, b.y + 40)) for a, _, b, _ in links] + [((a.x + W, a.y + 40), (0, {"MP_EMISSIVE_COLOR": 40, "MP_OPACITY": 120, "MP_REFRACTION": 400}[p])) for p, (a, _) in props.items()]
def cross(s, t):
    (p1, p2), (p3, p4) = s, t
    if p1 == p3 or p1 == p4 or p2 == p3 or p2 == p4: return False   # same pin
    d = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    return d(p1, p2, p3) * d(p1, p2, p4) < 0 and d(p3, p4, p1) * d(p3, p4, p2) < 0
cr = [(i, j) for i, j in itertools.combinations(range(len(seg)), 2) if cross(seg[i], seg[j])]
check(not cr, f"no crossing wires ({len(seg)} wires)" + (f": {len(cr)} crossings" if cr else ""))
check(not warnings, "no warning from the script" + (": " + " | ".join(warnings) if warnings else ""))
if len(sys.argv) > 2:   # optional: draw the layout as an SVG to look at it
    X0, Y0 = -2400, -800
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="2700" height="1600" style="background:#1b1b1b;font:13px sans-serif">']
    for n in nodes:
        k = type(n).__name__.replace("MaterialExpression", "")
        if k == "Comment":
            out.append(f'<rect x="{n.x-X0}" y="{n.y-Y0}" width="{n.p["size_x"]}" height="{n.p["size_y"]}" fill="#ffffff10" stroke="#888"/><text x="{n.x-X0+8}" y="{n.y-Y0+18}" fill="#ddd">{n.p["text"]}</text>')
        else:
            lab = n.p.get("name") or n.p.get("parameter_name") or (n.p["declaration"].p.get("name") if "declaration" in n.p else "")
            out.append(f'<rect x="{n.x-X0}" y="{n.y-Y0}" width="{W}" height="80" rx="4" fill="#2d3a4a" stroke="#9cf"/><text x="{n.x-X0+6}" y="{n.y-Y0+20}" fill="#fff">{k}</text><text x="{n.x-X0+6}" y="{n.y-Y0+40}" fill="#fc6">{lab}</text>')
    out.append(f'<rect x="{-X0}" y="{-Y0}" width="180" height="460" fill="#333" stroke="#fff"/><text x="{-X0+6}" y="{-Y0+20}" fill="#fff">Material</text>')
    for (a, b) in seg:
        out.append(f'<line x1="{a[0]-X0}" y1="{a[1]-Y0}" x2="{b[0]-X0}" y2="{b[1]-Y0}" stroke="#7f7" stroke-width="2"/>')
    out.append("</svg>"); open(sys.argv[2], "w").write("".join(out)); print("layout drawn:", sys.argv[2])
print(f"{len(nodes)} expressions, {len(links)} wires, material pins: {', '.join(props)}")
sys.exit(1 if fails else 0)
