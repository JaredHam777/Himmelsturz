# Himmelsturz playtests

- Use the Electron app as the default playtest launcher. Build with `npm run package:win` and verify with `npm run test:win`. Keep the executable path stable for the Windows desktop shortcut.
- Keep the browser build compatible with GitHub Pages. Run the gameplay regression and production build before publishing changes to origin/master, then check the remote commit and Pages deployment.
- Prepend player-facing release notes in src/changelog.json. Keep prior entries.
- Create concept art before implementing new scenes. Inspect the in-game camera renders and compare them with their concept references.
