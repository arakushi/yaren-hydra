// Canvas recorder for the Hydra editor. After loading: rec() records the whole piece from 0:00 and downloads it.
// rec({ mbps: 25, fps: 60 })  ·  stopRec() ends early
window.rec = function (o) {
  o = o || {}
  if (window.__mr) { console.log('[rec] already recording'); return }
  var fps = o.fps || 60, mbps = o.mbps || 25, sec = o.seconds || window.LOOP || 240
  var c = document.querySelector('canvas')
  var types = ['video/webm;codecs=vp9', 'video/mp4;codecs=avc1.640034', 'video/webm;codecs=vp8', 'video/webm']
  var type = types.find(function (t) { return MediaRecorder.isTypeSupported(t) })
  var mr = new MediaRecorder(c.captureStream(fps), { mimeType: type, videoBitsPerSecond: mbps * 1e6 })
  var chunks = []
  mr.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data) }
  mr.onstop = function () {
    var a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(chunks, { type: type.split(';')[0] }))
    a.download = 'what-remains-' + c.width + 'x' + c.height + '.' + (type.indexOf('mp4') > 0 ? 'mp4' : 'webm')
    document.body.appendChild(a); a.click(); a.remove()
    window.__mr = null; window.GRAIN = 1
    console.log('[rec] saved')
  }
  window.GRAIN = 0                      // no per-frame grain: same look, far smaller file
  if (typeof window.PH !== 'undefined') window.PH = 0
  if (window.go) window.go(0)
  mr.start(1000)
  window.__mr = mr
  setTimeout(function () { if (mr.state !== 'inactive') mr.stop() }, sec * 1000 + 300)
  console.log('[rec] recording', type, mbps + ' Mbps', fps + ' fps', sec + ' s')
}
window.stopRec = function () { if (window.__mr) window.__mr.stop() }
