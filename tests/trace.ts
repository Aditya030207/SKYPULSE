import { Journey } from "../src/realm/journey";
import { routes } from "../src/game/routes";
import { Game } from "../src/game/game";
import { blank } from "../src/game/progress";
import { keys, dt, clamp } from "../src/game/movement";
// Record physical controls at 20 Hz. This runs in Node, separately from the release.
export function traces(inWorld = false) {
  const s = blank();
  return routes.map(({ region, slot, name }, index) => {
    s.slot = slot;
    s.region = region;
    s.flags = [];
    s.cp = 0;
    const city = inWorld && index > 0 ? new Journey() : undefined;
    if (city) {
      Object.assign(city.data.story, {
        index,
        taken: true,
        tracking: true,
        away: true,
        route: s,
      });
      city.restoreCheckpoint();
    }
    const g = city?.route ?? new Game(s),
      k = keys(),
      frames = [];
    k.pitch = -0.144;
    let entry = s.falls,
      last = -3,
      next = 0;
    while (g.state === "play" && frames.length < 1600) {
      const { r, map } = g,
        gi = g.decks.indexOf(r.ground!),
        [goal] = g.objective,
        now = frames.length / 20;
      if (gi >= 0 && gi <= map.last)
        next = gi < goal ? gi + 1 : gi > goal ? gi - 1 : gi;
      const diff = g.decks[next].p.clone().sub(r.p).setY(0),
        dist = diff.length();
      let yaw = Math.atan2(diff.x, -diff.z),
        pitch = -0.12;
      k.down.clear();
      if (g.interact) k.hit.add("use");
      const foe = g.fight.enemies
        .filter((m) => m.p.distanceTo(r.p) < 31)
        .sort((a, b) => a.p.distanceTo(r.p) - b.p.distanceTo(r.p))[0];
      if (gi === goal && foe && !g.objective[2]) {
        const v = foe.p.clone().sub(r.chest).normalize();
        yaw = Math.atan2(v.x, -v.z);
        pitch = Math.asin(v.y);
        k.down.add("shoot");
      } else {
        if (dist > 1.6 + (gi >= 0 ? (r.speed * r.speed) / 140 : 0))
          k.down.add("forward");
        if (
          gi !== next &&
          dist > 19 &&
          !r.rope &&
          now - last > 1.42 &&
          r.target({ ...k, yaw, pitch }, g.anchors)
        ) {
          k.hit.add("grapple");
          last = now;
        }
        if (gi < 0 && r.v.y < -6 && dist > 9 && !r.rope && r.jump < 2) {
          k.hit.add("jump");
          k.down.add("jump");
        }
      }
      if (
        city &&
        name === "The Stormbelt" &&
        r.jump === 2 &&
        gi < 0 &&
        dist > 8 &&
        r.v.y < 0 &&
        !r.rope
      )
        k.down.add("jump");
      if (
        city &&
        name === "Freight Exchange" &&
        goal === 3 &&
        r.jump === 2 &&
        dist > 6
      )
        k.down.add("jump");
      const dx = Math.round((yaw - k.yaw) / 0.0026),
        dy = Math.round((k.pitch - pitch) / 0.0024);
      k.yaw += dx * 0.0026;
      k.pitch = clamp(k.pitch - dy * 0.0024, -1.1, 1.05);
      frames.push({ dx, dy, keys: Array.from(new Set([...k.down, ...k.hit])) });
      for (let j = 0; j < 6; j++) {
        if (city) city.tick(k);
        else g.tick(k);
        k.hit.clear();
      }
      if ((city && !city.route) || s.falls - entry > 7) break;
    }
    if (g.state === "play")
      console.log(
        "STUCK",
        name,
        g.objective,
        g.r.p.toArray(),
        g.s.cp,
        g.s.flags,
        g.r.hp,
      );
    g.dispose();
    city?.r.physics.dispose();
    return {
      name,
      frames,
      state: g.state,
      flags: s.flags.slice(),
      falls: s.falls,
      cp: s.cp,
    };
  });
}
