# Himmelsturz playtests

## Unreal Engine 5.9

- Use Blender armatures and blended skin weights for smooth character deformation, including first-person arms and zombies. Check geometry from multiple angles and poses in Blender before import. Use Unreal for material and in-game camera checks. Reserve rigid pieces for hard props and accessories.

- For the active Windows rewrite, start with the [Unreal development skills](unreal/README.md#unreal-development-skills). Read `~/.codex/skills/router/SKILL.md` and load only the guides relevant to the task. Tell the owner when a guide influences a decision.
- Use free resources and assets only. Preserve running sessions and inspect actual in-game renders. Follow the [Unreal review](unreal/README.md#review) and [packaging instructions](unreal/README.md#local-play) for this target.

## Original browser and Electron builds

- Use the Electron app as the default playtest launcher. Build with `npm run package:win` and verify with `npm run test:win`. Keep the executable path stable for the Windows desktop shortcut.
- Keep the browser build compatible with GitHub Pages. Run the gameplay regression and production build before publishing changes to origin/master, then check the remote commit and Pages deployment.
- Prepend player-facing release notes in src/changelog.json. Keep prior entries.
- Create concept art before implementing new scenes. Inspect the in-game camera renders and compare them with their concept references.

## Continuing Operation Airship Polish

- Read DEVELOPMENT_STATE.md, BACKLOG.md and QUALITY_GATES.md on recovery. Follow PLAYER_FEEDBACK.md for regression concerns, GAME_DESIGN.md and ART_DIRECTION.md for intent, and ASSET_REGISTRY.md for provenance.
- The owner requested parallel GPT-6.2 Sol implementers. Give each a fresh, bounded brief and separate files. Keep integration and independent review with the lead.
- Preserve any running player session. Use the hidden Windows candidate checks in QUALITY_GATES.md during unattended work. Record whether the desktop shortcut is current.
