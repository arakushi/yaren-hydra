// ═════════════ WHAT REMAINS · v7.2 · Hydra editor + recording (the version used for the final video) ═════════════
// Paste everything into hydra.ojack.xyz, Ctrl+Shift+Enter. When the image is there, click the red button
// (bottom right): the 4:00 story starts at 0:00 and downloads as WR-FINAL-v72-….webm at the end.

// ── LOAD v7.2 (exact editor file, pinned) ──
V72 = await (await fetch("https://cdn.jsdelivr.net/gh/arakushi/yaren-hydra@8dce7f7/what-remains-v7/hydra-editor.js")).text()
await (0, eval)("(async () => {\n" + V72 + "\n})()")

// ── RECORDER ── a button on screen (not in the video). Click: record 4:00 from 0:00. At the end: download.
REC_SEC = 240
REC_FPS = 30
REC_MBPS = 25
REC = { mr: null, chunks: [], bytes: 0, url: null, name: '', tick: null, t0: 0 }
if (document.getElementById('recbtn')) document.getElementById('recbtn').remove()
recBtn = document.createElement('button')
recBtn.id = 'recbtn'
recBtn.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:12px 18px;font:bold 15px monospace;color:#fff;background:#c0392b;border:0;border-radius:6px;cursor:pointer'
recBtn.textContent = 'REC 4:00'
document.body.appendChild(recBtn)

recSave = function () {
  var a = document.createElement('a')
  a.href = REC.url
  a.download = REC.name
  document.body.appendChild(a)
  a.click()
  a.remove()
}

recStop = function () {
  clearInterval(REC.tick)
  REC.mr = null
  LOOP = 1
  if (!REC.bytes) { recBtn.textContent = 'no data - click to try again'; return }
  REC.url = URL.createObjectURL(new Blob(REC.chunks, { type: 'video/webm' }))
  var d = new Date()
  var stamp = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + '_' + d.getHours() + 'h' + d.getMinutes()
  REC.name = 'WR-FINAL-v72-' + W + 'x' + H + '_' + stamp + '.webm'
  recBtn.style.background = '#27ae60'
  recBtn.textContent = 'DOWNLOAD ' + Math.round(REC.bytes / 1e6) + ' MB'
  recSave()
}

recStart = function () {
  var c = document.querySelector('canvas')
  var types = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm']
  var type = types.filter(function (t) { return MediaRecorder.isTypeSupported(t) })[0]
  REC.chunks = []
  REC.bytes = 0
  REC.mr = new MediaRecorder(c.captureStream(REC_FPS), { mimeType: type, videoBitsPerSecond: REC_MBPS * 1e6 })
  REC.mr.ondataavailable = function (e) { if (e.data && e.data.size) { REC.chunks.push(e.data); REC.bytes += e.data.size } }
  REC.mr.onstop = recStop
  LOOP = 0
  go(0)
  REC.t0 = performance.now()
  REC.mr.start(1000)
  REC.tick = setInterval(function () {
    var s = (performance.now() - REC.t0) / 1000
    recBtn.textContent = 'REC ' + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + ' / 4:00  ' + Math.round(REC.bytes / 1e6) + ' MB'
    if (s >= REC_SEC && REC.mr && REC.mr.state !== 'inactive') REC.mr.stop()
  }, 500)
}

recBtn.onclick = function () {
  if (REC.url) { recSave(); return }          // finished: click = download again
  if (REC.mr) { REC.mr.stop(); return }       // recording: click = stop early
  recStart()
}
