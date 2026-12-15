// ═════════════ WHAT REMAINS · v8 · from dust to place (Gleisdreieck) ═════════════
// 4800 × 800 = three walls (left | centre | right), U mapping. One continuous composition.
// Theme: ACCRETION. Like matter becoming life, the site becomes a place: dust → nuclei → fragments →
// stone → human marks → one shared surface. ("Space is built. Place is accumulated.")
// Normalised clock u = 0…1. LOOP = 240 = the 4-minute piece.
//  0:00–0:05  black
//  0:05–0:26  lines are drawn in from the left, the right and the centre, mixed; grainy dust breathes in
//  0:30–0:55  abstract fragments (line drawings) form; the dust condenses where they are born
//  0:45–1:45  ARRIVAL: light wave + luminous trajectories; fragments multiply and turn to stone
//  1:45–3:15  MARKS / LAYERING: colour arrives, then it gets FAST: whip-pans left/right/up/down on every beat,
//             stones spin around each other, motion trails, all three walls full
//  3:15–3:45  the stones grow into each other and merge until they cover the WHOLE screen
//  3:45–4:00  closing: a warm light sweeps across the finished wall, slow push-in, calm fade

// ── SETUP (run once) ──
setResolution(4800, 800)
cv = document.querySelector('canvas')          // preview the 6:1 frame without stretching
Object.assign(cv.style, { position: 'fixed', left: 0, top: '50%', width: '100vw',
  height: (100 / 6) + 'vw', transform: 'translateY(-50%)' })
document.body.style.background = '#000'
ATLAS = "https://raw.githubusercontent.com/arakushi/yaren-hydra/main/taslar_atlas.png"
s0.initImage(ATLAS)

// ── CONTROLS ──
LOOP  = 240       // seconds for the whole story (60 = quick test)
DUST  = 1         // dust strength (0 = off)
GEOM  = 1         // rails + shapes strength (0 = off)
AUD   = 0         // 1 = stones breathe with the microphone (a.fft)
SEAMS = 0         // 1 = show the wall borders at 1600 / 3200 px (red)
GRAIN = 1         // film grain (0 = off)
T0 = time
go = (s) => T0 = time - s                    // jump in seconds
at = (u) => go(u * LOOP)                     // jump to a scene: at(0) at(.13) at(.25) at(.5) at(.7) at(.9)

// ── TIMELINE ──
ramp  = (x, a, b) => Math.min(Math.max((x - a) / (b - a), 0), 1)
T     = () => ((time - T0) % LOOP + LOOP) % LOOP
U     = () => T() / LOOP
GROW  = () => ramp(U(), .02, .11)                                   // lines drawn in from left, right and centre
LINES = () => ramp(U(), .02, .04) * (1 - .6 * ramp(U(), .3, .5))
SILK  = () => ramp(U(), .05, .12) * (1 - .6 * ramp(U(), .42, .62)) * (1 - .5 * FAST())   // comes in with the lines, steps back behind the stones
COND  = () => ramp(U(), .1, .19) * (1 - .75 * ramp(U(), .36, .5))   // dust condenses into nuclei
WAVE  = () => .07 * Math.sin(T() * 2 * Math.PI / 11) * ramp(U(), .25, .5) * (1 - ramp(U(), .8, .9))
DAT   = (u) => .13 * ramp(u, .13, .22) + .33 * ramp(u, .25, .44) + .54 * ramp(u, .56, .75)
DENS  = () => Math.max(0, DAT(U()) + WAVE())
LEAD  = () => DAT(U() + .03)                                        // where the next stones will be born
FORM  = () => ramp(U(), .2, .4)                                     // line drawing → stone
MOVE  = () => .2 + .6 * ramp(U(), .2, .45) + .4 * ramp(U(), .6, .75)
WPOS  = () => (T() / 14 % 1) * 1.3 - .15                            // arrival wave, left → right every 14 s
WAMT  = () => ramp(U(), .18, .22) * (1 - ramp(U(), .42, .5))
GLOW  = () => ramp(U(), .3, .5)
COL   = () => ramp(U(), .44, .56)                                   // graffiti colour
POST  = () => ramp(U(), .5, .65)                                    // torn paper on the stones
COVER = () => ramp(U(), .8, .93)                                    // stones merge over the whole screen
CLOSE = () => ramp(U(), .93, .985)                                  // closing light sweep + push-in
WARM  = () => ramp(U(), .44, .8)
MEM   = () => .8 + .15 * ramp(U(), .35, .7) + .03 * SOFT()
END   = () => ramp(U(), .985, 1)
SURGE = () => Math.pow(Math.abs(Math.sin(Math.PI * T() / BEAT)), 10) * ramp(U(), .28, .8) * (1 - ramp(U(), .82, .88))   // a push-in on every beat
BEAT  = 4.5                                                          // seconds per beat
FAST  = () => ramp(U(), .46, .52) * (1 - ramp(U(), .8, .86))         // after the colour: fast and wild, calms down for the merge
SPD   = () => (.25 + .75 * ramp(U(), .2, .45) + .7 * ramp(U(), .6, .75) + 1.8 * FAST()) * (1 + 2 * SURGE()) * (1 - .7 * ramp(U(), .86, 1))
hsh   = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
PAN   = (ax) => {                                                    // whip-pans: on every beat the field jumps to a new place
  const t = T() / BEAT, n = Math.floor(t), f = t - n, k = Math.min(f / .3, 1), e = k * k * (3 - 2 * k)
  const a = hsh(n * 2 + ax) - .5, b = hsh(n * 2 + 2 + ax) - .5
  return (a + (b - a) * e) * FAST() * (ax ? .35 : 1.1) }
PH = 0; PT = time                                                   // motion clock: integrated speed, so it never jumps
PHI   = () => { if (time !== PT) { PH += Math.min(Math.max(time - PT, 0), .1) * SPD(); PT = time } return PH }
TRAJ  = () => ramp(U(), .17, .23) * (1 - .75 * ramp(U(), .42, .55))   // Arrival trajectories, lingering faintly
FLOW  = () => ramp(U(), .78, .86) * (1 - .5 * ramp(U(), .95, 1))     // Living: warm flow through the three walls
SOFT  = () => ramp(U(), .93, .98)                                    // the end: calm, motion traces linger
PULSE = () => AUD && window.a && a.fft ? a.fft[0] : 0

// ── LINES ── drawn in from the left, the right and the centre, mixed, each with a bright drawing tip
setFunction({ name: 'rails', type: 'src',
  inputs: [ { type: 'float', name: 'amt', default: 1 }, { type: 'float', name: 'grow', default: 1 },
            { type: 'float', name: 'seams', default: 0 },
            { type: 'float', name: 'wave', default: -1 }, { type: 'float', name: 'wamt', default: 0 } ],
  glsl: `
    vec2 asp = vec2(resolution.x / resolution.y, 1.);
    vec2 uv = _st * asp;
    float x = uv.x - asp.x * .5, sx = _st.x;
    float acc = 0., tip = 0.;
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      float y = fi < 7.5 ? .5 + (fi - 3.5) * .1 * (.35 + .65 * sqrt(x * x + .4) / 3.) + .02 * sin(x * .6 + fi + time * .1)
                         : .5 + x * .13 * (fi < 8.5 ? 1. : -1.);                      // two diagonals: the track triangle
      float g = clamp(grow * 1.8 - fract(fi * .618) * .8, 0., 1.);                    // staggered starts
      float o = mod(fi * 7., 3.);                                                     // 0 from left · 1 from right · 2 from centre
      float head = o < .5 ? g : o < 1.5 ? 1. - g : .5 + sign(sx - .5) * g * .5;
      float vis = o < .5 ? step(sx, g) : o < 1.5 ? step(1. - g, sx) : step(abs(sx - .5), g * .5);
      float dash = .5 + .5 * step(.3, fract(x * (1.3 + fi * .25) - time * .06 * (fi - 4.)));
      float lit = 1. + 2.5 * wamt * exp(-pow((sx - wave) * 9., 2.));
      float line = smoothstep(.0035, 0., abs(uv.y - y));
      acc += line * dash * .55 * vis * lit;
      tip += smoothstep(.012, 0., abs(uv.y - y)) * exp(-pow((sx - head) * 90., 2.)) * step(.001, g) * (1. - step(.999, g));
    }
    float seam = smoothstep(.003, 0., abs(uv.x - asp.x / 3.)) + smoothstep(.003, 0., abs(uv.x - asp.x * 2. / 3.));
    return vec4(vec3(.85, .8, .74) * acc * amt + vec3(1., .9, .75) * tip * 1.2 + vec3(1., .1, .1) * seam * seams, 1.);`
})

// ── THE DUST ── grainy, silk-like filaments (reference: stippled flowing ridges). Later it condenses
// into nuclei exactly where the next stones will be born, then it brightens and takes colour.
setFunction({ name: 'silk', type: 'src',
  inputs: [ { type: 'float', name: 'amt', default: 1 },  { type: 'float', name: 'cond', default: 0 },
            { type: 'float', name: 'lead', default: 0 }, { type: 'float', name: 'move', default: 0 },
            { type: 'float', name: 'glow', default: 0 }, { type: 'float', name: 'col', default: 0 },
            { type: 'float', name: 'wave', default: -1 }, { type: 'float', name: 'wamt', default: 0 },
            { type: 'float', name: 'ph', default: 0 },   { type: 'float', name: 'surge', default: 0 } ],
  glsl: `
    vec2 asp = vec2(resolution.x / resolution.y, 1.);
    vec2 uv = _st * asp;
    vec2 w = uv + .35 * vec2(_noise(vec3(uv * .7, time * .03 + 7.)), _noise(vec3(uv * .7 + 5., time * .03)));
    w.x -= time * .015;
    float f = _noise(vec3(w * vec2(.9, 1.6), time * .05)) + .45 * _noise(vec3(w * 2.6, time * .08));
    float ridge = smoothstep(.1, 0., abs(f)) + .35 * smoothstep(.45, 0., abs(f));   // the silky ridges
    float breath = .75 + .25 * sin(time * .4 + uv.x * .3);
    float dens = ridge * breath * .55;
    // nuclei: the same cells as the stones (middle + near layer)
    float clump = 0.;
    vec2 c0 = asp * .5;
    for (int L = 1; L < 3; L++) {
      float fl = float(L);
      float start = (2. - fl) * .25;
      float ld = clamp((lead - start) / (1. - start), 0., 1.);
      if (ld <= 0.) continue;
      float cs = .16 + fl * .11;
      float zoom = 1. + .05 * move * sin(ph * .15 + fl * 2.1) + .14 * surge * (fl + 1.) / 3.;   // slow breathing + push-in on every beat
      vec2 p = c0 + (uv - c0) / zoom;
      p.x += ph * (fl < 1.5 ? -.05 : .1);
      p.y += .05 * move * sin(p.x * 1.2 - ph * .5 + fl);
      vec2 id0 = floor(p / cs);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 id = id0 + vec2(float(i), float(j));
        vec4 h = fract(vec4(id.xyxy + fl * 7.31 + vec4(0., 0., 3.7, 1.9)) * vec4(.1031, .1030, .0973, .1099));
        h += dot(h, h.wzxy + 33.33);
        h = fract((h.xxyz + h.yzzw) * h.zywx);
        float b = smoothstep(h.x * .94, h.x * .94 + .06, ld);
        if (b <= 0.) continue;
        float sgn = mod(id.x + id.y, 2.) < .5 ? 1. : -1.;
        float oa = ph * (.15 + .25 * h.y) * sgn + h.z * 6.283;
        vec2 cen = (id + .5 + (h.zw - .5) * .1) * cs + vec2(cos(oa), sin(oa)) * cs * .12 * move;
        vec2 dd = (p - cen) / (cs * .42);
        float sw = atan(dd.y, dd.x) + time * .25 * sgn;                      // matter gently turning in
        clump += b * exp(-dot(dd, dd) * 1.3) * (.88 + .12 * sin(sw * 2. + length(dd) * 5.));
      }
    }
    dens = mix(dens, dens * .55 + clump * (.35 + .9 * ridge) * .8, cond);   // the nuclei are woven from the same filaments
    float wl = wamt * exp(-pow((_st.x - wave) * 7., 2.));                   // the arrival wave lights it up
    dens *= 1. + 1.4 * wl;
    // stipple: every pixel is a grain that is on or off
    vec3 p3 = fract(vec3(gl_FragCoord.xyx + floor(time * 30.) * 1.731) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    float rnd = fract((p3.x + p3.y) * p3.z);
    float grain = step(rnd, dens * amt * (.55 + .2 * glow));
    vec3 c = mix(vec3(.9, .87, .82), mix(vec3(1., .72, .4), vec3(.45, .7, 1.), .5 + .5 * sin(f * 3. + uv.x * .4)), col * .45);
    vec3 outc = c * (grain * (.45 + .3 * glow) + dens * amt * glow * .15);
    return vec4(outc, 1.);`
})

// ── THE TRAJECTORIES ── thin luminous threads that flow left → right across the walls (storyboard: Arrival),
// and return warm and coloured in Living as one continuous flow through all three walls
setFunction({ name: 'threads', type: 'src',
  inputs: [ { type: 'float', name: 'amt', default: 0 }, { type: 'float', name: 'ph', default: 0 },
            { type: 'float', name: 'col', default: 0 }, { type: 'float', name: 'cover', default: 0 },
            { type: 'float', name: 'wave', default: -1 }, { type: 'float', name: 'wamt', default: 0 } ],
  glsl: `
    if (amt <= 0.) return vec4(0., 0., 0., 1.);
    vec2 asp = vec2(resolution.x / resolution.y, 1.);
    vec2 uv = _st * asp;
    float acc = 0.;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float y = uv.y * (2.2 + fi * 1.4) + fi * 3.1;
      float n = _noise(vec3(uv.x * .2 - ph * (.12 + .05 * fi), y, time * .04 + fi * 5.))
              + .35 * _noise(vec3(uv.x * .6 - ph * .2, y * 2., time * .07 + fi));
      float line = smoothstep(.02, 0., abs(n)) + .25 * smoothstep(.09, 0., abs(n));
      line *= smoothstep(-.2, .5, _noise(vec3(uv.x * .45 - ph * .3, fi * 7., time * .1)));   // threads fade in and out along their length
      acc += line * (1. - fi * .25);
    }
    acc *= 1. + 1.5 * wamt * exp(-pow((_st.x - wave) * 7., 2.));
    vec3 warm = mix(vec3(1., .42, .62), vec3(1., .72, .32), .5 + .5 * sin(uv.x * .9 + ph * .2));
    vec3 c = mix(vec3(.82, .88, 1.), warm, col);
    float m = 1. - cover * step(abs(uv.x - asp.x * .5), asp.x / 6.);   // pass behind the finished centre wall
    return vec4(c * acc * amt * m, 1.);`
})

// ── THE STONES ── three depth layers of cells over the whole screen; each cell may hold one stone
setFunction({ name: 'stones', type: 'src',
  inputs: [ { type: 'sampler2D', name: 'tex', default: NaN },
            { type: 'float', name: 'dens', default: 0 }, { type: 'float', name: 'form', default: 0 },
            { type: 'float', name: 'col', default: 0 },  { type: 'float', name: 'post', default: 0 },
            { type: 'float', name: 'move', default: 0 }, { type: 'float', name: 'pulse', default: 0 },
            { type: 'float', name: 'ph', default: 0 },   { type: 'float', name: 'surge', default: 0 },
            { type: 'float', name: 'panx', default: 0 }, { type: 'float', name: 'pany', default: 0 } ],
  glsl: `
    vec2 asp = vec2(resolution.x / resolution.y, 1.);
    vec2 c0 = asp * .5;
    vec3 outc = vec3(0.); float outa = 0.;
    for (int L = 0; L < 3; L++) {                                  // 0 far · 1 middle · 2 near
      float fl = float(L);
      float start = (2. - fl) * .25;                               // near stones are born first, far ones at the peak
      float ld = clamp((dens - start) / (1. - start), 0., 1.);
      if (ld <= 0.) continue;
      float cs = .16 + fl * .11;                                   // cell size (screen heights)
      float zoom = 1. + .05 * move * sin(ph * .15 + fl * 2.1) + .14 * surge * (fl + 1.) / 3.;   // slow breathing + push-in on every beat   // forward / back
      vec2 uv = c0 + (_st * asp - c0) / zoom;
      uv.x += ph * (fl < .5 ? .03 : fl < 1.5 ? -.05 : .1);          // a current across the three walls; near layer fastest, middle against it
      uv.y += .05 * move * sin(uv.x * 1.2 - ph * .5 + fl);          // a swell travels through the field
      uv += vec2(panx, pany) * (.35 + .4 * fl);                     // whip-pans, near layers move most (depth)
      vec2 id0 = floor(uv / cs);
      vec3 lc = vec3(0.); float la = 0., lz = -1.;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 id = id0 + vec2(float(i), float(j));
        vec4 h = fract(vec4(id.xyxy + fl * 7.31 + vec4(0., 0., 3.7, 1.9)) * vec4(.1031, .1030, .0973, .1099));
        h += dot(h, h.wzxy + 33.33);
        h = fract((h.xxyz + h.yzzw) * h.zywx);
        float b = smoothstep(h.x * .94, h.x * .94 + .06, ld);     // birth
        if (b <= 0.) continue;
        float sgn = mod(id.x + id.y, 2.) < .5 ? 1. : -1.;          // neighbours turn opposite ways
        float oa = ph * (.15 + .25 * h.y) * sgn + h.z * 6.283;
        vec2 cen = (id + .5 + (h.zw - .5) * .1) * cs + vec2(cos(oa), sin(oa)) * cs * .12 * move;
        float sz = cs * (.75 + .4 * h.y) * (.4 + .6 * b) * (1. + .1 * pulse);
        float ang = h.w * 6.283 + ph * (.1 + .35 * h.x) * sgn;
        vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * (uv - cen) / sz + .5;
        if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) continue;
        float z = fl + h.y;
        if (z < lz) continue;
        float k = floor(fract(h.z * 7.13 + h.w) * 35.);
        vec2 cell = vec2(mod(k, 7.), floor(k / 7.));
        vec4 c = texture2D(tex, (cell + q) / vec2(7., 5.));
        // early: the stone is only a drawing (outline + hatching), "space is built"
        float e = 0.;
        if (form < 1.) {
          float ax = texture2D(tex, (cell + clamp(q + vec2(.02, 0.), 0., 1.)) / vec2(7., 5.)).a;
          float ay = texture2D(tex, (cell + clamp(q + vec2(0., .02), 0., 1.)) / vec2(7., 5.)).a;
          e = clamp((abs(c.a - ax) + abs(c.a - ay)) * 1.5, 0., 1.);
        }
        float hatch = step(.85, fract((q.x + q.y) * 16. + h.y * 3.)) * c.a;
        float al = mix(max(e, hatch * .45) * .75, c.a, form) * b;
        if (al < .05) continue;
        // later: material, then marks, "place is accumulated"
        float g = dot(c.rgb, vec3(.3, .59, .11));
        vec3 st = mix(vec3(g) * vec3(.95, .92, .88), c.rgb * 1.15, col);
        float spray = smoothstep(.07, .02, abs(q.y - .5 - .15 * sin(q.x * 9. + h.z * 6.))) * step(h.y, col * .5);
        st = mix(st, mix(vec3(.9, .25, .45), vec3(.2, .6, .9), h.w), spray * col * .7);
        float pk = clamp((post * .35 - h.w) * 8., 0., 1.);        // some stones get torn paper pasted on
        if (pk > 0.) {
          vec2 pq = mat2(.96, -.28, .28, .96) * (q - .5 - (h.xy - .5) * .14);
          float tear = .012 * sin(pq.y * 70. + h.z * 9.) + .008 * sin(pq.x * 130. + h.x * 5.);
          float ins = step(abs(pq.x), .13 + .1 * h.z + tear) * step(abs(pq.y), .15 + .1 * h.x + tear);
          float ins2 = step(abs(pq.x - .07), .08 + tear) * step(abs(pq.y + .06), .1 - tear);   // a second scrap on top
          vec3 paper = h.z < .3 ? vec3(.88, .84, .74) : h.z < .5 ? vec3(.74, .36, .26) : h.z < .7 ? vec3(.84, .68, .36) : h.z < .85 ? vec3(.32, .5, .5) : vec3(.6, .6, .62);
          vec3 paper2 = h.w < .5 ? vec3(.9, .88, .82) : paper.zyx * .9;
          float fib = .85 + .15 * fract(sin(dot(floor(pq * vec2(260., 40.)), vec2(12.9, 78.2))) * 437.5);   // paper fibres
          float fold = 1. - .12 * smoothstep(.006, 0., abs(pq.x + pq.y * .3 - .03));                     // a crease
          vec3 pc = mix(paper, paper2, ins2) * fib * fold * (.65 + .45 * g);                              // the stone shows through
          st = mix(st, pc, max(ins, ins2) * pk * .8);
        }
        vec3 abs_ = vec3(.86, .8, .72) * .85;
        lc = mix(abs_, st, form) * (.6 + .2 * fl);
        la = al; lz = z;
      }
      outc = mix(outc, lc, la);
      outa = max(outa, la);
    }
    return vec4(outc / max(outa, .001), outa);`
})

// ── THE MERGE ── final scene: stones grow towards each other until they touch and fit, like a dry-stone wall.
// Irregular, organic joints; each stone keeps its own texture and light; the joints close into thin dark lines.
setFunction({ name: 'merge', type: 'src',
  inputs: [ { type: 'sampler2D', name: 'tex', default: NaN }, { type: 'float', name: 'cover', default: 0 },
            { type: 'float', name: 'col', default: 1 }, { type: 'float', name: 'sweep', default: 0 } ],
  glsl: `
    vec2 asp = vec2(resolution.x / resolution.y, 1.);
    vec2 P = _st * asp;                                           // the whole screen, all three walls
    float W = asp.x;
    if (cover <= 0.) return vec4(0.);
    float cs = .19;
    vec2 g = P / cs;
    g += .28 * vec2(_noise(vec3(g * .55, 1.7)), _noise(vec3(g * .55 + 4., 2.3)));   // organic, uneven joints
    vec2 id0 = floor(g);
    float d1 = 9., d2 = 9.; vec2 best = vec2(0.), bid = vec2(0.);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 id = id0 + vec2(float(i), float(j));
      vec3 p3 = fract(vec3(id.xyx) * vec3(.1031, .1030, .0973));
      p3 += dot(p3, p3.yzx + 33.33);
      vec2 h = fract((p3.xx + p3.yz) * p3.zy);
      vec2 fp = id + .15 + .7 * h;
      float d = length(g - fp);
      if (d < d1) { d2 = d1; d1 = d; best = fp; bid = id; } else if (d < d2) { d2 = d; }
    }
    vec4 h = fract(vec4(bid.xyxy + vec4(0., 0., 3.7, 1.9)) * vec4(.1031, .1030, .0973, .1099));
    h += dot(h, h.wzxy + 33.33);
    h = fract((h.xxyz + h.yzzw) * h.zywx);
    vec2 ctr = best * cs;
    float order = length((ctr - vec2(W * .5, .5)) * vec2(.3, 1.3)) / 1.1 + .25 * h.w;   // from the centre out to both side walls
    float k = clamp((cover * 1.35 - order) / .14, 0., 1.);       // 0 = not here yet, 1 = settled
    if (k <= 0.) return vec4(0.);
    float ks = k * k * (3. - 2. * k);
    float e = .5 * (d2 - d1);                                     // distance to the joint
    float gap = mix(.4, .012, ks);                                 // stones swell until they touch
    float rad = mix(.15, 1.6, ks);
    float a = smoothstep(gap, gap + .04, e) * smoothstep(rad, rad - .06, d1);
    // the stone itself
    float tile = floor(h.x * 35.);
    vec2 cell = vec2(mod(tile, 7.), floor(tile / 7.));
    float ang = h.y * 6.283;
    vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * (g - best) * .3 + .5;
    vec4 c = texture2D(tex, (cell + clamp(q, .01, .99)) / vec2(7., 5.));
    vec4 core = texture2D(tex, (cell + .5 + (q - .5) * .25) / vec2(7., 5.));
    vec3 rgb = mix(core.rgb * .85, c.rgb, c.a);
    float lum = dot(rgb, vec3(.3, .59, .11));
    rgb = mix(vec3(lum) * vec3(.95, .92, .88), rgb * 1.05, col);
    // rounded, weathered surface: darker towards the joints, light from the upper left
    float dome = smoothstep(0., .3, e - gap);
    vec2 n = normalize(g - best + .0001);
    float light = .62 + .38 * dome + .16 * dot(n, vec2(-.6, .8)) * (1. - dome) + .1 * _noise(vec3(q * 6., h.z * 9.));
    rgb *= light * (.88 + .24 * h.z);
    rgb += vec3(1., .85, .6) * smoothstep(.6, .9, k) * (1. - k) * 1.5 * (1. - dome);   // a soft glow where they meet
    // once they have met, the gaps become dark joints of one wall
    float sw = exp(-pow((P.x - sweep * (W + 1.2) + .6) * 1.6, 2.)) * step(.001, sweep) * (1. - step(.999, sweep));
    rgb += vec3(1., .78, .5) * sw * (.25 + .35 * dome);           // closing: a warm light passes over the finished wall
    float mortar = smoothstep(.7, 1., k);
    vec3 joint = vec3(.05, .04, .035);
    return vec4(mix(joint, rgb, a), max(a, mortar));`
})




// o1 · stones now
stones(s0, () => DENS(), () => FORM(), () => COL(), () => POST(), () => MOVE(), () => PULSE(), () => PHI(), () => SURGE(),
       () => PAN(0), () => PAN(1)).out(o1)

// o2 · memory: stones leave soft traces
src(o2)
  .modulate(noise(2, 0.02), 0.002)
  .color(() => MEM(), () => MEM() * 0.995, () => MEM() * 0.99)
  .add(src(o1).saturate(1.3), () => 0.01 + 0.025 * COL() + 0.06 * FAST())   // motion trails when it gets fast
  .out(o2)

// o3 · dust, with a little persistence so the grain reads as flowing silk
src(o3)
  .color(0.55, 0.54, 0.53)
  .add(silk(() => SILK() * DUST, () => COND(), () => LEAD(), () => MOVE(), () => GLOW(), () => COL(),
            () => WPOS(), () => WAMT(), () => PHI(), () => SURGE()))
  .out(o3)

// o0 · everything together
solid(0.02, 0.018, 0.016)
  .add(rails(() => LINES() * GEOM * 0.35, () => GROW(), () => SEAMS, () => WPOS(), () => WAMT()))
  .add(src(o2), () => 0.25 + 0.25 * WARM() + 0.3 * FAST())
  .add(src(o3), 0.8)                                       // dust behind the stones
  .add(threads(() => TRAJ() * 0.6 + FLOW() * 0.5, () => PHI(), () => COL(), () => 0, () => WPOS(), () => WAMT()))
  .layer(src(o1))
  .layer(merge(s0, () => COVER(), () => COL(), () => CLOSE()))             // the centre wall: stones grow into one wall
  .add(src(o3), () => 0.25 * GLOW() * (1 - 0.7 * COVER())) // a little dust in front
  .add(threads(() => FLOW() * 0.45 * (1 - COVER()), () => PHI(), () => COL(), () => 0, () => WPOS(), () => WAMT()))   // the flow over the side walls
  .add(src(o2), () => SOFT() * 0.35)                      // lingering motion traces, softening the end
  .scale(() => 1 + 0.05 * CLOSE())                         // slow push-in at the end
  .add(noise(300, 2).scale(1, 1 / 6, 1), () => 0.02 * GRAIN)   // film grain (rec() turns it off: it costs a lot of bitrate)
  .color(() => (1 + 0.06 * WARM()) * (1 - END()), () => 1 - END(), () => (1 - 0.06 * WARM()) * (1 - END()))   // warm grade, fade out
  .out(o0)
render(o0)

// ── RECORDING ── runs by itself: records 4:00 from 0:00 and downloads a .webm at the end.
// Red line bottom right = time and size. stopRec() ends early. recSave() downloads again if the browser blocked it.
REC = 1; MBPS = 25; FPS = 60          // MBPS 25 ≈ 750 MB · 15 ≈ 450 MB · 40 ≈ 1.2 GB. If it stutters: FPS = 30
recStatus = document.getElementById('recst') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'recst' }))
recStatus.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9999;font:13px monospace;color:#f55;background:rgba(0,0,0,.75);padding:4px 8px'
recType = () => ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t))
recSave = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(recChunks, { type: 'video/webm' })); a.download = 'what-remains-4800x800.webm'; document.body.appendChild(a); a.click(); a.remove(); recStatus.textContent = 'saved ' + (recBytes / 1e6).toFixed(0) + ' MB · nothing downloaded? run recSave()' }
rec = () => { if (window.recMR && recMR.state === 'recording') return; recChunks = []; recBytes = 0; GRAIN = 0; PH = 0; go(0); recMR = new MediaRecorder(cv.captureStream(FPS), { mimeType: recType(), videoBitsPerSecond: MBPS * 1e6 }); recMR.ondataavailable = (e) => { if (e.data.size) { recChunks.push(e.data); recBytes += e.data.size } }; recMR.onerror = (e) => { recStatus.textContent = 'recorder error: ' + (e.error && e.error.message) }; recMR.onstop = () => { GRAIN = 1; clearInterval(recTick); recSave() }; recMR.start(1000); recT0 = performance.now(); clearInterval(window.recTick); recTick = setInterval(() => { const s = (performance.now() - recT0) / 1000; recStatus.textContent = 'REC ' + Math.floor(s) + ' / ' + LOOP + ' s · ' + (recBytes / 1e6).toFixed(0) + ' MB'; if (s > LOOP + 0.3 && recMR.state === 'recording') recMR.stop() }, 500) }
stopRec = () => { if (window.recMR && recMR.state === 'recording') recMR.stop() }
if (REC) rec()
