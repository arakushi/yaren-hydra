// ═════════════ WHAT REMAINS · From Space to Place · v7 · Hydra editor version ═════════════
// Paste everything into https://hydra.ojack.xyz and press Ctrl+Shift+Enter.
// 4:00 story: Lonely → Arrival → Marks → Living (climax 3:15) → Dissolution.
// The 3D world (stones from taslar, lines, dust) comes from the bundle below and is fed into s0.
// s0 has three bands: 0 stones · 1 dust · 2 lines and light traces.

// ── SETUP ──
W = 4800; H = 800            // master, full sharpness. If it runs slowly: W = 2400; H = 400
await loadScript("https://cdn.jsdelivr.net/gh/arakushi/yaren-hydra@3a4ecdc/what-remains-v7/dist/wr-world.js")
setResolution(W, H)
cv = document.querySelector('canvas')
Object.assign(cv.style, { position: 'fixed', left: 0, top: '50%', width: '100vw', height: (100 / 6) + 'vw', transform: 'translateY(-50%)' })
document.body.style.background = '#000'
REPO = "https://raw.githubusercontent.com/arakushi/yaren-hydra/main/"
WORLD = await WRK.createWorld({ W, H, quality: W >= 4800 ? 1 : 0.6, assetBase: REPO, assetFallback: REPO })
s0.init({ src: WORLD.canvas, dynamic: true })
WRK.defineHydra({ flip: true })

// ── CLOCK + CONTROLS ──
P = WRK.params(0)
T0 = time; FLUSH = true
go = (s) => { T0 = time - s; FLUSH = true }   // go(0) Lonely · go(45) Arrival · go(90) Marks · go(165) Living · go(195) climax · go(220) Dissolution
LOOP = 1                                     // 0 = stop at 4:00
update = () => {
  let t = time - T0
  if (t >= 240) { if (LOOP) go(0); t = LOOP ? 0 : 240 }
  Object.assign(P, WRK.params(t)); P.flush = FLUSH; FLUSH = false
  WORLD.update(P); WORLD.render()
}
f = () => P.flush ? 0 : 1

// ── HYDRA ──
// o1 · lines and light traces, with persistence
src(o1).fadeTo(() => P.traceMem * f(), 0.0035).maxIn(bandAt(s0, 2), 1).out(o1)
// o2 · dust, curling feedback turns grains into silk
src(o2).modulate(noise(1.3, 0.03), 0.0011).fadeTo(() => P.dustMem * f(), 0.003).maxIn(bandAt(s0, 1), 1).out(o2)
// o3 · vertical colour lines rising out of the painted stones (Living)
src(o3).scrollY(() => -1.6 / H).fadeTo(() => (0.9 + 0.04 * P.climax) * f(), 0.004)
  .maxIn(vbleed(s0, () => P.bleed, () => P.thin, () => P.t), 1).out(o3)
// o0 · composite: scanlines, block fragments, RGB split, pulses every 9 s, grade, fade
compose(o1, o2, o3, s0,
  () => P.glitch, () => P.split, () => P.scan, () => P.pulseAmp, () => P.wallDelay, () => P.sweep,
  () => P.sat, () => P.fade, () => P.indep, () => P.climax, () => 0, () => P.t)
  .out(o0)
render(o0)
