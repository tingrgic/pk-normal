"""Turns the hung shirt into what the site loads. Usage: python bake.py SHIRT.npz OUT_DIR

Writes shirt.glb (still to be packed, see docs/sponsors.md), shirt-normal.webp (seams, hems, stitching),
shirt-shade.webp (shadows baked with Cycles), crest.webp (the embroidery: slope, height, cover) and spots.json.
"""
import json
import math
import os
import re
import sys
import numpy as np
import bpy
import addon_utils
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from garment import *

data = np.load(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
x, uv, tri, face, part = (data[k] for k in ("x", "uv", "tri", "face", "part"))
ring, bottom, neck_front = float(data["ring"]), float(data["bottom"]), float(data["neck_front"])
names = list(data["names"])
FL, FR, BACK, STRIP_, SL, SR, COL = range(7)
# A collar is worn turned over, so what shows is its other side.
over = part == COL
tri[over], face[over] = tri[over][:, ::-1], face[over][:, ::-1]
used, face = np.unique(face, return_inverse=True); face = face.reshape(-1, 3); x = x[used]

CREST = ((0.108, 0.512), (0.081, 0.081 * 520 / 1200))

# ---- where each piece lies on the texture, in metres
SIDE = 1.17
place = {FL: (0.294, 0.008), FR: (0.294, 0.008), BACK: (0.880, 0.008), SL: (0.200, 0.855), SR: (0.590, 0.855), COL: (0.040, 1.000), STRIP_: (0.84, 0.215)}
shift = np.array([place[p] for p in range(7)])


def atlas(p, q):
    return (np.asarray(p) + shift[q]) / SIDE


# ---- a light pass over the points, so single triangles do not show
links = [[] for _ in x]
edge_faces = {}
for t, f in enumerate(face):
    for k in range(3):
        a, b = f[k], f[(k + 1) % 3]
        edge_faces.setdefault((min(a, b), max(a, b)), []).append((t, k))
        links[a].append(b); links[b].append(a)
border = {i for e, fs in edge_faces.items() if len(fs) == 1 for i in e}
means = [np.unique(l) for l in links]
for amount in (0.45, -0.46, 0.45, -0.46):
    x = x + amount * np.array([(x[l].mean(0) - x[i]) if i not in border else np.zeros(3) for i, l in enumerate(means)])


def point_normals(points, faces):
    n = np.zeros_like(points)
    c = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
    for k in range(3):
        np.add.at(n, faces[:, k], c)
    return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


normal = point_normals(x, face[~over])
normal_collar = point_normals(x, face[over])
normal_of = lambda v, q: normal_collar[v] if q == COL else normal[v]

# ---- corners become vertices of their own where the pattern has a seam
key, corner = {}, np.zeros_like(tri)
P, N, UV, PART = [], [], [], []
for t in range(len(tri)):
    for k in range(3):
        q = part[t]; w = uv[tri[t, k]]
        name = (face[t, k], q if q > 1 else 0, round(w[0], 5), round(w[1], 5))
        if name not in key:
            key[name] = len(P); P.append(x[face[t, k]]); N.append(normal_of(face[t, k], q)); UV.append(atlas(w, q)); PART.append(q)
        corner[t, k] = key[name]
P, N, UV, PART = map(lambda a: list(a), (P, N, UV, PART))
faces = [tuple(c) for c in corner]; face_part = list(part)

# ---- cloth has an edge: every open border is turned in
turned = {}
for (a, b), fs in edge_faces.items():
    if len(fs) != 1:
        continue
    t, k = fs[0]
    i, j, o = corner[t, k], corner[t, (k + 1) % 3], corner[t, (k + 2) % 3]
    q = part[t]
    va, vb = uv[tri[t, k]], uv[tri[t, (k + 1) % 3]]
    away = np.cross(x[face[t, (k + 1) % 3]] - x[face[t, k]], normal_of(face[t, k], q)); away /= np.linalg.norm(away) + 1e-12
    flat = (vb - va) / (np.linalg.norm(vb - va) + 1e-12); flat_away = np.array([flat[1], -flat[0]])
    hem = (q <= BACK and abs(va[1]) < 1e-6 and abs(vb[1]) < 1e-6) or (q in (SL, SR) and va[1] < -SLEEVE + 1e-4 and vb[1] < -SLEEVE + 1e-4)
    for v in (i, j):
        turned.setdefault((v, bool(hem), q), []).append((away, flat_away))
    turned.setdefault("faces", []).append((i, j, bool(hem), q))
rings = {}
for name, dirs in turned.items():
    if name == "faces":
        continue
    v, hem, q = name
    away = np.mean([d[0] for d in dirs], 0); away /= np.linalg.norm(away); flat_away = np.mean([d[1] for d in dirs], 0); flat_away /= np.linalg.norm(flat_away)
    thick = 0.0026 if hem else 0.0020 if q == COL else 0.0016
    deep = 0.020 if hem else 0.004
    ids = []
    for off_n, off_a, off_uv, face_to in ((-0.5, 0.42, 0, "away"), (-1.0, 0.0, 0, "back"), (-1.05, -deep / thick, -deep, "back")):
        ids.append(len(P))
        P.append(P[v] + thick * (off_n * N[v] + off_a * away)); N.append({"away": away, "back": -N[v]}[face_to]); UV.append(UV[v] + flat_away * off_uv / SIDE); PART.append(q)
    rings[name] = ids
for i, j, hem, q in turned["faces"]:
    a, b = [i] + rings[(i, hem, q)], [j] + rings[(j, hem, q)]
    for k in range(3):
        faces += [(b[k], a[k], a[k + 1]), (b[k], a[k + 1], b[k + 1])]; face_part += [q, q]
P, N, UV, PART, faces, face_part = map(np.array, (P, N, UV, PART, faces, face_part))

# ---- how much light reaches the inside of each point
tree = BVHTree.FromPolygons(P.tolist(), faces.tolist())
rng = np.random.default_rng(3)
r1, r2 = rng.random(40), rng.random(40)
hemi = np.c_[np.sqrt(r1) * np.cos(2 * np.pi * r2), np.sqrt(r1) * np.sin(2 * np.pi * r2), np.sqrt(1 - r1)]
inner = np.zeros(len(P))
for i in range(len(P)):
    n = -N[i]; a = np.array([1, 0, 0]) if abs(n[0]) < 0.8 else np.array([0, 1, 0])
    t1 = np.cross(n, a); t1 /= np.linalg.norm(t1); t2 = np.cross(n, t1)
    rays = hemi @ np.stack([t1, t2, n]); at = Vector(P[i] + n * 0.004)
    inner[i] = np.mean([tree.ray_cast(at, Vector(d), 0.8)[0] is None for d in rays])


# ---- Blender: mesh, baked shade
bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable("cycles")
scene = bpy.context.scene


def mesh(name, points, tris, normals, layers, colour=None):
    m = bpy.data.meshes.new(name); m.from_pydata(np.asarray(points).tolist(), [], np.asarray(tris).tolist()); m.update()
    m.polygons.foreach_set("use_smooth", [True] * len(m.polygons))
    loops = np.zeros(len(m.loops), np.int32); m.loops.foreach_get("vertex_index", loops)
    for i, layer in enumerate(layers):
        l = m.uv_layers.new(name="UV%d" % i); l.uv.foreach_set("vector", np.asarray(layer)[loops].ravel())
    if colour is not None:
        c = m.color_attributes.new("Color", "BYTE_COLOR", "POINT"); c.data.foreach_set("color_srgb", np.c_[colour, colour, colour, np.ones(len(colour))].ravel())
    m.normals_split_custom_set_from_vertices(np.asarray(normals).tolist())
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    return o


if "--no-shade" not in sys.argv:
    # Only what faces out is baked; the turned-in edges share its place on the texture and just cast shade.
    first = np.arange(len(faces)) < len(tri)
    cloth = mesh("bake_cloth", P, faces[first & (face_part != COL)], N, [UV])
    collar_o = mesh("bake_collar", P, faces[first & (face_part == COL)], N, [UV])
    rim_o = mesh("bake_rim", P, faces[~first], N, [UV])
    size = 1024
    image = bpy.data.images.new("shade", size, size, alpha=True, float_buffer=True)
    image.generated_color = (0, 0, 0, 0)
    material = bpy.data.materials.new("bake"); material.use_nodes = True
    node = material.node_tree.nodes.new("ShaderNodeTexImage"); node.image = image; material.node_tree.nodes.active = node
    scene.render.engine = "CYCLES"; scene.cycles.samples = 96; scene.cycles.device = "CPU"
    scene.world = bpy.data.worlds.new("w"); scene.world.light_settings.distance = 0.16
    scene.render.bake.margin = 10
    for o in (cloth, collar_o):
        o.data.materials.append(material)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (cloth, collar_o):
        o.select_set(True)
    bpy.context.view_layer.objects.active = cloth
    bpy.ops.object.bake(type="AO")
    pixels = np.array(image.pixels[:], np.float32).reshape(size, size, 4)[::-1]
    baked = pixels[:, :, 3] > 0.5
    print("baked share of the texture", baked.mean().round(3))
    near = distance_transform_edt(~baked, return_distances=False, return_indices=True)
    shade = gaussian_filter(pixels[:, :, 0][near[0], near[1]], 0.8)
    for o in (cloth, collar_o, rim_o):
        bpy.data.objects.remove(o)
else:
    shade = np.ones((1024, 1024), np.float32)

mesh("cloth", P, faces[face_part != COL], N, [UV], inner)
mesh("collar", P, faces[face_part == COL], N, [UV], inner)

# ---- seams and stitches, drawn on the flat pattern as height
R = 2048
mm = SIDE * 1000 / R                    # millimetres per pixel
height = np.zeros((R, R), np.float32)
grid_x, grid_y = np.meshgrid((np.arange(R) + 0.5) / R * SIDE, (np.arange(R) + 0.5) / R * SIDE)


def line(points, q, closed=False):
    """Distance to a line on the pattern and the way along it, both in millimetres, near the line only."""
    pts = (np.asarray(points) + shift[q])
    best, along = np.full((R, R), 99.0, np.float32), np.zeros((R, R), np.float32)
    total = 0.0
    for a, b in zip(pts[:-1], pts[1:]):
        l = np.linalg.norm(b - a)
        lo, hi = np.minimum(a, b) - 0.008, np.maximum(a, b) + 0.008
        i0, i1 = np.clip((np.array([lo[0], hi[0]]) / SIDE * R).astype(int), 0, R); j0, j1 = np.clip((np.array([lo[1], hi[1]]) / SIDE * R).astype(int), 0, R)
        gx, gy = grid_x[j0:j1, i0:i1] - a[0], grid_y[j0:j1, i0:i1] - a[1]
        d = (b - a) / (l + 1e-12)
        s = np.clip(gx * d[0] + gy * d[1], 0, l)
        dist = np.hypot(gx - s * d[0], gy - s * d[1]) * 1000
        near = dist < best[j0:j1, i0:i1]
        best[j0:j1, i0:i1][near] = dist[near]; along[j0:j1, i0:i1][near] = (total + s[near]) * 1000
        total += l
    return best, along


def seam(points, q, width=1.6, depth=0.5):
    d, s = line(points, q)
    height[:] -= depth * np.exp(-(d / width) ** 2)
    pucker = np.sin(s * 0.55 + 1.7 * np.sin(s * 0.13)) * 0.10 * np.exp(-((d - 5) / 5) ** 2)
    height[:] += pucker


def stitch(points, q, pitch=2.9):
    d, s = line(points, q)
    height[:] -= 0.34 * np.exp(-(d / 1.0) ** 2)
    on = np.clip(np.cos(s / pitch * 2 * np.pi) * 2 + 1.1, 0, 1)
    height[:] += 0.42 * on * np.exp(-(d / 0.42) ** 2)


outline = {}
for q in range(7):
    ids = np.where(part == q)[0]
    count = {}
    for t in ids:
        for k in range(3):
            a, b = int(tri[t, k]), int(tri[t, (k + 1) % 3])
            count.setdefault((min(a, b), max(a, b)), []).append((a, b))
    outline[q] = [uv[list(e[0])] for e in count.values() if len(e) == 1]
split = -STRIP / 2
for q in (FL, FR, BACK, SL, SR):
    keep = [e for e in outline[q] if not (abs(e[0][0] - split) < 1e-6 and abs(e[1][0] - split) < 1e-6 and q <= FR) and not (abs(e[0][1]) < 1e-6 and abs(e[1][1]) < 1e-6 and q <= BACK) and not (q >= SL and max(e[0][1], e[1][1]) < -SLEEVE + 1e-4)]
    mask = Image.new("L", (R, R), 255); draw = ImageDraw.Draw(mask)
    for e in keep:
        draw.line([tuple(((p + shift[q]) / SIDE * R)) for p in e], fill=0, width=1)
    d = distance_transform_edt(np.array(mask)) * mm
    height -= 0.55 * np.exp(-(d / 1.5) ** 2)
    noise = gaussian_filter(np.random.default_rng(q).standard_normal((R, R)), 7); noise /= noise.std()
    height += noise * 0.11 * np.exp(-((d - 4) / 6) ** 2)
for q in (FL, BACK):
    a, b = (-CHEST, CHEST)
    stitch([(a, 0.021), (b, 0.021)], q)
for q in (SL, SR):
    stitch([(-CUFF - 0.004, -SLEEVE + 0.021), (CUFF + 0.004, -SLEEVE + 0.021)], q)
half = STRIP / 2; low = neck_front - PLACKET; box = low + 0.026
stitch([(-half + 0.002, neck_front + 0.004), (-half + 0.002, low), (half - 0.001, low), (half - 0.001, neck_front)], FL)
stitch([(-half + 0.002, box), (half - 0.001, box)], FL)
edge_line, _ = line([(-half, bottom), (-half, low - 0.001), (half + 0.001, low - 0.001), (half + 0.001, neck_front)], FL)
px, py = grid_x - shift[FL][0], grid_y - shift[FL][1]
raised = ((px > -half) & (px < half + 0.001) & (py > low - 0.001) & (py < neck_front + 0.01)).astype(np.float32)
height += gaussian_filter(raised, 0.8) * 0.9
for u in (-half + 0.0025, half - 0.0025):
    stitch([(u, bottom - 0.002), (u, neck_front + 0.006)], STRIP_)
for v in (neck_front - 0.015 - 0.052, neck_front - 0.015 - 0.104):      # buttonholes, seen as a short thick ridge beside the button
    d, _ = line([(0.0035, v), (0.0105, v)], FL)
    height += 0.5 * np.exp(-((d - 0.9) / 0.6) ** 2) - 0.6 * np.exp(-(d / 0.5) ** 2)
back_half = NECK_X
stitch([(u, LENGTH - NECK_BACK - 0.012 + 0.05 * (u / back_half) ** 2 * 0.3) for u in np.linspace(-back_half, back_half, 30)], BACK)

gx = np.gradient(height, axis=1) / mm; gy = np.gradient(height, axis=0) / mm
bump = np.stack([-gx, -gy, np.ones_like(gx)], -1); bump /= np.linalg.norm(bump, axis=-1, keepdims=True)
flip_v = lambda a: a[::-1]
Image.fromarray(np.clip(flip_v(bump) * 127.5 + 127.5, 0, 255).astype(np.uint8)).save(out + "/shirt-normal.webp", quality=84, method=6)

# ---- the embroidery: every stroke is a satin stitch, threads laid across it
svg = open(os.path.join(here, "../../src/hidden/sponsors/jersey/crest.svg")).read()
W, H, K = 1200, 520, 2
cover, lift = np.zeros((H * K // 2, W * K // 2), np.float32), np.zeros((H * K // 2, W * K // 2), np.float32)
yy, xx = np.meshgrid(np.arange(cover.shape[0]) + 0.5, np.arange(cover.shape[1]) + 0.5, indexing="ij")
xx, yy = xx * W / cover.shape[1], yy * H / cover.shape[0]
order = 0
for path in re.findall(r'd="([^"]+)"', svg):
    pts, at = [], None
    for op, args in re.findall(r"([MLCZ])([^MLCZ]*)", path):
        v = [float(n) for n in re.findall(r"-?[\d.]+", args)]
        if op == "M": at = np.array(v); pts.append(at)
        elif op == "L":
            for i in range(0, len(v), 2): pts.append(np.array(v[i:i + 2])); at = pts[-1]
        elif op == "C":
            for i in range(0, len(v), 6):
                pts += list(bezier(at, v[i:i + 2], v[i + 2:i + 4], v[i + 4:i + 6], 24)[1:]); at = pts[-1]
    best, along = np.full(cover.shape, 1e3, np.float32), np.zeros(cover.shape, np.float32); total = 0
    for a, b in zip(pts[:-1], pts[1:]):
        l = np.linalg.norm(b - a); d = (b - a) / (l + 1e-9)
        s = np.clip((xx - a[0]) * d[0] + (yy - a[1]) * d[1], 0, l); r = np.hypot(xx - a[0] - s * d[0], yy - a[1] - s * d[1])
        m = r < best; best[m] = r[m]; along[m] = total + s[m]; total += l
    rough = 0.8 * np.sin(along * 1.05 + order) + 0.6 * np.sin(along * 0.53)          # thread ends make the edge uneven
    body_ = np.clip((11.6 + rough - best) / 1.6, 0, 1)
    thread = 0.72 + 0.28 * np.cos(along * 2 * np.pi / 4.6)
    round_ = np.sqrt(np.clip(1 - (best / 13.5) ** 2, 0, 1))
    top = body_ * round_ * thread
    lift = np.maximum(lift, top); cover = np.maximum(cover, body_); order += 1
sx_, sy_ = -np.gradient(gaussian_filter(lift, 0.7), axis=1) * 3.2, np.gradient(gaussian_filter(lift, 0.7), axis=0) * 3.2
long_ = np.sqrt(sx_ ** 2 + sy_ ** 2 + 1)
crest = np.stack([sx_ / long_ * 127.5 + 127.5, sy_ / long_ * 127.5 + 127.5, lift * 255, cover * 255], -1)
Image.fromarray(crest.astype(np.uint8), "RGBA").save(out + "/crest.webp", quality=88, method=6, exact=True)

hollow = np.clip(1 + gaussian_filter(np.minimum(height, 0), 1.2) * 0.75, 0.3, 1)
small = np.array(Image.fromarray(np.clip(flip_v(hollow) * 255, 0, 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS)) / 255
letters = np.zeros((1024, 1024), np.float32)
cw, ch = CREST[1]; ox, oy = (np.array(CREST[0]) + shift[FL] - np.array(CREST[1]) / 2) / SIDE * 1024
stamp = np.array(Image.fromarray((cover * 255).astype(np.uint8)).resize((round(cw / SIDE * 1024), round(ch / SIDE * 1024)), Image.LANCZOS)) / 255
top_ = 1024 - round(oy) - stamp.shape[0]
letters[top_:top_ + stamp.shape[0], round(ox):round(ox) + stamp.shape[1]] = stamp
small = small * (1 - 0.55 * np.clip(gaussian_filter(letters, 1.6), 0, 1))
Image.fromarray(np.clip(shade * small * 255, 0, 255).astype(np.uint8)).save(out + "/shirt-shade.webp", quality=82, method=6)

# ---- the places for a sponsor, cut from the same cloth
SPOTS = {  # piece, middle, size, in metres on the pattern
    "crest": (FL, *CREST),
    "chest": (FR, (-0.114, 0.510), (0.100, 0.064)),
    "sleeveLeft": (SL, (0.0, -0.030), (0.095, 0.075)),
    "sleeveRight": (SR, (0.0, -0.030), (0.095, 0.075)),
    "backTop": (BACK, (0.0, 0.560), (0.280, 0.075)),
    "backMiddle": (BACK, (0.0, 0.370), (0.300, 0.180)),
    "backBottom": (BACK, (0.0, 0.120), (0.280, 0.080)),
}
info = {}
FLATTER = 0.75   # how much of what the folds do to a print on the back is evened out, so that a circle stays a circle
for name, (q, mid, size_) in SPOTS.items():
    mid, size_ = np.array(mid), np.array(size_)
    allowed = (part == q) | ((part <= 1) & (q <= 1))
    place = uv.copy()
    if q == BACK:
        ids = np.unique(tri[allowed]); weld = np.zeros(len(uv), int); weld[tri[allowed].ravel()] = face[allowed].ravel()
        ids = ids[(np.abs(uv[ids] - mid) < size_ * 0.8).all(1)]
        seen = np.c_[-x[weld[ids]][:, 0], x[weld[ids]][:, 2]]; seen -= seen.mean(0)      # from straight behind
        flat = uv[ids] - uv[ids].mean(0); straight = seen * (seen[:, 1] @ flat[:, 1]) / (seen[:, 1] @ seen[:, 1]) + uv[ids].mean(0)
        away = np.clip(np.abs(uv[ids] - mid) / size_ - 0.5, 0, 0.3).max(1) / 0.3
        place[ids] += (straight - uv[ids]) * FLATTER * (1 - away)[:, None]
    local = (place[tri] - mid) / size_ + 0.5
    hit = allowed & (local[:, :, 0].max(1) > 0) & (local[:, :, 0].min(1) < 1) & (local[:, :, 1].max(1) > 0) & (local[:, :, 1].min(1) < 1)
    t = np.where(hit)[0]
    ids, back_ = np.unique(tri[t], return_inverse=True)
    weld = np.zeros(len(uv), int); weld[tri[t].ravel()] = face[t].ravel()
    pos, nor = x[weld[ids]], normal[weld[ids]]
    mesh("spot_" + name, pos + nor * 0.0004, back_.reshape(-1, 3), nor, [(place[ids] - mid) / size_ + 0.5, atlas(uv[ids], q)])
    centre = np.argmin(np.linalg.norm(uv[ids] - mid, axis=1))
    corners = [np.argmin(np.linalg.norm((place[ids] - mid) / size_ + 0.5 - c, axis=1)) for c in ((0, 1), (1, 1), (1, 0), (0, 0))]
    to_y_up = lambda p: [round(float(v), 4) for v in (p[0], p[2], -p[1])]
    info[name] = {"at": to_y_up(pos[centre]), "normal": to_y_up(nor[np.linalg.norm(uv[ids] - mid, axis=1) < 0.03].mean(0)), "size": size_.round(4).tolist(), "corners": [to_y_up(pos[c]) for c in corners]}

# ---- buttons: four holes, a raised rim
def button():
    r = 0.0056
    circle = lambda c, rad, n: [(c[0] + rad * math.cos(a), c[1] + rad * math.sin(a)) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    pts, con = [], []
    def loop(points):
        first = len(pts); pts.extend(points); con.extend([(first + i, first + (i + 1) % len(points)) for i in range(len(points))]); return list(range(first, len(pts)))
    rim = loop(circle((0, 0), r, 36))
    for rad in (0.0051, 0.0044, 0.0036): loop(circle((0, 0), rad, 36))
    holes = [loop(circle((0.00125 * sx, 0.00125 * sy), 0.00062, 10)) for sx in (-1, 1) for sy in (-1, 1)]
    res = delaunay_2d_cdt([Vector(p) for p in pts], con, [], 0, 1e-9)
    flat = np.array([v[:] for v in res[0]]); keep = []
    for f in res[2]:
        c = flat[list(f)].mean(0)
        if not any(np.hypot(c[0] - 0.00125 * sx, c[1] - 0.00125 * sy) < 0.00060 for sx in (-1, 1) for sy in (-1, 1)):
            keep.append(f if np.cross(np.r_[flat[f[1]] - flat[f[0]], 0], np.r_[flat[f[2]] - flat[f[0]], 0])[2] > 0 else (f[0], f[2], f[1]))
    rr = np.hypot(flat[:, 0], flat[:, 1])
    z = np.interp(rr, [0, 0.0034, 0.0044, 0.0051, 0.0056], [0.0013, 0.0013, 0.0021, 0.0020, 0.0014])
    top = np.c_[flat, z]; tris = list(keep); verts = top.tolist()
    old = {o: n for n, os_ in enumerate(res[3]) for o in os_}
    for ids, depth, sign in [(rim, 0.0002, 1)] + [(h_, 0.0002, -1) for h_ in holes]:
        ids = [old[i] for i in ids]; first = len(verts)
        for i in ids: verts.append([top[i][0], top[i][1], top[i][2]])
        for i in ids: verts.append([top[i][0], top[i][1], depth])
        n = len(ids)
        for i in range(n):
            a, b = first + i, first + (i + 1) % n
            quad = [(a, a + n, b + n), (a, b + n, b)] if sign > 0 else [(a, b + n, a + n), (a, b, b + n)]
            tris += quad
    return np.array(verts), np.array(tris)


pattern_tree = {}
def on_cloth(q, u, v):
    if q not in pattern_tree:
        ids = np.where(part == q)[0]
        pattern_tree[q] = (ids, BVHTree.FromPolygons(np.c_[uv, np.zeros(len(uv))].tolist(), tri[ids].tolist()))
    ids, tree_ = pattern_tree[q]
    p, _, i, _ = tree_.find_nearest(Vector((u, v, 0)))
    a, b, c = uv[tri[ids[i]]]; w = np.linalg.solve(np.array([[a[0], b[0], c[0]], [a[1], b[1], c[1]], [1, 1, 1]]), [p[0], p[1], 1])
    return w @ x[face[ids[i]]], w @ normal[face[ids[i]]]


bv, bt = button()
all_p, all_t, thread_p, thread_t = [], [], [], []
for q, v in ((STRIP_, neck_front - 0.015), (STRIP_, neck_front - 0.015 - 0.052), (FL, neck_front - 0.015 - 0.104)):
    p, n = on_cloth(q, 0.0, v); up, _ = on_cloth(q, 0.0, v + 0.006); n /= np.linalg.norm(n)
    up = up - p; up -= (up @ n) * n; up /= np.linalg.norm(up); side = np.cross(up, n)
    turn = 0.3 + 0.5 * len(all_p); side, up = side * math.cos(turn) + up * math.sin(turn), up * math.cos(turn) - side * math.sin(turn)
    M = np.stack([side, up, n]); base = p + n * (0.0012 if q == FL else 0.0006)
    all_t.append(bt + sum(map(len, all_p))); all_p.append(base + bv @ M)
    for sx, sy in ((1, 1), (1, -1)):                # two crossed threads
        a, b = np.array([-0.00125 * sx, -0.00125 * sy]), np.array([0.00125 * sx, 0.00125 * sy]); d = (b - a) / np.linalg.norm(b - a); w = np.array([-d[1], d[0]]) * 0.0004
        v_ = np.array([[*(a - w), 0.0009], [*(a + w), 0.0009], [*(a * 0.6 - w), 0.0019], [*(a * 0.6 + w), 0.0019], [*(b * 0.6 - w), 0.0019], [*(b * 0.6 + w), 0.0019], [*(b - w), 0.0009], [*(b + w), 0.0009]])
        thread_t.append(np.array([(i, i + 2, i + 1) if i % 2 == 0 else (i, i + 1, i + 2) for i in range(6)]) + sum(map(len, thread_p))); thread_p.append(base + v_ @ M)
for name, ps, ts in (("buttons", all_p, all_t), ("thread", thread_p, thread_t)):
    ps, ts = np.concatenate(ps), np.concatenate(ts)
    mesh(name, ps, ts, point_normals(ps, ts), [np.zeros((len(ps), 2))])

lo, hi = P.min(0), P.max(0)
info["bounds"] = {"min": [round(float(v), 4) for v in (lo[0], lo[2], -hi[1])], "max": [round(float(v), 4) for v in (hi[0], hi[2], -lo[1])]}
json.dump(info, open(out + "/spots.json", "w"), indent=1)
bpy.ops.export_scene.gltf(filepath=out + "/shirt.glb", export_format="GLB", export_normals=True, export_texcoords=True, export_materials="NONE",
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True, export_apply=False, export_animations=False)
bpy.ops.wm.save_as_mainfile(filepath=out + "/shirt.blend")
print("vertices", len(P), "triangles", len(faces), {f: os.path.getsize(out + "/" + f) for f in os.listdir(out)})
