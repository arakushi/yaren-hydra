# WHAT REMAINS · stones engine for the hand-built version.
# Text DAT named "stones". It uses the exact v7 stone motion from your what-remains-td folder
# (python/wr_engine.py + data/), driven by the same clock as everything else (tl.T()).
import sys, os, glob, math
import numpy as np


def _find():
    h = os.path.expanduser('~')
    f = [p for d in ('Desktop', 'OneDrive', 'Downloads', 'Documents')
         for p in glob.glob(os.path.join(h, d, '**', 'what-remains-td', 'python', 'wr_engine.py'), recursive=True)]
    return os.path.dirname(max(f, key=os.path.getmtime))


PY = _find()
if PY not in sys.path:
    sys.path.insert(0, PY)
import wr_engine as E

DATA = os.path.join(os.path.dirname(PY), 'data')
_eng = E.Engine(scale=0.25)            # 1200 x 200
_S = {'t': None, 'a': None, 'P': None, 'fields': None}


def T():
    return op('/project1/tl').module.T()


def _frame():
    t = T()
    if _S['t'] != t:
        keep = _S['t'] is not None and abs(t - _S['t']) < 1.0
        p, s, tr, P = _eng.frame(t, keep=keep)
        _S.update(t=t, a={'params': p, 'stones': s}, P=P)
    return _S


def array_for(name):
    """Script TOP data_params / data_stones / data_fields."""
    if name == 'fields':
        if _S['fields'] is None:
            _S['fields'] = np.ascontiguousarray(np.load(os.path.join(DATA, 'stone_fields.npy')).astype(np.float32))
        return _S['fields']
    return np.ascontiguousarray(_frame()['a'][name])


def yaw():
    """slow turn of the whole room (degrees), for cam1 Rotate Y"""
    return math.degrees(_frame()['P']['yaw'])


def atlas_path():
    return os.path.join(DATA, 'atlas.png').replace('\\', '/')
