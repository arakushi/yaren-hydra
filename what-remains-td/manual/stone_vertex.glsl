// data textures written by Script TOPs (python/wr_engine.py)
// Row 0 and the last row are markers (+1 / -1), so rows read correctly whichever way TD stores them.
vec4 dataFetch(sampler2D s, int x, int r) {
  ivec2 sz = textureSize(s, 0);
  bool flipped = texelFetch(s, ivec2(0, 0), 0).x < 0.;
  int y = flipped ? sz.y - 2 - r : r + 1;
  return texelFetch(s, ivec2(x, y), 0);
}
// timeline values, one row (see PARAM_NAMES in wr_engine.py)
float PR(sampler2D s, int i) { return texelFetch(s, ivec2(i / 4, 0), 0)[i % 4]; }
#define P_T 0
#define P_LIGHT 1
#define P_LINES 2
#define P_DUST 3
#define P_DUSTACTIVE 4
#define P_DUSTCOL 5
#define P_FADE 6
#define P_TRAIL 7
#define P_GLITCH 8
#define P_SPLIT 9
#define P_SCAN 10
#define P_PULSEAMP 11
#define P_WALLDELAY 12
#define P_SWEEP 13
#define P_SAT 14
#define P_INDEP 15
#define P_CLIMAX 16
#define P_BLEED 17
#define P_THIN 18
#define P_TRACEMEM 19
#define P_DUSTMEM 20
#define P_KEEP 21
#define P_PX 22
#define P_RELEASE 23
#define P_VPW 24
#define P_VPH 25
#define P_YAW 26
#define P_SCALE 27
#define P_SEAMS 28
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

// ── stone vertex ──
// STONES · vertex (port of STONE_VS in js/stones.js)
// Geometry: two 73 x 73 grids (front at z = 0, back at z = 1), instanced 240 times.
// Each vertex reads its relief height and normal from sFields, the stone's matrix and state from sStones.
uniform sampler2D sStones;
uniform sampler2D sFields;
uniform sampler2D sParams;

out vec2 vUv; out vec3 vWPos; out vec3 vWNrm; out float vH; out float vSide;
flat out int vStone; flat out vec3 vCamPos; flat out float vWallOff;

void main() {
  int slot = TDInstanceID();
  int s = int(dataFetch(sStones, 8, slot).x + .5);           // back to front order
  mat4 M = mat4(dataFetch(sStones, 0, s), dataFetch(sStones, 1, s), dataFetch(sStones, 2, s), dataFetch(sStones, 3, s));
  vec4 d6 = dataFetch(sStones, 6, s);                          // dissolve, glow, visible, texture index
  int tex = int(d6.w + .5);
  float side = P.z > .5 ? -1. : 1.;
  int k = clamp(int(floor((P.x + .5) * 72. + .5)), 0, 72);
  int j = clamp(int(floor((P.y + .5) * 72. + .5)), 0, 72);
  vec4 f = dataFetch(sFields, (side > 0. ? 0 : 73) + k, tex * 73 + j);   // normal xyz, height
  vec4 e = dataFetch(sFields, 146 + k, tex * 73 + j);                    // distance to edge (0..1)
  vec3 pos = vec3(float(k) / 72. - .5, float(j) / 72. - .5, f.w);
  vUv = vec2(float(k), float(j)) / 72.; vH = e.x; vSide = side; vStone = s;
  vec4 wp = M * vec4(pos, 1.);
  vWPos = wp.xyz;
  vWNrm = normalize(mat3(M) * f.xyz);
  int ci = TDCameraIndex();
  vCamPos = uTDMats[ci].camInverse[3].xyz;
  // which wall this camera is (for gl_FragCoord, which spans all three walls in the browser)
  vec3 fwd = -uTDMats[ci].camInverse[2].xyz;
  float a = atan(-fwd.x, -fwd.z) - PR(sParams, P_YAW);
  a = mod(a + 3.14159265, 6.2831853) - 3.14159265;
  vWallOff = (1. - floor(a / 1.5707963 + .5)) * PR(sParams, P_VPW);
  gl_Position = uTDMats[ci].proj * (uTDMats[ci].cam * wp);
  if (d6.z < .5) gl_Position = vec4(2., 2., 2., 1.);
}
