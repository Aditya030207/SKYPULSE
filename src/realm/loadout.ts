export const skins = [
  {
    name: "Skyborn",
    level: 1,
    plate: 0xd8cfbc,
    cloth: 0xff7715,
    suit: 0x172239,
    jacket: 0x46627a,
    light: 0x12faff,
  },
  {
    name: "Nightfall",
    level: 2,
    plate: 0x403857,
    cloth: 0xde356f,
    suit: 0x111020,
    jacket: 0x2a1939,
    light: 0xff509c,
  },
  {
    name: "Sun Herald",
    level: 3,
    plate: 0xf1a239,
    cloth: 0xffefb9,
    suit: 0x391f25,
    jacket: 0x7c2121,
    light: 0xffcd22,
  },
  {
    name: "Tidecaller",
    level: 5,
    plate: 0x63b79f,
    cloth: 0x28f0c8,
    suit: 0x05232b,
    jacket: 0x115461,
    light: 0x59ff9f,
  },
  {
    name: "Frostglass",
    level: 7,
    plate: 0xe2f4ff,
    cloth: 0x55c5ff,
    suit: 0x1c2951,
    jacket: 0x426ec7,
    light: 0x5a8bff,
  },
  {
    name: "Eclipse",
    level: 10,
    plate: 0x241b32,
    cloth: 0x9256fc,
    suit: 0x09091a,
    jacket: 0x2e1546,
    light: 0xd58cff,
  },
];
export const weapons = [
  {
    name: "Raycaster",
    level: 1,
    damage: 20,
    gap: 0.21,
    speed: 68,
    color: 0x5fffff,
    detail: "Precision bolts",
  },
  {
    name: "Prism Fan",
    level: 2,
    damage: 14,
    gap: 0.34,
    speed: 72,
    color: 0xff83e6,
    detail: "3 rays · split targeting",
  },
  {
    name: "Sun Lance",
    level: 4,
    damage: 82,
    gap: 0.58,
    speed: 108,
    color: 0xffce50,
    detail: "Pierces up to 3 foes",
  },
  {
    name: "Starweaver",
    level: 6,
    damage: 19,
    gap: 0.108,
    speed: 91,
    color: 0xb79aff,
    detail: "Rapid tracking bolts",
  },
];
export const wings = [
  { name: "Kestrel", level: 1, speed: 23, drop: 3.4 },
  { name: "Swift", level: 2, speed: 30, drop: 3 },
  { name: "Falcon", level: 4, speed: 37, drop: 2.6 },
  { name: "Seraph", level: 7, speed: 46, drop: 2.2 },
];
export const attributes = [
  ["Strength", "+0.4 m blade reach and +4 physical damage"],
  ["Defense", "6% less damage taken"],
  ["Vitality", "+20 maximum health"],
  ["Physical damage", "+15% blade damage"],
  ["Light power", "+15% ranged damage"],
  ["Agility", "+1 m/s sprint and glide speed"],
];
export const gear = { skin: skins, weapon: weapons, wing: wings };
export type Gear = keyof typeof gear;
export const newProfile = () => ({
  xp: 0,
  stats: attributes.map(() => 0),
  skin: 0,
  weapon: 0,
  wing: 0,
  defeated: [] as string[],
});
export type Profile = ReturnType<typeof newProfile>;
export const level = (p: Profile) => Math.min(16, 1 + Math.floor(p.xp / 100));
// Attacking during recovery rewards timing even before points are spent.
export const recoveryBonus = (p?: Profile) => 35 + (p ? 2 * (level(p) - 1) : 0);
export const available = (p: Profile) =>
  2 * (level(p) - 1) - p.stats.reduce((a, b) => a + b, 0);
export function spendPoint(p: Profile, i: number) {
  if (!Number.isInteger(i) || !(p.stats[i] < 6) || available(p) < 1)
    return false;
  p.stats[i]++;
  return true;
}
export function equip(p: Profile, key: Gear, id: number) {
  if (
    !Object.hasOwn(gear, key) ||
    !Number.isInteger(id) ||
    !gear[key][id] ||
    level(p) < gear[key][id].level
  )
    return false;
  p[key] = id;
  return true;
}
export function decodeProfile(raw: Partial<Profile> | undefined) {
  const p = newProfile();
  if (!raw) return p;
  if (Number.isSafeInteger(raw.xp) && raw.xp! > 0)
    p.xp = Math.min(99999, raw.xp!);
  if (
    Array.isArray(raw.stats) &&
    raw.stats.length === attributes.length &&
    raw.stats.every((v) => Number.isInteger(v) && v >= 0 && v <= 6)
  ) {
    p.stats = [...raw.stats];
    if (available(p) < 0) p.stats.fill(0);
  }
  if (Array.isArray(raw.defeated))
    p.defeated = [
      ...new Set(
        raw.defeated.filter(
          (s) => typeof s === "string" && /^m\d{1,3}$/.test(s),
        ),
      ),
    ];
  for (const key of Object.keys(gear) as Gear[]) equip(p, key, raw[key] ?? 0);
  return p;
}
export const health = (p?: Profile) => 100 + (p?.stats[2] ?? 0) * 20;
export const physical = (damage: number, p?: Profile) =>
  p ? (damage + 4 * p.stats[0]) * (1 + 0.15 * p.stats[3]) : damage;
export const light = (damage: number, p?: Profile) =>
  damage * (1 + 0.15 * (p?.stats[4] ?? 0));
