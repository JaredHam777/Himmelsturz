# Operation Airship Polish backlog

## Mountain hangar opening · separate design pass

- [x] Present [revision 03](art/hangar/r03-review.html) with three aligned slices, hoist section, three concept views and seven checked bridge states.
- [ ] Confirm the west launch bay and proposed radio-clearance handoff with the owner. See [the brief](HANGAR_DESIGN.md).
- [ ] After approval, graybox the full opening through flight. Run the [pursuit and interruption traces](art/hangar/r03-controls.md) and compare cameras against [the concept views](art/hangar/r03-review.md). Review with the owner before production modeling.

## Onboard polish

Work top to bottom unless a regression needs priority. Keep one lead reviewer and use GPT-6.2 Sol for separate implementation tasks. Mark completed items with their evidence. Each cycle should deliver a tested improvement and leave a small handoff.

- [x] First cycle. Clarify radio misses and interrupted lounge defense. Test door topology, pursuit, motion and hidden packaged rendering.
- [x] Movement and character weight. See 0.9.2 in MILESTONES.md and review/Motion.png. Compare first-person jumping and recovery against fixed landmarks. Improve the weak distinction between ascent, impact and rest. Inspect foot contact and the transition from a stagger into a fall from two angles. Save before and after motion sheets.
- [x] Threat readability. See 0.9.3 in MILESTONES.md and the Warning screenshots. Test first-time exploration and erratic backtracking. Record the time from hatch warning to arrival, check simultaneous approaches through doors and fix any untelegraphed arrivals.
- [x] Economy and progression. See 0.9.4 in MILESTONES.md and the Shop captures. Compare starter-only, early-shop and early-door runs. Report time to purchases, blocked interactions, resource shortages, completion and death. Address dominant choices and unclear rewards without removing the emergency supply.
- [ ] Ship atmosphere. Check sky motion through cabin windows, fog changes across thresholds and legibility of fixtures in combat. Improve the weakest view against the original concept. Keep directional signs readable.
- [ ] Sound. Audition a full combat mix and ambient-only pass, compare repeated events, spatial direction and transitions, then correct the most distracting issue. Document free sources.
- [ ] Performance. Capture warm frame-time percentiles and memory after repeated runs, naming renderer, resolution and device. Profile the highest-cost room before optimizing. Check for accumulating actors and lights.
- [ ] Fresh independent audit. Exercise an entire onboard run without the route guide, repeat after death, test unusual spending and movement, and compare against each prior correction. Fix observed defects, report unresolved taste judgments and pause scheduled work for the player.

The first destination, docking and multiplayer are outside this phase.
