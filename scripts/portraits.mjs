// CHECKDIR=/tmp/portraits node scripts/portraits.mjs
import { inScene } from "./scene.mjs";
import assert from "node:assert/strict";
await inScene(async (page, snap) => {
  // Only the cast close-ups below use a staged camera. Test the limit with the player HUD.
  const test = await page.evaluate(async () => {
    const { g, k, view, advance, frame } = window.probe;
    const style = document.createElement("style");
    style.textContent = (await import("/src/ui/style.css?inline")).default;
    document.head.append(style);
    const { compass } = await import("/src/realm/interface.ts");
    g.travel(5, true);
    const r = g.r;
    r.p.copy(g.district.ground.p);
    r.p.x = g.mapLimit - 5;
    r.prev.copy(r.p);
    r.ground = g.district.ground;
    view.snap = true;
    k.yaw = Math.PI / 2;
    k.pitch = -0.145;
    k.down.add("forward");
    k.down.add("sprint");
    advance(116);
    const hud = document.createElement("div");
    hud.id = "hud";
    document.body.append(hud);
    hud.innerHTML = compass(view, k);
    frame();
    window.probe.hud = () => {
      hud.innerHTML = compass(view, k);
      frame();
      return !!hud.querySelector(".mapLimit");
    };
    return [
      g.atLimit,
      r.p.x === g.mapLimit,
      hud.querySelector(".mapLimit")?.textContent,
    ];
  });
  console.log(test);
  assert.deepEqual(test, [true, true, "Map limit reached"]);
  await snap("limit");
  assert.equal(
    await page.evaluate(() => {
      let { k, advance, hud } = window.probe;
      k.yaw += Math.PI;
      advance(88);
      return hud();
    }),
    false,
  );
  await page.evaluate(() => {
    document.getElementById("hud").remove();
    const { g, view, k } = window.probe;
    g.travel(4, true);
    k.down.clear();
    const r = g.r;
    r.p.copy(g.district.ground.p);
    r.p.z += 43;
    r.prev.copy(r.p);
    r.ground = g.district.ground;
    k.pitch = -0.08;
    k.yaw = 0;
    view.snap = true;
    const draw = view.film.draw.bind(view.film);
    view.film.draw = (renderer, scene, c, ...args) => {
      const { job, group } = window.probe;
      const pos = g.district.ground.p.clone();
      pos.z += 38;
      const jobs = group ? [1, 4, 0] : [job],
        res = jobs.map((role, i) => {
          const n = g.people.find((n) => n.home === 4 && n.role === role);
          n.p.copy(pos);
          n.p.x += (i - (jobs.length - 1) / 2) * 0.71;
          n.p.z -= 0.12 * i;
          n.motion.yaw = Math.PI + (i === 1 ? 0.21 : -0.16);
          n.motion.moving = 0;
          n.motion.look = 0;
          n.greeting = i === 1;
          return n;
        });
      const h = 0.927 + 0.021 * ((res[0].id * 7) % 8);
      const cam = c.clone();
      cam.fov = group ? 40 : 30;
      cam.position
        .copy(pos)
        .add({
          x: group ? 0.26 : -0.38,
          y: group ? 1.57 : h * 1.58,
          z: group ? 1.93 : 1.24,
        });
      cam.lookAt(pos.clone().add({ x: 0, y: group ? 1.25 : h * 1.496, z: 0 }));
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      view.residents(res, 1.19, cam.position, g.r.p);
      for (const obj of scene.children) {
        if (!obj.isInstancedMesh || !obj.count) continue;
        if (obj.count > obj.instanceMatrix.count)
          throw Error("Instance capacity exceeded");
        if (obj.geometry.attributes.featuresAt) {
          for (const key of [
            "position",
            "restEyes",
            "smile",
            "featuresAt",
            "feeling",
          ]) {
            const a = obj.geometry.attributes[key];
            if (!a || !a.array.every(Number.isFinite))
              throw Error("Invalid face attribute " + key);
          }
        }
      }
      return draw(renderer, scene, cam, ...args);
    };
  });
  for (let job = 0; job <= 6; job++) {
    await page.evaluate((j) => {
      const p = window.probe;
      p.job = j;
      p.group = j === 6;
      p.frame();
    }, job);
    await snap(job === 6 ? "crowd" : "citizen" + job);
  }
});
