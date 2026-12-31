import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const offline = !!process.env.PORTABLE;
const page = await browser.newPage({ viewport: { width: 1120, height: 680 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const run = (t) => page.clock.runFor(t);
const click = (cmd) =>
  page.locator('[data-do="' + cmd + '"]').click({ force: true, timeout: 8500 });
const key = async (k) => {
  await page.keyboard.press(k);
  await run(95);
};
const locked = () => page.evaluate(() => !!document.pointerLockElement);
const read = () => page.locator("#hud").innerText();
const snap = async (name) => {
  if (!offline && !process.env.URL)
    await page.screenshot({ path: "evidence/" + name + ".jpg", quality: 92 });
};
try {
  await page.clock.install({ time: new Date("2026-01-01T10:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T10:00:02Z"));
  if (offline) await page.context().setOffline(true);
  await page.goto(
    offline
      ? pathToFileURL("SKYPULSE.html").href
      : process.env.URL || "http://localhost:4173/",
  );
  await page.waitForSelector("[data-do=kingdom]");
  await click("wander");
  await run(250);
  await page.waitForSelector("[data-do=roam]");
  await click("roam");
  await run(300);
  const start = await read();
  await key("Escape");
  assert.ok(await page.locator(".isles").isVisible());
  assert.ok(!(await locked()));
  // Exercise refusal even if this headless browser grants Escape lock.
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () =>
      Promise.reject(new DOMException("Gesture required", "NotAllowedError"));
  });
  await key("Escape");
  await run(360);
  assert.equal(await read(), start);
  assert.ok(await page.locator(".mouseHint").isVisible());
  await page.mouse.move(260, 230);
  await run(140);
  assert.equal(await read(), start);
  await page.evaluate(() => {
    delete HTMLCanvasElement.prototype.requestPointerLock;
  });
  await page.mouse.click(234, 213);
  await run(140);
  await page.waitForFunction(() => !!document.pointerLockElement, undefined, {
    polling: 50,
    timeout: 2200,
  });
  assert.ok(await page.locator(".mouseHint").isHidden());
  await page.evaluate(() => document.exitPointerLock());
  await page.locator(".isles").waitFor({ timeout: 3000 });
  await run(120);
  await key("Escape");
  assert.ok(await page.locator("#hud").isVisible());
  await key("Tab");
  await click("street");
  await run(600);
  await snap("29-boulevard");
  await key("Tab");
  await click("hunt");
  let fallen = false;
  for (let i = 0; i < 70; i++) {
    await run(400);
    if (i % 10 === 0) console.log(i, (await read()).slice(0, 48));
    if (await page.locator(".fallen").isVisible()) {
      fallen = true;
      await run(636);
      await snap("30-fallen");
      break;
    }
  }
  assert.ok(fallen);
  await run(1770);
  assert.match(await read(), /Recovered at the sky gate/i);
  assert.deepEqual(errors, []);
  console.log(
    "PASS double Escape, browser lock loss, blocked capture, one-click recovery, street and lethal encounter",
  );
} finally {
  await browser.close();
}
