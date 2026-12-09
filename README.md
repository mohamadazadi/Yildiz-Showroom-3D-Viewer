# Yildiz Showroom 3D Viewer

Private browser-based 3D architectural view of the modular showroom sofa layout.

## What’s included

- Interactive Three.js room viewer (`viewer/`)
- Room size: **9.00 × 3.20 × 2.80 m**
- Modular grey sofas along walls, corner rules, openable doors
- Orbit / zoom controls + quick camera presets

## Run locally

Open a terminal in this folder and serve the files (any static server works):

```bash
# Python
python -m http.server 8765

# Or Node
npx --yes serve -l 8765
```

Then open: [http://127.0.0.1:8765/viewer/](http://127.0.0.1:8765/viewer/)

Or open `viewer/index.html` directly if your browser allows local Three.js CDN loading.

## Controls

- Drag to orbit, scroll to zoom
- Click a door to open/close
- Panel: Close-up sofa / Room overview / Toggle both doors

## Share with manager

Use the packaged zip (`Yildiz-Showroom-3D-Viewer.zip`) — unzip and open `viewer/index.html` (or run a local server as above). No build step required.

## Notes

Reference photos/videos used during modeling are intentionally **not** in this repo.
