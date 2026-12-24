"""v140: rebuilds the animation the way Unreal will (rest mesh of the .fbx + VAT_P texture, read through UV channel 1, VAT_Min to VAT_Max of the script)
   and compares it with what the app shows. python3 tests/vat-check.py /tmp/xp/FX_<name>.zip /tmp/xp/vat_<effect>.json   (needs pip install ufbx numpy)"""
import sys, zipfile, json, struct, zlib, re, ast, tempfile, os
import numpy as np, ufbx

def png(data):
    i, w, h, depth, idat = 8, 0, 0, 0, b""
    while i < len(data):
        n, kind = struct.unpack(">I4s", data[i:i + 8]); body = data[i + 8:i + 8 + n]; i += 12 + n
        if kind == b"IHDR": w, h, depth, color = struct.unpack(">IIBB", body[:10]); assert color == 6, "RGBA expected"
        if kind == b"IDAT": idat += body
    raw = zlib.decompress(idat); bpp = 4 * depth // 8; row = w * bpp; out = np.zeros((h, row), np.uint8)
    for y in range(h):
        f = raw[y * (row + 1)]; line = np.frombuffer(raw, np.uint8, row, y * (row + 1) + 1); up = out[y - 1] if y else np.zeros(row, np.uint8)
        if f == 0: out[y] = line
        elif f == 2: out[y] = line + up
        else:
            cur = bytearray(row)
            for x in range(row):
                a = cur[x - bpp] if x >= bpp else 0; b = int(up[x]); c = int(up[x - bpp]) if x >= bpp else 0
                if f == 1: q = a
                elif f == 3: q = (a + b) >> 1
                else: p = a + b - c; pa, pb, pc = abs(p - a), abs(p - b), abs(p - c); q = a if pa <= pb and pa <= pc else b if pb <= pc else c
                cur[x] = (int(line[x]) + q) & 255
            out[y] = np.frombuffer(bytes(cur), np.uint8)
    return out.view(">u2").reshape(h, w, 4).astype(float) / 65535 if depth == 16 else out.reshape(h, w, 4) / 255.0

z = zipfile.ZipFile(sys.argv[1]); names = {os.path.basename(n): n for n in z.namelist()}; py = z.read(next(n for n in z.namelist() if n.endswith("_import_unreal.py"))).decode()
vats = ast.literal_eval(re.search(r"^VATS = (\[.*?^\])", py, re.S | re.M).group(1)); shown = json.load(open(sys.argv[2])); bad = 0
for name, tp, tn, frames, lo, hi in vats:
    with tempfile.NamedTemporaryFile(suffix=".fbx") as t:
        t.write(z.read(names[name + ".fbx"])); t.flush(); scene = ufbx.load_file(t.name); m = scene.meshes[0]
        P = np.array([tuple(v) for v in m.vertices]) [:, [0, 2, 1]]          # the file is Y up: Unreal reads X, Z, Y (Z up, then Y turned around)
        idx = np.array(list(m.vertex_indices)); uv1 = m.uv_sets[1].vertex_uv; V = [tuple(v) for v in uv1.values]; U = np.array([V[i] for i in uv1.indices])
    T = png(z.read(names[tp])); N = png(z.read(names[tn])); assert T.shape[0] == frames
    col = np.zeros(len(P), int); col[idx] = np.floor(U[:, 0] * T.shape[1]).astype(int); lo, hi = np.array(lo), np.array(hi)
    best = None
    for s in shown:
        if s["frames"] != frames or len(s["shots"][0]["p"]) != 3 * T.shape[1]: continue
        e = max(np.abs(P + lo + T[q["f"]][col][:, :3] * (hi - lo) - np.array(q["p"]).reshape(-1, 3)[col]).max() for q in s["shots"])
        best = (e, s["key"]) if best is None or e < best[0] else best
    n = np.linalg.norm(N[..., :3] * 2 - 1, axis=-1); step = (hi - lo).max() / 2048
    ok = best is not None and best[0] < 0.06 and abs(n - 1).max() < 0.03; bad += not ok
    print(("ok   " if ok else "FAIL ") + f"{name}: {T.shape[1]} vertices x {frames} frames, farthest vertex {best and round(best[0], 4)} cm from the app, half float step up to {step:.2f} cm")
sys.exit(1 if bad else 0)
