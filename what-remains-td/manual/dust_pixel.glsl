// WHAT REMAINS · dust v2 · GLSL MAT pixel shader: sharp bright core + soft halo, drawn additively
in vec3 vCol; in float vA; in vec2 vPC;
layout(location = 0) out vec4 oFragColor[TD_NUM_COLOR_BUFFERS];
void main() {
  float d = length(vPC) * 2.;                 // 0 at the centre, 1 at the edge of the quad
  if (d > 1.) discard;
  float core = smoothstep(.38, .0, d);        // crisp point
  float halo = exp(-d * d * 5.) * .35;        // soft glow around it
  oFragColor[0] = TDOutputSwizzle(vec4(vCol * vA * (core + halo), 1.));
}
