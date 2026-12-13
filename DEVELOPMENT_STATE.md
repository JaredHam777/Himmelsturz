# Operation Airship Polish

Read this first after an interruption. Work from the root of the Zombies Codex project. The repository, app and public site retain the name Himmelsturz. Read AGENTS.md before edits. The prior release was 0.9.4 at 2d29748. The current layout has three levels, eight paid shutters sharing five room purchases and four free lifts.

The player wants independent iteration with three GPT-6.2 Sol implementation agents and a lead reviewer. Give agents separate files and short briefs. Inspect actual game captures and listen to sound before judging quality. Avoid relying on happy-path simulations. Use free assets with documented rights and original designs. Stay aboard until the player authorizes destinations.

The route starts in Hall. Power the engine, time three radio signals, plot a course at the helm and hold the lounge through a full wave. The lab serum is optional. E interacts, G refills, F strikes, Space jumps, wheel or Q swaps, Tab shows the chart.

## 0.9.5 three-deck revision

Use art/three-decks.svg for the overview. The six original rooms now share two cross galleries. The optional roof and machinery loops are reached at both ends via instant lift pads. The lower rooms have four entrances each. The objectives are on the main deck. Main, roof and machinery geometry are rendered separately against one shared sky. Projected markers can be below the screen when standing on a pad, so objective text also identifies the lift.

Check review/levels-test.log, review/levels-final-regression.log, review/levels-win-final.log and review/stable-095.log. At 20, 60 and 120 Hz input-only runs completed the chapter, including interrupted defense and a repeat. The lift test follows a single crew member across both levels and back. Navigation includes 256 shutter checks, 270 cross-room pursuits and 24 pursuit checks on the new floors. Motion.png includes the 170 ms draw-back and 270 ms contact. Mix.wav has thunder under the crew and impact sounds. The bridge and roof are intentionally brighter and louder during storms. The pumps share tank geometry with ballast control, and lifts do not animate the ride. Further review should check whether the pad prompts are prominent enough while sprinting.

The desktop shortcut points to the current 0.9.5 build under Zombies/release. The packaged app.asar matched the hidden candidate byte for byte. The prior running game was in a separate directory and was left alone. The browser suite passed 28 camera views and checked Tab, pointer lock, wave, score, pause and reset. Fullscreen and physical keyboard feel still need an interactive Windows session.

## 0.9.4 handoff

Direct wall purchases now persist for the run with their remaining ammunition. Only two slots travel with the player. The shop and Tab directory show rewards and spending shortfalls. A mystery box countdown helps recover a prize after walking away. Three 60 Hz paths and their lower-accuracy variants reached the beacon. See MILESTONES.md and review/Shop-quote.png, review/Shop-directory.png, review/economy094.json and review/pressure094.json. Early shopping delayed engine access by 8.65 seconds. The lower-accuracy starter run needed the emergency supply. No price change was warranted yet.

Preserve any open game. The desktop shortcut uses the stable build under release in Zombies. Keep any older open session running separately until the player exits. Run software-rendered suites sequentially and check for concurrent edits. If interrupted before publication, check git status and review/*094.log.

Next review ship atmosphere. Compare several times in each sky-facing room, verify the reduced flashing setting, and check lighting continuity while crossing thresholds. Use the concepts and inspect both directions. Keep shore work on hold.
