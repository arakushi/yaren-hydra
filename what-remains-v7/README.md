# What Remains · v7

4 minutes, 4800 × 800, three walls in a U. Hydra composites a Three.js 3D render.

## Run
1. Double click `start.bat`. It serves the `yaren-hydra` folder and opens the preview.
2. Master: `http://localhost:8080/what-remains-v7/?res=master`
3. Projection (no panel, autoplay, loop): `?mode=projection`

## Keys (dev mode)
space play/pause · ← → 5 s · shift+← → 30 s · 1–6 phases · R restart · S wall seams · H hide panel · F fullscreen

## Files
- `js/timeline.js` master timeline, every parameter as a function of t
- `js/stones.js` taslar PNGs turned into 3D relief meshes, motion, colour, posters, trails, dissolution
- `js/lines.js` architectural lines (Gleisdreieck track triangle)
- `js/dust.js` + `js/flowfield.js` dust carried by a curl flow field
- `js/world.js` three wall cameras, three bands to Hydra
- `js/hydra-comp.js` feedback, vertical colour lines, RGB split, scanlines, pulses, composite
- `js/main.js` clock, seek, controls, frame export, webm recording

## Export
"export frames" in the panel writes a PNG sequence (Chrome/Edge). Then:
`ffmpeg -framerate 60 -i wr_%06d.png -c:v libx264 -crf 14 -pix_fmt yuv420p what-remains.mp4`

## Quality modes (local app)
- `?quality=preview` 2400 × 400
- `?quality=performance` 4800 × 800 native, MSAA on the 3D layer
- `?quality=ultra` 9600 × 1600 internal, downsampled to 4800 × 800. The GPU limits are checked first; if 9600 × 1600 does not fit, the largest 6:1 size that fits is used. Hydra feedback runs in half float buffers where supported. The panel shows the size it actually chose.

## Final export (offline, every frame exact)
1. Open `?quality=ultra` in Chrome or Edge, press "export frames", choose a folder, 60 fps, 0 to 240.
   That writes 14,400 lossless PNG frames (`wr_000000.png` …). It is slower than real time; expect a few hours.
2. Encode:
   - Master, lossless quality for the media server: `ffmpeg -framerate 60 -i wr_%06d.png -c:v prores_ks -profile:v 4 -pix_fmt yuva444p10le what-remains-4800x800.mov`
   - Playback file: `ffmpeg -framerate 60 -i wr_%06d.png -c:v libx265 -crf 12 -preset slow -pix_fmt yuv420p10le -tag:v hvc1 what-remains-4800x800.mp4`
   - Split per wall: add `-vf crop=1600:800:0:0` (left), `crop=1600:800:1600:0` (centre), `crop=1600:800:3200:0` (right).

Note: the source stone photos in taslar are 44 to 316 px wide. They are used at full resolution (no downscaling), but they cannot hold more detail than they have. For sharper stones on the wall, larger source photos of the same fragments would help most.
