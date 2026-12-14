# Mountain hangar 03 · owner review

[Open the seven views](r03-review.html) · [Assembly](r03-assembly.svg) · [Upper](r03-gallery.svg) · [Service](r03-service.svg) · [Hoist and mouth](r03-section.svg)

## Approval decisions

1. **Keep the player ship at full scale.** Extend the assembly floor west in the same cavern. The bay opens through the machine shop with glazing at the S corner. The 90 × 160 × 52 m volume carries the full ship and its straight departure. The paired bridge rails stay east over the original assembly court. This trades the old overhead view of a skeletal frame for a ship reveal on foot and a clear view of both locks upstairs. The terrace gains a second exit to W. The reference grid starts at the original northwest corner, with east positive x and inland positive y.
2. **Two returns at one booth.** Both annexes start sealed except for the aligned landing. A releases transfer and both rigging doors. B releases both test doors, installation and checkout. Keep the span at B during the sealed visit. An occupied span cannot move. A registered permit persists through retreat and interruption for the rest of this run. [Seven verified states and every opening](r03-graph.md)
3. **Install a removable drive.** A recessed starboard saddle couples to the lower engine room. The four propulsion nacelles remain in place. Transfer controls at (12,79) overlook the rails. The hoist and clamp station at (−23,96) faces the mount. Cross the cleared rail west of the parked cart to reach checkout at (−7,78). A marked pedestrian lane south of the track and the shop’s north door keep both exits usable. [Control responses, interruptions and pursuit traces](r03-controls.md)
4. **Board before committing.** The new retracting stair reaches +8 at y = 68. Its landing turns to y = 72 for the forward cross gallery. A return trip remains possible until helm commit. Retract the stair only when clear. Preserve health, supplies, pursuit and drive state. Start the engine at the helm, give the player directional control along the mouth, then blend into the northbound leg of the circuit. Proposed handoff skips a duplicate engine repair and continues with radio clearance. [Ship fit and handoff](r03-ship.md)

## Camera checks after approval

| Concept | Camera target | Difference to check |
|---|---|---|
| [Arrival](r03-arrival.png) | (−10,114), north, floor eye height. Keep both targets within roughly 76° horizontally. | Keep the corner glazed to the cart. Use one straight transfer track. The painted hull compresses the deck spacing and omits fittings. |
| [Bridge approach](r03-bridge.png) | (87,29), south, gallery eye height. A on viewer right, B left. | The painting crops the fixed rim entrances. Widen the approach reveal. A rail behind the landings cannot become a walkway. Check both bogies, barriers and the return sign from the far side. |
| [Reverse to boarding](r03-boarding.png) | (−7,78), northwest, console edge low. | Follow the section for the low drive. The painting raises it beside the hatch. Check the stair jog under the forward nacelle and the shop detour under pursuit. |

Reserve clear 6 m bands inside both upper rims for 48 m each, a 6 m band along the 200 m rear bypass, and two 6 × 80 m clear strips inside the assembly court and trench, one per level. These disjoint allowances total **2,736 m²** before other rooms, above the estimated 2,200 m² aboard. Keep fixtures outside these strips and verify connected area with the movement mask later. The hangar offers four perimeter cores and an internal stair, two separated approaches to each released annex and a protected bypass during bridge travel. Room counts alone do not establish pursuit quality.

## Evidence and scope

The [central plan](central-cavern.svg) supplies the two lower levels. [Gallery 02](upper-gallery-r02.svg) controls the annex loops, doors and bypass. The [cliff](cliff-approach.png) and [reverse](bridge-reverse.png) studies inform the mouth, stone, metalwork and light. All three new paintings are original OpenAI ImageGen studies using those two project references. [Generation notes](r03-prompts.md)

Regenerate the vector drawings and previews with `node art/hangar/r03-plans.mjs`. Verify the room report with `node art/hangar/r03-graph.mjs --check`. The graph checks room connections. The proposal still needs camera, pursuit, swept launch clearance and boarding tests in a playable graybox after approval. No game build changed. Stable desktop package remains 0.11.0, behind candidate 0.11.1.
