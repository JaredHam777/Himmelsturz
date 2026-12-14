# Himmelsturz for Unreal Engine 5.9

The Windows rewrite lives in this directory. The game uses an Unreal level, native C++ and Unreal assets. Neither Node nor Blender is needed for play. The repository root still contains the original browser game, the design references and the source art.

## Local play

The **Himmelsturz** desktop shortcut launches the Windows Shipping build at `release/HimmelUE/Windows/Himmel.exe` in a 1440 × 810 window. Close the packaged game and run `./unreal/Himmel.ps1 Package` from the repository root to refresh it. The shortcut stays current at that path. **Himmelsturz - Electron** opens the original game.

### Development

`Editor.cmd` starts Epic's MCP server on port 8001. The packaged game runs independently of the editor and MCP.

Use **Play.cmd** to run the game in a standalone Unreal window or **Editor.cmd** to open the level for editing. The launchers check C:\Dev\UE_5.9, C:\UE_5.9, the usual Epic Games folders, registered locations and D:\UE_5.9. For a custom location set UE_5_9_ROOT to the directory containing Engine. Use PowerShell 7 for the developer scripts. After changing native code run `./Himmel.ps1 Build` with this project's editor closed. The build uses the VS 2022 C++ tools, Windows SDK 26100 and a .NET Framework SDK. If only the latter is missing, `./Tools/LocalSdk.ps1` extracts Microsoft's verified 4.6.2 headers and libraries into a per-user Unreal AutoSDK directory. The launcher selects this directory for local builds.

| Input | Action |
| --- | --- |
| WASD and mouse | Walk and look |
| Shift, Space | Sprint, jump |
| E | Use a station, buy access or ride a lift |
| Hold right click | Aim down sights |
| F or V | Melee |
| Left click | Discharge a pulse |
| Q, R, G | Swap, recharge, refill at a locker |
| Enter after defeat | Restart |

### Mountain hangar graybox

The preview starts on foot beside the ship. Follow the blue floor stripe around the boarding ramp and through Receiving. Turn north inside Receiving, then climb W toward the upper gallery. Cross A to Load Records and bring the permit back to the booth. Clear the span before shifting it. Cross B to Test Archive and register the second permit at the same booth. Each return opens two permanent staff doors.

Descend to the machine shop. Send the drive west, then operate the hoist on the far side of the track. E advances each mechanical step. Stay near checkout until the mooring releases. Climb the boarding ramp, turn through the forward gallery and head to the helm. Hold W to fly out and use A or D to trim sideways. Once clear, decode the radio signals, set a course and hold the observation lounge for a wave. The lab remains optional.

Use `-Onboard` for the original Resonance Hall start. The [plans and paintings](../art/hangar/r03-review.html) remain design references. The hangar uses runtime geometry in the existing Airship level. It requires no reimport.

Run `./unreal/Himmel.ps1 Candidate` to stage a separate Shipping preview at `release/HangarUE/Windows/Himmel.exe`. This leaves the normal Unreal shortcut and its package alone.

## Editor connection

Epic's experimental ModelContextProtocol plugin is enabled for the editor. The project launch script reserves loopback port 8001 for this instance. Run `python Tools/check_mcp.py` with the editor open to check the returned project identity and list tools. The repository's Codex configuration points at this endpoint. A different Unreal instance may occupy the default port 8000.

## Rebuilding art

The source room factories in the repository are newer than several of the Blender snapshots. Use `./Himmel.ps1 Export` after installing the root project's Node dependencies and Playwright Chromium, Blender 5.2, and Python with soundfile. This generates GLB, FBX, material and light manifests and WAV files under Intermediate/Rooms. The original source art remains intact.

Run `./Himmel.ps1 Reimport` only when deliberately regenerating the level and its mesh assets. It replaces imported meshes and actors tagged ShipBuilder. Keep manual edits on separate actors. The authoring scripts use Unreal's FBX importer, Python editor subsystems and Material Editing Library. World axes convert from metres into centimetres with Unreal XYZ = (−Z, X, Y) × 100. Complex collision follows the deck geometry. Exterior and Pennine relief are visual only.

## Review

Run `./Himmel.ps1 StairReview` to drive the player and a pursuing crew member up and down each hangar ramp and each flight of the ship stairs at 30 fps. Two additional hangar checks cover diagonal pursuit and a doorway detour. The log reports peak vertical camera displacement per frame, crew backtracking in centimetres, and whether both actors reached the landing. Use `HangarWalk` afterwards to check objective progression, doors, the moving span and boarding.

Run `./Himmel.ps1 SurfaceReview` after building. This uses the eight GLBs staged by Export, Blender, Python with NumPy and Pillow, and two offscreen Unreal runs. It checks aim, release, a melee miss and hit, and a single shot. Inspect Aim, AimLong, Melee and Approach in Saved/Screenshots. The frame check compares four consecutive frames at seven fixed views and reports RGB changes in the central upper scene. Moving characters, reflections and lights can also cause changes.

`Saved/SurfaceOverlaps.csv` ranks overlapping axis-aligned rectangles by area in square centimetres. The scan includes hidden contacts, excludes sloped and curved faces, and samples runtime boxes at hangar arrival. Inspect high counts and large exposed pairs. `Saved/SurfaceLayers.json` proposes depth offsets in centimetres for opaque ship materials. Compare it with `Tools/SurfaceLayers.json` before adopting changes. Reimport applies the reviewed file through `Tools/author_depth.py`. The audit alone leaves content unchanged.

`./Himmel.ps1 HangarWalk` drives the character through both round trips, installation, boarding and departure with rendering disabled. The test keeps crew pursuit active and suppresses damage. `./Himmel.ps1 HangarReview` samples the same interaction code at fixed camera positions, accelerates machinery between shots and checks leaving checkout. Look for `HANGAR FLIGHT COMPLETE` in the log and compare `Saved/Screenshots/Hangar*.png` with the three concepts. Both modes are development-only.

`./Himmel.ps1 Review` runs an offscreen standalone game with a fixed time step. Inspect the crew, start, walk, bridge, roof and downward cloud captures in Saved/Screenshots against art/concept.png, art/decks.png and art/alpine-pass.png. It resets the run and exits after the captures. The review flag is compiled out of shipping builds.

## Sources and decisions

The original art, sound and terrain credits remain in [ASSET_REGISTRY.md](../ASSET_REGISTRY.md). The Pennine relief uses the existing elevation field sampled at 16 m near the route, with coarser sampling in the distance. The ship follows the same circuit as src/circuit.js. No marketplace content was added.

## Unreal development skills

Start with `~/.codex/skills/router/SKILL.md` from [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/88cd631ecabee53d1a5d0bdb3e05bfab095249a8). Open only the relevant `~/.codex/skills/<skill>/SKILL.md` files. These are local Codex skills, separate from the Unreal MCP plugin.

| Task | Installed skill |
| --- | --- |
| Native actors, game mode, character and HUD | `unreal-cpp-gameplay` |
| Controls and local-player mapping contexts | `unreal-enhanced-input` |
| Visual scripting and Blueprint integration | `unreal-blueprints` |
| Zombie AI and blackboards | `unreal-behavior-trees` |
| Niagara particle systems and weather effects | `unreal-niagara` |
| Cooking, staging runtime files and Shipping builds | `unreal-packaging` |

The C++ and input guides informed the separation of game mode, character and HUD and the two-axis movement and look mappings. The packaging guide informed staging the runtime crew files. The guides target UE 5.8, so check APIs against the installed 5.9 headers and verify changes with UnrealBuildTool and in-game captures. Use only free resources and assets, record provenance and tell the owner which guidance influenced the work.

## Crew and Alpine sources

The runtime reads three pose and geometry files from Content/CrewSource. Rebuild them from the original src/crew.js with Node 22 using Tools/crew_export.mjs and Tools/crew_weave.mjs. The same poses drive the idle, gait, windup, reach, flinch and falls. The source crew uses rigid sections, so Unreal interpolates those sections directly at runtime.

Run Tools/peaks.py in Blender background mode to regenerate the terrain and its texture from public/pennine.bin and public/alpine-detail.bin. Run Tools/cloud_field.py in Python with NumPy, Pillow and SciPy. Finally run Tools/author_front.py with UE Python and commandlet rendering enabled. It builds the materials in Content/Weather from Tools/front.hlsl and the exported maps. The script reuses already imported textures and meshes. Reimport those in the editor when changing the underlying images or FBX. The runtime substitutes the detailed mesh for the original editor preview and drives the cloud and mountain materials with the same flight position and heading.

## First-person equipment

The 12 numeric files in Content/Equipment follow the catalogue order in ShipRun.cpp. The camera owns a first-person mesh and two independently deforming gloves. The character reads pose data from the run without changing damage, timing or inventory. The material uses the vertex alpha channel for roughness.

### Blender review and staging

1. Run `node unreal/Tools/equipment.mjs` at the project root with Playwright Chromium installed. It writes the 12 meshes to `unreal/Intermediate/Equipment` and generates the atlas and browser reference sheet in Intermediate.
2. Run `Tools/gloves.py` in Blender 5.2 background mode. The included hand subset needs no network access. See [asset credits](../ASSET_REGISTRY.md#unreal-first-person-equipment) for its sources. The script writes three glove meshes alongside the other staged models and saves `Intermediate/FlightGloves.blend`. Scrub frames 1 through 16 to check the weighted rig. Unreal blends the two evaluated endpoints.
3. Run Blender from the unreal folder with `-b Intermediate/FlightGloves.blend --python Tools/review_gloves.py --python Tools/review_profiles.py`. Inspect the [four angles and three poses](Art/GloveAngles.png) and compare [profiles with the projected view](Art/Profiles.png). Both sheets regenerate in Intermediate. The sleeve ends are cropped in these inspection views.
4. After review, copy the approved binaries to Content/Equipment, the blend and review sheets to Art, and run `python Tools/check_equipment.py` from the unreal folder. Regenerate changed material assets with Tools/author_equipment.py in the Unreal Python commandlet.
5. Check materials and framing in Unreal. Add `-EquipmentReview` to the standalone `-ShipReview` arguments to capture the catalogue and recharge pose. This development gallery changes appearance only. Inventory and HUD stay on the starter cell.

[Editable rigs](Art/FlightGloves.blend) | [In-game comparison](Art/EquipmentReview.png)
