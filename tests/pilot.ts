import { Game } from "../src/game/game";
import { blank, type Save } from "../src/game/progress";
import { keys, V, dt } from "../src/game/movement";
export function fly(s: Save, trial = false, verbose = false) {
  const g = new Game(s),
    k = keys();
  let last = -1,
    grapple = -3,
    next = 0,
    events = 0;
  for (let i = 0; i < 120 * 110 && g.state === "play"; i++) {
    const { r, map } = g,
      gi = g.decks.indexOf(r.ground!),
      [goal] = g.objective,
      now = i * dt;
    if (i === 0 && trial) k.hit.add("trial");
    if (gi >= 0 && gi <= map.last)
      next = gi < goal ? gi + 1 : gi > goal ? gi - 1 : gi;
    const dest = g.decks[next].p.clone(),
      diff = dest.sub(r.p).setY(0),
      dist = diff.length();
    if (gi !== last && verbose)
      console.log(
        now.toFixed(1),
        gi,
        goal,
        r.p.toArray().map(Math.round),
        r.speed.toFixed(1),
      );
    last = gi;
    k.yaw = Math.atan2(diff.x, -diff.z);
    k.pitch = -0.09;
    k.down.clear();
    if (g.interact) k.hit.add("use");
    const foe = g.fight.enemies
      .filter((m) => m.p.distanceTo(r.p) < 30)
      .sort((a, b) => a.p.distanceTo(r.p) - b.p.distanceTo(r.p))[0];
    if (gi === goal && foe && !trial && !g.objective[2]) {
      const v = foe.p.clone().sub(r.chest).normalize();
      k.yaw = Math.atan2(v.x, -v.z);
      k.pitch = Math.asin(v.y);
      k.down.add("shoot");
    } else {
      if (dist > 1.6 + (gi >= 0 ? (r.speed * r.speed) / 140 : 0))
        k.down.add("forward");
      if (
        gi !== next &&
        dist > 19 &&
        !r.rope &&
        now - grapple > 1.42 &&
        r.target(k, g.anchors, map.walls)
      ) {
        k.hit.add("grapple");
        grapple = now;
      }
      if (gi < 0 && r.v.y < -6 && dist > 9 && !r.rope && r.jump < 2) {
        k.hit.add("jump");
        k.down.add("jump");
      }
    }
    g.tick(k);
    k.hit.clear();
    if (g.s.falls > 2) break;
  }
  return g;
}
