// three wall cameras side by side: left (input 0) · centre (input 1) · right (input 2)
out vec4 fragColor;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int w = textureSize(sTD2DInputs[0], 0).x;
  int k = p.x / w;
  ivec2 q = ivec2(p.x - k * w, p.y);
  vec4 c = k == 0 ? texelFetch(sTD2DInputs[0], q, 0) : k == 1 ? texelFetch(sTD2DInputs[1], q, 0) : texelFetch(sTD2DInputs[2], q, 0);
  fragColor = TDOutputSwizzle(c);
}
