# Himmelsturz

A Three.js survival prototype aboard a fictional 1947 research airship. Play on the central platform, its four adjoining catwalks and the observation lounge. The upper gantries remain scenery.

## Play

Use Node 22, run `npm ci`, then `npm run dev`. Open the local URL in a desktop browser with WebGL 2 and pointer lock. Click Enter hall, move with WASD, look with the mouse, click to send a resonance pulse and press Escape to pause. Choosing a camera resets the run. Use `npm run build` for a production build.

Earn 100 points for each crew member defeated. Follow the direction arrow to either lift relay and press E within 2 metres to spend 200 points. Restore both to refill health and double pulse damage for this run. Press E again at either powered relay to ride to the observation lounge. Use either brass door on the opposite wall to return. Crew follow after a short delay. The wrist meter glows turquoise when the upgrade is active.

## Review cameras

Press 1–9 or 0 to change views and H to hide the overlay. Append `?cam=2` for Gantry or `?review&cam=2` for a fixed animation frame with controls hidden. C toggles a draggable concept comparison on views 1, 2 and 9. Use `?cam=1&compare=1` for a direct link. Camera 7 inspects the port relay. Camera 8 poses all three crew variants in the browser only. Camera 9 looks along the lounge windows and 0 shows the upgraded meter at the starboard lift. See src/cameras.js. Compare Approach and Gantry at 3:2 with the upper-right and lower-left panels of art/concept.png.

Install Chromium with `npx playwright install chromium`. Run `npm test -- --pair` for just those two views or `npm test` for all ten PNGs under review/ and a pointer-lock gameplay smoke test.

## Blender 5.2

Use a separate background process from this directory. Save hand edits separately as these commands regenerate the named files.

- `blender -b --python-exit-code 1 -P tools/coil.py` creates art/Resonanz.blend and public/coil.glb.
- `npm test -- --export` also creates review/Hall.glb from the Three.js scene.
- `blender -b --python-exit-code 1 -P tools/stage.py` builds art/Hall.blend with grouped geometry and eight cameras. The chamber is generated in src/hall.js. Patina, atmospheric effects, electrical arcs and gameplay are rendered in the browser.

- `npm test -- --lounge --export` captures both lounge views and writes review/Lounge.glb. Run `blender -b --python-exit-code 1 -P tools/stage.py -- --lounge` to regenerate art/Lounge.blend. The lounge geometry is defined in src/lounge.js. The mountains are a generated panorama. The first-person meter renders separately in the browser.

Crew use articulated procedural meshes. Sound is synthesized locally on play.
