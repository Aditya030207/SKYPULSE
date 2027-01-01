import {
  advanceBoss,
  bossRay,
  bossNear,
  isBossTarget,
  sweepContact,
  chargeContact,
  muzzle,
} from "./bossContact";
import { stage, signature } from "./bosses";
import { REALISM_CONFIG } from "../realism";
import {
  type Profile,
  health,
  light,
  physical,
  recoveryBonus,
  weapons,
} from "../realm/loadout";
import { V, Runner, aim, dt, clamp, type Keys, inside } from "./movement";
import { type MapData, Enemy, types, type Attack } from "./levels";
import { type Save, abilities, costs } from "./progress";
// Pick an attack at wind-up. Its warning, visuals and eventual hit all
// describe the same move, including when the player dodges during the cue.
export function intent(m: Enemy, dist: number): Attack {
  if (m.style) {
    const phase = stage(m);
    if (m.kind === "Guardian" && dist < 9 && phase > 1 && m.hits % 2 === 1)
      return "slam";
    if (
      m.kind === "Guardian" &&
      dist < (m.contactProfile?.[1] ?? 4.5) &&
      (phase === 1 || m.hits % 3 !== 2)
    )
      return "sweep";
    if (m.kind === "Core" && phase === 2)
      return m.hits % 2 ? "blast" : "volley";
    const cycle = m.style.cycle;
    return cycle[(m.hits + phase - 1) % cycle.length];
  }
  if (m.enraged && dist < 9 && m.hits % 2 === 1) return "slam";
  const cycle = REALISM_CONFIG.minions.cycles[m.species ?? m.kind];
  if (cycle) {
    if (m.kind === "Sentinel" && dist < (m.contactProfile?.[1] ?? 0))
      return "sweep";
    if (m.kind === "Drone" && !m.species && m.level >= 8 && m.hits % 3 === 2)
      return "volley";
    return cycle[m.hits % cycle.length];
  }
  if (m.kind === "Guardian" && dist < 4.5) return "sweep";
  if (["Guardian", "Core", "Siphon"].includes(m.kind) && m.hits % 2 === 1)
    return "blast";
  if (m.kind === "Core" || m.enraged) return "volley";
  return "shot";
}
export const warningLabel: Record<Attack, string> = {
  shot: "Shot",
  volley: "Spread",
  dive: "Charge",
  blast: "Blast",
  sweep: "Sweep",
  slam: "Slam",
};
export const waveSpeed = 15;
export function waveRadius(z: Zone) {
  return Math.min(z.r, Math.max(0, -z.t * waveSpeed));
}
export function waveETA(z: Zone, p: V) {
  const d = Math.hypot(p.x - z.p.x, p.z - z.p.z);
  if (!z.wave || z.struck || d > z.r) return Infinity;
  return z.t + Math.max(0, d - 0.61) / waveSpeed;
}
function awakened(m: Enemy) {
  return m.kind === "Core" ? stage(m) === 3 : m.enraged;
}
export function evade(m: Enemy) {
  return (
    (m.attack === "slam" && m.style?.crest === 3
      ? "Twin slam"
      : m.attack === "blast" && m.style && awakened(m)
        ? m.style.skill
        : m.attack === "volley" && volley(m).length > 3
          ? "Barrage"
          : warningLabel[m.attack]) +
    (m.attack === "slam"
      ? m.clock > 0.35
        ? " · Brace"
        : " · Jump"
      : m.attack === "blast"
        ? " · Move"
        : " · Dodge")
  );
}
export const spreadAngles = [-0.21, 0, 0.21];
export function volley(m: Enemy) {
  const angle = REALISM_CONFIG.minions.spread[m.species ?? m.kind];
  if (angle) return [-angle, 0, angle];
  return m.style &&
    stage(m) > 1 &&
    (m.style.crest === 2 || (m.kind === "Core" && stage(m) === 3))
    ? REALISM_CONFIG.bosses.barrage
    : spreadAngles;
}
export function blastRadius(m: Enemy) {
  return m.kind === "Core" ? 5 : m.species === "Shard drake" ? 4.7 : 3.8;
}
const arsenal = REALISM_CONFIG.arsenal;
export interface Bolt {
  weapon?: number;
  target?: Enemy;
  pierced?: Enemy[];
  p: V;
  v: V;
  damage: number;
  time: number;
  bad: boolean;
}
export interface Zone {
  owner?: Enemy;
  duration?: number;
  wave?: boolean;
  struck?: boolean;
  p: V;
  t: number;
  r: number;
  damage: number;
}
export class Combat {
  bolts: Bolt[] = [];
  zones: Zone[] = [];
  impacts: Zone[] = [];
  clearAttacks() {
    this.zones = [];
    this.impacts = [];
    this.bolts = [];
    this.sparks = [];
    this.aimTime = 0;
    this.shotAge = Infinity;
  }
  get framing() {
    const m = this.focus;
    if (!m) return 0;
    if (m.kind === "Core" || m.kind === "Siphon" || m.kind === "Warden")
      return 1;
    if (m.kind !== "Guardian" && m.kind !== "Sentinel") return 0.54;
    return clamp((10 - this.r.p.distanceTo(m.p)) / 6, 0, 1);
  }
  // Remove only inward motion. Preserve strafing, jumping and the deck boundary.
  private separate(m: Enemy) {
    const r = this.r;
    if (
      (m.kind !== "Guardian" && m.kind !== "Sentinel") ||
      Math.abs(r.p.y - m.base.p.y) > 2.6 ||
      r.rope
    )
      return;
    const gap = m.contactProfile?.[0] ?? m.radius + 0.85;
    const normal = r.p.clone().sub(m.p).setY(0);
    const d = normal.length();
    if (d >= gap) return;
    if (d < 0.001) normal.set(-Math.sin(r.facing), 0, Math.cos(r.facing));
    else normal.divideScalar(d);
    const dest = r.p.clone().addScaledVector(normal, gap - d);
    const from = r.chest;
    if (
      !inside(dest, r.ground ?? m.base, -0.42) ||
      (m.base.streetProps && !r.physics.hasRoom(r.p, dest, 0.35, 1.66)) ||
      r.physics.clearance(from, dest.clone().setY(from.y)) < gap - d - 0.001 ||
      r.physics.clearance(from, m.p) < from.distanceTo(m.p) - 0.01
    )
      return;
    r.p.copy(dest);
    r.v.addScaledVector(normal, -Math.min(0, r.v.dot(normal)));
  }
  shot = 0;
  aimTime = 0;
  shotAge = Infinity;
  lastWeapon = 0;
  get aiming() {
    return this.aimTime > 0 || this.shot > 0;
  }
  sparks: { p: V; weapon: number; age: number }[] = [];
  private spark(b: Bolt) {
    if (!b.bad)
      this.sparks.push({ p: b.p.clone(), weapon: b.weapon ?? 0, age: 0 });
  }
  confirm = 0;
  focus?: Enemy;
  private lostSight = 0;
  slash = 0;
  combo = 0;
  comboTime = 0;
  power = 0;
  anchor?: V;
  life = 0;
  hurt = 0;
  contactPoint = new V();
  direction = 0;
  freeze = 0;
  constructor(
    public r: Runner,
    public map: Pick<MapData, "mobs">,
    public save: Save,
    public kill: (e: Enemy) => void,
    public profile?: Profile,
  ) {}
  get enemies() {
    return this.map.mobs.filter((m) => m.active && m.hp > 0);
  }
  followTarget(k: Keys, boss: boolean) {
    const eye = this.r.chest;
    const visible = (m: Enemy) =>
      this.r.physics.clearance(eye, m.p) >= eye.distanceTo(m.p) - 0.25;
    const weak = (m: Enemy) => m.kind === "Core" || m.kind === "Siphon";
    const pressed = k.hit.has("track");
    if ((pressed && this.focus) || k.hit.has("grapple")) {
      this.focus = undefined;
      return;
    }
    if (!this.focus && !pressed) return;
    if (
      pressed ||
      !this.focus?.active ||
      this.focus.hp <= 0 ||
      (boss && !weak(this.focus))
    ) {
      // The boss can change weak points. Ordinary targets stay selected
      // until defeated or explicitly released, without spinning to another foe.
      this.focus = undefined;
      if (!pressed && !boss) return;
      const candidates = this.enemies.filter(
        (m) => (!boss || weak(m)) && eye.distanceTo(m.p) < 48 && visible(m),
      );
      const direct = this.nearest(k);
      const closest = candidates.sort(
        (a, b) => eye.distanceTo(a.p) - eye.distanceTo(b.p),
      )[0];
      // A drone on the next island can be in the crosshair while a nearer
      // attacker is just outside the player's view.
      const localThreat = !boss && closest && eye.distanceTo(closest.p) < 12;
      this.focus =
        direct &&
        candidates.includes(direct) &&
        (!localThreat || eye.distanceTo(direct.p) < 18)
          ? direct
          : closest;
      this.lostSight = 0;
    }
    const m = this.focus;
    if (!m) return;
    this.lostSight = visible(m) ? 0 : this.lostSight + dt;
    if (this.lostSight > 0.38 || eye.distanceTo(m.p) > 51) {
      this.focus = undefined;
      return;
    }
    const d = m.p.clone().sub(eye);
    const delta = Math.atan2(d.x, -d.z) - k.yaw;
    const yawStep = Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.094;
    k.yaw += clamp(yawStep, -dt * 6, dt * 6);
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    k.pitch += (clamp(pitch, -0.86, 0.86) - k.pitch) * 0.084;
  }
  nearest(k: Keys) {
    const origin = this.r.chest,
      dir = aim(k);
    let best = 0.73,
      enemy: Enemy | undefined;
    for (const m of this.enemies) {
      const delta = m.p.clone().sub(origin),
        distance = delta.length(),
        score =
          delta.normalize().dot(dir) +
          (m.radius / (distance + 1)) * 0.45 -
          distance * 0.0015;
      if (
        distance < 48 &&
        score > (m === this.focus ? 0.62 : best) &&
        this.r.physics.clearance(origin, m.p) >= distance - 0.25
      ) {
        if (m === this.focus) return m;
        best = score;
        enemy = m;
      }
    }
    return enemy;
  }
  hit(m: Enemy, n: number, force = false, incoming?: V) {
    if (m.hp <= 0 || !m.active || m.shield) return;
    const previous = stage(m);
    const plated = m.kind === "Guardian" && !m.enraged;
    const { r } = this;
    if (
      !force &&
      ((m.kind === "Sentinel" && m.phase === "ready") ||
        (m.kind === "Guardian" && !m.enraged))
    )
      n *= 0.55;
    if ((m.kind === "Core" || m.kind === "Siphon") && !force)
      n *= r.speed >= 7 || !r.ground ? 1.3 : 0.52;
    if (m.phase === "recover") n *= 1 + recoveryBonus(this.profile) / 100;
    m.hp = Math.max(0, m.hp - Math.round(n * (r.over ? 1.65 : 1)));
    if (m.style && m.hp > 0 && stage(m) > previous) this.special(m);
    // Keep the actual incoming trajectory when the shooter has already
    // moved. The animated recoil carries the contact surfaces with it.
    const cfg = REALISM_CONFIG.actors.impact;
    m.impactAge = 0;
    if (incoming) m.impact.copy(incoming);
    else m.impact.subVectors(m.p, r.chest);
    if (!m.impact.lengthSq()) m.impact.z = -1;
    m.impact.setLength(
      force || (plated && m.enraged)
        ? cfg.heavy
        : cfg.base + cfg.damage * Math.min(1, n / m.max),
    );
    m.flash = cfg.flashTime;
    this.confirm = m.hp ? 0.11 : 0.2;
    const breakArmor = plated && m.enraged && m.hp > 0;
    const knockback = force && !["Siphon", "Core", "Engine"].includes(m.kind);
    if ((!m.hp || breakArmor || knockback) && !m.stagger) {
      m.interrupted = {
        age: 0,
        time: m.phase === "alert" ? -m.clock : m.released,
      };
    }
    if (breakArmor) {
      m.phase = "recover";
      m.clock = m.stagger = 0.68;
      m.cool = 0.76;
      m.released = Infinity;
      r.fx("break", m.p);
    }
    if (knockback) {
      m.phase = "recover";
      m.clock = m.stagger = 1.25;
      m.released = Infinity;
      m.vel
        .copy(m.p)
        .sub(r.p)
        .setY(0)
        .normalize()
        .multiplyScalar(m.kind === "Guardian" ? 1.9 : 8);
    }
    r.fx(m.hp ? "impact" : "break", m.p);
    if (!r.ground) r.gain(3);
    if (!m.hp) {
      m.falling = 1;
      this.kill(m);
      r.gain(13);
      r.hp = Math.min(health(this.profile), r.hp + 12);
    }
  }
  special(m: Enemy, mark = this.r.p) {
    const B = REALISM_CONFIG.bosses;
    const r = this.r;
    if (
      !m.style ||
      m.p.distanceTo(r.chest) > B.reach ||
      this.zones.some((z) => z.owner === m && !z.wave)
    )
      return;
    // Project onto the arena, never stick a delayed hazard to a jumping player.
    const target = mark.clone().setY(m.base.p.y);
    const marks = signature(m, target);
    if (this.zones.length + marks.length > B.zonePool) return;
    this.zones.push(...marks);
    m.specialTime = B.displayTime;
    r.fx("warn", target);
  }
  damage(n: number, source: V) {
    const r = this.r;
    if (r.immune || r.hp <= 0) return;
    r.hp = Math.max(
      0,
      r.hp -
        Math.round(
          n *
            (1 - (this.profile?.stats[1] ?? 0) * 0.06) *
            (r.skills.includes("Plating") ? 0.7 : 1),
        ),
    );
    r.immune = 0.85;
    r.stun = 0.15;
    const cfg = REALISM_CONFIG.actors.impact;
    this.hurt = cfg.hurtTime;
    this.contactPoint
      .copy(source)
      .sub(r.chest)
      .normalize()
      .multiplyScalar(cfg.contactOffset)
      .add(r.chest);
    this.direction = Math.atan2(source.x - r.p.x, r.p.z - source.z);
    r.fx("damage", r.p);
  }
  wave(p: V, damage: number, r: number, delay = 0) {
    this.zones.push({ p: p.clone(), damage, r, t: delay, wave: true });
    this.r.fx("thunder", p);
  }
  zone(p: V, damage = 20, r = 4) {
    this.zones.push({ p: p.clone(), damage, r, t: 1.45 });
    this.r.fx("warn", p);
  }
  fire(
    p: V,
    dir: V,
    damage: number,
    bad: boolean,
    target?: Enemy,
    sound = true,
  ) {
    const weapon = bad ? undefined : (this.profile?.weapon ?? 0);
    this.bolts.push({
      weapon,
      target: weapon === 3 ? target : undefined,
      pierced: weapon === 2 ? [] : undefined,
      p: p.clone(),
      v: dir
        .normalize()
        .multiplyScalar(bad ? 24 : weapons[this.profile?.weapon ?? 0].speed),
      damage,
      bad,
      time: bad ? 3 : 0.8,
    });
    if (sound) this.r.fx(bad ? "enemy" : "fire", p);
  }
  tick(k: Keys, reduced = false) {
    this.shotAge += dt;
    this.aimTime = Math.max(0, this.aimTime - dt);
    for (const s of this.sparks) s.age += dt;
    if (this.sparks.length)
      this.sparks = this.sparks.filter((s) => s.age < arsenal.sparkTime);
    for (const m of this.map.mobs) {
      m.specialTime = Math.max(0, m.specialTime - dt);
      m.impactAge += dt;
      if (
        m.interrupted &&
        (m.interrupted.age += dt) >= REALISM_CONFIG.actors.impact.interrupt
      )
        m.interrupted = undefined;
      if (m.falling > 0)
        m.falling = Math.max(0, m.falling - dt / m.fallDuration);
      if (!m.active || !m.hp) continue;
      m.released += dt;
      m.stagger = Math.max(0, m.stagger - dt);
      this.separate(m);
      if (m.contactProfile) advanceBoss(m, this.r.time, this.r.chest, reduced);
    }
    const { r, save, map } = this,
      { down, hit } = k,
      dir = aim(k),
      c = r.chest;
    for (const key of [
      "shot",
      "confirm",
      "slash",
      "comboTime",
      "power",
      "life",
      "hurt",
    ] as const)
      this[key] = Math.max(0, this[key] - dt);
    if (!this.life) this.anchor = undefined;
    if (
      (this.focus || down.has("shoot") || this.aiming || this.slash > 0) &&
      !r.rope &&
      r.dash < 0.33
    )
      r.facing = k.yaw;
    if ((hit.has("blade") || down.has("blade")) && !this.slash) {
      this.combo = this.comboTime ? (this.combo + 1) % 3 : 0;
      this.comboTime = 0.85;
      this.slash = this.combo === 2 ? 0.44 : 0.29;
      r.facing = k.yaw;
      r.fx("slash", c);
      for (const m of this.enemies) {
        const cfg = REALISM_CONFIG.bosses.contact;
        const reach =
          cfg.bladeReach + (this.profile?.stats[0] ?? 0) * cfg.bladeBonus;
        const boss = isBossTarget(m);
        const point = boss ? bossNear(m, c, reach, false, dir) : m.p;
        if (!point) continue;
        const v = point.clone().sub(c);
        if (
          (boss ||
            (v.length() < reach + m.radius && v.normalize().dot(dir) > -0.3)) &&
          r.physics.clearance(c, point) >=
            point.distanceTo(c) - (boss ? cfg.projectileMargin : 0.3)
        ) {
          this.hit(
            m,
            physical(
              (this.combo === 2 ? 46 : 29) *
                (r.skills.includes("Edge") ? 1.5 : 1) +
                Math.min(18, r.speed),
              this.profile,
            ),
            this.combo === 2,
          );
          if (!m.hp) m.bladeAt = r.time;
          this.freeze = 0.042;
        }
      }
    }
    if ((hit.has("shoot") || down.has("shoot")) && !this.shot) {
      const id = this.profile?.weapon ?? 0,
        weapon = weapons[id];
      this.shot = weapon.gap;
      this.shotAge = 0;
      this.lastWeapon = id;
      this.aimTime = weapon.gap + arsenal.aimHold;
      r.facing = k.yaw;
      const target = this.nearest(k);
      const muzzle = c.clone().add(new V(0, 0.17, 0));
      const direction = target ? target.p.clone().sub(muzzle) : dir.clone();
      if (target && target === this.focus && target.portVelocity) {
        // Predict once at trigger time. The bolt still has to cross the disk.
        direction.addScaledVector(
          target.portVelocity,
          Math.min(
            REALISM_CONFIG.bosses.contact.lead,
            direction.length() / weapon.speed,
          ),
        );
      }
      direction.normalize();
      const used = new Set([target]);
      const damage = light(
        weapon.damage *
          (r.skills.includes("Barrel") ? arsenal.barrelMultiplier : 1),
        this.profile,
      );
      for (const angle of id === 1
        ? [0, -arsenal.fanAngle, arsenal.fanAngle]
        : [0]) {
        const ray = direction.clone().applyAxisAngle(new V(0, 1, 0), angle);
        if (angle) {
          // Each outer ray may catch a different nearby enemy within its own cone.
          let best = Math.cos(arsenal.fanAssist),
            pick: Enemy | undefined;
          for (const m of this.enemies) {
            if (used.has(m)) continue;
            const delta = m.p.clone().sub(muzzle),
              distance = delta.length(),
              score = delta.normalize().dot(ray);
            if (
              score > best &&
              distance < weapon.speed * 0.8 &&
              r.physics.clearance(muzzle, m.p) >= distance - 0.01
            ) {
              pick = m;
              best = score;
            }
          }
          if (pick) {
            used.add(pick);
            ray.subVectors(pick.p, muzzle);
          }
        }
        this.fire(muzzle, ray, damage, false, target, !angle);
      }
    }
    if (
      (!this.profile || "decks" in this.map) &&
      hit.has("power") &&
      !this.power
    ) {
      const a = save.ability;
      if (r.spend(a === 3 ? r.max : costs[a])) {
        this.power = [1.25, 3, 4, 10][a];
        r.fx(abilities[a], r.p);
        if (a === 3) r.over = 6;
        else if (a === 2) {
          this.anchor = c
            .clone()
            .addScaledVector(dir, 19)
            .setY(c.y + 10);
          this.life = 6;
        } else
          for (const m of this.enemies) {
            const range = a ? 14 : r.skills.includes("Surge") ? 12 : 8;
            const point = m.contactProfile ? bossNear(m, c, range) : m.p;
            if (
              point &&
              (m.contactProfile
                ? r.physics.clearance(c, point) >=
                  point.distanceTo(c) -
                    REALISM_CONFIG.bosses.contact.projectileMargin
                : m.p.distanceTo(c) < range + m.radius &&
                  (!m.base.streetProps ||
                    r.physics.clearance(c, point) >=
                      c.distanceTo(point) - 0.001))
            )
              this.hit(
                m,
                a
                  ? r.skills.includes("Cyclone")
                    ? 80
                    : 50
                  : 60 + clamp(r.speed * 4, 0, 92),
                true,
              );
          }
      } else r.fx("empty", r.p);
    }
    for (const m of this.enemies)
      if (!m.shield) {
        this.ai(m);
        if (!m.contactProfile) continue;
        advanceBoss(m, r.time, c, reduced);
        const contact =
          m.phase === "charge" ? chargeContact(m, r.p) : sweepContact(m, r.p);
        if (
          contact &&
          r.physics.clearance(contact, c) >=
            contact.distanceTo(c) -
              REALISM_CONFIG.bosses.contact.projectileMargin &&
          r.physics.clearance(m.p, contact) >=
            m.p.distanceTo(contact) -
              REALISM_CONFIG.bosses.contact.projectileMargin
        ) {
          // A successful dodge consumes the swing even if immunity ends mid-arc.
          m.sweepSpent = true;
          this.damage(
            Math.round(types[m.kind][1] * (1 + 0.025 * (m.level - 1))),
            m.p,
          );
        }
      }
    for (const b of this.bolts) {
      b.time -= dt;
      const old = b.p.clone(),
        target = b.target;
      if (target && target.active && target.hp > 0) {
        const delta = target.p.clone().sub(old),
          dist = delta.length(),
          speed = b.v.length();
        if (
          delta.normalize().dot(b.v) > speed * arsenal.guidanceCone &&
          r.physics.clearance(old, target.p) >= dist - 0.01
        )
          b.v
            .lerp(
              delta.multiplyScalar(speed),
              1 - Math.exp(-arsenal.guidance * dt),
            )
            .setLength(speed);
        else b.target = undefined;
      }
      b.p.addScaledVector(b.v, dt);
      const length = old.distanceTo(b.p),
        clear = r.physics.clearance(old, b.p);
      const wall = clear < length - 0.001;
      if (wall) b.p.lerpVectors(old, b.p, clear / length);
      if (b.bad) {
        // Check the full path up to cover, including grazing contacts
        // between samples. Never let the hit sphere extend through a wall.
        const ray = b.v.clone().normalize();
        const along = c.clone().sub(old).dot(ray);
        const closest = ray
          .multiplyScalar(clamp(along, 0, Math.min(clear, length)))
          .add(old);
        if (
          (!wall || along <= clear) &&
          closest.distanceTo(c) < REALISM_CONFIG.actors.impact.shotRadius &&
          r.physics.clearance(closest, c) >= closest.distanceTo(c) - 0.001
        ) {
          this.damage(b.damage, old.sub(b.v));
          b.time = 0;
        }
      } else {
        // Test the segment in travel order. Never pierce scenery or hit a
        // second time while the previous target still encloses the bolt.
        const dir = b.v.clone().normalize();
        const hits = [];
        for (const m of this.enemies) {
          if (b.pierced?.includes(m)) continue;
          if (isBossTarget(m)) {
            const d = bossRay(m, old, dir, Math.min(clear, length), c);
            if (
              Number.isFinite(d) &&
              (!wall ||
                d < clear - REALISM_CONFIG.bosses.contact.projectileMargin)
            )
              hits.push({ m, d });
            continue;
          }
          const delta = m.p.clone().sub(old),
            along = delta.dot(dir),
            radius = m.radius + 0.38;
          const disc = radius * radius - delta.lengthSq() + along * along;
          if (disc < 0 || along + Math.sqrt(disc) < 0) continue;
          const d = Math.max(0, along - Math.sqrt(disc));
          if (d <= clear && (!wall || along <= clear)) hits.push({ m, d });
        }
        for (const { m, d } of hits.sort((a, b) => a.d - b.d)) {
          const end = b.p.clone();
          b.p.copy(old).addScaledVector(dir, d);
          this.hit(m, b.damage, false, b.v);
          this.spark(b);
          b.pierced?.push(m);
          if (
            !b.pierced ||
            m.shield ||
            b.pierced.length >= arsenal.lanceTargets
          ) {
            b.time = 0;
            break;
          }
          b.p.copy(end);
        }
      }
      if (wall && b.time > 0) {
        this.spark(b);
        b.time = 0;
      }
    }
    this.bolts = this.bolts.filter((b) => b.time > 0);
    for (const z of this.impacts) z.t -= dt;
    this.impacts = this.impacts.filter((z) => z.t > -0.32);
    for (const z of this.zones) {
      if (z.owner && (!z.owner.hp || !z.owner.active)) {
        z.t = 0;
        continue;
      }
      z.t -= dt;
      if (z.t > 0 || z.struck) continue;
      if (z.wave) {
        const d = Math.hypot(r.p.x - z.p.x, r.p.z - z.p.z);
        if (Math.abs(d - waveRadius(z)) > 0.61) continue;
        z.struck = true;
        if (r.p.y - z.p.y > 0.86 || r.p.y - z.p.y < -0.45) continue;
      } else {
        r.fx("thunder", z.p);
        this.impacts.push(z);
        if (r.p.distanceTo(z.p) >= z.r) continue;
      }
      const source = z.p.clone().add(new V(0, 0.15, 0));
      if (
        r.physics.clearance(source, r.chest) >=
        source.distanceTo(r.chest) - 0.01
      ) {
        const oldHp = r.hp;
        this.damage(z.damage, z.p);
        if (
          r.hp < oldHp &&
          z.owner?.style?.crest === 1 &&
          z.owner.kind === "Guardian"
        )
          r.energy = Math.max(0, r.energy - REALISM_CONFIG.bosses.drain);
      }
    }
    this.zones = this.zones.filter((z) =>
      z.wave ? waveRadius(z) < z.r : z.t > 0,
    );
  }
  // A centre ray alone lets a circling enemy put its body through a
  // post. Clip just the entering component, including during homecoming,
  // knockback and the low part of a dive. Never drag the target through cover.
  private beforeStep = new V();
  ai(m: Enemy) {
    const props = m.base.streetProps;
    if (!props) return this.steer(m);
    const from = this.beforeStep.copy(m.p);
    this.steer(m);
    const to = m.p;
    if (from.equals(to)) return;
    const width = m.radius * REALISM_CONFIG.street.enemyShoulder;
    const height = m.radius * REALISM_CONFIG.street.enemyHeight;
    for (const b of props) {
      const w = b.w + width,
        d = b.d + width;
      if (
        Math.abs(to.x - b.p.x) >= w ||
        Math.abs(to.z - b.p.z) >= d ||
        to.y - height >= b.p.y ||
        to.y + height <= b.p.y - b.thickness!
      )
        continue;
      if (Math.abs(from.x - b.p.x) >= w) to.x = from.x;
      else if (Math.abs(from.z - b.p.z) >= d) to.z = from.z;
      else if (
        from.y - height >= b.p.y ||
        from.y + height <= b.p.y - b.thickness!
      )
        to.y = from.y;
      else continue;
      if (m.phase === "charge") m.clock = 0;
    }
  }
  private steer(m: Enemy) {
    const { r, map } = this,
      t = r.time,
      kind = m.kind,
      [, baseDamage, baseDelay] = types[kind];
    const damage = Math.round(baseDamage * (1 + 0.025 * (m.level - 1)));
    const delay = baseDelay * (1 - 0.012 * (m.level - 1));
    m.flash = Math.max(0, m.flash - dt);
    if (kind === "Engine") {
      m.p.copy(m.base.p).add(m.start);
      return;
    }
    const boss = kind === "Core" || kind === "Siphon",
      guard = kind === "Guardian" || kind === "Sentinel",
      charge = kind === "Ravager";
    m.cool -= dt;
    m.clock -= dt;
    if (!boss) m.p.addScaledVector(m.base.velocity, dt);
    if (
      !boss &&
      !guard &&
      (!m.species || m.start.y > 1.5) &&
      m.phase !== "charge"
    ) {
      const hover = m.base.p.y + m.start.y + Math.sin(t * 2 + m.start.x) * 0.55;
      // A dive owns the vertical axis. Blend back up after impact.
      if (charge) m.p.y += (hover - m.p.y) * (1 - Math.exp(-dt * 5));
      else m.p.y = hover;
    }
    const delta = r.chest.sub(m.p),
      dist = delta.length(),
      dir = delta.normalize();
    // Keep the city court quiet at the market. Closing in or drawing first
    // blood starts the regular encounter. Expedition Guardians are separate.
    const watching =
      kind === "Guardian" &&
      !m.species &&
      !("decks" in map) &&
      m.hp === m.max &&
      m.phase === "idle";
    if (
      m.phase !== "charge" &&
      (dist > (watching ? REALISM_CONFIG.life.courtRadius : boss ? 47 : 32) ||
        this.r.physics.clearance(m.p, r.chest) < dist - 0.1)
    ) {
      if (m.phase !== "idle") m.vel.setScalar(0);
      m.phase = "idle";
      m.steering.setScalar(0);
      if (!boss) {
        let home = m.base.p.clone().add(m.start);
        home.x += Math.sin(t) * 1.7;
        m.p.lerp(home, dt * 2);
      }
      return;
    }
    if (m.phase === "recover" || m.phase === "charge") {
      if (m.phase === "charge") {
        const end = m.p.clone().addScaledVector(m.vel, dt);
        const blocked =
          end.y < m.base.p.y + 0.82 ||
          r.physics.clearance(m.p, end) < m.p.distanceTo(end) - 0.0001;
        if (blocked) m.clock = 0;
        else m.p.copy(end);
      } else {
        const end = m.p.clone().addScaledVector(m.vel, dt);
        if (
          r.physics.clearance(m.p, end) >= m.p.distanceTo(end) - 0.0001 &&
          (!guard || inside(end, m.base, -1.5))
        )
          m.p.copy(end);
        m.vel.multiplyScalar(0.95);
      }
      if (m.clock <= 0) {
        if (m.phase === "charge") {
          m.phase = "recover";
          m.clock = 0.57;
          m.vel.setScalar(0);
        } else m.phase = "ready";
      }
      return;
    }
    if (m.phase === "alert") {
      // Track through the first part of the warning, then commit so a dodge works.
      if (m.clock > REALISM_CONFIG.minions.muzzleLead) {
        if (m.attack === "slam") m.mark.copy(m.p).setY(m.base.p.y);
        else if (m.attack === "blast") m.mark.copy(r.p);
        else if (m.attack === "sweep") m.mark.copy(r.chest);
        else
          m.mark.copy(r.chest).addScaledVector(r.v, Math.min(dist / 50, 0.24));
        if (m.attack === "dive") {
          if (m.species && m.start.y < 1.5) m.mark.y = m.p.y;
          else m.mark.y = Math.max(m.base.p.y + 0.94, m.mark.y);
        }
      }
      if (m.clock > 0) return;
      m.hits++;
      m.released = 0;
      m.sweepSpent = false;
      m.cool =
        delay *
        (m.style && stage(m) === 3
          ? REALISM_CONFIG.bosses.finalTempo
          : m.enraged
            ? REALISM_CONFIG.bosses.tempo
            : 1) *
        (m.species === "Cinder hound"
          ? 0.75
          : m.species === "Lotus wisp"
            ? 1.26
            : 1);
      m.phase = "recover";
      m.clock = m.attack === "slam" ? 0.82 : guard ? 0.48 : 0.32;
      if (m.attack === "dive") {
        const speed =
          REALISM_CONFIG.minions.chargeSpeed[m.species ?? m.kind] ??
          REALISM_CONFIG.minions.chargeSpeed.Ravager;
        m.vel.copy(m.mark).sub(m.p).normalize().multiplyScalar(speed);
        m.phase = "charge";
        m.clock = Math.min(1.04, (m.p.distanceTo(m.mark) + 3) / speed);
      } else if (m.attack === "slam") {
        this.wave(m.mark, damage, 11);
        if (m.style?.crest === 3) {
          this.wave(m.mark, damage, 11, REALISM_CONFIG.bosses.echoDelay);
          this.zones[this.zones.length - 1].owner = m;
        }
      } else if (m.attack === "sweep") {
        const forward = m.mark.clone().sub(m.p).setY(0).normalize();
        if (
          !m.contactProfile &&
          dist < REALISM_CONFIG.actors.strike.sweepRadius &&
          forward.dot(dir) >= 0 &&
          r.physics.clearance(m.p, r.chest) >= dist - 0.001
        )
          this.damage(damage, m.p);
        r.fx("slash", m.p);
      } else if (m.attack === "blast") {
        if (
          m.style &&
          awakened(m) &&
          !this.zones.some((z) => z.owner === m && !z.wave) &&
          m.p.distanceTo(r.chest) <= REALISM_CONFIG.bosses.reach
        )
          this.special(m, m.mark);
        else this.zone(m.mark, damage, blastRadius(m));
      } else {
        for (const a of m.attack === "volley" ? volley(m) : [0]) {
          const origin = muzzle(m, a);
          if (
            origin !== m.p &&
            r.physics.clearance(m.p, origin) <
              m.p.distanceTo(origin) -
                REALISM_CONFIG.bosses.contact.projectileMargin
          )
            continue;
          this.fire(
            origin,
            m.mark
              .clone()
              .sub(origin)
              .applyAxisAngle(new V(0, 1, 0), a),
            damage,
            true,
          );
        }
      }
      if (
        m.style?.crest === 0 &&
        m.enraged &&
        m.attack !== "slam" &&
        m.attack !== "sweep"
      ) {
        m.vel
          .set(-dir.z, 0, dir.x)
          .setLength(REALISM_CONFIG.bosses.sideThrust * (m.hits % 2 ? 1 : -1));
      }
      return;
    }
    m.phase = "ready";
    if (!boss) {
      const speed = guard
        ? kind === "Sentinel"
          ? 5.9
          : 4.4
        : charge
          ? 9
          : 6.8;
      const range = guard ? 3 : charge ? 9 : 12;
      const side = Math.sin(t * 2.55 + Number(m.id.slice(1)) * 2.1 + m.hits);
      const desired = dir
        .setY(0)
        .normalize()
        .multiplyScalar(
          speed * clamp((dist - range) * 0.55, guard ? 0 : -0.72, 1),
        );
      if (!guard) {
        const ahead = r.chest.sub(m.p).setY(0).normalize();
        desired.addScaledVector(new V(-ahead.z, 0, ahead.x), side * speed);
        const home = m.p.clone().sub(m.base.p).sub(m.start).setY(0);
        if (home.length() > 13) desired.addScaledVector(home, -0.68);
      }
      m.steering.lerp(desired, 1 - Math.exp(-dt * 10));
      const next = m.p.clone().addScaledVector(m.steering, dt);
      if (
        (!guard || inside(next, m.base, -1.5)) &&
        r.physics.clearance(m.p, next) >= m.p.distanceTo(next) - 0.0001
      )
        m.p.copy(next);
    }
    if (
      m.cool <= 0 &&
      (kind !== "Sentinel" || dist < 14) &&
      this.enemies.filter((e) => e.phase === "alert").length < 2
    ) {
      m.phase = "alert";
      m.attack = intent(m, dist);
      m.warning = m.clock =
        m.attack === "slam"
          ? 0.88
          : charge
            ? 0.58
            : boss
              ? 0.56
              : guard
                ? 0.46
                : m.attack === "volley"
                  ? 0.48
                  : 0.36;
      if (m.attack === "slam") m.mark.copy(m.p).setY(m.base.p.y);
      else m.mark.copy(m.attack === "blast" ? r.p : r.chest);
      r.fx("warn", m.p);
    }
  }
}
