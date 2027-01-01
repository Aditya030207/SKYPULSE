# Gates
Use Vitest for deterministic trajectories, jump windows, grapple, energy, blocking, deck travel, damage and progress. Repeat campaign via simulated inputs. Use Playwright against preview for cold start, control events, pause, resume, settings, save/load, failure requests and screenshots. Review lighting, aim, player read and frame pacing. Manually stress interrupted lock, resize, muted sound, checkpoint retries, repeated region loads, trial records and ending. Record coverage and gaps separately.

## Recorded results
137 Vitest checks pass. Six tests cover the four outer streets, inward movement, a corner dash, tangential flight and travel between districts. Three checks cover pedestrians crossing the camera, vertical separation and per-resident expressions. Five playtest regressions check early terminal input, expiration of that input, braking only over a landing, close-range target selection while strafing and camera recovery after a fall. New tests cover the 20 layouts, a complete input replay, legacy save positions, terminal persistence, walking and braking, flight control and drone reaction windows. Jolt regressions cover high-speed wall slides, underside impacts, moving lift raycasts and repeated physics world disposal. The patrol ship test checks both boarding lanes for continuous contact and less than 5 mm of drift over 700 steps. Coverage includes identical swing trajectories under 30/60/120 Hz display grouping, occlusion, rapid latch spam, moving decks on both axes, camera transforms at large coordinates and steep pitch, projectiles, shields, cooldowns, powers, save rejection and migration, upgrade accounting, checkpoint recovery, all 20 levels, trial and record retention, boarding-lane stability and boss phase restoration.

In an earlier interactive Chrome run, the agent chose keyboard and mouse inputs between rendered frames with a paused clock. This covered the first relay, grappling, strafing against the Guardian, checkpoint recovery, gliding and the opening sluice in Ribbon Falls.

The real-time browser tests check pointer state, control remap, opening movement and interaction, pause, inventory, graphics, storage and trial launch. The Chrome story replay starts with empty storage. It accepts Idris’s request, glides to the target, shoots the drone, rides the beacon current and plays Emerald Expanse. For the next 19 expeditions it loads an entrance fixture with alternating heroes, the matching city and the previous result. It drives each route with synthetic inputs, observes the ending and checks the journal count after every discovery. Run against the build with `npm run campaign` and repeat offline with `PORTABLE=1 npm run campaign`. See evidence/campaign.json and evidence/campaign-offline.json.

The city tests in tests/story.test.ts place the player at each contact and objective, resolve enemies through the combat code and check all 20 gates, 54 local requests, old saves and one-time XP. These are simulated encounters. tests/life.test.ts checks mutual partners and ground clearance across all nine cities, parcel ownership and conversation interruption. The court test checks that guards stay idle near the stalls until approached or hit. Run `node scripts/market.mjs` to walk a delivery from the gate to Vesper, overhear a conversation and switch back to the story. The captured skylines are in [the nine-isle contact sheet](../evidence/52-nine-isles.jpg).

Regression history includes overshooting the first gap, gaining energy through repeated latches, a collision with the Three.js pivot field, vertical platform jitter and camera penetration while looking up. All corresponding checks now pass. Unverified work includes a physical human playthrough, every combination of bindings and skills, every side route, prolonged background tab suspension, a long-duration heap stress run, Safari and human judging conditions.

## The Nine Isles
The Open World tests check city travel, physics and character progress. The dive checks measure vertical speed, an early cancelled hook, a full catch and a second automatic anchor. Landing tests cover all 44 elevated crossings. Chrome replay starts with no save, swings to a palace seal, spends two points separately on physical damage and light power, equips Nightfall, Prism Fan and Swift, fights the guardian, changes to Cael, visits all nine districts and reloads. The test confirms the shared profile survives and launching the campaign preserves it. The standalone replay runs with networking disabled. See evidence/realm.json and evidence/realm-offline.json. Interactive browser checks used timed keyboard and mouse input with pauses between actions. The full set of collectables, all 69 opponents and every possible route between the towers have not been played manually.

## Character and district checks
- Use `node scripts/districts.mjs` to exercise the Three.js preview, toggle the visor, rotate the model, speak to all nine gate guides, track each local species and defeat the Crown gryphon. Repeat with `PORTABLE=1` to block network requests.
- Physics tests cover a slack tether, a passive catch, energy during a controlled dive, wall release, climbing from a street, kicking away from the wall and changes in wind during long frames.
- The route check samples the 1,296 residents against district buildings. Other tests check that all 15 encounters have an unobstructed starting position, one-time XP and saved defeat flags.
- Use `node scripts/controls.mjs` to check Escape twice, a denied capture request, the recovery click, loss of browser capture, a lethal gryphon hit and the return to the tower. The denial is simulated deliberately. The encounter uses gameplay inputs and waits for actual enemy damage.
- The gait tests verify ankle placement and stance travel across different body scales. Additional tests check steering energy through a quarter turn and XP preservation after a lethal hit.
- The earlier M4 Chrome check sampled 90 frame intervals per location at 1280 × 720, stationary at the High Aurel gate and street. A development build with the new effects averaged 58.7 to 60 FPS across those eight samples. This does not measure the whole kingdom or predict performance on other devices.


## Face and street rendering

The current build was checked in isolated headless Chrome with pointer capture disabled. Both pilot portraits, visor positions, street crowds and district lighting were inspected at gameplay resolution. The district test spoke to all nine guides and checked the nine species. The web and offline Open World tests preserved the same shared gear, points and XP after changing pilots. A separate 1280 × 720 street check ran all four graphics presets without browser errors. It sampled 50 animation frames at a fixed camera position per preset. This short check does not predict sustained frame rates in flight or on other devices.

## Attack simulations

The encounter tests cover attack warnings for each hostile machine class, an aerial charge from seven metres, a sidestep during the Crown gryphon attack, a Warden blast that stays on its marked spot, wall occlusion, sweep orientation, and fixed district ranks. At level 1, a 40-point hit against an exposed, unshielded enemy deals 54 damage. At level 16 it deals 66. The offline and live campaign replays use simulated input.

## Boss and minion playtest

I used isolated Chrome checkpoints with pointer capture disabled. I chose movement, lock, jump, dash and attack inputs from the rendered frames. The playtest covered the street and campaign Guardians, Drone, Warden, Ravager, Crown gryphon and the Leviathan. The full 20-level run uses a separate automated replay.

- Approach the street Guardian with target lock. Check that strafing still works at contact. Dash as the fist crosses the red sweep, then land a counter. Break its armor and jump the slam. Check that the Guardian drops before disappearing and only awards XP once.
- Sidestep the Warden’s shrinking fuse. Check that lightning lands on the marked ground and the runner takes no damage outside the outer ring. Check the [impact frame](../evidence/36-lightning.jpg).
- Dodge the gryphon toward a shop wall. The close view should keep the gryphon visible until the camera can pull back.
- Destroy both siphons. Check that the central shutters open before the core can take damage. Jump on the red prompt. The health bar should remain full if the other attacks missed. Finish the core and verify that the wave clears, the Leviathan falls and the beacon becomes usable. Reloading a completed checkpoint must leave the arena clear.

The 14 tests in `tests/bosses.test.ts` exercise contact spacing, wind-up and follow-through, stagger, shockwave timing, a single blast impact, defeat, minion poses, attack order, weak-point targeting, invulnerability, melee knockback and the range of locked sidesteps.

A [locked sidestep in the Stormbelt](../evidence/38-sidestep.jpg) previously left the camera inside a bank of crystals. Replaying the same dodge after the fix kept the runner on the platform with 100 health and the Ravager visible through recovery.


## Open World realism

The 14 cases in `tests/realism.test.ts` cover Verlet slack and tension, passive release, lift and drag, ground material response, clear and blocked mantles, jump timing, vertical braking, impact ticks, interruption, reduced motion and audio events.

`node scripts/realism.mjs` creates a separate page and places the runner in controlled dives, glides and landings. It checks the quality presets, fog at two heights, cached reflection textures, FOV, reduced motion, rope load, wing trails, wall dust, concrete landing and a metal slide. OfflineAudioContext renders wind, urban rumble, cable strain and latch cues into memory for signal checks. These fixtures are separate from the input-only campaign and Open World runs.

## Runner animation

Run the following commands sequentially from the repository root. Each launches a separate headless browser with sound and pointer capture disabled.

```sh
CHECKDIR=/tmp/sky-original node scripts/motion.mjs on=none
CHECKDIR=/tmp/sky-lyra node scripts/motion.mjs
CHECKDIR=/tmp/sky-cael node scripts/motion.mjs cael
```

The fixture renders one second per sheet, ten frames across and six rows down. The trajectory inputs are controlled samples for the existing pilot rig. The harness checks joint positions and stance travel, while `scripts/realism.mjs` covers the in-game camera, the full dive roll with hand contact and a lethal blade strike against the actual Guardian model. The synthetic hands and blow sheets isolate the runner and omit the view's roll and enemy layers.

The original 15 Lyra sheets matched the disabled build byte for byte. At 4.71 m/s the highest sampled joint movement relative to the runner was under 10 cm per frame. World-space swing foot travel reached 17 cm per frame. The tests distinguish motion across the scene from motion relative to the root. The [sample results](../evidence/motion.json) report both. These checks use a fixed 60 Hz sample clock and do not guarantee display frame rates.

The existing rigs have rigid gloves. The solver can plant wrists but cannot articulate fingers. The body solver is visual and runs on the defeated Guardian or Sentinel's horizontal deck. It has joint and floor constraints and does not simulate contact with other characters or railings. The campaign keeps its own traversal rules.

## Residents, bosses and minions

Run `node scripts/actors.mjs` to exercise twelve staged scenes in headless Chrome with pointer lock disabled. Add `CHECKDIR=/tmp/sky-actors` to keep stills. Add `RECORD=1` to also write a 30 fps sequence of 680 frames. The harness uses the live game simulation with fixed starting positions, cooldowns and health to isolate specific moves. Alternate camera angles show foot and hand contact. The Viper, dodge and Leviathan views use the play camera. The full campaign test separately plays from a fresh save.

- A [plaza resident](../evidence/45-brace.jpg) stops, turns, braces near a blade and recovers. Bystanders have no damage state.
- The [Guardian sweep](../evidence/46-sweep.jpg) hits the stationary runner. The jumping runner clears the slam. A projectile finishes a weakened Guardian. The collapse uses the same solver in both modes. Reduced motion skips the physical fall.
- Watch the drone bank, the Viper launch a spread, the stag swing its antlers and the [Cinder Hound](../evidence/47-pounce.jpg) spring forward. A lateral dodge avoids the Gryphon.
- The Crown checks aim at the moving siphon and the exposed core. Both take projectile damage. Review the separate turbine, jaw, fin and tail responses.
- `tests/actors.test.ts` checks recoil, canceled warnings, step timing, threat recovery, directional knockdown and camera clearance. `REALISM_CONFIG.actors` groups the new pose controls. Damage, hit tests, AI cooldowns and movement rules remain in the combat simulation.

## Character models and map edge

Run `CHECKDIR=/tmp/portraits node scripts/portraits.mjs` for WebGL inspections in a separate headless browser. This places the player on the eastern street in Dawnmarket and sprints toward the edge. The runner should stop at the configured limit with [the warning visible](../evidence/51-limit.jpg). Turn back to clear it. The test then uses a staged camera in High Aurel to check facial geometry, eye and smile targets, per-instance data and all six outfits.

- Compare [Lyra](../evidence/48-lyra.jpg) and [Cael](../evidence/49-cael.jpg) at both camera distances, then rotate with visors up and down. Check for exposed scalp, detached shoulder trim and hair passing through the lenses.
- In the [street lineup](../evidence/50-street.jpg) check the glasses, hairline, coat seams and belt. Use the plaza and walk scenes in `scripts/actors.mjs` for moving arms, foot contact and brace reactions.
- Both GLBs retain their earlier joint hierarchy, pivots and orientations. Head widths changed with the face sculpts. The two rigs remain the bases for the crowd’s near faces. Larger groups use a simpler head beyond the configured camera distance.

## Hero motion and light weapons

Run `node scripts/motion-check.mjs` with Chrome installed. This drives both pilots at alternating 13, 21, 14 and 19 ms frame intervals in an isolated 1080 × 608 WebGL view. The reported head and forearm values are peak absolute changes in vertical pixel displacement between successive frames. They measure abrupt motion in this replay. A separate synthetic clearance sequence checks that crossing the camera hide threshold repeatedly produces just one hide and one reveal. No instrumentation ships with the game.

Run `npx vitest run tests/arsenal.test.ts` to check upgrades, spread, penetration, shields, solid cover, tracking, stopping after fire and hitstop interpolation.

### Swing and combat visibility

The second part of `node scripts/motion-check.mjs` drives each hero from High Aurel through a sprint, dive, two catches, release and wall climb. It then engages the street Guardian with lock-on, ranged fire, a blade combo and strafing. At 60 Hz the script checks joint rotation between successive frames and counts blade draws. At selected frames it compares a 96 × 96 pixel patch around the projected hips against the same draw without the hero. A visibility flag alone missed a spire completely covering the character.

- [Obstructed wall run](../evidence/61-spire-before.jpg) and [the same frame with the foreground cutaway](../evidence/62-spire-after.jpg)
- [Blade sweep against the Guardian](../evidence/63-backhand.jpg)

## Enemy contact and recoil

Run `node scripts/actors.mjs` for staged encounters using the game clock in headless Chrome. Each accepted hit must have a contact point near the runner. The Guardian sweep, stag, hound and unopposed drone each hit once. Jumping across the slam and dashing out of a dive must produce no hit. The isolated Leviathan scenes start without checkpoint immunity to expose the first projectile. The campaign retains its normal spawn protection.

`tests/actors.test.ts` checks the committed half-disc from either side of its boundary, a shot grazing the runner between ticks, immunity, a near miss and loss of attack energy on a lethal interruption. Recoil timings, sweep dimensions and contact effects are under `REALISM_CONFIG.actors`.

## Boss phase coverage

Run `node scripts/boss-run.mjs` for the nine city courts. The script stages an encounter ten metres from each Guardian and uses shooting, a backward dodge and forward movement through both armor thresholds and defeat. Set CHECKDIR for stills and RECORD=1 for a 30 fps image sequence. WARDS accepts comma-separated district indices. The script uses a separate headless browser. Run the campaign suite for the five mission Guardians and Storm Leviathan. See [the field guide](BOSSES.md) for attack tells.

## Guardian geometry

Run `ALL_POSES=1 CHECKDIR=/tmp/guardian-poses node scripts/guardian-check.mjs`. This renders idle, sweep contact, slam contact and hit poses on the same city proxy in a separate headless browser. The camera is staged and the hero is hidden for inspection. Each model must have a distinct geometry and part count pair, finite joint matrices, different transforms for each pose and no vertex deeper than 8 cm below the floor at the sampled instants. This samples 56 poses, not continuous collision detection. Use the court fights and campaign tests above to exercise the gameplay camera and real damage timing.

## Boss contact
Run `node scripts/contact-check.mjs` in the WebGL test environment to compare standing and dashing through each of the 14 Guardian sweeps in a common plaza. Expect one contact while standing and full health after a timed dash. Use `node scripts/boss-run.mjs` for the nine court fights and `node scripts/actors.mjs` for Storm Eye. The Vitest boss-contact suite covers misses between limbs, projecting weapons, fast bolts, disk edges, sweep limits and paired open and obstructed contacts.

## Minions and climbing
Run `node scripts/minion-check.mjs` for three staged headless Chrome encounters per minion type. Compare stationary damage with a timed sideways dash, then clear each fight with locked shots. Set `RECORD=1 CHECKDIR=/tmp/minions` to write numbered 30 fps fight frames and separate attack stills. The isolated test uses the street encounter in each species' own city and High Aurel for the four patrol machines. Run `node scripts/climb-check.mjs` to sprint up the east approach tower in each district and release movement at mantle start. The runner should finish grounded at 66 metres. The Vitest suite separately exercises each ranged sequence, attack gaps, kick release, the palace overhang and clear versus blocked mission catches.

## City traversal
Run `CHECKDIR=/tmp/city-routes node scripts/city-parkour.mjs` to replay 20 staged traversal routes in each of the nine districts. Chrome runs headless, with pointer capture disabled and enemies removed from the test encounters. Alternate heroes by city. Routes cover the gate flight, three street swings, five roof styles, diagonal entries, chimney and skyway access, kick, dash, street corner, overhang escape and tower jump. The harness checks the physical capsule against nearby building boxes every simulation tick and samples the rendered head on selected frames. It records screenshots and measurements in runs.json. A blocked latched rope, a stall of 20 consecutive ticks, a capsule overlap of 5 mm or a sampled head overlap of 4 cm fails the check. These checks exclude ornamental mesh triangles and do not certify every camera angle.

## Tight turns and underpasses
Run the headless Chrome probes from the project root. Each run stages 18 approaches in each of the nine districts. Use `IDS=1,4` to isolate two districts.

```sh
for fps in 30 60 120; do
  FPS=$fps CHECKDIR=/tmp/angles-$fps node scripts/tight-angles.mjs || exit 1
done
node scripts/motion-check.mjs
```

The harness selects the shortest gallery in each district and tests both axes of the intercity bridges. It sets an initial pose and velocity, disables enemy interference and drives the game through its existing input state. Scenarios include 70 m/s grapple entries, skimming a low deck, crossing a facade at an angle, turning along the opposite wall, climbing into an overhang and kicking away from a pier. The pier impact must register contact. Adjacent lanes must stay open. The grapple routes must latch and the escape routes must make progress past the obstruction.

Physics runs at 120 Hz. The FPS setting groups ticks for animation and camera updates. WebGL rasterizes selected frames. This checks timing at different update intervals. Hardware throughput needs a separate benchmark. The test checks the capsule every tick and samples the head, joints, full cable centreline, camera position, four near-plane corners and chest-to-lens visibility at each display update. It compares pixels around the hips with and without the hero on tick 40 of every run. The output directory contains JPEGs and `runs.json`. Positions in `end` are relative to the tested bridge. `pop` measures the largest single-frame drop in chest-to-lens distance in metres. Decorative triangles, hair, cloth and effects are outside the collision measurements.

The motion check separately exercises both pilots through two grapples, wall entry, combat, consecutive blade swings, and a moving camera obstruction. The unit tests in `tests/tight-angles.test.ts` cover missed corner rays, a combined wall and ceiling, cover recovery, moving decks, the visible cable, interrupted shots, and the 72 intercity piers.

## Decorative masonry, balconies and roof details

Run the scenery and regression passes sequentially in headless Chrome. The scene harness disables pointer capture and uses only its own input state.

```sh
for fps in 30 60 120; do
  FPS=$fps CHECKDIR=/tmp/scenery-$fps node scripts/scenery-check.mjs || exit 1
done
CHECKDIR=/tmp/roof-routes node scripts/city-parkour.mjs
CHECKDIR=/tmp/angles node scripts/tight-angles.mjs
node scripts/motion-check.mjs
```

The scenery check stages 25 approaches per district and alternates heroes. It covers the court arch and columns, wall carving, overhang reversal, a glancing balcony swing, garden landings, roof edges, corner towers, lanterns, chimneys, dormers and raised planters. Enemy interference is disabled. Jolt runs at 120 Hz and the selected frequency controls camera and pose updates. Each approach starts from a specified position and velocity. The regular movement controller handles all subsequent contacts.

At each display update, the test samples the torso, limbs, head, chest-to-camera line, near-plane corners and visible cable against the instanced geometry. It derives planes from the rendered boxes, cylinders, spheres and faceted stones and tests the segments in the local coordinates of each instance. A frame with an intersection, a hidden or off-screen hero, or 12 consecutive physics ticks without progress fails the run. The check also requires successful catches, climbs and vaults on designated routes. Each route rasterizes a sample with and without the hero and checks that the hip area changes by more than 100 pixels. The JSON reports offsets from the district centre in metres. Hook, wall and mantle counts measure physics ticks.

The three replays use simulated display intervals. They do not measure rendering throughput. The checks sample the body and nearby rigid scenery. Flexible leaf cards, fabric, hair and particle effects are outside the intersection tests. The landmark test in `tests/scenery.test.ts` samples the animated rooftop assemblies separately. This suite also checks both ends of every elevated walkway, central and outer landing lanes, the terrace undersides and the camera escape beside a pillar.

## Street collisions and market traffic

These commands launch isolated, headless Playwright WebKit contexts. They run the game with pointer capture disabled. For a single district set `IDS=4` before a scenery run. The existing Chrome runner remains available with `SKY_BROWSER=chrome`.

```sh
export SKY_BROWSER=webkit
npm test -- --maxWorkers=2
node scripts/street-angles.mjs
STREETS=1 FPS=60 CHECKDIR=/tmp/street-60 node scripts/scenery-check.mjs
STREETS=1 FPS=30 IDS=4,7 CHECKDIR=/tmp/street-30 node scripts/scenery-check.mjs
STREETS=1 FPS=120 IDS=6,3 CHECKDIR=/tmp/street-120 node scripts/scenery-check.mjs
node scripts/motion-check.mjs
npm run portable
PORTABLE=1 node scripts/market.mjs
PORTABLE=1 REPORT=/tmp/expeditions.json node scripts/full.mjs
```

The angle sweep varies the approach to lamps, masts, planters and counters in all nine cities. It skips blocked starting positions and runs the Jolt controller with forward and sprint held. It detects oscillation by comparing positions 36 fixed steps apart. The sweep isolates terrain from actors.

Street mode in the WebGL scenery check stages 28 routes in each city. These include the two directions through the narrow planter gap, the seller row, tree trunks and a park, a double jump at a stall, seven grapple approaches and four fights. The two close-range market encounters relocate a local patrol in the test session only. The test checks damage, successful blade hits, the avenue patrol defeat, crowd spacing, prop clearance, progress while holding movement, camera framing and the visible cable. Some obstructed grapple attempts can legitimately fail to attach. Four clear swing routes require a successful latch.

The display intervals are simulated. Geometry is checked on each display update and selected frames are rasterized for visibility and inspection. The tests sample rigid shapes, joints and actor clearances. They do not prove every triangle on cloth, loose leaves, hair or a weapon is clear at every angle. The campaign check starts the opening mission and replays the remaining expeditions from their entrances using alternating heroes.
