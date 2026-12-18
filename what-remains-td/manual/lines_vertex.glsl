// WHAT REMAINS · lines · GLSL MAT vertex shader: passes each point's brightness (Cd) on
out vec4 vCol;
void main() {
  vCol = Cd;
  gl_Position = TDWorldToProj(TDDeform(P));
}
