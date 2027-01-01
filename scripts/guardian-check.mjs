// Inspect each of the fourteen bodies at the same scale and camera angle.
// The district proxy is deliberately reused, including after switching styles.
import { inScene } from "./scene.mjs";
import assert from "node:assert/strict";
await inScene(async (page, snap) => {
  const styles = await page.evaluate(async () => {
    const { courts, keepers } = await import("/src/game/bosses.ts");
    const p = window.probe;
    const { g, view, k } = p;
    g.travel(4, true);
    const m = g.mobs[4][5];
    g.r.p.copy(m.p).setY(0);
    g.r.p.z += 7;
    g.r.prev.copy(g.r.p);
    k.yaw = 0;
    k.pitch = 0;
    p.styles = [...courts, ...keepers];
    const draw = view.film.draw.bind(view.film);
    view.film.draw = (renderer, scene, c, ...args) => {
      const cam = c.clone();
      cam.position.copy(m.p).add({ x: -4.3, y: 1.23, z: 9.4 });
      cam.lookAt(m.p);
      cam.fov = 39;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      const hero = view.heroes[g.data.hero].scene;
      hero.visible = false;
      const out = draw(renderer, scene, cam, ...args);
      hero.visible = true;
      return out;
    };
    return p.styles.map((s) => s.name);
  });
  const signatures = new Set();
  for (const [i, name] of styles.entries()) {
    const transforms = new Set();
    for (const pose of ["idle", "sweep", "slam", "hit"]) {
      const result = await page.evaluate(
        ({ i, pose }) => {
          const { g, view, styles, frame } = window.probe;
          const m = g.mobs[4][5];
          m.style = styles[i];
          m.hp = m.max;
          m.phase = "ready";
          m.released = Infinity;
          m.impactAge = Infinity;
          m.flash = 0;
          m.mark.copy(g.r.chest);
          if (pose === "sweep" || pose === "slam") {
            m.attack = pose;
            m.phase = "recover";
            m.released = 0;
            if (pose === "slam") m.mark.copy(m.p).setY(m.base.p.y);
          }
          if (pose === "hit") {
            m.impact.set(1, 0, -0.3);
            m.impactAge = 0.06;
            m.flash = 0.06;
          }
          frame();
          const actor = view.scene.getObjectByName(m.style.name);
          if (!actor?.visible) throw Error(m.style.name + " not rendered");
          let floor = Infinity;
          let vertices = 0,
            parts = 0,
            signal = 0;
          actor.traverseVisible((o) => {
            if (!o.matrixWorld.elements.every(Number.isFinite))
              throw Error("invalid " + m.style.name);
            if (!o.isMesh) return;
            const pos = o.geometry.attributes.position;
            const e = o.matrixWorld.elements;
            for (let n = 0; n < pos.count; n++)
              floor = Math.min(
                floor,
                e[1] * pos.getX(n) +
                  e[5] * pos.getY(n) +
                  e[9] * pos.getZ(n) +
                  e[13] -
                  m.base.p.y,
              );
            vertices += pos.count;
            signal +=
              o.matrixWorld.elements.reduce((s, n, j) => s + n * (j + 1), 0) *
              ++parts;
          });
          return { vertices, parts, signal, floor };
        },
        { i, pose },
      );
      if (pose === "idle") {
        signatures.add(result.vertices + ":" + result.parts);
        console.log(i, name, result.vertices, result.parts);
      }
      assert.ok(
        result.floor > -0.08,
        name + " " + pose + " crossed floor by " + -result.floor,
      );
      transforms.add(result.signal.toFixed(4));
      assert.ok(result.parts > 2);
      if (pose === "idle" || process.env.ALL_POSES) await snap(i + "-" + pose);
    }
    assert.equal(
      transforms.size,
      4,
      name + " has distinct attack and reaction poses",
    );
  }
  assert.equal(signatures.size, 14);
});
