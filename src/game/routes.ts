import type { Kind } from "./levels";

// Slot 0 in each region is its original story mission. Keep these four keys
// stable for existing checkpoints, collectibles and time-trial records.
type Stop = [x: number, height: number, length: number, width?: number];
type Task = [island: number, action: string, ...guards: Kind[]];
export interface Route {
  name: string;
  region: number;
  slot: number;
  brief: string;
  path: Stop[];
  tasks: Task[];
  winds: number[];
  lifts: number[];
}
function route(
  region: number,
  slot: number,
  name: string,
  brief: string,
  path: Stop[] = [],
  tasks: Task[] = [],
  winds: number[] = [],
  lifts: number[] = [],
): Route {
  return { region, slot, name, brief, path, tasks, winds, lifts };
}
export const routes = [
  route(0, 0, "Emerald Expanse", "The islands are falling. Wake the relay."),
  route(
    0,
    1,
    "Ribbon Falls",
    "Ride the spray. Hold jump on the way down to glide.",
    [
      [-5, 3, 34],
      [-13, 5, 34],
      [-6, 1, 36],
      [5, 4, 34],
      [9, 7, 35],
    ],
    [
      [1, "Open the upper sluice"],
      [3, "Restore the waterfall", "Drone"],
      [4, "", "Drone", "Drone"],
    ],
    [1, 4],
  ),
  route(
    0,
    2,
    "Canopy Run",
    "The canopy hides a second flight path. Clear the scouts.",
    [
      [8, 2, 34],
      [16, 4, 33],
      [12, 7, 36],
      [1, 5, 33],
      [-10, 6, 35],
      [-5, 10, 34],
    ],
    [
      [2, "", "Drone", "Ravager"],
      [4, "Light the forest beacon"],
      [5, "", "Sentinel"],
    ],
    [3, 6],
  ),
  route(
    0,
    3,
    "Sunstep Gardens",
    "Carry sunlight up the terraces. Catch the rising platforms.",
    [
      [-9, 3, 33, 9],
      [-4, 6, 35],
      [6, 9, 33, 9],
      [13, 12, 34],
      [3, 14, 34],
    ],
    [
      [1, "Turn the first mirror"],
      [2, "", "Sentinel", "Drone"],
      [4, "Aim the prism", "Warden"],
    ],
    [2, 4],
    [1, 3],
  ),
  route(
    0,
    4,
    "The Orchard Keep",
    "Silence the gatekeeper to open the trade winds.",
    [
      [4, 2, 36],
      [-7, 5, 34],
      [-16, 3, 35],
      [-10, 7, 34],
      [0, 9, 36, 14],
      [0, 12, 35],
    ],
    [
      [1, "", "Ravager"],
      [3, "Lower the barrier", "Drone", "Drone"],
      [5, "", "Guardian", "Drone"],
    ],
    [2, 5],
  ),
  route(1, 0, "Ironhaven", "Board the patrol ship. Find its recorder."),
  route(
    1,
    1,
    "Crane Alley",
    "The cargo lifts still work. Cut power to the crane line.",
    [
      [-7, 2, 35],
      [-15, 4, 34, 9],
      [-5, 7, 32],
      [4, 4, 36],
      [14, 7, 34],
      [6, 8, 36],
    ],
    [
      [1, "Start the cranes", "Drone"],
      [3, "", "Engine", "Sentinel"],
      [5, "Release the cargo"],
    ],
    [],
    [2, 4],
  ),
  route(
    1,
    2,
    "Smelter Row",
    "Break the furnace locks and vent the foundry.",
    [
      [6, 2, 34],
      [3, 4, 35],
      [-9, 2, 34],
      [-15, 5, 35],
      [-4, 8, 34],
    ],
    [
      [1, "", "Engine", "Drone"],
      [2, "Open the relief valve"],
      [4, "Vent the furnace", "Engine", "Ravager"],
    ],
    [3],
  ),
  route(
    1,
    3,
    "Freight Exchange",
    "Follow the moving platforms. Recover both manifests.",
    [
      [-8, 3, 34],
      [0, 6, 34],
      [9, 8, 36],
      [17, 5, 34],
      [9, 8, 34],
      [0, 10, 36],
    ],
    [
      [2, "Read the inbound manifest", "Sentinel"],
      [3, "", "Ravager", "Drone"],
      [5, "Read the outbound manifest", "Sentinel"],
    ],
    [2, 6],
    [1, 4],
  ),
  route(
    1,
    4,
    "Blockade Breaker",
    "The admiral has closed the pass. Disable his command post.",
    [
      [6, 3, 35],
      [16, 4, 35],
      [8, 7, 33],
      [-2, 5, 36],
      [-10, 7, 35],
      [-4, 9, 35, 14],
      [2, 12, 35],
    ],
    [
      [2, "", "Sentinel", "Drone"],
      [4, "Cut the alarm", "Warden"],
      [6, "", "Guardian", "Engine"],
    ],
    [3, 5],
    [3],
  ),
  route(2, 0, "The Stormbelt", "The conduits lead into the storm."),
  route(
    2,
    1,
    "Thunder Narrows",
    "The ravagers dive in pairs. Dodge sideways when their wings fold.",
    [
      [-6, 3, 33],
      [-15, 5, 35],
      [-6, 2, 36],
      [4, 5, 34],
      [12, 7, 36],
    ],
    [
      [1, "", "Ravager", "Ravager"],
      [3, "Earth the lightning rod"],
      [4, "", "Warden"],
    ],
    [1, 4],
  ),
  route(
    2,
    2,
    "Violet Rift",
    "Bring three broken conductors back online.",
    [
      [7, 4, 35],
      [15, 6, 34],
      [9, 9, 35],
      [0, 7, 36],
      [-9, 9, 34],
      [-17, 11, 33],
    ],
    [
      [1, "Tune the low conductor"],
      [3, "Tune the high conductor", "Warden"],
      [5, "Link the circuit", "Sentinel", "Drone"],
    ],
    [1, 3, 5],
    [2],
  ),
  route(
    2,
    3,
    "Ashfall Descent",
    "Dive below the fault, then take the updraft out.",
    [
      [-9, -3, 36],
      [-17, -6, 35],
      [-9, -4, 34],
      [1, 0, 34],
      [9, 4, 34],
      [4, 8, 35],
    ],
    [
      [2, "Collect a volcanic cell", "Ravager"],
      [4, "", "Drone", "Warden"],
      [5, "Prime the updraft"],
    ],
    [3, 4, 5, 6],
  ),
  route(
    2,
    4,
    "Eye of the Tempest",
    "The shield has two generators. Break them before the last climb.",
    [
      [5, 3, 34],
      [-5, 6, 34],
      [-15, 8, 35],
      [-7, 6, 36],
      [4, 9, 33],
      [11, 11, 35, 14],
      [0, 14, 34],
    ],
    [
      [1, "", "Engine", "Warden"],
      [3, "", "Engine", "Ravager"],
      [4, "Reverse the shield"],
      [6, "", "Guardian", "Warden"],
    ],
    [1, 5, 7],
    [2],
  ),
  route(
    3,
    1,
    "Ivory Causeway",
    "Unseal the path through the outer court.",
    [
      [-5, 3, 35],
      [-12, 6, 34],
      [-4, 8, 36],
      [6, 6, 35],
      [12, 9, 34],
      [6, 11, 34],
    ],
    [
      [1, "Read the first seal"],
      [3, "", "Sentinel", "Sentinel"],
      [5, "Read the last seal", "Drone"],
    ],
    [2, 5],
  ),
  route(
    3,
    2,
    "Gilded Ascent",
    "Ride the suspended stairs. Ignite the sun tower.",
    [
      [6, 3, 34],
      [14, 6, 34],
      [8, 9, 35],
      [0, 12, 35],
      [-8, 15, 34],
      [-3, 18, 35],
    ],
    [
      [2, "Align the lens", "Warden"],
      [4, "", "Ravager", "Drone"],
      [5, "Ignite the sun tower", "Sentinel"],
    ],
    [1, 3, 5],
    [1, 3],
  ),
  route(
    3,
    3,
    "Choir of Glass",
    "Wake the three bells. Each one is guarded.",
    [
      [-6, 3, 34],
      [-13, 5, 34],
      [-4, 3, 36],
      [5, 6, 35],
      [14, 8, 34],
      [8, 11, 34],
      [0, 12, 35],
    ],
    [
      [1, "Ring the dawn bell", "Drone", "Drone"],
      [3, "Ring the noon bell", "Ravager"],
      [6, "Ring the evening bell", "Warden", "Sentinel"],
    ],
    [4, 6],
    [2, 5],
  ),
  route(
    3,
    4,
    "Throne of Dawn",
    "Defeat the royal guard. The Leviathan is beyond the gate.",
    [
      [8, 3, 35],
      [15, 6, 35],
      [7, 8, 34],
      [-3, 5, 36],
      [-11, 8, 35],
      [-6, 11, 35, 15],
      [0, 14, 34],
    ],
    [
      [1, "", "Ravager", "Sentinel"],
      [3, "Disarm the ward", "Warden", "Drone"],
      [5, "Raise the bridge"],
      [6, "", "Guardian", "Ravager"],
    ],
    [2, 5, 7],
    [4],
  ),
  route(3, 0, "The Crown", "There it is. Chase the Leviathan."),
];
type Location = { region: number; slot: number };
export const indexOfRoute = (s: Location) =>
  routes.findIndex((q) => q.region === s.region && q.slot === s.slot);
export const recordKey = (s: Location) => s.slot * 4 + s.region;
export const label = (i: number) =>
  String(i + 1).padStart(2, "0") + "  /  " + routes[i].name;
