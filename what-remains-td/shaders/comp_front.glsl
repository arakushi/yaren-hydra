// o0 composite, step 2b · what passes in front of the stones: .22 dust + .2 traces
// inputs: 0 o1 traces · 1 o2 dust
out vec4 fragColor;
void main() {
  vec2 uv = vUV.st;
  vec3 col = texture(sTD2DInputs[1], uv).rgb * .22 + texture(sTD2DInputs[0], uv).rgb * .2;
  fragColor = TDOutputSwizzle(vec4(col, 1.));
}
