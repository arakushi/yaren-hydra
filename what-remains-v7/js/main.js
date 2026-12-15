// WHAT REMAINS · From Space to Place · v7
// Bootstrap, master clock, playback controls, seeking, recording and frame export.
//
// URL options
//   ?res=preview   1200 × 200 (default while developing)
//   ?res=half      2400 × 400
//   ?res=master    4800 × 800 (default with mode=projection)
//   ?w=3000        any width divisible by 3 (height = width / 6)
//   ?mode=projection   clean output: no panel, no cursor, stretched to the window, autoplay
//   ?t=95          start at this second
//   ?loop=0        stop at 4:00 instead of looping (projection loops by default)
//   ?q=0.5         particle quality (default 1 in master, 0.6 in preview)
import * as THREE from 'three'
import { createWorld } from './world.js'
import { buildHydra } from './hydra-comp.js'
import { params, DURATION, PHASES } from './timeline.js'

const Q = new URLSearchParams(location.search)
const MODE = Q.get('mode') || 'dev'
const RES = Q.get('res') || (MODE === 'projection' ? 'master' : 'preview')
let W = { preview: 1200, half: 2400, master: 4800 }[RES] || 1200
if (Q.get('w')) W = Math.max(300, Math.round(+Q.get('w') / 3) * 3)
const H = Math.round(W / 6)
const QUALITY = +(Q.get('q') || (W >= 4800 ? 1 : W >= 2400 ? 0.8 : 0.6))
const LOOP = Q.get('loop') ? Q.get('loop') !== '0' : MODE === 'projection'
const TEST = Q.has('test')

const out = document.getElementById('out')
out.width = W; out.height = H
document.body.classList.add(MODE)
// one context with preserveDrawingBuffer so frames can be exported; hydra (regl) reuses it
out.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false, premultipliedAlpha: false })

// P is read by every Hydra arrow function
const P = window.P = params(0)
let FLIP = Q.has('flip') ? Q.get('flip') === '1' : null

async function boot() {
  const world = await createWorld({ W, H, quality: QUALITY, assetBase: '../taslar/', assetFallback: 'https://raw.githubusercontent.com/arakushi/yaren-hydra/main/' })
  const hydra = new Hydra({ canvas: out, width: W, height: H, autoLoop: false, detectAudio: false, makeGlobal: true, precision: 'highp', enableStreamCapture: false })
  s0.init({ src: world.canvas, dynamic: true })
  if (FLIP === null) FLIP = true   // measured: bands arrive in reverse order
  buildHydra({ P, H, flip: FLIP })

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
        const blob = await new Promise((r) => out.toBlob(r, type, 0.95))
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
    const stream = out.captureStream(60)
    const chunks = []
    rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: Math.round(W * H * 60 * 0.15) })
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    rec.onstop = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }))
      a.download = `what-remains-${W}x${H}.webm`; a.click(); rec = null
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
  window.WR = { frame, seek, params, W, H, flip: FLIP, world, setPlaying: (p) => { playing = p } }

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
  const gl = document.getElementById('out').getContext('webgl')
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
      <a href="?res=preview">preview 1200×200</a> <a href="?res=half">2400×400</a> <a href="?res=master">master 4800×800</a>
      <a href="?mode=projection">projection</a>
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
      const fps = +(prompt('Frames per second', '60') || 60)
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
      $('fps').textContent = fps ? `${fps.toFixed(0)} fps · ${W}×${H}` : ''
      if (!scrubbing) $('scrub').value = t
      if (msg !== undefined) $('msg').textContent = msg
    },
  }
}

boot().catch((e) => { console.error(e); document.getElementById('panel').textContent = 'Error: ' + e.message; window.WR = { error: String(e) } })
