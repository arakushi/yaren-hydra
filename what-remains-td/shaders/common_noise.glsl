// shared noise (js/flowfield.js NOISE_GLSL)
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p) { vec3 p3 = fract(vec3(p) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1., 0.)), u.x), mix(hash12(i + vec2(0., 1.)), hash12(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }

// organic flow field (js/flowfield.js flowGLSL(7), generated with the same seed)
vec3 flowAt(vec3 p, float t) {
  vec3 v = vec3(0.);
  v += cos(dot(p, vec3(0.17920,-0.04084,-0.07044)) + 0.06860 * t + 2.81272) * vec3(0.07547,0.08651,0.14184);
  v += cos(dot(p, vec3(-0.10068,0.09426,-0.10315)) + 0.02980 * t + 2.10585) * vec3(0.35541,0.29074,-0.08123);
  v += cos(dot(p, vec3(-0.02190,-0.18795,0.03520)) + 0.05523 * t + 0.21801) * vec3(-0.05574,0.04488,0.20498);
  v += cos(dot(p, vec3(-0.37295,-0.01063,-0.03468)) + -0.02186 * t + 2.87618) * vec3(0.00340,-0.44061,0.09841);
  v += cos(dot(p, vec3(-0.10004,0.01343,0.07609)) + -0.02989 * t + 0.67205) * vec3(-0.19457,0.23076,-0.29652);
  v += cos(dot(p, vec3(-0.05774,-0.06438,0.39385)) + -0.02016 * t + 3.79303) * vec3(0.28944,-0.18042,0.01294);
  v += cos(dot(p, vec3(0.03066,0.11676,-0.12911)) + -0.06040 * t + 0.26613) * vec3(0.33460,-0.21640,-0.11625);
  v += cos(dot(p, vec3(-0.17955,-0.19197,0.13812)) + -0.04908 * t + 0.94980) * vec3(-0.18120,0.23427,0.09006);
  v += cos(dot(p, vec3(0.11198,-0.05528,0.03898)) + 0.04475 * t + 5.58080) * vec3(0.08867,0.20606,0.03749);

  v.y *= 0.5;
  v += vec3(-p.z, 0., p.x) * 0.012;                      // a slow current circling the room
  v.y += 0.012;                                          // dust rises a little
  return v;
}
