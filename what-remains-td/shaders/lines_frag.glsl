// ARCHITECTURAL LINES · pixel (reveal, unfinished lines, dashes, glowing tip, fog)
uniform sampler2D sParams;
in float vAlong; in vec4 vInfo; in float vDist; in float vDash;
layout(location = 0) out vec4 oFragColor[TD_NUM_COLOR_BUFFERS];
void main() {
  float uTime = PR(sParams, P_T), uAmt = PR(sParams, P_LINES) * 1.25, uPulse = 0.;
  float prog = clamp((uTime - vInfo.x) / vInfo.y, 0., 1.);
  prog = prog * prog * (3. - 2. * prog) * vInfo.w;
  if (vAlong > prog) discard;
  if (vDash > 0. && fract(vAlong * vDash) > .62) discard;
  float head = smoothstep(.06, 0., prog - vAlong) * step(prog, vInfo.w - .001);
  float fog = exp(-max(vDist - 4., 0.) / 26.);
  float b = vInfo.z * (.55 + 1.4 * head) * fog * uAmt * (1. + .6 * uPulse);
  oFragColor[0] = TDOutputSwizzle(vec4(vec3(.80, .80, .78) * b, 1.));
}
