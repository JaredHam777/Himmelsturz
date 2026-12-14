# Operation Airship Polish

Read this first after an interruption. Work from the root of the Zombies Codex project. The repository, app and public site retain the name Himmelsturz. Read AGENTS.md before edits. The prior release was 0.11.0 at 4377754. The current layout has three levels, eleven paid shutters sharing five purchases, four short switchback stairways, a gallery loop, two cargo elevators and one roof rappel.

The player wants independent iteration with three GPT-6.2 Sol implementation agents and a lead reviewer. Give agents separate files and short briefs. Inspect actual game captures and listen to sound before judging quality. Avoid relying on happy-path simulations. Use free assets with documented rights and original designs. Stay aboard until the player authorizes destinations.

The route starts in Hall. Power the engine, time three radio signals, plot a course at the helm and hold the lounge through a full wave. The lab serum is optional. E interacts, G refills, F strikes, Space jumps, wheel or Q swaps, Tab shows the chart.

## 0.11.1 clockwise flight

The old pass scrolled straight along one axis and recycled distant tiles. The player wanted a real circuit. src/circuit.js defines an asymmetric closed course around the central summits and samples by arc length. The west leg starts northbound. Each lap covers 32,565 m in approximately 22 minutes 37 seconds at 24 m/s. Heading follows the tangent. The world transform keeps navigation, combat and the elevators in deck coordinates. Haze, the panorama, lightning and distant cloud layers follow the map frame. Cloud drift continues independently across laps.

The terrain bake and contour chart read the runtime route. After changing its shape run python tools/alpine-data.py, node tools/circuit-plan.js and node tools/terrain-test.js. The last checks lap closure, heading, turn rate, speed and clearance every half second. Camera views in review/alpine/circuit-0.png through circuit-4.png show the four quarters and return from the same starboard angle. The same peaks return with different fog. Compare with art/alpine-pass.png and the new art/circuit.svg.

## 0.11.0 Pennine Alps

The player requested snowy terrain and a cloud inversion with no structures. The existing public/alps.png and the initial art/alpine-pass.png concept informed the broken skyline, dark rock, snow chutes and patchy light. Camera 36 (/) looks past the starboard balloon. C shows the reference beside the live scene. Compare review/alpine/Alpine pass.png, Comparison.png, lounge.png and roof.png. The live ridges follow an adapted elevation model and have less extreme spires than the concept.

The 32.768 km circuit scrolls at 24 m/s, repeating after about 22 minutes 45 seconds. A pair of 16 m and 32 m sampling grids meet at ±4.096 km. Both use the same 16 m surface normals, sky occlusion and directional shadow field. Height, texture and light data are local. See ASSET_REGISTRY.md for provenance. The corridor is only scenery, with no collision, settlement, landing or gameplay outside the ship.

The old photo contributes clouds above the horizon. Sky and terrain integrate the same lower cloud bank until the first surface. Early versions showed regular slices near the horizon and a hard cut under the mountains. The new version filters the oblique samples, refines cloud boundaries and shares fog between the two shaders. The window reflections remain an inexpensive approximation of sky light. Reproduce angle and time comparisons with node tools/alpine-review.js. The valley floor is intentionally omitted from the rendered mesh below −680 m.

Full regression, 36-camera review, production build and hidden Windows candidate passed. The previous desktop package was 0.11.0. Candidate and stable app.asar share SHA-256 C8768B7E86B96C2BA48C574E3FB7A2B4DE08B3093A916001FB6D8ED705E4698F. See review/0110-test.log, 0110-pass.log and 0110-win.log. Manual fullscreen play and hardware GPU performance remain unverified.

## 0.10.0 upper gallery and cargo elevators

The player screenshot showed the disconnected lamp-lined grates, unsupported coil ribs and hanging canopy. The reference for the new crossing is that existing brass railing and grated floor. Both gallery ends now connect the two side runs at +6.2 m. Four linked lattice arches bear on the two lounge roofs. Removed the old solid liner, overhead cap and stray lower truss grids. Compare review/gallery/Connected catwalks.png, Upper gallery.png, Lift approach.png, Cargo elevator.png and Gallery reverse.png. The new public/gallery-plan.svg is the Tab chart at the upper landing.

Each port stair now stops after two flights of 16 steps. At either starboard gate, E calls an absent elevator or dispatches an occupied cage. Each cage moves independently between +6.2 m and +31 m. The navigation opening follows the docked gate. Crew can call, board and return after a rappel. tools/levels-test.js exercises both directions, cross-roof recall and pause during motion at 20, 60 and 120 Hz. See review/gallery-both.log.

Wind moves local fog banks through the frame and gallery. A room mask excludes the enclosed cabins and machinery during ray integration. Compare review/fog-eval/sheet.jpg. Cabin boundaries use approximate volumes and distant density uses fewer samples. Precipitation projects against the new grating.

The broadside check initially lost contrast to the new nearby fog. Tapered density beyond the ship and trimmed the coil base inside the keel. See review/gallery/Broadside.png. Full regression, production build and hidden offline Windows checks passed in review/0100-retest.log, 0100-build.log and 0100-win.log. The previous desktop release was 0.10.0. Both app.asar files have SHA-256 598B31C5281CFA3A7E2B0BCD346E34A368A09CDD46B975F7C22A9DD73297AA6D. Manual fullscreen remains untested.

## 0.9.9 closer balloons

Compare review/twin/Bow cross section.png with review/closer/Bow cross section.png. The earlier parallel noses emphasized the gap from the front. The balloon centers now curve inward from 19.2 m off center to 13 m at each tip. At the widest section the clear gap shrank from 23 m to 16.4 m. The updated art/twin-hull.svg and deck plans follow the new shape. Reviewed both quarter views, Tower landing and Rappel in review/closer.

Both roof towers keep the original entry and exit positions. After the first return, the next four pairs use the inboard lane. Each flight still has 16 steps. The crew and player passed the stair and rappel regression at 20, 60 and 120 Hz. The shelter shader follows the revised gas cells.

The previous stable desktop package was 0.9.9. Both packaged app.asar files have SHA-256 49A2F626EE6293BD2AFC00C5796508E5CC258C3E790F1B1CFAE501CFBF587497. Full regression, production build and hidden offline Windows candidate passed. See review/099-*.log. Interactive fullscreen remains unverified.

## 0.9.8 twin envelopes and weather shelter

The player's machinery landing screenshot identified the 115 m side panels and the frames alongside them in hall.js. They are removed on both sides. Compare review/twin/Landing.png against the reported view. The bow renders and art/twin-hull.svg show the 23 m gap between two sealed cells. Two towers occupy the port side of the gap. Each stacks five pairs of 16-step flights with four intermediate return platforms. Each pair and return has its own pathfinding layer because the same floor coordinates repeat vertically. The machinery stairs remain one pair each. The rappel extends over the port cell, drops past its outer edge, then releases for the swing into the window.

The weather shader projects incoming paths back toward envelopes, walks, cabins and canopy. These are simplified shapes, so individual beams and stair treads do not cast separate shadows. Snow has stronger local eddies than rain. Inspect review/twin/Resonance.png and Tower landing.png. The room projection, aperture checks, crew pursuit and rappel clearance have automated coverage in tools/shelter-test.js and tools/levels-test.js. The mission passed at 20, 60 and 120 Hz. Damage is still limited to a shared navigation layer, including on intermediate turns.

The previous desktop build was 0.9.8. The candidate and stable app.asar share SHA-256 32FB352CA1E0E716FA330F04C5E041E55C51EDD46E9B3279E59C9CF6EFD56259. The full regression and production build passed. See review/098-test.log, review/098-win.log and review/098-stable.log. Unattended Windows checks run offline in a hidden window. Fullscreen interaction remains a manual check.

## 0.9.7 catwalks and weather

The player asked for open catwalk stairs matching the hall. The four switchbacks now share the hall's foundry materials and use grated treads, lattice stringers, two round brass rails and caged lamps. The old walls failed the new mesh raycasts in tools/levels-test.js. Compare review/walk/Roof stairs.png and Lower stairs.png with Approach.png. The reverse view exposed floating roof seams, so the envelope now shows its inner face as well.

Rain, dry spells and snow alternate in shuffled rounds. Each six-spell block grants each state 66–102 seconds split into two unequal spells. A spell lasts about 21–69 seconds including a three-second fade at each end. tools/weather-test.js checks 600 spells and verifies that wind velocity matches displacement. The 24 m/s nominal aft drift is shared by clouds, fog and precipitation. A synthesized stereo rush builds from below decks through the stairs to the roof. Listen to review/Mix.wav at 3.6–7 seconds. Roof, lookout and port lounge renders are under review/walk and review/snowfall. Weather uses a local particle field with simplified hull masking. There is no accumulation on surfaces.

The previous shortcut build was 0.9.7. The candidate and stable app.asar share SHA-256 6EF927AF714A76BB448042C5BDBC5225B0797BA3A6FB3DE2AE6D9C8B45F05BA1. The regression and production build passed. See review/097-test.log, review/097-win.log and review/097-stable.log. Hidden offline checks cover the 17 packaged views. Interactive Windows fullscreen was not tested.

## 0.9.6 continuous stairs and exterior

The stairs at each cross gallery lead to the roof on port and machinery on starboard. Stair footprints overlap the flat decks at their thresholds. Both player and crew use the same altitude function. The forward machinery room has the engine controls, with four linked 300-point shutters. Port lounge is free, with the former engine shop. The paid starboard lounge still hosts the beacon defense. Press E at the port roof drum to start the five-second guided rappel. The glass resets on a new run.

Use art/three-decks.svg for the layout. Compare S and J against art/hull.svg and art/engine-lower.svg with C. The first side view was too flat and the cabins looked disconnected. The new envelope uses a rounded nose and tapered tail over a connected keel. The roof stairs are taller than in the concept to accommodate two walkable flights. tools/levels-test.js checks both outer landings against the skin and exercises ascent, descent, crew pursuit, pause and shattering at 20, 60 and 120 Hz. The interior approach and reverse view show the machinery fan and paired tanks. The aft-flowing fog and overhead cloud layers share the same velocity. The Alps are still a panorama.

Local evidence is in review/flight, review/Blueprint.png and review/096-*.log. Listen for the pane breaking at 8.3 seconds in review/Mix.wav. Remaining visual checks for a player are the length of the roof climb under pressure, the forced camera turn on the rope and the visual transition between lighting zones. Hits are still evaluated on one navigation floor at a time at a stair threshold.

The prior Windows shortcut build was 0.9.6. The packaged app.asar matches the hidden candidate (SHA-256 5E590E1B5915487A9F0E9FCC375568D9263F3857D51190216A20F8433A65E997). The full regression passed, including 35 browser views, comparison controls, pointer lock, headshot, pause and reset. All three shop strategies completed under pressure without shortages. See review/096-win-final.log for offline checks. Interactive Windows fullscreen was not exercised in the unattended run.

## 0.9.5 three-deck revision

Use art/three-decks.svg for the overview. The six original rooms now share two cross galleries. The optional roof and machinery loops are reached at both ends via instant lift pads. The lower rooms have four entrances each. The objectives are on the main deck. Main, roof and machinery geometry are rendered separately against one shared sky. Projected markers can be below the screen when standing on a pad, so objective text also identifies the lift.

Check review/levels-test.log, review/levels-final-regression.log, review/levels-win-final.log and review/stable-095.log. At 20, 60 and 120 Hz input-only runs completed the chapter, including interrupted defense and a repeat. The lift test follows a single crew member across both levels and back. Navigation includes 256 shutter checks, 270 cross-room pursuits and 24 pursuit checks on the new floors. Motion.png includes the 170 ms draw-back and 270 ms contact. Mix.wav has thunder under the crew and impact sounds. The bridge and roof are intentionally brighter and louder during storms. The pumps share tank geometry with ballast control, and lifts do not animate the ride. Further review should check whether the pad prompts are prominent enough while sprinting.

The desktop shortcut points to the current 0.9.5 build under Zombies/release. The packaged app.asar matched the hidden candidate byte for byte. The prior running game was in a separate directory and was left alone. The browser suite passed 28 camera views and checked Tab, pointer lock, wave, score, pause and reset. Fullscreen and physical keyboard feel still need an interactive Windows session.

## 0.9.4 handoff

Direct wall purchases now persist for the run with their remaining ammunition. Only two slots travel with the player. The shop and Tab directory show rewards and spending shortfalls. A mystery box countdown helps recover a prize after walking away. Three 60 Hz paths and their lower-accuracy variants reached the beacon. See MILESTONES.md and review/Shop-quote.png, review/Shop-directory.png, review/economy094.json and review/pressure094.json. Early shopping delayed engine access by 8.65 seconds. The lower-accuracy starter run needed the emergency supply. No price change was warranted yet.

Preserve any open game. The desktop shortcut uses the stable build under release in Zombies. Keep any older open session running separately until the player exits. Run software-rendered suites sequentially and check for concurrent edits. If interrupted before publication, check git status and review/*094.log.

Next review ship atmosphere. Compare several times in each sky-facing room, verify the reduced flashing setting, and check lighting continuity while crossing thresholds. Use the concepts and inspect both directions. Keep shore work on hold.
