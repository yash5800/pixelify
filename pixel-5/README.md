# Pixel 5 — Reply.Bot landing page recreation

Exact frame-by-frame recreation of the reference landing page video (`cf408ebf3df79cdca1521414de595590.mp4`) using the supplied 3D model (`model(1).glb`, vendored as `assets/robot.glb`).

## Run

```bash
cd pixel-5
python3 serve.py 8765
# open http://127.0.0.1:8765/
```

Also available from the Pixelify Next.js app at `/pixel-5` (redirects to `/pixel-5/index.html`).

## What is reproduced

- **Composition (1800 × 1350 stage, scaled to fit any viewport):** mint radial spotlight over charcoal `#212121`, presentation chrome (`CASE UI/UX`, `KRIS ANFALOVA ♥`), rounded `#EFEFF3` card with exact element coordinates, white pill navbar, `#D43D9E` Sign Up and CTA buttons, right-hand stats, and the `#FDFDFD` ticker band.
- **Typography:** Inter Tight at matched weights, sizes, and negative tracking; giant headline lines `FRIENDLY / CUSTOMER / SUPPORT / ASSISTANT`.
- **Entrance animation:** character-by-character blur + dark-green-to-black reveal at 83 ms per character, staggered per line; robot pop-in scale `0.55 → 1` with ease-out cubic; copy, ticker, stats, and CTA staggered fade-ins; brief `14-day free trial` flash.
- **Continuous motion:** seamless ticker marquee (`BUSINESSES 18,732 // TICKETS RESOLVED $3,256,789 // BOTS RUNNING 1,247 // ACTIVE USERS 18,732 //`), two-harmonic 5.1 s robot sway/bob derived from the reference antenna tracking, and 0.25 s eye blinks every 5.167 s with squint lines and hidden smile.
- **3D model:** original Draco-compressed GLB rendered with Three.js `GLTFLoader` + local `DRACOLoader`, custom studio PMREM environment, calibrated white/mint/magenta lighting, and a model-attached blink overlay.

## Frame inspection

`?t=2.5&pause` freezes the page at a given animation second (CSS animations are seeked via the Web Animations API) for visual comparison with the reference frames.

## Files

- `index.html`, `styles.css`, `main.js` — page, styles, animation and Three.js scene
- `assets/robot.glb` — supplied GLB model
- `vendor/`, `utils/` — vendored Three.js r185 modules and Draco decoder (no npm install required)
- `serve.py` — threaded static server (also serves the `/delay.png` test endpoint used for headless frame capture)
