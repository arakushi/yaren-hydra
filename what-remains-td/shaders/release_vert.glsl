// DISSOLUTION · vertex (port of the release particles in js/stones.js)
// 72 000 points sampled from the stones' real pixels; each leaves when its bit of surface dissolves.
uniform sampler2D sRelease;
uniform sampler2D sStones;
uniform sampler2D sAtlas;
uniform sampler2D sParams;
out vec3 vCol; out float vA; out vec2 vPC;
void main() {
  int id = TDInstanceID();
  vec4 r0 = dataFetch(sRelease, (id % 256) * 2, id / 256);       // uv, stone index, random
  vec4 r1 = dataFetch(sRelease, (id % 256) * 2 + 1, id / 256);   // local position
  vec2 aUV = r0.xy; vec2 aIdx = r0.zw; vec3 aLoc = r1.xyz;
  float uTime = PR(sParams, P_T), uPx = PR(sParams, P_PX), uFade = PR(sParams, P_FADE);
  int s = int(aIdx.x + .5);
  mat4 M = mat4(dataFetch(sStones, 0, s), dataFetch(sStones, 1, s), dataFetch(sStones, 2, s), dataFetch(sStones, 3, s));
  vec4 d1 = dataFetch(sStones, 4, s);
  vec4 d2 = dataFetch(sStones, 7, s);
  vPC = vec2(0.);
  float dn = vnoise(aUV * 6. + d1.w * 13.);
  float tr = d2.x + d2.y * (dn + .04) / 1.08;
  float age = uTime - tr;
  if (age < 0. || d2.x > 1e8 || PR(sParams, P_RELEASE) < .5) { gl_Position = vec4(2., 2., 2., 1.); vA = 0.; vCol = vec3(0.); return; }
  vec3 p = (M * vec4(aLoc, 1.)).xyz;
  vec3 p0 = p;
  float dt = min(age, 16.) / 14.;
  for (int i = 0; i < 14; i++) p += (flowAt(p, tr + dt * float(i)) * .8 + vec3(0., .025, 0.)) * dt;
  p += normalize(p0) * .06 * age + (hash31(aIdx.y * 91.7) - .5) * .25 * smoothstep(0., 4., age);
  vec4 tex = textureLod(sAtlas, d1.xy + aUV * vec2(.125, .2), 0.);
  float g = dot(tex.rgb, vec3(.3, .59, .11));
  vCol = mix(vec3(g) * vec3(.97, .95, .92), tex.rgb, d1.z) * 1.25;
  vA = exp(-age / 9.) * (.5 + .5 * smoothstep(0., .6, age)) * (.55 + .45 * aIdx.y) * uFade;
  int ci = TDCameraIndex();
  vec4 mv = uTDMats[ci].cam * vec4(p, 1.);
  vec4 clip = uTDMats[ci].proj * mv;
  float size = max(1., uPx * (1.2 + 1.3 * aIdx.y) * clamp(9. / -mv.z, .6, 1.8));
  vec2 corner = vec2(P.x, abs(P.y) > abs(P.z) ? P.y : P.z);
  clip.xy += corner * size * 2. / vec2(PR(sParams, P_VPW), PR(sParams, P_VPH)) * clip.w;
  vPC = corner;
  gl_Position = clip;
}
