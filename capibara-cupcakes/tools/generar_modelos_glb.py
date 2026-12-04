"""Genera los modelos GLB (capibara, monstruo, cupcake) SIN dependencias externas (solo libreria estandar).
Escribe archivos glTF 2.0 binarios validos: malla + normales + materiales PBR + jerarquia de nodos con nombre.
Uso (desde la raiz del proyecto): python3 tools/generar_modelos_glb.py
Convencion: +Y arriba, todos los personajes miran hacia +Z."""
import json, math, struct, os

# ---------- geometria basica (posiciones, normales, indices) ----------
class Geo:
    def __init__(s): s.p, s.n, s.i = [], [], []
    def quad(s, a, b, c, d, n):
        o = len(s.p); s.p += [a, b, c, d]; s.n += [n] * 4; s.i += [o, o+1, o+2, o, o+2, o+3]
    def merge(s, g):
        o = len(s.p); s.p += g.p; s.n += g.n; s.i += [k + o for k in g.i]

def box(sx, sy, sz):
    x, y, z = sx/2, sy/2, sz/2; g = Geo()
    g.quad((-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z),(0,0,1));   g.quad((x,-y,-z),(-x,-y,-z),(-x,y,-z),(x,y,-z),(0,0,-1))
    g.quad((x,-y,z),(x,-y,-z),(x,y,-z),(x,y,z),(1,0,0));   g.quad((-x,-y,-z),(-x,-y,z),(-x,y,z),(-x,y,-z),(-1,0,0))
    g.quad((-x,y,z),(x,y,z),(x,y,-z),(-x,y,-z),(0,1,0));   g.quad((-x,-y,-z),(x,-y,-z),(x,-y,z),(-x,-y,z),(0,-1,0))
    return g

def cyl(rt, rb, h, seg=16):           # eje Y, centrado; rt=0 -> cono
    g = Geo(); sl = math.atan2(rb - rt, h)
    for k in range(seg):
        a0, a1 = 2*math.pi*k/seg, 2*math.pi*(k+1)/seg
        def v(a, r, y): return (r*math.cos(a), y, r*math.sin(a))
        def nv(a): return (math.cos(a)*math.cos(sl), math.sin(sl), math.sin(a)*math.cos(sl))
        o = len(g.p)
        g.p += [v(a0, rb, -h/2), v(a1, rb, -h/2), v(a1, rt, h/2), v(a0, rt, h/2)]
        g.n += [nv(a0), nv(a1), nv(a1), nv(a0)]; g.i += [o, o+2, o+1, o, o+3, o+2]
        for (r, y, ny) in ((rt, h/2, 1), (rb, -h/2, -1)):
            if r <= 0: continue
            o = len(g.p); g.p += [(0, y, 0), v(a0, r, y), v(a1, r, y)]; g.n += [(0, ny, 0)] * 3
            g.i += [o, o+2, o+1] if ny > 0 else [o, o+1, o+2]
    return g

def sphere(r, la=10, lo=14):
    g = Geo()
    for i in range(la + 1):
        t = math.pi * i / la
        for j in range(lo + 1):
            f = 2 * math.pi * j / lo; n = (math.sin(t)*math.cos(f), math.cos(t), math.sin(t)*math.sin(f))
            g.p.append((n[0]*r, n[1]*r, n[2]*r)); g.n.append(n)
    for i in range(la):
        for j in range(lo):
            a = i*(lo+1)+j; b = a+lo+1; g.i += [a, a+1, b, a+1, b+1, b]
    return g

def place(g, t=(0,0,0), rx=0.0, ry=0.0, rz=0.0, s=(1,1,1)):
    def rot(v):
        x, y, z = v[0]*s[0], v[1]*s[1], v[2]*s[2]
        y, z = y*math.cos(rx) - z*math.sin(rx), y*math.sin(rx) + z*math.cos(rx)
        x, z = x*math.cos(ry) + z*math.sin(ry), -x*math.sin(ry) + z*math.cos(ry)
        x, y = x*math.cos(rz) - y*math.sin(rz), x*math.sin(rz) + y*math.cos(rz)
        return (x, y, z)
    def rotn(v):
        r = rot((v[0]/s[0] if s[0] else 0, v[1]/s[1] if s[1] else 0, v[2]/s[2] if s[2] else 0)); l = math.sqrt(sum(c*c for c in r)) or 1
        return (r[0]/l, r[1]/l, r[2]/l)
    out = Geo(); out.p = [tuple(c + t[k] for k, c in enumerate(rot(v))) for v in g.p]; out.n = [rotn(v) for v in g.n]; out.i = list(g.i)
    return out

# ---------- escritor GLB ----------
def mat(name, rgb, metal=0.0, rough=0.7, emissive=None):
    m = {"name": name, "pbrMetallicRoughness": {"baseColorFactor": [rgb[0], rgb[1], rgb[2], 1.0], "metallicFactor": metal, "roughnessFactor": rough}}
    if emissive: m["emissiveFactor"] = list(emissive)
    return m

def node(name, t=(0,0,0), parts=None, children=None):
    return {"name": name, "t": t, "parts": parts or [], "children": children or []}

def write_glb(path, materials, root):
    bin_, views, accs, meshes, nodes = bytearray(), [], [], [], []
    def pad4():
        while len(bin_) % 4: bin_.append(0)
    def add_view(data, target):
        pad4(); views.append({"buffer": 0, "byteOffset": len(bin_), "byteLength": len(data), "target": target}); bin_.extend(data); return len(views) - 1
    def emit(nd):
        idx = len(nodes); entry = {"name": nd["name"]}; nodes.append(entry)
        if any(nd["t"]): entry["translation"] = [float(c) for c in nd["t"]]
        if nd["parts"]:
            by = {}
            for g, m in nd["parts"]: by.setdefault(m, Geo()).merge(g)
            prims = []
            for m, g in by.items():
                pos = b"".join(struct.pack("<3f", *v) for v in g.p); nor = b"".join(struct.pack("<3f", *v) for v in g.n)
                big = len(g.p) > 65535; ind = struct.pack("<%d%s" % (len(g.i), "I" if big else "H"), *g.i)
                vp, vn, vi = add_view(pos, 34962), add_view(nor, 34962), add_view(ind, 34963)
                mn = [min(v[k] for v in g.p) for k in range(3)]; mx = [max(v[k] for v in g.p) for k in range(3)]
                accs.append({"bufferView": vp, "componentType": 5126, "count": len(g.p), "type": "VEC3", "min": mn, "max": mx}); ap = len(accs) - 1
                accs.append({"bufferView": vn, "componentType": 5126, "count": len(g.n), "type": "VEC3"}); an = len(accs) - 1
                accs.append({"bufferView": vi, "componentType": 5125 if big else 5123, "count": len(g.i), "type": "SCALAR"}); ai = len(accs) - 1
                prims.append({"attributes": {"POSITION": ap, "NORMAL": an}, "indices": ai, "material": m, "mode": 4})
            meshes.append({"name": nd["name"] + "_malla", "primitives": prims}); entry["mesh"] = len(meshes) - 1
        if nd["children"]: entry["children"] = [emit(c) for c in nd["children"]]
        return idx
    emit(root); pad4()
    gltf = {"asset": {"version": "2.0", "generator": "Operacion Extraccion - generar_modelos_glb.py"}, "scene": 0, "scenes": [{"nodes": [0]}],
            "nodes": nodes, "meshes": meshes, "materials": materials, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    total = 12 + 8 + len(js) + 8 + len(bin_)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total)); f.write(struct.pack("<I4s", len(js), b"JSON")); f.write(js)
        f.write(struct.pack("<I4s", len(bin_), b"BIN\x00")); f.write(bin_)
    print("OK", path, len(nodes), "nodos", sum(len(g["primitives"]) for g in meshes), "primitivas", total, "bytes")

R90 = math.pi / 2   # cilindros (eje Y) -> eje Z: rx = 90 grados

# ---------- CAPIBARA (estilo "chibi": cabeza grande, ojos enormes con brillo, mejillas rosadas, patitas cortas) ----------
def capibara():
    M = [mat("pelaje", (0.62, 0.43, 0.26), 0, 0.95), mat("pelaje_oscuro", (0.42, 0.28, 0.17), 0, 0.95), mat("hocico", (0.78, 0.58, 0.40), 0, 0.9),
         mat("nariz_ojos", (0.05, 0.03, 0.03), 0, 0.25), mat("brillo", (1, 1, 1), 0, 0.3, (0.9, 0.9, 0.9)), mat("yuzu", (1.0, 0.66, 0.12), 0, 0.5, (0.4, 0.2, 0.0)),
         mat("panza", (0.86, 0.70, 0.50), 0, 0.95), mat("rubor", (1.0, 0.55, 0.66), 0, 0.8, (0.25, 0.05, 0.08)), mat("oreja_interna", (0.95, 0.65, 0.65), 0, 0.9),
         mat("hoja", (0.3, 0.7, 0.3), 0, 0.8)]
    cuerpo = [(place(sphere(0.34, 14, 20), (0, 0.5, -0.05), s=(1.0, 0.86, 1.35)), 0), (place(sphere(0.3, 10, 14), (0, 0.4, 0.02), s=(0.95, 0.7, 1.3)), 6)]
    cabeza = [(place(sphere(0.30, 16, 22), (0, 0.05, 0.12), s=(1.08, 0.96, 1.0)), 0),
              (place(sphere(0.125, 12, 14), (0, -0.05, 0.37), s=(1.25, 0.8, 0.85)), 2), (place(sphere(0.04, 8, 8), (0, 0.0, 0.47), s=(1.3, 0.9, 0.8)), 3),
              (place(box(0.05, 0.012, 0.01), (0, -0.095, 0.468)), 3)]
    for sx in (-1, 1):
        cabeza += [(place(sphere(0.075, 12, 14), (sx * 0.15, 0.12, 0.35), s=(1, 1.15, 0.8)), 3),                    # ojos grandes
                   (place(sphere(0.026, 8, 8), (sx * 0.15 + 0.022, 0.16, 0.405)), 4), (place(sphere(0.013, 6, 6), (sx * 0.15 - 0.02, 0.09, 0.41)), 4),   # brillos
                   (place(sphere(0.055, 10, 10), (sx * 0.225, 0.0, 0.325), s=(1, 0.65, 0.35)), 7),                    # mejillas rosadas
                   (place(sphere(0.075, 10, 12), (sx * 0.21, 0.31, 0.04), s=(0.85, 0.85, 0.55)), 1),                  # orejas
                   (place(sphere(0.042, 8, 10), (sx * 0.21, 0.31, 0.075), s=(0.85, 0.85, 0.5)), 8)]
    cabeza += [(place(sphere(0.08, 10, 12), (0.0, 0.37, 0.1), s=(1.1, 0.95, 1.1)), 5), (place(box(0.08, 0.012, 0.035), (0.03, 0.46, 0.1), rz=0.5), 9)]   # yuzu con hojita
    pata = lambda: [(place(box(0.15, 0.27, 0.15), (0, -0.135, 0)), 0), (place(box(0.16, 0.05, 0.18), (0, -0.265, 0.02)), 1)]
    raiz = node("Capibara", children=[node("Cuerpo", parts=cuerpo), node("Cabeza", (0, 0.62, 0.40), cabeza),
        node("PataDI", (-0.19, 0.30, 0.27), pata()), node("PataDD", (0.19, 0.30, 0.27), pata()),
        node("PataTI", (-0.19, 0.30, -0.30), pata()), node("PataTD", (0.19, 0.30, -0.30), pata())])
    write_glb("assets/models/capibara.glb", M, raiz)

# ---------- MONSTRUITO ----------
def monstruo():
    M = [mat("piel_monstruo", (0.45, 0.2, 0.62), 0, 0.85), mat("panza_monstruo", (0.72, 0.5, 0.82), 0, 0.9), mat("ojo", (1, 1, 1), 0, 0.3),
         mat("pupila", (0.9, 0.1, 0.1), 0, 0.4, (0.5, 0.0, 0.0)), mat("cuerno", (0.97, 0.86, 0.4), 0, 0.6), mat("dientes", (0.98, 0.98, 0.95), 0, 0.5),
         mat("boca", (0.15, 0.02, 0.06), 0, 0.8), mat("pua", (0.3, 0.12, 0.45), 0, 0.9)]
    cuerpo = [(place(sphere(0.7, 14, 20), (0, 0.85, 0), s=(1, 1.05, 0.95)), 0), (place(sphere(0.5, 10, 14), (0, 0.7, 0.3), s=(1, 1, 0.7)), 1)]
    for sx in (-1, 1):
        cuerpo += [(place(sphere(0.2, 10, 12), (sx * 0.26, 1.2, 0.52)), 2), (place(sphere(0.095, 8, 10), (sx * 0.26, 1.2, 0.69)), 3),
                   (place(cyl(0.0, 0.1, 0.35, 8), (sx * 0.38, 1.82, 0.0), rz=-sx * 0.35), 4)]
    cuerpo += [(place(box(0.42, 0.16, 0.1), (0, 0.78, 0.62)), 6)]
    for k in range(-2, 3): cuerpo.append((place(cyl(0.0, 0.05, 0.14, 6), (k * 0.17, 0.74, 0.665), rx=R90 * 0.0, s=(1, 1, 1)), 5))
    for k in range(5): cuerpo.append((place(cyl(0.0, 0.1, 0.28, 6), (math.sin(k * 1.3) * 0.35, 1.55 - k * 0.18, -0.62 - 0.02 * k), rx=-R90 * 0.8), 7))
    brazo = lambda: [(place(sphere(0.14, 8, 10), (0, -0.16, 0), s=(1, 1.7, 1)), 0), (place(sphere(0.13, 8, 10), (0, -0.4, 0.04)), 1)]
    pie = lambda: [(place(sphere(0.19, 8, 10), (0, -0.05, 0.1), s=(1, 0.7, 1.4)), 0)]
    raiz = node("Monstruo", children=[node("Cuerpo", parts=cuerpo), node("BrazoI", (-0.66, 1.0, 0.08), brazo()), node("BrazoD", (0.66, 1.0, 0.08), brazo()),
        node("PieI", (-0.3, 0.2, 0.0), pie()), node("PieD", (0.3, 0.2, 0.0), pie())])
    write_glb("assets/models/monstruo.glb", M, raiz)

# ---------- CUPCAKE ----------
def cupcake():
    M = [mat("papel", (0.95, 0.45, 0.62), 0, 0.8), mat("crema_rosa", (1.0, 0.72, 0.82), 0, 0.5), mat("crema_blanca", (1.0, 0.96, 0.92), 0, 0.5),
         mat("cereza", (0.85, 0.05, 0.1), 0.0, 0.25, (0.25, 0.0, 0.0)), mat("chispa_amarilla", (1, 0.9, 0.2), 0, 0.5), mat("chispa_azul", (0.3, 0.6, 1), 0, 0.5), mat("chispa_verde", (0.4, 0.9, 0.4), 0, 0.5)]
    P = [(place(cyl(0.2, 0.14, 0.24, 18), (0, 0.12, 0)), 0), (place(cyl(0.21, 0.21, 0.09, 18), (0, 0.285, 0)), 1), (place(cyl(0.165, 0.17, 0.09, 18), (0, 0.375, 0)), 2),
         (place(cyl(0.11, 0.12, 0.09, 16), (0, 0.46, 0)), 1), (place(cyl(0.0, 0.08, 0.1, 12), (0, 0.56, 0)), 2), (place(sphere(0.055, 10, 10), (0, 0.64, 0)), 3)]
    for k in range(9):
        a = k * 0.7; r = 0.17 if k % 2 else 0.2; y = 0.38 if k % 2 else 0.335
        P.append((place(box(0.05, 0.015, 0.015), (r * math.cos(a), y + 0.05, r * math.sin(a)), ry=a), 4 + k % 3))
    write_glb("assets/models/cupcake.glb", M, node("Cupcake", parts=P))

if __name__ == "__main__":
    os.makedirs("assets/models", exist_ok=True); capibara(); monstruo(); cupcake()
