import { Vector3 as V, type Box3 } from "three";
import { Physics } from "./physics";
export { V };
export const dt = 1 / 120,
  clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export interface Deck {
  p: V;
  w: number;
  d: number;
  velocity: V;
  kind: string;
  thickness?: number;
  street?: boolean;
  streetProps?: Deck[];
  surface?: import("../realism").Surface;
}
export const deck = (
  x: number,
  y: number,
  z: number,
  w = 9,
  d = w,
  kind = "isle",
): Deck => ({ p: new V(x, y, z), w, d, velocity: new V(), kind });
export type Keys = {
  down: Set<string>;
  hit: Set<string>;
  yaw: number;
  pitch: number;
};
export const keys = (): Keys => ({
  down: new Set(),
  hit: new Set(),
  yaw: 0,
  pitch: -0.15,
});
export const flat = (yaw: number) => new V(Math.sin(yaw), 0, -Math.cos(yaw));
export const aim = ({ yaw, pitch }: Keys) =>
  flat(yaw).multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
export function inside(a: V, b: Deck, margin = 0) {
  return (
    Math.abs(a.x - b.p.x) <= b.w + margin &&
    Math.abs(a.z - b.p.z) <= b.d + margin
  );
}
export class Runner {
  p = new V();
  prev = new V();
  v = new V();
  facing = 0;
  bank = 0;
  launch = 0;
  stride = 0;
  energy = 60;
  hp = 100;
  time = 0;
  lastMove = -5;
  chain = "";
  jump = 0;
  coyote = 0;
  buffer = 0;
  dash = 0;
  immune = 0;
  stun = 0;
  land = 0;
  wall = 0;
  glide = false;
  wind = false;
  over = 0;
  rope?: V;
  length = 0;
  latch = 0;
  ground?: Deck;
  skills: string[] = [];
  wings = false;
  step = 0;
  readonly physics: Physics;
  constructor(
    decks: Deck[] = [],
    walls: Box3[] = [],
    public fx = (kind: string, p: V) => {},
  ) {
    this.physics = new Physics(decks, walls);
  }
  get max() {
    return this.skills.includes("Cell") ? 140 : 100;
  }
  get speed() {
    return Math.hypot(this.v.x, this.v.z);
  }
  get chest() {
    return this.p.clone().add(new V(0, 1.15, 0));
  }
  gain(n: number) {
    this.energy = Math.min(
      this.max,
      this.energy + n * (this.skills.includes("Flux") ? 1.4 : 1),
    );
  }
  spend(n: number) {
    if (this.skills.includes("Circuit") && n < this.max) n *= 0.8;
    if (this.energy < n) return false;
    this.energy -= n;
    return true;
  }
  reset(b: Deck) {
    this.prev.copy(this.p.copy(b.p));
    this.ground = b;
    this.rope = undefined;
    this.v.setScalar(0);
    this.jump =
      this.wall =
      this.dash =
      this.stun =
      this.over =
      this.buffer =
      this.land =
        0;
    this.hp = 100;
    this.energy = Math.max(this.energy, 55);
    this.immune = 2;
    this.glide = false;
    this.step = 0;
    this.facing = this.bank = this.launch = this.coyote = 0;
    this.stride = 0;
  }
  target(k: Keys, anchors: V[]) {
    const origin = this.chest,
      dir = aim(k);
    let best = 0.36,
      out: V | undefined;
    for (const a of anchors) {
      const diff = a.clone().sub(origin),
        dist = diff.length(),
        score = dir.dot(diff.normalize()) - 0.004 * dist;
      if (
        dist < 2 ||
        dist > (this.skills.includes("Cable") ? 49 : 37) ||
        score <= best ||
        this.physics.clearance(origin, a) < dist - 0.2
      )
        continue;
      best = score;
      out = a;
    }
    return out;
  }
  move(type: string) {
    this.fx(type, this.p);
    if (
      this.speed > 7 &&
      type !== "hook" &&
      this.chain !== type &&
      this.time - this.lastMove > 0.3
    ) {
      this.gain(4);
      this.chain = type;
      this.lastMove = this.time;
    }
  }
  release(boost = true) {
    if (!this.rope) return;
    const good = boost && this.time - this.latch > 0.32 && this.speed > 10;
    if (good) {
      const climb = clamp((this.rope.y - this.p.y - 6) * 1.16, 0, 5);
      this.v.y = clamp(this.v.y + 3, 5 + climb, 12);
      this.gain(this.skills.includes("Twin") ? 15 : 7);
      this.launch = 0.38;
      this.move("release");
    }
    this.rope = undefined;
  }
  lift() {
    if (this.ground) {
      this.v.add(this.ground.velocity);
      this.ground = undefined;
    }
    this.coyote = 0;
  }
  tick(k: Keys, anchors: V[], wind: boolean, tracking = false) {
    const { down, hit, yaw } = k,
      { p, v } = this;
    this.prev.copy(p);
    this.time += dt;
    this.wind = wind;
    for (const key of [
      "land",
      "launch",
      "immune",
      "stun",
      "dash",
      "buffer",
      "coyote",
      "wall",
      "over",
    ] as const)
      this[key] = Math.max(0, this[key] - dt);
    if (this.ground) {
      this.coyote = 0.115;
      this.jump = 0;
    }
    const axis = (a: string, b: string) =>
      Number(down.has(a)) - Number(down.has(b));
    const dir = flat(yaw)
      .multiplyScalar(axis("forward", "back"))
      .addScaledVector(flat(yaw + Math.PI / 2), axis("right", "left"))
      .normalize();
    const moving = dir.lengthSq() > 0;
    const right = flat(yaw + Math.PI / 2);
    const turn = dir.dot(right) - v.dot(right) / Math.max(9, this.speed);
    this.bank +=
      (clamp(turn * 0.64 + dir.dot(right) * 0.36, -1, 1) - this.bank) *
      (1 - Math.exp(-dt * 9));
    if (moving) this.facing = Math.atan2(dir.x, -dir.z);
    if (hit.has("jump")) this.buffer = 0.14;
    if (this.buffer && (this.coyote || this.jump < 2 || this.wall)) {
      this.jump = this.coyote || this.wall ? 1 : 2;
      this.buffer = 0;
      this.release(false);
      const liftSpeed = this.ground?.velocity.y ?? 0;
      this.lift();
      v.y = (this.jump === 1 ? 11.8 : 10.7) + liftSpeed;
      this.wall = 0;
      this.move(this.jump === 2 ? "double" : "jump");
    }
    if (hit.has("grapple")) {
      if (this.rope) this.release();
      else {
        const a = this.target(k, anchors);
        if (a) {
          this.lift();
          this.rope = a;
          this.length = this.chest.distanceTo(a);
          this.latch = this.time;
          // A high anchor needs more lift before the rope turns vertical.
          v.y = Math.max(v.y, 6 + clamp((a.y - p.y - 9) * 1.35, 0, 5.8));
          this.move("hook");
        } else this.fx("miss", p);
      }
    }
    if (
      this.rope &&
      (!anchors.includes(this.rope) ||
        this.physics.clearance(this.chest, this.rope) <
          this.chest.distanceTo(this.rope) - 0.3)
    )
      this.release(false);
    if (
      !this.dash &&
      ((hit.has("sprint") && !this.ground) || hit.has("dodge"))
    ) {
      if (this.spend(15)) {
        // Leave room to brake after a locked sidestep on a narrow deck.
        const sidestep =
          tracking && this.ground && Math.abs(dir.dot(right)) > 0.9;
        this.release(false);
        this.lift();
        this.dash = 0.55;
        this.immune = Math.max(this.immune, 0.28);
        const y = v.y;
        v.copy(moving ? dir : flat(yaw)).multiplyScalar(sidestep ? 18 : 28);
        v.y = Math.max(y, 2);
        this.move("dash");
      } else this.fx("empty", p);
    }
    const ground = !!this.ground;
    this.glide =
      !ground && v.y < 0 && down.has("jump") && this.wings && !this.rope;
    const speed =
      (this.glide
        ? 18
        : ground && down.has("walk")
          ? 3.45
          : down.has("sprint")
            ? 13
            : 8.5) * (this.over ? 1.35 : 1);
    if (!this.stun && this.dash < 0.33) {
      const accel =
        dt *
        (ground
          ? !moving
            ? 87
            : v.dot(dir) < 0
              ? 106
              : 74
          : (this.skills.includes("Fins") ? 34 : 22) + (this.glide ? 14 : 0)) *
        (this.over ? 1.55 : 1);
      if (ground || moving) {
        const diff = dir
          .clone()
          .multiplyScalar(speed)
          .sub(new V(v.x, 0, v.z));
        if (!ground && v.dot(dir) > speed)
          diff.addScaledVector(dir, v.dot(dir) - speed);
        v.add(diff.clampLength(0, accel));
      }
    }
    if (!ground) {
      v.y -= dt * (v.y > 0 && !down.has("jump") && !this.rope ? 39 : 25);
      if (this.glide) {
        const dive = clamp(-k.pitch - 0.22, 0, 0.78);
        v.y = Math.max(-2.35 - dive * 8 + Math.max(0, k.pitch) * 0.9, v.y);
        if (moving && dive > 0 && this.speed < 24)
          v.addScaledVector(dir, dt * 13 * dive);
      }
      if (this.wall) v.y = Math.max(-1.4, v.y);
      if (wind) {
        v.y = Math.min(12, v.y + dt * 56);
        if (this.speed > 6) this.gain(dt * 5);
      }
    }
    if (this.rope) {
      const delta = this.rope.clone().sub(this.chest),
        distance = delta.length(),
        t = this.time - this.latch;
      this.length = Math.max(3, this.length - dt * 12);
      v.addScaledVector(delta.normalize(), dt * 37);
      if (distance >= this.length) {
        v.addScaledVector(
          delta,
          Math.max(
            0,
            Math.min(14, (distance - this.length) * 15 + 6) - v.dot(delta),
          ),
        );
      }
      if (
        t > 0.23 &&
        (distance < 4.3 || t > 2.6 || (delta.y > 0.86 && this.speed > 8))
      )
        this.release();
    }
    if (this.rope && this.speed > 21) {
      const s = 21 / this.speed;
      v.x *= s;
      v.z *= s;
    }
    if (!ground && !moving && !this.rope && this.speed > 5) {
      // Releasing movement brakes a landing once the feet are safely over
      // the island. Keep the airborne arc intact while crossing open sky.
      const overDeck =
        v.y < 0 &&
        this.dash < 0.33 &&
        this.physics.decks.some(
          (b) => p.y >= b.p.y && p.y - b.p.y < 9 && inside(p, b, -1.6),
        );
      const drag = overDeck ? Math.exp(-dt * 3.5) : 0.992;
      v.x *= drag;
      v.z *= drag;
    }
    v.clampLength(0, 34);
    // Input velocity is deck-relative. Convert once on entry to Jolt and
    // leave world velocity intact when walking off a moving platform.
    const previous = this.ground;
    if (previous) v.add(previous.velocity);
    const impact = v.y;
    const floor = this.physics.move(p, v, dt, moving, previous);
    if (
      this.physics.wallContact &&
      !ground &&
      this.speed > 6 &&
      down.has("sprint") &&
      v.y < 1
    ) {
      this.wall = 0.13;
      v.y = Math.max(v.y, this.skills.includes("Boots") ? 1 : -1);
    }
    this.ground = floor;
    if (floor) {
      if (!previous) {
        this.land = impact - floor.velocity.y < -15 ? 0.36 : 0.16;
        this.fx(this.land > 0.2 ? "hard" : "land", p);
      }
      this.launch = 0;
      v.sub(floor.velocity);
      v.y = 0;
      this.jump = 0;
      if (this.rope && this.time - this.latch > 0.2) this.release(false);
    } else if (previous) this.jump = 1;
    if (this.speed > 8 && !this.over && moving)
      this.gain(dt * (this.rope ? 13 : this.speed > 11 ? 8 : 3));
    if (this.ground) {
      const distance = this.speed * dt;
      this.stride +=
        (distance * Math.PI) / (1.72 + Math.min(1, this.speed / 13) * 0.69);
      this.step += distance;
    }
    if (this.ground && this.speed > 3 && this.step > 2.28) {
      this.fx("step", p);
      this.step = 0;
    }
  }
}
