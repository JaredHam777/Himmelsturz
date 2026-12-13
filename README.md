# Himmelsturz

A Three.js survival prototype aboard a fictional 1947 research airship. The central platform and four adjoining catwalks are playable. Upper gantries and lower decks are scenery.

## Play

Use Node 22, run `npm ci`, then `npm run dev`. Open the local URL in a desktop browser with WebGL 2 and pointer lock. Click Enter hall, move with WASD, look with the mouse, click to send a resonance pulse and press Escape to pause. Choosing a camera resets the run. Use `npm run build` for a production build.

## Review cameras

Press 1–6 to change views and H to hide the overlay. Append `?cam=2` for Gantry or `?review&cam=2` for a fixed animation frame with controls hidden. See src/cameras.js. Compare Approach and Gantry at 3:2 with the upper-right and lower-left panels of art/concept.png.

Install Chromium with `npx playwright install chromium`. Run `npm test -- --pair` for just those two views or `npm test` for all six PNGs under review/ and a pointer-lock gameplay smoke test.

## Blender 5.2

Use a separate background process from this directory. Save hand edits separately as these commands regenerate the named files.

- `blender -b --python-exit-code 1 -P tools/coil.py` creates art/Resonanz.blend and public/coil.glb.
- `npm test -- --export` also creates review/Hall.glb from the Three.js scene.
- `blender -b --python-exit-code 1 -P tools/stage.py` builds art/Hall.blend with grouped geometry and six cameras. The chamber is generated in src/hall.js. Patina, atmospheric effects, electrical arcs and gameplay are rendered in the browser.

Crew use articulated procedural meshes. Sound is synthesized locally on play.
