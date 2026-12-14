// ═════════════ WHAT REMAINS · v4 · from dust to place (Gleisdreieck) ═════════════
// 4800 × 800 = three walls (left | centre | right), U mapping. One continuous composition.
// Theme: ACCRETION. Like matter becoming life, the site becomes a place: dust → nuclei → fragments →
// stone → human marks → one shared surface. ("Space is built. Place is accumulated.")
// Normalised clock u = 0…1. LOOP = 240 matches the storyboard minutes (00:00 … 04:00).
//
//  SCENE 1 · VOID / LONELY      u .00–.13  (0:00–0:30)  black; grainy silk-like dust filaments breathe; rails drawn in from both sides
//  SCENE 2 · EMERGENCE          u .10–.19  (0:24–0:45)  the dust condenses into nuclei; first fragments appear inside them as line drawings
//  SCENE 3 · ARRIVAL/ATTRACTION u .19–.44  (0:45–1:45)  a light wave runs left → centre → right along the rails; fragments multiply, turn to stone
//  SCENE 4 · MARKS              u .44–.63  (1:45–2:30)  graffiti colour, torn paper on the stones; dust takes colour
//  SCENE 5 · LAYERING           u .63–.81  (2:30–3:15)  density peaks in waves; all three walls full, spinning, forward/back
//  SCENE 6 · LIVING             u .81–1.0  (3:15–4:00)  a graffiti palimpsest grows from the centre and cleanly covers the whole centre wall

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
T0 = time
go = (s) => T0 = time - s                    // jump in seconds
at = (u) => go(u * LOOP)                     // jump to a scene: at(0) at(.13) at(.25) at(.5) at(.7) at(.9)

// ── TIMELINE ──
ramp  = (x, a, b) => Math.min(Math.max((x - a) / (b - a), 0), 1)
T     = () => ((time - T0) % LOOP + LOOP) % LOOP
U     = () => T() / LOOP
GROW  = () => ramp(U(), 0, .05)                                     // rails drawn in from the edges
LINES = () => ramp(U(), 0, .03) * (1 - .6 * ramp(U(), .3, .5))
SHAPES= () => ramp(U(), .03, .08) * (1 - ramp(U(), .16, .26))
SILK  = () => ramp(U(), 0, .07) * (1 - .6 * ramp(U(), .42, .62))    // there from the start, steps back behind the stones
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
COVER = () => ramp(U(), .8, .95)                                    // the centre wall palimpsest
WARM  = () => ramp(U(), .44, .8)
MEM   = () => .8 + .15 * ramp(U(), .35, .7)
END   = () => ramp(U(), .98, 1)
SURGE = () => Math.pow(Math.abs(Math.sin(Math.PI * T() / 9)), 10) * ramp(U(), .28, .8) * (1 - ramp(U(), .88, .95))   // a beat every 9 s
SPD   = () => (.25 + .75 * ramp(U(), .2, .45) + .7 * ramp(U(), .6, .75)) * (1 + 2.5 * SURGE()) * (1 - .6 * ramp(U(), .9, 1))
PH = 0; PT = time                                                   // motion clock: integrated speed, so it never jumps
PHI   = () => { if (time !== PT) { PH += Math.min(Math.max(time - PT, 0), .1) * SPD(); PT = time } return PH }
PULSE = () => AUD && window.a && a.fft ? a.fft[0] : 0

// ── BACKGROUND: rails drawn in from both sides, a few slow outlines ──
setFunction({ name: 'rails', type: 'src',
  inputs: [ { type: 'float', name: 'amt', default: 1 }, { type: 'float', name: 'grow', default: 1 },
            { type: 'float', name: 'shapes', default: 0 }, { type: 'float', name: 'seams', default: 0 },
            { type: 'float', name: 'wave', default: -1 }, { type: 'float', name: 'wamt', default: 0 } ],
  glsl: `
    vec2 asp = vec2(resolution.x / resolution.y, 1.);
    vec2 uv = _st * asp;
    float x = uv.x - asp.x * .5;
    float vis = smoothstep(1. - grow * 1.1, 1.08 - grow * 1.1, abs(x) / (asp.x * .5));
    float acc = 0.;
    for (int i = 0; i < 7; i++) {                                  // rails converging on the centre
      float fi = float(i), o = (fi - 3.) * .11;
      float y = .5 + o * (.3 + .7 * sqrt(x * x + .4) / 3.) + .015 * sin(x * .7 + fi + time * .1);
      float dash = .45 + .55 * step(.35, fract(x * (1.5 + fi * .3) - time * .05 * (fi - 3.)));
      float lit = 1. + 6. * wamt * exp(-pow((_st.x - wave) * 9., 2.));         // the arrival wave runs along the rails
      acc += smoothstep(.0035, 0., abs(uv.y - y)) * dash * .55 * vis * lit;
    }
    for (int j = 0; j < 8; j++) {                                  // clean triangles, squares, pentagons, circles
      float fj = float(j);
      vec2 h = fract(sin(vec2(fj * 17.13 + 3.1, fj * 41.7 + 1.9)) * 43758.5453);
      vec2 c = vec2((h.x - .5) * asp.x * .92 + .2 * sin(time * .03 + fj), .2 + .6 * h.y);
      float s = .07 + .14 * fract(h.x * 7.1);
      vec2 p = uv - c;
      float sec = 6.2832 / (3. + mod(fj, 3.));
      float a = atan(p.y, p.x) + time * .04 * (h.y - .5) + fj;
      float d = j > 5 ? length(p) - s : cos(floor(.5 + a / sec) * sec - a) * length(p) - s;
      acc += smoothstep(.003, 0., abs(d)) * .6 * shapes;
    }
    float seam = smoothstep(.003, 0., abs(uv.x - asp.x / 3.)) + smoothstep(.003, 0., abs(uv.x - asp.x * 2. / 3.));
    return vec4(vec3(.85, .8, .74) * acc * amt + vec3(1., .1, .1) * seam * seams, 1.);`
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
    dens *= 1. + 2.5 * wl;
    // stipple: every pixel is a grain that is on or off
    vec3 p3 = fract(vec3(gl_FragCoord.xyx + floor(time * 30.) * 1.731) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    float rnd = fract((p3.x + p3.y) * p3.z);
    float grain = step(rnd, dens * amt * (.55 + .2 * glow));
    vec3 c = mix(vec3(.9, .87, .82), mix(vec3(1., .72, .4), vec3(.45, .7, 1.), .5 + .5 * sin(f * 3. + uv.x * .4)), col * .45);
    vec3 outc = c * (grain * (.45 + .3 * glow) + dens * amt * glow * .15);
    return vec4(outc, 1.);`
})

// ── THE STONES ── three depth layers of cells over the whole screen; each cell may hold one stone
setFunction({ name: 'stones', type: 'src',
  inputs: [ { type: 'sampler2D', name: 'tex', default: NaN },
            { type: 'float', name: 'dens', default: 0 }, { type: 'float', name: 'form', default: 0 },
            { type: 'float', name: 'col', default: 0 },  { type: 'float', name: 'post', default: 0 },
            { type: 'float', name: 'move', default: 0 }, { type: 'float', name: 'pulse', default: 0 },
            { type: 'float', name: 'ph', default: 0 },   { type: 'float', name: 'surge', default: 0 } ],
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

// ── THE PALIMPSEST ── final scene: a dense collage of painted stone, paper and spray that grows from the
// centre and cleanly covers the whole centre wall (reference: crumpled, painted relief)
setFunction({ name: 'palimpsest', type: 'src',
  inputs: [ { type: 'sampler2D', name: 'tex', default: NaN }, { type: 'float', name: 'cover', default: 0 } ],
  glsl: `
    vec2 asp = vec2(resolution.x / resolution.y, 1.);
    vec2 uv = _st * asp;
    float cx = asp.x * .5, half_ = asp.x / 6.;
    float dx = abs(uv.x - cx) / half_, dy = abs(uv.y - .5) / .5;
    float rag = .1 * _noise(vec3(uv * 5., 1.3)) + .05 * _noise(vec3(uv * 17., 2.1));
    float m = 1. - smoothstep(cover * 1.45 - .12, cover * 1.45, length(vec2(dx, dy * .8)) + rag);
    m *= step(dx, 1.);                                                     // stops exactly at the wall edges
    if (m <= 0.) return vec4(0.);
    float cs = .11;
    vec2 g = uv / cs;
    g += .45 * vec2(_noise(vec3(g * .45, 3.1)), _noise(vec3(g * .45 + 9., 4.7)));   // torn, irregular pieces
    vec2 id0 = floor(g);
    float d1 = 9., d2 = 9.; vec2 best = vec2(0.), bid = vec2(0.);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 id = id0 + vec2(float(i), float(j));
      vec3 p3 = fract(vec3(id.xyx) * vec3(.1031, .1030, .0973));
      p3 += dot(p3, p3.yzx + 33.33);
      vec2 h = fract((p3.xx + p3.yz) * p3.zy);
      vec2 fp = id + .5 + .4 * sin(h * 6.283 + time * .15);              // the pieces shift slowly
      float d = length(g - fp);
      if (d < d1) { d2 = d1; d1 = d; best = fp; bid = h; } else if (d < d2) { d2 = d; }
    }
    float k = floor(bid.x * 35.);
    float ang = bid.y * 6.283;
    vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * (g - best) * .2 + .5;
    vec4 c = texture2D(tex, (vec2(mod(k, 7.), floor(k / 7.)) + clamp(q, .02, .98)) / vec2(7., 5.));
    vec3 rgb = mix(vec3(.16, .14, .13), c.rgb, c.a);
    rgb = mix(vec3(_luminance(rgb)), rgb, 1.1) * 1.05;                     // painted
    float wr = _noise(vec3(g * 2.2, bid.x * 9.)) * .5 + _noise(vec3(g * 6., bid.y * 9.)) * .25;   // crumpled paper
    float light = .78 + .3 * dot(normalize(g - best + .001), vec2(.55, .83)) * smoothstep(0., .5, d1) + .25 * wr;
    float crev = smoothstep(.0, .18, d2 - d1);                             // dark gaps between the pieces
    rgb *= light * (.15 + .85 * crev);
    return vec4(rgb, m);`
})


// o1 · stones now
stones(s0, () => DENS(), () => FORM(), () => COL(), () => POST(), () => MOVE(), () => PULSE(), () => PHI(), () => SURGE()).out(o1)

// o2 · memory: stones leave soft traces
src(o2)
  .modulate(noise(2, 0.02), 0.002)
  .color(() => MEM(), () => MEM() * 0.995, () => MEM() * 0.99)
  .add(src(o1).saturate(1.3), () => 0.01 + 0.025 * COL())
  .out(o2)

// o3 · dust, with a little persistence so the grain reads as flowing silk
src(o3)
  .color(0.55, 0.54, 0.53)
  .add(silk(() => SILK() * DUST, () => COND(), () => LEAD(), () => MOVE(), () => GLOW(), () => COL(),
            () => WPOS(), () => WAMT(), () => PHI(), () => SURGE()))
  .out(o3)

// o0 · everything together
solid(0.02, 0.018, 0.016)
  .add(rails(() => LINES() * GEOM * 0.3, () => GROW(), () => SHAPES() * GEOM, () => SEAMS, () => WPOS(), () => WAMT()))
  .add(src(o2), () => 0.25 + 0.25 * WARM())
  .add(src(o3), 0.8)                                       // dust behind the stones
  .layer(src(o1))
  .layer(palimpsest(s0, () => COVER()))                    // the centre wall, last scene
  .add(src(o3), () => 0.25 * GLOW() * (1 - 0.7 * COVER())) // a little dust in front
  .add(noise(300, 2).scale(1, 1 / 6, 1), 0.02)             // film grain
  .color(() => 1 + 0.06 * WARM(), 1, () => 1 - 0.06 * WARM())
  .brightness(() => -END())
  .out(o0)
render(o0)
