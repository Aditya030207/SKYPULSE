import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const offline = process.env.PORTABLE === "1";
const url = offline
  ? pathToFileURL("SKYPULSE.html").href
  : process.env.URL || "http://localhost:4173/";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  HTMLCanvasElement.prototype.requestPointerLock = undefined;
});
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 220));
});
page.on("pageerror", (error) => errors.push(error.message));
page.on("requestfailed", (request) => errors.push(request.url().slice(0, 150)));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
if (offline) await page.context().setOffline(true);
const clock = page.clock;
const click = (key) =>
  page
    .locator('[data-do="' + key + '"]')
    .evaluate((el) => el.click(), null, { timeout: 6500 });
const run = (ms) => clock.runFor(ms);
const snap = async (name) => {
  if (!process.env.URL && !offline)
    await page.screenshot({
      path: "evidence/" + name + ".jpg",
      quality: 93,
      animations: "disabled",
    });
};
const key = page.keyboard;
async function menu() {
  await key.press("Tab");
  await run(120);
  await page.waitForSelector(".isles", { timeout: 4500 });
}
const wild = [
  "Fog ray",
  "Moon moth",
  "Copper scarab",
  "Briar stag",
  "Crown gryphon",
  "Silk viper",
  "Shard drake",
  "Cinder hound",
  "Lotus wisp",
];
try {
  await clock.install({ time: new Date("2026-01-01T10:00:00Z") });
  await clock.pauseAt(new Date("2026-01-01T10:00:02Z"));
  await page.goto(url);
  await page.waitForSelector("[data-do=kingdom]", { timeout: 15000 });
  await click("wander");
  await run(200);
  await page.waitForSelector("[data-do=roam]", { timeout: 12000 });
  await run(370);
  await click("visor");
  await run(140);
  assert.match(await page.locator(".inspect").innerText(), /visor up/i);
  await click("lens");
  await run(565);
  await click("turn");
  await run(170);
  await snap("26-flight-suit");
  await click("roam");
  await run(170);
  for (const [i, species] of wild.entries()) {
    await menu();
    await click("travel:" + i);
    await run(340);
    assert.match(await page.locator(".flightKeys").innerText(), /talk/i);
    if (!process.env.URL && !offline)
      await page.screenshot({ path: "/tmp/v4-city" + i + ".jpg", quality: 93 });
    await key.press("f");
    await run(155);
    assert.ok(
      (await page.locator(".dispatch").innerText())
        .toLowerCase()
        .includes(species.toLowerCase()),
    );
    if (i === 3) await snap("27-groves");
    await menu();
    await click("hunt");
    await run(550);
    const label = await page.locator(".hostile").allInnerTexts();
    assert.ok(
      label.some((t) => t.toLowerCase().includes(species.toLowerCase())),
      JSON.stringify({ species, label }),
    );
    await key.down("w");
    await run(440);
    await key.up("w");
    await run(160);
    if (!process.env.URL && !offline)
      await page.screenshot({
        path: "/tmp/v4-beast" + i + ".jpg",
        quality: 93,
      });
    if (i === 1) await snap("28-moon-moth");
    if (i === 4) {
      await key.press("r");
      await page.evaluate(() =>
        dispatchEvent(new MouseEvent("mousedown", { button: 2 })),
      );
      await run(3900);
      await page.evaluate(() =>
        dispatchEvent(new MouseEvent("mouseup", { button: 2 })),
      );
      assert.ok(
        await page.evaluate(() =>
          JSON.parse(
            localStorage.getItem("sky.realm"),
          ).profile.defeated.includes("m46"),
        ),
      );
      await menu();
      assert.ok(await page.locator("[data-do=hunt]").isDisabled());
      await click("roam");
      await run(100);
    }
    console.log(i, species);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
