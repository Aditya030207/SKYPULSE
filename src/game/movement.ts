import { Vector3 as V, Box3, Ray } from "three";
export { V };
export const dt = 1 / 120,
  clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export interface Deck {
  p: V;
  w: number;
  d: number;
  velocity: V;
  kind: string;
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
export function clearance(from: V, to: V, walls: Box3[]) {
  const delta = to.clone().sub(from),
    r = new Ray(from, delta.clone().normalize()),
    pt = new V();
  let n = delta.length();
  for (const b of walls)
    if (r.intersectBox(b, pt)) n = Math.min(n, pt.distanceTo(from));
  return n;
}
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
  constructor(public fx = (kind: string, p: V) => {}) {}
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
  }
  target(k: Keys, anchors: V[], walls: Box3[]) {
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
        clearance(origin, a, walls) < dist - 0.2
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
    this.rope = undefined;
    if (good) {
      this.v.y = clamp(this.v.y + 3, 5, 12);
      this.gain(this.skills.includes("Twin") ? 15 : 7);
      this.move("release");
    }
  }
  lift() {
    if (this.ground) {
      this.v.add(this.ground.velocity);
      this.ground = undefined;
    }
    this.coyote = 0;
  }
  tick(k: Keys, decks: Deck[], walls: Box3[], anchors: V[], wind: boolean) {
    const { down, hit, yaw } = k,
      { p, v } = this;
    this.prev.copy(p);
    this.time += dt;
    this.wind = wind;
    for (const key of [
      "land",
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
      p.addScaledVector(this.ground.velocity, dt);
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
    if (moving) this.facing = Math.atan2(dir.x, -dir.z);
    if (hit.has("jump")) this.buffer = 0.14;
    if (this.buffer && (this.coyote || this.jump < 2 || this.wall)) {
      this.jump = this.coyote || this.wall ? 1 : 2;
      this.buffer = 0;
      this.release(false);
      this.lift();
      v.y = this.jump === 1 ? 11.8 : 10.7;
      this.wall = 0;
      this.move(this.jump === 2 ? "double" : "jump");
    }
    if (hit.has("grapple")) {
      if (this.rope) this.release();
      else {
        const a = this.target(k, anchors, walls);
        if (a) {
          this.lift();
          this.rope = a;
          this.length = this.chest.distanceTo(a);
          this.latch = this.time;
          v.y = Math.max(v.y, 6);
          this.move("hook");
        } else this.fx("miss", p);
      }
    }
    if (
      this.rope &&
      (!anchors.includes(this.rope) ||
        clearance(this.chest, this.rope, walls) <
          this.chest.distanceTo(this.rope) - 0.3)
    )
      this.release(false);
    if (
      !this.dash &&
      ((hit.has("sprint") && !this.ground) || hit.has("dodge"))
    ) {
      if (this.spend(15)) {
        this.release(false);
        this.lift();
        this.dash = 0.55;
        this.immune = 0.28;
        const y = v.y;
        v.copy(moving ? dir : flat(yaw)).multiplyScalar(28);
        v.y = Math.max(y, 2);
        this.move("dash");
      } else this.fx("empty", p);
    }
    const ground = !!this.ground;
    this.glide =
      !ground && v.y < 0 && down.has("jump") && this.wings && !this.rope;
    const speed =
      (this.glide ? 16 : down.has("sprint") ? 13 : 8.5) *
      (this.over ? 1.35 : 1);
    if (!this.stun && this.dash < 0.33) {
      const accel =
        dt *
        (ground ? 74 : this.skills.includes("Fins") ? 34 : 22) *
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
      if (this.glide) v.y = Math.max(-2.6, v.y);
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
      v.x *= 0.992;
      v.z *= 0.992;
    }
    v.clampLength(0, 34);
    p.addScaledVector(v, dt);
    for (const b of walls) {
      if (p.y > b.max.y || p.y + 1.65 < b.min.y) continue;
      const dx = p.x - clamp(p.x, b.min.x, b.max.x),
        dz = p.z - clamp(p.z, b.min.z, b.max.z),
        dist = Math.hypot(dx, dz);
      if (dist >= 0.37) continue;
      if (Math.abs(dx) > Math.abs(dz)) {
        p.x += Math.sign(dx) * (0.37 - Math.abs(dx));
        v.x = 0;
      } else {
        p.z += Math.sign(dz) * (0.37 - Math.abs(dz));
        v.z = 0;
      }
      if (!ground && this.speed > 6 && down.has("sprint") && v.y < 1) {
        this.wall = 0.13;
        v.y = Math.max(v.y, this.skills.includes("Boots") ? 1 : -1);
      }
    }
    let floor: Deck | undefined;
    for (const b of decks) {
      if (!inside(p, b, 0.1)) continue;
      const h = p.y - b.p.y,
        old = this.prev.y - b.p.y + b.velocity.y * dt;
      if (h > 0.025 || h < -4) continue;
      if (
        h >= -1.15 &&
        (this.ground === b ||
          (old >= -0.03 && v.y <= b.velocity.y + 0.01) ||
          (old < -0.03 && v.y > -9 && moving))
      ) {
        if (!floor || floor.p.y < b.p.y) floor = b;
      } else if (old < -0.03 && h < -0.05) {
        if (Math.abs(this.prev.x - b.p.x) > b.w) {
          p.x = b.p.x + Math.sign(p.x - b.p.x) * (b.w + 0.13);
          v.x = 0;
        } else if (Math.abs(this.prev.z - b.p.z) > b.d) {
          p.z = b.p.z + Math.sign(p.z - b.p.z) * (b.d + 0.13);
          v.z = 0;
        }
      }
    }
    if (floor) {
      if (!ground) {
        this.land = v.y < -15 ? 0.36 : 0.16;
        this.fx(this.land > 0.2 ? "hard" : "land", p);
        v.sub(floor.velocity);
      }
      p.y = floor.p.y;
      v.y = 0;
      this.ground = floor;
      this.jump = 0;
      if (this.rope && this.time - this.latch > 0.2) this.release(false);
    } else if (this.ground) {
      v.add(this.ground.velocity);
      this.ground = undefined;
      this.jump = 1;
    }
    if (this.speed > 8 && !this.over && moving)
      this.gain(dt * (this.rope ? 13 : this.speed > 11 ? 8 : 3));
    if (this.ground && this.speed > 3 && (this.step += this.speed * dt) > 2.5) {
      this.fx("step", p);
      this.step = 0;
    }
  }
}
