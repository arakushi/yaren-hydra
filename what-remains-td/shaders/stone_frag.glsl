// STONES · pixel (port of STONE_FS in js/stones.js): concrete → colour → posters, lighting,
// forming (outline, contour lines, shell), dissolution
uniform sampler2D sAtlas;
uniform sampler2D sStones;
uniform sampler2D sParams;
in vec2 vUv; in vec3 vWPos; in vec3 vWNrm; in float vH; in float vSide;
flat in int vStone; flat in vec3 vCamPos; flat in float vWallOff;
layout(location = 0) out vec4 oFragColor[TD_NUM_COLOR_BUFFERS];
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  vec3 perturb(vec3 p, vec3 n, float h) {
    vec3 sx = dFdx(p), sy = dFdy(p);
    vec3 r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - grad);
  }

  // torn, layered posters: printed graphics only (bands, halftone, rings), never text
  vec4 posters(vec2 q, float seed, float amt) {
    vec3 acc = vec3(0.); float a = 0.;
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      vec3 h = hash31(seed * 11.3 + fk * 5.7);
      vec2 c = .5 + (h.xy - .5) * .32;
      vec2 p = rot((h.z - .5) * .7) * (q - c);
      vec2 size = vec2(.16 + .14 * h.x, .2 + .14 * h.y);
      float tear = (vnoise(p * vec2(38., 7.) + h.x * 9.) - .5) * .06 + (vnoise(p * 95.) - .5) * .018;
      float ins = step(abs(p.x), size.x + tear) * step(abs(p.y), size.y + tear * 1.3);
      float peel = smoothstep(.6, .55, fbm(p * 6. + h.z * 5.) + (1. - amt) * .9 - fk * .08);
      ins *= peel;
      vec3 paper = mix(vec3(.86, .82, .72), vec3(.78, .76, .7), h.y);
      vec3 inkA = h.z < .33 ? vec3(.72, .2, .16) : h.z < .66 ? vec3(.12, .3, .46) : vec3(.9, .62, .12);
      vec3 inkB = h.x < .5 ? vec3(.14, .13, .12) : vec3(.86, .34, .52);
      float band = step(.55, fract(p.y * (2. + floor(h.x * 4.)) + h.y)) * step(h.z, .6);
      float ring = smoothstep(.012, 0., abs(length(p - (h.yx - .5) * .15) - .06 - .04 * h.x));
      float block = step(abs(p.x + .05), .06) * step(abs(p.y - .08), .1) * step(.5, h.y);
      vec2 hc = fract(rot(.785) * p * 70.) - .5;
      float dots = smoothstep(.32, .18, length(hc)) * smoothstep(-.1, .2, p.y);
      vec3 ink = mix(paper, inkA, max(band * .85, block));
      ink = mix(ink, inkB, ring);
      ink = mix(ink, ink * .62, dots * .45);
      ink = mix(ink, vec3(dot(ink, vec3(.333))), .25 + .3 * fk);          // the older sheet is more faded
      ink *= .88 + .12 * vnoise(p * vec2(320., 28.));                     // paper fibres
      ink *= 1. - .18 * smoothstep(.02, 0., abs(p.x * .8 + p.y * .4 - h.x * .1));   // a fold
      acc = mix(acc, ink, ins); a = max(a, ins);
    }
    return vec4(acc, a);
  }

  void main() {
    // per stone values (uniforms in the browser version)
    vec4 d4 = dataFetch(sStones, 4, vStone), d5 = dataFetch(sStones, 5, vStone), d6 = dataFetch(sStones, 6, vStone);
    vec4 uCell = vec4(d4.xy, .125, .2);
    float uSeed = d4.w, uColor = d4.z, uAppear = d5.x, uForm = d5.y, uPoster = d5.z, uPosterSeed = d5.w;
    float uDissolve = d6.x, uGlow = d6.y;
    float uLight = PR(sParams, P_LIGHT), uFade = 1.;
    vec3 cameraPosition = vCamPos;
    vec4 tex = texture(sAtlas, uCell.xy + vUv * uCell.zw);
    if (tex.a < .5) discard;

    // dissolution: the same noise decides when each particle leaves (see dissolve particles)
    float dn = vnoise(vUv * 6. + uSeed * 13.);
    float dth = uDissolve * 1.08 - .04;
    if (uDissolve > 0. && dn < dth) discard;
    float dEdge = smoothstep(.07, 0., dn - dth) * step(.001, uDissolve);

    float lum = dot(tex.rgb, vec3(.3, .59, .11));
    float chroma = max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b));

    // grey concrete version of the surface
    vec3 concrete = vec3(lum) * vec3(.97, .955, .93);
    concrete = mix(concrete, concrete * concrete * 1.7, .25);
    // colour emerges in patches, like layers uncovered by weather
    float pn = fbm(vUv * 3.2 + uSeed * 7.);
    float m = smoothstep(pn - .14, pn + .14, uColor * 1.3 - .12);
    float sc = abs(fract(dot(vUv, vec2(.82, .57)) * 13. + fbm(vUv * 5. + uSeed) * 3.) - .5);
    float scratch = smoothstep(.04, 0., sc) * step(.55, vnoise(vUv * 4. + uSeed * 3.)) * m;
    vec3 paint = mix(vec3(lum), tex.rgb, 1.55) * 1.12;                     // pigment a little richer than the photo
    vec3 base = mix(concrete, clamp(paint, 0., 1.), m * (1. - .75 * scratch));
    base = mix(base, base * vec3(.9, .88, .84) + .035, .25 * m * fbm(vUv * 14. + uSeed));   // weathered pigment
    if (uPoster > 0. && vSide > 0.) {
      vec4 pc = posters(vUv, uPosterSeed, uPoster);
      pc.rgb *= .62 + .55 * lum;                                            // stone texture shows through
      base = mix(base, pc.rgb, pc.a * .88 * tex.a);
    }
    if (vSide < 0.) base = concrete * .8;                                   // broken back: raw concrete

    // texture detail is revealed gradually as matter forms
    float detail = smoothstep(.6, 1., uForm);
    base = mix(vec3(.3 + .35 * lum), base, detail);

    // lighting: one warm key from above, a cool low fill, soft rim
    // front facing, the way three.js decides it (also for mirrored stones)
    vec3 ng = cross(dFdx(vWPos), dFdy(vWPos)); if (dot(ng, cameraPosition - vWPos) < 0.) ng = -ng;
    vec3 N = normalize(vWNrm) * (dot(vWNrm, ng) >= 0. ? 1. : -1.);
    N = perturb(vWPos, N, lum * .03 * detail);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(vec3(.35, .85, .3));
    float key = max(dot(N, L), 0.);
    float fill = max(dot(N, normalize(vec3(-.6, -.25, -.5))), 0.);
    float ao = mix(.68, 1., smoothstep(0., .55, vH)) * (.72 + .28 * smoothstep(.08, .5, lum));
    float spec = pow(max(dot(N, normalize(L + V)), 0.), 22.) * (.04 + .3 * chroma * m);
    float rim = pow(1. - abs(dot(N, V)), 3.);
    vec3 lit = base * (vec3(1., .97, .92) * key * 1.15 + vec3(.75, .8, .9) * fill * .3 + .34) * ao * uLight;
    lit *= 1.3;
    lit += spec * vec3(1., .96, .9) + rim * .16 * base;
    lit += base * uGlow * .45 + rim * uGlow * .25;
    float dist = length(vWPos - cameraPosition);
    lit *= exp(-max(dist - 11., 0.) / 34.);
    lit += paint * m * .06 * (1. - scratch);

    // early stages: fragmented outlines, contour lines, a transparent shell
    float iso = vH * 9. + uSeed;
    float contour = 1. - clamp(abs(fract(iso) - .5) / fwidth(iso) - .5, 0., 1.);
    vec2 gq = vUv * 20.;
    vec2 gd = abs(fract(gq + .5) - .5) / fwidth(gq);
    float grid = 1. - clamp(min(gd.x, gd.y) - .5, 0., 1.);
    float edge = 1. - smoothstep(0., .14, vH);
    float wireVis = step(vnoise(vUv * 4.5 + uSeed * 3.), clamp(uForm * 2.4 + .05, 0., 1.));
    float wire = max(max(contour * .55, grid * .25), edge * .9) * wireVis * (1. - smoothstep(.55, .95, uForm));
    float shell = smoothstep(.12, .45, uForm) * (1. - smoothstep(.6, .95, uForm)) * (.12 + .3 * pow(1. - abs(dot(N, V)), 2.));
    float sk = smoothstep(.42, 1., uForm);
    float nm = vnoise(vUv * 9. + uSeed * 5.) * .7 + hash12(floor(gl_FragCoord.xy + vec2(vWallOff, 0.)) + uSeed * 31.) * .3;
    float th = sk * 1.1 - .03;
    float solid = step(nm, th) * step(.001, sk);
    float spark = smoothstep(.07, 0., abs(nm - th)) * step(.001, sk) * (1. - sk);

    vec3 wireCol = vec3(.8, .81, .83) * (wire + shell) * exp(-max(dist - 9., 0.) / 26.);
    vec3 col = mix(wireCol, lit, solid) + vec3(.95, .9, .8) * spark * .5 * (1. - solid);
    col += tex.rgb * dEdge * 1.4 * (.4 + .6 * m) + vec3(.6) * dEdge * (1. - m) * .6;
    float alpha = max(clamp(wire + shell + spark, 0., 1.), solid) * uAppear;
    if (alpha < .01) discard;
    oFragColor[0] = TDOutputSwizzle(vec4(col * uFade, alpha));
  }
