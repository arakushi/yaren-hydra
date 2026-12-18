// o1 · lines and light traces with persistence
//   src(o1).fadeTo(traceMem * keep, .0035).maxIn(bandAt(s0, 2), 1)
// inputs: 0 feedback of this TOP · 1 band 2 (lines + traces) · 2 params
out vec4 fragColor;
void main() {
  vec2 st = vUV.st;
  vec2 res = uTDOutputInfo.res.zw;
  float keep = PR(sTD2DInputs[2], P_KEEP);
  vec4 c = fadeTo(texture(sTD2DInputs[0], fract(st)), PR(sTD2DInputs[2], P_TRACEMEM) * keep, .0035);
  vec4 b = texture(sTD2DInputs[1], vec2(st.x, clamp(st.y, .5 / res.y, 1. - .5 / res.y)));
  fragColor = TDOutputSwizzle(maxIn(c, b, 1.));
}
