# WHAT REMAINS · TouchDesigner runtime (clock, loop, seeking, resolution, recording)
# Called by the Execute DAT (every frame), the Script TOPs (data textures) and the Parameter Execute DAT.
import math
import os
import numpy as np
import td                      # TouchDesigner globals (absTime, project) for this file module
import wr_engine as E

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), 'data')
DURATION = 240.0
FPS = 60.0

S = {
    't': 0.0, 'keep': False, 'eng': None, 'scale': None, 'arrays': {}, 'static': {},
    'last_abs': None, 'recording': False,
    'clk_t': None, 'spin': 0.0, 'travel': 0.0,     # live speed clocks (sliders)
}


def _par(comp, name, default=1.0):
    p = getattr(comp.par, name, None)
    return default if p is None else float(p.eval())


def mods(comp):
    """Sliders on the What Remains page. Speeds are integrated, so changing them never makes the
    stones jump; after a seek or the loop the clocks restart from the timeline."""
    import wr_timeline as TL
    t = S['t']
    ks, kt = _par(comp, 'Spinspeed'), _par(comp, 'Travelspeed')
    # extra spin only around the climax (3:00 to 3:34, full at 3:12 to 3:25)
    ks = ks * (1 + (_par(comp, 'Climaxspin') - 1) * TL.win(180, 192, 205, 214, t))
    if S['clk_t'] is None or not S['keep'] or abs(t - S['clk_t']) > 1.0:
        S['spin'], S['travel'] = TL.SPIN(t) * ks, TL.TRAVEL(t) * kt
    else:
        S['spin'] += (TL.SPIN(t) - TL.SPIN(S['clk_t'])) * ks
        S['travel'] += (TL.TRAVEL(t) - TL.TRAVEL(S['clk_t'])) * kt
    S['clk_t'] = t
    return {'spin': S['spin'], 'travel': S['travel'], 'travel_k': kt, 'size': _par(comp, 'Stonesize'), 'hero': _par(comp, 'Herosize'),
            'glitch': _par(comp, 'Glitchamount'), 'dust': _par(comp, 'Dustamount'), 'lines': _par(comp, 'Linesamount')}

DYNAMIC = ['params', 'stones', 'trails']
STATIC = {'fields': 'stone_fields.npy', 'lines': 'lines.npy', 'dust': 'dust_seed.npy', 'release': 'release.npy'}
RES = {'4800x800': 1.0, '2400x400': 0.5, '1200x200': 0.25}


def engine(scale):
    if S['eng'] is None or S['scale'] != scale:
        S['eng'] = E.Engine(scale=scale)
        S['scale'] = scale
    return S['eng']


def static_array(name):
    if name not in S['static']:
        S['static'][name] = np.ascontiguousarray(np.load(os.path.join(DATA, STATIC[name])).astype(np.float32))
    return S['static'][name]


def array_for(name):
    """Script TOP onCook: the array for this TOP (name = params, stones, trails, fields, lines, dust, release)."""
    if name in STATIC:
        return static_array(name)
    a = S['arrays'].get(name)
    if a is None:
        p, s, tr, _ = engine(S['scale'] or 1.0).frame(S['t'], keep=False)
        S['arrays'] = {'params': p, 'stones': s, 'trails': tr}
        a = S['arrays'][name]
    return np.ascontiguousarray(a)


def seek(seconds):
    S['t'] = max(0.0, min(DURATION, float(seconds)))
    S['keep'] = False            # clear the feedback layers, like go() in the Hydra version


def tick(comp):
    """One frame. comp = the What Remains base COMP."""
    scale = RES.get(comp.par.Resolution.eval(), 1.0)
    if S['t'] >= DURATION:
        if S['recording']:
            stop_record(comp)
        if comp.par.Loop.eval():                 # 4:00 loop: back to the start, feedback cleared
            S['t'] = 0.0
            S['keep'] = False
        else:
            S['t'] = DURATION
            comp.par.Play = False
    eng = engine(scale)
    params, stones, trails, P = eng.frame(S['t'], keep=S['keep'], seams=comp.par.Seams.eval(), mods=mods(comp))
    S['keep'] = True
    S['arrays'] = {'params': params, 'stones': stones, 'trails': trails}
    yaw = math.degrees(P['yaw'])
    comp.op('cam_left').par.ry = yaw + 90
    comp.op('cam_centre').par.ry = yaw
    comp.op('cam_right').par.ry = yaw - 90
    for n in DYNAMIC:
        comp.op('data_' + n).cook(force=True)
    comp.par.Time = round(S['t'], 3)
    # advance the clock
    if comp.par.Play.eval():
        if comp.par.Realtimeclock.eval() and not S['recording']:
            now = td.absTime.seconds
            dt = 1.0 / FPS if S['last_abs'] is None else min(0.1, max(0.0, now - S['last_abs']))
            S['last_abs'] = now
        else:
            dt = 1.0 / FPS                       # fixed step: every frame exact (offline / recording)
        S['t'] += dt
    else:
        S['last_abs'] = None


def apply_resolution(comp):
    s = RES.get(comp.par.Resolution.eval(), 1.0)
    W, H, CW = int(4800 * s), int(800 * s), int(1600 * s)
    for o in comp.findChildren(tags=['wr_wall']):
        o.par.resolutionw = CW
        o.par.resolutionh = H
    for o in comp.findChildren(tags=['wr_full']):
        o.par.resolutionw = W
        o.par.resolutionh = H
    seek(S['t'])


def record(comp):
    """Record exactly one 4:00 loop (14 400 frames at 60 fps) with the Movie File Out TOP."""
    S['recording'] = True
    td.project.realTime = False
    seek(0)
    comp.par.Play = True
    comp.op('movie_out').par.record = True


def stop_record(comp):
    comp.op('movie_out').par.record = False
    td.project.realTime = True
    S['recording'] = False
