// o0 composite, step 3 of 4 · layering: light behind the stones, stones, some dust and traces in front
// inputs: 0 step 1 (stones) · 1 step 2 (light) · 2 o1 and o2 in front, already weighted (step 2b)
out vec4 fragColor;
void main() {
  vec2 uv = vUV.st;
  vec4 S = texture(sTD2DInputs[0], uv);
  vec3 L = texture(sTD2DInputs[1], uv).rgb, F = texture(sTD2DInputs[2], uv).rgb;
  vec3 col = L * (1. - S.a) + S.rgb + F * S.a;
  fragColor = TDOutputSwizzle(vec4(col, 1.));
}
