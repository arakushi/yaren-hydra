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
