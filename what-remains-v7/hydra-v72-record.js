W = 4800; H = 800; GRAIN = 1
await loadScript("https://cdn.jsdelivr.net/gh/arakushi/yaren-hydra@2cce53b/what-remains-v7/dist/wr-world-rec.js")
await loadScript("https://cdn.jsdelivr.net/gh/arakushi/yaren-hydra@bc64b5d/rec.js")
setResolution(W, H)
cv = document.querySelector('canvas')
Object.assign(cv.style, { position: 'fixed', left: 0, top: '50%', width: '100vw', height: (100 / 6) + 'vw', transform: 'translateY(-50%)' })
REPO = "https://raw.githubusercontent.com/arakushi/yaren-hydra/main/"
WORLD = await WRK.createWorld({ W, H, quality: 1, assetBase: REPO, assetFallback: REPO })
s0.init({ src: WORLD.canvas, dynamic: true })
WRK.defineHydra({ flip: true })
P = WRK.params(0)
T0 = time; FLUSH = true; LOOP = 1
go = (s) => { T0 = time - s; FLUSH = true }
update = () => { let t = time - T0; if (t >= 240) { if (LOOP) go(0); t = LOOP ? 0 : 240 }; Object.assign(P, WRK.params(t)); P.flush = FLUSH; FLUSH = false; WORLD.update(P); WORLD.render() }
f = () => P.flush ? 0 : 1
src(o1).fadeTo(() => P.traceMem * f(), 0.0035).maxIn(bandAt(s0, 2), 1).out(o1)
src(o2).modulate(noise(1.3, 0.03), 0.0011).fadeTo(() => P.dustMem * f(), 0.003).maxIn(bandAt(s0, 1), 1).out(o2)
src(o3).scrollY(() => -1.6 / H).fadeTo(() => (0.9 + 0.04 * P.climax) * f(), 0.004).maxIn(vbleed(s0, () => P.bleed, () => P.thin, () => P.t), 1).out(o3)
compose(o1, o2, o3, s0, () => P.glitch, () => P.split, () => P.scan, () => P.pulseAmp, () => P.wallDelay, () => P.sweep, () => P.sat, () => P.fade, () => P.indep, () => P.climax, () => 0, () => P.t, () => GRAIN).out(o0)
render(o0)
