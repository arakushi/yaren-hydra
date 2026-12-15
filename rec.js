// Canvas recorder for the Hydra editor.
// rec()  records the whole piece from 0:00 and downloads it at the end
// rec({ mbps: 25, fps: 60 })  |  stopRec() ends early  |  saveRec() downloads again
(function () {
  var st = document.createElement('div')   // status line on screen only, not in the video
  st.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9999;font:12px monospace;color:#f66;background:rgba(0,0,0,.7);padding:4px 8px;display:none'
  document.body.appendChild(st)
  var say = function (t) { st.style.display = 'block'; st.textContent = t; console.log('[rec] ' + t) }
  var mr = null, chunks = [], bytes = 0, t0 = 0, tick = null, type = '', cv = null

  window.rec = function (o) {
    if (mr) { say('already recording'); return }
    o = o || {}
    var fps = o.fps || 60, mbps = o.mbps || 25, sec = o.seconds || window.LOOP || 240
    cv = document.querySelector('canvas')
    type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
      .find(function (t) { return MediaRecorder.isTypeSupported(t) })
    chunks = []; bytes = 0
    mr = new MediaRecorder(cv.captureStream(fps), { mimeType: type, videoBitsPerSecond: mbps * 1e6 })
    mr.ondataavailable = function (e) { if (e.data && e.data.size) { chunks.push(e.data); bytes += e.data.size } }
    mr.onerror = function (e) { say('encoder error: ' + (e.error ? e.error.message : 'unknown')) }
    mr.onstop = function () {
      clearInterval(tick)
      mr = null; window.GRAIN = 1
      if (!bytes) { say('no data was recorded. Try rec({ fps: 30 })'); return }
      window.__recUrl = URL.createObjectURL(new Blob(chunks, { type: type.split(';')[0] }))
      window.__recName = 'what-remains-' + cv.width + 'x' + cv.height + (type.indexOf('mp4') >= 0 ? '.mp4' : '.webm')
      window.saveRec()
      say('done | ' + (bytes / 1e6).toFixed(0) + ' MB | if nothing downloaded, type saveRec()')
    }
    window.GRAIN = 0                                    // no per-frame grain: smaller file
    if (typeof window.PH !== 'undefined') window.PH = 0
    if (window.go) window.go(0)
    mr.start(1000)
    t0 = performance.now()
    tick = setInterval(function () {
      var s = (performance.now() - t0) / 1000
      say('REC ' + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + ' | ' + (bytes / 1e6).toFixed(0) + ' MB | ' + type.split(';')[0])
      if (s >= sec + 0.3 && mr && mr.state !== 'inactive') mr.stop()
    }, 500)
  }
  window.stopRec = function () { if (mr && mr.state !== 'inactive') mr.stop() }
  window.saveRec = function () {
    if (!window.__recUrl) { say('nothing recorded yet'); return }
    var a = document.createElement('a'); a.href = window.__recUrl; a.download = window.__recName
    document.body.appendChild(a); a.click(); a.remove()
  }
})()
