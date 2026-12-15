// ORGANIC FLOW FIELD
// A divergence-free velocity field built as the curl of a sum of travelling sine potentials.
// Because it is analytic, a particle's path can be integrated inside the vertex shader from its
// birth time, so the dust is fully deterministic and seekable (no stored simulation state).
import { rngFor, range } from './rng.js'

const f = (x) => x.toFixed(5)
const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

function unit(r) {
  const z = range(r, -1, 1), a = range(r, 0, Math.PI * 2), s = Math.sqrt(1 - z * z)
  return [s * Math.cos(a), z, s * Math.sin(a)]
}

export function flowGLSL(seed = 7) {
  const r = rngFor('flow', seed)
  const waves = 9
  let body = ''
  for (let i = 0; i < waves; i++) {
    const mag = range(r, 0.10, 0.42)                     // large slow curls and smaller eddies
    const d = unit(r)
    d[1] *= 0.55                                         // flatter in y: currents that drift across the walls
    const k = d.map((x) => x * mag)
    const e = unit(r)
    const amp = 1.5 / Math.sqrt(waves) / (0.6 + mag)     // velocity ~ 0.4 units per second overall
    const c = cross(k, e).map((x) => x * amp / mag)
    const w = range(r, 0.015, 0.07) * (r() < 0.5 ? -1 : 1)
    const ph = range(r, 0, 6.2832)
    body += `  v += cos(dot(p, ${v3(k)}) + ${f(w)} * t + ${f(ph)}) * ${v3(c)};\n`
  }
  return /* glsl */`
vec3 flowAt(vec3 p, float t) {
  vec3 v = vec3(0.);
${body}
  v.y *= 0.5;
  v += vec3(-p.z, 0., p.x) * 0.012;                      // a slow current circling the room
  v.y += 0.012;                                          // dust rises a little
  return v;
}`
}

// Shared noise. The stone mesh (dissolve edge) and the released particles use the same function,
// so a particle leaves the stone exactly where that bit of surface disappears.
export const NOISE_GLSL = /* glsl */`
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p) { vec3 p3 = fract(vec3(p) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1., 0.)), u.x), mix(hash12(i + vec2(0., 1.)), hash12(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`
