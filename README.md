# Himmelsturz

## Unreal Engine 5.9 for Windows

Start development with the [Unreal skills and routing guide](unreal/README.md#unreal-development-skills). Use **Himmelsturz** on the desktop to play the packaged build.

The native rewrite starts in the mountain hangar. Open [Play.cmd](unreal/Play.cmd) to play or [Editor.cmd](unreal/Editor.cmd) to edit the ship. See the [Unreal setup and controls](unreal/README.md) for the first build, asset pipeline and editor connection. The Windows preview has its own project and leaves existing player saves and shortcuts intact.

## Original browser and Electron game

**Version 0.11.1** is a single-player Three.js survival prototype aboard a fictional 1947 research airship. Fight across three levels, set a course and transmit a distress signal. You can walk back through every door you open. The undead can follow you. The exposed roof and lower machinery galleries are playable. Docking is planned. See [milestones and release checks](MILESTONES.md).

## Play

[Play on GitHub Pages](https://jaredham777.github.io/Himmelsturz/)

**Desktop playtests** use Electron by default. With Node 22.12 or newer installed, run `npm ci` and then `npm start`. The game opens in its own window and uses bundled assets. F11 or Alt+Enter toggles fullscreen. Alt+F4 closes the game.

**Windows x64** builds with `npm run package:win`. Close the game before rebuilding. Launch `release/Himmelsturz-win32-x64/Himmelsturz.exe` directly. Keep the entire folder together. Run `npm run test:win` to test the packaged app with a separate profile.

**Browser development** uses `npm run web` at [127.0.0.1:5287](http://127.0.0.1:5287/). The web build needs WebGL 2 and pointer lock. Pushes to master run the gameplay tests and publish the dist directory through GitHub Actions.

## Controls

Select **Enter hall** to start. An amber arc points toward a nearby opening hatch. When a crew member draws back to strike, a red double chevron marks the direction. Step out of reach, interrupt the attack or time a jump to clear it. The marker turns with you, so one below the crosshair means danger behind you. Follow the objective arrow and look toward a nearby door, fixture or chalk outline to see its prompt.

| Input | Action |
| --- | --- |
| WASD, mouse | Move and look |
| Shift, Space | Sprint and jump |
| Left mouse, right mouse | Click or hold to fire, hold to aim |
| F | Melee |
| R | Reload early. An empty slot reloads automatically if it has reserves. |
| Mouse wheel or Q | Swap between the starter and secondary slots |
| E | Open a door, operate a station, buy equipment or claim a prize |
| G | Refill the selected slot at a chalk outline |
| Hold Tab | Compare door costs, available points, rewards and open routes while play continues |
| Escape | Pause. Choose Resume to continue. Choosing a camera resets the run. |

A defeat earns 100 points. Headshots deal double damage and earn 150 points on a defeat. After a fatal hit the camera falls to the deck. Choose **Try again** after the short debrief to begin a fresh run.

### Three decks

[Open the deck plans and cross-section](art/three-decks.svg). Hold Tab for your current level and location. At either end, climb the two 16-step flights on the port side (G) to the upper gallery or take the starboard stairs (B) down to machinery. The upper gallery forms a loop. Cross to either starboard elevator. Press E to call an absent cage, then step inside and press E to ride. Crew can use both elevators. Press E at the brass drum halfway along the port roof walk to rappel through the port lounge window.

The airship flies a [32.6 km clockwise circuit](art/circuit.svg) around a group of summits in the Pennine Alps. At 24 m/s, each lap takes 22 minutes 37 seconds. Press / in the camera menu to watch the mountains go by. The snow line, rock faces and low cloud cover are rendered locally. The terrain is scenery only. See [terrain credits](ASSET_REGISTRY.md#pennine-alps).

The open stairs have grated steps, brass rails and caged lights. Rain, snow and dry spells alternate randomly, sharing equal time over every six spells. Gusts carry precipitation aft. The balloons, rooms and walks cast directional weather shadows. Flakes swirl through the open ends of the hall and along the gallery. For frozen comparisons use `?review&cam=26&weather=snow`, substituting `rain` or `dry` as needed.

The roof has a pair of lookouts and a central crossing between the side walks. Below, the engine room and ballast control each connect to four passages. Cameras X and Z show the roof, D and F the machinery deck. Run `node tools/deck-plan.js` to regenerate the SVG plans.

### Chapter 1 route

Start in **Resonance Hall** facing forward along the central catwalk. Hold Tab for your position on the deck plan. Buying a room opens all its doors for the run. Closed doors block movement and hits. Walking between rooms keeps the wave running.

| Destination | Route from the hall | Door price | What to do inside |
| --- | --- | ---: | --- |
| Engine room | Machinery deck, forward compartment | 300 | Start the engines by the fan for double damage, restored reserves and 250 points. |
| Radio room | Forward past the tower | 250 | Watch the moving marker and press E inside the band three times to decode flight clearance for 250 points. If you miss, retry on the next sweep. |
| Command bridge | Continue through the radio room | 400 | Once the engines are running and clearance is decoded, set the course at the helm for 250 points. |
| Observation lounge | Starboard via either gallery or the central crossing | 350 | After setting the course, finish the current wave here and stay for the entire next wave to send the beacon. |
| Research lab | Aft, behind your starting position | 250 | Optional serum restores health and raises maximum HP to 150. |

Leaving the lounge early resets transmission progress. Sending the beacon completes Chapter 1, awards 1,000 points and refills reserves. Endless survival begins after a ten-second break. Press Escape to view your result.

### Stores

The twelve fictional period designs share two inventory slots. Your starter stays available when you replace the secondary. A chalk-wall purchase unlocks that item for the rest of the run. Return to its wall to reclaim it for free with the ammunition you left in it. An item obtained only from the mystery box is lost when you replace it. The trade prompt tells you which item will be stored or replaced.

At any chalk outline, **G** refills the selected slot for 100 points for the starter or 150 for a secondary. When every slot and its reserves are empty, G grants a free emergency starter supply.

| Room | Stock |
| --- | --- |
| Hall | Dienst 44 behind the starting position, Kurier ahead on the left and the mystery box farther down the right rail |
| Port lounge | Donnerpaar |
| Bridge | Luchs |
| Lounge | Wachhund |

The box costs 600 points. Wait for the selection to settle and press E again within 12 seconds to claim the prize. If you leave while it is ready, a countdown and arrow point back to the box.

### Display

Open Settings before starting or while paused. Native resolution follows the screen pixel ratio up to 8,294,400 pixels. Select 125% or 150% for supersampling or 75% for performance. The menu reports the actual render dimensions. Turning off flashes freezes the electrical effects.

## Sound

See [audio sources and review](AUDIO.md) for the CC0 recordings and the listening test. Run `node tools/audio-test.js` to produce review/Mix.wav.

## Development checks

Read [the latest handoff](DEVELOPMENT_STATE.md), [backlog](BACKLOG.md), [player feedback](PLAYER_FEEDBACK.md) and [release checks](QUALITY_GATES.md) before resuming a cycle. The [game design](GAME_DESIGN.md), [art direction](ART_DIRECTION.md) and [asset registry](ASSET_REGISTRY.md) record design decisions.

Run `npm run test:shops` for three spending routes and the shop and directory captures. For the detailed ledger use `node tools/economy-test.js --json`. Add `--pressure` to test lower accuracy and emergency refills.

Use `node tools/navigation-test.js 42` to replay a specific pursuit seed. Run `npm run test:threats` for arrival timing, dodge and pursuit checks and three HUD screenshots. Run `npm run test:motion` for the walking, strike, collapse, first-person motion and reload sheets. Inspect the frames manually after the static-motion checks.

## Review cameras

Open **Cameras** from the menu or use the shortcuts below. Press H to hide the overlay. The [camera registry](src/cameras.js) lists the positions, framing and room for each view.

| Camera numbers | Keys | Views in order |
| --- | --- | --- |
| 1–6 | 1–6 | Approach, Gantry, Resonance, Crossing, Keel, Crown |
| 7–10 | 7, 8, 9, 0 | Bulkhead, Crew, Lounge, Wachhund |
| 11–16 | J, K, L, semicolon, U, I | Engine, Bridge, Throttle, Helm, Engine exit, Bridge exit |
| 17–22 | B, N, M, P, T, V | Service Pistol, Chalk, Mystery, Passage, Strike, Aim |
| 23–24 | Y, O | Radio, Lab |
| 25–28 | X, Z, D, F | Roof, Lookout, Machinery, Engine approach |
| 29–35 | A, S, E, G, R, W, Q | Bow, broadside, stern, port lounge, gallery stairs, lower stairs, rappel |
| 36 | / | Alpine pass |

Use the camera number in the URL. For example, `?cam=2` opens Gantry and `?review&cam=2` freezes the scene with the controls hidden. Press C to drag a divider between the reference art and the live render, or append `&compare=1` to a camera URL. The [hall and lounge sheet](art/concept.png) covers 1, 2 and 9 at 3:2. Use J for the [machinery concept](art/engine-lower.svg), S for the [hull study](art/twin-hull.svg) and K for the [bridge sheet](art/decks.png). The [radio and lab sheet](art/cabins.png) covers Y and O at 1:1.

Install Chromium with `npx playwright install chromium`. Run `npm test` for the gameplay and audio checks, all 36 PNGs under `review/`, and a pointer-lock smoke test. To capture fewer views, use `node tools/review.js --pair` for Approach and Gantry, or use a room flag such as `--radio` or `--lab`.

Run `node tools/poses.js` to compare four frames per model in `review/Poses.png` and check that every reload returns to idle.

Run `npm run desktop` for 1920 × 1080 camera captures and an opening gameplay screenshot under review/desktop. It reports the WebGL renderer and antialiasing state and fails on browser shader errors.

## Blender 5.2

Use a separate background process from this directory. Save hand edits separately as these commands regenerate the named files.

- `blender -b --python-exit-code 1 -P tools/coil.py` creates art/Resonanz.blend and public/coil.glb.
- `node tools/review.js --export` exports the six rooms as separate GLBs under `review/`. Add a room flag such as `--lounge` to export only that room.
- `blender -b --python-exit-code 1 -P tools/stage.py` imports the hall GLB and creates `art/Hall.blend`. Append `-- --engine`, `-- --bridge`, `-- --lounge`, `-- --radio` or `-- --lab` for the corresponding room. Each export includes the cameras assigned to that room in the camera registry.

Use the game for final comparisons. It renders the procedural crew, first-person animations, material weathering, electrical effects, storms and HUD. The Blender copies are editable staging scenes.
