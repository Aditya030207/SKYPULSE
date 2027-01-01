# SkyPulse boss field guide

The Roman numeral beside a Guardian tracks its phase. Breaking armor at 55% health exposes the core and triggers the first ground pattern. At 25%, the core burns red, attacks speed up and the next pattern plays in reverse order with mirrored lanes. If a pattern is still resolving, let it finish. The amber circles stay where the attack was aimed. Cross the nearest safe gap before the inner ring closes.

## Read the armor

- **Wings** let an exposed Guardian sidestep after firing. Follow it with target lock.
- **Halos** drain 12 Pulse on a damaging signature hit. Save enough for your escape.
- **Cannons** widen volleys from three lanes to five after armor break. Watch the aim lines.
- **Antlers** signal a second shockwave about one second after the first. Land and jump again.

## City courts

| Court | Guardian | Armor | First signature |
| --- | --- | --- | --- |
| Mistwatch | Tidewatch | Wings | Breakwater sweeps the street in three beats. |
| Starfall Abbey | Orrery | Halos | Eclipse circles you, then strikes the center. |
| Copper Reach | Gearlord | Cannons | Piston Press closes from both sides, then strikes along the lane. |
| Verdant Court | Briar King | Antlers | Rootsnare splits into a fork and hits behind you. |
| High Aurel | Sun Regent | Halos | Solar Cross hits the center first. Escape diagonally. |
| Dawnmarket | Silkblade | Wings | Shuttle stitches a zigzag across the street. |
| Blackglass | Onyx Spire | Antlers | Obsidian Rift tracks a straight lane. Dodge sideways. |
| Ember Quay | Furnace | Cannons | Crucible strikes the corners before the middle. |
| Rosewater | Pearl Empress | Halos | Bloom returns to the first mark after a delay. |

## Mission Guardians

| Encounter | Guardian | Armor | First signature |
| --- | --- | --- | --- |
| Emerald | Aegis | Wings | Fault Line strikes twice in a straight line. |
| The Orchard Keep | Orchard Knight | Antlers | Thorn Fork branches out beyond the first mark. |
| Blockade Breaker | Iron Admiral | Cannons | Broadside covers a row before a delayed strike closer to the Admiral. |
| Eye of the Tempest | Tempest | Wings | Scissor Storm cuts across both diagonals. |
| Throne of Dawn | Dawn Marshal | Antlers | Royal Seal closes four gates around the center. |

## Storm Leviathan

Break both Siphons, jump the wave as the armor opens and fire into the exposed core. At 38% core health the crown expands. Storm Eye starts at the center and spreads out along two axes. Step diagonally and watch for five projectile paths.

## Body and weapon silhouettes

The armor families above describe the combat rules. Each Guardian now has a separate body and weapon rig, so use the following silhouettes to identify them.

| Opponent | Body | Weapon movement |
| --- | --- | --- |
| Tidewatch | Manta | Folds its fins and thrusts two retracting harpoons. |
| Orrery | Floating astrolabe | Three intersecting rings contract and fling spiked counterweights outward. |
| Gearlord | Six-legged crawler | Elevates twin mortars and spins toothed saws. |
| Briar King | Mechanical stag | Bows its neck and rakes the ground with branching antlers. |
| Sun Regent | Suspended sun effigy | Fans six chakrams out from its shoulders. |
| Silkblade | Mantis | Folds two serrated scythes at the elbows. |
| Onyx Spire | Levitating crystal | Sends seven orbiting shards outward. |
| Furnace | Walking boiler | Alternates piston punches and strikes with both fists. |
| Pearl Empress | Jellyfish | Contracts its bell and lashes with jointed stingers. |
| Aegis | Low quadruped | Brings its two shield faces together and rams forward. |
| Orchard Knight | Centaur | Lowers a long leaf-tipped lance. |
| Iron Admiral | Flying gunship | Turns two triple cannon batteries inward and recoils. |
| Tempest | Coiled sky serpent | Twists paired lightning forks around the target. |
| Dawn Marshal | Caped lancer | Winds up a two-edged polearm for a descending strike. |
| Storm Leviathan | Winged sea serpent | Extends twin rails from the split lower jaw as the core opens. |

Guardian bolts and blade strikes test animated body and weapon surfaces at the simulation step. Open space between limbs is safe. During a sweep the amber rim shows maximum reach. The moving bright strip and the physical weapon can each connect, with a shared limit of one hit per swing. Solid cover blocks the strike. The Leviathan takes damage through its exposed turbine and core disks. Lock-on leads their movement during projectile travel.

## Minion field guide

The patrol machines and the nine local species use the same surface checks as Guardians. Bolts can hit a protruding weapon or pass through a gap. Only the attacking head or lance deals charge damage. The Sentinel and stag can use the moving energy sweep at close range. A red warning shows the committed target. Sidestep the lane, dodge through the sweep or leave the blast circle before the fuse closes.

| Opponent | Weapon | Opening and follow-up |
| --- | --- | --- |
| Drone | Twin ducted fans and alternating pulse barrels | Aimed shot into a narrow spread. Elite drones repeat the spread. |
| Sentinel | Walking battery with paired cleavers | Swings up close. Two shots then a spread at range. |
| Ravager | Folding wings and a forked lance | Dives and fires a shot before the next pass. |
| Warden | Rotating gravity spindle | Marks the ground then fires a wide fan. |
| Fog ray | Paired long spines | Two single shots then a blast. |
| Moon moth | Antenna tips | Blast, aimed shot and broad spread. |
| Copper scarab | Ram and hooked mandibles | Slow rush then a blast. |
| Briar stag | Branching antlers and tines | Sweeps close, mixes aimed shots and blasts at range. |
| Crown gryphon | Hooked beak and talons | Dives and returns fire with a fan. |
| Silk viper | Long fangs | Tight spread, single shot, tight spread. |
| Shard drake | Crystal horns | Large blast, spread and single shot. |
| Cinder hound | Ember tusks | Two rushes followed by a shot. |
| Lotus wisp | Seed lens and rotating petals | Alternates blasts with a shot and the widest fan. |

See `REALISM_CONFIG.minions` for attack order, angles, speeds and reach. The original creature sculptures retain their leg and wing rigs with new weapon geometry. The patrol machines use procedural Three.js parts from `src/art/machines.ts`.
