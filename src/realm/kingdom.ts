import { deck, V, type Deck } from "../game/movement";
export const span = 540,
  half = 231,
  block = 44;
export const names = [
  "Mistwatch",
  "Starfall Abbey",
  "Copper Reach",
  "Verdant Court",
  "High Aurel",
  "Dawnmarket",
  "Blackglass",
  "Ember Quay",
  "Rosewater",
];
export const hues = [
  0x7187af, 0x508c96, 0xad6148, 0x408575, 0x365180, 0xb46a48, 0x664677,
  0x795166, 0xbd6975,
];
export function rng(seed = 81) {
  return () =>
    ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function ward(x: number, z: number) {
  return (
    Math.max(0, Math.min(2, Math.round(z / span) + 1)) * 3 +
    Math.max(0, Math.min(2, Math.round(x / span) + 1))
  );
}
export type House = {
  base: Deck;
  roof: number;
  style: number;
  ward: number;
  top?: Deck;
};
export type District = {
  id: number;
  x: number;
  z: number;
  ground: Deck;
  spire: Deck;
  gate: Deck;
  houses: House[];
  parks: V[];
  anchors: V[];
  seals: V[];
};
export function buildKingdom() {
  const decks: Deck[] = [],
    bridges: Deck[] = [],
    skyways: Deck[] = [],
    districts: District[] = [];
  function solid(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    thickness: number,
    kind: string,
  ) {
    if (
      w <= 0 ||
      d <= 0 ||
      thickness <= 0 ||
      !Number.isFinite(x + y + z + w + d + thickness)
    )
      throw new Error("Invalid kingdom solid");
    const base = deck(x, y, z, w, d, kind);
    base.thickness = thickness;
    decks.push(base);
    return base;
  }
  for (let id = 0; id < 9; id++) {
    const x = ((id % 3) - 1) * span,
      z = (Math.floor(id / 3) - 1) * span,
      rand = rng(id + 1997);
    const ground = solid(x, 0, z, half, half, 33, "island"),
      houses: House[] = [],
      parks: V[] = [],
      anchors: V[] = [],
      seals: V[] = [];
    function building(
      X: number,
      Z: number,
      w: number,
      d: number,
      h: number,
      style: number,
      roof = 0,
    ) {
      const base = solid(X, h, Z, w, d, h, "roof");
      houses.push({ base, style, roof, ward: id });
      for (const side of [-1, 1])
        for (const end of [-1, 1])
          anchors.push(new V(X + side * w, h + 0.45, Z + end * d));
      if (roof > 0) anchors.push(new V(X, h + roof, Z));
      return base;
    }
    for (let i = -5; i < 5; i++)
      for (let j = -5; j < 5; j++) {
        const X = x + (i + 0.5) * block,
          Z = z + (j + 0.5) * block;
        if (Math.abs(X - x) < 45 && Math.abs(Z - z) < 45) continue;
        if (j === 2 && (i === -1 || i === 0)) {
          building(X, Z, 11, 11, i === 0 ? 66 : 50, 0, 26);
          continue;
        }
        if (rand() < (id === 3 ? 0.32 : id === 6 ? 0.045 : 0.14)) {
          parks.push(new V(X, 0, Z));
          continue;
        }
        const d = Math.hypot(X - x, Z - z);
        const h =
          Math.floor(
            3 +
              rand() ** 1.7 * (id === 6 ? 14 : 10) +
              Math.max(0, 155 - d) / 40,
          ) * 3.8;
        const style = Math.floor(rand() * 5);
        const roof = style === 0 ? 13 + rand() * 16 : style === 1 ? 7 : 0;
        // Vary elevation by neighbourhood without moving old seals or NPC streets.
        const ridge = Math.abs(X - x) > 55 && Math.abs(Z - z) < 170;
        const tiers = [0.65, 1.18, 0.93, 0.46, 1, 0.55, 1.52, 0.88, 0.76];
        const rise =
          ridge && (style <= 1 || (i * 7 + j * 5 + id) % 4 === 0)
            ? 3.8 *
              Math.floor(
                tiers[id] * (7 + (((i + 5) * 37 + (j + 5) * 17 + id) % 12)),
              )
            : 0;
        building(X, Z, 11 + rand() * 5, 11 + rand() * 5, h + rise, style, roof);
      }
    const gate = building(x, z + 155, 7, 7, 92, 6);
    const spire = building(
      x,
      z - 12,
      13,
      13,
      id === 4 ? 105 : 65 + rand() * 34,
      7,
      28,
    );
    for (const side of [-1, 1]) {
      building(x + side * 26, z - 10, 8, 9, spire.p.y * 0.65, 0, 25);
      building(x + side * 18, z + 16, 6, 6, spire.p.y * 0.46, 0, 17);
      building(x + side * 33, z - 32, 6, 6, spire.p.y * 0.81, 0, 21);
    }
    for (const sign of [-1, 1]) {
      const balcony = solid(
        x + sign * 21,
        spire.p.y * 0.39,
        z + 4,
        18,
        13,
        4,
        "terrace",
      );
      for (const q of [-1, 1])
        anchors.push(
          new V(balcony.p.x + q * 17, balcony.p.y + 0.6, balcony.p.z + 13),
        );
    }
    for (const h of houses) {
      const b = h.base;
      if (!h.roof) continue;
      // Central lantern and the wide flat terrace around it are separate solids.
      const radius = Math.min(6, b.w * 0.46);
      const cap = solid(
        b.p.x,
        b.p.y + h.roof * 0.62,
        b.p.z,
        radius,
        radius,
        h.roof * 0.62,
        "lantern",
      );
      h.top = cap;
    }
    // High galleries give aerial shortcuts above the outer streets. Each
    // endpoint touches a separate solid, so Jolt can also catch the line.
    for (const side of [-1, 1])
      for (const row of [-3, -1, 1, 3]) {
        const banks = houses
          .filter(
            (h) =>
              h.base.p.z === z + (row + 0.5) * block &&
              (h.base.p.x - x) * side > 50,
          )
          .map((h) => h.base)
          .sort((a, b) => b.p.y - a.p.y);
        if (banks.length < 2) continue;
        const a = banks[0],
          b = banks.filter((h) => Math.abs(h.p.x - a.p.x) === block)[0];
        if (!b || Math.min(a.p.y, b.p.y) < 23) continue;
        const left = a.p.x < b.p.x ? a : b,
          right = a === left ? b : a;
        const lo = left.p.x + left.w,
          hi = right.p.x - right.w;
        const path = solid(
          (lo + hi) / 2,
          Math.min(a.p.y, b.p.y),
          a.p.z,
          (hi - lo) / 2,
          2.35,
          1.3,
          "skyway",
        );
        skyways.push(path);
        for (const sign of [-1, 1])
          anchors.push(
            new V(path.p.x, path.p.y + 0.24, path.p.z + sign * path.d),
          );
      }
    const pick = houses.filter((h) => !h.roof && h.style !== 6);
    for (const [X, Z] of [
      [-110, -100],
      [125, -90],
      [-110, 124],
      [130, 128],
    ]) {
      const nearest = pick.reduce((a, b) =>
        Math.hypot(a.base.p.x - x - X, a.base.p.z - z - Z) <
        Math.hypot(b.base.p.x - x - X, b.base.p.z - z - Z)
          ? a
          : b,
      );
      seals.push(nearest.base.p.clone().add(new V(0, 1.9, 0)));
    }
    seals.push(new V(x, spire.p.y + 1.9, z - 2));
    if (id % 3 < 2)
      bridges.push(
        solid(x + span / 2, 0, z, span / 2 - half + 0.05, 7, 4, "bridge"),
      );
    if (id < 6)
      bridges.push(
        solid(x, 0, z + span / 2, 7, span / 2 - half + 0.05, 4, "bridge"),
      );
    districts.push({
      id,
      x,
      z,
      ground,
      spire,
      gate,
      houses,
      parks,
      anchors,
      seals,
    });
  }
  return { decks, districts, bridges, skyways };
}
export type Kingdom = ReturnType<typeof buildKingdom>;
export type Citizen = {
  p: V;
  rotation: number;
  step: number;
  name: string;
  job: string;
  home: number;
  pause: number;
  id: number;
};
export const jobs = [
  "Courier",
  "Glasssmith",
  "Herbalist",
  "Sky warden",
  "Archivist",
  "Navigator",
];
const people =
  "Orin Asha Suri Silas Vesper Elian Nara Sol Mirel Rana Koen Mae Len Arin Iria Tavi Kiran Nima Idris Amara".split(
    " ",
  );
export function crowd() {
  return Array.from({ length: 9 * 80 }, (_, id): Citizen => ({
    p: new V(),
    rotation: 0,
    step: 0,
    id,
    pause: 0,
    home: Math.floor(id / 80),
    name: people[(id * 7 + Math.floor(id / 80)) % people.length],
    job: jobs[(id * 13 + Math.floor(id / 80)) % jobs.length],
  }));
}
export function walk(n: Citizen, d: District, time: number) {
  const i = n.id % 80;
  // Walk a closed loop on the broad avenues, pausing at storefronts.
  const local = i < 21;
  const x = d.x + (local ? 0 : (((i * 7) % 10) - 4.5) * block),
    z =
      d.z +
      (local ? 0 : (((Math.floor((i - 21) / 10) * 3 + i) % 10) - 4.5) * block);
  const size = local ? 39 + (i % 3) * 1.5 : 18.4 + (i % 3) * 0.7;
  const pace = 1.05 + 0.11 * (i % 6),
    clock = (time - n.pause) * pace + i * 19 + n.home * 7;
  const leg = 2 * size + 2,
    t = clock % (leg * 4),
    side = Math.floor(t / leg),
    s = Math.min(leg - 2, t % leg) - size;
  n.p.set(x + [s, size, -s, -size][side], 0, z + [-size, s, size, -s][side]);
  n.rotation = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][side];
  n.step = t % leg >= leg - 2 ? 0 : Math.sin(clock * 4.4);
}
