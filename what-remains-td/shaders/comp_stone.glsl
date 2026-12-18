// o0 composite, step 1 of 4 · the stone layer with its glitch: selective scanlines, block
// fragments, luminance displacement, RGB split, unsharp mask; plus the colour lines (o3).
// (compose() in js/hydra-comp.js is split in four steps because a GLSL TOP takes 3 inputs here)
// inputs: 0 layer 0 (stones) · 1 o3 colour lines · 2 params      output: rgba16float
//   rgb = S * (1 + .22 pulse + .3 wave) + o3 * (1 - .85 S.a) * (1 + .3 wave),   a = S.a
out vec4 fragColor;
vec2 resolution;
vec4 B0(vec2 v) { return texture(sTD2DInputs[0], vec2(v.x, clamp(v.y, .5 / resolution.y, 1. - .5 / resolution.y))); }
void main() {
  resolution = uTDOutputInfo.res.zw;
  #define Q(i) PR(sTD2DInputs[2], i)
  float glitch = Q(P_GLITCH), split = Q(P_SPLIT), scan = Q(P_SCAN), pAmp = Q(P_PULSEAMP), wDelay = Q(P_WALLDELAY), sweep = Q(P_SWEEP), t = Q(P_T);
  vec2 uv = vUV.st;
      vec2 su = uv;
      // selective scanline distortion: a few row groups slide sideways, only where there is material
      float rid = floor(uv.y * 70.);
      float rt = floor(t * 1.6 + HASH(vec2(rid, 3.)) * 4.);
      float rh = HASH(vec2(rid, rt));
      su.x += step(rh, scan * .1) * (HASH(vec2(rid, rt + 9.)) - .5) * .012 * scan;
      // horizontal and vertical fragmentation in blocks
      vec2 bid = floor(uv * vec2(54., 10.));
      float bt = floor(t * 1.1 + HASH(bid) * 3.);
      if (HASH(bid + bt * 1.7) < glitch * .04)
        su += (vec2(HASH(bid + bt), HASH(bid - bt)) - .5) * vec2(.03, .014) * glitch;
      // directional pixel displacement driven by the material's own luminance
      vec4 pre = B0(su);
      float pl = dot(pre.rgb, vec3(.3, .59, .11));
      su += vec2(.002, .024) * (pl - .25) * glitch * smoothstep(0., .3, pre.a);
      // RGB channel separation, stronger in some column bands
      float cb = HASH(vec2(floor(uv.x * 36.), 7.));
      vec2 sp = vec2(split * (.0006 + .0035 * cb * cb), 0.);
      vec2 sr = su + sp, sb = su - sp;
      vec4 S = B0(su), Sr = B0(sr), Sb = B0(sb);
      S = vec4(Sr.r, S.g, Sb.b, max(S.a, max(Sr.a, Sb.a) * .85));
      // sharpen the material: unsharp mask from four neighbours
      vec2 px = 1. / resolution.xy;
      vec2 n1 = su + vec2(px.x, 0.), n2 = su - vec2(px.x, 0.), n3 = su + vec2(0., px.y), n4 = su - vec2(0., px.y);
      vec3 blur = (B0(n1).rgb + B0(n2).rgb + B0(n3).rgb + B0(n4).rgb) * .25;
      S.rgb = max(S.rgb + (S.rgb - blur) * .55, 0.);

  float wall = floor(uv.x * 3.);
  // soft pulse every 9 s: wall by wall in Marks, one sweep across the panorama in Living
  float pd = mix(wall * wDelay, uv.x * 2.4, sweep);
  float x = t - 90. - pd;
  float f = x - floor(x / 9.) * 9.;
  float pulse = step(88., t) * step(-2., x) * (1. - exp(-f * 3.5)) * exp(-f / 1.5) / .62 * pAmp;
  float wave = exp(-pow((uv.x - fract(t / 26.)) * 5., 2.)) * sweep;
  vec4 gl = texture(sTD2DInputs[1], uv);
  vec3 col = S.rgb * (1. + .22 * pulse + .3 * wave) + gl.rgb * (1. - .85 * S.a) * (1. + .3 * wave);
  fragColor = TDOutputSwizzle(vec4(col, S.a));
}
