// ARCHITECTURAL LINES · vertex (port of js/lines.js). 175 segments after the Gleisdreieck track
// triangle, each drawn over time. Geometry: one 2-point line, instanced per segment.
uniform sampler2D sLines;
out float vAlong; out vec4 vInfo; out float vDist; out float vDash;
void main() {
  int id = TDInstanceID();
  vec4 a = dataFetch(sLines, 0, id), b = dataFetch(sLines, 1, id);
  vInfo = dataFetch(sLines, 2, id); vDash = a.w;
  vAlong = (P.x + P.y + P.z) > .5 ? 1. : 0.;
  vec3 p = mix(a.xyz, b.xyz, vAlong);
  int ci = TDCameraIndex();
  vDist = length(p - uTDMats[ci].camInverse[3].xyz);
  gl_Position = uTDMats[ci].proj * (uTDMats[ci].cam * vec4(p, 1.));
}
