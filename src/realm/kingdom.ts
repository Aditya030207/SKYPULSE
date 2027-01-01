import { buildStreet } from "./street";
import { REALISM_CONFIG as cfg } from "../realism";
import { Activity } from "./life";
import { CitizenMotion } from "./gait";
import { customs, residentsPerWard } from "./customs";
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
  crown?: Deck[];
};
export type District = {
  id: number;
  x: number;
  z: number;
  ground: Deck;
  spire: Deck;
  gate: Deck;
  terraces: Deck[];
  gardens: { bed: Deck; shrubs: Deck[] }[];
  houses: House[];
  parks: V[];
  street: ReturnType<typeof buildStreet>;
  anchors: V[];
  seals: V[];
};
const P = cfg.parkour;

// Dimensions shared by the roof instancer and Jolt. A tapered finial
// has a wide shoulder and a narrower tip. Keep the gap beside it open.
export function turretProfile(h: House, diagonal: boolean) {
  const { ward: id, base: b } = h;
  const tower = h.style === 0 || h.style === 7;
  const rise = tower ? P.turretBase : -P.turretRecess;
  let shaft = rise,
    spike = 0,
    radius = 0;
  if (id === 0) {
    shaft += 1.93;
    spike = 1.315;
    radius = 1.48;
  } else if (id === 1 || id === 6) {
    spike = (tower ? 11 : 4) + (diagonal ? 1 : 4) + 1;
    radius = 1.32;
  } else if (id === 2 || id === 7) {
    shaft += (id === 7 && diagonal ? 5 : 0.55) + 0.28;
    radius = id === 2 ? 1.04 : 1.52;
  } else if ((id === 4 || id === 8) && tower) {
    shaft = b.p.y * P.turretSlope;
    spike = 7.85;
    radius = 1.65;
  } else if (id === 5) {
    shaft += 3.005;
    radius = 1.18;
  }
  return { rise, shaft, spike, radius };
}
export function buildKingdom() {
  const decks: Deck[] = [],
    bridges: Deck[] = [],
    piers: { shaft: Deck; cap: Deck }[] = [],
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
    base.surface =
      kind === "skyway" || kind === "bridge"
        ? "metal"
        : kind === "lantern"
          ? "glass"
          : "concrete";
    decks.push(base);
    return base;
  }
  for (let id = 0; id < 9; id++) {
    const x = ((id % 3) - 1) * span,
      z = (Math.floor(id / 3) - 1) * span,
      rand = rng(id + 1997);
    const ground = solid(x, 0, z, half, half, 33, "island"),
      houses: House[] = [],
      terraces: Deck[] = [],
      gardens: District["gardens"] = [],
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
      if (style === 1) base.surface = "metal";
      if (style === 4) base.surface = "glass";
      houses.push({ base, style, roof, ward: id });
      for (const side of [-1, 1])
        for (const end of [-1, 1])
          anchors.push(new V(X + side * w, h + 0.45, Z + end * d));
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
    // Keep the plants out of the landing lanes. Use a separate seed so
    // horticulture cannot change the district, seals or mission layout.
    const plant = rng(651 + id);
    function garden(
      b: Deck,
      dx: number,
      dz: number,
      w: number,
      depth: number,
      alongZ: boolean,
      count: number,
      radius: number,
      height: number,
    ) {
      const bed = solid(
        b.p.x + dx,
        b.p.y + P.planterHeight,
        b.p.z + dz,
        w,
        depth,
        P.planterHeight,
        "planter",
      );
      const shrubs = Array.from({ length: count }, (_, i) => {
        const u = ((i + 0.5) * 2) / count - 1;
        const size = height * (0.85 + 0.15 * plant());
        return solid(
          bed.p.x + (alongZ ? 0 : u * w),
          bed.p.y + size,
          bed.p.z + (alongZ ? u * depth : 0),
          radius,
          radius,
          size,
          "topiary",
        );
      });
      gardens.push({ bed, shrubs });
    }
    for (const sign of [-1, 1]) {
      garden(gate, sign * 5.6, 0, 1.16, 6.18, true, 5, P.gateTreeRadius, 2.68);
      const balcony = solid(
        x + sign * 21,
        spire.p.y * 0.39,
        z + 4,
        18,
        13,
        4,
        "terrace",
      );
      terraces.push(balcony);
      garden(
        balcony,
        sign * 8,
        P.gardenZ - 4,
        8.4,
        1.15,
        false,
        4,
        P.roofTreeRadius,
        4.9,
      );
      garden(
        balcony,
        -sign * 13,
        P.gardenZ - 4,
        3.25,
        1.15,
        false,
        2,
        P.roofTreeRadius,
        4.3,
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
      // Taper the collision above the lantern. The terraces on these two
      // tiers match the visible ledges, with room to run around the rim.
      const palace = h.style === 7;
      const rise = [
        8,
        radius * 1.26,
        8,
        palace ? 26 : 8,
        h.style === 1 || palace ? radius * 1.26 : h.roof * 0.38,
        palace ? 16 : 9,
        palace ? 26 : 11,
        12,
        9,
      ][id];
      const width =
        id === 3 ? (palace ? 4.9 : 1.55) : radius * cfg.parkour.crownWidth;
      h.crown = [0, 1].map((i) => {
        const half = width * (i ? cfg.parkour.crownStep : 1);
        return solid(
          b.p.x,
          cap.p.y + ((i + 1) * rise) / 2,
          b.p.z,
          half,
          half,
          rise / 2,
          "crown",
        );
      });
      const summit = h.crown[1];
      anchors.push(
        new V(b.p.x, Math.max(b.p.y + h.roof, summit.p.y + 0.4), b.p.z),
      );
    }
    // Keep a clear running strip around rooftop obstacles. These use
    // the same offsets as the instanced masonry in capital and architecture.
    for (const h of houses) {
      if (h.style === 6) continue;
      const b = h.base,
        { x: X, y: H, z: Z } = b.p;
      if (!h.top) {
        solid(
          X + b.w * cfg.parkour.chimneyX,
          H + 2.795,
          Z + b.d * cfg.parkour.chimneyZ,
          P.chimneyRadius,
          P.chimneyRadius,
          2.795,
          "chimney",
        );
        // Keep the whole skyway landing lane clear, including a margin for
        // the capsule. A continuous trough here forced a climb on arrival.
        if (h.style === 4 || id === 3)
          for (const side of [-1, 1])
            for (const end of [-1, 1])
              garden(
                b,
                side * b.w * P.planterLane,
                end * (P.galleryWidth + P.roofClearance + P.planterWidth),
                P.planterWidth,
                P.planterWidth,
                true,
                1,
                P.roofTreeRadius,
                3.6,
              );
        if ([1, 3, 4].includes(id) && [2, 3].includes(h.style))
          for (const side of [-1, 1])
            for (const t of [-1, 1])
              solid(
                X + side * (b.w - cfg.parkour.dormerInset),
                H + 3.53,
                Z + b.d * t * 0.58,
                P.dormerWidth,
                P.dormerDepth,
                3.53,
                "dormer",
              );
      }
      for (const side of [-1, 1])
        for (const e of [-1, 1]) {
          const { shaft, spike, radius } = turretProfile(h, side === e);
          const height = shaft + spike;
          if (!radius || height <= 0) continue;
          const tx = X + (b.w - P.turretInset) * e,
            tz = Z + (b.d - P.turretInset) * side;
          const shoulder =
            spike > P.headroom
              ? Math.max(0, shaft + spike * P.taperFraction)
              : height;
          if (shoulder > 0)
            solid(tx, H + shoulder, tz, radius, radius, shoulder, "turret");
          if (shoulder < height) {
            const tip = radius * (1 - P.taperFraction);
            solid(tx, H + height, tz, tip, tip, height - shoulder, "finial");
          }
        }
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
          P.galleryWidth,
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
    const street = buildStreet(
      x,
      z,
      half,
      parks,
      houses.map((h) => h.base),
      rng(2081 + id),
      solid,
    );
    ground.streetProps = street.props;
    districts.push({
      id,
      x,
      z,
      ground,
      spire,
      gate,
      houses,
      terraces,
      gardens,
      parks,
      street,
      anchors,
      seals,
    });
  }
  // The bridge deck leaves the space below it open. Only its six piers
  // are solid, each with a smaller landing on the lantern at the top.
  const B = cfg.bridges;
  for (const bridge of bridges) {
    const alongX = bridge.w > bridge.d;
    for (const side of [-1, 1])
      for (const along of [-B.bay, 0, B.bay]) {
        const x = bridge.p.x + (alongX ? along : side * B.bank),
          z = bridge.p.z + (alongX ? side * B.bank : along);
        const shaft = solid(
          x,
          B.top,
          z,
          B.pier,
          B.pier,
          B.top - B.bottom,
          "pier",
        );
        const cap = solid(
          x,
          B.top + B.lanternHeight,
          z,
          B.lantern,
          B.lantern,
          B.lanternHeight,
          "lantern",
        );
        piers.push({ shaft, cap });
      }
  }
  return { decks, districts, bridges, skyways, piers };
}
export type Kingdom = ReturnType<typeof buildKingdom>;
export type Citizen = {
  motion: CitizenMotion;
  activity: Activity;
  p: V;
  rotation: number;
  stride: number | null;
  name: string;
  job: string;
  home: number;
  pause: number;
  role: number;
  greeting: boolean;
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
  return Array.from({ length: 9 * residentsPerWard }, (_, id): Citizen => {
    const home = Math.floor(id / residentsPerWard),
      index = id % residentsPerWard,
      ward = customs[home];
    const role = (index + home) % jobs.length;
    return {
      p: new V(),
      rotation: 0,
      motion: new CitizenMotion(),
      activity: new Activity(),
      stride: null,
      id,
      pause: 0,
      home,
      role,
      greeting: false,
      name:
        index === 80 ? ward.resident : people[(id * 7 + home) % people.length],
      job: index === 80 || index % 7 === 5 ? ward.trade : jobs[role],
    };
  });
}
export function walk(n: Citizen, d: District, time: number) {
  const i = n.id % residentsPerWard;
  const localTime = time - n.pause;
  if (i === 80) {
    // One stationary guide. All foot traffic belongs on the streets.
    n.p.copy(d.gate.p);
    n.p.x -= 2.41;
    n.p.z -= 5.4;
    n.rotation = -1.82;
    n.stride = null;
    return;
  }
  if ((i > 80 && i < 84) || (i >= 98 && i < 112)) {
    const j = i < 84 ? i - 81 : i - 95,
      lane = (j % 2 ? 1 : -1) * block;
    if (j < 7) {
      // Cross the plaza on either side of the trees, rather than walking
      // straight through a planter. Stop briefly to look at the displays.
      const clock =
        (localTime * (1.13 + 0.089 * j) + [31, 36, 99, 22, 5, 58, 89][j]) % 132;
      const t = clock % 66;
      n.p.set(
        d.x + (clock < 66 ? 1 : -1) * (Math.min(t, 64) - 32),
        0,
        d.z + [26, 28, 35.3, 27, 34.5, 29, 37.1][j],
      );
      n.rotation = t > 64 ? Math.PI : clock < 66 ? -Math.PI / 2 : Math.PI / 2;
      n.stride = t >= 64 ? null : t;
      return;
    }
    const distance = localTime * (1.05 + 0.11 * (j % 5)) + j * 27;
    const t = distance % 480;
    n.p.set(
      d.x + lane + (j % 4 < 2 ? -1.4 : 1.4),
      0,
      d.z + 120 - Math.abs(240 - t),
    );
    n.rotation = t < 240 ? Math.PI : 0;
    n.stride = distance;
    return;
  }
  if (i >= 84 && i < 98) {
    const j = i - 84;
    const side = j % 2 ? 1 : -1;
    const clock = localTime * (0.25 + 0.022 * (j % 4)) + j * 4;
    n.p.set(
      d.x +
        side *
          (j < 10
            ? 10 + Math.floor(j / 2) * 5.7
            : 2.7 + 2 * (j % 4) + Math.sin(clock) * 3.6),
      0,
      d.z + (j < 10 ? 44 : 37.4 + Math.sin(clock) * 1.4),
    );
    n.rotation =
      j < 10
        ? 0
        : Math.atan2(-side * 3.6, -1.4) + (Math.cos(clock) < 0 ? Math.PI : 0);
    n.stride =
      j < 10
        ? null
        : Math.sin(clock) * Math.hypot(3.6, 1.4) * Math.sign(Math.cos(clock));
    return;
  }
  if (i >= 112) {
    // Pedestrians use the long arterial streets where players touch down.
    const j = i - 112,
      pace = localTime * (1.4 + 0.06 * (j % 4)) + ((j * 97) % 760),
      t = pace % 760;
    const raw = 380 - Math.abs(t - 380) - 190,
      u =
        j < 16
          ? j % 4 < 2
            ? 88 + raw * 0.24
            : -119 + raw * 0.37
          : j % 4 < 2
            ? 119 + raw * 0.37
            : -119 + raw * 0.37,
      side = (j % 2 ? 1 : -1) * (3.1 + (j % 3) * 0.5);
    n.p.set(d.x + (j < 16 ? side : u), 0, d.z + (j < 16 ? u : side));
    n.rotation = (j < 16 ? Math.PI : -Math.PI / 2) + (t > 380 ? Math.PI : 0);
    n.stride = pace * (j < 16 && j % 4 < 2 ? 0.24 : 0.37);
    return;
  }
  // Walk a closed loop on the broad avenues, pausing at storefronts.
  // The palace and the gate occupy streets in the usual grid. Walk
  // around the whole palace precinct or one block clear of the gate.
  const col = (((i * 7) % 10) - 4.5) * block,
    row = (((Math.floor((i - 21) / 10) * 3 + i) % 10) - 4.5) * block;
  const local = i < 21 || (Math.abs(col) < 45 && Math.abs(row) < 45);
  const gateLane = Math.abs(col) < 45 && Math.abs(row - 155) < 20;
  const x = d.x + (local ? 0 : gateLane ? col * 3 : col),
    z = d.z + (local ? 0 : row);
  const size = local ? 40.2 + (i % 3) * 0.95 : 18.4 + (i % 3) * 0.7;
  const pace = 1.05 + 0.11 * (i % 6),
    clock = (time - n.pause) * pace + i * 19 + n.home * 7;
  const leg = 2 * size + 2,
    t = clock % (leg * 4),
    side = Math.floor(t / leg),
    s = Math.min(leg - 2, t % leg) - size;
  n.p.set(x + [s, size, -s, -size][side], 0, z + [-size, s, size, -s][side]);
  n.rotation = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][side];
  n.stride = t % leg >= leg - 2 ? null : clock;
}
