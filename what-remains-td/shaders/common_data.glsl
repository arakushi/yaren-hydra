// data textures written by Script TOPs (python/wr_engine.py)
// Row 0 and the last row are markers (+1 / -1), so rows read correctly whichever way TD stores them.
vec4 dataFetch(sampler2D s, int x, int r) {
  ivec2 sz = textureSize(s, 0);
  bool flipped = texelFetch(s, ivec2(0, 0), 0).x < 0.;
  int y = flipped ? sz.y - 2 - r : r + 1;
  return texelFetch(s, ivec2(x, y), 0);
}
// timeline values, one row (see PARAM_NAMES in wr_engine.py)
float PR(sampler2D s, int i) { return texelFetch(s, ivec2(i / 4, 0), 0)[i % 4]; }
#define P_T 0
#define P_LIGHT 1
#define P_LINES 2
#define P_DUST 3
#define P_DUSTACTIVE 4
#define P_DUSTCOL 5
#define P_FADE 6
#define P_TRAIL 7
#define P_GLITCH 8
#define P_SPLIT 9
#define P_SCAN 10
#define P_PULSEAMP 11
#define P_WALLDELAY 12
#define P_SWEEP 13
#define P_SAT 14
#define P_INDEP 15
#define P_CLIMAX 16
#define P_BLEED 17
#define P_THIN 18
#define P_TRACEMEM 19
#define P_DUSTMEM 20
#define P_KEEP 21
#define P_PX 22
#define P_RELEASE 23
#define P_VPW 24
#define P_VPH 25
#define P_YAW 26
#define P_SCALE 27
#define P_SEAMS 28
