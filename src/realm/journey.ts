import { FootTraffic } from "./foot-traffic";
import { brushPast } from "./street";
import { courts } from "../game/bosses";
import { Game } from "../game/game";
import { Current, skyways, insideRoute } from "./skyways";
import { favor, takeFavor, deliverFavor } from "./favors";
import { StreetLife } from "./life";
import { restoreStory, objective, pages, contact, finishPage } from "./story";
import { REALISM_CONFIG as cfg, on, type Surface } from "../realism";
import { flyWing, drag, grip, rebound, Mantle } from "./traversal";
import { Cable, carve, reel, sling, steerDive } from "./tether";
import { customs, residentsPerWard } from "./customs";
import { Combat } from "../game/combat";
import { Enemy } from "../game/levels";
import { blank, decode } from "../game/progress";
import { newProfile, decodeProfile, health, level, wings } from "./loadout";
import {
  Runner,
  V,
  dt,
  flat,
  clamp,
  type Keys,
  type Deck,
} from "../game/movement";
import {
  buildKingdom,
  walk,
  crowd,
  ward,
  names,
  span,
  half,
  type Citizen,
} from "./kingdom";
import { read, write } from "../game/progress";

export function restore(raw: string | null, legacy: string | null = null) {
  const clean = {
    story: restoreStory(undefined, decode(legacy)),
    ward: 4,
    hero: 0,
    profile: newProfile(),
    seals: [] as number[],
    visits: [4],
    errand: -1,
    favors: [] as number[],
    delivery: -1,
    letters: [] as number[],
  };
  try {
    const s = JSON.parse(raw ?? "null");
    if (s?.version !== 1) return clean;
    const valid = (n: number) => Number.isInteger(n) && n >= 0 && n < 9;
    const list = (arr: unknown, limit: number) =>
      Array.isArray(arr)
        ? [
            ...new Set<number>(
              arr.filter((n) => Number.isInteger(n) && n >= 0 && n < limit),
            ),
          ]
        : [];
    const favors = list(s.favors, 54);
    const id = s.errand,
      home = Math.floor(id / residentsPerWard);
    const errand =
      Number.isInteger(id) &&
      valid(home) &&
      !favors.includes(home * 6 + ((id + home) % 6))
        ? id
        : -1;
    return {
      favors,
      errand,
      story: restoreStory(s.story, decode(legacy)),
      ward: valid(s.ward) ? s.ward : 4,
      hero: s.hero === 1 ? 1 : 0,
      profile: decodeProfile(s.profile),
      seals: list(s.seals, 45),
      visits: list(s.visits, 9),
      delivery: valid(s.delivery) ? s.delivery : -1,
      letters: list(s.letters, 9),
    };
  } catch {
    return clean;
  }
}
const tales = [
  "My parcel needs a rooftop runner. Take it to the next sky gate.",
  "The glass in those towers holds the last light of a vanished sun.",
  "The trees here grew from seeds carried up by the falls.",
  "Run into a wall to climb. Jump to kick away from it.",
  "Four seals hide on the outer roofs. The fifth waits on the palace terrace.",
  "The bridges all lead home. Follow the gold in the paving.",
];
const { rope: C, flight: F, parkour: P, motion: M } = cfg;
export class Journey {
  readonly cable = new Cable();
  readonly mantle = new Mantle();
  surface: Surface = "concrete";
  slide = 0;
  impact = 0;
  roll = 0;
  stopTicks = 0;
  trip = 0;
  jumpedAt = -Infinity;
  landedAt = -Infinity;
  kickedAt = -Infinity;
  private ceilingUntil = -Infinity;
  private blockedWall?: Deck;
  strikeAt = -Infinity;
  hitAt = -Infinity;
  takeoff = 0;
  private apex = false;
  get compression() {
    if (!this.r.land || !M.landTime) return 0;
    return (
      (clamp(
        (this.impact - M.lightImpact) / (M.fullImpact - M.lightImpact),
        0,
        1,
      ) *
        this.r.land) /
      M.landTime
    );
  }
  private powered = false;
  map = buildKingdom();
  paths = skyways(this.map);
  r = new Runner(
    [...this.map.decks, ...this.paths.flatMap((m) => m.decks)],
    this.paths.flatMap((m) => m.walls),
  );
  route?: Game;
  current?: Current;
  get onPath() {
    return !!this.route && !this.current && insideRoute(this.r, this.route.map);
  }

  people = crowd();
  life = new StreetLife(this.people);
  private traffic = new FootTraffic();
  active: Citizen[] = [];
  nearby?: Citizen;
  data = restore(read("realm"), read("slot"));
  s = blank();
  mobs = this.map.districts.map((d) => {
    const foes = d.seals.slice(0, 4).map((p, i) => {
      const b = d.houses.find(
        (h) => h.base.p.x === p.x && h.base.p.z === p.z,
      )!.base;
      return new Enemy(
        "m" + (d.id * 10 + i),
        i === 3 ? "Sentinel" : "Drone",
        b,
        3,
        i === 3 ? 1.7 : 3,
        -1,
      );
    });
    foes.push(new Enemy("m" + (d.id * 10 + 4), "Drone", d.ground, 0, 5, -95));
    foes.push(
      new Enemy("m" + (d.id * 10 + 5), "Guardian", d.ground, 0, 1.9, 14),
    );
    foes[5].style = courts[d.id];
    const city = customs[d.id];
    for (let i = 0; i < city.count; i++) {
      const e = new Enemy(
        "m" + (d.id * 10 + 6 + i),
        city.behavior,
        d.ground,
        [0, -128, 128][i],
        [2, 3, 7].includes(d.id) ? 1.2 : 2.3,
        [82, 0, 0][i],
      );
      e.species = city.beast;
      e.max = e.hp = 97;
      foes.push(e);
    }
    // The district determines difficulty, independent of the player's XP.
    for (const e of foes) {
      e.level = city.level;
      e.max = Math.round(e.max * (1 + 0.045 * (e.level - 1)));
      e.hp = this.data.profile.defeated.includes(e.id) ? 0 : e.max;
    }
    return foes;
  });
  fight = new Combat(
    this.r,
    { mobs: [] },
    this.s,
    (e) => {
      if (!this.data.profile.defeated.includes(e.id)) {
        this.data.profile.defeated.push(e.id);
        this.reward(
          e.species ? 90 : e.kind === "Guardian" ? 130 : 60,
          e.species ? e.species + " defeated" : e.kind + " disabled",
        );
      }
    },
    this.data.profile,
  );
  private cityKill = this.fight.kill;
  leavePath() {
    if (!this.route) return;
    this.current = undefined;
    for (const b of this.route.decks) b.velocity.setScalar(0);
    this.route = undefined;
    this.r.rope = undefined;
    this.r.skills = [];
    this.r.wings = true;
    this.fight.clearAttacks();
    this.fight.focus = undefined;
    this.fight.map = { mobs: this.mobs[this.last] };
    this.fight.save = this.s;
    this.fight.kill = this.cityKill;
    this.held = false;
    this.shotTime = 0;
  }
  joinPath(launch = false) {
    const b = this.data.story;
    if (!b.away || !this.paths[b.index]) return;
    this.leavePath();
    const map = this.paths[b.index],
      r = this.r,
      fight = this.fight;
    const game = (this.route = new Game(
      b.route,
      () => this.save(),
      this.sound,
      { map, r, fight },
    ));
    fight.map = map;
    fight.save = b.route;
    fight.kill = (m) => game.kill(m);
    fight.clearAttacks();
    fight.focus = undefined;
    r.rope = undefined;
    this.mantle.active = false;
    this.dive = false;
    this.ttl = 0;
    this.shotTime = 0;
    this.shotAge = 1;
    if (launch) this.current = new Current(game.decks[b.route.cp]);
  }
  restoreCheckpoint() {
    const b = this.data.story;
    if (!b.away || !b.tracking || !pages[b.index]) return;
    this.travel(pages[b.index].city);
    this.r.time = 0;
    this.joinPath();
    this.route?.respawn();
  }
  reward(xp: number, label: string) {
    const p = this.data.profile,
      old = level(p);
    p.xp += xp;
    this.say(
      level(p) > old
        ? "Level " +
            level(p) +
            " · +" +
            (level(p) - old) * 2 +
            " stat points · Open Armory"
        : label + " · +" + xp + " XP",
      2.7,
    );
    this.save();
  }
  collectDistrict(id: number) {
    if (!this.data.visits.includes(id)) {
      this.data.visits.push(id);
      this.reward(40, names[id]);
      return true;
    }
    return false;
  }
  private cityDeath = 0;
  get death() {
    return this.route ? this.route.death : this.cityDeath;
  }
  set death(value: number) {
    this.cityDeath = value;
  }
  get fallDuration() {
    return this.route ? this.route.deathDuration : 1.56;
  }
  hookSide = 1;
  finale = 0;
  notice = "";
  ttl = 0;
  speaking?: Citizen;
  dialogue = 0;
  release = 0;
  held = false;
  shotAge = 0;
  shotTime = 0;
  catchAge = 1;
  lastAnchor?: V;
  get shotProgress() {
    return this.shotTime ? Math.min(1, this.shotAge / this.shotTime) : 1;
  }
  get speed() {
    return this.r.v.length();
  }
  chain = 0;
  wallNormal = new V();
  dive = false;
  last = 4;
  spawn?: Deck;
  cityTime = 0;
  get mapLimit() {
    return span + half - cfg.boundary.inset;
  }
  get atLimit() {
    const p = this.r.p;
    return (
      Math.max(Math.abs(p.x), Math.abs(p.z)) >=
      this.mapLimit - cfg.boundary.warning
    );
  }
  // Resolve only the outward component. Slides, falling, and movement back
  // toward the city still use normal Jolt contact and traversal rules.
  private contain() {
    const { p, v } = this.r,
      limit = this.mapLimit;
    for (const axis of ["x", "z"] as const) {
      if (Math.abs(p[axis]) < limit) continue;
      const side = Math.sign(p[axis]);
      p[axis] = side * limit;
      if (side * v[axis] > 0) v[axis] = 0;
    }
  }
  get district() {
    return this.map.districts[ward(this.r.p.x, this.r.p.z)];
  }
  get target() {
    if (this.data.delivery >= 0)
      return this.map.districts[this.data.delivery].seals[4];
    const d = this.district;
    return d.seals
      .filter((_, j) => !this.data.seals.includes(d.id * 5 + j))
      .sort(
        (a, b) => a.distanceToSquared(this.r.p) - b.distanceToSquared(this.r.p),
      )[0];
  }
  constructor(public sound = (name: string, p: V) => {}) {
    this.r.fx = sound;
    this.travel(this.data.ward);
  }
  say(text: string, t = 2.6) {
    this.notice = text;
    this.ttl = t;
  }
  save() {
    write("realm", { version: 1, ...this.data });
  }
  travel(id: number, street = false) {
    const d = this.map.districts[id];
    this.leavePath();
    this.prompt = undefined;
    this.death = 0;
    this.last = id;
    this.traffic = new FootTraffic();
    this.data.ward = id;
    this.fight.map.mobs = this.mobs[id];
    for (const enemy of this.fight.map.mobs) {
      enemy.p.copy(enemy.base.p).add(enemy.start);
      enemy.steering.setScalar(0);
      enemy.vel.setScalar(0);
      enemy.phase = "idle";
      enemy.specialTime = 0;
      enemy.rig = undefined;
      enemy.sweepSpent = false;
      enemy.clock = enemy.falling = enemy.stagger = 0;
      enemy.impactAge = enemy.released = Infinity;
      enemy.impact.setScalar(0);
      enemy.interrupted = undefined;
      enemy.bladeAt = -Infinity;
      enemy.cool = 1.5;
      enemy.hits = enemy.flash = enemy.warning = 0;
    }
    this.fight.clearAttacks();
    this.fight.focus = undefined;
    this.fight.slash = this.fight.shot = this.fight.hurt = 0;
    this.mantle.active = false;
    this.trip++;
    this.blockedWall = undefined;
    this.jumpedAt =
      this.landedAt =
      this.ceilingUntil =
      this.kickedAt =
      this.strikeAt =
      this.hitAt =
        -Infinity;
    this.apex = false;
    this.roll = this.stopTicks = this.slide = this.impact = 0;
    this.cable.reset(this.r.chest);
    this.spawn = street ? d.ground : d.gate;
    this.r.reset(this.spawn);
    this.surface = this.spawn.surface ?? "concrete";
    this.r.hp = health(this.data.profile);
    if (street) this.r.p.z += 39;
    else this.r.p.z -= 5.5;
    this.r.prev.copy(this.r.p);
    this.r.wings = true;
    this.dive = false;
    this.r.step = 0;
    this.lastAnchor = undefined;
    this.catchAge = 1;
    this.shotTime = this.shotAge = 0;
    this.r.energy = 100;
    this.held = false;
    this.chain = this.release = this.ttl = this.dialogue = 0;
    this.speaking = undefined;
    this.collectDistrict(id);
    this.locals();
  }
  get wildlife() {
    return this.mobs[this.district.id].filter((e) => e.species && e.hp > 0);
  }
  track(k: Keys) {
    const enemy = this.wildlife[0];
    if (!enemy) return;
    this.travel(this.district.id, true);
    const offset = enemy.start.clone().setY(0);
    const yaw = Math.atan2(offset.x, -offset.z);
    this.r.p
      .copy(this.district.ground.p)
      .add(offset.setLength(offset.length() - 16));
    this.r.prev.copy(this.r.p);
    this.r.facing = k.yaw = yaw;
    k.pitch = -0.065;
    this.locals();
  }
  canSpeak(point: V) {
    const chest = this.r.chest,
      head = point.clone();
    head.y += 1.43;
    return (
      this.r.physics.clearance(chest, head) >= chest.distanceTo(head) - 0.001
    );
  }
  locals() {
    this.active = [];
    this.nearby = undefined;
    const d = this.district,
      p = this.r.p;
    if (p.y > 210) return;
    this.life.update(
      d,
      this.cityTime,
      this.dialogue > 0 ? this.speaking : undefined,
    );
    const guard = this.mobs[d.id][5];
    const battle = guard.hp > 0 && guard.phase !== "idle" && p.y < 8;
    for (
      let i = d.id * residentsPerWard;
      i < (d.id + 1) * residentsPerWard;
      i++
    ) {
      const n = this.people[i];
      const engaged = n.activity.partner >= 0;
      if (this.speaking === n && this.dialogue > 0) {
        n.rotation = Math.atan2(n.p.x - p.x, n.p.z - p.z);
        n.stride = null;
        n.pause += dt;
      } else {
        if (!engaged) walk(n, d, this.cityTime);
        // Keep the street fight clear. Stop incoming foot traffic on its
        // existing lane and hurry anyone already inside the arc through it.
        if (
          battle &&
          n.stride !== null &&
          n.p.distanceToSquared(guard.p) < 100
        ) {
          const x = n.p.x - guard.p.x,
            z = n.p.z - guard.p.z;
          const approaching =
            x * Math.sin(n.rotation) + z * Math.cos(n.rotation) > 0;
          if (approaching && x * x + z * z > 36) {
            n.pause += dt;
            n.rotation = Math.atan2(x, z);
            n.stride = null;
          } else n.pause -= cfg.actors.crowd.fleePace * dt;
        }
      }
      if (n.p.distanceToSquared(p) < 92 * 92) this.active.push(n);
    }
    this.traffic.update(
      d,
      this.active,
      this.r,
      this.fight.map.mobs,
      this.fight.slash > 0,
    );
    for (const n of this.active) {
      const engaged = n.activity.partner >= 0;
      const dist = n.p.distanceTo(p);
      n.greeting =
        dist < 5.2 &&
        ((!engaged && n.stride === null) ||
          (this.speaking === n && this.dialogue > 0));
      if (n.greeting) n.rotation = Math.atan2(n.p.x - p.x, n.p.z - p.z);
      n.motion.update(n, this.cityTime, this.fight);
      if (
        dist < cfg.life.talkRange &&
        (!this.nearby || dist < this.nearby.p.distanceTo(p)) &&
        this.canSpeak(n.p)
      )
        this.nearby = n;
    }
  }
  prompt: "offer" | "depart" | undefined;
  get mission() {
    return this.data.story.tracking ? objective(this) : undefined;
  }
  complete() {
    if (!finishPage(this.data.story)) return false;
    this.reward(cfg.life.reward, "Expedition complete");
    return true;
  }
  interact() {
    const m = this.mission;
    if (m?.close && m.kind === "depart") {
      this.data.story.away = true;
      this.joinPath(true);
      this.save();
      return;
    }
    if (m?.close && m.kind === "meet") {
      const q = pages[this.data.story.index],
        actor = contact(this, q);
      this.speaking = actor;
      this.dialogue = 5;
      this.say(actor.name + " · " + customs[q.city].beast + " — " + q.line, 5);
      this.prompt = "offer";
      return;
    }
    if (deliverFavor(this)) return;
    const n = this.nearby;
    if (!n) return;
    const repeat = this.dialogue > 0 && this.speaking === n;
    this.speaking = n;
    this.dialogue = 5;
    const i = n.role,
      city = customs[n.home],
      guide = n.id % residentsPerWard === 80;
    let text = i === 1 ? city.message : tales[i];
    if (guide) {
      const beast = this.wildlife[0];
      const place =
        beast?.start.x === 0
          ? "south of the market"
          : beast && beast.start.x < 0
            ? "on the west avenue"
            : "on the east avenue";
      text =
        city.message +
        (beast
          ? " Look for the " + city.beast + " " + place + "."
          : " The avenues are safe now.");
      if (repeat) text = takeFavor(this, n) ?? favor(this)?.description ?? text;
      else if (
        this.data.errand === -1 &&
        !this.data.favors.includes(n.home * 6 + i)
      )
        text += " Speak again for work.";
    } else if (i === 2 && this.r.hp < health(this.data.profile)) {
      this.r.hp = health(this.data.profile);
      text = "Rest here a moment. Your health is restored.";
    } else if (this.data.errand >= 0) text = favor(this)!.description;
    else if (this.data.delivery >= 0)
      text =
        "Take the sky letter to the palace terrace in " +
        names[this.data.delivery] +
        ".";
    else if (
      ((n.id % residentsPerWard !== 0 && i !== 0) ||
        this.data.letters.includes(n.home)) &&
      !this.data.favors.includes(n.home * 6 + i)
    ) {
      text = takeFavor(this, n)!;
    } else if (!this.data.letters.includes(n.home)) {
      this.data.delivery = (n.home + 1) % 9;
      text =
        "A letter for " +
        names[this.data.delivery] +
        ". Bring it to the amber light above the palace terrace.";
      this.save();
    } else if (!i)
      text = "Your letter reached the palace safely. Thank you, runner.";
    this.say(n.name + " · " + n.job + " — " + text, 5);
  }
  catchLine(dir: V, pitch = 0) {
    const r = this.r,
      eye = r.chest,
      plunge = clamp(-r.v.y / 55, 0, 1);
    const reach = 39 + Math.max(0, r.speed - 16) * 0.53;
    const rise = 21 + clamp(pitch + 0.15, -0.55, 0.65) * 30;
    const future = eye.clone().addScaledVector(r.v, 0.15);
    const options: { a: V; cost: number }[] = [];
    const offer = (a: V, wall = false) => {
      const dx = a.x - eye.x,
        dz = a.z - eye.z,
        y = a.y - eye.y,
        along = dx * dir.x + dz * dir.z,
        across = Math.abs(dx * dir.z - dz * dir.x);
      if (
        along < 5 ||
        along > 110 ||
        across > 46 ||
        y < -13 + plunge * 17 ||
        y > 89
      )
        return;
      // Prefer a high, clear shoulder on a dive. Reward aiming along the street.
      const cost =
        Math.abs(y - rise) * 0.81 +
        Math.abs(along - reach) * 0.43 +
        across * 0.55 +
        (wall ? 6 : 0) +
        (a === this.lastAnchor ? 34 : 0) +
        (along < 12 ? 10 : 0) +
        Math.max(0, 13 - y) * plunge * 0.74;
      options.push({ a, cost });
    };
    if (eye.y > cfg.skyways.height - 90)
      for (const way of this.paths) for (const a of way.anchors) offer(a);
    for (const d of this.map.districts) {
      if (Math.abs(d.x - eye.x) > 355 || Math.abs(d.z - eye.z) > 355) continue;
      for (const a of d.anchors) offer(a);
      // Sample visible faces of tall buildings, including halfway up the wall.
      for (const { base: b } of d.houses) {
        const { x, y, z } = b.p;
        if (
          y < eye.y + 9 ||
          Math.abs(x - eye.x) > 122 ||
          Math.abs(z - eye.z) > 122
        )
          continue;
        const h = Math.min(y - 0.7, eye.y + Math.max(10, rise));
        if (Math.abs(x - eye.x) > b.w)
          offer(
            new V(
              x + Math.sign(eye.x - x) * (b.w + 0.18),
              h,
              clamp(eye.z + dir.z * reach, z - b.d + 0.6, z + b.d - 0.6),
            ),
            true,
          );
        if (Math.abs(z - eye.z) > b.d)
          offer(
            new V(
              clamp(eye.x + dir.x * reach, x - b.w + 0.6, x + b.w - 0.6),
              h,
              z + Math.sign(eye.z - z) * (b.d + 0.18),
            ),
            true,
          );
      }
    }
    options.sort((a, b) => a.cost - b.cost);
    const clear = (start: V, end: V) =>
      r.physics.clearance(start, end) >=
      start.distanceTo(end) - cfg.rope.obstructionMargin;
    // Check the cable at the predicted catch and as the shoulder moves
    // around a corner. Keep a short visible line as fallback in tight alleys.
    let choice: V | undefined;
    const sweep = future
      .clone()
      .addScaledVector(dir, Math.min(6, r.speed * 0.12));
    const middle = eye.clone().lerp(future, 0.5);
    for (const { a } of options) {
      if (!clear(eye, a) || !clear(future, a) || !clear(middle, a)) continue;
      choice ??= a;
      if (clear(sweep, a)) {
        choice = a;
        break;
      }
    }
    if (!choice) return false;
    this.hookSide =
      (choice.x - eye.x) * -dir.z + (choice.z - eye.z) * dir.x >= 0 ? 1 : -1;
    r.rope = choice;
    this.cable.reset(eye);
    this.powered = false;
    r.length = eye.distanceTo(choice);
    this.shotAge = 0;
    this.shotTime = clamp(r.length / C.shotSpeed, C.minShotTime, C.maxShotTime);
    this.lastAnchor = choice;
    this.catchAge = 1;
    this.held = true;
    r.launch = 0;
    if (r.ground) {
      r.v.y = choice.y > eye.y ? 10 : 3;
      r.v.addScaledVector(dir, Math.max(0, C.catchMinSpeed - r.v.dot(dir)));
      r.ground = undefined;
    }
    r.fx("hook", eye);
    return true;
  }
  unhook(boost: boolean) {
    const r = this.r;
    if (!r.rope) return;
    if (boost && this.shotProgress === 1) {
      if (!this.powered) sling(r.v, this.cable.tension);
      else {
        const lift = clamp(r.v.y / C.liftSpeed, 0, 1);
        this.chain = Math.min(C.chainCap, this.chain + 1);
        // Time the release near the bottom of the arc to gain altitude.
        const sweet = clamp(
          1 - Math.abs(r.v.y - C.peakVelocity) / C.timingRange,
          0,
          1,
        );
        const bonus =
          sweet *
          (C.releaseAssist + this.chain * C.chainAssist) *
          clamp((C.assistFadeSpeed - this.speed) / C.assistFadeRange, 0, 1);
        const tangent = r.v.clone().setY(0);
        r.v.addScaledVector(
          tangent.lengthSq() > 1 ? tangent.normalize() : flat(r.facing),
          bonus,
        );
        r.v.y = Math.max(
          r.v.y,
          Math.min(
            C.assistCeiling,
            r.v.y +
              C.releaseBaseLift +
              sweet * C.releaseLift +
              lift * C.upwardAssist,
          ),
        );
      }
      r.launch = r.v.y > -4 ? C.launchTime : 0;
      r.fx("release", r.p);
    }
    r.rope = undefined;
    this.cable.tension = 0;
    this.held = false;
    this.release = 0.13;
  }
  tick(k: Keys, reduced = false) {
    const { r } = this,
      { v, p } = r,
      { hit, down } = k;
    const book = this.data.story;
    if (this.current) {
      this.cityTime += dt;
      if (!this.current.tick(r, k)) {
        this.current = undefined;
        r.glide = false;
        if (r.ground) {
          k.yaw = r.facing = 0;
          k.pitch = -0.144;
        }
      }
      return;
    }
    if (this.route && !this.onPath && !this.route.finale) this.leavePath();
    if (
      !this.route &&
      book.away &&
      book.tracking &&
      this.paths[book.index] &&
      insideRoute(r, this.paths[book.index])
    )
      this.joinPath();
    if (this.route) {
      const game = this.route;
      this.cityTime += dt;
      game.tick(k, reduced);
      if (r.rope)
        this.cable.step(r.chest, r.rope, r.length, 1, this.hookSide, 1);
      if (game.state === "clear" || game.state === "ending") {
        const page = pages[book.index];
        this.leavePath();
        this.complete();
        this.say(page.discovery, 10);
      } else if (game.state === "result") {
        this.say("Time trial complete · " + game.trial.toFixed(1) + " s", 4);
        game.trial = -1;
        game.state = "play";
      }
      return;
    }
    // Freeze the complete simulation together. A fresh action always wins.
    if (hit.size || reduced || r.buffer) this.stopTicks = 0;
    if (this.stopTicks > 0) {
      this.stopTicks--;
      r.prev.copy(p);
      return;
    }
    if (this.death > 0) {
      r.prev.copy(p);
      r.time += dt;
      this.cityTime += dt;
      const drag = Math.exp(-dt * (r.ground ? 6 : 2));
      v.x *= drag;
      v.z *= drag;
      v.y = Math.max(-45, v.y - 26 * dt);
      r.ground = r.physics.move(p, v, dt, true, r.ground);
      this.contain();
      if (r.ground) v.y = 0;
      this.fight.hurt = Math.max(0, this.fight.hurt - dt);
      if ((this.death -= dt) <= 0) {
        this.travel(this.data.ward);
        k.yaw = 0;
        k.pitch = -0.142;
        this.say("Recovered at the sky gate · XP retained");
      } else this.locals();
      return;
    }
    this.fight.followTarget(k, false);
    const f = flat(k.yaw),
      side = flat(k.yaw + Math.PI / 2);
    const wish = f
      .clone()
      .multiplyScalar(+down.has("forward") - +down.has("back"))
      .addScaledVector(side, +down.has("right") - +down.has("left"))
      .normalize();
    const moving = wish.lengthSq() > 0.01,
      dir = moving ? wish : f;
    r.prev.copy(p);
    r.time += dt;
    this.cityTime += dt;
    for (const key of [
      "immune",
      "stun",
      "launch",
      "dash",
      "land",
      "wall",
      "buffer",
      "coyote",
    ] as const)
      r[key] = Math.max(0, r[key] - dt);
    this.ttl -= dt;
    this.dialogue -= dt;
    this.release -= dt;
    this.catchAge += dt;
    if (r.ground) {
      r.coyote = P.coyote;
      r.jump = 0;
      this.chain = 0;
    }
    this.slide = Math.max(0, this.slide - dt);
    this.roll = Math.max(0, this.roll - dt);
    if (
      r.wall &&
      !hit.has("jump") &&
      (!moving || wish.dot(this.wallNormal) >= -P.minApproach)
    )
      r.wall = 0;
    if (
      hit.has("jump") ||
      hit.has("dodge") ||
      hit.has("grapple") ||
      (this.mantle.active && wish.dot(this.mantle.inward) < -P.minApproach)
    )
      this.mantle.active = false;
    if (hit.has("jump")) r.buffer = P.jumpBuffer;
    const swing = down.has("grapple");
    if (!swing) {
      this.unhook(true);
      this.held = false;
    }
    if (
      swing &&
      !this.held &&
      !this.mantle.active &&
      !r.wall &&
      !r.rope &&
      this.release <= 0 &&
      (hit.has("grapple") || r.step % 9 === 0)
    ) {
      if (!this.catchLine(dir, k.pitch) && hit.has("grapple")) {
        if (r.ground) {
          v.y = 13;
          v.addScaledVector(dir, 9);
          r.ground = undefined;
        } else this.say("No spire in reach · glide toward the roofs", 1.2);
      }
    }
    if (r.buffer > 0 && (r.coyote || r.wall || r.jump < 2)) {
      this.unhook(false);
      r.glide = false;
      this.jumpedAt = r.time;
      this.takeoff = p.y;
      this.apex = !!r.coyote && !r.wall;
      if (r.wall) {
        this.kickedAt = r.time;
        v.addScaledVector(this.wallNormal, P.wallKick - v.dot(this.wallNormal));
        r.wall = 0;
      }
      v.y = r.coyote ? 11.7 : 10.3;
      r.jump = r.coyote ? 1 : 2;
      r.buffer = r.coyote = 0;
      r.ground = undefined;
      r.fx("jump", p);
    }
    if (hit.has("dodge") && !r.dash) {
      this.unhook(false);
      r.glide = false;
      v.copy(dir).multiplyScalar(34);
      v.y = 7;
      r.dash = 0.84;
      r.immune = Math.max(r.immune, 0.24);
      r.ground = undefined;
      r.fx("dash", p);
    }
    const profile = this.data.profile,
      wing = wings[profile.wing];
    if (r.ground) {
      const speed = down.has("walk")
        ? 2.5
        : down.has("sprint")
          ? 14 + profile.stats[5]
          : 8.2;
      this.surface = r.ground.surface ?? "concrete";
      if (!moving && r.speed > P.slideThreshold && !this.slide)
        this.slide = P.slideDuration;
      const decay = grip(
        this.surface,
        moving,
        this.slide > 0 || r.speed > P.slideThreshold,
      );
      v.x += ((moving ? wish.x * speed : 0) - v.x) * decay;
      v.z += ((moving ? wish.z * speed : 0) - v.z) * decay;
      if (
        r.speed > 2 &&
        Math.floor(r.stride / Math.PI) !==
          Math.floor((r.stride + r.speed * dt * 1.54) / Math.PI)
      )
        r.fx("step", p);
      r.stride += r.speed * dt * 1.54;
    }
    this.dive = down.has("power") && !r.ground && !r.rope;
    r.glide =
      !this.dive &&
      !r.ground &&
      !r.rope &&
      !r.wall &&
      !this.mantle.active &&
      down.has("jump") &&
      (r.glide || v.y < 0);
    let turn = 0;
    if (!r.ground && moving) {
      const speed = r.speed,
        steering = r.glide ? F.glideSteer : r.rope ? F.ropeSteer : F.airSteer;
      const wanted = Math.max(
        r.glide ? wing.speed + profile.stats[5] : 13,
        speed,
      );
      const a = 1 - Math.exp(-dt * steering);
      if (r.rope || r.glide || r.launch > 0)
        turn = carve(v, wish, wanted, steering);
      else {
        v.x += (wish.x * wanted - v.x) * a;
        v.z += (wish.z * wanted - v.z) * a;
      }
    }
    if (
      r.ground ||
      r.rope ||
      r.dash ||
      r.glide ||
      this.dive ||
      r.wall ||
      this.mantle.active
    )
      this.apex = false;
    const a = cfg.animation;
    const top = clamp(
      (Math.abs(v.y) - a.hangLow) / (a.hangHigh - a.hangLow),
      0,
      1,
    );
    const gravity =
      this.apex && on(7) && on(8)
        ? F.gravity *
          (a.apexGravity + (1 - a.apexGravity) * top * top * (3 - 2 * top))
        : F.gravity;
    v.y -= dt * (this.dive ? F.diveGravity : r.rope ? C.swingGravity : gravity);
    if (this.dive) {
      v.addScaledVector(dir, dt * F.diveThrust);
      drag(v, F.diveDrag);
      v.y = Math.max(v.y, -F.maxFall);
    }
    if (r.glide)
      flyWing(v, k.pitch, wing.drop, r.time, wing.speed + profile.stats[5]);
    if (r.rope) {
      if (this.shotProgress < 1 && this.shotAge + dt >= this.shotTime) {
        if (
          r.physics.clearance(r.chest, r.rope) <
          r.chest.distanceTo(r.rope) - C.obstructionMargin
        )
          this.unhook(false);
        else {
          this.catchAge = 0;
          r.fx("latch", r.rope);
          if (moving && r.speed < C.catchMinSpeed)
            v.addScaledVector(dir, C.catchMinSpeed - r.speed);
          r.length = r.chest.distanceTo(r.rope);
        }
      }
      this.shotAge += dt;
    }
    if (r.rope && this.shotProgress === 1) {
      const eye = r.chest,
        d = r.rope.clone().sub(eye),
        len = d.length(),
        forward = d.dot(dir);
      d.normalize();
      if (len < 3.6 || forward < -19 || (r.step > 0 && len > 135)) {
        this.unhook(true);
      } else {
        // Turn falling momentum into travel along the arc, without resetting
        // the vertical component at latch. Increase pull close to a surface.
        const drop = Math.max(0, -v.y);
        if (moving && drop > 3.2 && forward > 0) {
          const floor = r.physics.clearance(
            p.clone().add(new V(0, 0.24, 0)),
            p.clone().add(new V(0, -50, 0)),
          );
          steerDive(v, drop, floor);
        }
        // Powered harness assist follows the angle of the cable. Let go
        // of movement for an unpowered, gravity-driven pendulum.
        if (moving) {
          v.addScaledVector(
            dir,
            dt * (r.speed < C.forceThreshold ? C.driveForce : C.cruiseForce),
          );
          if (forward > 0)
            v.y += dt * clamp(C.motorLift + C.angleLift * d.y, 0, C.maxLift);
        }
        this.powered = moving;
        r.length = reel(v, d, len, r.length, moving ? C.motorSpeed : 0);
      }
    }
    if (!moving && !r.rope && !r.ground) {
      v.x *= 0.9987;
      v.z *= 0.9987;
    }
    const cap = F.maxSpeed + profile.stats[5];
    if (r.speed > cap) {
      const a = cap / r.speed;
      v.x *= a;
      v.z *= a;
    }
    v.y = clamp(v.y, -F.maxFall, r.rope || r.launch ? C.maxRise : F.maxRise);
    if (r.wall && moving) r.facing = Math.atan2(wish.x, -wish.z);
    else if (r.speed > 0.7) r.facing = Math.atan2(v.x, -v.z);
    const lean =
      r.rope || r.glide || r.launch > 0
        ? turn * F.turnBank + v.dot(side) * F.airBank
        : v.dot(side) * F.groundBank;
    r.bank +=
      (clamp(lean, -F.maxBank, F.maxBank) - r.bank) *
      (1 - Math.exp(-dt * F.bankResponse));
    const mantling = this.mantle.active;
    if (mantling) this.mantle.drive(r);
    const was = r.ground,
      falling = v.y;
    const original = v.clone();
    r.ground = r.physics.move(p, v, dt, false, was);
    this.contain();
    // A fast turn can put a bridge in the path of a shot mid-flight even
    // when both the launch and predicted catch have clear sightlines.
    if (r.rope) {
      const eye = r.chest,
        distance = eye.distanceTo(r.rope),
        shot = this.shotProgress;
      const limit =
        shot === 1 ? distance - C.obstructionMargin : distance * shot;
      if (
        r.physics.clearance(eye, r.rope) < limit ||
        (shot === 1 &&
          (r.physics.wallContact ||
            r.physics.ceiling ||
            distance > r.length + C.maxStretch))
      )
        this.unhook(false);
    }
    if (!moving || this.blockedWall !== r.physics.wallDeck)
      this.blockedWall = undefined;
    if (r.physics.ceiling || (mantling && this.mantle.blocked(p))) {
      this.ceilingUntil = r.time + P.ceilingCooldown;
      this.blockedWall = r.physics.wallDeck;
      this.mantle.active = false;
      r.wall = 0;
      v.y = Math.min(0, v.y);
    }
    if (moving && !mantling && r.physics.wallDeck?.street) {
      brushPast(r, wish, original, r.physics.wallDeck);
    } else if (
      !mantling &&
      !this.blockedWall &&
      r.time >= this.ceilingUntil &&
      r.time - this.kickedAt > P.kickGrace &&
      r.physics.wallContact &&
      moving &&
      !this.dive &&
      !r.physics.ceiling &&
      (!r.ground || r.ground === was)
    ) {
      const n = r.physics.wallNormal;
      if (original.dot(n) < 0 && n.dot(wish) < -P.minApproach) {
        this.wallNormal.copy(n);
        const wall = r.physics.wallDeck;
        this.surface = wall?.surface ?? "concrete";
        if (
          wall &&
          falling > -P.maxCatchFall &&
          this.mantle.begin(r, wall, n)
        ) {
          this.unhook(false);
          r.launch = 0;
          r.glide = false;
          r.wall = 0;
        } else {
          this.unhook(false);
          r.wall = P.wallGrace;
          r.launch = 0;
          r.glide = false;
          // Redirect some of the speed lost at the wall into the first steps.
          const climb = down.has("sprint") ? P.sprintClimb : P.climbSpeed;
          const impact = Math.max(0, -original.dot(n));
          v.y = Math.max(v.y, climb, Math.min(34, impact * 0.66));
          r.ground = undefined;
          r.jump = 1;
        }
      }
    }
    if (r.ground) {
      this.surface = r.ground.surface ?? "concrete";
      v.y = 0;
      r.wall = 0;
    }
    if (r.ground && !was) {
      this.lastAnchor = undefined;
      this.unhook(false);
      if (falling < -M.lightImpact) {
        this.impact = -falling;
        this.landedAt = r.time;
        r.land = M.landTime;
        if (this.dive && this.impact >= M.diveRollThreshold && !r.buffer) {
          this.roll = M.rollDuration;
          if (!reduced && !hit.size) this.stopTicks = M.stopTicks;
          r.prev.copy(p);
        }
        if (r.speed > P.slideThreshold) this.slide = P.slideDuration;
        const bounce = rebound(this.surface, this.impact);
        if (bounce && !this.dive && !r.buffer) {
          v.y = bounce;
          r.ground = undefined;
        }
        r.fx(this.roll ? "hard" : "land", p);
      }
    }
    if (!moving && r.ground && !r.rope && r.speed < 0.7) r.facing = k.yaw;
    if (r.rope) {
      const dist = r.chest.distanceTo(r.rope);
      const load =
        this.shotProgress < 1
          ? 0
          : clamp(1 - (r.length - dist) / C.tensionRamp, 0, 1);
      this.cable.step(
        r.chest,
        r.rope,
        r.length,
        this.shotProgress,
        this.hookSide,
        load,
      );
    }
    const previousSlash = this.fight.slash;
    this.fight.tick(k, reduced);
    this.contain();
    if (this.fight.slash > previousSlash) {
      this.strikeAt = r.time;
      this.hitAt = this.fight.freeze > 0 ? r.time : -Infinity;
    }
    if (!r.ground || this.fight.slash || this.fight.shot || r.stun || r.hp <= 0)
      this.stopTicks = this.roll = 0;
    this.fight.freeze = 0;
    if (r.hp <= 0) {
      this.unhook(false);
      this.death = this.fallDuration;
      this.mantle.active = false;
      this.dive = r.glide = false;
      r.wall = r.dash = r.bank = r.launch = r.land = r.stun = 0;
      this.fight.focus = undefined;
      this.fight.slash = this.fight.shot = 0;
      this.fight.clearAttacks();
      const vertical = Math.min(0, v.y);
      v.copy(flat(this.fight.direction)).multiplyScalar(-3.5);
      v.y = vertical;
      return;
    }
    if (p.y < -36) {
      this.travel(this.data.ward);
      k.yaw = 0;
      k.pitch = -0.142;
      this.say("The wind returned you to the last tower");
      return;
    }
    const d = this.district;
    if (
      d.id !== this.last &&
      Math.max(Math.abs(p.x - d.x), Math.abs(p.z - d.z)) < 229
    ) {
      this.last = d.id;
      this.data.ward = d.id;
      this.fight.map.mobs = this.mobs[d.id];
      this.fight.focus = undefined;
      this.fight.clearAttacks();
      this.collectDistrict(d.id);
      this.save();
      if (!this.notice.startsWith("Level ") || this.ttl <= 0)
        this.say(names[d.id]);
    }
    this.locals();
    if (hit.has("use")) this.interact();
    for (let i = 0; i < d.seals.length; i++) {
      const index = d.id * 5 + i;
      if (
        !this.data.seals.includes(index) &&
        d.seals[i].distanceTo(r.chest) < 3.6
      ) {
        this.data.seals.push(index);
        r.fx("gem", p);
        this.reward(
          100,
          this.data.seals.length === 45
            ? "All 45 seals restored · Keeper of the Nine"
            : "Sky seal restored · " + this.data.seals.length + " / 45",
        );
      }
    }
    if (d.id === this.data.delivery && r.chest.distanceTo(d.seals[4]) < 5.5) {
      this.data.letters.push((d.id + 8) % 9);
      this.data.delivery = -1;
      this.save();
      r.fx("gem", p);
      this.reward(
        150,
        "Letter delivered · " + this.data.letters.length + " / 9",
      );
    }
    r.step++;
  }
}
