// WHAT REMAINS · From Space to Place · v7
// Bootstrap, quality modes, master clock, playback controls, seeking, recording and offline export.
//
// QUALITY MODES  (?quality=…)
//   preview       2400 × 400 output, rendered natively                        (default while developing)
//   performance   4800 × 800 output, rendered natively, MSAA on the 3D layer  (default for projection)
//   ultra         4800 × 800 output, everything rendered internally at 9600 × 1600 and downsampled 2:1.
//                 If the GPU cannot hold 9600 × 1600 (texture, renderbuffer, viewport limits), the highest
//                 stable 6:1 internal size is chosen automatically. Meant for offline export.
// Other options
//   ?mode=projection   clean output: no panel, no cursor, stretched to the window, autoplay
//   ?t=95              start at this second          ?loop=0   stop at 4:00
//   ?q=1.4             particle density multiplier  (preview 0.7 · performance 1 · ultra 1.6)
import { createWorld } from './world.js'
import { buildHydra } from './hydra-comp.js'
import { params, DURATION, PHASES } from './timeline.js'

const Q = new URLSearchParams(location.search)
const MODE = Q.get('mode') || 'dev'
const LEGACY = { preview: 'preview', half: 'preview', master: 'performance' }
const QMODE = Q.get('quality') || LEGACY[Q.get('res')] || (MODE === 'projection' ? 'performance' : 'preview')
const OUT_W = QMODE === 'preview' ? 2400 : 4800
const OUT_H = OUT_W / 6
const LOOP = Q.get('loop') ? Q.get('loop') !== '0' : MODE === 'projection'
const TEST = Q.has('test')

// ── GPU check: pick the internal scale ──
function gpuCaps() {
  const c = document.createElement('canvas')
  const gl = c.getContext('webgl2') || c.getContext('webgl')
  if (!gl) return { maxTex: 4096, maxRB: 4096, maxVP: [4096, 4096], name: 'unknown' }
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const caps = {
    maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    maxRB: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    maxVP: gl.getParameter(gl.MAX_VIEWPORT_DIMS),
    name: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'GPU',
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return caps
}
const CAPS = gpuCaps()
function pickScale(want) {
  const lim = Math.min(CAPS.maxTex, CAPS.maxRB, CAPS.maxVP[0], CAPS.maxVP[1])
  for (let s = want; s >= 1; s -= 0.25) {
    const w = OUT_W * s, h = OUT_H * s
    // 3D canvas is w × 3h (three layers), hydra buffers are w × h
    if (w <= lim && 3 * h <= lim && Number.isInteger(w / 3) && Number.isInteger(h)) return s
  }
  return 1
}
const SCALE = QMODE === 'ultra' ? pickScale(+(Q.get('scale') || 2)) : 1
const W = OUT_W * SCALE, H = OUT_H * SCALE                       // internal rendering size
const QUALITY = +(Q.get('q') || ({ preview: 0.7, performance: 1, ultra: 1.6 }[QMODE] || 1))

const hy = document.getElementById('hy')                         // hydra renders here (internal size)
const out = document.getElementById('out')                       // what is shown and exported (output size)
hy.width = W; hy.height = H
out.width = OUT_W; out.height = OUT_H
const show = SCALE > 1 ? out : hy
show.classList.add('shown')
const ctx2d = SCALE > 1 ? out.getContext('2d', { alpha: false }) : null
document.body.classList.add(MODE)
// preserveDrawingBuffer so frames can be exported; hydra (regl) reuses this context
hy.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false, premultipliedAlpha: false })
console.log(`[wr] quality ${QMODE} · internal ${W}×${H} · output ${OUT_W}×${OUT_H} · ${CAPS.name} · max texture ${CAPS.maxTex}`)

// high quality downsample to the output size (at exactly 2× this is a 2 × 2 box average)
function downsample() {
  if (!ctx2d) return
  ctx2d.imageSmoothingEnabled = true
  ctx2d.imageSmoothingQuality = 'high'
  ctx2d.drawImage(hy, 0, 0, OUT_W, OUT_H)
}

// P is read by every Hydra arrow function
const P = window.P = params(0)
let FLIP = Q.has('flip') ? Q.get('flip') === '1' : true          // measured: the bands arrive in reverse order

async function boot() {
  const world = await createWorld({ W, H, quality: QUALITY, scale: SCALE, antialias: SCALE < 1.5,
    assetBase: '../taslar/', assetFallback: 'https://raw.githubusercontent.com/arakushi/yaren-hydra/main/' })
  const hydra = new Hydra({ canvas: hy, width: W, height: H, autoLoop: false, detectAudio: false, makeGlobal: true, precision: 'highp', enableStreamCapture: false })
  s0.init({ src: world.canvas, dynamic: true }, { min: 'linear', mag: 'linear' })
  buildHydra({ P, H: OUT_H, flip: FLIP })

  // ── one frame at time t ──
  function frame(t) {
    Object.assign(P, params(t), window.WR?.override || {})
    P.flush = flushNext; flushNext = false
    P.seams = seams ? 1 : 0
    P.pulse = 0
    world.update(P)
    world.render()
    hydra.synth.time = t
    hydra.tick(0)
    downsample()
  }

  // ── clock ──
  let t = Math.max(0, Math.min(DURATION, +(Q.get('t') || 0)))
  let playing = !TEST
  let flushNext = true
  let last = performance.now()
  let seams = false
  let fpsAvg = 60

  // pre roll: rebuild the feedback buffers so a seek looks like continuous playback
  function seek(to, preroll = 2.5) {
    t = Math.max(0, Math.min(DURATION, to))
    flushNext = true
    const start = Math.max(0, t - preroll), step = 1 / 30
    for (let x = start; x < t - 1e-6; x += step) frame(x)
    frame(t)
    last = performance.now()
  }

  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now
    fpsAvg = fpsAvg * 0.95 + (dt > 0 ? 1 / dt : 60) * 0.05
    if (playing && !exporting) {
      t += dt
      if (t >= DURATION) { if (LOOP) { t = 0; flushNext = true } else { t = DURATION; playing = false } }
    }
    if (!exporting) frame(t)
    ui.update(t, playing, fpsAvg)
    requestAnimationFrame(loop)
  }

  // ── export: deterministic fixed step frames to a folder (Chrome / Edge) ──
  let exporting = false
  async function exportFrames({ fps = 60, from = 0, to = DURATION, type = 'image/png' } = {}) {
    if (!window.showDirectoryPicker) { alert('Frame export needs Chrome or Edge (File System Access API).'); return }
    const dir = await window.showDirectoryPicker({ mode: 'readwrite' })
    exporting = true; playing = false
    document.body.classList.add('exporting')
    const ext = type === 'image/png' ? 'png' : 'jpg'
    const first = Math.round(from * fps), lastF = Math.round(to * fps)
    flushNext = true
    if (from > 0) seek(from)
    try {
      for (let n = first; n < lastF && exporting; n++) {
        const tt = n / fps
        frame(tt)
        const blob = await new Promise((r) => show.toBlob(r, type, 0.97))
        const fh = await dir.getFileHandle(`wr_${String(n).padStart(6, '0')}.${ext}`, { create: true })
        const w = await fh.createWritable(); await w.write(blob); await w.close()
        t = tt
        ui.update(tt, false, 0, `export ${n - first + 1} / ${lastF - first}`)
        if (n % 4 === 0) await new Promise((r) => setTimeout(r, 0))
      }
    } finally {
      exporting = false
      document.body.classList.remove('exporting')
    }
  }

  // ── realtime recording (WebM, for quick documentation) ──
  let rec = null
  function toggleRecord() {
    if (rec) { rec.stop(); return }
    const stream = show.captureStream(60)
    const chunks = []
    rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: Math.round(OUT_W * OUT_H * 60 * 0.2) })
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    rec.onstop = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }))
      a.download = `what-remains-${OUT_W}x${OUT_H}.webm`; a.click(); rec = null
    }
    rec.start(1000)
  }

  const ui = makeUI({
    play: () => { playing = !playing; last = performance.now() },
    restart: () => { seek(0, 0); playing = true },
    seek: (s) => seek(s),
    nudge: (d) => seek(t + d),
    seams: () => { seams = !seams },
    exportFrames, toggleRecord,
    stopExport: () => { exporting = false },
  })

  // test hooks (headless checks and keyframe sheets)
  window.WR = { frame, seek, params, W, H, OUT_W, OUT_H, SCALE, QMODE, caps: CAPS, flip: FLIP, world, setPlaying: (p) => { playing = p } }

  seek(t, t > 0 ? 2.5 : 0)
  if (!TEST) requestAnimationFrame(loop)
  window.WR.ready = true
}

// Decide once which way the source texture is stored: draw a known pattern in band 2 only
// and ask Hydra what it sees at the top of the frame.
function detectFlip(world, hydra) {
  const r = world.renderer, c = world.canvas, h = c.height / 3
  r.setScissorTest(true)
  r.setViewport(0, 0, c.width, c.height); r.setScissor(0, 0, c.width, c.height)
  r.setClearColor(0x000000, 1); r.clear()
  r.setScissor(0, 2 * h, c.width, h); r.setClearColor(0xffffff, 1); r.clear()
  r.setScissorTest(false)
  src(s0).out(o0); render(o0)
  hydra.tick(0)
  const gl = document.getElementById('hy').getContext('webgl')
  const px = new Uint8Array(4)
  gl.readPixels(1, gl.drawingBufferHeight - 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)   // top row of the output
  // unflipped: texture v = 1 is the top of the source canvas, where band 2 lives (white)
  console.log('[wr] source orientation probe', px[0], '→ flip', px[0] < 128)
  return px[0] < 128
}

// ── development panel (never drawn into the canvas, hidden in projection mode and while exporting) ──
function makeUI(api) {
  const panel = document.getElementById('panel')
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`
  panel.innerHTML = `
    <div class="row">
      <button data-a="play">play / pause</button><button data-a="restart">restart</button>
      <span id="clock">00:00.0</span><span id="phase"></span><span id="fps"></span>
    </div>
    <input id="scrub" type="range" min="0" max="${DURATION}" step="0.1" value="0">
    <div class="row">${PHASES.map((p) => `<button data-t="${p.t}">${p.name} ${fmt(p.t).slice(0, 5)}</button>`).join('')}
      <input id="goto" placeholder="mm:ss or s" size="7"><button data-a="goto">go</button></div>
    <div class="row">
      <a href="?quality=preview">preview 2400×400</a> <a href="?quality=performance">performance 4800×800</a>
      <a href="?quality=ultra">ultra 9600×1600 → 4800×800</a> <a href="?mode=projection">projection</a>
      <button data-a="seams">wall seams</button><button data-a="rec">record webm</button>
      <button data-a="export">export frames</button><button data-a="stop">stop export</button>
      <span id="msg"></span>
    </div>
    <div class="keys">space play · ← → 5 s · shift+← → 30 s · 1–6 phases · R restart · S seams · H hide · F fullscreen</div>`
  const $ = (id) => panel.querySelector('#' + id)
  const parse = (v) => v.includes(':') ? v.split(':').reduce((a, b) => a * 60 + +b, 0) : +v
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return
    if (b.dataset.t) return api.seek(+b.dataset.t)
    const a = b.dataset.a
    if (a === 'play') api.play(); if (a === 'restart') api.restart(); if (a === 'seams') api.seams()
    if (a === 'rec') api.toggleRecord(); if (a === 'stop') api.stopExport()
    if (a === 'goto') api.seek(parse($('goto').value))
    if (a === 'export') {
      const fps = +(prompt('Frames per second (offline, every frame is rendered exactly)', '60') || 60)
      const range = (prompt('From, to (seconds)', `0, ${DURATION}`) || `0, ${DURATION}`).split(',').map(Number)
      api.exportFrames({ fps, from: range[0] || 0, to: range[1] || DURATION })
    }
  })
  $('scrub').addEventListener('input', (e) => api.seek(+e.target.value, 1.2))
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return
    if (e.code === 'Space') { e.preventDefault(); api.play() }
    if (e.code === 'ArrowRight') api.nudge(e.shiftKey ? 30 : 5)
    if (e.code === 'ArrowLeft') api.nudge(e.shiftKey ? -30 : -5)
    if (e.key === 'r' || e.key === 'R') api.restart()
    if (e.key === 's' || e.key === 'S') api.seams()
    if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('hide-ui')
    if (e.key === 'f' || e.key === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    const n = +e.key; if (n >= 1 && n <= PHASES.length) api.seek(PHASES[n - 1].t)
  })
  let scrubbing = false
  $('scrub').addEventListener('pointerdown', () => { scrubbing = true })
  addEventListener('pointerup', () => { scrubbing = false })
  return {
    update(t, playing, fps, msg) {
      $('clock').textContent = fmt(t) + (playing ? '' : ' ‖')
      $('phase').textContent = [...PHASES].reverse().find((p) => t >= p.t)?.name || ''
      $('fps').textContent = (fps ? `${fps.toFixed(0)} fps · ` : '') + `${QMODE} · internal ${W}×${H} → ${OUT_W}×${OUT_H} · ${window.HYDRA_BUFFER_TYPE || ''} buffers`
      if (!scrubbing) $('scrub').value = t
      if (msg !== undefined) $('msg').textContent = msg
    },
  }
}

boot().catch((e) => { console.error(e); document.getElementById('panel').textContent = 'Error: ' + e.message; window.WR = { error: String(e) } })
