# Mountain hangar r03 · room graph

Run `node art/hangar/r03-graph.mjs` to regenerate this report and `node art/hangar/r03-graph.mjs --check` to verify it.

The undirected graph uses the marked openings in the [r02 upper gallery](upper-gallery-r02.svg) and the two lower [central-cavern slices](central-cavern.svg). Revision 03 extends the Mooring terrace west to the West stair and adds a Launch bay linked to Receiving, Machine shop and the assembly-level West stair. The Airlock–Dispatch link crosses a flush pedestrian apron. W, E, S and L connect consecutive levels. H connects the Assembly court to the Service trench. The L cargo lift and adjacent stair share landings and count as a single room-to-room link per level pair. The graph ends at the hangar circulation spaces.

## Progression states

Metrics cover the component reachable from the Assembly court. Sealed annexes still have their four internal passages and are visible in the full-layout counts. Mean degree is 2E/V, cycle rank is E−V+1 for the reachable component, a dead end has one walkable exit, and removing a chokepoint room disconnects the remaining reachable graph. Picking up a permit leaves the associated doors closed until it is returned to the booth.

| State | Reachable rooms | Walkable links within reach | Mean degree | Cycle rank | Dead ends | Chokepoints | Unreachable annex | Full-layout links / components |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- | ---: |
| A · arrival and rigging round trip | 37 | 60 | 3.24 | 24 | None | Dock overlook (+12 m), Rigging lock (+12 m) | Test (4 rooms) | 64 / 2 |
| A · rigging permit returned | 37 | 62 | 3.35 | 26 | None | None | Test (4 rooms) | 66 / 2 |
| In transit · rigging released | 37 | 61 | 3.30 | 25 | None | None | Test (4 rooms) | 65 / 2 |
| B · test round trip | 41 | 66 | 3.22 | 26 | None | Bridge booth (+12 m), Test lock (+12 m) | None | 66 / 1 |
| B · both permits returned | 41 | 68 | 3.32 | 28 | None | None | None | 68 / 1 |
| In transit · both annexes released | 41 | 67 | 3.27 | 27 | None | None | None | 67 / 1 |
| A · both permits returned | 41 | 68 | 3.32 | 28 | None | None | None | 68 / 1 |

Dock overlook and Rigging lock form the sole first-entry gate at berth A. During the test round trip, Bridge booth and Test lock form the equivalent berth-B gate. Returning a permit opens both fixed entries to that annex. Each annex stays reachable with its own bridge link removed after release. The fixed main hangar and both released annexes remain connected in bridge transit. The checks found no other single-room chokepoints.

## Walkable link inventory

| Type | From | To | Availability |
| --- | --- | --- | --- |
| Upper fixed | West stair (+12 m) | Dock overlook (+12 m) | Fixed |
| Upper fixed | Dock overlook (+12 m) | Bridge booth (+12 m) | Fixed |
| Upper fixed | Bridge booth (+12 m) | East stair (+12 m) | Fixed |
| Upper fixed | East stair (+12 m) | East rim (+12 m) | Fixed |
| Upper fixed | East rim (+12 m) | Test gallery (+12 m) | Fixed |
| Upper fixed | Test gallery (+12 m) | Rear bypass (+12 m) | Fixed |
| Upper fixed | Rear bypass (+12 m) | Locker gallery (+12 m) | Fixed |
| Upper fixed | Locker gallery (+12 m) | West rim (+12 m) | Fixed |
| Upper fixed | West rim (+12 m) | West stair (+12 m) | Fixed |
| Mooring access | Dock overlook (+12 m) | Mooring terrace (+12 m) | Fixed |
| Mooring access | Mooring terrace (+12 m) | West stair (+12 m) | Fixed |
| Rigging annex | Rigging lock (+12 m) | Harness room (+12 m) | Fixed |
| Rigging annex | Harness room (+12 m) | Cable loft (+12 m) | Fixed |
| Rigging annex | Cable loft (+12 m) | Load Records (+12 m) | Fixed |
| Rigging annex | Load Records (+12 m) | Rigging lock (+12 m) | Fixed |
| Test annex | Test lock (+12 m) | Instrument lab (+12 m) | Fixed |
| Test annex | Instrument lab (+12 m) | Test Archive (+12 m) | Fixed |
| Test annex | Test Archive (+12 m) | Calibration room (+12 m) | Fixed |
| Test annex | Calibration room (+12 m) | Test lock (+12 m) | Fixed |
| Assembly fixed | Receiving (0 m) | Airlock (0 m) | Fixed |
| Flush pedestrian apron | Airlock (0 m) | Dispatch (0 m) | Fixed |
| Assembly fixed | Dispatch (0 m) | East stair (0 m) | Fixed |
| Assembly fixed | East stair (0 m) | Engine shop (0 m) | Fixed |
| Assembly fixed | Engine shop (0 m) | Test cell (0 m) | Fixed |
| Assembly fixed | Test cell (0 m) | Calibration (0 m) | Fixed |
| Assembly fixed | Calibration (0 m) | Parts store (0 m) | Fixed |
| Assembly fixed | Parts store (0 m) | West stair (0 m) | Fixed |
| Assembly fixed | West stair (0 m) | Machine shop (0 m) | Fixed |
| Assembly fixed | Machine shop (0 m) | Receiving (0 m) | Fixed |
| Assembly fixed | Airlock (0 m) | Assembly court (0 m) | Fixed |
| Assembly fixed | Dispatch (0 m) | Assembly court (0 m) | Fixed |
| Assembly fixed | Engine shop (0 m) | Assembly court (0 m) | Fixed |
| Assembly fixed | Calibration (0 m) | Assembly court (0 m) | Fixed |
| Assembly fixed | Parts store (0 m) | Assembly court (0 m) | Fixed |
| Assembly fixed | Machine shop (0 m) | Assembly court (0 m) | Fixed |
| Launch bay access | Receiving (0 m) | Launch bay (0 m) | Fixed |
| Launch bay access | Machine shop (0 m) | Launch bay (0 m) | Fixed |
| Launch bay access | West stair (0 m) | Launch bay (0 m) | Fixed |
| Service fixed | West stair (−7 m) | Cable room (−7 m) | Fixed |
| Service fixed | Cable room (−7 m) | Switchgear (−7 m) | Fixed |
| Service fixed | Switchgear (−7 m) | East stair (−7 m) | Fixed |
| Service fixed | East stair (−7 m) | Exhaust room (−7 m) | Fixed |
| Service fixed | Exhaust room (−7 m) | Lift pit (−7 m) | Fixed |
| Service fixed | Lift pit (−7 m) | Balancer (−7 m) | Fixed |
| Service fixed | Balancer (−7 m) | Stores (−7 m) | Fixed |
| Service fixed | Stores (−7 m) | Drain stair (−7 m) | Fixed |
| Service fixed | Drain stair (−7 m) | Pump room (−7 m) | Fixed |
| Service fixed | Pump room (−7 m) | West stair (−7 m) | Fixed |
| Service fixed | Cable room (−7 m) | Service trench (−7 m) | Fixed |
| Service fixed | Switchgear (−7 m) | Service trench (−7 m) | Fixed |
| Service fixed | Exhaust room (−7 m) | Service trench (−7 m) | Fixed |
| Service fixed | Balancer (−7 m) | Service trench (−7 m) | Fixed |
| Service fixed | Stores (−7 m) | Service trench (−7 m) | Fixed |
| Service fixed | Pump room (−7 m) | Service trench (−7 m) | Fixed |
| W · Stair | West stair (+12 m) | Receiving (0 m) | Fixed |
| W · Stair | Receiving (0 m) | West stair (−7 m) | Fixed |
| E · Stair | East stair (+12 m) | East stair (0 m) | Fixed |
| E · Stair | East stair (0 m) | East stair (−7 m) | Fixed |
| S · Stair | Locker gallery (+12 m) | West stair (0 m) | Fixed |
| S · Stair | West stair (0 m) | Drain stair (−7 m) | Fixed |
| L · Cargo lift and stair | Test gallery (+12 m) | Test cell (0 m) | Fixed |
| L · Cargo lift and stair | Test cell (0 m) | Lift pit (−7 m) | Fixed |
| H · Maintenance stair | Assembly court (0 m) | Service trench (−7 m) | Fixed |
| Rigging staff door | Locker gallery (+12 m) | Load Records (+12 m) | Rigging permit returned to booth |
| Rigging staff door | Rear bypass (+12 m) | Cable loft (+12 m) | Rigging permit returned to booth |
| Test staff door | Test gallery (+12 m) | Instrument lab (+12 m) | Test permit returned to booth |
| Test staff door | Rear bypass (+12 m) | Test Archive (+12 m) | Test permit returned to booth |
| Bridge at A | Dock overlook (+12 m) | Rigging lock (+12 m) | Berth A, aligned and walkable |
| Bridge at B | Bridge booth (+12 m) | Test lock (+12 m) | Berth B, aligned and walkable |
