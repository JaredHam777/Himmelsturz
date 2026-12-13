# Himmelsturz playtests

- Use the Electron app as the default playtest launcher. Build with `npm run package:win` and verify with `npm run test:win`. Keep the executable path stable for the Windows desktop shortcut.
- Keep the browser build compatible with GitHub Pages. Run the gameplay regression and production build before publishing changes to origin/master, then check the remote commit and Pages deployment.
- Prepend player-facing release notes in src/changelog.json. Keep prior entries.
- Create concept art before implementing new scenes. Inspect the in-game camera renders and compare them with their concept references.

## Continuing Operation Airship Polish

- Read DEVELOPMENT_STATE.md, BACKLOG.md and QUALITY_GATES.md on recovery. Follow PLAYER_FEEDBACK.md for regression concerns, GAME_DESIGN.md and ART_DIRECTION.md for intent, and ASSET_REGISTRY.md for provenance.
- The owner requested parallel GPT-6.2 Sol implementers. Give each a fresh, bounded brief and separate files. Keep integration and independent review with the lead.
- Preserve any running player session. Use the hidden Windows candidate checks in QUALITY_GATES.md during unattended work. Record whether the desktop shortcut is current.
