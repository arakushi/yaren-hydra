# WHAT REMAINS · timeline helpers (Text DAT named "tl", use as mod.tl.xxx())
# Same curves as v7 (python/wr_timeline.py), background part only.
def T():
    return op('timer1')['timer_fraction'] * 240

def ss(a, b, x):
    u = min(max((x - a) / (b - a), 0.0), 1.0)
    return u * u * (3 - 2 * u)

def lines():      # line brightness
    t = T()
    return ss(0.5, 4, t) * (1 - 0.65 * ss(55, 110, t)) * (1 - 0.6 * ss(150, 180, t)) * (1 - ss(220, 232, t))

def grow():       # how far the lines are drawn (Carve)
    return max(0.001, min(1.0, (T() - 2) / 25))

def dust():       # dust brightness
    t = T()
    return ss(14, 34, t) * (1 - 0.35 * ss(170, 200, t)) * (1 - 0.8 * ss(224, 238, t))

def active():     # how many currents are on
    t = T()
    return 0.08 + 0.4 * ss(15, 45, t) + 0.3 * ss(60, 120, t) + 0.22 * ss(150, 190, t)

def col():        # dust colour (Living)
    t = T()
    return 0.75 * ss(150, 200, t) * (1 - 0.6 * ss(225, 238, t))

def dustmem():    # how long the silk trails stay
    t = T()
    return 0.86 + 0.08 * ss(15, 40, t) + 0.03 * ss(220, 232, t)

def tracemem():   # how long the lines leave memory
    t = T()
    return 0.90 + 0.06 * ss(95, 130, t) + 0.02 * ss(165, 195, t)

def light():
    t = T()
    return (0.85 + 0.15 * ss(60, 100, t)) * (1 - 0.72 * ss(226, 238, t) - 0.26 * ss(238, 240, t))
