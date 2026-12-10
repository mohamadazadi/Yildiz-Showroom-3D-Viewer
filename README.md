# Yildiz Showroom 3D Viewer

Browser-based 3D architectural view of the modular showroom sofa layout.

## Open on phone / anywhere (no PC server)

**GitHub Pages:** [https://mohamadazadi.github.io/Yildiz-Showroom-3D-Viewer/](https://mohamadazadi.github.io/Yildiz-Showroom-3D-Viewer/)

Direct scene: [viewer/Yildiz-Showroom-3D.html](https://mohamadazadi.github.io/Yildiz-Showroom-3D-Viewer/viewer/Yildiz-Showroom-3D.html)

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

Then open: [http://127.0.0.1:8765/viewer/Yildiz-Showroom-3D.html](http://127.0.0.1:8765/viewer/Yildiz-Showroom-3D.html)

Do not open the HTML file by double-click (Chrome blocks modules on `file://`).

## Controls

- Drag to orbit, scroll to zoom
- Click a door to open/close
- Panel: Close-up sofa / Room overview / Toggle both doors

## Share with manager

Use **`Yildiz-Showroom-3D-Viewer.zip`** (also in `release/`) — unzip, then double-click **`Open-Showroom-3D-Viewer.bat`**. No install required.

Includes: modular sofas, inward-opening doors, clickable fabric colors on the table, optional size labels.

### Open on a phone

1. Start **`Open-Showroom-3D-Viewer.bat`** on the PC and keep that window open.
2. Phone and PC must be on the **same Wi‑Fi**.
3. In the black window, copy the **Phone** link (LAN IP, not `127.0.0.1`).
4. Open that link in the phone browser.

If it fails, run the `.bat` as Administrator once and allow Windows Firewall.

## Notes

Reference photos/videos used during modeling are intentionally **not** in the share zip.
