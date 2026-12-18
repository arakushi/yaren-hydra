# WHAT REMAINS · per-frame engine for TouchDesigner
# Port of js/stones.js (choreography, placement, uniforms, light traces) and js/world.js (camera rig).
# Everything is computed from t, so any frame can be rendered on its own (feedback layers aside).
#
# Output: float32 numpy arrays that Script TOPs copy into textures every frame.
#   PARAMS  1 row  x 8 texels   all timeline values used by the shaders (see PARAM_INDEX)
#   STONES  data texture, one row per stone (240), 9 texels per row (see stone_vert.glsl)
#   TRAILS  data texture, one row per light-trace segment, 4 texels per row
# Data textures carry a marker row at the bottom (+1) and the top (-1), so the shaders can read
# rows correctly whichever way the texture is stored.
import json
import math
import os
import numpy as np
import wr_timeline as TL

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), 'data')

COLS, ROWS = 8, 5
NMAIN, NCHIP = 90, 150
NST = NMAIN + NCHIP
TR_N, TR_DT = 64, 0.085

PARAM_NAMES = ['t', 'light', 'lines', 'dust', 'dustActive', 'dustCol', 'fade', 'trail',
               'glitch', 'split', 'scan', 'pulseAmp', 'wallDelay', 'sweep', 'sat', 'indep',
               'climax', 'bleed', 'thin', 'traceMem', 'dustMem', 'keep', 'px', 'release',
               'vpW', 'vpH', 'yaw', 'scale', 'seams', 'x29', 'x30', 'x31']
PARAM_INDEX = {n: i for i, n in enumerate(PARAM_NAMES)}


def with_markers(rows):
    """rows: (h, w, 4) float32 -> (h + 2, w, 4) with marker rows (+1 bottom, -1 top)."""
    h, w, _ = rows.shape
    out = np.zeros((h + 2, w, 4), dtype=np.float32)
    out[0, :, :] = 1.0
    out[-1, :, :] = -1.0
    out[1:-1] = rows
    return out


class Design:
    def __init__(self):
        with open(os.path.join(DATA, 'design.json')) as f:
            d = json.load(f)
        self.list = d['design']
        self.avg = np.array(d['avg'], dtype=np.float64)
        g = lambda k: np.array([c[k] for c in self.list], dtype=np.float64)
        self.chip = np.array([c['chip'] for c in self.list], dtype=bool)
        for k in ['tex', 'mirror', 'birth', 'formDur', 'scale', 'r', 'home', 'y', 'dir', 'w', 'spinRate',
                  'rot0', 'pairSign', 'pairPh', 'colorStart', 'colorDur', 'posterStart', 'posterSeed',
                  'trailStart', 'dissolveStart', 'dissolveDur', 'seed']:
            setattr(self, k, g(k))
        self.ph = np.array([c['ph'] for c in self.list], dtype=np.float64)
        self.axis = np.array([c['axis'] for c in self.list], dtype=np.float64)
        self.axis2 = np.array([c['axis2'] for c in self.list], dtype=np.float64)
        self.tex = self.tex.astype(np.int64)
        cx = self.tex % COLS
        cy = self.tex // COLS
        self.cellx = cx / COLS
        self.celly = 1 - (cy + 1) / ROWS
        self.trailed = np.nonzero(self.trailStart < 1e8)[0]


def _ss_v(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def _quat(axis, ang):
    s = np.sin(ang / 2)
    return np.stack([axis[:, 0] * s, axis[:, 1] * s, axis[:, 2] * s, np.cos(ang / 2)], axis=1)


def _qmul(a, b):
    ax, ay, az, aw = a.T
    bx, by, bz, bw = b.T
    return np.stack([ax * bw + aw * bx + ay * bz - az * by,
                     ay * bw + aw * by + az * bx - ax * bz,
                     az * bw + aw * bz + ax * by - ay * bx,
                     aw * bw - ax * bx - ay * by - az * bz], axis=1)


def place(D, idx, t, with_matrix=True, travel=None, spin=None):
    """Vectorised place(): idx = stone indices, t = times (same length). Returns positions and
    column-major 4x4 matrices (three.js Matrix4.compose). travel / spin: the integrated clocks to
    use instead of TRAVEL(t) / SPIN(t) (the live speed sliders change these)."""
    t = np.asarray(t, dtype=np.float64)
    ph = D.ph[idx]
    chip = D.chip[idx]
    wander = 0.2 * np.sin(0.031 * t + ph[:, 0]) + 0.09 * np.sin(0.077 * t + ph[:, 1])
    pair = np.where(chip, 0.0, 0.16 * np.sin(0.045 * t + D.pairPh[idx]) * D.pairSign[idx])
    theta = D.home[idx] + wander + pair + D.dir[idx] * D.w[idx] * (TL.TRAVEL_v(t) if travel is None else travel) * np.where(chip, 1.4, 1.0)
    arrive = 1 - _ss_v(D.birth[idx] - 4, D.birth[idx] + D.formDur[idx], t)
    radius_at = 1 - 0.3 * (_ss_v(160, 192, t) * (1 - _ss_v(208, 228, t)))
    rad = D.r[idx] * radius_at + 0.5 * np.sin(0.05 * t + ph[:, 2]) + 7 * arrive * arrive
    y = D.y[idx] + 0.35 * np.sin(0.043 * t + ph[:, 3])
    pos = np.stack([np.sin(theta) * rad, y, -np.cos(theta) * rad], axis=1)
    if not with_matrix:
        return pos, None
    q1 = _quat(D.axis[idx], D.spinRate[idx] * (TL.SPIN_v(t) if spin is None else spin) + D.rot0[idx])
    q2 = _quat(D.axis2[idx], 0.35 * np.sin(0.05 * t + ph[:, 4]))
    q = _qmul(q1, q2)
    sx = D.scale[idx] * D.mirror[idx]
    sy = D.scale[idx]
    sz = D.scale[idx]
    x, yq, z, w = q.T
    x2, y2, z2 = x + x, yq + yq, z + z
    xx, xy, xz = x * x2, x * y2, x * z2
    yy, yz, zz = yq * y2, yq * z2, z * z2
    wx, wy, wz = w * x2, w * y2, w * z2
    n = len(idx)
    M = np.zeros((n, 16))
    M[:, 0] = (1 - (yy + zz)) * sx
    M[:, 1] = (xy + wz) * sx
    M[:, 2] = (xz - wy) * sx
    M[:, 4] = (xy - wz) * sy
    M[:, 5] = (1 - (xx + zz)) * sy
    M[:, 6] = (yz + wx) * sy
    M[:, 8] = (xz + wy) * sz
    M[:, 9] = (yz - wx) * sz
    M[:, 10] = (1 - (xx + yy)) * sz
    M[:, 12:15] = pos
    M[:, 15] = 1
    return pos, M


class Engine:
    def __init__(self, scale=1.0):
        self.D = Design()
        self.scale = scale
        self.idx_all = np.arange(NST)
        self.ntr = len(self.D.trailed) * (TR_N - 1)

    def frame(self, t, keep=True, seams=False, mods=None):
        """mods (live sliders): spin / travel = integrated clocks, travel_k = travel speed,
        size, glitch, dust, lines = multipliers. None = exactly the v7 piece."""
        D = self.D
        P = TL.params(t)
        m = mods or {}
        for k in ('glitch', 'split', 'scan', 'bleed'):
            P[k] = P[k] * m.get('glitch', 1.0)
        P['dust'] = P['dust'] * m.get('dust', 1.0)
        P['lines'] = P['lines'] * m.get('lines', 1.0)
        # ── params row ──
        vals = np.zeros(32, dtype=np.float32)
        P2 = dict(P)
        P2.update(keep=1.0 if keep else 0.0, px=self.scale, release=1.0 if t > 221 else 0.0,
                  vpW=1600 * self.scale, vpH=800 * self.scale, scale=self.scale, seams=1.0 if seams else 0.0)
        for n, i in PARAM_INDEX.items():
            if n in P2:
                vals[i] = P2[n]
        params = vals.reshape(1, 8, 4)

        # ── stones ──
        tt = np.full(NST, t)
        pos, M = place(D, self.idx_all, tt, travel=m.get('travel'), spin=m.get('spin'))
        pulse_scale = (1 + 0.06 * TL.pulse_at(t, 0) * P['climaxBoost']) * m.get('size', 1.0)
        M[:, [0, 1, 2, 4, 5, 6, 8, 9, 10]] *= pulse_scale
        # hero stones: the first ten (the ones that arrive alone in Arrival) grow in Living
        hero = 1 + (m.get('hero', 1.0) - 1) * TL.win(150, 190, 212, 224, t)
        if hero != 1:
            M[:10, [0, 1, 2, 4, 5, 6, 8, 9, 10]] *= hero
        appear = _ss_v(D.birth - 2, D.birth + 3, t)
        appear = np.where(D.chip, appear * (1.0 if P['chips'] > 0 else 0.0), appear)
        gone = (D.dissolveStart < 1e8) & (t > D.dissolveStart + D.dissolveDur + 0.5)
        visible = (appear > 0.001) & ~gone
        form = _ss_v(D.birth, D.birth + D.formDur, t)
        col = _ss_v(D.colorStart, D.colorStart + D.colorDur, t)
        poster = _ss_v(D.posterStart, D.posterStart + 10, t)
        dissolve = np.clip((t - D.dissolveStart) / D.dissolveDur, 0, 1)
        wall = np.floor(np.arctan2(pos[:, 0], -pos[:, 2]) / (math.pi / 2) + 0.5) + 1
        glow = np.array([TL.pulse_at(t, (w - 1) * P['wallDelay']) for w in wall]) * 0.55 * (0.4 + 0.6 * col) + 0.15 * P['climax']
        # transparent objects are drawn back to front (all three cameras stand at the origin)
        order = np.argsort(-np.linalg.norm(pos, axis=1), kind='stable')
        S = np.zeros((NST, 9, 4), dtype=np.float32)
        S[:, 0:4, :] = M.reshape(NST, 4, 4)
        S[:, 4] = np.stack([D.cellx, D.celly, col, D.seed], axis=1)
        S[:, 5] = np.stack([appear, form, poster, D.posterSeed], axis=1)
        S[:, 6] = np.stack([dissolve, glow, visible.astype(np.float64), D.tex.astype(np.float64)], axis=1)
        S[:, 7] = np.stack([np.minimum(D.dissolveStart, 1e9), D.dissolveDur, D.mirror, np.zeros(NST)], axis=1)
        S[:, 8, 0] = order
        stones = with_markers(S)

        # ── light traces ──
        tr = D.trailed
        n = len(tr)
        ks = np.arange(TR_N)
        idx = np.repeat(tr, TR_N)
        times = t - np.tile(ks, n) * TR_DT * (1 + 0.6 * P['climax'])
        trv = None
        if m.get('travel') is not None:          # same trail shape, on the live travel clock
            trv = m['travel'] - (TL.TRAVEL(t) - TL.TRAVEL_v(times)) * m.get('travel_k', 1.0)
        tp, _ = place(D, idx, times, with_matrix=False, travel=trv)
        tp = tp.reshape(n, TR_N, 3)
        amt = _ss_v(D.trailStart[tr], D.trailStart[tr] + 12, t) * P['trail'] * _ss_v(D.birth[tr] + D.formDur[tr] * 0.6, D.birth[tr] + D.formDur[tr], t)
        tint = D.avg[D.tex[tr]]
        col_amt = _ss_v(D.colorStart[tr], D.colorStart[tr] + D.colorDur[tr], t)
        cc = (0.75 + (tint * 1.4 - 0.75) * col_amt[:, None]) * amt[:, None] * 0.38       # (n, 3)
        if P['trail'] <= 0.001:
            cc = cc * 0
        k1 = np.arange(1, TR_N)
        f0 = (1 - (k1 - 1) / TR_N) ** 2
        f1 = (1 - k1 / TR_N) ** 2
        T = np.zeros((n, TR_N - 1, 4, 4), dtype=np.float32)
        T[:, :, 0, :3] = tp[:, :-1]
        T[:, :, 1, :3] = tp[:, 1:]
        T[:, :, 2, :3] = cc[:, None, :] * f0[None, :, None]
        T[:, :, 3, :3] = cc[:, None, :] * f1[None, :, None]
        trails = with_markers(T.reshape(n * (TR_N - 1), 4, 4))
        return params, stones, trails, P
