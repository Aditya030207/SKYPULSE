import { indexOfRoute, routes } from "./routes";
export const regions = [
  "Emerald Expanse",
  "Ironhaven",
  "The Stormbelt",
  "The Crown",
];
export const abilities = [
  "Pulse Strike",
  "Storm Burst",
  "Pulse Anchor",
  "Overdrive",
];
export const costs = [25, 40, 30, 100];
export const skills = [
  ["Cable", "Grapple range 37 → 49 m"],
  ["Twin", "Double release charge"],
  ["Fins", "Sharper air steering"],
  ["Boots", "Climb on wall runs"],
  ["Edge", "Blade damage +50%"],
  ["Barrel", "Gauntlet damage +50%"],
  ["Surge", "Strike radius +4 m"],
  ["Cyclone", "Burst power +60%"],
  ["Cell", "Store 140 Pulse"],
  ["Flux", "Charge 40% faster"],
  ["Circuit", "Spend 20% less"],
  ["Plating", "Reduce damage 30%"],
];
export const defaults = {
  forward: "KeyW",
  left: "KeyA",
  back: "KeyS",
  right: "KeyD",
  jump: "Space",
  sprint: "ShiftLeft",
  walk: "KeyZ",
  dodge: "KeyC",
  grapple: "KeyE",
  blade: "Mouse0",
  shoot: "Mouse2",
  power: "KeyQ",
  use: "KeyF",
  gear: "Tab",
  trial: "KeyT",
  track: "KeyR",
};
export const options = {
  sensitivity: 1,
  invert: false,
  fov: 63,
  offset: 0.65,
  toggle: false,
  reduced: false,
  quality: 2,
  master: 0.8,
  music: 0.52,
  effects: 0.7,
  ambient: 0.65,
  bindings: { ...defaults },
};
export const blank = () => ({
  version: 2,
  region: 0,
  slot: 0,
  unlocked: 0,
  reach: 0,
  cp: 0,
  flags: [] as string[],
  loot: [] as string[],
  skills: [] as string[],
  shards: 0,
  ability: 0,
  skin: 0,
  bests: Array<number>(routes.length).fill(0),
  won: false,
  elapsed: 0,
  falls: 0,
});
export type Save = ReturnType<typeof blank>;
export function decode(raw: string | null) {
  try {
    const x = JSON.parse(raw || "null");
    if (!x || ![1, 2].includes(x.version)) return;
    const s: Save = { ...blank(), ...x, version: 2 };
    if (
      ![
        s.slot,
        s.unlocked,
        s.region,
        s.reach,
        s.ability,
        s.skin,
        s.cp,
        s.shards,
        s.falls,
      ].every((a) => Number.isInteger(a) && a >= 0) ||
      s.region > 3 ||
      indexOfRoute(s) < 0 ||
      s.unlocked >= routes.length ||
      s.reach > 3 ||
      s.ability > 3 ||
      s.skin > 2 ||
      !Number.isFinite(s.elapsed)
    )
      return;
    if (
      ![s.flags, s.loot, s.skills].every(
        (a) => Array.isArray(a) && a.every((y) => typeof y === "string"),
      ) ||
      !Array.isArray(s.bests) ||
      ![4, routes.length].includes(s.bests.length) ||
      !s.bests.every(Number.isFinite)
    )
      return;
    while (s.bests.length < routes.length) s.bests.push(0);
    s.unlocked = Math.max(
      s.unlocked,
      indexOfRoute(s),
      s.won ? routes.length - 1 : 0,
    );
    return s;
  } catch {
    return;
  }
}
export function buy(s: Save, id: number) {
  const name = skills[id]?.[0],
    cost = 1 + Number(id % 4 >= 2);
  if (!name || s.skills.includes(name) || s.shards < cost) return false;
  s.shards -= cost;
  s.skills.push(name);
  return true;
}
export function read(key: string) {
  try {
    return localStorage.getItem("sky." + key);
  } catch {
    return null;
  }
}
export function write(key: string, x: unknown) {
  try {
    localStorage.setItem("sky." + key, JSON.stringify(x));
    return true;
  } catch {
    return false;
  }
}
export function preferences() {
  const out = structuredClone(options);
  try {
    const val = JSON.parse(read("settings") || "{}");
    for (const [k, v] of Object.entries(out)) {
      const a = val[k];
      if (
        typeof v === "number" &&
        Number.isFinite(a) &&
        a >= 0 &&
        a <= ({ fov: 94, sensitivity: 3, quality: 3 }[k] ?? 1)
      )
        Object.assign(out, { [k]: a });
      if (typeof v === "boolean" && typeof a === "boolean")
        Object.assign(out, { [k]: a });
    }
    out.quality = Math.floor(out.quality);
    out.fov = Math.max(45, out.fov);
    out.sensitivity = Math.max(0.15, out.sensitivity);
    // Preserve custom controls when migrating saves from before precision walking.
    if (val.bindings && !val.bindings.walk) {
      const used = Object.values(val.bindings);
      val.bindings.walk = Array.from(
        "ZVXBNMLPJKUIGHY",
        (letter) => "Key" + letter,
      ).find((code) => !used.includes(code));
    }
    if (
      Object.keys(defaults).every((k) =>
        /^(Key[A-Z]|Digit[0-9]|ShiftLeft|ShiftRight|Space|Tab|Mouse[012])$/.test(
          val.bindings?.[k],
        ),
      )
    )
      Object.assign(out.bindings, val.bindings);
  } catch {}
  return out;
}
