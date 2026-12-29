# SKYPULSE · Beyond the Storm
Single-player desktop flight adventure. Swing between failing sky engines, raid an airship and break the Leviathan's siphons to return power to the islands.

Three.js renders the world. Jolt Physics runs at 120 Hz for character collisions, moving decks, targeting and camera clearance. Its WebAssembly module is embedded for offline play.

Use Node 24 and a WebGL2 desktop browser with WebAssembly enabled. Run `npm ci`, `npm run dev`. Use `npm test`, `npm run build`, `npm run preview` and `npm run browser` with the preview running. Serve the contents of dist on static HTTP(S) hosting. No backend or accounts. Before submission test anonymously in a fresh browser profile.

WASD move, mouse aim, Space jump twice or hold to glide with wings, Shift sprint or air dash, E latch/release, left blade, right shoot, Q ability, F use, Tab gear, Esc pause. Move to refill Pulse.

Design, status, limitations, evidence and credits live in docs and evidence. Reference boards supplied with this project are design targets.

## Local release
Open **SKYPULSE.html** directly in a desktop browser, or visit the Vite preview at http://localhost:4173 while it runs. The standalone file embeds the same artwork, model, audio, fonts and code as the hosted build. Saves belong to a browser origin. A different URL or file location can have a separate slot.

## First flight
Run toward the gold marker. Aim toward a cyan ring and tap E while moving. Tap again to launch or let the tether release near the ring. Release W to brake in air. Land beside the beacon and press F. Hold the right mouse button while facing enemies. At the Crown, R tracks a moving weak point. Moving shots do more damage against the Leviathan. C dodges. If mouse capture fails, drag to look or use the arrow keys. T starts or restarts a timed course. Pause to leave a trial. New Game asks before replacing your slot.

## Rebuild and verify
- Run `npm run portable` to build dist and regenerate the self-contained file. Run `PORTABLE=1 npm run campaign` to play through it in Chrome with networking disabled.
- For Chrome end-to-end testing, start `npm run preview` after building. Run `npm run browser` then `npm run campaign` in a second terminal.
- Use `SHORT=1 node scripts/browser.mjs msedge` or substitute firefox or webkit. Playwright-managed test browsers can be installed with `npx playwright install firefox webkit`. Chrome and Edge tests use installed channels. On macOS give Firefox a writable profile home.
- For the dedicated playground start `npm run dev -- --port 5175`, then open /tests/course.html or run `node scripts/course.mjs`.
- Rebuild the character from the repository root using Blender 5.3 with `blender -b -P assets-source/runner.py`. This regenerates both the Blender scene and GLB.
- To recapture the trailer at the current balance, create an empty /tmp/spfootage, run `RECORD=1 node scripts/full.mjs` with preview running and then `bash scripts/trailer.sh`. Check frame cuts if input traces changed. Requires FFmpeg and libx264. Run `node scripts/manifest.mjs` to refresh the file inventory.

## Publication
The hosting ZIP has index.html at its root. Extract to a static HTTPS site preserving assets and licenses. Serve JS as JavaScript and GLB as model/gltf-binary. Allow WebGL, audio on gesture and pointer capture in any embed. Check a fresh signed-out profile and repeat a full campaign on the final URL. There are no server keys or submission forms in the client. See [release notes](docs/RELEASE.md) before entering the competition.
