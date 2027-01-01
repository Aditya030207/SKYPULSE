import { keepers, tempest, type BossStyle } from "./bosses";
import { REALISM_CONFIG } from "../realism";
import type { Route } from "./routes";
import { Box3 } from "three";
import { deck, V, type Deck } from "./movement";
export const types = {
  Drone: [48, 11, 1.46, 1.15],
  Guardian: [260, 18, 1.8, 2.2],
  Sentinel: [97, 16, 1.38, 1.55],
  Ravager: [74, 16, 1.85, 1.65],
  Warden: [105, 20, 1.96, 1.5],
  Engine: [58, 0, 0, 1.2],
  Siphon: [139, 16, 1.88, 1.85],
  Core: [326, 22, 1.52, 2.55],
};
export type Kind = keyof typeof types;
export type Attack = "shot" | "volley" | "dive" | "blast" | "sweep" | "slam";
export class Enemy {
  style?: BossStyle;
  rig?: import("../art/guardian").RigMotion;
  portVelocity?: V;
  sweepSpent = false;
  get contactProfile() {
    const minions = REALISM_CONFIG.minions.profiles;
    if (minions[this.kind])
      return minions[this.species ?? this.kind] ?? minions[this.kind];
    return this.kind === "Guardian" && this.style
      ? REALISM_CONFIG.bosses.contact.profiles[this.style.name]
      : undefined;
  }
  specialTime = 0;
  level = 1;
  attack: Attack = "shot";
  warning = 0;
  released = Infinity;
  stagger = 0;
  falling = 0;
  interrupted: { age: number; time: number } | undefined;
  impactAge = Infinity;
  impact = new V();
  bladeAt = -Infinity;
  shield = 0;
  get enraged() {
    return (
      this.kind === "Guardian" &&
      this.hp <= this.max * REALISM_CONFIG.bosses.armor
    );
  }
  species?: string;
  hp: number;
  max: number;
  p = new V();
  start = new V();
  vel = new V();
  mark = new V();
  steering = new V();
  clock = 0;
  flash = 0;
  cool = 0;
  phase = "idle";
  active = true;
  hits = 0;
  constructor(
    public id: string,
    public kind: Kind,
    public base: Deck,
    x: number,
    y: number,
    z: number,
  ) {
    this.hp = this.max = types[kind][0];
    this.start.set(x, y, z);
    this.p.copy(base.p).add(this.start);
    this.cool = 0.22 + Math.abs(x) * 0.035;
  }
  get fallDuration() {
    return this.kind === "Guardian" ? 1.18 : 0.64;
  }
  get radius() {
    return types[this.kind][3];
  }
}
export const hasWall = (reg: number, id: number, side: number) =>
  reg === 1
    ? id === 0 || id === 3
    : reg === 2
      ? id === 1 || id === 3
      : reg === 3
        ? id === 2
        : id === 2 || (id === 1 && side === 1);
export class MapData {
  // Platforms pause in place while the runner is down in the city.
  motionTime = 0;
  decks: Deck[] = [];
  walls: Box3[] = [];
  anchors: V[] = [];
  mobs: Enemy[] = [];
  current: V[] = [];
  gems: V[] = [];
  shipAnchors: V[] = [];
  side: Deck[] = [];
  lifts: { i: number; y: number }[] = [];
  constructor(
    public region: number,
    route?: Route,
  ) {
    const d = deck;
    if (route?.slot) {
      this.decks = [d(0, 0, 0, 11, 12)];
      let z = 0;
      for (const [j, [x, y, length, w]] of route.path.entries()) {
        const i = j + 1,
          lift = route.lifts.includes(i);
        const b = d(
          x,
          y,
          (z -= length),
          w ?? (i === route.path.length ? 13 : 11),
          11,
          lift ? "lift" : "isle",
        );
        if (lift) this.lifts.push({ i, y });
        if (route.winds.includes(i))
          this.current.push(
            this.decks[j].p
              .clone()
              .lerp(b.p, 0.53)
              .setY(y - 2),
          );
        this.decks.push(b);
      }
      for (const [i, , ...kinds] of route.tasks) {
        kinds.forEach((kind, j) =>
          this.enemy(
            i,
            kind,
            kinds.length === 1 ? 0 : j ? 3 : -3,
            kind === "Engine"
              ? 1.45
              : kind === "Drone" || kind === "Warden" || kind === "Ravager"
                ? 3
                : 2,
            -3 - j,
          ),
        );
      }
      for (const i of [1, route.path.length - 2]) {
        const b = this.decks[i].p;
        this.side.push(d(b.x + (b.x > 0 ? -22 : 22), b.y + 2, b.z - 15, 6));
      }
    } else if (region === 0) {
      this.decks = [
        d(0, 0, 0, 10, 12),
        d(1, 1, -35, 11, 11),
        d(-5, 3, -69, 10, 10),
        d(3, 4, -105, 14, 14),
        d(0, 7, -145, 13, 12),
      ];
      this.side = [d(21, 3, -50, 6), d(-24, 6, -85, 7)];
      this.enemy(1, "Drone", 3, 2, -1);
      this.enemy(2, "Drone", -4, 3, -2);
      this.enemy(3, "Guardian", 0, 2, -3);
      this.current.push(new V(0, -2, -18));
    } else if (region === 1) {
      this.decks = [
        d(0, 0, 0, 11, 12),
        d(-6, 3, -34, 9, 9, "lift"),
        d(0, 5, -75, 10, 15, "ship"),
        d(6, 4, -116, 9, 10),
        d(1, 8, -151, 13, 12),
      ];
      this.side = [d(-25, 5, -56, 7), d(26, 8, -99, 6)];
      this.enemy(1, "Drone", 3, 3, 1);
      this.enemy(2, "Sentinel", 2, 2, -2);
      this.enemy(2, "Drone", -3, 3, -6);
      for (const x of [-6, 6]) this.enemy(2, "Engine", x, 1.4, -7);
      this.shipAnchors = [
        new V(-6, 12, -62),
        new V(6, 12, -62),
        new V(0, 14, -74),
      ];
    } else if (region === 2) {
      this.decks = [
        d(0, 0, 0, 10, 12),
        d(6, 4, -37, 10, 10),
        d(-6, 6, -75, 10, 11),
        d(-4, 3, -113, 11, 12),
        d(6, 8, -151, 12, 13),
        d(0, 10, -191, 13, 12),
      ];
      this.side = [d(26, 4, -64, 6), d(-23, 7, -135, 7)];
      this.current.push(new V(3, 1, -21), new V(0, 4, -56), new V(1, 6, -134));
      this.enemy(1, "Ravager", 0, 3, -4);
      this.enemy(2, "Warden", 3, 3, -2);
      this.enemy(3, "Ravager", -4, 3, 1);
      this.enemy(4, "Warden", -2, 3, 1);
    } else if (region === 3) {
      this.decks = [
        d(0, 0, 0, 11, 11),
        d(-7, 3, -38, 10, 11),
        d(3, 6, -78, 11, 13),
        d(6, 8, -116, 10, 10),
        d(0, 10, -158, 18, 18),
      ];
      this.side = [d(23, 6, -58, 6), d(-23, 10, -127, 7)];
      this.enemy(2, "Sentinel", 0, 2, -3);
      this.enemy(3, "Ravager", -2, 3, 1);
      this.enemy(4, "Siphon", -7, 5, -9);
      this.enemy(4, "Siphon", 7, 5, -9);
      // Offset the right turbine by half a cycle and alternate its attack.
      this.mobs[3].cool += types.Siphon[2] / 2;
      this.mobs[3].hits = 1;
      this.enemy(4, "Core", 0, 5, -9);
      this.current.push(new V(-2, 3, -59), new V(4, 8, -95), new V(3, 6, -138));
    }
    for (const m of this.mobs) {
      if (m.kind === "Guardian")
        m.style = keepers[route?.slot ? region + 1 : 0];
      if (m.kind === "Core") m.style = tempest;
    }
    for (let i = 1; i < this.decks.length; i++) {
      const b = this.decks[i],
        a = this.decks[i - 1];
      if (b.kind !== "ship")
        this.anchors.push(
          a.p
            .clone()
            .lerp(b.p, 0.62)
            .setY(Math.max(a.p.y, b.p.y) + 8),
        );
      this.gems.push(b.p.clone().add(new V(i % 2 ? -5 : 5, 1, 2)));
    }
    for (const s of this.side) {
      this.gems.push(s.p.clone().add(new V(0, 1, 0)));
      this.anchors.push(s.p.clone().add(new V(0, 7, 0)));
    }
    this.decks.push(...this.side);
    for (const [i, b] of this.decks.entries()) {
      if (b.kind !== "isle" || this.side.includes(b)) continue;
      for (const sign of [-1, 1]) {
        if (
          (region === 0 && [0, 2, this.last].includes(i)) ||
          (region === 3 && i !== this.last)
        ) {
          const x = b.p.x + sign * (region === 0 ? 4.1 : 5.5),
            z = b.p.z - b.d * (region === 0 ? 0.58 : 0.66);
          this.walls.push(
            new Box3(
              new V(x - 0.8, b.p.y, z - 0.8),
              new V(x + 0.8, b.p.y + 5, z + 0.8),
            ),
          );
        }
        if (!hasWall(region, i, sign)) continue;
        const x = b.p.x + sign * (b.w - 2),
          z = b.p.z - 2;
        this.walls.push(
          new Box3(
            new V(x - 1, b.p.y, z - 3.8),
            new V(x + 1, b.p.y + 5 + (i % 3) * 2, z + 3.8),
          ),
        );
      }
    }
  }
  get last() {
    return this.decks.length - this.side.length - 1;
  }
  enemy(i: number, t: Kind, x: number, y: number, z: number) {
    this.mobs.push(
      new Enemy("m" + this.mobs.length, t, this.decks[i], x, y, z),
    );
  }
}
