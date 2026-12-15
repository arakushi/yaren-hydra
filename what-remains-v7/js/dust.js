// DUST PARTICLE SIMULATION
// Particles are born at slowly moving "sources" in the room and carried by the curl flow field.
// Grains from one source follow neighbouring streamlines, so they gather into silk-like ribbons
// with wide black gaps between them. Each particle's path is integrated in the vertex shader from
// its birth time, so the dust is the same on every run and at every seek position.
import * as THREE from 'three'
import { rngFor } from './rng.js'
import { flowGLSL, NOISE_GLSL } from './flowfield.js'

export function createDust({ count = 60000, sources = 72, steps = 26 } = {}) {
  const r = rngFor('dust')
  const seed = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    // sources get unequal shares: a few dense currents, many faint ones
    const s = Math.floor(Math.pow(r(), 1.6) * sources)
    seed.set([s, r(), r(), r()], i * 4)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uAmt: { value: 0 }, uActive: { value: 0 }, uCol: { value: 0 },
      uPx: { value: 1 }, uPulse: { value: 0 },
    },
    vertexShader: /* glsl */`
      #define NS ${sources}.
      #define STEPS ${steps}
      attribute vec4 aSeed;
      uniform float uTime, uAmt, uActive, uCol, uPx, uPulse;
      varying vec3 vCol; varying float vA;
      ${NOISE_GLSL}
      ${flowGLSL(7)}
      vec3 source(float s, float t) {
        vec3 h = hash31(s * 7.13 + 1.7), g = hash31(s * 3.91 + 9.2);
        float rad = 5. + 11. * h.x;
        float ang = h.y * 6.2832 + .012 * t * (g.x - .5);
        float y = (h.z - .5) * 5.5 + .8 * sin(.04 * t + g.y * 6.28);
        return vec3(sin(ang) * rad, y, -cos(ang) * rad);
      }
      void main() {
        float s = aSeed.x;
        vec3 h = hash31(s * 1.37 + 4.1);
        float L = 13. + 10. * h.x;                                  // lifetime of a grain
        float age = mod(uTime + aSeed.z * L, L);
        float tb = uTime - age;
        float spread = .12 + .35 * h.y;                           // ribbon width
        vec3 off = (hash31(aSeed.y * 97.1 + aSeed.w * 13.3) - .5) * spread;
        off.y *= .35;
        vec3 p = source(s, tb) + off;
        float dt = age / float(STEPS);
        for (int i = 0; i < STEPS; i++) p += flowAt(p, tb + dt * float(i)) * dt;
        float act = smoothstep(0., .04, uActive - s / NS);   // currents switch on one by one
        float life = pow(sin(3.14159 * age / L), 1.4);
        float bright = (.35 + .65 * h.z) * (.6 + .4 * aSeed.w);
        vA = life * act * uAmt * bright * (1. + .5 * uPulse);
        vec3 pal = h.z < .25 ? vec3(1., .34, .22) : h.z < .45 ? vec3(.2, .7, .85) : h.z < .62 ? vec3(1., .78, .25) : h.z < .78 ? vec3(.95, .38, .62) : vec3(.9, .9, .88);
        vCol = mix(vec3(.86, .86, .84), pal, uCol * step(.3, h.y));
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        gl_PointSize = uPx * (.75 + .7 * aSeed.w) * clamp(9. / dist, .7, 1.5);   // fine, individually readable grains
        if (vA < .002) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vA;
      void main() {
        vec2 q = gl_PointCoord - .5;
        float d = smoothstep(.5, .15, length(q));
        gl_FragColor = vec4(vCol * vA * d, 1.);
      }`,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const obj = new THREE.Points(geo, mat)
  obj.frustumCulled = false
  return {
    object: obj,
    update(P, px) {
      const u = mat.uniforms
      u.uTime.value = P.t; u.uAmt.value = P.dust * 0.75; u.uActive.value = P.dustActive
      u.uCol.value = P.dustCol; u.uPx.value = px; u.uPulse.value = P.pulse || 0
    },
  }
}
