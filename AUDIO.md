# Audio sources and review

Himmelsturz 0.7.0 bundles 31 clips under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Each original pack is available for free. The runtime makes one same-origin request for the compressed bank. The Windows version includes that file in its archive and plays without a network connection.

| Clips in src/clips.json | Creator and original download page | Material selected |
| --- | --- | --- |
| shot1–4, thump1–4 | Eldritch Grim, [Impacts/Gun/sfx](https://opengameart.org/content/impactsgunsfx) | Gunshot 1–4 and Pistol 1–4 |
| voice0–6 | Darsycho, [Zombie moans](https://opengameart.org/content/zombie-moans) | Seven portions of darsycho__zombie-moans.ogg |
| L1–3, R1–3 | Fantozzi, edited by qubodup, [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | Six Stone steps from the FLAC set |
| lock, close, slam, open, snap, door, clunk, ring, drop | rubberduck, [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | First takes of lock_open, metal_close, metal_slam, metal_open, wood_breaking, door_open, wood_slam, metal_hit and wood_falling |
| motor | YCbCr, [Generator (loop)](https://opengameart.org/content/generator-loop) | Trimmed with a crossfade across the loop seam |

The clips were trimmed, downmixed to mono, resampled to 44.1 kHz, high-pass filtered at 34 Hz, normalized and packed into src/airship.ogg with 100 ms spacing. The cue sheet gives offsets and lengths in seconds. In-game mixing adds variation, spatial placement, distance falloff and dynamics control.

The game synthesizes five distant thunder rolls from seeded, filtered noise. Each strike variant sets the travel delay, stereo position and timing of the echoes. Deck transitions gradually muffle the roll as the player moves into the ship. The game generates these sounds locally using original code without external recordings.

## Adding effects

1. Verify the license on the creator's page and inside any archive, including upstream recordings. Record the source and adaptations here. Prefer CC0 for files redistributed in the public repository.
2. Listen to individual takes and compare alternatives. Check for clipped transients, background voices, noise and looping seams. Trim dead air and fade cuts. Match levels by ear in context.
3. Run `node tools/audio-test.js` after installing Playwright Chromium. It checks every clip for signal, renders a stereo sequence through the game mixer, checks peaks and mute, and writes a mono listening copy to review/Mix.wav. It also compares the delayed thunder and its tail on the bridge and in the engine room. Listen to several runs because voices and impacts vary.
4. Verify the first encounter in Electron. Check that hits are distinct from misses, defeats match their marker, recharge is audible, the master volume works and pause silences playback. Use the headset or speakers used for playtesting when evaluating stereo direction.
