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
