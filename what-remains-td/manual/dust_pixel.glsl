// WHAT REMAINS · dust v3 · GLSL MAT pixel shader: a tiny hard grain, drawn additively
in vec3 vCol; in float vA; in vec2 vPC;
layout(location = 0) out vec4 oFragColor[TD_NUM_COLOR_BUFFERS];
void main() {
  float d = length(vPC) * 2.;
  if (d > 1.) discard;
  float g = smoothstep(1., .45, d);
  oFragColor[0] = TDOutputSwizzle(vec4(vCol * vA * g, 1.));
}
