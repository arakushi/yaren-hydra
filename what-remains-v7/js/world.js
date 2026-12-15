// FINAL PANORAMIC OUTPUT (3D side)
// The room is a U: three walls, each 1600 × 800 in the master. Three cameras stand at the viewer's
// position, turned −90°, 0°, +90°, each with a 90° horizontal field of view. Their images meet
// exactly at the wall corners, so a stone travelling around the viewer crosses from wall to wall
// as one continuous space.
//
// Hydra gets everything through ONE canvas, split into three horizontal bands (same width as the
// output, three times its height):
//   band 0 (bottom)  stones, with alpha
//   band 1           dust and released particles (additive, on black)
//   band 2 (top)     architectural lines and light traces (additive, on black)
import * as THREE from 'three'
import { createLines } from './lines.js'
import { createDust } from './dust.js'
import { createStones, loadStoneImages } from './stones.js'

export async function createWorld({ W, H, quality, assetBase, assetFallback, scale = 1, antialias = true }) {
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H * 3
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(1)
  renderer.setSize(W, H * 3, false)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.autoClear = false
  renderer.sortObjects = true

  const vfov = 2 * Math.atan(Math.tan(Math.PI / 4) / (W / 3 / H)) * 180 / Math.PI
  const rig = new THREE.Object3D()
  const cams = [Math.PI / 2, 0, -Math.PI / 2].map((yaw) => {   // left wall, centre wall, right wall
    const c = new THREE.PerspectiveCamera(vfov, (W / 3) / H, 0.05, 200)
    c.rotation.y = yaw
    rig.add(c)
    return c
  })

  const images = await loadStoneImages(assetBase, assetFallback)
  const stones = await createStones({ images, quality })
  const lines = createLines()
  const dust = createDust({ count: Math.round(70000 * quality), sources: 46, steps: quality < 0.7 ? 24 : quality < 1.2 ? 32 : 40 })

  const scenes = [new THREE.Scene(), new THREE.Scene(), new THREE.Scene()]
  scenes[0].add(stones.group)
  scenes[1].add(dust.object, stones.release)
  scenes[2].add(lines.object, stones.trails)
  // the camera rig stays outside the scenes; its matrices are updated by hand every frame

  const px = H / 800                                // particle size follows output resolution
  const lineGain = scale > 1 ? 1 + 0.75 * (scale - 1) : 1   // supersampled 1px lines are thinner, keep their presence

  function update(P) {
    rig.rotation.y = P.yaw
    rig.updateMatrixWorld(true)
    stones.update(P, px)
    lines.update(P, lineGain)
    dust.update(P, px)
  }

  function render() {
    const gl = renderer.getContext()
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, W, H * 3)
    gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.depthMask(true)
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    renderer.resetState()
    renderer.setScissorTest(true)
    const w = W / 3
    for (let b = 0; b < 3; b++) {
      renderer.setViewport(0, b * H, W, H); renderer.setScissor(0, b * H, W, H)
      renderer.setClearColor(0x000000, b === 0 ? 0 : 1)
      renderer.clear(true, true, true)
      for (let k = 0; k < 3; k++) {
        renderer.setViewport(k * w, b * H, w, H); renderer.setScissor(k * w, b * H, w, H)
        renderer.clearDepth()
        renderer.render(scenes[b], cams[k])
      }
    }
    renderer.setScissorTest(false)
  }

  return { canvas, renderer, update, render, info: () => renderer.info }
}
