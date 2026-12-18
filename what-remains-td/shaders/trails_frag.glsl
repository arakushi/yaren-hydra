in vec3 vCol;
layout(location = 0) out vec4 oFragColor[TD_NUM_COLOR_BUFFERS];
void main() { oFragColor[0] = TDOutputSwizzle(vec4(vCol, 1.)); }
