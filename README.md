# Himmelsturz

A Three.js survival prototype aboard a fictional 1947 research airship. Explore the resonance hall and its four catwalks, the engine room, the command bridge and the observation lounge. See [milestones and release checks](MILESTONES.md). The upper gantries remain scenery.

## Play

[Play on GitHub Pages](https://jaredham777.github.io/Himmelsturz/)

**Desktop playtests** use Electron by default. With Node 22.12 or newer installed, run `npm ci` and then `npm start`. The game opens in its own window and uses bundled assets. F11 or Alt+Enter toggles fullscreen. Alt+F4 closes the game.

**Windows x64** builds with `npm run package:win`. Close the game before rebuilding. Launch `release/Himmelsturz-win32-x64/Himmelsturz.exe` directly. Keep the entire folder together. Run `npm run test:win` to test the packaged app with a separate profile.

**Browser development** uses `npm run web` at [127.0.0.1:5287](http://127.0.0.1:5287/). The web build needs WebGL 2 and pointer lock. Pushes to master run the gameplay tests and publish the dist directory through GitHub Actions.

## Controls

Click Enter hall. Move with WASD, sprint with Shift and hold Tab for the directory. Hold the right mouse button to aim, click or hold left mouse to fire and press R to reload. Headshots deal double damage. A defeat earns 100 points, or 150 for a headshot. Escape pauses the game. Choosing a camera resets the run.

### Stores

Five illuminated chalk plaques and one mystery box serve the four decks. Use E to buy or equip, F at any plaque to refill the current gun and Q to swap between the starter and the secondary slot. The starter refill costs 100 points. Other refills cost 150. If both slots are empty, F grants an emergency pistol supply. The twelve models are fictional period designs.

| Deck | Stock |
| --- | --- |
| Hall | Dienst 44 behind the starting position, Kurier ahead on the left and the mystery box farther down the right rail |
| Engine room | Donnerpaar |
| Bridge | Luchs |
| Lounge | Wachhund |

The box costs 600 points. Wait for the selection to settle and press E within 12 seconds to claim the prize. Accepting a new secondary replaces the old one. Your starter stays available.

### Mission

1. Power both hall relays with E for 200 points each. This restores health and reserves and doubles damage.
2. Walk forward into a powered door or press E nearby. The moving passage gives a view into the next room. W accelerates, S reverses and A/D move laterally. Decks use separate coordinate systems. Combat pauses in transit.
3. Take the port route to the engine room and use the throttle. Take the starboard route to the bridge and set a course at the helm. Both objectives award 250 points each.
4. Take the port route into the lounge. Finish the current wave and stay for the entire following wave. Leaving early resets transmission. The beacon completes Chapter 1, grants 1,000 points and refills reserves. Endless survival follows a ten-second break. Escape shows the chapter result. The starboard passage returns to the hall.

Open Settings before starting or while paused. Native resolution follows the screen pixel ratio up to 8,294,400 pixels. Select 125% or 150% for supersampling or 75% for performance. The menu reports the actual render dimensions. Turning off flashes freezes the electrical effects.

## Sound

See [audio sources and review](AUDIO.md) for the CC0 recordings and the listening test. Run `node tools/audio-test.js` to produce review/Mix.wav.

## Review cameras

Press 1–9, 0, J, K, L, semicolon, U, I or B to change views and H to hide the overlay. Append `?cam=2` for Gantry or `?review&cam=2` for a fixed animation frame with controls hidden. C toggles a draggable concept comparison on views 1, 2, 9, J and K. Use `?cam=1&compare=1` for a direct link. Camera 7 inspects the port relay. Camera 8 poses all three crew variants in the browser only. Camera 9 looks along the lounge windows and B previews the starting service pistol and 0 previews the Wachhund. N, M, P, T and V inspect the chalk shop, box, passage, storm and aim view. J and K frame the engine room and bridge against art/decks.png at 2:1. L and semicolon inspect the throttle and helm. U and I look back at the lifts. See src/cameras.js. Compare Approach and Gantry at 3:2 with the upper-right and lower-left panels of art/concept.png.

Install Chromium with `npx playwright install chromium`. Run `npm test -- --pair` for just those two views or `npm test` for all 22 PNGs under review/ and a pointer-lock gameplay smoke test.

Run `npm run desktop` for 1920 × 1080 camera captures and an opening gameplay screenshot under review/desktop. It reports the WebGL renderer and antialiasing state and fails on browser shader errors.

## Blender 5.2

Use a separate background process from this directory. Save hand edits separately as these commands regenerate the named files.

- `blender -b --python-exit-code 1 -P tools/coil.py` creates art/Resonanz.blend and public/coil.glb.
- `npm test -- --export` also exports all four rooms to review/ as GLBs.
- `blender -b --python-exit-code 1 -P tools/stage.py` builds art/Hall.blend with grouped geometry and twelve cameras. Append `-- --engine` or `-- --bridge` to rebuild the corresponding art/Engine.blend or art/Bridge.blend with three cameras each. The chamber is generated in src/hall.js. Patina, atmospheric effects, electrical arcs and gameplay are rendered in the browser.

- `npm test -- --lounge --export` captures both lounge views and writes review/Lounge.glb. Run `blender -b --python-exit-code 1 -P tools/stage.py -- --lounge` to regenerate art/Lounge.blend. The lounge geometry is defined in src/lounge.js. The mountains are a generated panorama. The first-person meter renders separately in the browser.

Crew use articulated procedural meshes. Sound is synthesized locally on play.
