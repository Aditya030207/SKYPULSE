import { V, dt, type Runner } from "../game/movement";
import type { Enemy } from "../game/levels";
import { REALISM_CONFIG } from "../realism";
import type { Citizen, District } from "./kingdom";

const S = REALISM_CONFIG.street;
type Walker = { n: Citizen; last: V; tick: number; pairs: Citizen[] };

// Keep the scripted appointments, dialogue and walking clocks intact.
// Only the local position and footfall distance respond to nearby traffic.
export class FootTraffic {
  private paths = new Map<number, Walker>();
  private nearby: Walker[] = [];
  private tick = 0;
  private aim = new V();
  private option = new V();

  private clearProps(d: District, p: V) {
    for (const b of d.street.near(p)) {
      const dx = p.x - b.p.x,
        dz = p.z - b.p.z;
      const x = b.w + S.pedestrianRadius - Math.abs(dx);
      const z = b.d + S.pedestrianRadius - Math.abs(dz);
      if (x <= 0 || z <= 0) continue;
      if (x < z) p.x += dx < 0 ? -x : x;
      else p.z += dz < 0 ? -z : z;
    }
  }
  private separate(a: V, b: V, limit: number, share: number) {
    const dx = a.x - b.x,
      dz = a.z - b.z,
      q = dx * dx + dz * dz;
    if (q >= limit * limit) return;
    const dist = Math.sqrt(q);
    const x = (dist ? dx / dist : 1) * (limit - dist),
      z = (dist ? dz / dist : 0) * (limit - dist);
    a.x += x * (1 - share);
    a.z += z * (1 - share);
    if (share) {
      b.x -= x * share;
      b.z -= z * share;
    }
  }
  private anticipate(d: District, n: Citizen, r: Runner, gap: number) {
    if (r.p.y > 3 || r.p.y < -0.9 || r.speed < 1) return;
    const dx = n.p.x - r.p.x,
      dz = n.p.z - r.p.z;
    const x = r.v.x / r.speed,
      z = r.v.z / r.speed;
    const along = dx * x + dz * z;
    if (
      along <= 0 ||
      along > Math.min(S.lookAhead, r.speed * S.anticipation) ||
      r.p.y + (r.v.y * along) / r.speed > 1.8
    )
      return;
    const side = dz * x - dx * z;
    if (Math.abs(side) >= gap) return;
    let dir = Math.sign(side) || (n.id % 2 ? 1 : -1);
    // Don't back a seller into a counter. Check the entire side step
    // before committing to it, then prefer the open side of the lane.
    const target = gap * dir - side;
    const to = this.option.set(n.p.x - z * target, 0, n.p.z + x * target);
    this.clearProps(d, to);
    if ((to.z - r.p.z) * x * dir - (to.x - r.p.x) * z * dir < gap - 0.001)
      dir = -dir;
    const amount = Math.min(gap - side * dir, S.yieldSpeed * dt);
    n.p.x -= z * dir * amount;
    n.p.z += x * dir * amount;
  }

  update(
    d: District,
    people: Citizen[],
    r: Runner,
    enemies: Enemy[],
    swing: boolean,
  ) {
    this.tick++;
    const list = this.nearby;
    list.length = 0;
    if (r.p.y > 96) return;
    const gap = swing ? S.fightingGap : S.runnerGap;
    for (const n of people) {
      if (n.p.y !== 0) continue;
      let path = this.paths.get(n.id);
      if (!path) {
        path = { n, last: n.p.clone(), tick: -1, pairs: [] };
        this.paths.set(n.id, path);
      }
      const prev = path.last;
      if (path.tick === this.tick - 1 && prev.distanceToSquared(n.p) < 36) {
        // Ease back onto the authored route after stepping aside.
        this.aim.subVectors(n.p, prev).clampLength(0, S.returnSpeed * dt);
        n.p.copy(prev).add(this.aim);
      } else prev.copy(n.p);
      path.tick = this.tick;
      path.pairs.length = 0;
      this.anticipate(d, n, r, gap);
      this.clearProps(d, n.p);
      for (const other of list)
        if (other.n.p.distanceToSquared(n.p) < 4) path.pairs.push(other.n);
      list.push(path);
    }
    const hazards = enemies.filter((e) => e.active && e.hp && e.p.y < 3.6);
    for (let pass = 0; pass < S.passes; pass++) {
      for (const { n, pairs } of list) {
        for (const b of pairs)
          this.separate(n.p, b.p, S.pedestrianRadius * 2, 0.5);
        for (const m of hazards)
          this.separate(n.p, m.p, m.radius + S.pedestrianRadius, 0);
        if (r.p.y < 1.82 && r.p.y > -1.7) this.separate(n.p, r.p, gap, 0);
        this.clearProps(d, n.p);
      }
    }
    for (const { n, last } of list) {
      const dx = n.p.x - last.x,
        dz = n.p.z - last.z,
        step = Math.hypot(dx, dz);
      if (step > 0.001) {
        n.rotation = Math.atan2(-dx, -dz);
        n.stride = n.motion.distance + step;
      } else n.stride = null;
      last.copy(n.p);
    }
  }
}
