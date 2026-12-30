"""The club's polo shirt as cloth: cut as flat panels, sewn on an invisible body, left to hang.

Metres. The wearer faces -Y, so their left hand is at +X. Panel coordinates (u, v) are the paper
pattern itself: they become the texture coordinates, so a square on the pattern stays a square on
the shirt. Written from scratch for this site after the owner's two photographs of the real shirt.
"""
import math
import numpy as np
from numba import njit
import bpy  # noqa: F401  mathutils comes with it
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

HEM_Z = 0.805          # height of the hem above the ground before the cloth settles
LENGTH = 0.705         # highest shoulder point to hem
CHEST = 0.284          # a quarter of the garment's girth
NECK_X, NECK_FRONT, NECK_BACK = 0.092, 0.090, 0.026
SHOULDER = (0.236, 0.050)          # half width, drop
ARMHOLE = 0.245                    # depth below the highest shoulder point
CAP, SLEEVE, CUFF = 0.125, 0.130, 0.168   # cap height, underarm length, half width at the cuff
PLACKET, STRIP = 0.155, 0.032      # length and width of the button placket
OPEN = 0.088                       # the shirt is worn with two buttons undone
COLLAR_STAND, COLLAR_FALL, COLLAR_POINT = 0.024, 0.054, 0.080


def bezier(a, b, c, d, n=200):
    t = np.linspace(0, 1, n)[:, None]
    a, b, c, d = map(np.asarray, (a, b, c, d))
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d


def length(line):
    return np.linalg.norm(np.diff(line, axis=0), axis=1).sum()


def divide(line, n):
    """n equal steps along a polyline."""
    line = np.asarray(line, float)
    steps = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    at = np.linspace(0, steps[-1], n + 1)
    return np.c_[np.interp(at, steps, line[:, 0]), np.interp(at, steps, line[:, 1])]


class Panel:
    """A cut piece: named boundary edges, filled with even triangles."""

    def __init__(self, name, edges, h, inner=()):
        self.name, self.edge = name, {}
        points = []
        for key, line in edges:
            first = len(points)
            points += [tuple(p) for p in line[:-1]]
            self.edge[key] = list(range(first, first + len(line)))
        n = len(points)
        for ids in self.edge.values():
            ids[-1] %= n
        outline = np.array(points)
        fixed = []
        constraints = [(i, (i + 1) % n) for i in range(n)]
        for key, line in inner:           # lines inside the piece the triangles must respect
            ids = []
            for p in line:
                hit = np.where(np.linalg.norm(np.array(points) - p, axis=1) < h * 0.05)[0]
                if len(hit):
                    ids.append(int(hit[0]))
                else:
                    points.append(tuple(p)); ids.append(len(points) - 1); fixed.append(p)
            self.edge[key] = ids
            constraints += list(zip(ids[:-1], ids[1:]))
        lo, hi = outline.min(0), outline.max(0)
        rows = np.arange(lo[1], hi[1], h * math.sqrt(3) / 2)
        grid = np.concatenate([np.c_[np.arange(lo[0] + (i % 2) * h / 2, hi[0], h), np.full(len(np.arange(lo[0] + (i % 2) * h / 2, hi[0], h)), y)] for i, y in enumerate(rows)])
        grid = grid[inside(grid, outline)]
        lines = np.array(points)
        for start in range(0, len(lines), 200):
            block = lines[start:start + 200]
            grid = grid[(np.linalg.norm(grid[:, None] - block[None], axis=2).min(1) > h * 0.62)]
        everything = points + [tuple(p) for p in grid]
        result = delaunay_2d_cdt([Vector(p) for p in everything], constraints, [list(range(n))], 1, 1e-7)
        verts, faces, origin = result[0], result[2], result[3]
        order = {}
        for new, olds in enumerate(origin):
            for old in olds:
                order[old] = new
        self.uv = np.array([v[:] for v in verts])
        tris = []
        for f in faces:
            assert len(f) == 3
            a, b, c = (self.uv[i] for i in f)
            area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) > 1e-9:
                tris.append(tuple(f) if area > 0 else (f[0], f[2], f[1]))
        self.tri = np.array(tris)
        self.edge = {k: [order[i] for i in ids] for k, ids in self.edge.items()}


def inside(p, poly):
    x, y = p[:, 0], p[:, 1]
    hit = np.zeros(len(p), bool)
    j = len(poly) - 1
    for i in range(len(poly)):
        (xi, yi), (xj, yj) = poly[i], poly[j]
        cross = ((yi > y) != (yj > y))
        with np.errstate(divide="ignore", invalid="ignore"):
            hit ^= cross & (x < (xj - xi) * (y - yi) / (yj - yi) + xi)
        j = i
    return hit


# ---------------------------------------------------------------------------------------- the body
PROFILE = np.array([
    # height, half width, half depth, forward shift
    [0.50, 0.181, 0.133, 0.000],
    [0.80, 0.189, 0.140, 0.004],
    [0.92, 0.189, 0.137, 0.004],
    [1.00, 0.178, 0.129, 0.000],
    [1.08, 0.172, 0.124, -0.004],
    [1.18, 0.176, 0.128, -0.006],
    [1.28, 0.189, 0.134, -0.004],
    [1.36, 0.196, 0.131, 0.002],
    [1.42, 0.178, 0.113, 0.010],
    [1.46, 0.124, 0.087, 0.012],
    [1.50, 0.066, 0.066, 0.008],
    [1.55, 0.056, 0.060, -0.004],
    [1.75, 0.055, 0.060, -0.020],
])


@njit(cache=True)
def _capsule(px, py, pz, ax, ay, az, bx, by, bz, ra, rb):
    dx, dy, dz = bx - ax, by - ay, bz - az
    t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / (dx * dx + dy * dy + dz * dz)
    t = min(1.0, max(0.0, t))
    qx, qy, qz = px - ax - t * dx, py - ay - t * dy, pz - az - t * dz
    return math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * t)


@njit(cache=True)
def _smin(a, b, k):
    h = max(k - abs(a - b), 0.0) / k
    return min(a, b) - h * h * k * 0.25


@njit(cache=True)
def body(px, py, pz, arm, profile):
    n = len(profile)
    z = min(profile[n - 1, 0], max(profile[0, 0], pz))
    i = 0
    while i < n - 2 and z > profile[i + 1, 0]:
        i += 1
    t = (z - profile[i, 0]) / (profile[i + 1, 0] - profile[i, 0])
    t = t * t * (3 - 2 * t) * 0.5 + t * 0.5
    a = profile[i, 1] + (profile[i + 1, 1] - profile[i, 1]) * t
    b = profile[i, 2] + (profile[i + 1, 2] - profile[i, 2]) * t
    y = py - (profile[i, 3] + (profile[i + 1, 3] - profile[i, 3]) * t)
    k0 = math.sqrt((px / a) ** 2 + (y / b) ** 2)
    k1 = math.sqrt((px / a ** 2) ** 2 + (y / b ** 2) ** 2) + 1e-9
    d = k0 * (k0 - 1) / k1 if k0 > 0.2 else -min(a, b) * 0.8
    x = abs(px)
    # The slope from the neck to the shoulder, then the arm.
    d = _smin(d, _capsule(x, py, pz, 0.045, 0.016, 1.492, 0.168, 0.012, 1.434, 0.040, 0.050), 0.05)
    sx, sy, sz = 0.184, 0.010, 1.420
    ex, ey, ez = sx + 0.30 * math.sin(arm), sy - 0.035, sz - 0.30 * math.cos(arm)
    fx, fy, fz = ex + 0.24 * math.sin(arm * 0.6), ey - 0.07, ez - 0.24 * math.cos(arm * 0.6)
    limb = min(_capsule(x, py, pz, sx, sy, sz, ex, ey, ez, 0.058, 0.044), _capsule(x, py, pz, ex, ey, ez, fx, fy, fz, 0.044, 0.032))
    return _smin(d, limb, 0.03)


# ---------------------------------------------------------------------------------------- the cloth
@njit(cache=True)
def _solve(x, v, w, edges, rest, soft, steps, dt, gravity, arm0, arm1, profile, radius, reach, near_start, near, drag, skin):
    n = len(x)
    p = np.empty_like(x)
    cell = radius
    size = 1 << 17
    head = np.empty(size, np.int32)
    nxt = np.empty(n, np.int32)
    pairs = np.empty((n * 24, 2), np.int32)
    count = 0
    for step in range(steps):
        arm = arm0 + (arm1 - arm0) * min(1.0, step / (steps * 0.55))
        for i in range(n):
            for k in range(3):
                p[i, k] = x[i, k]
            if w[i] == 0:
                continue
            v[i, 2] -= gravity * dt
            s = math.sqrt(v[i, 0] ** 2 + v[i, 1] ** 2 + v[i, 2] ** 2)
            limit = 0.25 * 0.004 / dt * 4
            f = drag * (limit / s if s > limit else 1.0)
            for k in range(3):
                v[i, k] *= f
                x[i, k] += v[i, k] * dt
        for order in range(2):
            m = len(edges)
            for q in range(m):
                e = q if order == 0 else m - 1 - q
                i, j = edges[e, 0], edges[e, 1]
                wi, wj = w[i], w[j]
                if wi + wj == 0:
                    continue
                dx, dy, dz = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]
                l = math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12
                s = (l - rest[e]) / l / (wi + wj + soft[e] / (dt * dt)) * 0.9
                x[i, 0] -= wi * s * dx; x[i, 1] -= wi * s * dy; x[i, 2] -= wi * s * dz
                x[j, 0] += wj * s * dx; x[j, 1] += wj * s * dy; x[j, 2] += wj * s * dz
        if radius > 0:
            if step % 12 == 0:          # who is close to whom; their own neighbours do not count
                head[:] = -1
                for i in range(n):
                    h = (int(math.floor(x[i, 0] / cell)) * 73856093 ^ int(math.floor(x[i, 1] / cell)) * 19349663 ^ int(math.floor(x[i, 2] / cell)) * 83492791) & (size - 1)
                    nxt[i] = head[h]; head[h] = i
                count = 0
                for i in range(n):
                    cx, cy, cz = int(math.floor(x[i, 0] / cell)), int(math.floor(x[i, 1] / cell)), int(math.floor(x[i, 2] / cell))
                    for a in range(-1, 2):
                        for b in range(-1, 2):
                            for c in range(-1, 2):
                                h = ((cx + a) * 73856093 ^ (cy + b) * 19349663 ^ (cz + c) * 83492791) & (size - 1)
                                j = head[h]
                                while j >= 0:
                                    if j > i:
                                        d = (x[i, 0] - x[j, 0]) ** 2 + (x[i, 1] - x[j, 1]) ** 2 + (x[i, 2] - x[j, 2]) ** 2
                                        if d < cell * cell and count < len(pairs):
                                            known = False
                                            for q in range(near_start[i], near_start[i + 1]):
                                                if near[q] == j:
                                                    known = True
                                                    break
                                            if not known:
                                                pairs[count, 0] = i; pairs[count, 1] = j; count += 1
                                    j = nxt[j]
            for q in range(count):
                i, j = pairs[q, 0], pairs[q, 1]
                wi, wj = w[i], w[j]
                if wi + wj == 0:
                    continue
                dx, dy, dz = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]
                l = math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
                if l < reach:
                    s = (l - reach) / l / (wi + wj) * 0.5
                    x[i, 0] -= wi * s * dx; x[i, 1] -= wi * s * dy; x[i, 2] -= wi * s * dz
                    x[j, 0] += wj * s * dx; x[j, 1] += wj * s * dy; x[j, 2] += wj * s * dz
        for i in range(n):
            if w[i] == 0:
                continue
            gap = skin[i]
            d = body(x[i, 0], x[i, 1], x[i, 2], arm, profile)
            if d < gap:
                e = 0.001
                gx = body(x[i, 0] + e, x[i, 1], x[i, 2], arm, profile) - d
                gy = body(x[i, 0], x[i, 1] + e, x[i, 2], arm, profile) - d
                gz = body(x[i, 0], x[i, 1], x[i, 2] + e, arm, profile) - d
                g = math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-12
                gx /= g; gy /= g; gz /= g
                push = min(gap - d, 0.004)
                x[i, 0] += push * gx; x[i, 1] += push * gy; x[i, 2] += push * gz
                # Friction: cloth that rests on a shoulder stays there.
                mx, my, mz = x[i, 0] - p[i, 0], x[i, 1] - p[i, 1], x[i, 2] - p[i, 2]
                along = mx * gx + my * gy + mz * gz
                mx -= along * gx; my -= along * gy; mz -= along * gz
                m = math.sqrt(mx * mx + my * my + mz * mz) + 1e-12
                hold = min(1.0, 0.45 * push / m)
                x[i, 0] -= hold * mx; x[i, 1] -= hold * my; x[i, 2] -= hold * mz
        for i in range(n):
            for k in range(3):
                v[i, k] = (x[i, k] - p[i, k]) / dt
    return count


class Cloth:
    def __init__(self):
        self.uv, self.tri, self.part, self.parts, self.at = [], [], [], [], {}
        self.count = 0
        self.join = []

    def add(self, panel, place):
        self.at[panel.name] = self.count
        self.parts.append(panel.name)
        self.uv.append(panel.uv)
        self.tri.append(panel.tri + self.count)
        self.part.append(np.full(len(panel.tri), len(self.parts) - 1))
        self.count += len(panel.uv)
        return place

    def sew(self, a, ka, b, kb, flip=False):
        ia, ib = a.edge[ka], b.edge[kb]
        assert len(ia) == len(ib), (a.name, ka, len(ia), b.name, kb, len(ib))
        self.join += [(self.at[a.name] + i, self.at[b.name] + j) for i, j in zip(ia, reversed(ib) if flip else ib)]

    def close(self):
        """Welds the seams. Cut corners keep their own pattern coordinates; the points become one."""
        self.uv = np.concatenate(self.uv); self.tri = np.concatenate(self.tri); self.part = np.concatenate(self.part)
        root = np.arange(self.count)

        def find(i):
            while root[i] != i:
                root[i] = root[root[i]]; i = root[i]
            return i
        for a, b in self.join:
            ra, rb = find(a), find(b)
            root[max(ra, rb)] = min(ra, rb)
        for i in range(self.count):
            root[i] = find(i)
        used, self.weld = np.unique(root, return_inverse=True)
        self.points = len(used)
        self.face = self.weld[self.tri]


def threads(cloth, bend, soft=0.0, crease=None):
    """Edges that keep their length, and lighter ones across each pair of triangles that resist folding."""
    pairs, across = {}, {}
    for t, (corner, face) in enumerate(zip(cloth.tri, cloth.face)):
        for k in range(3):
            a, b, c = face[k], face[(k + 1) % 3], face[(k + 2) % 3]
            l = np.linalg.norm(cloth.uv[corner[k]] - cloth.uv[corner[(k + 1) % 3]])
            key = (min(a, b), max(a, b))
            pairs.setdefault(key, []).append(l)
            across.setdefault(key, []).append((t, k, c))
    edges = [k for k in pairs]
    rest = [float(np.mean(pairs[k])) for k in edges]
    compliance = [soft] * len(edges)
    for key, sides in across.items():
        if len(sides) != 2 or sides[0][2] == sides[1][2]:
            continue
        flat = []
        for t, k, _ in sides:          # lay both triangles out on the shared edge
            p = cloth.uv[cloth.tri[t]]
            a, b, c = p[k], p[(k + 1) % 3], p[(k + 2) % 3]
            if cloth.face[t][k] != key[0]:
                a, b = b, a
            d = (b - a) / (np.linalg.norm(b - a) + 1e-12)
            along = float(np.dot(c - a, d))
            flat.append((along, abs(float(d[0] * (c - a)[1] - d[1] * (c - a)[0]))))
        if crease is not None and crease(key, sides):
            continue
        edges.append((sides[0][2], sides[1][2]))
        rest.append(math.hypot(flat[0][0] - flat[1][0], flat[0][1] + flat[1][1]))
        compliance.append(bend(sides[0][0]) if callable(bend) else bend)
    order = np.random.default_rng(7).permutation(len(edges))
    return np.array(edges, np.int32)[order], np.array(rest)[order], np.array(compliance)[order]


def neighbours(points, face, rings=2):
    from scipy.sparse import coo_matrix, eye
    i = np.r_[face[:, 0], face[:, 1], face[:, 2]]; j = np.r_[face[:, 1], face[:, 2], face[:, 0]]
    a = coo_matrix((np.ones(len(i)), (i, j)), (points, points)).tocsr()
    a = ((a + a.T + eye(points)) > 0).astype(np.int32)
    b = a
    for _ in range(rings - 1):
        b = ((b @ a) > 0).astype(np.int32)
    b = b.tocsr(); b.sort_indices()
    return b.indptr.astype(np.int64), b.indices.astype(np.int64)
