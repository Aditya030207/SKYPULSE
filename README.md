# SKYPULSE · Beyond the Storm
[Play SKYPULSE on GitHub Pages](https://aditya030207.github.io/SKYPULSE/) · Desktop with keyboard and mouse

## The Ninth Bell

Eight bells ring across nine islands. Ily, keeper of the missing bell, has locked a gate from the inside. Her brother Idris needs a runner to find out why. The trail runs through the markets, rooftops and guarded squares of all nine cities to the heart of the Storm Leviathan.

Choose **Start story**, pick Lyra or Cael and **Enter kingdom**. Press **F** to speak to Idris on the launch deck. Accept his request, follow the gold marker to the western rooftop, destroy the drone and land inside the gold ring. Press **F** to ride the updraft to Emerald Expanse. Press **Space** to break away. Read the recovered transmission in the journal. Hold **E** to swing in the city. Within an expedition, tap **E** to attach or release.

[Meet Idris](evidence/53-idris.jpg) · [Ride the updraft](evidence/58-current.jpg) · [Board the patrol ship](evidence/59-patrol.jpg) · [Fight the Leviathan](evidence/60-storm-leviathan.jpg) · [Story routes and objectives](docs/LEVEL_DESIGN.md)

- **J** opens your journal in the kingdom. Review discoveries, follow a local request in **Free roam** or turn **Track story** back on. **Tab** opens the city map, where you can travel to another district or drop to street level. You can also cross the bridges on foot.
- All 20 routes, moving ships and boss arenas sit above the nine cities in the same world. Step off a route and glide back down, or use **Street level** on the map. Follow the gold marker back to the current to resume from your checkpoint. Completing one pays 75 XP and reveals the next contact.
- The story and free roam share one world and profile. An unfinished pre-story campaign resumes at its saved checkpoint. The old campaign slot stays intact. Players who had already won can start the mystery with their existing city progress. Earlier victories and recovered seals count toward new requests.

![The nine city skylines rendered in the game](evidence/52-nine-isles.jpg)

Three.js renders the world. Jolt Physics runs at 120 Hz for character collisions, moving decks, targeting and camera clearance. Its WebAssembly module is embedded for offline play.

Use Node 24 and a WebGL2 desktop browser with WebAssembly enabled. Run `npm ci`, `npm run dev`. Use `npm test`, `npm run build`, `npm run preview` and `npm run browser` with the preview running. Serve the contents of dist on static HTTP(S) hosting. No backend or accounts. Before submission test anonymously in a fresh browser profile.

## Open World · The Nine Isles

![Lyra in the hero selector](evidence/48-lyra.jpg)

[Cael](evidence/49-cael.jpg) wears a reinforced shoulder guard and a short beard. Lyra’s ponytail settles behind her neck at rest and separates into strands as she gains speed. Use **Full body** and **Rotate** to inspect the layered jackets and flight gear. [Three residents at High Aurel](evidence/50-street.jpg) show the glasssmith’s goggles, the archivist’s spectacles and the courier’s cap.

Choose **Visor down** to inspect the flight gear. In play, the visor lowers automatically for flight and combat. Use **Tab** and choose street level to meet the residents. Visit High Aurel and Blackglass to compare the market in sun and twilight. The top two quality settings add reflections on the paving. The runners and nearby residents use [adapted CC0 MakeHuman face assets](public/licenses/makehuman.txt).

[A local delivery](evidence/57-market.jpg) · [A market handoff](evidence/56-handoff.jpg) · [Ember Quay workshop](evidence/55-kiln.jpg)

Pick Lyra or Cael and explore a kingdom spanning 1,542 metres on each axis. Its nine islands have 807 buildings, 12 inter-island bridges, 44 elevated walkways and 3,693 fixed grapple points. The nine districts have 144 residents each. Each launch deck has one stationary guide. The other 143 residents work or walk at street level. Airships circle the towers and machines guard the roofs. Only residents within 92 metres in the current district are drawn. Find 45 seals and deliver nine letters. Press F to ask the local guide about the district. Tab opens the map. Choose a district, go to street level or use **Track beast** to start 16 metres from a surviving creature. The red dots on your radar mark these creatures and the mint diamond marks the guide.

| District | Landmark | Guide | Creature | Encounters |
|---|---|---|---|---|
| Mistwatch | Beacon piers | Sena | Fog ray | 1 |
| Starfall Abbey | Astral orrery | Elio | Moon moth | 2 |
| Copper Reach | Wind foundries | Juno | Copper scarab | 2 |
| Verdant Court | Hanging groves | Neve | Briar stag | 1 |
| High Aurel | Sun court | Idris | Crown gryphon | 1 |
| Dawnmarket | Silk bazaars | Meera | Silk viper | 2 |
| Blackglass | Obsidian needles | Rune | Shard drake | 3 |
| Ember Quay | Kiln district | Bran | Cinder hound | 2 |
| Rosewater | Lotus baths | Sora | Lotus wisp | 1 |

At the outer edge of the Nine Isles, [Map limit reached](evidence/51-limit.jpg) appears and the runner stops moving outward. You can turn back or travel along the rim. Crossings between districts remain open.

Watch the stalls south of each palace. A customer approaches, replies to the merchant and carries the parcel away. Craftspeople tend plants, work metal or check lanterns with a partner. Approaching a speaker and pressing **F** interrupts the exchange. Each city has 25 paired routines alongside the independent walkers.

There are 54 optional local jobs, one per trade in each district. The Guardian stays in the court until you approach or attack. Talk to residents to find work, or speak to a guide twice. Carry goods, break a patrol, hunt local creatures or retrieve a seal. Report to the marked market stall for 65 XP. You can carry one local job at a time. Couriers also offer nine intercity letters. Injured runners can ask an herbalist to heal them.

### Combat and district levels

The map shows the enemy level in each district. Start at High Aurel (level 1) or Dawnmarket (2). Mistwatch (3), Verdant Court (4) and Starfall Abbey (6) give room to practise. In Rosewater (8), Copper Reach (9), Ember Quay (12) and Blackglass (14), rooftop drones add a spread on every third attack. Enemy levels stay fixed as you improve.

Lines show the paths of shots and charges. A semicircle marks a sweep and a full circle marks a blast. When the warning turns red, sidestep with **A** or **D** and tap **C**. Move clear of the circle before a blast lands. Watch the dash cooldown under your health. Attacking an enemy in recovery deals 35% extra damage at level 1. Every player level adds two percentage points, reaching 65% at level 16. Both pilots share the bonus.

The Guardian plants its feet before a sweep. Dash across the red arc and strike as its fist passes. At 55% health its armor breaks. When both fists rise, wait for **Jump** and clear the expanding ring. Attack while the Guardian is crouched.

A single raised gauntlet leads a shot. Watch the Guardian’s shoulders twist before a sweep. Stag antlers move across the same warning arc. The Hound lowers its chest before pouncing. Bystanders duck near attacks and resume their routes when the danger passes. They take no damage.

![The Guardian sweeps across the plaza in High Aurel](evidence/46-sweep.jpg)

### Open World controls

| Input | Action |
|---|---|
| Mouse and WASD | Look, aim and move |
| W + hold E | Take a line, then release E to launch. Press again for another swing |
| Space | Jump or kick away from a wall. Hold while descending to glide |
| Shift / Z | Sprint or climb faster / walk |
| Q / C | Dive / dash |
| Left / right mouse | Blade combo / light weapon |
| R / F | Lock on / talk to a nearby resident |
| I / Tab | Open the Armory / district map and pause menu |
| J | Story journal, recovered signals and tracking |

Try a dive at High Aurel. Sprint off the launch tower, hold Q until the street is about 50 metres below, then hold E while looking down the avenue. The line takes time to reach a wall or roof. Release as the line pulls you upward, or keep holding to seek another anchor after you pass it. The speedometer, wind and camera respond to vertical and horizontal speed. For a free swing, keep E held and release movement. Press forward to engage the reel again. Hold Space on the descent and look down to gain speed or up to trade speed for height. A fast Q dive into the ground ends in a shoulder roll. Reduced motion disables the brief impact pause, camera kick, rolls, speed optics and trails.

### Light weapons

Press **I** for the Armory. Both runners share unlocks. Hold the right mouse button to fire. The colored arc around the reticle shows the time until the next shot. The Barrel upgrade multiplies each weapon’s base damage by 1.5 before stat and enemy modifiers.

| Unlock | Weapon | Best use |
| --- | --- | --- |
| 1 | Raycaster | A single, steady bolt for aimed shots |
| 2 | Prism Fan | Keep a group in the cone to split three rays across visible targets |
| 4 | Sun Lance | Line up as many as three enemies. A shield or solid wall stops the bolt |
| 6 | Starweaver | Rapid shots follow a moving target while it stays in sight and within the steering cone |

### Runner motion

Start in High Aurel and hold Shift while moving to stretch the stride. Turn while sprinting to bank, jump again in the air to flip, or jump from a wall for a sideways kick. A blade finisher can send a Guardian or Sentinel tumbling. Both pilots use [retargeted human movement](public/licenses/motion.txt). The existing loadouts, controls and level layouts are unchanged.

### Open World tuning

Edit [REALISM_CONFIG](src/realism.ts) and reload the game. The `portrait` section controls lighting, hair movement, fabric finish and nearby face detail. The `boundary` section sets the stopping distance from the outer edge and the warning distance in metres. Rebuild the portable version with `npm run portable`. The same object controls both runners.

| Sections | What changes |
| --- | --- |
| `rope`, `flight` | Cable shape, constraint response, assisted swing, glider drag and lift |
| `parkour`, `surfaces` | Jump windows, vault clearance, slide grip and bounce |
| `reflection`, `atmosphere` | District probes, glass and wet roof finishes, fog and shafts |
| `camera`, `optics` | FOV boost, roll and edge effects |
| `actors` | Crowd stride and reactions, heavy and creature movement, strike timing, impact and recovery poses |
| `arsenal` | Weapon spread, guidance, piercing, muzzle flashes, recoil, tracers and sound |
| `animation` | 15 independent switches and gait, cloth, jump, strike and fall parameters |
| `skyways` | Route altitude, lane spacing, visibility, lift speed and checkpoint approach |
| `life` | Dialogue and gate distances, glass lighting, city detail range, exchanges and story rewards |
| `motion`, `particles`, `audio` | Landing dip and shake, impact ticks, trails, wind and grapple sounds |

Use `animation.enabled[1]` through `animation.enabled[15]` in the order shown in the config. Index zero is unused. Set any entry to false to disable that layer. Rebuild capture samples only if editing the motion data. Run `node scripts/retarget.mjs /path/to/bvh-folder` with the eight source files listed in the motion credits. [Run the pose comparisons](docs/TEST_PLAN.md#runner-animation) to review both pilots.

Run `node scripts/realism.mjs` to check the renderer and audio in headless Chrome. Set `CHECKDIR` to save frames.

Walk into a wall to climb. A fast approach gives a stronger first push up the wall. Take a letter to the palace terrace in the marked district. Each new district after the starting one grants 40 XP, a machine grants 60 XP, a beast grants 90 XP once, a guardian grants 130 XP, a seal grants 100 XP and a delivery grants 150 XP. Every 100 XP unlocks a level and two points up to level 16. Both heroes share one profile. Reassign points for free in the Armory. Expeditions carry your hero, weapons and stats across the gate. Fragments, Pulse upgrades, time records and checkpoints stay with the expedition route.

Escape pauses play and frees the mouse. Press Escape again to return to the same spot. If the browser blocks mouse capture, click once to recapture or press a movement key. Arrow keys and dragging also turn the camera. A lethal hit in the kingdom plays a brief collapse before the runner returns to the last district gate with their XP.

The grapple uses a powered reel. The runner reaches with the hand nearest the selected side and banks when you steer through a turn. Holding a movement direction adds steering and lift. With movement released the cable only constrains the outward motion. A wall hit releases it before the climb begins.

Three.js draws the hero meshes with environment reflections and approximate skin scattering. Hair guides and both scarf tails use a pinned 90 Hz strand simulation. The three higher graphics presets add film grain and Open World fog sampled along camera rays. The lowest preset uses distance fog and skips the extra rendering pass.

Use `node scripts/realm.mjs`, `node scripts/districts.mjs` and `node scripts/controls.mjs` to check the production preview. Add `PORTABLE=1` for the standalone build with networking disabled. The Blender generator in assets-source/runner.py builds Lyra by default. Pass `-- --cael` after the script path for Cael. Hair and scarf movement run in src/art/wind.ts.

## Expedition controls

WASD move, hold Z to walk, mouse aim, Space jump twice or hold to glide with wings, Shift sprint or air dash, E latch/release, left blade, right shoot, R toggle target lock, Q ability, F use, Tab gear, Esc pause. Move to refill Pulse.

Design, status, limitations, evidence and credits live in docs and evidence. Reference boards supplied with this project are design targets.

## Local release
Open **SKYPULSE.html** directly in a desktop browser, or visit the Vite preview at http://localhost:4173 while it runs. The standalone file embeds the same artwork, model, audio, fonts and code as the hosted build. Saves belong to a browser origin. A different URL or file location can have a separate slot.

## First flight
In the kingdom, leave the launch deck facing the gold marker. Hold Space during the descent to glide. Aim toward the rooftop and release Space above it. Use the right button for light attacks. After the drone falls, touch down by the gate and press F.

On the first expedition, aim toward a cyan ring and tap E while moving. Tap again to launch or let the tether release near the ring. Release movement over solid ground to brake as you descend. A cyan circle shows the landing surface below you. With Glide Wings deployed, look down to gain speed or up to slow your descent. Watch for orange attack lines and dodge after the aim locks. Tap F beside the beacon as you land. The game remembers a tap up to 0.34 seconds before touchdown. Hold the right mouse button to fire. R toggles target lock and E releases it when grappling. Nearby threats take priority over distant drones. At the Crown, R tracks a moving weak point. Moving shots do more damage against the Leviathan. C dodges. On a platform, a locked sideways dodge travels a shorter distance so you can brake before the edge. Air dashes keep their full reach. If mouse capture fails, drag to look or use the arrow keys. T starts or restarts a timed course. Pause to leave a trial. New campaign asks before replacing your slot.

### The Storm Leviathan

Press **R** to track a siphon. They alternate shots and delayed blasts. Move out of the outer circle before the inner ring closes. When the second siphon breaks, the camera follows the central iris. The core takes damage once the armor retracts. Jump when the wave cue turns red, then fire while strafing to hit the exposed core. After the Leviathan falls, use **F** at the gold beacon.

![Jumping the Leviathan’s shockwave as the core winds up a spread](evidence/37-leviathan.jpg)

## Rebuild and verify
- Run `npm run portable` to build dist and regenerate the self-contained file. Run `PORTABLE=1 npm run campaign` to play through it in Chrome with networking disabled.
- For Chrome end-to-end testing, start `npm run preview` after building. Run `npm run browser` then `npm run campaign` in a second terminal.
- Use `SHORT=1 node scripts/browser.mjs msedge` or substitute firefox or webkit. Playwright-managed test browsers can be installed with `npx playwright install firefox webkit`. Chrome and Edge tests use installed channels. On macOS give Firefox a writable profile home.
- For the dedicated playground start `npm run dev -- --port 5175`, then open /tests/course.html or run `node scripts/course.mjs`.
- Rebuild the character from the repository root using Blender 5.3 with `blender -b -P assets-source/runner.py`. Run `blender -b -P assets-source/utopia.py` to regenerate the capital, scout and mechanical guard. Each script exports an editable Blender scene and a GLB.
- To recapture the trailer at the current balance, create an empty /tmp/spfootage, run `RECORD=1 node scripts/full.mjs` with preview running and then `bash scripts/trailer.sh`. Check frame cuts if input traces changed. Requires FFmpeg and libx264. Run `node scripts/manifest.mjs` to refresh the file inventory.

## Publication
GitHub Pages serves a separate gh-pages branch. A source change needs a new build and a deliberate Pages update. Use `URL=https://aditya030207.github.io/SKYPULSE/ npm run campaign` to verify a release. The hosting ZIP has index.html at its root. Extract to a static HTTPS site preserving assets and licenses. Serve JS as JavaScript and GLB as model/gltf-binary. Allow WebGL, audio on gesture and pointer capture in any embed. Check a fresh signed-out profile and repeat a full campaign on the final URL. There are no server keys or submission forms in the client. See [release notes](docs/RELEASE.md) before entering the competition.
