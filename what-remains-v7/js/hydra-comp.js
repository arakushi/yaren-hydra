// GLITCH AND CHROMATIC DISPLACEMENT · FEEDBACK AND COMPOSITING (Hydra side)
//
//   s0  the Three.js canvas (three bands: stones / dust / lines + traces)
//   o1  lines and light traces with persistence          (traces of movement accumulate)
//   o2  dust with curling feedback                       (grains become silk)
//   o3  vertical colour lines rising out of the painted stones (Living)
//   o0  final composite: selective scanlines, block fragments, luminance displacement,
//       RGB split, pulses, wall rhythms, temporal feedback, grade, fade
//
// The glitch never starts from random noise: every displaced or stretched pixel is sampled from the
// stone layer, and the colour lines take their colour from the paint, so grey stones barely glitch.

export function defineHydra({ flip = true } = {}) {
  // GLSL expression for "sample band b of the source at vec2 variable v"
  const band = (b, v, tex = 'tSrc') => flip
    ? `texture2D(${tex}, vec2(${v}.x, (${2 - b}. + clamp(${v}.y, .5 / resolution.y, 1. - .5 / resolution.y)) / 3.))`
    : `texture2D(${tex}, vec2(${v}.x, (${b}. + clamp(${v}.y, .5 / resolution.y, 1. - .5 / resolution.y)) / 3.))`
  const HASH = (v) => `fract(sin(dot(${v}, vec2(12.9898, 78.233))) * 43758.5453)`

  setFunction({
    name: 'bandAt', type: 'src',
    inputs: [{ type: 'sampler2D', name: 'tSrc', default: NaN }, { type: 'float', name: 'b', default: 0 }],
    glsl: `
      vec2 v = _st;
      if (b < .5) return ${band(0, 'v')};
      if (b < 1.5) return ${band(1, 'v')};
      return ${band(2, 'v')};`,
  })

  // multiply down, minus a tiny constant so 8 bit feedback really reaches black (no ghosting)
  setFunction({
    name: 'fadeTo', type: 'color',
    inputs: [{ type: 'float', name: 'k', default: 0.9 }, { type: 'float', name: 'sub', default: 0.003 }],
    glsl: `return vec4(max(_c0.rgb * k - sub, 0.), 1.);`,
  })

  setFunction({
    name: 'maxIn', type: 'combine',
    inputs: [{ type: 'float', name: 'amt', default: 1 }],
    glsl: `return vec4(max(_c0.rgb, _c1.rgb * amt), 1.);`,
  })

  // vertical colour lines rising (sometimes falling) out of the coloured stones
  setFunction({
    name: 'vbleed', type: 'src',
    inputs: [{ type: 'sampler2D', name: 'tSrc', default: NaN }, { type: 'float', name: 'amt', default: 0 },
      { type: 'float', name: 'thin', default: 0 }, { type: 'float', name: 'tl', default: 0 }],
    glsl: `
      float time = tl;
      if (amt <= .001) return vec4(0., 0., 0., 1.);
      vec2 uv = _st;
      float strips = 1100.;
      float sx = floor(uv.x * strips);
      float h1 = ${HASH('vec2(sx, 1.7)')}, h2 = ${HASH('vec2(sx, 2.3)')}, h3 = ${HASH('vec2(sx, 3.1)')};
      float dens = smoothstep(-.2, .75, _noise(vec3(uv.x * 4. - time * .035, time * .02, 3.)));   // dense and quiet regions travel
      float on = step(h1, amt * (.05 + .38 * dens) * (1. - .6 * thin));
      float cyc = fract(h2 * 7. + time * (.03 + .08 * h3));
      on *= smoothstep(0., .15, cyc) * smoothstep(1., .7, cyc);      // columns fade in and out, never flash
      on *= step(fract(uv.x * strips), mix(1., .28, thin));
      if (on <= 0.) return vec4(0., 0., 0., 1.);
      float dir = h3 < .22 ? -1. : 1.;
      float len = (.12 + .9 * h2) * amt * (1. - .5 * thin);
      vec2 p = vec2((sx + .5) / strips, 0.);
      vec3 acc = vec3(0.);
      for (int i = 0; i < 14; i++) {
        float k = float(i) / 13.;
        p.y = uv.y - dir * k * len;
        vec4 c = ${band(0, 'p')};
        float ch = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
        float w = (1. - .65 * k) * (.35 + 2.6 * ch) * step(0., p.y) * step(p.y, 1.) * step(.08, c.a);
        acc = max(acc, c.rgb * w);
      }
      acc = mix(vec3(dot(acc, vec3(.333))), acc, 1.25);
      return vec4(max(acc, 0.) * on * .75, 1.);`,
  })

  setFunction({
    name: 'compose', type: 'src',
    inputs: [
      { type: 'sampler2D', name: 'tTrace', default: NaN }, { type: 'sampler2D', name: 'tDust', default: NaN },
      { type: 'sampler2D', name: 'tGlitch', default: NaN }, { type: 'sampler2D', name: 'tSrc', default: NaN },
      { type: 'float', name: 'glitch', default: 0 }, { type: 'float', name: 'split', default: 0 },
      { type: 'float', name: 'scan', default: 0 }, { type: 'float', name: 'pAmp', default: 0 },
      { type: 'float', name: 'wDelay', default: 0 }, { type: 'float', name: 'sweep', default: 0 },
      { type: 'float', name: 'sat', default: 1 }, { type: 'float', name: 'fade', default: 1 },
      { type: 'float', name: 'indep', default: 0 }, { type: 'float', name: 'climax', default: 0 },
      { type: 'float', name: 'seams', default: 0 }, { type: 'float', name: 'tl', default: 0 },
    ],
    glsl: `
      vec2 uv = _st;
      float t = tl;
      float wall = floor(uv.x * 3.);
      vec2 su = uv;
      // selective scanline distortion: a few row groups slide sideways, only where there is material
      float rid = floor(uv.y * 70.);
      float rt = floor(t * 1.6 + ${HASH('vec2(rid, 3.)')} * 4.);
      float rh = ${HASH('vec2(rid, rt)')};
      su.x += step(rh, scan * .1) * (${HASH('vec2(rid, rt + 9.)')} - .5) * .012 * scan;
      // horizontal and vertical fragmentation in blocks
      vec2 bid = floor(uv * vec2(54., 10.));
      float bt = floor(t * 1.1 + ${HASH('bid')} * 3.);
      if (${HASH('bid + bt * 1.7')} < glitch * .04)
        su += (vec2(${HASH('bid + bt')}, ${HASH('bid - bt')}) - .5) * vec2(.03, .014) * glitch;
      // directional pixel displacement driven by the material's own luminance
      vec4 pre = ${band(0, 'su')};
      float pl = dot(pre.rgb, vec3(.3, .59, .11));
      su += vec2(.002, .024) * (pl - .25) * glitch * smoothstep(0., .3, pre.a);
      // RGB channel separation, stronger in some column bands
      float cb = ${HASH('vec2(floor(uv.x * 36.), 7.)')};
      vec2 sp = vec2(split * (.0005 + .0024 * cb * cb), 0.);
      vec2 sr = su + sp, sb = su - sp;
      vec4 S = ${band(0, 'su')}, Sr = ${band(0, 'sr')}, Sb = ${band(0, 'sb')};
      S = vec4(Sr.r, S.g, Sb.b, max(S.a, max(Sr.a, Sb.a) * .85));
      // sharpen the material: unsharp mask from four neighbours
      vec2 px = (resolution.y / 800.) / resolution.xy;
      vec2 n1 = su + vec2(px.x, 0.), n2 = su - vec2(px.x, 0.), n3 = su + vec2(0., px.y), n4 = su - vec2(0., px.y);
      vec3 blur = (${band(0, 'n1')}.rgb + ${band(0, 'n2')}.rgb + ${band(0, 'n3')}.rgb + ${band(0, 'n4')}.rgb) * .25;
      S.rgb = max(S.rgb + (S.rgb - blur) * .3, 0.);

      vec4 tr = texture2D(tTrace, uv), du = texture2D(tDust, uv), gl = texture2D(tGlitch, uv);

      // soft pulse every 9 s: wall by wall in Marks, one sweep across the panorama in Living
      float pd = mix(wall * wDelay, uv.x * 2.4, sweep);
      float x = t - 90. - pd;
      float f = x - floor(x / 9.) * 9.;
      float pulse = step(88., t) * step(-2., x) * (1. - exp(-f * 3.5)) * exp(-f / 1.5) / .62 * pAmp;
      float wave = exp(-pow((uv.x - fract(t / 26.)) * 5., 2.)) * sweep;
      // in Arrival each wall breathes on its own
      float wg = 1. - indep * .32 * (.5 + .5 * sin(t * (.11 + .045 * wall) + wall * 2.1));

      vec3 col = tr.rgb * (1. + .8 * pulse);
      col += du.rgb * (.95 + .45 * pulse + .5 * wave);
      col = col * (1. - S.a) + S.rgb * (1. + .22 * pulse + .3 * wave);
      col += gl.rgb * (1. - .85 * S.a) * (1. + .3 * wave);
      col += du.rgb * .22 * S.a;                                   // some dust passes in front
      col += tr.rgb * .2 * S.a;
      col *= wg;
      float l = dot(col, vec3(.3, .59, .11));
      col = mix(vec3(l), col, sat);
      col *= 1.05;                                                 // exposure
      col = mix(col, col * col * (3. - 2. * clamp(col, 0., 1.)), .45);   // contrast: S curve, black stays black
      col = mix(col, 1. - exp(-col * 1.6), .35);                   // soft highlight roll off
      col += (${HASH('uv * resolution.xy + fract(t * 7.31) * 911.')} - .5) * .008 * (.25 + l);   // grain, very light
      col *= fade;
      col += (${HASH('uv * resolution.xy + 3.7')} - .5) / 255.;   // dither: no banding in dark gradients
      col += vec3(1., .1, .1) * seams * step(abs(uv.x * 3. - floor(uv.x * 3. + .5)), 1.5 / resolution.x * 3.) * step(.01, uv.x) * step(uv.x, .99);
      return vec4(max(col, 0.), 1.);`,
  })

}

// the Hydra patch itself (the same lines are written out in hydra-editor.js)
export function buildHydra({ P, H, flip }) {
  defineHydra({ flip })
  const f = () => P.flush ? 0 : 1
  src(o1).fadeTo(() => P.traceMem * f(), 0.0035).maxIn(bandAt(s0, 2), 1).out(o1)
  src(o2).modulate(noise(1.3, 0.03), 0.0006).fadeTo(() => P.dustMem * f(), 0.003).maxIn(bandAt(s0, 1), 1).out(o2)
  src(o3).scrollY(() => -1.6 / H).fadeTo(() => (0.9 + 0.04 * P.climax) * f(), 0.004)
    .maxIn(vbleed(s0, () => P.bleed, () => P.thin, () => P.t), 1).out(o3)
  compose(o1, o2, o3, s0,
    () => P.glitch, () => P.split, () => P.scan, () => P.pulseAmp, () => P.wallDelay, () => P.sweep,
    () => P.sat, () => P.fade, () => P.indep, () => P.climax, () => P.seams || 0, () => P.t)
    .out(o0)
  render(o0)
}
