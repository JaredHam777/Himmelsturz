# Himmelsturz milestones

The effort ranges are the original estimates, not calendar deadlines. Each milestone needs its own playable test and must preserve earlier checks. Record the version, results, visual gaps and next test here when changing status.

| Milestone | Estimated effort | State | What demonstrates completion |
| --- | --- | --- | --- |
| Basic playable prototype | 1–3 days | Passed | Start from menu, move, aim, hit a crew member, score, pause and restart. |
| Functional round-based survival | 3–7 days | Passed | Clear successive waves, earn and spend points, take damage, die, reset and retain best wave. |
| Detailed playable airship | 1–2 weeks | Passed in 0.6.0, expanded in 0.9.0 | Walk between six rooms, operate the engine, radio and helm, transmit from the lounge and visit the optional lab. Check pursuit, readable exits and desktop renders. |
| First ground destination and docking | 1–2 weeks | Next | Start aboard, watch approach and docking, walk ashore, survive a wave, complete a ground objective and reboard. Check departure, missed boarding, repeated visits and run state. |
| Polished single-player vertical slice | 3–6 weeks | Open | First-time players can finish a full ship and shore mission unaided. Record their route, deaths and confusion. Profile frame times on named hardware, verify audio cues, resolve progression blockers and repeat the run. |
| Full multi-location experience | 2–4 months | Open | Complete a circuit through multiple distinct ground stops with persistent progression. Verify every departure, return and missed ride. |
| Polished online multiplayer | Several additional months | Open | Multiple clients complete the circuit together. Verify synchronized rounds, boarding, reconnects and rewards under latency and packet loss. |

## Repeatable release checks

1. Run `node tools/game-test.js` for movement, combat, invalid actions, pursuit, gate collision, jumping, melee, refills, wheel swaps, pause, death and reset. Run `node tools/route-test.js` to navigate from spawn using movement, mouse and interaction inputs. Both run on every Pages push.
2. Run `npm test` with Playwright Chromium installed. This repeats both checks, captures all 24 views, tests the reference slider and plays the first encounter with real pointer lock. Inspect `review/metrics-all.json`. A wrong deck, luminance deviation under 10 on a 0–255 scale, over 95% near black or over 55% near white fails the render check.
3. Run `node tools/desktop.js airship 11,12,13,14,15,16,23,24`. Compare the PNGs with [the deck concept](art/decks.png) and [the radio and lab concept](art/cabins.png). Inspect the exit views U and I. Check silhouette, route visibility, material response and lighting by eye. Record problems even when the pixel checks pass.
4. Run `npm run package:win` then `npm run test:win`. Inspect the menu and directory screenshots. Verify the remote commit, deployment and published asset names after pushing.

## 0.9.4 spending choices · 2026-12-13

The same 60 Hz controller ran Chapter 1 with three purchase orders. It tracks visible heads and sprints toward known waypoints. Times are simulated seconds from spawn. The blocked column counts attempts without enough points.

| Route | Engine door | Kurier | Blocked | Spent | Balance at beacon | Finish |
|---|---:|---:|---:|---:|---:|---:|
| Starter only | 4.85 | — | 0 | 1,300 | 5,100 | 85.37 |
| Shop first | 13.50 | 3.87 | 2 | 1,750 | 4,750 | 95.35 |
| Engine first, then shop | 4.85 | 16.98 | 0 | 1,750 | 4,700 | 93.45 |

All three completed on wave 4 without deaths. Early shopping delayed the engine by 8.65 seconds, including a 5.45-second wait at the door. The starter route ran with no reserve for 2.07 seconds. A second profile used torso aim and sent every fourth shot high. It finished in 92.92, 106.63 and 99.27 seconds respectively. The starter exhausted its supply and used one free refill. The other two avoided shortages. These are repeatable tradeoffs in scripted routes. Human difficulty and longer endless runs remain unmeasured.

The ship design calls for a viable starter route and a reason to spend. Kept prices and gave direct purchases lasting value through free retrieval at the original wall. Tests preserve partially used ammunition, including after a paid refill, and reset ownership on a new run. The HUD review at 920 × 600 showed the Kurier price, a 300-point shortfall and the separate G refill. Directory bounds passed at five sizes from 860 × 520 to 1920 × 1080.

## 0.9.3 threat readability · 2026-12-13

The original controller applied damage on first contact. The crew now draw back, reach over 420 ms and recover over 150 ms. The ship design calls for a warning the player can act on. Amber hatches and red double chevrons communicate direction through shape and position as well as color. When warnings overlap, an imminent strike takes priority.

The 20, 60 and 120 Hz real-input simulations measured 0.42–0.45 seconds from the first strike cue to damage. On a deliberate reversal into a hatch, the model became visible in 0.30–0.32 seconds, finished emerging in 1.30–1.35 seconds and dealt its first damage in 1.78–1.80 seconds. The timings refer to simulation time. Two tracked pursuers crossed each newly opened lab and engine door. Retreat, stun, pause and a timed jump passed. Early tests exposed indefinite immunity from jumping in place. The revised controller evaluates height at contact.

Inspect review/Warning-hatch.png, review/Warning-rear.png and review/Warning-strike.png. The capture harness steps the controller at 60 Hz to hold short-lived warning states for inspection. The headless route tests run separately. Assess marker visibility in a crowded room during human play.

## 0.9.2 movement and contact · 2026-12-13

At 20 Hz the old jump fell short by 14 cm at 350 ms. The controller now integrates average vertical speed. The regression covers 20, 60 and 120 Hz and one landing sound per jump. The same 350 ms and 483 ms studio crops differed by 4,383 pixels before and 6,109 after. Inspection shows the arms drawn in higher at the apex and braced lower on descent. The count measures separation between poses. Realism needs human review.

The 35-frame motion sheet includes side views of walking and falling. A 12,120-pose probe found up to 39.3 mm of deck penetration before contact correction and 3.7 mm after. The remaining error occurs in the initial blend. Gameplay tests sample visible mesh surfaces through each fall and check reused ankles. Assess the landing rebound in play.

## 0.9.1 onboard review · 2026-12-12

The route test now deliberately misses a signal and interrupts a lounge defense. It verifies the reset, returns, survives a complete wave and visits the lab. The three rates reached wave 6 in 116, 109 and 113 simulated seconds. The new route includes an extra wave, so its durations are not directly comparable to 0.9.0.

All 32 door combinations passed the navigation suite. Five seeds covered 2,400 checks including moving groups. Run npm run test:motion to regenerate the frame sheets. The first inspection showed weak visual separation between the jump apex and descent. Check the next revision against the same timestamps. See QUALITY_GATES.md for the unattended desktop workflow.

## 0.9.0 connected airship · 2026-12-12

The six rooms now occupy one continuous map. Five paid doors replace timed lift travel. The crew pursue the player through open doors. At the radio, press E while the marker is inside the band three times to earn flight clearance. A miss allows another attempt on the next sweep. The optional lab serum raises maximum health to 150. Setting the course and holding the lounge for a full wave still completes Chapter 1.

The movement and equipment pass adds jumping, sprint and landing motion, melee on F, refills on G, wheel swapping and a falling camera on death. `node tools/loadout-test.js`, `node tools/game-test.js` and `node tools/route-test.js` passed locally. One scripted run at each of 20, 60 and 120 simulation updates per second reached the lab after the beacon in 98, 89 and 89 simulated seconds respectively. All three reached wave 5 with 150 HP. The scripted player tracks crew positions for aim. These checks establish reachability and state continuity. Human difficulty and rendering performance still need separate playtests.

The 24 camera checks passed. The 1080p review used SwiftShader with antialiasing. Comparing Radio and Lab with the concept showed a deliberate difference in Radio. Side desks leave the central bridge route clear. Exit checks caught reversed wayfinding signs and a plain connector floor. Both were corrected and rechecked. The packaged app displayed the E prompt above the shop and hid it while Tab was held. The reload pose sheet covers all twelve designs, with independent support-hand movement and an automated return-to-idle check. The hands remain stylized. Check whether prompts stay readable in motion and whether the crew remain visible during changes in lighting. Ask a first-time player to tune the radio, distinguish G from F and complete the lounge hold without coaching. Docking, ground exploration and reboarding remain the next milestone.

## 0.8.0 playtest response · 2026-12-12

The chapter ending, equipment economy and arrivals were hard to read. Five shop displays, the mystery box and two inventory slots now provide repeatable uses for points. Test the box timeout and refill behavior with `node tools/loadout-test.js`. Test the sight transition, hit zones, hatch warning, passage reversal and end-of-chapter bonus with `node tools/game-test.js`.

The four-deck route ended on wave 3 with 3,200 points at 20, 60 and 120 simulation updates per second. The connector follows [the layout study](art/passage.svg) and uses a rendered moving passage. Each deck still has local coordinates, with a handoff behind the doors. Pursuers keep their health and re-enter through marked hatches. Free traversal of the entire hull and the first docking sequence remain open.

For the next uncoached session, watch whether a player locates a refill before running out, understands how to claim the box prize and can describe the objective after using the helm. Check if the moving passage feels continuous in both directions. The models are fictional and styled for the setting. Historical reproduction remains outside this release.

## 0.7.0 playtest response · 2026-12-12

A player could not tell how the crew were defeated and found the procedural sounds distracting. The Spark Gun now has a visible arc, separate hit and defeat feedback and a charge counter. The same route passes at all three rates with recharge enabled (47, 44 and 44 simulated seconds). The [audio review](AUDIO.md) adds sample checks, peak and mute tests and listening passes. The next human playtest should check whether the first defeat, recharge and upgrade are understandable without coaching.

## 0.6.0 review · 2026-12-12

The previous build had a hall and lounge. The new run goes from both relays to the engine throttle, bridge helm, lounge beacon and back to the hall. The scripted player completed this circuit at 20, 60 and 120 simulation updates per second in 46, 43 and 43 simulated seconds respectively, returning on wave 3 with 100 HP and 1,700 points. It tracks enemy positions for precise aim. This establishes reachability and state continuity. Human difficulty and play time still need observation.

All 16 views passed. Four 1920 × 1080 captures used antialiasing on SwiftShader. These are visual checks only. The first bridge hull obscured the peaks, so the revised shape leaves a visible horizon above the wheel. The engine floor is drier and steam is thinner than in the concept. The bridge tables sit outside the central view. The upper gantries are scenery and travel between rooms uses timed lifts. Setting a course currently enables the beacon. Physical docking remains the next milestone.
