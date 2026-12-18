// DUST / RELEASED PARTICLES · pixel (round soft grain, additive)
in vec3 vCol; in float vA; in vec2 vPC;
layout(location = 0) out vec4 oFragColor[TD_NUM_COLOR_BUFFERS];
void main() {
  float d = smoothstep(.5, EDGE, length(vPC));
  oFragColor[0] = TDOutputSwizzle(vec4(vCol * vA * d, 1.));
}
