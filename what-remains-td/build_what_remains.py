# ═══════════════ WHAT REMAINS · From Space to Place · v7 · TouchDesigner build ═══════════════
# Builds the whole piece as a TouchDesigner network: 3D world (stones, dust, lines, light traces,
# dissolution) rendered by three wall cameras, then the v7 Hydra chain (trace feedback, silk dust
# feedback, vertical colour lines, glitch + grade composite). 4:00, loops by itself.
#
# HOW TO RUN (TouchDesigner 2023 or newer)
#   1. Open TouchDesigner, File > New.
#   2. Alt+T opens the Textport. Paste this line (with your folder) and press Enter:
#        WR_ROOT = r'C:\Users\arda2\Desktop\what-remains-td'; exec(open(WR_ROOT + r'\build_what_remains.py', encoding='utf-8').read())
#   3. /project1/what_remains is created. Its output is the Null TOP "OUT" (4800 x 800).
#   4. File > Save As... to keep it as a .toe.
#
# The build can be run again: it deletes and rebuilds /project1/what_remains.
import os
import sys

try:
    ROOT = WR_ROOT
except NameError:
    ROOT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(ROOT)
PY = os.path.join(ROOT, 'python')
SH = os.path.join(ROOT, 'shaders')
DATA = os.path.join(ROOT, 'data')
if PY not in sys.path:
    sys.path.insert(0, PY)
# a rebuild picks up changed python files without restarting TouchDesigner
import importlib
for _m in ('wr_timeline', 'wr_engine', 'wr_td'):
    if _m in sys.modules:
        importlib.reload(sys.modules[_m])

LOG = []


def log(*a):
    msg = ' '.join(str(x) for x in a)
    LOG.append(msg)
    print('[what remains]', msg)


def read(name):
    with open(os.path.join(SH, name), encoding='utf-8') as f:
        return f.read()


# ── tolerant parameter helpers (parameter names differ a little between TD builds) ──
def setp(o, name, value):
    try:
        p = getattr(o.par, name)
        if p is None:
            raise AttributeError(name)
        p.val = value
        return True
    except Exception as e:
        log('could not set', o.path, name, '=', value, '(', e, ')')
        return False


def _norm(s):
    return ''.join(ch for ch in str(s).lower() if ch.isalnum())


def setmenu(o, name, *wanted):
    """Set a menu parameter by token or label, trying several spellings."""
    p = getattr(o.par, name, None)
    if p is None:
        log('no parameter', o.path, name)
        return False
    names, labels = list(p.menuNames), list(p.menuLabels)
    for w in wanted:
        for i, (n, l) in enumerate(zip(names, labels)):
            if _norm(w) in (_norm(n), _norm(l)):
                p.menuIndex = i
                return True
    for w in wanted:
        for i, (n, l) in enumerate(zip(names, labels)):
            if _norm(w) in _norm(n) or _norm(w) in _norm(l):
                p.menuIndex = i
                return True
    log('menu', o.path, name, 'has no', wanted, 'options:', labels)
    return False


def sampler(mat, i, uname, top):
    """GLSL MAT sampler slot i: uniform name + TOP."""
    try:
        if hasattr(mat, 'seq') and mat.seq is not None:
            for sq in mat.seq:
                if 'sampler' in sq.name.lower() and sq.numBlocks < i + 1:
                    sq.numBlocks = i + 1
    except Exception:
        pass
    ok = setp(mat, 'sampler%dname' % i, uname) and setp(mat, 'sampler%dtop' % i, top.path)
    for pn, v in (('sampler%dfilter' % i, ('mipmaplinear', 'Mipmap Linear') if uname == 'sAtlas' else ('nearest', 'Nearest')),):
        if getattr(mat.par, pn, None) is not None:
            setmenu(mat, pn, *v)
    if uname == 'sAtlas' and getattr(mat.par, 'sampler%danisotropy' % i, None) is not None:
        setmenu(mat, 'sampler%danisotropy' % i, '16x', 'aniso16', '16')
    return ok


def wire(t, sources, shader_dat):
    """Connect sources to inputs 0, 1, 2 of GLSL TOP t (never more than 3: some TD builds do not
    open a 4th input), then give it its shader. A new input only appears after the TOP cooks."""
    for k, src in enumerate(sources):
        for n in range(8):
            if k < len(t.inputConnectors):
                t.inputConnectors[k].connect(src)
                break
            t.cook(force=True)
        else:
            log('could not connect', src.path, 'to input', k, 'of', t.path)
    setp(t, 'pixeldat', shader_dat.path)


def textdat(parent, name, text, x, y):
    d = parent.create(textDAT, name)
    d.text = text
    d.nodeX, d.nodeY = x, y
    return d


# ── start ──
SCALE_NAME = '4800x800'
try:
    SCALE_NAME = WR_RES
except NameError:
    pass
SCALES = {'4800x800': 1.0, '2400x400': 0.5, '1200x200': 0.25}
S = SCALES.get(SCALE_NAME, 1.0)
W, H, CW = int(4800 * S), int(800 * S), int(1600 * S)

project.cookRate = 60
host = op('/project1') or root.create(containerCOMP, 'project1')
old = host.op('what_remains')
if old is not None:
    old.destroy()
comp = host.create(baseCOMP, 'what_remains')
comp.nodeX, comp.nodeY = 0, 0
comp.color = (0.35, 0.3, 0.25)
log('building in', comp.path, 'from', ROOT, '·', W, 'x', H)

# ── custom parameters (controls) ──
page = comp.appendCustomPage('What Remains')
page.appendToggle('Play', label='Play')[0].val = True
page.appendToggle('Loop', label='Loop 4:00')[0].val = True
page.appendFloat('Time', label='Time (s)')
comp.par.Time.readOnly = True
page.appendFloat('Seek', label='Seek to (s)')
comp.par.Seek.normMin, comp.par.Seek.normMax = 0, 240
page.appendPulse('Go', label='Go')
page.appendPulse('Restart', label='Restart')
page.appendMenu('Resolution', label='Resolution')
comp.par.Resolution.menuNames = list(SCALES.keys())
comp.par.Resolution.menuLabels = ['4800 x 800 (master)', '2400 x 400', '1200 x 200 (Non-Commercial licence)']
comp.par.Resolution.val = SCALE_NAME
page.appendToggle('Realtimeclock', label='Realtime clock')[0].val = True
page.appendToggle('Seams', label='Show wall seams')
page.appendPulse('Record', label='Record 4:00 movie')
# live sliders (1 = exactly the v7 piece). Speeds change smoothly, the stones never jump.
for name, label, hi in (('Spinspeed', 'Stone spin speed', 6), ('Travelspeed', 'Stone travel speed', 6),
                        ('Stonesize', 'Stone size', 3),
                        ('Climaxspin', 'Climax spin (3:00-3:34)', 8), ('Herosize', 'Hero stones size (Living)', 4), ('Glitchamount', 'Glitch amount', 3),
                        ('Dustamount', 'Dust amount', 3), ('Linesamount', 'Lines amount', 3)):
    p = page.appendFloat(name, label=label)[0]
    p.default = 1
    p.val = 1
    p.normMin, p.normMax = 0, hi
    p.clampMin, p.min = True, 0

# ── shaders as DATs (common code is prepended, like the browser version does) ──
C_DATA, C_NOISE, C_HYDRA = read('common_data.glsl'), read('common_noise.glsl'), read('common_hydra.glsl')
dats = {}
mats_src = {
    'stone': ('stone_vert.glsl', 'stone_frag.glsl', ''),
    'dust': ('dust_vert.glsl', 'point_frag.glsl', '#define EDGE .1\n'),
    'release': ('release_vert.glsl', 'point_frag.glsl', '#define EDGE .05\n'),
    'lines': ('lines_vert.glsl', 'lines_frag.glsl', ''),
    'trails': ('trails_vert.glsl', 'trails_frag.glsl', ''),
}
for i, (n, (v, f, d)) in enumerate(mats_src.items()):
    dats[n + '_vert'] = textdat(comp, 'glsl_%s_vert' % n, d + C_DATA + C_NOISE + read(v), -1400, 600 - i * 120)
    dats[n + '_frag'] = textdat(comp, 'glsl_%s_frag' % n, d + C_DATA + C_NOISE + read(f), -1250, 600 - i * 120)
for i, n in enumerate(['tile3', 'o1_trace', 'o2_dust', 'o3_bleed', 'comp_stone', 'comp_light', 'comp_front', 'comp_mix', 'comp_grade']):
    dats[n] = textdat(comp, 'glsl_' + n, C_DATA + C_HYDRA + read(n + '.glsl'), -1400, -200 - i * 120)

# ── python: Script TOP callbacks, frame clock, controls ──
boot = "import sys\nROOT = r'%s'\nif ROOT + r'\\python' not in sys.path and ROOT + '/python' not in sys.path:\n    sys.path.insert(0, %r)\nimport wr_td\n" % (ROOT, PY)
cb = textdat(comp, 'data_callbacks', boot + '''
def onSetupParameters(scriptOp):
    return

def onPulse(par):
    return

def onCook(scriptOp):
    scriptOp.copyNumpyArray(wr_td.array_for(scriptOp.name[5:]))
''', -1100, 900)
ex = comp.create(executeDAT, 'clock')
ex.text = boot + '''
def onStart():
    wr_td.seek(0)

def onFrameStart(frame):
    wr_td.tick(parent())
'''
ex.nodeX, ex.nodeY = -1100, 1050
for pn in ('framestart', 'start'):
    setp(ex, pn, True)
setp(ex, 'active', True)
pe = comp.create(parameterexecuteDAT, 'controls')
pe.text = boot + '''
def onValueChange(par, prev):
    if par.name == 'Resolution':
        wr_td.apply_resolution(par.owner)

def onPulse(par):
    c = par.owner
    if par.name == 'Go':
        wr_td.seek(c.par.Seek.eval())
    elif par.name == 'Restart':
        wr_td.seek(0)
        c.par.Play = True
    elif par.name == 'Record':
        wr_td.record(c)
'''
pe.nodeX, pe.nodeY = -950, 1050
setp(pe, 'op', comp.path)
setp(pe, 'pars', 'Resolution Go Restart Record')
setp(pe, 'valuechange', True)
setp(pe, 'onpulse', True)
setp(pe, 'active', True)

# ── data textures (Script TOPs, 32 bit float) ──
data = {}
for i, n in enumerate(['params', 'stones', 'trails', 'fields', 'lines', 'dust', 'release']):
    t = comp.create(scriptTOP, 'data_' + n)
    t.nodeX, t.nodeY = -1100, 750 - i * 110
    setp(t, 'callbacks', cb.path)
    setmenu(t, 'format', 'rgba32float', '32-bit float (RGBA)', '32bit float rgba')
    data[n] = t
atlas = comp.create(moviefileinTOP, 'atlas')
atlas.nodeX, atlas.nodeY = -1100, -50
setp(atlas, 'file', os.path.join(DATA, 'atlas.png').replace('\\', '/'))
setmenu(atlas, 'format', 'rgba8fixed', '8-bit fixed (RGBA)')

# ── instance counts (Pattern CHOPs, values 0: the shaders place everything themselves) ──
def counter(name, n, x, y):
    c = comp.create(patternCHOP, name)
    c.nodeX, c.nodeY = x, y
    setp(c, 'length', n)
    setp(c, 'amp', 0)
    setp(c, 'offset', 0)
    return c


import numpy as _np
n_lines = int(_np.load(os.path.join(DATA, 'lines.npy'), mmap_mode='r').shape[0] - 2)
import wr_engine as _E
n_trails = _E.Engine(scale=S).ntr
counts = {'stone': 240, 'dust': 60000, 'release': 72000, 'lines': n_lines, 'trails': n_trails}
log('instances', counts)

# ── materials ──
mats = {}
samplers = {
    'stone': [('sStones', data['stones']), ('sFields', data['fields']), ('sParams', data['params']), ('sAtlas', atlas)],
    'dust': [('sDust', data['dust']), ('sParams', data['params'])],
    'release': [('sRelease', data['release']), ('sStones', data['stones']), ('sAtlas', atlas), ('sParams', data['params'])],
    'lines': [('sLines', data['lines']), ('sParams', data['params'])],
    'trails': [('sTrails', data['trails']), ('sParams', data['params'])],
}
for i, n in enumerate(mats_src):
    m = comp.create(glslMAT, 'mat_' + n)
    m.nodeX, m.nodeY = -800, 600 - i * 120
    setp(m, 'vdat', dats[n + '_vert'].path)
    setp(m, 'pdat', dats[n + '_frag'].path)
    for k, (u, top) in enumerate(samplers[n]):
        sampler(m, k, u, top)
    setp(m, 'blending', True)
    if n == 'stone':
        # three.js NormalBlending (non premultiplied): colour SA / 1-SA, alpha ONE / 1-SA; depth on
        setmenu(m, 'srcblend', 'sa', 'Source Alpha')
        setmenu(m, 'destblend', 'omsa', 'One Minus Source Alpha', '1 - Source Alpha')
        if setp(m, 'separatealphafunc', True):
            setmenu(m, 'srcblenda', 'one', 'One')
            setmenu(m, 'destblenda', 'omsa', 'One Minus Source Alpha', '1 - Source Alpha')
        setp(m, 'depthtest', True)
        setp(m, 'depthwriting', True)
    else:
        # three.js AdditiveBlending: SA / ONE, no depth
        setmenu(m, 'srcblend', 'sa', 'Source Alpha')
        setmenu(m, 'destblend', 'one', 'One')
        setp(m, 'depthtest', False)
        setp(m, 'depthwriting', False)
    setmenu(m, 'cullface', 'neither', 'Neither')
    mats[n] = m

# ── geometry ──
def geo(name, x, y):
    g = comp.create(geometryCOMP, name)
    g.nodeX, g.nodeY = x, y
    for c in list(g.children):
        c.destroy()
    return g


def show(sop):
    sop.render = True
    sop.display = True


geos = {}
g = geo('geo_stones', -500, 600)
a = g.create(gridSOP, 'front')
for pn, v in (('rows', 73), ('cols', 73), ('sizex', 1), ('sizey', 1)):
    setp(a, pn, v)
setmenu(a, 'orient', 'xy', 'XY Plane')
b = g.create(gridSOP, 'back')
for pn, v in (('rows', 73), ('cols', 73), ('sizex', 1), ('sizey', 1)):
    setp(b, pn, v)
setmenu(b, 'orient', 'xy', 'XY Plane')
bt = g.create(transformSOP, 'back_to_z1')
bt.inputConnectors[0].connect(b)
setp(bt, 'tz', 1)
mg = g.create(mergeSOP, 'front_back')
a.outputConnectors[0].connect(mg)
bt.outputConnectors[0].connect(mg)
show(mg)
geos['stone'] = g

for n, y in (('dust', 480), ('release', 360)):
    g = geo('geo_' + n, -500, y)
    r = g.create(rectangleSOP, 'grain')
    setp(r, 'sizex', 1)
    setp(r, 'sizey', 1)
    setmenu(r, 'orient', 'xy', 'XY Plane')
    show(r)
    geos[n] = g
for n, y in (('lines', 240), ('trails', 120)):
    g = geo('geo_' + n, -500, y)
    l = g.create(lineSOP, 'segment')
    for pn, v in (('pax', 0), ('pay', 0), ('paz', 0), ('pbx', 0), ('pby', 1), ('pbz', 0), ('points', 2)):
        setp(l, pn, v)
    show(l)
    geos[n] = g

for i, (n, g) in enumerate(geos.items()):
    setp(g, 'material', mats[n].path)
    cnt = counter('count_' + n, counts[n], -650, 600 - i * 120)
    setp(g, 'instancing', True)
    setp(g, 'instanceop', cnt.path)
    setp(g, 'instancetx', 'chan1')

# ── three wall cameras (horizontal FOV 90°, they meet exactly at the corners) ──
cams = []
for i, (n, ry) in enumerate((('cam_left', 90), ('cam_centre', 0), ('cam_right', -90))):
    c = comp.create(cameraCOMP, n)
    c.nodeX, c.nodeY = -500, -100 - i * 120
    for pn in ('tx', 'ty', 'tz', 'rx', 'rz'):
        setp(c, pn, 0)
    setp(c, 'ry', ry)
    setmenu(c, 'projection', 'perspective', 'Perspective')
    setmenu(c, 'viewanglemethod', 'horizontal', 'Horizontal FOV')
    setp(c, 'fov', 90)
    setp(c, 'near', 0.05)
    setp(c, 'far', 200)
    cams.append(c)

# ── renders: 3 layers x 3 walls, then side by side ──
layers = [['stone'], ['dust', 'release'], ['lines', 'trails']]
bands = []
for b, members in enumerate(layers):
    walls = []
    for k, cam in enumerate(cams):
        r = comp.create(renderTOP, 'render_l%d_%s' % (b, cam.name[4:]))
        r.nodeX, r.nodeY = -200 + k * 150, 600 - b * 250
        r.tags.add('wr_wall')
        setp(r, 'camera', cam.path)
        setp(r, 'geometry', ' '.join(geos[m].path for m in members))
        setp(r, 'lights', '')
        setmenu(r, 'outputresolution', 'custom', 'Custom Resolution')
        setp(r, 'resolutionw', CW)
        setp(r, 'resolutionh', H)
        setmenu(r, 'format', 'rgba8fixed', '8-bit fixed (RGBA)')
        setmenu(r, 'antialias', 'aa4', '4x', '4')
        for pn, v in (('bgcolorr', 0), ('bgcolorg', 0), ('bgcolorb', 0), ('bgcolora', 0 if b == 0 else 1), ('bgalpha', 0 if b == 0 else 1)):
            if getattr(r.par, pn, None) is not None:
                setp(r, pn, v)
        walls.append(r)
    t = comp.create(glslTOP, 'layer%d' % b)
    t.nodeX, t.nodeY = 300, 600 - b * 250
    t.tags.add('wr_full')
    wire(t, walls, dats['tile3'])
    setmenu(t, 'outputresolution', 'custom', 'Custom Resolution')
    setp(t, 'resolutionw', W)
    setp(t, 'resolutionh', H)
    setmenu(t, 'format', 'rgba8fixed', '8-bit fixed (RGBA)')
    setmenu(t, 'inputfiltertype', 'nearest', 'Nearest Pixel')
    bands.append(t)
layer_names = ['stones', 'dust', 'lines and traces']
for b, t in enumerate(bands):
    t.comment = 'layer %d · %s' % (b, layer_names[b])

# ── Hydra chain: o1 traces, o2 silk dust, o3 colour lines (each with feedback), composite ──
black = comp.create(constantTOP, 'black')
black.nodeX, black.nodeY = 300, -250
black.tags.add('wr_full')
setmenu(black, 'outputresolution', 'custom', 'Custom Resolution')
setp(black, 'resolutionw', W)
setp(black, 'resolutionh', H)
setmenu(black, 'format', 'rgba8fixed', '8-bit fixed (RGBA)')
for pn, v in (('colorr', 0), ('colorg', 0), ('colorb', 0), ('alpha', 1)):
    setp(black, pn, v)


def hydra_top(name, dat, inputs, x, y, fmt=('rgba8fixed', '8-bit fixed (RGBA)')):
    t = comp.create(glslTOP, name)
    t.nodeX, t.nodeY = x, y
    t.tags.add('wr_full')
    wire(t, inputs, dats[dat])
    setmenu(t, 'outputresolution', 'custom', 'Custom Resolution')
    setp(t, 'resolutionw', W)
    setp(t, 'resolutionh', H)
    setmenu(t, 'format', *fmt)                                    # Hydra buffers are 8 bit
    setmenu(t, 'inputfiltertype', 'nearest', 'Nearest Pixel')     # Hydra samples nearest
    setmenu(t, 'inputextenduv', 'hold', 'Hold')
    return t


outs = {}
for i, (n, dat, band) in enumerate((('o1', 'o1_trace', bands[2]), ('o2', 'o2_dust', bands[1]), ('o3', 'o3_bleed', bands[0]))):
    fb = comp.create(feedbackTOP, 'feedback_' + n)
    fb.nodeX, fb.nodeY = 600, 600 - i * 250
    fb.inputConnectors[0].connect(black)
    o = hydra_top(n, dat, [fb, band, data['params']], 800, 600 - i * 250)
    setp(fb, 'top', o.path)
    outs[n] = o
outs['o1'].comment = 'o1 · lines and light traces with persistence'
outs['o2'].comment = 'o2 · dust, curling feedback turns grains into silk'
outs['o3'].comment = 'o3 · vertical colour lines rising out of the painted stones'
# o0 composite, in four steps (a GLSL TOP takes at most 3 inputs here); same maths as compose()
F16 = ('rgba16float', '16-bit float (RGBA)')
c_stone = hydra_top('comp_stone', 'comp_stone', [bands[0], outs['o3'], data['params']], 1100, 450, F16)
c_stone.comment = 'o0 · 1 stones with glitch (scanlines, blocks, RGB split) + colour lines'
c_light = hydra_top('comp_light', 'comp_light', [outs['o1'], outs['o2'], data['params']], 1100, 300, F16)
c_light.comment = 'o0 · 2 traces and dust with the 9 s pulse and the sweep'
c_front = hydra_top('comp_front', 'comp_front', [outs['o1'], outs['o2']], 1100, 150, F16)
c_mix = hydra_top('comp_mix', 'comp_mix', [c_stone, c_light, c_front], 1250, 350, F16)
c_mix.comment = 'o0 · 3 layering'
comp_top = hydra_top('compose', 'comp_grade', [c_mix, data['params']], 1400, 350)
comp_top.comment = 'o0 · 4 grade, grain, fade'
out = comp.create(nullTOP, 'OUT')
out.nodeX, out.nodeY = 1550, 350
out.inputConnectors[0].connect(comp_top)
out.viewer = True

# one wall each, for three projectors
for k, (n, l, r) in enumerate((('wall_left', 0, 1 / 3), ('wall_centre', 1 / 3, 2 / 3), ('wall_right', 2 / 3, 1))):
    c = comp.create(cropTOP, n)
    c.nodeX, c.nodeY = 1600, 500 - k * 150
    c.inputConnectors[0].connect(out)
    setp(c, 'cropleft', l)
    setp(c, 'cropright', r)

mo = comp.create(moviefileoutTOP, 'movie_out')
mo.nodeX, mo.nodeY = 1600, 50
mo.inputConnectors[0].connect(out)
setp(mo, 'file', (project.folder + '/what-remains-4800x800.mov').replace('\\', '/'))
setp(mo, 'record', False)

# ── open it ──
import wr_td
wr_td.S['static'].clear()
wr_td.seek(0)
try:
    ui.panes.current.owner = comp
    ui.panes.current.home()
except Exception:
    pass
warn = [m for m in LOG if m.startswith(('could not', 'menu', 'no parameter'))]
log('done ·', len(warn), 'parameter warnings' + (' (see above)' if warn else ''))
