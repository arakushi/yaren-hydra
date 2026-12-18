// o2 · dust with curling feedback (grains become silk)
//   src(o2).modulate(noise(1.3, .03), .0011).fadeTo(dustMem * keep, .003).maxIn(bandAt(s0, 1), 1)
// inputs: 0 feedback of this TOP · 1 band 1 (dust + released particles) · 2 params
out vec4 fragColor;
void main() {
  vec2 st = vUV.st;
  vec2 res = uTDOutputInfo.res.zw;
  float time = PR(sTD2DInputs[2], P_T);
  float keep = PR(sTD2DInputs[2], P_KEEP);
  float n = _noise(vec3(st * 1.3, .03 * time));
  vec2 ms = st + vec2(n) * .0011;
  vec4 c = fadeTo(texture(sTD2DInputs[0], fract(ms)), PR(sTD2DInputs[2], P_DUSTMEM) * keep, .003);
  vec4 b = texture(sTD2DInputs[1], vec2(st.x, clamp(st.y, .5 / res.y, 1. - .5 / res.y)));
  fragColor = TDOutputSwizzle(maxIn(c, b, 1.));
}
