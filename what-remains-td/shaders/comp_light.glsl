// o0 composite, step 2 of 4 · traces and dust behind the stones, with the 9 s pulse and the sweep
// inputs: 0 o1 traces · 1 o2 dust · 2 params      output: rgba16float
//   rgb = o1 * (1 + .8 pulse) + o2 * (.95 + .45 pulse + .5 wave)
out vec4 fragColor;
void main() {
  #define Q(i) PR(sTD2DInputs[2], i)
  float pAmp = Q(P_PULSEAMP), wDelay = Q(P_WALLDELAY), sweep = Q(P_SWEEP), t = Q(P_T);
  vec2 uv = vUV.st;
  float wall = floor(uv.x * 3.);
  // soft pulse every 9 s: wall by wall in Marks, one sweep across the panorama in Living
  float pd = mix(wall * wDelay, uv.x * 2.4, sweep);
  float x = t - 90. - pd;
  float f = x - floor(x / 9.) * 9.;
  float pulse = step(88., t) * step(-2., x) * (1. - exp(-f * 3.5)) * exp(-f / 1.5) / .62 * pAmp;
  float wave = exp(-pow((uv.x - fract(t / 26.)) * 5., 2.)) * sweep;
  vec4 tr = texture(sTD2DInputs[0], uv), du = texture(sTD2DInputs[1], uv);
  vec3 col = tr.rgb * (1. + .8 * pulse) + du.rgb * (.95 + .45 * pulse + .5 * wave);
  fragColor = TDOutputSwizzle(vec4(col, 1.));
}
