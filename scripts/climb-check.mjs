import { inScene } from "./scene.mjs";
import assert from "node:assert/strict";
await inScene(async (page, snap) => {
  for (let id = 0; id < 9; id++) {
    const result = await page.evaluate((id) => {
      const { g, k, view, frame } = window.probe;
      g.travel(id, true);
      k.down.clear();
      k.hit.clear();
      const d = g.district,
        r = g.r;
      g.fight.map.mobs = [];
      r.p.set(d.x, 0, d.z + 110);
      r.prev.copy(r.p);
      k.yaw = Math.PI / 2;
      k.pitch = -0.06;
      k.down.add("forward");
      k.down.add("sprint");
      view.snap = true;
      let lost = 0,
        grab = false,
        active = false,
        log = [];
      for (let t = 0; t < 880; t++) {
        g.tick(k, false);
        if (t % 24 === 0 || (g.mantle.active && !active)) frame();
        if (r.wall > 0) grab = true;
        if (grab && !r.wall && !g.mantle.active && !r.ground) lost++;
        if (g.mantle.active) {
          active = true;
          k.down.clear();
        }
        if (t % 120 === 0) log.push([t, r.p.x - d.x, r.p.y, r.wall]);
        if (r.ground && r.p.y > 65) break;
      }
      frame();
      return { height: r.p.y, active, lost, grab, ground: !!r.ground, log };
    }, id);
    console.log(id, JSON.stringify(result));
    if (id === 4) await snap("roof");
    assert.ok(result.ground && result.active && result.height > 65);
  }
});
