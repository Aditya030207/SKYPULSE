// Fixed-step sweep for gaps between neighbouring props. Run the WebGL
// checks separately with STREETS=1 node scripts/scenery-check.mjs.
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "error",
});
const { Journey } = await server.ssrLoadModule("/src/realm/journey.ts");
const { keys, flat } = await server.ssrLoadModule("/src/game/movement.ts");
await server.close();
const g = new Journey(),
  r = g.r,
  k = keys();
const directions = Number(process.env.SAMPLES || 32);
assert.ok(Number.isInteger(directions) && directions >= 8);
const faults = [];
let routes = 0,
  ticks = 0;
// Isolate the controller and Jolt. NPC encounters use the full scene check.
g.locals = () => {};
try {
  for (const d of g.map.districts) {
    g.travel(d.id, true);
    g.fight.map.mobs = [];
    let ran = 0;
    const props = d.street.props.filter(
      (b) =>
        b.p.y === b.thickness &&
        Math.abs(b.p.x - d.x) < 40 &&
        b.p.z - d.z > 20 &&
        b.p.z - d.z < 52 &&
        b.kind !== "trunk",
    );
    for (const prop of props) {
      for (let i = 0; i < directions; i++) {
        k.yaw = (Math.PI * 2 * i) / directions;
        const v = flat(k.yaw);
        const p = prop.p
          .clone()
          .setY(0.035)
          .addScaledVector(v, -(prop.w + 2.28));
        if (!r.physics.hasRoom(p, p, 0.38, 1.67)) continue;
        p.y = 0;
        r.reset(d.ground);
        r.p.copy(p);
        r.prev.copy(p);
        r.facing = k.yaw;
        r.v.copy(v).multiplyScalar(14);
        g.blockedWall = undefined;
        g.mantle.active = false;
        g.slide = g.roll = g.stopTicks = 0;
        g.dive = false;
        k.down.clear();
        k.down.add("forward");
        k.down.add("sprint");
        ran++;
        const path = [];
        let slow = 0;
        for (let t = 0; t < 115; t++) {
          g.tick(k, false);
          ticks++;
          if (r.wall || g.mantle.active) break; // a real facade beyond the street
          path.push(r.p.clone());
          if (path.length <= 36) continue;
          // Detect side-to-side oscillation too, even when individual
          // ticks are never completely stationary.
          const old = path.shift();
          if (
            old.distanceToSquared(r.p) < 0.22 ** 2 &&
            r.physics.wallDeck?.street
          )
            slow++;
          else slow = 0;
          if (slow > 12) {
            faults.push({
              city: d.id,
              aim: prop.kind,
              start: p.toArray(),
              direction: i,
              at: r.p.toArray(),
              obstacle: r.physics.wallDeck.kind,
            });
            break;
          }
        }
      }
    }
    assert.ok(ran > directions * 10);
    routes += ran;
    console.log("City", d.id, ran, "valid approaches");
  }
} finally {
  r.physics.dispose();
}
console.log(routes, "routes", ticks, "fixed steps", faults.length, "wedges");
assert.equal(faults.length, 0, JSON.stringify(faults.slice(0, 10)));
