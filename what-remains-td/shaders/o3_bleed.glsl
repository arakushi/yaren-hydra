// o3 · vertical colour lines rising (sometimes falling) out of the painted stones (Living)
//   src(o3).scrollY(-1.6 / 800).fadeTo((.9 + .04 * climax) * keep, .004).maxIn(vbleed(s0, bleed, thin, t), 1)
// inputs: 0 feedback of this TOP · 1 band 0 (stones) · 2 params
out vec4 fragColor;
vec2 resolution;
vec4 B0(vec2 v) { return texture(sTD2DInputs[1], vec2(v.x, clamp(v.y, .5 / resolution.y, 1. - .5 / resolution.y))); }
vec4 vbleed(vec2 _st, float amt, float thin, float tl) {
      float time = tl;
      if (amt <= .001) return vec4(0., 0., 0., 1.);
      vec2 uv = _st;
      float strips = 1100.;
      float sx = floor(uv.x * strips);
      float h1 = HASH(vec2(sx, 1.7)), h2 = HASH(vec2(sx, 2.3)), h3 = HASH(vec2(sx, 3.1));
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
        vec4 c = B0(p);
        float ch = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
        float w = (1. - .65 * k) * (.35 + 2.6 * ch) * step(0., p.y) * step(p.y, 1.) * step(.08, c.a);
        acc = max(acc, c.rgb * w);
      }
      acc = mix(vec3(dot(acc, vec3(.333))), acc, 1.25);
      return vec4(max(acc, 0.) * on * .75, 1.);
}
void main() {
  resolution = uTDOutputInfo.res.zw;
  vec2 st = vUV.st;
  float keep = PR(sTD2DInputs[2], P_KEEP);
  vec2 sc = fract(st + vec2(0., -1.6 / 800.));
  vec4 c = fadeTo(texture(sTD2DInputs[0], sc), (.9 + .04 * PR(sTD2DInputs[2], P_CLIMAX)) * keep, .004);
  vec4 v = vbleed(st, PR(sTD2DInputs[2], P_BLEED), PR(sTD2DInputs[2], P_THIN), PR(sTD2DInputs[2], P_T));
  fragColor = TDOutputSwizzle(maxIn(c, v, 1.));
}
