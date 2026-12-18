// o0 composite, step 4 of 4 · each wall breathes on its own in Arrival, saturation, exposure,
// S curve, highlight roll off, grain, fade, dither, wall seams
// inputs: 0 step 3 · 1 params
out vec4 fragColor;
vec2 resolution;
void main() {
  resolution = uTDOutputInfo.res.zw;
  #define Q(i) PR(sTD2DInputs[1], i)
  float sat = Q(P_SAT), fade = Q(P_FADE), indep = Q(P_INDEP), seams = Q(P_SEAMS), t = Q(P_T);
  vec2 uv = vUV.st;
  float wall = floor(uv.x * 3.);
  float wg = 1. - indep * .32 * (.5 + .5 * sin(t * (.11 + .045 * wall) + wall * 2.1));
  vec3 col = texture(sTD2DInputs[0], uv).rgb;
      col *= wg;
      float l = dot(col, vec3(.3, .59, .11));
      col = mix(vec3(l), col, sat);
      col *= 1.05;                                                 // exposure
      col = mix(col, col * col * (3. - 2. * clamp(col, 0., 1.)), .45);   // contrast: S curve, black stays black
      col = mix(col, 1. - exp(-col * 1.6), .35);                   // soft highlight roll off
      col += (HASH(uv * resolution.xy + fract(t * 7.31) * 911.) - .5) * .008 * (.25 + l);   // grain, very light
      col *= fade;
      col += vec3(1., .1, .1) * seams * step(abs(uv.x * 3. - floor(uv.x * 3. + .5)), 1.5 / resolution.x * 3.) * step(.01, uv.x) * step(uv.x, .99);
  fragColor = TDOutputSwizzle(vec4(max(col, 0.), 1.));
}
