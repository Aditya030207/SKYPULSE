import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
export async function inScene(run) {
  const server = await createServer({
    server: { host: "127.0.0.1", port: 0, hmr: false, open: false },
    logLevel: "error",
  });
  let browser;
  const output = process.env.CHECKDIR;
  try {
    await server.listen();
    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--mute-audio"],
    });
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" || /GL_INVALID|WebGL: INVALID/.test(m.text()))
        errors.push(m.text().slice(0, 600));
    });
    await page.route("**/realism-check.html", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><style>body{margin:0}</style><body></body>",
      }),
    );
    await page.goto(server.resolvedUrls.local[0] + "realism-check.html");
    await page.evaluate(async () => {
      HTMLCanvasElement.prototype.requestPointerLock = undefined;
      const [
        { World },
        { Journey },
        { RealmView },
        { keys },
        { options },
        { REALISM_CONFIG: cfg },
      ] = await Promise.all([
        import("/src/art/world.ts"),
        import("/src/realm/journey.ts"),
        import("/src/realm/view.ts"),
        import("/src/game/movement.ts"),
        import("/src/game/progress.ts"),
        import("/src/realism.ts"),
      ]);
      const settings = { ...options };
      const world = new World(settings);
      await world.init();
      const g = new Journey(),
        view = new RealmView(g, world);
      await view.init();
      const k = keys();
      const frame = () => view.draw(k, 1 / 60, 1);
      const advance = (count) => {
        for (let i = 0; i < count; i++) {
          g.tick(k, settings.reduced);
          k.hit.clear();
          if (i % 2 === 1) frame();
        }
      };
      window.probe = { world, g, settings, view, k, cfg, advance, frame };
    });
    async function snap(name) {
      if (!output) return;
      fs.mkdirSync(output, { recursive: true });
      await page.screenshot({
        path: output + "/" + name + ".jpg",
        quality: 93,
      });
    }
    await run(page, snap);
    assert.deepEqual(errors, []);
    console.log("All render probes passed");
  } finally {
    await browser?.close();
    await server.close();
  }
}
