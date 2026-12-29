# Routes
Run toward negative Z. Use a broad safe apron for aiming and centered grapple brackets over gaps. Emerald starts at the garden arch and leads over falls to a relay, a side cache and a guardian terrace. Ironhaven uses a crossing deck between launch and extraction. Stormbelt chains wind and hazard lanes with two relays. The Crown opens with a pursuit and ends on a broad stage facing articulated weak points. Track grounded checkpoints independently from kill progress. Side ledges reward precision without requiring upgrades.

## Campaign order
Each region has five courses. The first four original record keys still identify the story missions marked in bold. Navigation and collectibles have independent records for each course. The exit gate opens after the last task. All missions use authored deck coordinates in src/game/routes.ts or src/game/levels.ts.

| Levels | Region | Order |
|---|---|---|
| 1–5 | Emerald | **Emerald Expanse**, Ribbon Falls, Canopy Run, Sunstep Gardens, The Orchard Keep |
| 6–10 | Ironhaven | **Ironhaven**, Crane Alley, Smelter Row, Freight Exchange, Blockade Breaker |
| 11–15 | Stormbelt | **The Stormbelt**, Thunder Narrows, Violet Rift, Ashfall Descent, Eye of the Tempest |
| 16–20 | Crown | Ivory Causeway, Gilded Ascent, Choir of Glass, Throne of Dawn, **The Crown** |

## Original story mission coordinates
Distances below are the absolute forward Z coordinates in metres. Each chapter begins at zero. The full XYZ and deck half-extents are maintained in src/game/levels.ts.

| Route | Main landings | Side caches | Gate |
|---|---|---|---|
| Emerald | 0, 35, 69, 105, 145 | Right 50, left 85 | Wake relay at 35, fight Guardian at 105 |
| Ironhaven | 0, 34, 75, 116, 151 | Left 56, right 99 | Ride lift, land on patrol, kill guard and drone, break two engines, retrieve recorder |
| Stormbelt | 0, 37, 75, 113, 151, 191 | Right 64, left 135 | Warden and conduit pairs at 75 and 151 |
| Crown | 0, 38, 78, 116, 158 | Right 58, left 127 | Clear armored guard at 78, reach arena at 158 and redirect core |

Each upcoming gap has a cyan accelerator ring, except the approach to the ship which uses its moving brackets. The gold beam shows the task destination and can span multiple jumps. The first recovery updraft sits at 18 m. Flight over the route is allowed. Landing close to the center of an eligible deck stores a checkpoint, and the last boss island saves the pursuit flag. The return after a fall is delayed by 0.8 s. Trials can restart at will.

## Encounter difficulty

Each course has a focus displayed in Level Select and on the pause screen. Open World uses a separate, fixed rank per district as listed in the map. Enemy health increases by 4.5% of base per rank above level 1 and attack damage by 2.5%. The delay between attacks drops by 1.2% of base per rank. The warning duration is independent of rank. The target stops tracking 0.18 seconds before the strike. The open-world dash protects the first 0.24 seconds of its 0.84-second cooldown. XP and stat points remain shared between pilots. Campaign enemies retain their base stats and campaign upgrades.
