import { Journey } from "../src/realm/journey";
import { keys, clamp } from "../src/game/movement";
// Record an ordinary trip from Idris to the western beacon. Flight begins
// on the launch deck. Aim at the live drone on the final approach.
export function intro() {
  const g = new Journey(),
    k = keys();
  k.pitch = -0.142;
  const frames: { keys: string[]; dx: number; dy: number }[] = [];
  let previous: string[] = [];
  function step(list: string[], yaw = k.yaw, pitch = k.pitch) {
    const dx = Math.round((yaw - k.yaw) / 0.0026),
      dy = Math.round((k.pitch - pitch) / 0.0024);
    k.yaw += dx * 0.0026;
    k.pitch = clamp(k.pitch - dy * 0.0024, -1.1, 1.05);
    frames.push({ keys: list, dx, dy });
    k.down = new Set(list);
    k.hit = new Set(list.filter((a) => !previous.includes(a)));
    previous = list;
    for (let i = 0; i < 6; i++) {
      g.tick(k);
      k.hit.clear();
      if (g.prompt) break;
    }
  }
  try {
    step([]);
    step([]);
    step(["use"]);
    if (g.prompt !== "offer") throw Error("Missing giver");
    g.prompt = undefined;
    g.ttl = g.dialogue = 0;
    g.data.story.taken = true;
    const roof = g.district.seals[0];
    for (let i = 0; i < 420; i++) {
      const v = roof.clone().sub(g.r.p).setY(0),
        dist = v.length(),
        m = g.mobs[4][0],
        dir = m.p.clone().sub(g.r.chest),
        fire = m.hp > 0 && dir.length() < 30;
      const aim = fire ? dir : v;
      step(
        [
          ...(dist > 3 ? ["forward"] : []),
          ...(i >= 6 && dist > 24 ? ["jump"] : []),
          ...(fire ? ["shoot"] : []),
        ],
        Math.atan2(aim.x, -aim.z),
        fire ? Math.asin(dir.normalize().y) : 0.02,
      );
      if (g.mission?.kind === "depart" && g.mission.close && g.r.ground) {
        step(["use"]);
        if (!g.current) throw Error("No current");
        while (g.current && frames.length < 700) step([]);
        if (!g.onPath) throw Error("Current missed the skyway");
        return frames;
      }
    }
    throw Error("Failed opening glide");
  } finally {
    g.r.physics.dispose();
  }
}
