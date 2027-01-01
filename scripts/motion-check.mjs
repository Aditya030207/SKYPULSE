import { launchProbe } from "./headless.mjs";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
});
await server.listen();
const errors = [];

const browser = await launchProbe();
try {
  const p = await browser.newPage({ viewport: { width: 1080, height: 608 } });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = undefined;
    localStorage.setItem("sky.muted", "true");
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
    const exercise = await p.evaluate(() => {
      const [view, k, frame] = window.testKit(),
        g = view.g,
        r = g.r,
        h = view.heroes[g.data.hero],
        j = h.joints;
      // A mesh can be visible to Three.js yet completely behind a roof.
      // Compare actual framebuffer pixels with and without the runner,
      // replaying only the last draw call at exactly the same camera/time.
      const draw = view.film.draw.bind(view.film);
      let args;
      view.film.draw = (...a) => {
        args = a;
        draw(...a);
      };
      function pixels() {
        const gl = view.world.renderer.getContext(),
          size = 96;
        const hip = j.hips.getWorldPosition(r.p.clone()).project(view.camera);
        const x = Math.floor(
          ((hip.x + 1) * gl.drawingBufferWidth) / 2 - size / 2,
        );
        const y = Math.floor(
          ((hip.y + 1) * gl.drawingBufferHeight) / 2 - size / 2,
        );
        const sample = () => {
          const data = new Uint8Array(size * size * 4);
          gl.readPixels(x, y, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data);
          return data;
        };
        const original = sample();
        h.scene.visible = false;
        draw(...args);
        const empty = sample();
        h.scene.visible = true;
        let count = 0;
        for (let i = 0; i < empty.length; i += 4) {
          if (
            Math.abs(original[i] - empty[i]) +
              Math.abs(original[i + 1] - empty[i + 1]) +
              Math.abs(original[i + 2] - empty[i + 2]) >
            65
          )
            count++;
        }
        return count;
      }
      function trial(street) {
        g.travel(4, street);
        k.yaw = 0;
        k.pitch = -0.142;
        view.snap = true;
        k.down.clear();
        k.hit.clear();
        let last,
          changes = 0,
          prevRope,
          hidden = 0,
          flips = 0,
          bolts = 0,
          slashes = 0,
          prevSlash = 0;
        const results = [],
          samples = [];
        for (let i = 0; i < 270; i++) {
          const inputs = street
            ? i < 24
              ? ["forward"]
              : i < 125
                ? ["shoot", "forward"]
                : i < 221
                  ? ["blade"]
                  : ["left", "shoot"]
            : [
                "forward",
                "sprint",
                ...(i < 19
                  ? []
                  : i < 85
                    ? ["power"]
                    : i < 199
                      ? ["grapple"]
                      : ["jump"]),
              ];
          if (street && i === 22) inputs.push("track");
          for (const a of inputs) if (!k.down.has(a)) k.hit.add(a);
          k.down.clear();
          for (const a of inputs) k.down.add(a);
          window.time += 1000 / 60;
          frame(window.time);
          if ((street ? [80, 148, 190] : [92, 169, 222, 235]).includes(i))
            samples.push(pixels());
          const x = [j.hips, j.chest, j.armR, j.armL, j.thighR, j.foreR].map(
            (o) => o.quaternion.clone(),
          );
          const delta = x.map((q, n) => (last ? q.angleTo(last.x[n]) : 0));
          const visible = h.scene.visible;
          if (!visible) hidden++;
          if (last && last.visible !== visible) flips++;
          if (r.rope && r.rope !== prevRope) changes++;
          if (g.fight.shotAge < 0.016) bolts++;
          if (g.fight.slash > prevSlash) slashes++;
          prevSlash = g.fight.slash;
          prevRope = r.rope;
          if (i > 2)
            results.push({
              d: delta,
              wall: r.wall > 0,
              blade: j.blade.visible,
            });
          last = { x, visible };
        }
        return { changes, hidden, flips, bolts, slashes, results, samples };
      }
      const output = [trial(false), trial(true)];
      view.film.draw = draw;
      return output;
    });

    const [swing, combat] = exercise;
    assert.ok(
      swing.changes >= 2 && swing.results.some((f) => f.wall),
      "test must chain two hooks into a wall run",
    );
    assert.ok(
      combat.bolts >= 4 && combat.slashes >= 3,
      "test must include firing and a blade combo",
    );
    const draws = combat.results.filter(
      (f, i) => f.blade && !combat.results[i - 1]?.blade,
    );
    assert.equal(draws.length, 1, "blade blinked between strikes");
    for (const { results, hidden, samples } of exercise) {
      console.log({ hero, samples });
      assert.ok(
        samples.every((count) => count > 150),
        "runner occluded in captured WebGL frame",
      );
      assert.equal(hidden, 0, "runner hidden during traversal or combat");
      const peak = Math.max(...results.flatMap((f) => f.d));
      const frame = results.findIndex((f) => f.d.includes(peak));
      const joint = ["hips", "chest", "armR", "armL", "thighR", "foreR"][
        results[frame].d.indexOf(peak)
      ];
      assert.ok(
        peak < 0.55,
        joint + " snapped by " + peak + " radians at frame " + (frame + 3),
      );
    }
    // Force the camera's rear clearance across the near threshold repeatedly.
    const shown = await p.evaluate(async () => {
      const [view, k] = window.testKit(),
        g = view.g;
      const { REALISM_CONFIG: cfg } = await import("/src/realism.ts");

      g.travel(4);
      k.yaw = k.pitch = 0;
      view.snap = true;
      view.draw(k, 1 / 60, 1);
      // Move a flat test wall behind the lens. Include the sweep radius so
      // each gap is the usable boom distance after reserving the near plane.
      const original = g.r.physics.boxesNear.bind(g.r.physics);
      let gap = 1.5,
        enclosed = false;
      const slab = () => ({ min: g.r.p.clone(), max: g.r.p.clone() });
      const rear = slab(),
        top = slab(),
        sides = [slab(), slab()];
      g.r.physics.boxesNear = (point, reach, boxes) => {
        let n = original(point, reach, boxes);
        const radius = cfg.camera.lensRadius;
        const z = point.z + gap + radius;
        rear.min.set(point.x - 8, point.y - 8, z);
        rear.max.set(point.x + 8, point.y + 8, z + 1);
        boxes[n++] = rear;
        if (enclosed) {
          // Only a tight recess blocks both shoulders. Keep the old
          // near-plane hysteresis check for this last-resort camera.
          top.min.set(point.x - 8, point.y + radius + 0.12, point.z - 2);
          top.max.set(point.x + 8, point.y + 3, point.z + 5);
          boxes[n++] = top;
          for (const [i, side] of sides.entries()) {
            const x = point.x + (i ? 1 : -1) * (radius + 0.06);
            side.min.set(x - (i ? 0 : 1), point.y - 8, point.z - 2);
            side.max.set(x + (i ? 1 : 0), point.y + 8, point.z + 5);
            boxes[n++] = side;
          }
        }
        return n;
      };
      const sweep = (narrow) => {
        enclosed = narrow;
        view.snap = true;
        return [1.5, 0.83, 0.88, 0.82, 0.9, 1.2].map((n) => {
          gap = n;
          view.draw(k, 1 / 60, 1);
          return view.heroes[g.data.hero].scene.visible;
        });
      };
      return { open: sweep(false), tight: sweep(true) };
    });
    assert.deepEqual(shown.open, [true, true, true, true, true, true]);
    assert.deepEqual(shown.tight, [true, false, false, false, false, true]);
    assert.equal(await p.evaluate(() => window.testKit()[0].g.data.hero), hero);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
