// STONE ASSET LOADING · STONE MOVEMENT AND ROTATION · MATERIAL AND TEXTURE TRANSITIONS ·
// GRAFFITI AND POSTER INTEGRATION · LIGHTING · PARTICLE DISSOLUTION
//
// The 35 painted fragments in ../taslar are flat cutouts (PNG with alpha), not 3D models.
// Each cutout is turned into a real 3D relief here: its alpha silhouette is kept exactly, a distance
// field inside the silhouette gives the body its thickness (thick in the middle, thin at the broken
// edge), and the image luminance adds surface relief. The front carries the original photo texture,
// the back is raw concrete. Normals come from the geometry plus a bump from the texture itself.
import * as THREE from 'three'
import { rngFor, range } from './rng.js'
import { NOISE_GLSL, flowGLSL } from './flowfield.js'
import { ss, win, clamp, TRAVEL, SPIN, pulseAt } from './timeline.js'

const COLS = 8, ROWS = 5, CELL = 320, NTEX = 35
const GRID = 72                                   // relief resolution per stone
const NMAIN = 90, NCHIP = 150
const PER_STONE_PARTICLES = 800

// ── loading ──
function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => res(im)
    im.onerror = () => rej(new Error('failed ' + url))
    im.src = url
  })
}
export async function loadStoneImages(base, fallback) {
  const names = Array.from({ length: NTEX }, (_, i) => `tas_${String(i + 1).padStart(2, '0')}.png`)
  return Promise.all(names.map(async (n) => {
    try { return await loadImage(base + n) } catch (e) {
      console.warn('[stones] local load failed, trying fallback', n)
      return loadImage(fallback + n)
    }
  }))
}

// ── atlas + per stone analysis (silhouette, distance field, colour) ──
function buildAtlas(images) {
  const cv = document.createElement('canvas')
  cv.width = COLS * CELL; cv.height = ROWS * CELL
  const g = cv.getContext('2d', { willReadFrequently: true })
  const info = []
  images.forEach((im, i) => {
    const cx = i % COLS, cy = Math.floor(i / COLS)
    const k = Math.min((CELL * 0.92) / im.width, (CELL * 0.92) / im.height)
    const w = im.width * k, h = im.height * k
    g.drawImage(im, cx * CELL + (CELL - w) / 2, cy * CELL + (CELL - h) / 2, w, h)
    info.push({ cx, cy, srcArea: im.width * im.height })
  })
  const data = g.getImageData(0, 0, cv.width, cv.height).data
  return { canvas: cv, data, info }
}

function analyse(atlas, i) {
  const { cx, cy } = atlas.info[i]
  const W = COLS * CELL, n = GRID + 1
  const px = (u, v) => {                          // u,v in 0..1, v up
    const x = Math.min(CELL - 1, Math.floor(u * CELL)) + cx * CELL
    const y = Math.min(CELL - 1, Math.floor((1 - v) * CELL)) + cy * CELL
    return (y * W + x) * 4
  }
  const inside = new Uint8Array(n * n), lum = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    const o = px(k / GRID, j / GRID), d = atlas.data
    inside[j * n + k] = d[o + 3] > 127 ? 1 : 0
    lum[j * n + k] = (0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2]) / 255
  }
  // chamfer distance transform (inside → distance to edge, in grid steps)
  const D = new Float32Array(n * n)
  for (let q = 0; q < n * n; q++) D[q] = inside[q] ? 1e6 : 0
  const a = 1, b = Math.SQRT2
  for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    const q = j * n + k; if (!D[q]) continue
    let m = D[q]
    if (k > 0) m = Math.min(m, D[q - 1] + a); else m = Math.min(m, a)
    if (j > 0) m = Math.min(m, D[q - n] + a, k > 0 ? D[q - n - 1] + b : b, k < n - 1 ? D[q - n + 1] + b : b); else m = Math.min(m, a)
    D[q] = m
  }
  for (let j = n - 1; j >= 0; j--) for (let k = n - 1; k >= 0; k--) {
    const q = j * n + k; if (!D[q]) continue
    let m = D[q]
    if (k < n - 1) m = Math.min(m, D[q + 1] + a); else m = Math.min(m, a)
    if (j < n - 1) m = Math.min(m, D[q + n] + a, k < n - 1 ? D[q + n + 1] + b : b, k > 0 ? D[q + n - 1] + b : b); else m = Math.min(m, a)
    D[q] = m
  }
  let maxD = 1; for (let q = 0; q < n * n; q++) maxD = Math.max(maxD, D[q])
  // average colour (for light traces) from the real pixels
  let r = 0, g2 = 0, bl = 0, c = 0
  for (let y = 0; y < CELL; y += 3) for (let x = 0; x < CELL; x += 3) {
    const o = ((cy * CELL + y) * W + cx * CELL + x) * 4, d = atlas.data
    if (d[o + 3] > 127) { r += d[o]; g2 += d[o + 1]; bl += d[o + 2]; c++ }
  }
  const avg = c ? [r / c / 255, g2 / c / 255, bl / c / 255] : [0.6, 0.6, 0.6]
  return { inside, lum, D, maxD, avg }
}

function buildGeometry(an, rr) {
  const n = GRID + 1
  const thick = range(rr, 0.11, 0.2), back = range(rr, 0.55, 0.8)
  const pos = [], uv = [], hAttr = [], side = [], idx = []
  const H = new Float32Array(n * n)
  for (let s = 0; s < 2; s++) {
    for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
      const q = j * n + k
      const dn = an.D[q] / an.maxD
      const body = Math.pow(dn, 0.55)
      const relief = (an.lum[q] - 0.5) * 0.035 * Math.min(1, dn * 4)
      const h = s === 0 ? thick * body + relief : -(thick * back * Math.pow(dn, 0.7)) - relief * 0.5
      if (s === 0) H[q] = h
      pos.push(k / GRID - 0.5, j / GRID - 0.5, h)
      uv.push(k / GRID, j / GRID)
      hAttr.push(dn); side.push(s === 0 ? 1 : -1)
    }
    const o = s * n * n
    for (let j = 0; j < GRID; j++) for (let k = 0; k < GRID; k++) {
      const q = j * n + k
      if (!(an.inside[q] || an.inside[q + 1] || an.inside[q + n] || an.inside[q + n + 1])) continue
      const A = o + q, B = o + q + 1, C = o + q + n, Dd = o + q + n + 1
      if (s === 0) idx.push(A, B, Dd, A, Dd, C); else idx.push(A, Dd, B, A, C, Dd)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('aH', new THREE.Float32BufferAttribute(hAttr, 1))
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return { geo, H }
}

// ── the stone shader ──
const STONE_VS = /* glsl */`
  attribute float aH; attribute float aSide;
  varying vec2 vUv; varying vec3 vWPos; varying vec3 vWNrm; varying float vH; varying float vSide;
  void main() {
    vUv = uv; vH = aH; vSide = aSide;
    vec4 wp = modelMatrix * vec4(position, 1.);
    vWPos = wp.xyz;
    vWNrm = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`

const STONE_FS = /* glsl */`
  uniform sampler2D uAtlas;
  uniform vec4 uCell;
  uniform float uSeed, uForm, uAppear, uColor, uPoster, uPosterSeed, uDissolve, uGlow, uLight, uFade, uTime;
  varying vec2 vUv; varying vec3 vWPos; varying vec3 vWNrm; varying float vH; varying float vSide;
  ${NOISE_GLSL}
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  vec3 perturb(vec3 p, vec3 n, float h) {
    vec3 sx = dFdx(p), sy = dFdy(p);
    vec3 r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - grad);
  }

  // torn, layered posters: printed graphics only (bands, halftone, rings), never text
  vec4 posters(vec2 q, float seed, float amt) {
    vec3 acc = vec3(0.); float a = 0.;
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      vec3 h = hash31(seed * 11.3 + fk * 5.7);
      vec2 c = .5 + (h.xy - .5) * .32;
      vec2 p = rot((h.z - .5) * .7) * (q - c);
      vec2 size = vec2(.16 + .14 * h.x, .2 + .14 * h.y);
      float tear = (vnoise(p * vec2(38., 7.) + h.x * 9.) - .5) * .06 + (vnoise(p * 95.) - .5) * .018;
      float ins = step(abs(p.x), size.x + tear) * step(abs(p.y), size.y + tear * 1.3);
      float peel = smoothstep(.6, .55, fbm(p * 6. + h.z * 5.) + (1. - amt) * .9 - fk * .08);
      ins *= peel;
      vec3 paper = mix(vec3(.86, .82, .72), vec3(.78, .76, .7), h.y);
      vec3 inkA = h.z < .33 ? vec3(.72, .2, .16) : h.z < .66 ? vec3(.12, .3, .46) : vec3(.9, .62, .12);
      vec3 inkB = h.x < .5 ? vec3(.14, .13, .12) : vec3(.86, .34, .52);
      float band = step(.55, fract(p.y * (2. + floor(h.x * 4.)) + h.y)) * step(h.z, .6);
      float ring = smoothstep(.012, 0., abs(length(p - (h.yx - .5) * .15) - .06 - .04 * h.x));
      float block = step(abs(p.x + .05), .06) * step(abs(p.y - .08), .1) * step(.5, h.y);
      vec2 hc = fract(rot(.785) * p * 70.) - .5;
      float dots = smoothstep(.32, .18, length(hc)) * smoothstep(-.1, .2, p.y);
      vec3 ink = mix(paper, inkA, max(band * .85, block));
      ink = mix(ink, inkB, ring);
      ink = mix(ink, ink * .62, dots * .45);
      ink = mix(ink, vec3(dot(ink, vec3(.333))), .25 + .3 * fk);          // the older sheet is more faded
      ink *= .88 + .12 * vnoise(p * vec2(320., 28.));                     // paper fibres
      ink *= 1. - .18 * smoothstep(.02, 0., abs(p.x * .8 + p.y * .4 - h.x * .1));   // a fold
      acc = mix(acc, ink, ins); a = max(a, ins);
    }
    return vec4(acc, a);
  }

  void main() {
    vec4 tex = texture2D(uAtlas, uCell.xy + vUv * uCell.zw);
    if (tex.a < .5) discard;

    // dissolution: the same noise decides when each particle leaves (see dissolve particles)
    float dn = vnoise(vUv * 6. + uSeed * 13.);
    float dth = uDissolve * 1.08 - .04;
    if (uDissolve > 0. && dn < dth) discard;
    float dEdge = smoothstep(.07, 0., dn - dth) * step(.001, uDissolve);

    float lum = dot(tex.rgb, vec3(.3, .59, .11));
    float chroma = max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b));

    // grey concrete version of the surface
    vec3 concrete = vec3(lum) * vec3(.97, .955, .93);
    concrete = mix(concrete, concrete * concrete * 1.7, .25);
    // colour emerges in patches, like layers uncovered by weather
    float pn = fbm(vUv * 3.2 + uSeed * 7.);
    float m = smoothstep(pn - .14, pn + .14, uColor * 1.3 - .12);
    float sc = abs(fract(dot(vUv, vec2(.82, .57)) * 13. + fbm(vUv * 5. + uSeed) * 3.) - .5);
    float scratch = smoothstep(.04, 0., sc) * step(.55, vnoise(vUv * 4. + uSeed * 3.)) * m;
    vec3 paint = mix(vec3(lum), tex.rgb, 1.55) * 1.12;                     // pigment a little richer than the photo
    vec3 base = mix(concrete, clamp(paint, 0., 1.), m * (1. - .75 * scratch));
    base = mix(base, base * vec3(.9, .88, .84) + .035, .25 * m * fbm(vUv * 14. + uSeed));   // weathered pigment
    if (uPoster > 0. && vSide > 0.) {
      vec4 pc = posters(vUv, uPosterSeed, uPoster);
      pc.rgb *= .62 + .55 * lum;                                            // stone texture shows through
      base = mix(base, pc.rgb, pc.a * .88 * tex.a);
    }
    if (vSide < 0.) base = concrete * .8;                                   // broken back: raw concrete

    // texture detail is revealed gradually as matter forms
    float detail = smoothstep(.6, 1., uForm);
    base = mix(vec3(.3 + .35 * lum), base, detail);

    // lighting: one warm key from above, a cool low fill, soft rim
    vec3 N = normalize(vWNrm) * (gl_FrontFacing ? 1. : -1.);
    N = perturb(vWPos, N, lum * .03 * detail);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(vec3(.35, .85, .3));
    float key = max(dot(N, L), 0.);
    float fill = max(dot(N, normalize(vec3(-.6, -.25, -.5))), 0.);
    float ao = mix(.68, 1., smoothstep(0., .55, vH)) * (.72 + .28 * smoothstep(.08, .5, lum));
    float spec = pow(max(dot(N, normalize(L + V)), 0.), 22.) * (.04 + .3 * chroma * m);
    float rim = pow(1. - abs(dot(N, V)), 3.);
    vec3 lit = base * (vec3(1., .97, .92) * key * 1.15 + vec3(.75, .8, .9) * fill * .3 + .34) * ao * uLight;
    lit *= 1.3;
    lit += spec * vec3(1., .96, .9) + rim * .16 * base;
    lit += base * uGlow * .45 + rim * uGlow * .25;
    float dist = length(vWPos - cameraPosition);
    lit *= exp(-max(dist - 11., 0.) / 34.);
    lit += paint * m * .06 * (1. - scratch);

    // early stages: fragmented outlines, contour lines, a transparent shell
    float iso = vH * 9. + uSeed;
    float contour = 1. - clamp(abs(fract(iso) - .5) / fwidth(iso) - .5, 0., 1.);
    vec2 gq = vUv * 20.;
    vec2 gd = abs(fract(gq + .5) - .5) / fwidth(gq);
    float grid = 1. - clamp(min(gd.x, gd.y) - .5, 0., 1.);
    float edge = 1. - smoothstep(0., .14, vH);
    float wireVis = step(vnoise(vUv * 4.5 + uSeed * 3.), clamp(uForm * 2.4 + .05, 0., 1.));
    float wire = max(max(contour * .55, grid * .25), edge * .9) * wireVis * (1. - smoothstep(.55, .95, uForm));
    float shell = smoothstep(.12, .45, uForm) * (1. - smoothstep(.6, .95, uForm)) * (.12 + .3 * pow(1. - abs(dot(N, V)), 2.));
    float sk = smoothstep(.42, 1., uForm);
    float nm = vnoise(vUv * 9. + uSeed * 5.) * .7 + hash12(floor(gl_FragCoord.xy) + uSeed * 31.) * .3;
    float th = sk * 1.1 - .03;
    float solid = step(nm, th) * step(.001, sk);
    float spark = smoothstep(.07, 0., abs(nm - th)) * step(.001, sk) * (1. - sk);

    vec3 wireCol = vec3(.8, .81, .83) * (wire + shell) * exp(-max(dist - 9., 0.) / 26.);
    vec3 col = mix(wireCol, lit, solid) + vec3(.95, .9, .8) * spark * .5 * (1. - solid);
    col += tex.rgb * dEdge * 1.4 * (.4 + .6 * m) + vec3(.6) * dEdge * (1. - m) * .6;
    float alpha = max(clamp(wire + shell + spark, 0., 1.), solid) * uAppear;
    if (alpha < .01) discard;
    gl_FragColor = vec4(col * uFade, alpha);
  }`

// ── per stone choreography (all seeded) ──
function design() {
  const r = rngFor('stones')
  const order = Array.from({ length: NTEX }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  const list = []
  const unit = () => { const z = range(r, -1, 1), a = range(r, 0, 6.2832), s = Math.sqrt(1 - z * z); return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a)) }
  for (let i = 0; i < NMAIN + NCHIP; i++) {
    const chip = i >= NMAIN
    const c = { i, chip }
    c.tex = chip ? Math.floor(r() * NTEX) : order[i % NTEX]
    c.mirror = !chip && i >= NTEX ? -1 : (r() < 0.2 ? -1 : 1)
    if (!chip) {
      // births: a few early arrivals, more through Marks, the crowd for Living
      c.birth = i < 10 ? 46 + 38 * Math.pow(i / 10, 1.15) + range(r, -2, 2)
        : i < 24 ? 88 + 62 * ((i - 10) / 14) + range(r, -3, 3)
          : 138 + 34 * ((i - 24) / 66) + range(r, -2, 2)
      c.formDur = i < 10 ? range(r, 22, 28) : range(r, 12, 18)
      c.scale = i < 10 ? range(r, 2.8, 4.0) : range(r, 1.7, 3.6)
      c.r = range(r, 6, 13)
    } else {
      c.birth = range(r, 105, 175)
      c.formDur = range(r, 6, 10)
      c.scale = range(r, 0.35, 0.95)
      c.r = range(r, 4.5, 15)
    }
    // home direction: the early stones settle one per wall (walls act independently)
    const wall = i % 3
    c.home = (wall - 1) * Math.PI / 2 + range(r, -0.6, 0.6)
    c.y = range(r, -1.9, 2.3)
    c.dir = r() < 0.6 ? 1 : -1
    c.w = range(r, 0.6, 1.4)
    c.ph = [range(r, 0, 6.28), range(r, 0, 6.28), range(r, 0, 6.28), range(r, 0, 6.28), range(r, 0, 6.28)]
    c.axis = unit(); c.axis2 = unit()
    c.spinRate = range(r, 0.35, 1.3) * (r() < 0.5 ? -1 : 1) * (chip ? 1.6 : 1)
    c.rot0 = range(r, 0, 6.28)
    // pairs that drift towards each other every now and then
    c.pairSign = i % 2 ? 1 : -1
    c.pairPh = range(r, 0, 6.28)
    if (!chip && i % 2 === 1) { const p = list[i - 1]; c.home = p.home + range(r, 0.1, 0.25); c.r = p.r + range(r, -1, 1); c.y = p.y + range(r, -0.6, 0.6); c.pairPh = p.pairPh }
    // surface story: colour (some stay grey), posters, light traces
    const cls = r()
    c.colorStart = cls < 0.62 ? range(r, 96, 150) : cls < 0.9 ? range(r, 150, 180) : 1e9
    c.colorDur = range(r, 14, 24)
    c.posterStart = !chip && r() < 0.32 ? range(r, 104, 175) : 1e9
    c.posterSeed = range(r, 0, 100)
    c.trailStart = !chip && r() < 0.5 ? range(r, 96, 150) : 1e9
    c.dissolveStart = chip ? range(r, 222, 230) : 222 + range(r, 0, 10)
    c.dissolveDur = range(r, 6, 9)
    c.seed = range(r, 0, 50)
    list.push(c)
  }
  return list
}

// position and orientation of stone c at time t (pure function, also used for the trails)
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion()
const radiusAt = (t) => 1 - 0.3 * win(160, 192, 208, 228, t)
export function place(c, t, out) {
  const ph = c.ph
  const wander = 0.2 * Math.sin(0.031 * t + ph[0]) + 0.09 * Math.sin(0.077 * t + ph[1])
  const pair = c.chip ? 0 : 0.16 * Math.sin(0.045 * t + c.pairPh) * c.pairSign
  const theta = c.home + wander + pair + c.dir * c.w * TRAVEL(t) * (c.chip ? 1.4 : 1)
  const arrive = 1 - ss(c.birth - 4, c.birth + c.formDur, t)            // drift in from the depth
  const rad = c.r * radiusAt(t) + 0.5 * Math.sin(0.05 * t + ph[2]) + 7 * arrive * arrive
  const y = c.y + 0.35 * Math.sin(0.043 * t + ph[3])
  out.position.set(Math.sin(theta) * rad, y, -Math.cos(theta) * rad)
  _q1.setFromAxisAngle(c.axis, c.spinRate * SPIN(t) + c.rot0)
  _q2.setFromAxisAngle(c.axis2, 0.35 * Math.sin(0.05 * t + ph[4]))
  out.quaternion.copy(_q1).multiply(_q2)
  out.scale.set(c.scale * c.mirror, c.scale, c.scale)
}

export async function createStones({ images, quality = 1 }) {
  const atlas = buildAtlas(images)
  const atlasTex = new THREE.CanvasTexture(atlas.canvas)
  atlasTex.colorSpace = THREE.NoColorSpace
  atlasTex.generateMipmaps = true
  atlasTex.minFilter = THREE.LinearMipmapLinearFilter
  atlasTex.anisotropy = 16
  const rr = rngFor('geo')
  const analysis = [], geos = [], heights = []
  for (let i = 0; i < NTEX; i++) {
    const an = analyse(atlas, i); analysis.push(an)
    const { geo, H } = buildGeometry(an, rr); geos.push(geo); heights.push(H)
  }
  const cellOf = (k) => { const cx = k % COLS, cy = Math.floor(k / COLS); return new THREE.Vector4(cx / COLS, 1 - (cy + 1) / ROWS, 1 / COLS, 1 / ROWS) }

  const shared = { uAtlas: { value: atlasTex }, uLight: { value: 1 }, uFade: { value: 1 }, uTime: { value: 0 } }
  const cfg = design()
  const group = new THREE.Group()
  const stones = cfg.map((c) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        uCell: { value: cellOf(c.tex) }, uSeed: { value: c.seed }, uForm: { value: 0 }, uAppear: { value: 0 },
        uColor: { value: 0 }, uPoster: { value: 0 }, uPosterSeed: { value: c.posterSeed }, uDissolve: { value: 0 }, uGlow: { value: 0 },
      },
      vertexShader: STONE_VS, fragmentShader: STONE_FS,
      side: THREE.DoubleSide, transparent: true, depthWrite: true,
    })
    const mesh = new THREE.Mesh(geos[c.tex], mat)
    mesh.visible = false
    group.add(mesh)
    return { c, mesh, mat }
  })

  // ── light traces that follow some stones (accumulated movement, not a grid) ──
  const TR_N = 64, TR_DT = 0.085
  const trailed = stones.filter((s) => s.c.trailStart < 1e8)
  const trPos = new Float32Array(trailed.length * (TR_N - 1) * 6)
  const trCol = new Float32Array(trailed.length * (TR_N - 1) * 6)
  const trGeo = new THREE.BufferGeometry()
  trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3))
  trGeo.setAttribute('color', new THREE.BufferAttribute(trCol, 3))
  const trails = new THREE.LineSegments(trGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }))
  trails.frustumCulled = false

  // ── dissolution particles: points sampled from each main stone's real pixels ──
  const pr = rngFor('release')
  const NP = Math.floor(PER_STONE_PARTICLES * quality) * NMAIN
  const pUV = new Float32Array(NP * 2), pLoc = new Float32Array(NP * 3), pIdx = new Float32Array(NP * 2)
  let o = 0
  for (let s = 0; s < NMAIN; s++) {
    const c = cfg[s], an = analysis[c.tex], H = heights[c.tex], n = GRID + 1
    const per = NP / NMAIN
    for (let k = 0; k < per; k++) {
      let u, v, q, tries = 0
      do { u = pr(); v = pr(); q = Math.round(v * GRID) * n + Math.round(u * GRID); tries++ } while (!an.inside[q] && tries < 60)
      const front = pr() < 0.75
      pUV.set([u, v], o * 2)
      pLoc.set([u - 0.5, v - 0.5, front ? H[q] : -H[q] * 0.6], o * 3)
      pIdx.set([s, pr()], o * 2)
      o++
    }
  }
  const stoneData = new Float32Array(4 * 6 * NMAIN)
  const dataTex = new THREE.DataTexture(stoneData, 6, NMAIN, THREE.RGBAFormat, THREE.FloatType)
  dataTex.needsUpdate = true
  const pGeo = new THREE.BufferGeometry()
  pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3))
  pGeo.setAttribute('aUV', new THREE.BufferAttribute(pUV, 2))
  pGeo.setAttribute('aLoc', new THREE.BufferAttribute(pLoc, 3))
  pGeo.setAttribute('aIdx', new THREE.BufferAttribute(pIdx, 2))
  const pMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAtlas: { value: atlasTex }, uData: { value: dataTex }, uPx: { value: 1 }, uFade: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec2 aUV; attribute vec3 aLoc; attribute vec2 aIdx;
      uniform float uTime, uPx, uFade; uniform sampler2D uAtlas; uniform sampler2D uData;
      varying vec3 vCol; varying float vA;
      ${NOISE_GLSL}
      ${flowGLSL(7)}
      void main() {
        int s = int(aIdx.x + .5);
        mat4 M = mat4(texelFetch(uData, ivec2(0, s), 0), texelFetch(uData, ivec2(1, s), 0), texelFetch(uData, ivec2(2, s), 0), texelFetch(uData, ivec2(3, s), 0));
        vec4 d1 = texelFetch(uData, ivec2(4, s), 0);   // cell offset xy, colour amount, seed
        vec4 d2 = texelFetch(uData, ivec2(5, s), 0);   // dissolve start, duration
        float dn = vnoise(aUV * 6. + d1.w * 13.);
        float tr = d2.x + d2.y * (dn + .04) / 1.08;    // the moment this bit of surface disappears
        float age = uTime - tr;
        if (age < 0. || d2.x > 1e8) { gl_Position = vec4(2., 2., 2., 1.); vA = 0.; return; }
        vec3 p = (M * vec4(aLoc, 1.)).xyz;
        vec3 p0 = p;
        float dt = min(age, 16.) / 14.;
        for (int i = 0; i < 14; i++) p += (flowAt(p, tr + dt * float(i)) * .8 + vec3(0., .025, 0.)) * dt;
        p += normalize(p0) * .06 * age + (hash31(aIdx.y * 91.7) - .5) * .25 * smoothstep(0., 4., age);
        vec4 tex = texture2D(uAtlas, d1.xy + aUV * vec2(${(1 / COLS).toFixed(6)}, ${(1 / ROWS).toFixed(6)}));
        float g = dot(tex.rgb, vec3(.3, .59, .11));
        vCol = mix(vec3(g) * vec3(.97, .95, .92), tex.rgb, d1.z) * 1.25;
        vA = exp(-age / 9.) * (.5 + .5 * smoothstep(0., .6, age)) * (.55 + .45 * aIdx.y) * uFade;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (1.2 + 1.3 * aIdx.y) * clamp(9. / -mv.z, .6, 1.8);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vA;
      void main() { float d = smoothstep(.5, .05, length(gl_PointCoord - .5)); gl_FragColor = vec4(vCol * vA * d, 1.); }`,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const release = new THREE.Points(pGeo, pMat)
  release.frustumCulled = false

  const tmp = new THREE.Object3D()
  return {
    group, trails, release,
    update(P, px) {
      const t = P.t
      shared.uLight.value = P.light
      shared.uFade.value = 1
      shared.uTime.value = t
      stones.forEach(({ c, mesh, mat }, si) => {
        let appear = ss(c.birth - 2, c.birth + 3, t)
        if (c.chip) appear *= P.chips > 0 ? 1 : 0
        const gone = c.dissolveStart < 1e8 && t > c.dissolveStart + c.dissolveDur + 0.5
        mesh.visible = appear > 0.001 && !gone
        if (!mesh.visible && !(si < NMAIN)) return
        place(c, t, mesh)
        mesh.scale.multiplyScalar(1 + 0.06 * pulseAt(t, 0) * P.climaxBoost)
        mesh.updateMatrixWorld()
        const u = mat.uniforms
        u.uAppear.value = appear
        u.uForm.value = ss(c.birth, c.birth + c.formDur, t)
        const col = ss(c.colorStart, c.colorStart + c.colorDur, t)
        u.uColor.value = col
        u.uPoster.value = ss(c.posterStart, c.posterStart + 10, t)
        u.uDissolve.value = clamp((t - c.dissolveStart) / c.dissolveDur)
        // pulse: each wall receives it a little later in Marks; light also rises on trailed stones
        const wallIdx = Math.round(Math.atan2(mesh.position.x, -mesh.position.z) / (Math.PI / 2)) + 1
        u.uGlow.value = pulseAt(t, (wallIdx - 1) * P.wallDelay) * 0.55 * (0.4 + 0.6 * col) + 0.15 * P.climax
        if (si < NMAIN) {
          const e = mesh.matrixWorld.elements, b = si * 24
          for (let k = 0; k < 16; k++) stoneData[b + k] = e[k]
          const cell = mat.uniforms.uCell.value
          stoneData[b + 16] = cell.x; stoneData[b + 17] = cell.y; stoneData[b + 18] = col; stoneData[b + 19] = c.seed
          stoneData[b + 20] = c.dissolveStart; stoneData[b + 21] = c.dissolveDur
        }
      })
      dataTex.needsUpdate = true
      pMat.uniforms.uTime.value = t; pMat.uniforms.uPx.value = px; pMat.uniforms.uFade.value = P.fade
      release.visible = t > 221

      // trails
      let w = 0
      trailed.forEach(({ c }) => {
        const amt = ss(c.trailStart, c.trailStart + 12, t) * P.trail * ss(c.birth + c.formDur * 0.6, c.birth + c.formDur, t)
        const tint = analysis[c.tex].avg, colAmt = ss(c.colorStart, c.colorStart + c.colorDur, t)
        let prev = null
        for (let k = 0; k < TR_N; k++) {
          place(c, t - k * TR_DT * (1 + 0.6 * P.climax), tmp)
          const p = tmp.position
          if (prev) {
            const f0 = 1 - (k - 1) / TR_N, f1 = 1 - k / TR_N
            trPos.set([prev.x, prev.y, prev.z, p.x, p.y, p.z], w * 6)
            const cc = [0, 1, 2].map((j) => (0.75 + (tint[j] * 1.4 - 0.75) * colAmt) * amt * 0.38)
            trCol.set([cc[0] * f0 * f0, cc[1] * f0 * f0, cc[2] * f0 * f0, cc[0] * f1 * f1, cc[1] * f1 * f1, cc[2] * f1 * f1], w * 6)
            w++
          }
          prev = p.clone()
        }
      })
      trGeo.attributes.position.needsUpdate = true
      trGeo.attributes.color.needsUpdate = true
      trails.visible = P.trail > 0.001
    },
  }
}
