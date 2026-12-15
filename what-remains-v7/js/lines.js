// THREE-DIMENSIONAL ARCHITECTURAL LINES
// An invisible structure around the viewer, after Gleisdreieck: three elevated track bundles meet as a
// triangle, carried by pillars, with a few ground lines and unfinished building volumes far away.
// Each line has its own start time and drawing speed, many stay incomplete. No full grid ever appears.
import * as THREE from 'three'
import { rngFor, range } from './rng.js'

export function createLines() {
  const r = rngFor('lines')
  const segs = []   // { a:[x,y,z], b:[x,y,z], start, dur, bright, reach }
  // the reveal order is shaped so that 00:00–00:45 slowly fills: few lines first, more later
  const when = (u) => 1.5 + 40 * Math.pow(u, 1.35)
  const add = (a, b, o = {}) => segs.push({
    a, b,
    start: o.start ?? when(r()),
    dur: o.dur ?? range(r, 3, 11),
    bright: o.bright ?? range(r, 0.35, 1),
    reach: o.reach ?? (r() < 0.35 ? range(r, 0.35, 0.85) : 1),   // some lines never finish
    dash: o.dash ?? (r() < 0.3 ? range(r, 6, 30) : 0),
  })

  // three track bundles at 0°, 60°, 120° (the track triangle), elevated around the viewer
  const bundles = [
    { head: 0.25, off: -7.5, y: 2.6 },
    { head: 0.25 + Math.PI / 3, off: 8.5, y: 1.4 },
    { head: 0.25 + 2 * Math.PI / 3, off: -9.5, y: 3.4 },
  ]
  bundles.forEach((B, bi) => {
    const dir = [Math.cos(B.head), 0, Math.sin(B.head)]
    const nrm = [-dir[2], 0, dir[0]]
    const L = 70
    const at = (s, lat, y) => [nrm[0] * (B.off + lat) + dir[0] * s, y, nrm[2] * (B.off + lat) + dir[2] * s]
    // rails and girders: long lines, drawn early (these are the first spatial hints)
    const lanes = [-1.1, -0.35, 0.35, 1.1]
    lanes.forEach((lat, li) => {
      const yy = B.y + (li === 0 || li === 3 ? -0.35 : 0)
      const first = bi === 0 && li === 1
      const start = first ? 2 : when(range(r, 0.02, 0.55))
      // drawn from one end in long pieces so the line seems to travel across the walls
      const n = 3
      for (let k = 0; k < n; k++) {
        const s0 = -L + (2 * L * k) / n, s1 = -L + (2 * L * (k + 1)) / n
        add(at(s0, lat, yy), at(s1, lat, yy), { start: start + k * range(r, 2.5, 5), dur: range(r, 6, 12), bright: first ? 1 : range(r, 0.45, 0.9), reach: k === n - 1 && r() < 0.5 ? range(r, 0.3, 0.8) : 1, dash: 0 })
      }
    })
    // sleepers: only short stretches
    for (let s = -40; s < 40; s += 1.6) {
      if (Math.sin(s * 0.13 + bi * 2.0) < 0.55 || r() < 0.3) continue
      add(at(s, -0.35, B.y), at(s, 0.35, B.y), { start: when(range(r, 0.4, 1)), dur: 1.5, bright: 0.35 })
    }
    // pillars down to the ground
    for (let s = -48; s < 48; s += 7.5) {
      if (r() < 0.35) continue
      const p = at(s + range(r, -1, 1), 0, B.y - 0.4)
      add([p[0], -3.2, p[2]], p, { start: when(range(r, 0.25, 1)), dur: range(r, 4, 8), bright: range(r, 0.3, 0.7) })
    }
  })

  // ground lines, converging far away (perspective cues, never a grid)
  for (let i = 0; i < 14; i++) {
    const a = range(r, 0, Math.PI * 2), d0 = range(r, 3, 8), d1 = range(r, 30, 60)
    const da = range(r, -0.12, 0.12)
    add([Math.cos(a) * d0, -3.2, Math.sin(a) * d0], [Math.cos(a + da) * d1, -3.2, Math.sin(a + da) * d1], { bright: range(r, 0.2, 0.55) })
  }

  // unfinished building volumes far away: random subsets of box edges
  for (let i = 0; i < 9; i++) {
    const a = range(r, 0, Math.PI * 2), d = range(r, 22, 40)
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d
    const w = range(r, 3, 9), h = range(r, 4, 16), dd = range(r, 3, 8), rot = range(r, 0, Math.PI)
    const c = Math.cos(rot), s = Math.sin(rot)
    const P = (x, y, z) => [cx + x * c - z * s, -3.2 + y, cz + x * s + z * c]
    const xs = [-w / 2, w / 2], zs = [-dd / 2, dd / 2]
    const edges = []
    for (const x of xs) for (const z of zs) edges.push([P(x, 0, z), P(x, h, z)])
    for (const y of [0, h]) {
      edges.push([P(xs[0], y, zs[0]), P(xs[1], y, zs[0])], [P(xs[0], y, zs[1]), P(xs[1], y, zs[1])])
      edges.push([P(xs[0], y, zs[0]), P(xs[0], y, zs[1])], [P(xs[1], y, zs[0]), P(xs[1], y, zs[1])])
    }
    for (let fl = 3; fl < h; fl += 3.2) if (r() < 0.5) edges.push([P(xs[0], fl, zs[0]), P(xs[1], fl, zs[0])])
    edges.forEach((e) => { if (r() < 0.6) add(e[0], e[1], { start: when(range(r, 0.3, 1)), bright: range(r, 0.25, 0.6) }) })
  }

  // geometry: one line segment per entry, attributes carry the reveal information
  const n = segs.length
  const pos = new Float32Array(n * 6), along = new Float32Array(n * 2), info = new Float32Array(n * 8)
  segs.forEach((g, i) => {
    pos.set(g.a, i * 6); pos.set(g.b, i * 6 + 3)
    along[i * 2] = 0; along[i * 2 + 1] = 1
    const v = [g.start, g.dur, g.bright, g.reach]
    info.set(v, i * 8); info.set(v, i * 8 + 4)
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aAlong', new THREE.BufferAttribute(along, 1))
  geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4))
  const dash = new Float32Array(n * 2); segs.forEach((g, i) => { dash[i * 2] = g.dash; dash[i * 2 + 1] = g.dash })
  geo.setAttribute('aDash', new THREE.BufferAttribute(dash, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uPulse: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float aAlong; attribute vec4 aInfo; attribute float aDash;
      varying float vAlong; varying vec4 vInfo; varying float vDist; varying float vDash;
      void main() {
        vAlong = aAlong; vInfo = aInfo; vDash = aDash;
        vec4 wp = modelMatrix * vec4(position, 1.);
        vDist = length(wp.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uAmt, uPulse;
      varying float vAlong; varying vec4 vInfo; varying float vDist; varying float vDash;
      void main() {
        float prog = clamp((uTime - vInfo.x) / vInfo.y, 0., 1.);
        prog = prog * prog * (3. - 2. * prog) * vInfo.w;            // ease, and some never finish
        if (vAlong > prog) discard;
        if (vDash > 0. && fract(vAlong * vDash) > .62) discard;
        float head = smoothstep(.06, 0., prog - vAlong) * step(prog, vInfo.w - .001);   // the drawing tip glows
        float fog = exp(-max(vDist - 4., 0.) / 26.);
        float b = vInfo.z * (.55 + 1.4 * head) * fog * uAmt * (1. + .6 * uPulse);
        gl_FragColor = vec4(vec3(.80, .80, .78) * b, 1.);
      }`,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const obj = new THREE.LineSegments(geo, mat)
  obj.frustumCulled = false
  return {
    object: obj,
    update(P, gain = 1) { mat.uniforms.uTime.value = P.t; mat.uniforms.uAmt.value = P.lines * 1.25 * gain; mat.uniforms.uPulse.value = P.pulse || 0 },
  }
}
