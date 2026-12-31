import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.URL || "http://localhost:4173";
const browserName = process.argv[2] || "chrome",
  results = { browser: browserName, errors: [], timings: {} };
const b = await ({ webkit, firefox }[browserName] || chromium).launch(
  ["chrome", "msedge"].includes(browserName) ? { channel: browserName } : {},
);
results.version = b.version();
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.addInitScript(() => {
  HTMLCanvasElement.prototype.requestPointerLock = undefined;
});
p.on("pageerror", (e) => results.errors.push(String(e)));
p.on("requestfailed", (r) =>
  results.errors.push(r.url() + r.failure()?.errorText),
);
p.on("console", (m) => {
  if (m.type() === "error") results.errors.push(m.text());
});
const click = async (key) =>
  p
    .locator('[data-do="' + key + '"]')
    .evaluate((el) => el.click(), null, { timeout: 14000 });
const snap = async (name) => {
  if (browserName === "chrome" && !process.env.PORTABLE)
    await p.screenshot({ path: "evidence/" + name + ".jpg", quality: 95 });
};
const esc = async () => {
  await p.keyboard.press("Escape");
  await p.waitForTimeout(160);
};
try {
  const t = Date.now();
  await p.goto(base);
  await p.locator("[data-do=kingdom]").waitFor({ timeout: 12000 });
  results.timings.menuMs = Date.now() - t;
  await p.waitForTimeout(650);
  await snap("01-title");
  await click("controls");
  await click("key:jump");
  await p.keyboard.press("x");
  assert.equal(await p.locator('[data-do="key:jump"] kbd').innerText(), "X");
  await click("default");
  await click("back");
  await click("settings");
  await p.locator("[data-opt=invert]").evaluate((el) => el.click());
  await click("back");
  await click("sound");
  await click("sound");
  const a = Date.now();
  // Exercise migration of a pre-story first checkpoint.
  await p.evaluate(() =>
    localStorage.setItem("sky.slot", JSON.stringify({ version: 2, region: 0 })),
  );
  await click("kingdom");
  await click("roam");
  await p.locator(".quest").waitFor({ timeout: 10000 });
  results.timings.firstRenderMs = Date.now() - a;
  await p.waitForTimeout(450);
  results.pointerLock = await p.evaluate(() => !!document.pointerLockElement);
  await snap("02-emerald");
  await p.keyboard.down("w");
  await p.waitForTimeout(820);
  await p.keyboard.press("e");
  await p.waitForTimeout(510);
  await snap("03-grapple");
  await p.waitForTimeout(550);
  await p.keyboard.up("w");
  await p.waitForTimeout(1080);
  await p.keyboard.press("f");
  await p.waitForTimeout(200);
  results.objective = await p.locator(".quest").innerText();
  await p.evaluate(() =>
    dispatchEvent(new MouseEvent("mousedown", { button: 2 })),
  );
  await p.waitForTimeout(560);
  await p.evaluate(() =>
    dispatchEvent(new MouseEvent("mouseup", { button: 2 })),
  );
  await p.keyboard.press("Tab");
  await p.locator("[data-do=skin]").waitFor({ timeout: 4000 });
  await click("skin");
  await p.waitForTimeout(300);
  await snap("04-gear");
  await click("resume");
  await p.setViewportSize({ width: 1280, height: 720 });
  await esc();
  await p.locator("[data-do=resume]").waitFor({ timeout: 3000 });
  const saved = await p.evaluate(
    () => JSON.parse(localStorage.getItem("sky.realm")).story.route,
  );
  results.checkpoint = saved.cp;
  assert.equal(saved.skin, 1);
  await p.reload();
  await click("settings");
  assert(await p.locator("[data-opt=invert]").isChecked());
  await click("back");
  await click("kingdom");
  await click("roam");
  await p.locator(".quest").waitFor();
  assert.equal(await p.locator(".quest").innerText(), results.objective);
  if (!process.env.SHORT)
    for (const i of [2, 0, 1, 3]) {
      if (i !== 2) {
        await esc();
        await click("settings");
        await p.locator("[data-opt=quality]").selectOption(String(i));
        await click("back");
        await click("resume");
      }
      await p.waitForTimeout(800);
      const metrics = await p.evaluate(
        () =>
          new Promise((res) => {
            const el = document.querySelector("canvas"),
              gl = el.getContext("webgl2"),
              ext = gl.getExtension("WEBGL_debug_renderer_info"),
              times = [];
            let last = 0;
            function frame(t) {
              if (last) times.push(t - last);
              last = t;
              if (times.length < 100) return requestAnimationFrame(frame);
              times.sort((a, b) => a - b);
              res({
                fps: +(
                  (times.length * 1000) /
                  times.reduce((a, b) => a + b, 0)
                ).toFixed(1),
                medianMs: +times[50].toFixed(1),
                p95Ms: +times[95].toFixed(1),
                width: el.width,
                height: el.height,
                gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
              });
            }
            requestAnimationFrame(frame);
          }),
      );
      results.timings[["Low", "Medium", "High", "Ultra"][i]] = metrics;
    }
  await esc();
  await click("returnCity");
  await p.keyboard.press("j");
  await click("embark");
  await p.keyboard.press("t");
  await p
    .locator(".trial")
    .filter({ hasText: "Restart" })
    .waitFor({ timeout: 2500 });
  await esc();
  await click("retry");
  assert.equal(
    (
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("sky.realm")).story.route,
      )
    ).skin,
    1,
  );
  results.passed = results.errors.length === 0;
  if (!results.passed) process.exitCode = 1;
} catch (e) {
  results.failure = String(e).slice(0, 530);
  process.exitCode = 1;
} finally {
  console.log(results);
  fs.writeFileSync(
    process.env.REPORT ||
      "evidence/" + (process.env.PORTABLE ? "portable" : browserName) + ".json",
    JSON.stringify(results, null, 2),
  );
  await b.close();
}
