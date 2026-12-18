// LIGHT TRACES · vertex: past positions of some stones (computed in wr_engine.py every frame)
uniform sampler2D sTrails;
out vec3 vCol;
void main() {
  int id = TDInstanceID();
  float e = (P.x + P.y + P.z) > .5 ? 1. : 0.;
  vec3 p = mix(dataFetch(sTrails, 0, id).xyz, dataFetch(sTrails, 1, id).xyz, e);
  vCol = mix(dataFetch(sTrails, 2, id).rgb, dataFetch(sTrails, 3, id).rgb, e);
  int ci = TDCameraIndex();
  gl_Position = uTDMats[ci].proj * (uTDMats[ci].cam * vec4(p, 1.));
  if (dot(vCol, vec3(1.)) <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}
