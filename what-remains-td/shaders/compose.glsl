// o0 · composite: selective scanlines, block fragments, luminance displacement, RGB split,
// unsharp mask, pulses every 9 s, wall rhythms, grade, grain, fade (compose() in js/hydra-comp.js)
// inputs: 0 o1 traces · 1 o2 dust · 2 o3 colour lines · 3 band 0 (stones) · 4 params
out vec4 fragColor;
vec2 resolution;
vec4 B0(vec2 v) { return texture(sTD2DInputs[3], vec2(v.x, clamp(v.y, .5 / resolution.y, 1. - .5 / resolution.y))); }
vec4 compose(vec2 _st, float glitch, float split, float scan, float pAmp, float wDelay, float sweep,
             float sat, float fade, float indep, float climax, float seams, float tl) {
      vec2 uv = _st;
      float t = tl;
      float wall = floor(uv.x * 3.);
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

      vec4 tr = texture(sTD2DInputs[0], uv), du = texture(sTD2DInputs[1], uv), gl = texture(sTD2DInputs[2], uv);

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
      col += (HASH(uv * resolution.xy + fract(t * 7.31) * 911.) - .5) * .008 * (.25 + l);   // grain, very light
      col *= fade;
      col += vec3(1., .1, .1) * seams * step(abs(uv.x * 3. - floor(uv.x * 3. + .5)), 1.5 / resolution.x * 3.) * step(.01, uv.x) * step(uv.x, .99);
      return vec4(max(col, 0.), 1.);
}
void main() {
  resolution = uTDOutputInfo.res.zw;
  #define Q(i) PR(sTD2DInputs[4], i)
  vec4 c = compose(vUV.st, Q(P_GLITCH), Q(P_SPLIT), Q(P_SCAN), Q(P_PULSEAMP), Q(P_WALLDELAY), Q(P_SWEEP),
                   Q(P_SAT), Q(P_FADE), Q(P_INDEP), Q(P_CLIMAX), Q(P_SEAMS), Q(P_T));
  fragColor = TDOutputSwizzle(c);
}
