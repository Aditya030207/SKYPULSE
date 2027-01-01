import { V, type Deck, type Runner } from "../game/movement";
import { REALISM_CONFIG } from "../realism";

const S = REALISM_CONFIG.street;

// The fabric rig is instanced in local space. The first mast also carries
// the gateway lights. Keep the outer pickets in the stall uprights.
export function rigging(side: number) {
  return [
    new V(side * 7.42, 5.75, 30),
    // Beyond the tree row by more than a full capsule and a passing
    // pedestrian. The old 0.55 m slot trapped diagonal dashes.
    new V(side * 13.44, 9.64, S.planterRow + 3.6),
    new V(side * 13.44, 8.2, 25),
    new V(side * 8, 4.45, 45.12),
    new V(side * 23.4, 6.7, 45.12),
  ];
}

type Solid = (
  x: number,
  top: number,
  z: number,
  w: number,
  d: number,
  height: number,
  kind: string,
) => Deck;

export function buildStreet(
  x: number,
  z: number,
  half: number,
  parks: V[],
  buildings: Deck[],
  rand: () => number,
  solid: Solid,
) {
  const trees: { trunk: Deck; height: number; park: boolean; basin?: Deck }[] =
    [];
  const festoons: Deck[] = [],
    flags: Deck[] = [],
    lamps: Deck[] = [],
    stalls: { awning: Deck; counter: Deck; posts: Deck[] }[] = [];
  const props: Deck[] = [];
  function add(
    X: number,
    top: number,
    Z: number,
    w: number,
    d: number,
    height: number,
    kind: string,
  ) {
    const b = solid(X, top, Z, w, d, height, kind);
    b.street = true;
    if (kind === "mast" || kind === "lamp") b.surface = "metal";
    props.push(b);
    return b;
  }
  function tree(X: number, Z: number, park = false, basin?: Deck) {
    const height = S.treeHeight + rand() * S.heightRange;
    const radius = height * S.stem;
    const top = height * S.fork;
    // Keep the open space beneath the boughs usable. Only solid wood
    // and the dense central crown block movement; leaf cards can flex.
    add(
      X,
      height * 1.11,
      Z,
      height * S.crown,
      height * S.crown,
      height * 0.47,
      "boughs",
    );
    trees.push({
      trunk: add(X, top, Z, radius, radius, top, "trunk"),
      height,
      park,
      basin,
    });
  }
  for (const park of parks)
    for (const dx of [-8, 0, 8])
      for (const dz of [-7, 7])
        tree(
          park.x + dx + rand() * 3 - 1.5,
          park.z + dz + rand() * 3 - 1.5,
          true,
        );
  for (const side of [-1, 1]) {
    const rig = rigging(side);
    const [, back, front] = rig;
    const span = back.z - front.z;
    // Hang the garlands along the verge, leaving the boulevard open.
    festoons.push(
      add(
        x + front.x,
        front.y + 0.025,
        z + front.z + span / 2,
        0.17,
        span / 2,
        1.14,
        "festoon",
      ),
    );
    for (const p of rig.slice(1)) {
      const h = p.y + 0.685;
      add(x + p.x, h, z + p.z, 0.12, 0.12, h, "mast");
    }
    // The pendants beside the palace used to hang at head height.
    // Include their rigid mounting bars in the cable and camera sweeps.
    for (let i = 0; i < 4; i++) {
      const X = x + side * (8.26 + i * 1.79),
        Z = z + 23 - i * 0.52;
      const length = 6 - i * 0.76;
      flags.push(add(X, 10.21, Z, 0.82, 0.1, length + 0.8, "pennant"));
      add(X, 14.73, Z, 0.04, 0.04, 4.63, "hanger");
    }
    for (let i = 0; i < 4; i++) {
      const X = x + rig[0].x + side * i * 6.35,
        Z = z + rig[0].z;
      const top = i ? 4.18 : rig[0].y + 0.685;
      lamps.push(add(X, top, Z, 0.21, 0.21, top, "lamp"));
      add(X, 4.18, Z, 1, 0.26, 1.15, "lamp");
    }
    for (let i = 0; i < 6; i++) {
      const X = x + side * (10 + i * 4.7),
        Z = z + S.planterRow;
      tree(X, Z, false, add(X, 0.655, Z, S.planter, S.planter, 0.655, "basin"));
    }
    for (let j = 0; j < 5; j++) {
      const X = x + side * (10 + j * 5.7),
        Z = z + 46;
      const awning = add(X, 3.16, Z, 2.26, 1.64, 0.34, "awning");
      add(X, 2.84, Z - 1.59, 2.26, 0.05, 0.38, "valance");
      const counter = add(X, 1.58, Z - 0.14, 2.11, 0.86, 1.58, "counter");
      const posts: Deck[] = [];
      for (const dx of [-2, 2])
        for (const dz of [-0.88, 0.6])
          posts.push(
            add(X + dx, 3, Z + dz, 0.072, 0.072, 3 - counter.p.y, "post"),
          );
      stalls.push({ awning, counter, posts });
    }
    for (let i = 1; i <= 10; i += 4) {
      tree(x + side * (half - 12), z + i * 21);
      tree(x + i * 21, z + side * (half - 12));
    }
    for (let i = -4; i <= 4; i++) {
      if (i === 0 || i === 3) continue;
      // The avenue at +44 is already occupied by the market.
      if (i !== 1) tree(x + side * 7, z + 44 * i);
      tree(x + 44 * i, z + side * 7);
    }
  }

  // Index just the ground footprints. Crowd steering runs at 120Hz, so
  // it should never scan the kingdom or rebuild a list per pedestrian.
  const cells = new Map<number, Deck[]>(),
    empty: Deck[] = [];
  const cell = (x: number) => Math.floor(x / 8);
  for (const b of [...buildings, ...props]) {
    if (b.p.y - (b.thickness ?? 0) > 1.9) continue;
    for (let i = cell(b.p.x - b.w - 2); i <= cell(b.p.x + b.w + 2); i++)
      for (let j = cell(b.p.z - b.d - 2); j <= cell(b.p.z + b.d + 2); j++) {
        const key = i * 1024 + j;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key)!.push(b);
      }
  }
  const near = (p: V) => cells.get(cell(p.x) * 1024 + cell(p.z)) ?? empty;
  return { festoons, flags, trees, lamps, stalls, props, near };
}

// A post isn't a climbable wall. On direct impact preserve any existing
// glancing motion and feed the lost normal speed into a short side step.
export function brushPast(r: Runner, wish: V, incoming: V, b: Deck) {
  const n = r.physics.wallNormal;
  if (n.dot(wish) >= 0) return;
  const tangent = new V(-n.z, 0, n.x);
  const along = r.v.dot(tangent);
  const rate = Math.min(
    S.slideMax,
    Math.max(S.slideMin, -incoming.dot(n) * S.redirect),
  );
  if (Math.abs(along) >= rate) return;
  const offset = (r.p.x - b.p.x) * tangent.x + (r.p.z - b.p.z) * tangent.z;
  const aim = wish.dot(tangent);
  const side = Math.sign(
    Math.abs(aim) > 0.12
      ? aim
      : Math.abs(along) > 1
        ? along
        : Math.abs(offset) > 0.02
          ? offset
          : 1,
  );
  r.v.addScaledVector(tangent, side * rate - along);
}
