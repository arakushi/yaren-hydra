# WHAT REMAINS · master timeline (port of js/timeline.js, v7.2)
# Every visual parameter is a pure function of t (0..240 s).
import math
import numpy as np

DURATION = 240.0


def clamp(x, a=0.0, b=1.0):
    return min(max(x, a), b)


def ss(a, b, x):
    u = clamp((x - a) / (b - a))
    return u * u * (3 - 2 * u)


def win(a, b, c, d, x):
    return ss(a, b, x) * (1 - ss(c, d, x))


def _spin(t):
    return (0.12 + 0.35 * ss(45, 90, t) + 0.55 * ss(120, 170, t) + 0.9 * win(170, 194, 198, 216, t)
            - 0.95 * ss(216, 234, t) * (0.12 + 0.35 + 0.55))


def _travel(t):
    return (0.0 + 0.018 * ss(80, 110, t) + 0.05 * ss(130, 175, t) + 0.06 * win(175, 194, 199, 216, t)
            - (0.018 + 0.05) * 0.9 * ss(214, 230, t))


def _yaw_rate(t):
    return 0.004 * win(160, 185, 205, 225, t)


STEP = 1.0 / 120
N = int(math.ceil(DURATION / STEP)) + 2


def _table(f):
    # same accumulation as the Float32Array in the browser (float32 after every step)
    a = np.zeros(N, dtype=np.float32)
    prev = 0.0
    for i in range(1, N):
        prev = float(np.float32(prev + max(0.0, f((i - 0.5) * STEP)) * STEP))
        a[i] = prev
    return a


_TABLES = [_table(_spin), _table(_travel), _table(_yaw_rate)]


def _integ(tab, t):
    x = clamp(t, 0, DURATION + STEP) / STEP
    i = int(math.floor(x))
    f = x - i
    return float(tab[min(i, N - 2)]) * (1 - f) + float(tab[min(i + 1, N - 1)]) * f


def _integ_vec(tab, t):
    x = np.clip(t, 0, DURATION + STEP) / STEP
    i = np.floor(x).astype(np.int64)
    f = x - i
    return tab[np.minimum(i, N - 2)].astype(np.float64) * (1 - f) + tab[np.minimum(i + 1, N - 1)].astype(np.float64) * f


def SPIN(t):
    return _integ(_TABLES[0], t)


def TRAVEL(t):
    return _integ(_TABLES[1], t)


def YAW(t):
    return _integ(_TABLES[2], t) + 0.03 * math.sin(t * 0.021)


def SPIN_v(t):
    return _integ_vec(_TABLES[0], t)


def TRAVEL_v(t):
    return _integ_vec(_TABLES[1], t)


def pulse_amp(t):
    return clamp(0.45 * ss(88, 100, t) + 0.55 * ss(165, 195, t) - 1.0 * ss(206, 224, t))


def pulse_at(t, delay=0.0):
    if t < 88:
        return 0.0
    x = t - 90 - delay
    if x < -2:
        return 0.0
    k = math.floor(x / 9)
    f = x - k * 9
    shape = (1 - math.exp(-f * 3.5)) * math.exp(-f / 1.5) / 0.62
    return shape * pulse_amp(t)


def params(t):
    P = {'t': t}
    P['lines'] = ss(0.5, 4, t) * (1 - 0.65 * ss(55, 110, t)) * (1 - 0.6 * ss(150, 180, t)) * (1 - ss(220, 232, t))
    P['dust'] = ss(14, 34, t) * (1 - 0.35 * ss(170, 200, t)) * (1 - 0.8 * ss(224, 238, t))
    P['dustActive'] = 0.08 + 0.4 * ss(15, 45, t) + 0.3 * ss(60, 120, t) + 0.22 * ss(150, 190, t)
    P['dustCol'] = 0.75 * ss(150, 200, t) * (1 - 0.6 * ss(225, 238, t))
    P['dustMem'] = 0.86 + 0.08 * ss(15, 40, t) + 0.03 * ss(220, 232, t)
    P['radius'] = 1 - 0.3 * win(160, 192, 208, 228, t)
    P['spin'] = SPIN(t)
    P['travel'] = TRAVEL(t)
    P['yaw'] = YAW(t)
    P['chips'] = ss(110, 170, t) * (1 - ss(222, 234, t))
    P['trail'] = ss(95, 125, t) * (1 - 0.4 * ss(200, 215, t)) * (1 - ss(222, 234, t))
    P['traceMem'] = 0.90 + 0.06 * ss(95, 130, t) + 0.02 * ss(165, 195, t)
    P['light'] = 0.85 + 0.15 * ss(60, 100, t)
    P['pulseAmp'] = pulse_amp(t)
    P['indep'] = win(42, 55, 120, 160, t)
    P['wallDelay'] = 0.9 * (1 - ss(150, 175, t))
    P['sweep'] = ss(160, 185, t) * (1 - ss(214, 228, t))
    climax = win(185, 195, 198, 210, t)
    burst = pulse_at(t, 0) * ss(160, 175, t) * (1 - ss(212, 216, t))
    last_glitch = win(214, 219, 225, 233, t)
    P['glitch'] = clamp(ss(165, 192, t) * (1 - 0.4 * ss(204, 214, t)) + 0.3 * climax + 0.6 * burst + 0.9 * last_glitch) * (1 - ss(232, 238, t))
    P['bleed'] = clamp(ss(170, 195, t) * (1 - 0.5 * ss(205, 214, t)) + 0.4 * burst + 0.8 * last_glitch) * (1 - ss(230, 237, t))
    P['climaxBoost'] = ss(150, 175, t) * (1 - ss(214, 222, t))
    P['split'] = P['glitch'] * (0.6 + 0.4 * climax)
    P['scan'] = P['glitch'] * (0.5 + 0.5 * climax)
    P['thin'] = ss(226, 236, t)
    P['sat'] = 1.12 + 0.18 * ss(120, 195, t) - 0.8 * ss(226, 238, t)
    P['climax'] = climax
    P['dissolve'] = ss(221, 236, t)
    P['fade'] = 1 - 0.72 * ss(226, 238, t) - 0.26 * ss(238, 240, t)
    return P
