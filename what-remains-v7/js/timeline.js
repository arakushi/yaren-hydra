// MASTER TIMELINE · 0 to 240 seconds
// Every visual parameter is a pure function of t. Nothing depends on frame history except the
// Hydra feedback buffers, so seeking to any second gives the same picture (after a short pre-roll).
//
//   00:00–00:45  LONELY       black, thin architectural lines drawn one by one, dust from 00:15
//   00:45–01:30  ARRIVAL      fragments condense from dust: outline → transparent shell → stone
//   01:30–02:45  MARKS        more stones, colour and posters surface through the concrete, light traces, pulse every 9 s
//   02:45–03:40  LIVING       glitch grows out of the painted surfaces, three walls act as one, climax at 03:15
//   03:40–04:00  DISSOLUTION  stones release coloured particles, everything thins out to near darkness

export const DURATION = 240

export const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b)
export const ss = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u) }
export const win = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x))
export const lerp = (a, b, k) => a + (b - a) * k

export const PHASES = [
  { name: 'Lonely', t: 0 },
  { name: 'Arrival', t: 45 },
  { name: 'Marks', t: 90 },
  { name: 'Living', t: 165 },
  { name: 'Climax', t: 195 },
  { name: 'Dissolution', t: 220 },
]

// ── speeds that get integrated (so motion never jumps when speed changes) ──
const spin = (t) =>                                  // how fast stones turn about themselves
  0.12 + 0.35 * ss(45, 90, t) + 0.55 * ss(120, 170, t) + 0.9 * win(170, 194, 198, 216, t)
  - 0.95 * ss(216, 234, t) * (0.12 + 0.35 + 0.55)
const travel = (t) =>                                // how fast stones travel around the room (crossing walls)
  0.0 + 0.018 * ss(80, 110, t) + 0.05 * ss(130, 175, t) + 0.06 * win(175, 194, 199, 216, t)
  - (0.018 + 0.05) * 0.9 * ss(214, 230, t)
const yawRate = (t) =>                               // the whole room turns very slowly in Living
  0.004 * win(160, 185, 205, 225, t)

const STEP = 1 / 120
const N = Math.ceil(DURATION / STEP) + 2
const tables = [spin, travel, yawRate].map((f) => {
  const a = new Float32Array(N)
  for (let i = 1; i < N; i++) a[i] = a[i - 1] + Math.max(0, f((i - 0.5) * STEP)) * STEP
  return a
})
const integ = (tab, t) => {
  const x = clamp(t, 0, DURATION + STEP) / STEP, i = Math.floor(x), f = x - i
  return tab[Math.min(i, N - 2)] * (1 - f) + tab[Math.min(i + 1, N - 1)] * f
}
export const SPIN = (t) => integ(tables[0], t)
export const TRAVEL = (t) => integ(tables[1], t)
export const YAW = (t) => integ(tables[2], t) + 0.03 * Math.sin(t * 0.021)

// Soft pulse every 9 s from 01:30. delay lets each wall (or each x position) receive it later.
export function pulseAt(t, delay = 0) {
  if (t < 88) return 0
  const x = t - 90 - delay
  if (x < -2) return 0
  const k = Math.floor(x / 9), f = x - k * 9                 // seconds since last pulse
  const shape = (1 - Math.exp(-f * 3.5)) * Math.exp(-f / 1.5) / 0.62
  return shape * pulseAmp(t)
}
export const pulseAmp = (t) => clamp(0.45 * ss(88, 100, t) + 0.55 * ss(165, 195, t) - 1.0 * ss(206, 224, t))

// ── all parameters at time t ──
export function params(t) {
  const P = { t }

  // PHASE 01 · lines
  P.lines = ss(0.5, 4, t) * (1 - 0.65 * ss(55, 110, t)) * (1 - 0.6 * ss(150, 180, t)) * (1 - ss(220, 232, t))
  P.lineGrow = t                                          // per line reveal happens in the shader
  // dust
  P.dust = ss(14, 34, t) * (1 - 0.35 * ss(170, 200, t)) * (1 - 0.8 * ss(224, 238, t))
  P.dustActive = 0.08 + 0.4 * ss(15, 45, t) + 0.3 * ss(60, 120, t) + 0.22 * ss(150, 190, t)
  P.dustCol = 0.75 * ss(150, 200, t) * (1 - 0.6 * ss(225, 238, t))
  P.dustMem = 0.86 + 0.08 * ss(15, 40, t) + 0.03 * ss(220, 232, t)        // silk trails

  // stones (per stone birth / form / colour are in stones.js and read these masters)
  P.form = t                                             // per stone ramps use t directly
  P.radius = 1 - 0.3 * win(160, 192, 208, 228, t)       // the field gathers closer at the climax
  P.spin = SPIN(t)
  P.travel = TRAVEL(t)
  P.yaw = YAW(t)
  P.chips = ss(110, 170, t) * (1 - ss(222, 234, t))      // small fragments join the field
  P.trail = ss(95, 125, t) * (1 - 0.4 * ss(200, 215, t)) * (1 - ss(222, 234, t))
  P.traceMem = 0.90 + 0.06 * ss(95, 130, t) + 0.02 * ss(165, 195, t)
  P.light = 0.85 + 0.15 * ss(60, 100, t)

  // PHASE 03 · pulses, wall independence
  P.pulseAmp = pulseAmt(t)
  P.indep = win(42, 55, 120, 160, t)                     // walls breathe on their own in Arrival and early Marks
  P.wallDelay = 0.9 * (1 - ss(150, 175, t))              // pulse runs left, centre, right; later one sweep
  P.sweep = ss(160, 185, t) * (1 - ss(214, 228, t))      // a light wave crossing all three walls

  // PHASE 04 · glitch grows out of the painted surfaces
  const climax = win(185, 195, 198, 210, t)
  const burst = pulseAt(t, 0) * ss(160, 175, t) * (1 - ss(212, 216, t))   // the peaks: glitch rides on the 9 s pulse
  const lastGlitch = win(214, 219, 225, 233, t)                             // the end: everything glitches, then turns to dust
  P.glitch = clamp(ss(165, 192, t) * (1 - 0.4 * ss(204, 214, t)) + 0.3 * climax + 0.6 * burst + 0.9 * lastGlitch) * (1 - ss(232, 238, t))
  P.bleed = clamp(ss(170, 195, t) * (1 - 0.5 * ss(205, 214, t)) + 0.4 * burst + 0.8 * lastGlitch) * (1 - ss(230, 237, t))   // vertical colour lines
  P.climaxBoost = ss(150, 175, t) * (1 - ss(214, 222, t))
  P.split = P.glitch * (0.6 + 0.4 * climax)
  P.scan = P.glitch * (0.5 + 0.5 * climax)
  P.thin = ss(226, 236, t)                               // glitch lines become thinner and sparser
  P.sat = 1.12 + 0.18 * ss(120, 195, t) - 0.8 * ss(226, 238, t)
  P.climax = climax

  // PHASE 05 · dissolution
  P.dissolve = ss(221, 236, t)
  P.fade = 1 - 0.72 * ss(226, 238, t) - 0.26 * ss(238, 240, t)
  return P
}
function pulseAmt(t) { return pulseAmp(t) }
