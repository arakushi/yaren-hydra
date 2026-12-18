// WHAT REMAINS · lines · GLSL MAT pixel shader: warm light grey, brightness from the Script SOP
in vec4 vCol;
layout(location = 0) out vec4 oFragColor[TD_NUM_COLOR_BUFFERS];
void main() {
  oFragColor[0] = TDOutputSwizzle(vec4(vec3(.80, .80, .78) * vCol.r, 1.));
}
