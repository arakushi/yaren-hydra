// WHAT REMAINS · v7.2 · recording version
// Run everything (Ctrl+Shift+Enter). Wait until the stones appear, then type rec() and press Ctrl+Enter.
// The piece restarts at 0:00, records exactly 4:00 straight from the canvas (no editor text, no browser UI)
// and downloads the video by itself at the end.
W = 4800; H = 800
REC_MBPS = 40      // video bitrate. 40 ≈ 1.2 GB for 4 min · 25 ≈ 750 MB · 60 ≈ 1.8 GB
REC_FPS = 60       // 30 halves the work for the encoder if the recording stutters
GRAIN = 0          // film grain off: per pixel noise that changes every frame is the most expensive thing to compress

await loadScript("https://cdn.jsdelivr.net/gh/arakushi/yaren-hydra@__SHA__/what-remains-v7/dist/wr-world-rec.js")
setResolution(W, H)
cv = document.querySelector('canvas')
Object.assign(cv.style, { position: 'fixed', left: 0, top: '50%', width: '100vw', height: (100 / 6) + 'vw', transform: 'translateY(-50%)' })
document.body.style.background = '#000'
REPO = "https://raw.githubusercontent.com/arakushi/yaren-hydra/main/"
WORLD = await WRK.createWorld({ W, H, quality: 1, assetBase: REPO, assetFallback: REPO })
s0.init({ src: WORLD.canvas, dynamic: true })
WRK.defineHydra({ flip: true })

P = WRK.params(0)
T0 = time; FLUSH = true
go = (s) => { T0 = time - s; FLUSH = true }   // go(0) go(45) go(90) go(165) go(195) go(220)
LOOP = 1
update = () => {
  let t = time - T0
  if (t >= 240) { if (LOOP) go(0); t = LOOP ? 0 : 240 }
  Object.assign(P, WRK.params(t)); P.flush = FLUSH; FLUSH = false
  WORLD.update(P); WORLD.render()
}
f = () => P.flush ? 0 : 1

src(o1).fadeTo(() => P.traceMem * f(), 0.0035).maxIn(bandAt(s0, 2), 1).out(o1)
src(o2).modulate(noise(1.3, 0.03), 0.0011).fadeTo(() => P.dustMem * f(), 0.003).maxIn(bandAt(s0, 1), 1).out(o2)
src(o3).scrollY(() => -1.6 / H).fadeTo(() => (0.9 + 0.04 * P.climax) * f(), 0.004)
  .maxIn(vbleed(s0, () => P.bleed, () => P.thin, () => P.t), 1).out(o3)
compose(o1, o2, o3, s0,
  () => P.glitch, () => P.split, () => P.scan, () => P.pulseAmp, () => P.wallDelay, () => P.sweep,
  () => P.sat, () => P.fade, () => P.indep, () => P.climax, () => 0, () => P.t, () => GRAIN)
  .out(o0)
render(o0)

// ── RECORDER ──
rec = () => {
  if (window.REC) return console.log('already recording')
  const types = ['video/mp4;codecs=avc1.640034', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
  const type = types.find((x) => MediaRecorder.isTypeSupported(x))
  const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm'
  const mr = new MediaRecorder(cv.captureStream(REC_FPS), { mimeType: type, videoBitsPerSecond: REC_MBPS * 1e6 })
  const chunks = []
  mr.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  mr.onstop = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(chunks, { type: type.split(';')[0] }))
    a.download = `what-remains-${W}x${H}-${REC_FPS}fps.${ext}`
    a.click(); window.REC = null; LOOP = 1
    console.log('recording saved')
  }
  LOOP = 0; go(0)
  mr.start(1000)
  window.REC = mr
  setTimeout(() => mr.state !== 'inactive' && mr.stop(), 240500)
  console.log('recording', type, REC_MBPS + ' Mbps')
}
stopRec = () => window.REC && window.REC.stop()
