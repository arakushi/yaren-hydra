// DUST · vertex (port of js/dust.js). 60 000 grains carried by the curl flow field.
// Each grain is an instanced quad drawn the size of the browser's gl_PointSize.
uniform sampler2D sDust;
uniform sampler2D sParams;
#define NS 46.
#define STEPS 30
out vec3 vCol; out float vA; out vec2 vPC;

vec3 source(float s, float t) {
  vec3 h = hash31(s * 7.13 + 1.7), g = hash31(s * 3.91 + 9.2);
  float rad = 5. + 11. * h.x;
  float ang = h.y * 6.2832 + .012 * t * (g.x - .5);
  float y = (h.z - .5) * 5.5 + .8 * sin(.04 * t + g.y * 6.28);
  return vec3(sin(ang) * rad, y, -cos(ang) * rad);
}
void main() {
  int id = TDInstanceID();
  vec4 aSeed = dataFetch(sDust, id % 256, id / 256);
  float uTime = PR(sParams, P_T), uAmt = PR(sParams, P_DUST) * .75, uActive = PR(sParams, P_DUSTACTIVE);
  float uCol = PR(sParams, P_DUSTCOL), uPx = PR(sParams, P_PX), uPulse = 0.;
  float s = aSeed.x;
  vec3 h = hash31(s * 1.37 + 4.1);
  float L = 13. + 10. * h.x;
  float age = mod(uTime + aSeed.z * L, L);
  float tb = uTime - age;
  float spread = .12 + .35 * h.y;
  vec3 off = (hash31(aSeed.y * 97.1 + aSeed.w * 13.3) - .5) * spread;
  off.y *= .35;
  vec3 p = source(s, tb) + off;
  float dt = age / float(STEPS);
  for (int i = 0; i < STEPS; i++) p += flowAt(p, tb + dt * float(i)) * dt;
  float act = smoothstep(0., .04, uActive - s / NS);
  float life = pow(sin(3.14159 * age / L), 1.4);
  float bright = (.35 + .65 * h.z) * (.6 + .4 * aSeed.w);
  vA = life * act * uAmt * bright * (1. + .5 * uPulse);
  vec3 pal = h.z < .25 ? vec3(1., .34, .22) : h.z < .45 ? vec3(.2, .7, .85) : h.z < .62 ? vec3(1., .78, .25) : h.z < .78 ? vec3(.95, .38, .62) : vec3(.9, .9, .88);
  vCol = mix(vec3(.86, .86, .84), pal, uCol * step(.3, h.y));
  int ci = TDCameraIndex();
  vec4 mv = uTDMats[ci].cam * vec4(p, 1.);
  vec4 clip = uTDMats[ci].proj * mv;
  float dist = -mv.z;
  float size = max(1., uPx * (1.1 + .9 * aSeed.w) * clamp(9. / dist, .7, 1.6));
  vec2 corner = vec2(P.x, abs(P.y) > abs(P.z) ? P.y : P.z);     // -.5 .. .5
  clip.xy += corner * size * 2. / vec2(PR(sParams, P_VPW), PR(sParams, P_VPH)) * clip.w;
  vPC = corner;
  gl_Position = clip;
  if (vA < .002) gl_Position = vec4(2., 2., 2., 1.);
}
