import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
});
await server.listen();
const errors = [];

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1080, height: 608 } });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = undefined;
    window.requestAnimationFrame = (f) => {
      window.step = f;
      return 1;
    };
  });
  await p.route("**/src/main.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) + "\nwindow.testKit=()=>[realm,k,frame,prev];",
    });
  });
  // The dev response is instrumented only inside this browser context.
  for (const hero of [0, 1]) {
    await p.goto(server.resolvedUrls.local[0]);
    await p.evaluate(
      (hero) =>
        localStorage.setItem("sky.realm", JSON.stringify({ version: 1, hero })),
      hero,
    );
    for (const key of ["kingdom", "roam"])
      await p.locator("[data-do=" + key + "]").evaluate((e) => e.click());

    await p.evaluate(() => {
      const [view, k, frame, now] = window.testKit(),
        g = view.g,
        r = g.r,
        h = view.heroes[g.data.hero];
      window.time = now;
      window.batch = (cmd, n, id) => {
        k.down.clear();
        if (cmd === "reset") {
          g.travel(4);
          view.snap = true;
          k.yaw = 0;
          cmd = "";
        }
        if (cmd === "street") {
          g.travel(4, true);
          view.snap = true;
          k.yaw = 0;
          cmd = "";
        }
        if (id != null) g.data.profile.weapon = id;
        cmd.split(" ").forEach((a) => {
          if (a) k.down.add(a);
        });
        let out = [];
        for (let i = 0; i < n; i++) {
          window.time += [13, 21, 14, 19][i % 4];
          frame(window.time);
          const world = (o) =>
            o
              .getWorldPosition(r.p.clone())
              .project(view.camera)
              .multiplyScalar(304)
              .toArray()
              .slice(0, 2);
          out.push([
            h.scene.visible,
            !!r.ground,
            r.p.y,
            r.facing,
            ...world(h.scene),
            ...world(h.joints.head),
            ...world(h.joints.foreR),
            h.joints.hips.rotation.x,
            h.joints.chest.rotation.y,
            view.boom,
          ]);
        }
        return out;
      };
    });
    for (const [idx, args] of [
      ["idle", ["", 55]],
      ["walk", ["forward", 52]],
      ["glide", ["forward jump", 46]],
      ["street", ["street", 20]],
      ["strafe", ["right shoot", 50]],
      ["stop", ["", 44]],
      ["shot", ["reset", 25]],
      ["fan", ["shoot", 45, 1]],
      ["lance", ["shoot", 45, 2]],
      ["rapid", ["shoot", 45, 3]],
    ]) {
      const frames = await p.evaluate((a) => batch(...a), args);
      let deltas = frames
        .slice(2)
        .map((v, i) =>
          v.map((a, j) => Math.abs(a - 2 * frames[i + 1][j] + frames[i][j])),
        );

      const peak = (j) => Math.max(...deltas.map((v) => v[j]));
      assert.ok(
        frames.every((v) => v[0]),
        idx + " unexpected disappearance",
      );
      if (idx === "walk" || idx === "strafe")
        assert.ok(peak(7) < 6, idx + " head instability");
      if (idx === "stop") assert.ok(peak(9) < 15, "stop wrist instability");
      console.log({
        hero,
        idx,
        headY: peak(7).toFixed(2),
        forearmY: peak(9).toFixed(2),
      });
    }
    // Force the camera's rear clearance across the near threshold repeatedly.
    const shown = await p.evaluate(() => {
      const [view, k] = window.testKit(),
        g = view.g;
      const original = g.r.physics.clearance.bind(g.r.physics);
      let gap = 1.5;
      g.r.physics.clearance = (start, end) =>
        start.distanceTo(end) > 2 && end.z > start.z + 2
          ? gap
          : original(start, end);
      return [1.5, 0.83, 0.88, 0.82, 0.9, 1.2].map((n) => {
        gap = n;
        view.draw(k, 1 / 60, 1);
        return view.heroes[g.data.hero].scene.visible;
      });
    });
    assert.deepEqual(shown, [true, false, false, false, false, true]);
    assert.equal(await p.evaluate(() => window.testKit()[0].g.data.hero), hero);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
