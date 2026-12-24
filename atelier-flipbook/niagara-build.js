/* v137: the Python file that goes with every export of an effect. It builds the Niagara System in Unreal 5.8 from the values of the .txt (first tried in UE 5.8.4 on the effects of the v136) */
window.AF = window.AF || {};
AF.niagaraPy = String.raw`# VFX All-in-One: builds the whole Niagara System from the values of the *_Niagara.txt file.
# Called by *_import_unreal.py. Needs two plugins shipped with Unreal 5.8 (experimental, off by default): "Niagara Toolsets" and "Toolset Registry".
import unreal, json, math, re, time

SET = "NiagaraToolsets.NiagaraToolset_System"
EU, P, U = "EmitterUpdateScript", "ParticleSpawnScript", "ParticleUpdateScript"
NE, V3T = "/Script/NiagaraEditor.", "/Script/CoreUObject.Vector3f"


COST = {}


def tool(name, **args):
    t = time.time()
    r = unreal.ToolsetRegistry.execute_tool(SET, name, json.dumps(args))
    k = COST.setdefault(name, [0, 0.0]); k[0] += 1; k[1] += time.time() - t
    if not r.is_complete:
        raise RuntimeError(name + ": no immediate answer")
    if r.error:
        raise RuntimeError(name + ": " + r.error[:260])
    v = json.loads(r.value) if r.value else None
    return v["returnValue"] if isinstance(v, dict) and "returnValue" in v else v


def st(path, value): return {"struct": {"refPath": path}, "value": value}
def f(x): return st("/Script/Niagara.NiagaraFloat", {"value": float(x)})
def i(x): return st("/Script/Niagara.NiagaraInt32", {"value": int(float(x))})
def b(x): return st("/Script/Niagara.NiagaraBool", {"value": -1 if x else 0})
def v2(x, y): return st("/Script/CoreUObject.Vector2f", {"x": x, "y": y})
def v3(x, y, z): return st(V3T, {"x": x, "y": y, "z": z})
def hlsl(s): return st(NE + "NiagaraExt_StackInputData_HlslExpression", {"hlslExpression": s})
def dyn(path): return st(NE + "NiagaraExt_StackInputData_DynamicInput", {"dynamicInputAsset": {"refPath": "/Niagara/DynamicInputs/%s.%s" % (path, path.split("/")[-1])}})
def data(d): return st(NE + "NiagaraExt_StackInputData_DataInterface", {"propertyValues": json.dumps(d)})
def enum(path, n):
    k = path.split("/")[-1]
    return st(NE + "NiagaraExt_StackInputData_Enum", {"enum": {"refPath": "/Niagara/Enums/%s.%s" % (path, k)}, "enumName": "%s::NewEnumerator%d" % (k, n)})


def curve(keys):
    return {"keys": [{"interpMode": "RCIM_Linear", "tangentMode": "RCTM_Auto", "tangentWeightMode": "RCTWM_WeightedNone", "time": t, "value": v,
                      "arriveTangent": 0, "arriveTangentWeight": 0, "leaveTangent": 0, "leaveTangentWeight": 0} for t, v in keys],
            "defaultValue": 3.4028234663852886e+38, "preInfinityExtrap": "RCCE_Constant", "postInfinityExtrap": "RCCE_Constant"}


def nums(s): return [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", s)]
def pairs(s): return [(float(a), float(c)) for a, c in re.findall(r"\(([-\d.]+), ([-\d.]+)\)", s)]
def rng(s):
    m = re.search(r"(-?[\d.]+) to (-?[\d.]+)", s)
    return (float(m[1]), float(m[2])) if m else None


def place(s):   # "X, Y, Z", or "X = a + b × (Emitter.LoopedAge - d), Y = .., Z = .." for an emitter that moves forward
    if "LoopedAge" not in s: return v3(*nums(s))
    v = nums(re.sub(r"Emitter\.LoopedAge - ", "", re.sub(r"\(Make.*?\)", "", s))); d = v[2] if len(v) == 5 else 0.0
    return hlsl("float3(%f+%f*max(Emitter.LoopedAge-%f,0.0),%f,%f)" % (v[0], v[1], d, v[-2], v[-1]))


class Block(dict):
    """A module of the .txt; remembers the lines that were read, to list those that were not applied."""
    def __init__(s, name): super().__init__(); s.name, s.used = name, set()
    def __getitem__(s, k): s.used.add(k); return super().__getitem__(k)
    def get(s, k, d=None): s.used.add(k); return super().get(k, d)


def parse(text):
    out = []
    for blk in re.split(r"(?m)^EMITTER  ", text.replace("\r", ""))[1:]:
        L, mods = blk.split("\n"), []
        for l in L[1:]:
            if re.match(r"  \S", l): mods.append(Block(l.strip()))
            else:
                q = re.match(r"    (\S.*?):\s+(\S.*)$", l)
                if q and mods: mods[-1][q[1]] = q[2].strip()
        out.append((re.sub(r"\W", "_", L[0].strip()), mods))
    return out


class Emitter:
    def __init__(s, path, name, errs, label=None): s.p, s.n, s.errs, s.label = path, name, errs, label or name
    def ref(s, sc="", m="", inp=(), idx=-1):
        return {"system": {"refPath": s.p}, "emitterName": s.n, "scriptName": sc, "moduleName": m, "rendererIndex": idx, "inputNameStack": list(inp)}
    def go(s, label, fn):
        try: return fn()
        except Exception as e: s.errs.append("%s/%s: %s" % (s.label, label, str(e)[:260]))
    def set(s, sc, m, inp, v):
        inp = [inp] if isinstance(inp, str) else inp
        return s.go(m + "/" + "/".join(inp), lambda: tool("SetStackInputData", stackInputRef=s.ref(sc, m, inp), inputData=v))
    def add(s, sc, path):
        r = s.go("+" + path, lambda: tool("AddModule", moduleLocationRef=s.ref(sc), moduleAsset={"refPath": "/Niagara/Modules/%s.%s" % (path, path.split("/")[-1])}))
        return r["moduleName"] if r else path.split("/")[-1]
    def rm(s, sc, m): s.go("-" + m, lambda: tool("RemoveModule", moduleToRemove=s.ref(sc, m)))
    def var(s, sc, name, v):   # Set Parameters: made with a null vector, then the real value (an expression is refused at creation)
        r = s.go(name, lambda: tool("AddSetParametersModule", moduleLocationRef=s.ref(sc), parameters=[{"variable": {"name": name, "type": {"classStructOrEnum": {"refPath": V3T}}}, "defaultValue": v3(0, 0, 0)}]))
        if r: s.set(sc, r["moduleName"], name, v)
    # one value, or "a to b" -> Random Range
    def num(s, sc, m, inp, text):
        r = rng(text)
        if not r: return s.set(sc, m, inp, f(nums(text)[0]))
        if sc == U: return s.set(sc, m, inp, hlsl("lerp(%f,%f,Particles.MaterialRandom)" % r))  # drawn once per particle
        s.set(sc, m, inp, dyn("UniformRange/V2/RandomRangeFloat"))
        s.set(sc, m, [inp, "Minimum"], f(r[0])); s.set(sc, m, [inp, "Maximum"], f(r[1]))
    def fcurve(s, sc, m, inp, keys):
        s.set(sc, m, inp, dyn("ValueFromCurve/FloatFromCurve")); s.set(sc, m, [inp, "FloatCurve"], data({"Curve": curve(keys)}))
    def vcurve(s, sc, m, inp, kx, ky, kz):
        s.set(sc, m, inp, dyn("ValueFromCurve/VectorFromCurve")); s.set(sc, m, [inp, "VectorCurve"], data({"XCurve": curve(kx), "YCurve": curve(ky), "ZCurve": curve(kz)}))
    def ccurve(s, sc, m, inp, r, g, bl, a):
        s.set(sc, m, inp, dyn("ValueFromCurve/ColorFromCurve")); s.set(sc, m, [inp, "ColorCurve"], data({"RedCurve": curve(r), "GreenCurve": curve(g), "BlueCurve": curve(bl), "AlphaCurve": curve(a)}))
    def rend(s, props, idx=0): s.go("renderer", lambda: tool("SetRendererData", renderer=s.ref(idx=idx), rendererData={"propertyValues": json.dumps(props)}))


def repair_textures(folder):
    """Sometimes an imported texture stays on the 32 px placeholder of Unreal, with no message: build it again."""
    for p in unreal.EditorAssetLibrary.list_assets(folder):
        d = unreal.EditorAssetLibrary.find_asset_data(p)
        if str(d.asset_class_path.asset_name) != "Texture2D": continue
        t, w = d.get_asset(), str(d.get_tag_value("Dimensions")).split("x")[0]
        if w.isdigit() and str(t.blueprint_get_size_x()) != w:
            c, T = t.get_editor_property("compression_settings"), unreal.TextureCompressionSettings
            t.set_editor_property("compression_settings", T.TC_DEFAULT if c != T.TC_DEFAULT else T.TC_GRAYSCALE)
            t.set_editor_property("compression_settings", c)
            unreal.log("VFX All-in-One: texture built again: " + t.get_name())


def build(text, assets, folder, name, tpl="SimpleSpriteBurst"):
    """text: the .txt; assets: folder of the imported textures and materials; folder, name: the Niagara System to create."""
    n = len(parse(text))
    with unreal.ScopedSlowTask(n, "VFX All-in-One: %s, %d emitters" % (name, n)) as bar:   # progress bar, the editor does not answer meanwhile
        bar.make_dialog(False)
        return _build(text, assets, folder, name, tpl, bar)


def _build(text, assets, folder, name, tpl, bar):
    t0, errs, todo = time.time(), [], []
    if not unreal.ToolsetRegistry.is_toolset_registered(SET):
        raise RuntimeError("Turn on the plugins Niagara Toolsets and Toolset Registry, then restart Unreal.")
    repair_textures(assets)
    path = "%s/%s.%s" % (folder, name, name)
    A = lambda n: {"refPath": "%s/%s.%s" % (assets, n.strip(), n.strip())}
    # Each change costs more when the system holds more emitters: every emitter is made alone in a temporary system, then copied into the real one.
    tmp = "%s/%s_tmp" % (folder, name); work = "%s.%s_tmp" % (tmp, name)
    if unreal.EditorAssetLibrary.does_asset_exist(tmp): unreal.EditorAssetLibrary.delete_asset(tmp)   # left by a build that was stopped
    def drop(sys, n): tool("RemoveEmitter", emitterToRemove={"system": {"refPath": sys}, "emitterName": n, "scriptName": "", "moduleName": "", "rendererIndex": -1, "inputNameStack": []})
    for s, a in ((path, name), (work, name + "_tmp")):
        tool("CreateNiagaraSystem", assetName=a, assetPath=folder, templateSystem={"refPath": "/Niagara/DefaultAssets/Templates/Systems/RadialBurst.RadialBurst"})
    old = [e["emitterName"] for e in tool("GetSystemSummary", system={"refPath": path})["emitters"]]
    ems = parse(text)
    for idx, (n, M) in enumerate(ems):
        bar.enter_progress_frame(1, "%s: %s (%d / %d)" % (name, n, idx + 1, len(ems)))
        wn = "W" + chr(97 + idx // 26) + chr(97 + idx % 26)   # temporary name: Unreal renumbers a name that ends with a number (Afterimage_1)
        e = Emitter(work, wn, errs, n); IP = "InitializeParticle"; dynm = None
        get = lambda s: next((q for q in M if q.name.startswith(s)), None)
        es, sb, sr, ip, mr, spr = get("Emitter State"), get("Spawn Burst"), get("Spawn Rate"), get("Initialize"), get("Mesh Renderer"), get("Sprite Renderer")
        tool("AddEmitter", system={"refPath": work}, templateEmitter={"refPath": "/Niagara/DefaultAssets/Templates/Emitters/%s.%s" % (tpl, tpl)}, emitterName=wn)
        if idx == 0:
            for o in old: drop(work, o)
        e.go("Local Space", lambda: tool("SetEmitterData", emitter=e.ref(), emitterData={"propertyValues": json.dumps({"bLocalSpace": True})}))   # or the particles do not follow the rotation of the actor
        e.rm(U, "SolveForcesAndVelocity")
        es.get("Life Cycle Mode"); es.get("Local Space")
        e.set(EU, "EmitterState", "Loop Behavior", enum("ENiagara_EmitterStateOptions", 0 if es["Loop Behavior"] == "Infinite" else 1))
        e.set(EU, "EmitterState", "Loop Duration", f(nums(es["Loop Duration"])[0]))
        if es.get("Loop Delay"): e.set(EU, "EmitterState", "UseLoopDelay", b(1)); e.set(EU, "EmitterState", "Loop Delay", f(nums(es["Loop Delay"])[0]))
        bursts = [q for q in M if q.name.startswith("Spawn Burst")]
        for j, q in enumerate(bursts):   # "(1 of 2)", "(2 of 2)": one module per burst
            m = "SpawnBurst_Instantaneous" if j == 0 else e.add(EU, "Emitter/SpawnBurst_Instantaneous")
            e.set(EU, m, "Spawn Count", i(q["Spawn Count"])); e.set(EU, m, "Spawn Time", f(nums(q["Spawn Time"])[0]))
        if not bursts: e.rm(EU, "SpawnBurst_Instantaneous")
        if sr: m = e.add(EU, "Emitter/SpawnRate"); v = nums(sr["Spawn Rate"]); e.set(EU, m, "SpawnRate", hlsl("(Emitter.LoopedAge>=%f && Emitter.LoopedAge<=%f) ? %f : 0.0" % (v[1], v[2], v[0])) if "only from" in sr["Spawn Rate"] else f(v[0]))
        life = nums(ip["Lifetime"]); e.num(P, IP, "Lifetime", ip["Lifetime"])
        sz = ip.get("Sprite Size")
        if sz:
            m = re.match(r"X (.*?) · Y = X × ([\d.]+)", sz)
            if m:
                r, k = rng(m[1]), float(m[2]); e.set(P, IP, "Sprite Size Mode", enum("ENiagara_SizeScaleMode", 4))
                e.set(P, IP, "Sprite Size", hlsl("lerp(%f,%f,rand(1.0))*float2(1.0,%f)" % (r[0], r[1], k)) if r else v2(float(m[1]), float(m[1]) * k))
            else: e.num(P, IP, "Uniform Sprite Size", sz)
        rt = ip.get("Sprite Rotation")
        if rt == "Random": e.set(P, IP, "Sprite Rotation Mode", enum("ENiagara_SpriteRotationMode", 2))
        elif rt and (rng(rt) or nums(rt)[0]): e.set(P, IP, "Sprite Rotation Mode", enum("ENiagara_SpriteRotationMode", 0)); e.num(P, IP, "Sprite Rotation Angle", rt)
        if ip.get("Mesh Scale"): e.set(P, IP, "Mesh Scale Mode", enum("ENiagara_SizeScaleMode", 3)); e.num(P, IP, "Mesh Uniform Scale", ip["Mesh Scale"])
        for q in M:
            N = q.name
            if any(q is z for z in (es, sr, ip, mr, spr)) or N.startswith(("Spawn Burst", "Scroll of the texture")): continue   # Scroll: done by the Panner of the material
            if N.startswith("Shape Location"):
                if q.get("Position offset"): e.set(P, IP, "UsePositionOffset", b(1)); e.set(P, IP, "Position Offset", place(q["Position offset"]))
                else:
                    G = e.add(P, "Spawn/Location/V2/ShapeLocation"); sh = q["Shape Primitive"]
                    if "Ring" in sh:
                        e.set(P, G, "Shape Primitive", enum("Location/ENiagara_LocationShapes", 4)); e.set(P, G, "Ring Radius", f(nums(q["Ring Radius"])[0]))
                        m = re.search(r"Coverage ([\d.]+)", sh); m and e.set(P, G, "Disc Coverage", f(m[1]))
                    elif "Sphere" in sh: e.set(P, G, "Sphere Radius", f(nums(q["Sphere Radius"])[0]))
                    else: todo.append("%s: shape %s" % (n, sh))
                    if q.get("Offset"): e.set(P, G, "Offset Mode", enum("Transforms/ENiagara_OffsetMode", 0)); e.set(P, G, "Offset", place(q["Offset"]))
            elif N == "Initial Mesh Orientation":
                O = e.add(P, "Spawn/Orientation/V3/InitialMeshOrientation"); [q.get(k) for k in list(q)]
                e.set(P, O, "Mesh Orientation Mode", enum("Transforms/ENiagara_MeshOrientationOptions", 7)); e.set(P, O, "Use Rotation Vector", b(1)); e.set(P, O, "Rotation", hlsl("float3(rand(1.0),rand(1.0),rand(1.0))-0.5"))
            elif N == "Add Velocity":
                O = e.add(P, "Spawn/Velocity/AddVelocity"); cone = "Cone" in q["Velocity Mode"]
                e.set(P, O, "Velocity Mode", enum("Utility/ENiagara_VelocityMode", 2 if cone else 1)); e.num(P, O, "Velocity Speed", q["Velocity Speed"])
                if cone: e.set(P, O, "Cone Axis", v3(*nums(q["Cone Axis"]))); e.set(P, O, "Cone Angle", f(nums(q["Cone Angle"])[0]))
                else: e.set(P, O, "Origin Offset", v3(*nums(q["Origin"])))
                if q.get("Scale"): e.var(P, "Particles.Velocity", hlsl("Particles.Velocity*float3(1,1,0)"))
            elif N.startswith("Set Parameters") and "Particles.MaterialRandom" in q: q.get("Particles.MaterialRandom")   # Initialize Particle writes it
            elif N.startswith("Set Parameters") and "Particles.Velocity" in q:
                z = re.search(r"Z × ([\d.]+)", q["Particles.Velocity"]); e.var(P, "Particles.Velocity", hlsl("Particles.Velocity*float3(1.0,1.0,%f)" % (float(z[1]) if z else 0)))
            elif N == "Curl Noise Force":
                t = sum(life) / len(life); O = e.add(U, "Update/Forces/CurlNoiseForce"); [q.get(k) for k in list(q)]; e.set(U, O, "Noise Strength", f(2 * nums(q["Noise Strength"])[0] / t / t))
            elif N == "Gravity Force": O = e.add(U, "Update/Forces/GravityForce"); e.set(U, O, "Gravity", v3(*nums(q["Gravity"])))
            elif N == "Drag": O = e.add(U, "Update/Forces/Drag"); e.set(U, O, "Drag", f(nums(q["Drag"])[0]))
            elif N == "Rotate Around Point":   # the whole path turns around the Z axis of the effect: the module turns the position, the Set Parameters turns the velocity by the same angle
                w = nums(q["Rotation Rate"])[0]; ax = nums(q["Axis"]); O = e.add(U, "Spawn/Location/V2/RotateAroundPoint")
                e.set(U, O, "Rotation Rate", f(w)); e.set(U, O, "Rotation Axis", v3(*ax))
                c = q.get("Center") or next((k["Offset"] for k in M if k.name.startswith("Shape Location") and dict.get(k, "Offset")), "0, 0, 0")   # the center of the layer
                e.set(U, O, "Rotation Center", v3(*(nums(c) if "Looped" not in c else (0, 0, 0))))
                a = "%f*Engine.DeltaTime" % (2 * math.pi * w * (1 if ax[2] >= 0 else -1)); V = "Particles.Velocity"
                e.var(U, V, hlsl("float3({0}.x*cos({1})-{0}.y*sin({1}),{0}.x*sin({1})+{0}.y*cos({1}),{0}.z)".format(V, a)))
            elif N.startswith("Solve"): e.add(U, "Solvers/SolveForcesAndVelocity")
            elif N == "Sprite Rotation Rate": O = e.add(U, "Update/Orientation/SpriteRotationRate"); e.num(U, O, "Rotation Rate", q["Rotation Rate"])
            elif N == "Update Mesh Orientation":
                O = e.add(U, "Update/Orientation/V3/UpdateMeshOrientation"); e.num(U, O, "Rotation Rate", q["Rotation Rate"]); e.set(U, O, "Rotation Vector", v3(*nums(q["Rotation Vector"])))
            elif N == "Scale Sprite Size":
                O = e.add(U, "Update/Size/ScaleSpriteSize"); e.set(U, O, "Scale Sprite Size Mode", enum("SpriteRenderer/ENiagara_ScaleSpriteSize", 0)); e.fcurve(U, O, "Uniform Scale Factor", pairs(q["Curve (time, value)"]))
            elif N == "Scale Mesh Size": O = e.add(U, "Update/Size/ScaleMeshSize"); k = pairs(q["Curve (time, value)"]); e.vcurve(U, O, "Scale Factor", k, k, k)
            elif N.startswith("Color"):
                a, c = nums(q["RGB at 0"]), nums(q["RGB at 1"]); O = e.add(U, "Update/Color/Color")
                e.ccurve(U, O, "Color", *[[(0, a[j]), (1, c[j])] for j in range(3)], pairs(q["Alpha keys"]) if q.get("Alpha keys") else [(0, 1), (1, 1)])
            elif N.startswith("Dynamic"):
                Y = dynm = dynm or e.add(U, "Update/Material/DynamicMaterialParameters"); q.get("Parameter Index")
                for k in list(q):
                    m = re.match(r"(?:Index (\d) )?Param (\d)", k)
                    if not m: q.get(k); continue   # Write Parameter Index 1 = Float: set below
                    g = int(m[1]) if m[1] else 1 if "dissolve" in k else 0
                    if g: e.set(U, Y, "Write Parameter Index %d" % g, enum("Utility/ENiagara_DynamicMaterialParametersInputMode", 1))
                    e.fcurve(U, Y, "Index %d Param %s" % (g, m[2]), pairs(q[k])) if pairs(q[k]) else e.num(U, Y, "Index %d Param %s" % (g, m[2]), q[k])
            elif N == "Sub UV Animation" and not q.get("Mode"): q.get("")   # the material plays the frames with Time
            elif N == "Sub UV Animation":
                rnd = q["Mode"] == "Random"; sc = P if rnd else U; g = nums(q["Manual SubImage Size"]); O = e.add(sc, "Update/SubUV/V2/SubUVAnimation")
                e.set(sc, O, "Define SubUV Setup Manually", enum("SpriteRenderer/ENiagara_AutomaticManual", 1)); e.set(sc, O, "Manual SubImage Size", v2(*g[:2]))
                if not rnd: e.set(sc, O, "Is SubUV Blending Enabled On Renderer", b(1))
                e.set(sc, O, "SubUV Animation Mode", enum("ENiagara_SubUVLookupModeV2", 2 if rnd else 3 if "Loop" in q["Mode"] else 0))
                e.set(sc, O, "UseStartFrame", b(1)); e.set(sc, O, "UseEndFrame", b(1)); e.set(sc, O, "End Frame Range Override", i(nums(q["Start / End Frame"])[1]))
                [q.get(k) for k in ("Playback Mode", "Use Start / End Frame", "Define SubUV Setup Manually", "Blending Enabled On Renderer")]
                if q.get("Play Rate"): e.set(sc, O, "Play Rate", f(nums(q["Play Rate"])[0]))
            else: todo.append("%s: unknown module %s" % (n, N)); [q.get(k) for k in list(q)]
        if mr:
            r = nums(mr["Meshes > Rotation"]) if mr.get("Meshes > Rotation") else None; mr.get("Facing Mode")
            e.go("renderer+", lambda: tool("AddRenderer", newRendererLocation=e.ref(), rendererClass={"refPath": "/Script/Niagara.NiagaraMeshRendererProperties"}))
            e.go("renderer-", lambda: tool("RemoveRenderer", rendererToRemove=e.ref(idx=0)))
            e.rend({"Meshes": [dict({"Mesh": A(mr["Mesh"])}, **({"Rotation": {"roll": r[0], "pitch": r[1], "yaw": r[2]}} if r else {}))], "bOverrideMaterials": True, "OverrideMaterials": [{"ExplicitMat": A(mr["Override Material"])}]})
            if mr.get("Sub Image Size"): g = nums(mr["Sub Image Size"]); e.rend({"SubImageSize": {"x": g[0], "y": g[1]}})
            e.rend({"SortOrderHint": int(nums(mr.get("Sort Order Hint") or str(len(ems) - 1 - idx))[0])})   # the .txt lists the layers from top to bottom
        elif spr:
            o = {"Material": A(spr["Material"]), "SortOrderHint": int(nums(spr.get("Sort Order Hint") or "0")[0])}
            if "Velocity" in (spr.get("Alignment") or ""): o["Alignment"] = "VelocityAligned"
            if "Custom" in (spr.get("Facing Mode") or ""): o["FacingMode"] = "CustomFacingVector"; e.var(P, "Particles.SpriteFacing", v3(0, 0, 1))
            if spr.get("Sub Image Size"): g = nums(spr["Sub Image Size"]); o["SubImageSize"] = {"x": g[0], "y": g[1]}; o["bSubImageBlend"] = spr.get("Sub UV Blending") == "on"
            if spr.get("Pivot in UV Space"): g = nums(spr["Pivot in UV Space"]); o["PivotInUVSpace"] = {"x": g[0], "y": g[1]}
            e.rend(o)
        src = next((x for x in ("%s:%s%s" % (work, wn, k) for k in ("_0", "", "_1", "_2")) if unreal.find_object(None, x)), None)
        real = n; got = None
        if src: got = e.go("copy", lambda: tool("AddEmitter", system={"refPath": path}, templateEmitter={"refPath": src}, emitterName=n))
        else: errs.append(n + ": the finished emitter was not found in the temporary system")
        if idx == 0:
            for o in old: drop(path, o)
        if got: real = got["emitterName"]; Emitter(path, real, errs).rm(U, "ScaleColor")   # done here and not before the copy: without a change in the real system, the copy is not compiled and nothing shows
        if idx < len(ems) - 1: drop(work, wn)
        for q in M: todo += ["%s: %s > %s = %s" % (n, q.name, k, dict.get(q, k)) for k in q if k not in q.used]
    unreal.EditorAssetLibrary.save_asset("%s/%s" % (folder, name))   # waits for the first compilation
    for v in (0.99, 1): e = Emitter(path, real, errs); e.set(U, "Color", "Scale Alpha", f(v))   # one change after it: Unreal compiles the copies again, without it nothing shows
    unreal.EditorAssetLibrary.save_asset("%s/%s" % (folder, name))
    unreal.EditorAssetLibrary.delete_asset(tmp)
    unreal.log("VFX All-in-One: %s built, %d emitters, %.0f s" % (name, len(ems), time.time() - t0)); COST.clear()
    for x in errs: unreal.log_warning("VFX All-in-One: refused by Unreal: " + x)
    for x in todo: unreal.log_warning("VFX All-in-One: to set by hand: " + x)
    return path, errs, todo
`;
