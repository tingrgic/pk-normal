"""Cuts, sews and hangs the shirt. Usage: python shirt.py OUT.npz [edge length in mm]"""
import math
import sys
import time
import numpy as np
from garment import *
from garment import _solve

out = sys.argv[1]
h = float(sys.argv[2]) / 1000 if len(sys.argv) > 2 else 0.009
started = time.time()
C, HALF = CHEST, STRIP / 2
under, bottom = LENGTH - ARMHOLE, LENGTH - NECK_FRONT - OPEN


def steps(line, scale=1.0):
    return max(1, round(length(np.asarray(line, float)) / (h * scale)))


def cut(line, n=None):
    return divide(line, n or steps(line))


# ---- pattern
tip = (SHOULDER[0], LENGTH - SHOULDER[1])
neck = np.array(bezier((NECK_X, LENGTH), (NECK_X - 0.004, LENGTH - 0.045), (0.050, LENGTH - NECK_FRONT), (0, LENGTH - NECK_FRONT)))
neck_at = lambda u: np.interp(abs(u), neck[::-1, 0], neck[::-1, 1])
flip = lambda line: np.asarray(line) * [-1, 1]
back_neck = np.array(bezier((NECK_X, LENGTH), (NECK_X - 0.012, LENGTH - 0.016), (0.040, LENGTH - NECK_BACK), (0, LENGTH - NECK_BACK)))
hole_front = bezier((C, under), (C - 0.052, under + 0.006), (SHOULDER[0] - 0.034, under + 0.080), tip)
hole_back = bezier((C, under), (C - 0.046, under + 0.008), (SHOULDER[0] - 0.018, under + 0.085), tip)
n_front, n_back = steps(hole_front), steps(hole_back)


def cap(width):
    return np.array(bezier((0, CAP), (0.46 * width, CAP), (0.50 * width, 0.004), (width, 0)))


def fit(target):                       # the sleeve head is eased to the armhole's own length
    lo, hi = 0.1, 0.35
    for _ in range(50):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if length(cap(mid)) < target else (lo, mid)
    return lo


wide_front, wide_back = fit(length(hole_front) * 1.01), fit(length(hole_back) * 1.01)
n_side = steps([(0, 0), (0, under)])
n_shoulder = steps([tip, (NECK_X, LENGTH)])
n_under = steps([(0, 0), (0, SLEEVE)])
seam = -HALF
top = (seam, float(neck_at(seam)))
n_open, n_closed = steps([(seam, bottom), top]), steps([(seam, 0), (seam, bottom)])
neck_side = neck                                  # shoulder to the middle of the front
neck_right = np.concatenate([[top], flip(neck[neck[:, 0] > HALF])[::-1]])
middle = [(0, float(neck_at(0))), (-HALF / 2, float(neck_at(HALF / 2))), top]

front_left = Panel("front_left", [
    ("hem", cut([(seam, 0), (C, 0)])), ("side", cut([(C, 0), (C, under)], n_side)), ("hole", cut(hole_front, n_front)),
    ("shoulder", cut([tip, (NECK_X, LENGTH)], n_shoulder)), ("neck", cut(neck_side)), ("neck_end", cut(middle)),
    ("open", cut([top, (seam, bottom)], n_open)), ("closed", cut([(seam, bottom), (seam, 0)], n_closed))], h)
front_right = Panel("front_right", [
    ("hem", cut([(-C, 0), (seam, 0)])), ("closed", cut([(seam, 0), (seam, bottom)], n_closed)), ("open", cut([(seam, bottom), top], n_open)),
    ("neck", cut(neck_right)), ("shoulder", cut([(-NECK_X, LENGTH), flip(tip)], n_shoulder)),
    ("hole", cut(flip(hole_front)[::-1], n_front)), ("side", cut([(-C, under), (-C, 0)], n_side))], h)
strip = Panel("strip", [
    ("bottom", cut([(-HALF, bottom), (HALF, bottom)])), ("free", cut([(HALF, bottom), (HALF, top[1])], n_open)),
    ("neck_end", cut([(HALF, top[1]), (HALF / 2, float(neck_at(HALF / 2))), (0, float(neck_at(0)))])), ("neck", cut(middle)),
    ("open", cut([top, (seam, bottom)], n_open))], h)
back = Panel("back", [
    ("hem", cut([(-C, 0), (C, 0)])), ("side_right", cut([(C, 0), (C, under)], n_side)), ("hole_right", cut(hole_back, n_back)),
    ("shoulder_right", cut([tip, (NECK_X, LENGTH)], n_shoulder)), ("neck", cut(np.concatenate([back_neck, flip(back_neck)[::-1][1:]]))),
    ("shoulder_left", cut([(-NECK_X, LENGTH), flip(tip)], n_shoulder)), ("hole_left", cut(flip(hole_back)[::-1], n_back)),
    ("side_left", cut([(-C, under), (-C, 0)], n_side))], h)


def sleeve(name, right, left):          # right and left are widths as seen from outside
    n_right, n_left = (n_front, n_back) if right == wide_front else (n_back, n_front)
    return Panel(name, [
        ("cuff", cut([(-CUFF, -SLEEVE), (CUFF, -SLEEVE)])), ("under_right", cut([(CUFF, -SLEEVE), (right, 0)], n_under)),
        ("cap_right", cut(cap(right)[::-1], n_right)), ("cap_left", cut(flip(cap(left)), n_left)),
        ("under_left", cut([(-left, 0), (-CUFF, -SLEEVE)], n_under))], h)


sleeve_left = sleeve("sleeve_left", wide_back, wide_front)      # on the wearer's left arm the front is on the viewer's left
sleeve_right = sleeve("sleeve_right", wide_front, wide_back)
around = np.concatenate([[0], np.cumsum([length(front_left.uv[front_left.edge["neck"]]), length(back.uv[back.edge["neck"]]),
                                         length(front_right.uv[front_right.edge["neck"]])])])
ring = around[-1]


def stand(s):                           # height of the fold; it dies away towards the placket
    return 0.007 + (COLLAR_STAND - 0.007) * np.sin(np.pi * np.clip(s / ring, 0, 1)) ** 0.8


outer = COLLAR_STAND + COLLAR_FALL
slant = 0.026
edge = np.linspace(ring + slant, -slant, 200)
fall = np.c_[edge, COLLAR_POINT + (outer - COLLAR_POINT) * np.clip(np.minimum(edge + slant, ring + slant - edge) / 0.09, 0, 1) ** 0.7]
counts = [len(front_left.edge["neck"]) - 1, len(back.edge["neck"]) - 1, len(front_right.edge["neck"]) - 1]
collar = Panel("collar", [
    *[("n%d" % i, cut([(around[i], 0), (around[i + 1], 0)], counts[i])) for i in range(3)],
    ("end_right", cut([(ring, 0), (ring + slant, COLLAR_POINT)])), ("outer", cut(fall)), ("end_left", cut([(-slant, COLLAR_POINT), (0, 0)]))], h,
    [("fold", cut([(s, float(stand(s))) for s in np.linspace(0.012, ring - 0.012, 80)]))])

shirt = Cloth()
for piece in (front_left, front_right, back, strip, sleeve_left, sleeve_right, collar):
    shirt.add(piece, None)
shirt.sew(front_left, "closed", front_right, "closed", True)
shirt.sew(strip, "open", front_right, "open", True)
shirt.sew(front_left, "side", back, "side_left", True)
shirt.sew(front_right, "side", back, "side_right", True)
shirt.sew(front_left, "shoulder", back, "shoulder_left", True)
shirt.sew(front_right, "shoulder", back, "shoulder_right", True)
shirt.sew(front_left, "hole", sleeve_left, "cap_left", True)
shirt.sew(back, "hole_left", sleeve_left, "cap_right", True)
shirt.sew(front_right, "hole", sleeve_right, "cap_right", True)
shirt.sew(back, "hole_right", sleeve_right, "cap_left", True)
for side in (sleeve_left, sleeve_right):
    shirt.sew(side, "under_left", side, "under_right", True)
for i, (piece, key) in enumerate([(front_left, "neck"), (back, "neck"), (front_right, "neck")]):
    # The collar runs from the wearer's left placket, round the back, to the right; the pieces are cut the other way.
    shirt.sew(piece, key, collar, "n%d" % i, True)
shirt.close()

# ---- where the cloth starts: round the body, arms raised
OPEN_LEFT, OPEN_RIGHT, OPEN_STRIP = (0.036, -0.075, 1.446), (-0.055, -0.075, 1.447), (-0.028, -0.080, 1.459)
ARM0, ARM1 = math.radians(52), math.radians(13)
start = np.zeros((shirt.count, 3))
panel_of = np.concatenate([[i] * len(u) for i, u in enumerate([front_left.uv, front_right.uv, back.uv, strip.uv, sleeve_left.uv, sleeve_right.uv, collar.uv])])
for i, (uv, part) in enumerate(zip(shirt.uv, panel_of)):
    u, v = uv
    if part <= 3:
        side = 1 if part == 2 else -1
        x = -u if part == 2 else u
        a = u / C * math.pi / 2
        rise = np.clip((v - under + 0.03) / (LENGTH - under + 0.03 - 0.05 * min(1, abs(u) / SHOULDER[0])), 0, 1)
        flat = math.sin(a) * 0.215 * (1 if part != 2 else -1)
        deep = 0.172 * math.sqrt(max(0, math.cos(a)))
        k = rise ** 1.5
        start[i] = (flat * (1 - k) + x * 1.03 * k, side * deep * (1 - rise ** 2.2) + 0.012 + (0.006 if part == 3 else 0), HEM_Z + v + 0.030)
    elif part <= 5:
        s = 1 if part == 4 else -1
        width = CUFF + (wide_front + wide_back) / 2 * (v + SLEEVE) / SLEEVE - CUFF * (v + SLEEVE) / SLEEVE if v < 0 else (wide_front + wide_back) / 2
        phi = (u / width) * math.pi * s     # zero on top of the arm, growing towards the back
        r = width / math.pi
        axis = np.array([math.sin(ARM0), 0, -math.cos(ARM0)]); up = np.array([math.cos(ARM0), 0, math.sin(ARM0)]); behind = np.array([0, 1, 0])
        p = np.array([0.150, 0.006, 1.452]) + axis * (CAP - v) * 1.0 + r * (up * math.cos(phi) + behind * math.sin(phi))
        start[i] = p * [s, 1, 1]
x = np.zeros((shirt.points, 3)); done = np.zeros(shirt.points, bool)
for i in range(shirt.count):
    k = shirt.weld[i]
    if not done[k] and panel_of[i] != 6:
        x[k] = start[i]; done[k] = True

fold_ids = shirt.weld[shirt.at["collar"] + np.array(collar.edge["fold"])]
creased = {(min(a, b), max(a, b)) for a, b in zip(fold_ids[:-1], fold_ids[1:])}
x[~done] = np.c_[np.arange((~done).sum()) * 0.1 + 50, np.zeros(((~done).sum(), 2))]      # the collar waits aside
print("points", shirt.points, "triangles", len(shirt.tri), "neck ring %.3f" % ring, "sleeve width %.3f" % (wide_front + wide_back), "%.1fs" % (time.time() - started), flush=True)
DT = 1 / 60 / 14


foot = np.where(strip.uv[:, 1] < bottom + 0.012)[0]
under_left = np.array([np.argmin(np.linalg.norm(front_left.uv - strip.uv[i], axis=1)) for i in foot])
tacks = (shirt.weld[shirt.at["strip"] + foot], shirt.weld[shirt.at["front_left"] + under_left],
         np.hypot(np.linalg.norm(front_left.uv[under_left] - strip.uv[foot], axis=1), np.where(strip.uv[foot, 0] < seam + 1e-4, 0, 0.005)))
tacks = tuple(t[tacks[0] != tacks[1]] for t in tacks)
corner_left = shirt.weld[shirt.at["front_left"] + front_left.edge["open"][0]]
corner_right = shirt.weld[shirt.at["front_right"] + front_right.edge["open"][-1]]
corner_strip = shirt.weld[shirt.at["strip"] + strip.edge["free"][-1]]


def open_up(x, amount):
    """Two buttons are undone and the neck lies open: its corners are drawn to the sides, on the chest."""
    for k, to in ((corner_left, OPEN_LEFT), (corner_right, OPEN_RIGHT), (corner_strip, OPEN_STRIP)):
        goal = np.array(to)
        while body(*goal, ARM1, PROFILE) < 0.006:
            goal[1] -= 0.001
        x[k] = x[k] + (goal - x[k]) * amount


inner = np.where(strip.uv[:, 0] > seam + 1e-4)[0]
behind = np.array([np.argmin(np.linalg.norm(front_left.uv - strip.uv[i], axis=1)) for i in inner])
inner_foot = strip.uv[inner, 1] < bottom + 0.012


def tuck(x, only_foot=True):
    """Men's side over: the strip goes behind the left front, never before it."""
    for i, j, low in zip(inner, behind, inner_foot):
        if only_foot and not low:
            continue
        q = x[shirt.weld[shirt.at["front_left"] + j]]
        d = body(*q, ARM1, PROFILE)
        grad = np.array([body(*(q + e), ARM1, PROFILE) - d for e in np.eye(3) * 0.001])
        off = strip.uv[i] - front_left.uv[j]
        x[shirt.weld[shirt.at["strip"] + i]] = q - grad / np.linalg.norm(grad) * 0.005 + [off[0], 0, off[1]]


prepared = {}


def prepare(faces, bend):
    part_cloth = Cloth.__new__(Cloth)
    part_cloth.uv, part_cloth.tri, part_cloth.face, part_cloth.points = shirt.uv, shirt.tri[faces], shirt.face[faces], shirt.points
    parts = shirt.part[faces]
    fold = lambda key, sides: key in creased

    def stiff(t):
        u, v = shirt.uv[part_cloth.tri[t]].mean(0)
        faced = parts[t] <= 1 and v > bottom - 0.070 and abs(u) < HALF * 1.8     # the placket is lined
        return (0.5 if parts[t] == 6 else 0.03 if parts[t] == 3 else 0.12 if faced else bend) * DT * DT
    e, r, c = threads(part_cloth, stiff, 0.05 * DT * DT, fold)
    # The strip with the buttons goes on under the other side: its foot is tacked to the back of the left front.
    a, b, gap = tacks
    e, r, c = np.r_[e, np.c_[a, b].astype(np.int32)], np.r_[r, gap], np.r_[c, np.full(len(a), 0.2 * DT * DT)]
    first, near = neighbours(shirt.points, part_cloth.face, 3)
    return e, r, c, first, near, np.unique(part_cloth.face)


def settle(x, seconds, arm0, arm1, faces, held=None, gravity=9.8, drag=0.997, bend=1.5, contact=True):
    key = (faces.sum(), bend)
    if key not in prepared:
        prepared[key] = prepare(faces, bend)
    e, r, c, first, near, used = prepared[key]
    w = np.zeros(shirt.points); w[used] = 1
    if held is not None:
        w[held] = 0
    skin = np.full(shirt.points, 0.0035)                   # how far each point stays off the body
    lined = np.where((front_left.uv[:, 1] > bottom - 0.03) & (front_left.uv[:, 0] < HALF * 1.6))[0]
    skin[shirt.weld[shirt.at["front_left"] + lined]] = 0.0085
    v = np.zeros_like(x)
    t = time.time()
    touching = _solve(x, v, w, e, r, c, int(seconds / DT), DT, gravity, arm0, arm1, PROFILE,
                      min(h * 0.95, 0.0075) if contact else 0.0, min(h * 0.8, 0.006), first, near, drag, skin)
    if seconds > 0.3: print("  %.1f s of cloth in %.0f s; speed %.4f m/s; contacts %d" % (seconds, time.time() - t, np.linalg.norm(v, axis=1).max(), touching), flush=True)
    return x


body_faces = shirt.part != 6
settle(x, 0.35, ARM0, ARM0, body_faces, gravity=0, drag=0.96, contact=False)
tuck(x, False)
corners = np.array([corner_left, corner_right, corner_strip])
settle(x, 1.6, ARM0, (ARM0 + ARM1) / 2, body_faces, drag=0.997)
for part in range(8):
    open_up(x, 1 / (8 - part))
    tuck(x)
    settle(x, 0.12, (ARM0 + ARM1) / 2, (ARM0 + ARM1) / 2, body_faces, held=corners, drag=0.99)
for part in range(6):
    tuck(x)
    settle(x, 0.4, ARM0 / 2 + ARM1 / 2 + (ARM1 - ARM0) / 12 * part, ARM0 / 2 + ARM1 / 2 + (ARM1 - ARM0) / 12 * (part + 1), body_faces, held=corners, drag=0.996)
settle(x, 1.0, ARM1, ARM1, body_faces, held=corners, drag=0.985)

# ---- the collar: folded over, then let go
from mathutils.bvhtree import BVHTree
middle_uv = shirt.uv[shirt.tri].mean(1)
flat = body_faces & (shirt.part != 3) & ~((shirt.part <= 1) & (np.abs(middle_uv[:, 0]) < 0.024) & (middle_uv[:, 1] > bottom - 0.01))
surface = BVHTree.FromPolygons(x.tolist(), shirt.face[flat].tolist())      # without the curled edges of the opening
lo = shirt.at["collar"]
line = np.concatenate([[collar.edge["n%d" % i][k] for k in range(len(collar.edge["n%d" % i]) - (i < 2))] for i in range(3)])
s_line, p_line = collar.uv[line][:, 0], x[shirt.weld[lo + line]]
smooth = lambda a, n: np.stack([np.convolve(np.pad(a[:, k], n, mode="edge"), np.hanning(2 * n + 3)[1:-1] / np.hanning(2 * n + 3)[1:-1].sum(), mode="valid") for k in range(a.shape[1])], 1)
columns = np.linspace(0, ring, 140)
root = smooth(np.stack([np.interp(columns, s_line, p_line[:, k]) for k in range(3)], 1), 4)
root[0], root[-1] = p_line[0], p_line[-1]
ahead = smooth(np.gradient(root, axis=0), 6); ahead /= np.linalg.norm(ahead, axis=1)[:, None]
# At each point of the seam: the shirt's own normal, and the way down the shirt, away from the neck.
normal, down = np.zeros_like(root), np.zeros_like(root)
middle_of_neck = root.mean(0)
for c in range(len(columns)):
    aside = root[c] + (root[c] - middle_of_neck) * [0.18, 0.18, 0] - [0, 0, 0.012]
    normal[c] = np.array(surface.find_nearest(Vector(aside))[1])
ends = 11                                # the open corners curl; the collar takes its lead from further back
normal[:ends], normal[-ends:] = normal[ends], normal[-ends - 1]
normal = smooth(normal, 9); normal /= np.linalg.norm(normal, axis=1)[:, None]
lead = ahead.copy(); lead[:ends], lead[-ends:] = lead[ends], lead[-ends - 1]
down = np.cross(lead, normal)
down *= np.sign((down * ((root - middle_of_neck) * [1, 1, 0] - [0, 0, 0.03])).sum(1))[:, None]
down = smooth(down, 6); down /= np.linalg.norm(down, axis=1)[:, None]
unit = lambda q: q / np.linalg.norm(q)
STEP, UP = 0.001, np.array([0, 0, 1.0])
path = np.zeros((len(columns), int(0.1 / STEP), 3))
for c, s in enumerate(columns):
    p, f = root[c].copy(), float(stand(s))
    for k in range(path.shape[1]):
        path[c, k] = p
        w_ = k * STEP
        turn = np.clip((w_ - f + 0.005) / 0.013, 0, 1)
        rise = unit(UP * 0.8 - down[c] * 0.35)
        d = unit(rise * (1 - 2 * turn) + normal[c] * 2 * turn) if turn < 0.5 else unit(normal[c] * (2 - 2 * turn) + down[c] * (2 * turn - 1))
        if turn > 0.8:          # below the seam the fall rests on the shirt
            near_p, near_n, _, _ = surface.find_nearest(Vector(p))
            near_p, near_n = np.array(near_p), np.array(near_n)
            gap = (p - near_p) @ near_n
            if gap < 0.005:
                d = d - min(0, d @ near_n) * near_n + near_n * min(0.6, (0.005 - gap) / STEP * 0.3)
            elif gap > 0.006:                                  # and does not hover over it
                d = d - near_n * min(0.5, (gap - 0.006) / STEP * 0.05)
            d /= np.linalg.norm(d)
        p = p + d * STEP
for _ in range(6):
    path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
for i, (s, w_) in enumerate(collar.uv):
    k = shirt.weld[lo + i]
    if done[k]:
        continue
    c = np.clip(s / ring, 0, 1) * (len(columns) - 1); c0 = min(int(c), len(columns) - 2); t = c - c0
    d = min(w_ / STEP, path.shape[1] - 1.001); d0 = int(d); r = d - d0
    get = lambda cc: path[cc, d0] * (1 - r) + path[cc, d0 + 1] * r
    q = get(c0) * (1 - t) + get(c0 + 1) * t
    beyond = min(0, s) + max(0, s - ring)
    if beyond:                             # the points of the collar reach past its seam, still lying on the shirt
        _, n, _, _ = surface.find_nearest(Vector(q)); n = np.array(n)
        along = lead[0 if s < 0 else -1]
        q = q + unit(along - (along @ n) * n) * beyond
        near_p, n, _, _ = surface.find_nearest(Vector(q)); n = np.array(n)
        q = q + n * (0.0055 - (q - np.array(near_p)) @ n)
    x[k] = q
    done[k] = True
# The points of the collar are eased where they leave the seam; the very tips and the seam stay put.
near_end = np.minimum(collar.uv[:, 0], ring - collar.uv[:, 0]) < 0.080
free_fall = near_end & (collar.uv[:, 1] > stand(np.clip(collar.uv[:, 0], 0, ring)) + 0.010)
rim = [collar.edge[k] for k in ("end_right", "outer", "end_left")]
links = [set() for _ in collar.uv]
for a, b, c in collar.tri:
    links[a] |= {b, c}; links[b] |= {a, c}; links[c] |= {a, b}
for ids in rim:
    for n, i in enumerate(ids):
        links[i] = {ids[n - 1], ids[n + 1]} if 0 < n < len(ids) - 1 else {i}
for turn in range(160):
    before = {i: x[shirt.weld[lo + i]].copy() for i in range(len(collar.uv))}
    for i in np.where(free_fall)[0]:
        x[shirt.weld[lo + i]] = before[i] * 0.5 + 0.5 * np.mean([before[j] for j in links[i]], 0)
    if turn % 20 == 19:                    # and the cloth under it still holds it up
        for i in np.where(free_fall)[0]:
            k = shirt.weld[lo + i]
            near_p, n, _, _ = surface.find_nearest(Vector(x[k])); n = np.array(n)
            x[k] = x[k] + n * max(0, 0.0045 - (x[k] - np.array(near_p)) @ n)
left_side = BVHTree.FromPolygons(x.tolist(), shirt.face[shirt.part == 0].tolist())
for i in inner:                            # the strip never shows through the side that covers it
    k = shirt.weld[shirt.at["strip"] + i]
    near_p, n, _, near = left_side.find_nearest(Vector(x[k])); n = np.array(n)
    gap = (x[k] - np.array(near_p)) @ n
    if near < 0.009 and gap > -0.003:
        x[k] = x[k] - n * (gap + 0.003)
np.savez(out, x=x, uv=shirt.uv, tri=shirt.tri, face=shirt.face, part=shirt.part, names=shirt.parts, arm=ARM1, h=h, ring=ring,
         stand=stand(np.linspace(0, ring, 100)), bottom=bottom, neck_front=float(neck_at(0)))
print("done in %.0f s" % (time.time() - started))
at = lambda piece, key, i: np.round(x[shirt.weld[shirt.at[piece.name] + piece.edge[key][i]]], 3)
print("open: left", at(front_left, "open", 0), "right", at(front_right, "open", -1), "bottom", at(front_left, "open", -1), "strip foot", at(strip, "bottom", -1))
