// WHAT REMAINS · dust v2 (crisp modern particles: sharp core, soft glow, twinkle) · GLSL MAT vertex shader
// Put on a Geometry COMP that holds a Rectangle SOP (size 1 x 1), instanced 60000 times.
// Uniforms (GLSL MAT > Vectors page):
//   uTime     seconds 0..240           op('timer1')['timer_fraction'] * 240
//   uAmt      dust brightness          (0..1, see the timeline step)
//   uActive   how many currents are on (0.08 .. 1)
//   uCol      colour amount            (0 grey .. 0.75 in Living)
//   uView     render size in pixels    1200, 200
uniform float uTime, uAmt, uActive, uCol;
uniform vec2 uView;
out vec3 vCol; out float vA; out vec2 vPC;
#define NS 46.
#define STEPS 30
// shared noise (js/flowfield.js NOISE_GLSL)
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p) { vec3 p3 = fract(vec3(p) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1., 0.)), u.x), mix(hash12(i + vec2(0., 1.)), hash12(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }

// organic flow field (js/flowfield.js flowGLSL(7), generated with the same seed)
vec3 flowAt(vec3 p, float t) {
  vec3 v = vec3(0.);
  v += cos(dot(p, vec3(0.17920,-0.04084,-0.07044)) + 0.06860 * t + 2.81272) * vec3(0.07547,0.08651,0.14184);
  v += cos(dot(p, vec3(-0.10068,0.09426,-0.10315)) + 0.02980 * t + 2.10585) * vec3(0.35541,0.29074,-0.08123);
  v += cos(dot(p, vec3(-0.02190,-0.18795,0.03520)) + 0.05523 * t + 0.21801) * vec3(-0.05574,0.04488,0.20498);
  v += cos(dot(p, vec3(-0.37295,-0.01063,-0.03468)) + -0.02186 * t + 2.87618) * vec3(0.00340,-0.44061,0.09841);
  v += cos(dot(p, vec3(-0.10004,0.01343,0.07609)) + -0.02989 * t + 0.67205) * vec3(-0.19457,0.23076,-0.29652);
  v += cos(dot(p, vec3(-0.05774,-0.06438,0.39385)) + -0.02016 * t + 3.79303) * vec3(0.28944,-0.18042,0.01294);
  v += cos(dot(p, vec3(0.03066,0.11676,-0.12911)) + -0.06040 * t + 0.26613) * vec3(0.33460,-0.21640,-0.11625);
  v += cos(dot(p, vec3(-0.17955,-0.19197,0.13812)) + -0.04908 * t + 0.94980) * vec3(-0.18120,0.23427,0.09006);
  v += cos(dot(p, vec3(0.11198,-0.05528,0.03898)) + 0.04475 * t + 5.58080) * vec3(0.08867,0.20606,0.03749);

  v.y *= 0.5;
  v += vec3(-p.z, 0., p.x) * 0.012;                      // a slow current circling the room
  v.y += 0.012;                                          // dust rises a little
  return v;
}

vec3 source(float s, float t) {
  vec3 h = hash31(s * 7.13 + 1.7), g = hash31(s * 3.91 + 9.2);
  float rad = 5. + 11. * h.x;
  float ang = h.y * 6.2832 + .012 * t * (g.x - .5);
  float y = (h.z - .5) * 5.5 + .8 * sin(.04 * t + g.y * 6.28);
  return vec3(sin(ang) * rad, y, -cos(ang) * rad);
}
void main() {
  // the seeds v7 reads from a texture are made here from the instance number (same distribution)
  float id = float(TDInstanceID());
  vec4 r = vec4(hash12(vec2(id, 1.7)), hash12(vec2(id, 5.3)), hash12(vec2(id, 9.1)), hash12(vec2(id, 13.9)));
  vec4 aSeed = vec4(floor(pow(r.x, 1.6) * NS), r.y, r.z, r.w);   // a few dense currents, many faint ones
  float s = aSeed.x;
  vec3 h = hash31(s * 1.37 + 4.1);
  float L = 13. + 10. * h.x;                         // lifetime of a grain
  float age = mod(uTime + aSeed.z * L, L);
  float tb = uTime - age;
  float spread = .12 + .35 * h.y;                    // ribbon width
  vec3 off = (hash31(aSeed.y * 97.1 + aSeed.w * 13.3) - .5) * spread;
  off.y *= .35;
  vec3 p = source(s, tb) + off;
  float dt = age / float(STEPS);
  for (int i = 0; i < STEPS; i++) p += flowAt(p, tb + dt * float(i)) * dt;   // carried by the current
  float act = smoothstep(0., .04, uActive - s / NS);  // currents switch on one by one
  float life = pow(sin(3.14159 * age / L), 1.4);
  float bright = (.35 + .65 * h.z) * (.6 + .4 * aSeed.w);
  float tw = .55 + .45 * sin(uTime * (1.5 + 4. * aSeed.y) + aSeed.z * 40.);   // each grain twinkles softly
  vA = life * act * uAmt * bright * tw * .7;
  vec3 pal = h.z < .25 ? vec3(1., .34, .22) : h.z < .45 ? vec3(.2, .7, .85) : h.z < .62 ? vec3(1., .78, .25) : h.z < .78 ? vec3(.95, .38, .62) : vec3(.9, .9, .88);
  vCol = mix(vec3(.86, .86, .84), pal, uCol * step(.3, h.y));
  vec4 mv = uTDMats[TDCameraIndex()].cam * vec4(p, 1.);
  vec4 clip = uTDMats[TDCameraIndex()].proj * mv;
  // a few big bright sparks, many fine grains; near grains bigger (depth)
  float big = pow(aSeed.w, 6.);
  float size = (uView.y / 200.) * (1.6 + 4.5 * big) * clamp(9. / -mv.z, .5, 2.2);
  vA *= .6 + 1.6 * big;
  vPC = P.xy;                                        // rectangle corner, -.5 .. .5
  clip.xy += P.xy * size * 2. / uView * clip.w;
  gl_Position = clip;
  if (vA < .002) gl_Position = vec4(2., 2., 2., 1.);
}
