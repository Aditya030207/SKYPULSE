import { REALISM_CONFIG } from "../realism";
import { health } from "../realm/loadout";
import { routes, indexOfRoute, recordKey } from "./routes";
import { Runner, V, dt, type Keys } from "./movement";
import { MapData, type Enemy } from "./levels";
import { Combat } from "./combat";
import { type Save } from "./progress";
export const clock = (t: number) =>
  Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0");
export class Game {
  map: MapData;
  r: Runner;
  fight: Combat;
  notice = "";
  noticeTime = 0;
  state = "play";
  trial = -1;
  gate = 0;
  weather = 4;
  boss = new V();
  phase = 0;
  defeatAge = Infinity;
  get opening() {
    return this.phase === 2 ? this.map.mobs[4].shield / 0.9 : 0;
  }
  death = 0;
  readonly deathDuration = 0.8;
  private useWindow = 0;
  private useGoal?: V;
  get track() {
    return !!this.fight.focus;
  }
  intro = 0;
  finale = 0;
  constructor(
    public s: Save,
    public persist: () => void = () => {},
    public signal: (kind: string, p: V) => void = () => {},
    readonly shared?: { map: MapData; r: Runner; fight: Combat },
  ) {
    this.map = shared?.map ?? new MapData(s.region, this.route);
    this.r =
      shared?.r ??
      new Runner(this.decks, this.map.walls, (kind, p) => {
        if (kind === "empty") this.say("Low Pulse  /  Sprint to recharge");
        else if (kind === "miss") this.say("Aim toward a cyan ring", 1);
        else this.signal(kind, p);
      });
    this.r.skills = s.skills;
    this.r.wings = s.reach > 0 || this.has("wings");
    this.fight =
      shared?.fight ?? new Combat(this.r, this.map, s, (m) => this.kill(m));
    for (const m of this.map.mobs) if (this.has(m.id)) m.hp = 0;
    if (s.cp > this.map.last) s.cp = 0;
    if (s.region === 3 && !s.slot) {
      this.phase = this.has("m4")
        ? 3
        : this.has("m2") && this.has("m3")
          ? 2
          : this.has("pursuit")
            ? 1
            : 0;
      this.boss.set(0, 14, -44);
    }
    if (!shared) this.respawn();
    else this.boss.add(this.decks[0].p);
    if (!s.cp && !this.phase) this.say(this.route.brief, 4);
  }
  get index() {
    return indexOfRoute(this.s);
  }
  get route() {
    return routes[this.index];
  }
  get key() {
    return recordKey(this.s);
  }
  get task() {
    return this.route.tasks.find(
      ([i, action]) =>
        !this.has("task" + i) &&
        (action ||
          this.map.mobs.some((m) => m.base === this.decks[i] && m.hp > 0)),
    );
  }
  dispose() {
    if (!this.shared) this.r.physics.dispose();
  }
  get decks() {
    return this.map.decks;
  }
  get goal() {
    return this.decks[this.objective[0]].p;
  }
  get objective(): [number, string, boolean] {
    if (this.trial >= 0)
      return [
        this.gate,
        "Land at gate " + this.gate + " / " + this.map.last,
        false,
      ];
    if (this.s.slot) {
      const task = this.task;
      if (!task) return [this.map.last, "Cross the exit gate", true];
      const [i, action] = task;
      const foes = this.map.mobs.filter(
        (m) => m.base === this.decks[i] && m.hp > 0,
      );
      if (foes.length)
        return [
          i,
          foes.length > 1
            ? "Clear the island  /  " + foes.length + " left"
            : foes[0].kind === "Engine"
              ? "Destroy the engine"
              : "Defeat the " + foes[0].kind,
          false,
        ];
      return [i, action, true];
    }
    if (this.s.region === 3) {
      if (this.alive("Sentinel"))
        return [2, "Break through the Crown guard", false];
      return [
        4,
        [
          "Chase the Leviathan",
          "Destroy both siphons",
          this.opening ? "Brace for the shockwave" : "Strike the exposed core",
          "Redirect the Pulse Core",
        ][this.phase],
        this.phase === 3,
      ];
    }
    if (this.s.region === 2) {
      if (this.map.mobs[1].hp) return [2, "Defeat the western Warden", false];
      if (!this.has("west")) return [2, "Align the western conduit", true];
      if (this.map.mobs[3].hp) return [4, "Defeat the eastern Warden", false];
      if (!this.has("east")) return [4, "Align the eastern conduit", true];
      if (this.alive("Warden"))
        return [
          this.map.mobs[1].hp ? 2 : 4,
          "Silence the Storm Wardens",
          false,
        ];
    } else if (this.s.region === 1) {
      if (!this.has("board")) return [2, "Board the moving patrol ship", false];
      if (
        this.alive("Sentinel") ||
        this.map.mobs.some(
          (m) => m.base.kind === "ship" && m.kind === "Drone" && m.hp > 0,
        )
      )
        return [2, "Clear the deck guards", false];
      if (this.alive("Engine")) return [2, "Break both engine cores", false];
      if (!this.has("recorder"))
        return [2, "Retrieve the flight recorder", true];
    } else if (!this.has("relay")) return [1, "Activate the sky relay", true];
    if (this.alive("Guardian")) return [3, "Defeat the Heavy Guardian", false];
    return [this.map.last, "Recover the signal", true];
  }
  get interact() {
    return (
      this.objective[2] &&
      this.r.p.distanceTo(this.goal) < 6.7 &&
      !!this.r.ground
    );
  }
  get anchors() {
    return [
      ...this.map.anchors,
      ...this.map.shipAnchors,
      ...(this.trial >= 0 ? [] : this.fight.enemies)
        .filter((m) => ["Ravager", "Siphon", "Core"].includes(m.kind))
        .map((m) => m.p),
      ...(this.fight.anchor ? [this.fight.anchor] : []),
    ];
  }
  alive(kind: string) {
    return this.map.mobs.some((m) => m.kind === kind && m.hp > 0);
  }
  has(id: string) {
    return this.s.flags.includes(id);
  }
  flag(id: string) {
    if (!this.has(id)) {
      this.s.flags.push(id);
      this.persist();
    }
  }
  say(str: string, t = 3) {
    this.notice = str;
    this.noticeTime = t;
  }
  respawn() {
    this.r.reset(
      this.decks[this.trial >= 0 ? Math.max(0, this.gate - 1) : this.s.cp],
    );
    this.r.hp = health(this.fight.profile);
    this.useWindow = 0;
    this.useGoal = undefined;
    this.fight.hurt = this.fight.confirm = 0;
    this.fight.clearAttacks();
    this.death = 0;
    this.fight.focus = undefined;
  }
  kill(m: Enemy) {
    this.s.shards++;
    if (!this.s.slot && m.kind === "Guardian") {
      this.r.wings = true;
      this.flag("wings");
      this.say("Glide Wings online   /   Hold jump while falling", 5);
    } else if (m.kind === "Siphon")
      this.say("Siphon shattered   /   +1 fragment", 1.2);
    else this.say("Machine down   /   +1 fragment", 1.4);
    this.flag(m.id);
  }
  use() {
    if (!this.interact) return;
    this.signal("success", this.goal);
    if (this.s.slot && this.task) {
      this.flag("task" + this.task[0]);
      this.say("Signal locked   /   " + this.objective[1], 2.1);
      return;
    }
    if (!this.s.slot && this.s.region === 3) {
      this.finale = dt;
      this.say("Power restored   /   The sky is rising.", 5);
      this.fight.focus = undefined;
      return;
    }
    if (this.objective[0] === this.map.last) {
      this.s.reach = Math.max(this.s.reach, Math.min(this.s.region + 1, 3));
      this.s.unlocked = Math.max(this.s.unlocked, this.index + 1);
      this.flag("cleared");
      this.state = "clear";
      this.persist();
      return;
    }
    if (this.s.region === 2) {
      this.flag(this.objective[0] === 2 ? "west" : "east");
      this.say("Conduit aligned  /  Power is flowing up to the Crown");
      return;
    }
    if (this.s.region === 1) {
      this.flag("recorder");
      this.say("Recorder recovered  /  Escape through the gate");
      return;
    }
    this.flag("relay");
    this.say("Relay awake   /   A guardian is draining the islands.");
  }
  tick(k: Keys, reduced = false) {
    const { r, s, map, fight } = this;
    if (this.state !== "play") return;
    if (this.finale) {
      this.finale += dt;
      r.time += dt;
      r.prev.copy(r.p);
      r.ground = undefined;
      r.glide = true;
      r.p.y += dt * 2.7;
      r.p.z -= dt * 5;
      r.facing = 0;
      this.boss.y -= dt * 13;
      if (this.finale > 5) {
        s.won = true;
        this.state = "ending";
        this.persist();
      }
      return;
    }
    if (this.death > 0) {
      r.prev.copy(r.p);
      if ((this.death -= dt) <= 0) {
        this.respawn();
        k.yaw = 0;
        k.pitch = -0.15;
        this.say("Checkpoint restored", 1.4);
      }
      return;
    }
    if (fight.freeze > 0) {
      r.prev.copy(r.p);
      fight.freeze -= dt;
      return;
    }
    this.noticeTime -= dt;
    s.elapsed += dt;
    if (k.hit.has("trial")) {
      this.trial = 0;
      this.gate = 1;
      this.respawn();
      k.yaw = 0;
      k.pitch = -0.15;
      this.say("Time trial   /   Land on each marked island");
    }
    if (this.trial >= 0) this.trial += dt;
    this.updateWorld(k);
    r.tick(
      k,
      this.anchors,
      map.current.some(
        (v) => Math.hypot(v.x - r.p.x, v.z - r.p.z) < 5 && r.p.y < v.y + 5,
      ),
      this.track,
    );
    if (this.trial < 0) fight.tick(k, reduced);
    if (
      r.p.y < -14 ||
      r.hp <= 0 ||
      !Number.isFinite(r.p.length()) ||
      (!this.shared &&
        (Math.abs(r.p.x) > 110 ||
          r.p.z > 60 ||
          r.p.z < this.decks[map.last].p.z - 95))
    ) {
      s.falls++;
      this.death = this.deathDuration;
      this.signal("damage", r.p);
      this.persist();
      return;
    }
    const i = r.ground ? this.decks.indexOf(r.ground) : -1;
    if (this.trial >= 0) {
      if (i === this.gate) {
        this.signal("gem", r.p);
        if (i === map.last) {
          const best = s.bests[this.key],
            t = this.trial;
          if (!best || t < best) s.bests[this.key] = t;
          const id = "trial" + this.key;
          if (!s.loot.includes(id)) {
            s.shards += 2;
            s.loot.push(id);
          }
          this.state = "result";
          this.persist();
        } else this.gate++;
      }
      return;
    }
    if (!s.slot && s.region === 1 && i === 2 && !this.has("board")) {
      this.flag("board");
      this.say("On deck   /   Take out the guards");
    }
    if (
      i >= 0 &&
      i <= map.last &&
      i !== s.cp &&
      i <= this.objective[0] &&
      r.p.distanceTo(this.decks[i].p) < 8
    ) {
      s.cp = i;
      r.hp = Math.min(health(this.fight.profile), r.hp + 15);
      this.persist();
    }
    map.gems.forEach((v, i) => {
      const id = this.key + "-" + i;
      if (!s.loot.includes(id) && r.chest.distanceTo(v) < 2.25) {
        s.loot.push(id);
        s.shards += i >= map.last ? 3 : 1;
        this.signal("gem", v);
        this.say(
          i >= map.last
            ? "Lost artifact   /   +3 fragments"
            : "Pulse fragment   /   Open gear to upgrade",
        );
        this.persist();
      }
    });
    // A tap just before touchdown belongs to this terminal only.
    if (
      k.hit.has("use") &&
      this.objective[2] &&
      r.p.distanceTo(this.goal) < 9
    ) {
      this.useWindow = 0.34;
      this.useGoal = this.goal;
    }
    if (this.useWindow > 0) {
      this.useWindow -= dt;
      if (this.useGoal === this.goal && this.interact) {
        this.useWindow = 0;
        this.use();
      }
    }
  }
  updateWorld(k: Keys) {
    const { r, s, map } = this,
      t = this.shared ? (map.motionTime += dt) : r.time + dt;
    for (const { i, y } of map.lifts) {
      const b = this.decks[i],
        next = y + 1.9 * Math.sin(t * 1.16 + i * Math.PI);
      b.velocity.y = (next - b.p.y) / dt;
      b.p.y = next;
      map.gems[i - 1].y = next + 1;
    }
    if (s.region === 3 && !s.slot) {
      const arena = this.decks[4].p;
      if (
        this.trial < 0 &&
        r.ground === this.decks[4] &&
        !this.phase &&
        !this.alive("Sentinel")
      ) {
        this.phase = 1;
        this.intro = 2.15;
        this.s.cp = 4;
        this.flag("pursuit");
        this.say("STORM LEVIATHAN   /   Break the glowing siphons", 3);
        this.signal("thunder", r.p);
      }
      this.intro = Math.max(0, this.intro - dt);
      if (this.phase === 1 && !this.alive("Siphon")) {
        this.phase = 2;
        this.fight.clearAttacks();
        map.mobs[4].shield = 0.9;
        this.weather = 3.8;
        this.say("Armor opening", 0.74);
        this.fight.wave(arena.clone().add(new V(0, 0, -15)), 18, 39, 0.72);
      }
      if (this.opening) {
        const core = map.mobs[4];
        core.shield = Math.max(0, core.shield - dt);
        if (!core.shield) this.signal("break", core.p);
      }
      if (this.phase === 2 && this.trial < 0 && (this.weather -= dt) <= 0) {
        this.weather = 4.6;
        this.fight.wave(arena.clone().add(new V(0, 0, -15)), 18, 39, 0.78);
      }
      if (this.phase === 2 && !this.alive("Core")) {
        this.phase = 3;
        this.defeatAge = 0;
        this.fight.focus = undefined;
        this.fight.clearAttacks();
        this.say("Leviathan defeated   /   Return power to the islands", 4);
      }
      if (this.phase === 3) this.defeatAge += dt;
      const active = this.phase && this.trial < 0,
        fast = this.phase === 2;
      if (active) {
        const goal = arena
          .clone()
          .add(
            new V(
              Math.sin(t * (fast ? 1.21 : 0.62)) * (fast ? 7 : 4),
              this.phase === 3 ? 10 : 4.5 + Math.sin(t * 1.6) * 1.45,
              -18 + 2 * Math.cos(t * 0.92),
            ),
          );
        this.boss.lerp(goal, t < 0.1 ? 1 : 1 - Math.exp(-dt * 3.6));
      } else {
        this.boss.set(
          this.decks[0].p.x + 13 * Math.sin(t * 0.52),
          r.p.y + 11 + 2.2 * Math.sin(t),
          r.p.z - 42 + 5 * Math.cos(t * 0.48),
        );
        if (this.trial < 0 && (this.weather -= dt) < 0) {
          this.weather = 3.8;
          this.fight.zone(r.p, 16, 4.5);
        }
      }
      for (const m of map.mobs.slice(2)) {
        const core = m.kind === "Core";
        m.active = !!active && (core ? this.phase === 2 : this.phase === 1);
        const drift = (m.portVelocity ??= new V());
        drift.copy(m.p);
        m.p
          .copy(this.boss)
          .add(new V(m.start.x, core ? -0.6 : 0, core ? 4.7 : 3.6));
        drift.subVectors(m.p, drift).multiplyScalar(1 / dt);
        if (
          !m.active ||
          drift.length() > REALISM_CONFIG.bosses.contact.maxDrift
        )
          drift.setScalar(0);
      }
    }
    if (this.trial < 0)
      this.fight.followTarget(k, this.phase === 1 || this.phase === 2);
    if (s.region === 2 && this.trial < 0) {
      if ((this.weather -= dt) <= 0 && r.ground) {
        this.weather = 4.4;
        this.fight.zone(r.p, 22, 4.2);
      }
      if (
        !r.ground &&
        !r.rope &&
        map.current.some((v) => v.distanceTo(r.p) < 10)
      )
        r.v.x += dt * 3.4 * Math.sin(t);
    }
    if (s.region === 1 && !s.slot) {
      const b = this.decks[2],
        lift = this.decks[1];
      const p = new V(
        9 * Math.sin(t * 0.44),
        5 + 0.85 * Math.sin(t * 0.87),
        -75 + 2 * Math.sin(t * 0.57),
      );
      p.add(this.decks[0].p);
      b.velocity.copy(p).sub(b.p).divideScalar(dt);
      b.p.copy(p);
      const y = this.decks[0].p.y + 3 + 2.7 * Math.sin(t * 0.9);
      lift.velocity.y = (y - lift.p.y) / dt;
      lift.p.y = y;
      map.shipAnchors.forEach((a, i) =>
        a
          .copy(p)
          .add(
            new V(i === 2 ? 0 : i ? 6 : -6, i === 2 ? 9 : 7, i === 2 ? 1 : 13),
          ),
      );
      map.gems[0].y = lift.p.y + 1;
      map.gems[1].copy(b.p).add(new V(5, 1, 2));
      for (const m of map.mobs)
        if (m.base === b)
          m.active =
            this.has("board") &&
            (m.kind !== "Engine" ||
              (!this.alive("Sentinel") &&
                !map.mobs.some(
                  (n) => n.base === b && n.kind === "Drone" && n.hp,
                )));
    }
  }
}
