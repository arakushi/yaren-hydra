// Canvas recorder for the Hydra editor.
// rec()            records the whole piece from 0:00 and downloads it at the end
// rec({ mbps: 25, fps: 60 })   stopRec() ends early   saveRec() downloads again if the browser blocked it
(function () {
  var TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1.640034', 'video/mp4']
  var st = document.createElement('div')            // status line: DOM only, never part of the recording
  st.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9999;font:12px monospace;color:#f66;background:rgba(0,0,0,.7);padding:4px 8px;display:none'
  document.body.appendChild(st)
  var say = function (t) { st.style.display = 'block'; st.textContent = t; console.log('[rec] ' + t) }
  var R = null

  function start(o, ti) {
    var c = document.querySelector('canvas')
    var type = null
    for (; ti < TYPES.length; ti++) if (MediaRecorder.isTypeSupported(TYPES[ti])) { type = TYPES[ti]; break }
    if (!type) { say('no video format works in this browser'); return }
    var mr
    try { mr = new MediaRecorder(c.captureStream(o.fps), { mimeType: type, videoBitsPerSecond: o.mbps * 1e6 }) }
    catch (e) { say(type + ' failed, trying the next format'); return start(o, ti + 1) }
    R = { mr: mr, chunks: [], bytes: 0, type: type, ti: ti, o: o, t0: performance.now(), c: c }
    mr.ondataavailable = function (e) { if (e.data && e.data.size) { R.chunks.push(e.data); R.bytes += e.data.size } }
    mr.onerror = function (e) { say('encoder error (' + type + '): ' + (e.error && e.error.message)) }
    mr.onstop = finish
    window.GRAIN = 0                                   // no per-frame grain: same look, far smaller file
    if (typeof window.PH !== 'undefined') window.PH = 0
    if (window.go) window.go(0)
    mr.start(1000)
    say('recording ' + type + ' · ' + o.mbps + ' Mbps · ' + o.fps + ' fps')
    // check that the encoder really produces data, otherwise switch format
    setTimeout(function () {
      if (R && R.mr === mr && R.bytes === 0) {
        R.retry = true; mr.stop()
        say(type + ' produced no data at ' + c.width + 'px, trying the next format')
        setTimeout(function () { start(o, ti + 1) }, 300)
      }
    }, 4000)
    R.tick = setInterval(function () {
      if (!R || R.mr !== mr) return
      var s = (performance.now() - R.t0) / 1000
      st.textContent = 'REC ' + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + ' / ' + Math.floor(o.seconds / 60) + ':' + String(o.seconds % 60).padStart(2, '0') + ' · ' + (R.bytes / 1e6).toFixed(0) + ' MB · ' + type.split(';')[0]
      if (s >= o.seconds + 0.3 && mr.state !== 'inactive') mr.stop()
    }, 500)
  }

  function finish() {
    var r = R; if (!r) return
    clearInterval(r.tick)
    if (r.retry) return
    R = null; window.GRAIN = 1
    if (!r.bytes) { say('recording failed: the encoder gave no data. Try rec({ fps: 30 })'); return }
    var blob = new Blob(r.chunks, { type: r.type.split(';')[0] })
    window.__recUrl = URL.createObjectURL(blob)
    window.__recName = 'what-remains-' + r.c.width + 'x' + r.c.height + '.' + (r.type.indexOf('mp4') >= 0 ? 'mp4' : 'webm')
    window.saveRec()
    say('saved ' + window.__recName + ' · ' + (blob.size / 1e6).toFixed(0) + ' MB · if nothing downloaded, run saveRec()')
  }

  window.rec = function (o) {
    if (R) { say('already recording'); return }
    o = o || {}
    start({ fps: o.fps || 60, mbps: o.mbps || 25, seconds: o.seconds || window.LOOP || 240 }, 0)
  }
  window.stopRec = function () { if (R) R.mr.stop() }
  window.saveRec = function () {
    if (!window.__recUrl) { say('nothing recorded yet'); return }
    var a = document.createElement('a'); a.href = window.__recUrl; a.download = window.__recName
    document.body.appendChild(a); a.click(); a.remove()
  }
})()
