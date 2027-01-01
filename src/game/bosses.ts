import { REALISM_CONFIG } from "../realism";
import type { Attack, Enemy } from "./levels";
import { V } from "./movement";

const B = REALISM_CONFIG.bosses;
// Offsets are in the arena frame (across, along, beat). Every strike
// commits to the same snapshot so crossing a lane is a viable escape.
function style(
  name: string,
  skill: string,
  color: number,
  crest: 0 | 1 | 2 | 3,
  spread: number,
  cycle: Attack[],
  path: [number, number, number][],
) {
  return { name, skill, color, crest, spread, cycle, path };
}
export const courts = [
  style(
    "Tidewatch",
    "Breakwater",
    0x65eaff,
    0,
    0.36,
    ["shot", "blast", "volley"],
    [
      [-1, 0, 0],
      [0, 0, 1],
      [1, 0, 2],
    ],
  ),
  style(
    "Orrery",
    "Eclipse",
    0xffdc87,
    1,
    0.72,
    ["blast", "volley", "shot"],
    [
      [1, 0, 0],
      [0, 1, 1],
      [-1, 0, 2],
      [0, -1, 3],
      [0, 0, 4],
    ],
  ),
  style(
    "Gearlord",
    "Piston Press",
    0xff9d36,
    2,
    0.18,
    ["volley", "shot", "blast"],
    [
      [-1, 0, 0],
      [1, 0, 0],
      [0, 0, 2],
      [0, 1, 3],
    ],
  ),
  style(
    "Briar King",
    "Rootsnare",
    0x99ff70,
    3,
    0.52,
    ["shot", "blast", "blast"],
    [
      [0, 0, 0],
      [-1, 1, 1],
      [1, 1, 1],
      [0, -1, 2],
    ],
  ),
  style(
    "Sun Regent",
    "Solar Cross",
    0xffdd61,
    1,
    0.3,
    ["shot", "volley", "blast"],
    [
      [0, 0, 0],
      [-1, 0, 2],
      [1, 0, 2],
      [0, -1, 2],
      [0, 1, 2],
    ],
  ),
  style(
    "Silkblade",
    "Shuttle",
    0xff8762,
    0,
    1.02,
    ["volley", "blast", "shot"],
    [
      [-1, -1, 0],
      [1, -1, 1],
      [0, 0, 2],
      [-1, 1, 3],
      [1, 1, 4],
    ],
  ),
  style(
    "Onyx Spire",
    "Obsidian Rift",
    0xc981ff,
    3,
    0.13,
    ["blast", "shot", "volley"],
    [
      [0, -2, 0],
      [0, -1, 1],
      [0, 0, 2],
      [0, 1, 3],
      [0, 2, 4],
    ],
  ),
  style(
    "Furnace",
    "Crucible",
    0xff5729,
    2,
    0.55,
    ["volley", "volley", "blast"],
    [
      [-1, -1, 0],
      [1, -1, 0],
      [1, 1, 1],
      [-1, 1, 1],
      [0, 0, 3],
    ],
  ),
  style(
    "Pearl Empress",
    "Bloom",
    0xffa5e3,
    1,
    1.13,
    ["blast", "shot", "blast"],
    [
      [0, 0, 0],
      [-1, 0, 1],
      [1, 0, 1],
      [0, 0, 4],
    ],
  ),
];
export const keepers = [
  style(
    "Aegis",
    "Fault Line",
    0x4bfcee,
    0,
    0.15,
    ["shot", "blast", "shot"],
    [
      [0, 0, 0],
      [0, 1, 1],
    ],
  ),
  style(
    "Orchard Knight",
    "Thorn Fork",
    0xa5fa52,
    3,
    0.85,
    ["shot", "volley", "shot"],
    [
      [0, 0, 0],
      [1, 1, 1],
      [-1, 1, 1],
    ],
  ),
  style(
    "Iron Admiral",
    "Broadside",
    0xff9743,
    2,
    0.95,
    ["volley", "blast", "volley"],
    [
      [-1, 0, 0],
      [0, 0, 0],
      [1, 0, 0],
      [0, -1, 3],
    ],
  ),
  style(
    "Tempest",
    "Scissor Storm",
    0x84caff,
    0,
    1.25,
    ["blast", "volley", "blast"],
    [
      [-1, -1, 0],
      [1, 1, 0],
      [0, 0, 1],
      [-1, 1, 2],
      [1, -1, 2],
    ],
  ),
  style(
    "Dawn Marshal",
    "Royal Seal",
    0xffcf48,
    3,
    0.33,
    ["volley", "shot", "volley"],
    [
      [0, -1, 0],
      [-1, 0, 1],
      [1, 0, 1],
      [0, 1, 2],
      [0, 0, 3],
    ],
  ),
];
export const tempest = style(
  "Leviathan",
  "Storm Eye",
  0xff7840,
  1,
  1,
  ["volley", "blast", "volley"],
  [
    [-1, 0, 0],
    [1, 0, 0],
    [0, 1, 1],
    [0, -1, 1],
    [0, 0, 3],
  ],
);
export type BossStyle = typeof tempest;
export function stage(m: Enemy) {
  if (m.kind === "Core") return m.hp <= m.max * B.coreLimit ? 3 : 2;
  return !m.enraged ? 1 : m.hp <= m.max * B.lastStand ? 3 : 2;
}
export function bossTitle(m: Enemy) {
  return m.style
    ? m.style.name + " " + ["", "I", "II", "III"][stage(m)]
    : (m.species ?? m.kind);
}
export function signature(m: Enemy, target: V) {
  const forward = target.clone().sub(m.p).setY(0);
  if (!forward.lengthSq()) forward.z = 1;
  forward.setLength(B.spacing);
  const side = new V(-forward.z, 0, forward.x);
  const final = stage(m) === 3;
  const path = m.style!.path;
  const last = Math.max(...path.map((p) => p[2]));
  return path.map(([x, z, beat]) => {
    const t = B.fuse + (final ? last - beat : beat) * B.beat;
    const p = target
      .clone()
      .addScaledVector(side, final ? -x : x)
      .addScaledVector(forward, z);
    return {
      p,
      t,
      duration: t,
      damage: final ? B.highDamage : B.damage,
      r: B.radius,
      owner: m,
    };
  });
}
