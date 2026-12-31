import { MapData } from "../game/levels";
import { routes } from "../game/routes";
import { V, dt, type Keys, type Runner, type Deck } from "../game/movement";
import { REALISM_CONFIG } from "../realism";
import { pages } from "./story";
import type { Kingdom } from "./kingdom";
const C = REALISM_CONFIG.skyways;
// Build once, before Jolt is created. Inactive paths remain solid and can
// be visited in free roam. All coordinates, including ship motion, are global.
export function skyways(world: Kingdom) {
  const lanes = world.districts.map(() => 0);
  return routes.map((route, i) => {
    const d = world.districts[pages[i].city],
      lane = lanes[d.id]++;
    const offset = new V(d.x + C.lanes[lane], C.height, d.z + C.start);
    const map = new MapData(route.region, route);
    for (const b of map.decks) b.p.add(offset);
    for (const v of [
      ...map.gems,
      ...map.current,
      ...map.shipAnchors,
      ...map.anchors,
    ])
      v.add(offset);
    for (const m of map.mobs) m.p.add(offset);
    for (const w of map.walls) w.translate(offset);
    for (const lift of map.lifts) lift.y += offset.y;
    return map;
  });
}
export function insideRoute(r: Runner, map: MapData) {
  const p = r.p,
    a = map.decks[0].p;
  return (
    p.y > a.y - C.drop &&
    p.y < a.y + C.ceiling &&
    Math.abs(p.x - a.x) < C.width &&
    p.z < a.z + C.margin &&
    p.z > map.decks[map.last].p.z - C.margin
  );
}
// The launch current flies above the rigging and then brakes over the
// checkpoint. Each step uses the same collision sweep as normal flight.
export class Current {
  phase = 0;
  age = 0;
  constructor(public end: Deck) {}
  tick(r: Runner, k: Keys) {
    const { p, v } = r;
    if (
      k.hit.has("jump") ||
      k.hit.has("grapple") ||
      (this.age += dt) > C.timeout
    )
      return false;
    const goal = this.end.p.clone();
    if (this.phase < 2) goal.y = C.height + C.clearance;
    if (!this.phase) {
      goal.x = p.x;
      goal.z = p.z;
    }
    const delta = goal.sub(p);
    if (delta.length() < 0.46 && this.phase < 2) this.phase++;
    const speed = Math.min(C.speed, delta.length() * C.brake);
    v.copy(delta).setLength(speed);
    r.prev.copy(p);
    r.ground = r.physics.move(p, v, dt, false, r.ground);
    r.time += dt;
    r.glide = !r.ground;
    r.step++;
    if (this.phase === 1) r.facing = Math.atan2(v.x, -v.z);
    if (this.phase === 2) {
      const turn = 1 - Math.exp(-C.brake * dt);
      k.yaw += Math.atan2(-Math.sin(k.yaw), Math.cos(k.yaw)) * turn;
      k.pitch += (-0.144 - k.pitch) * turn;
      r.facing = k.yaw;
    }
    if (this.phase === 2 && r.ground === this.end) {
      v.setScalar(0);
      r.glide = false;
      return false;
    }
    return true;
  }
}
