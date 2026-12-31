import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1100, height: 620 } });
await p.addInitScript(() => {
  HTMLCanvasElement.prototype.requestPointerLock = undefined;
});
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.error(m.text());
});
await p.goto(process.env.URL || "http://localhost:5175");
for (const a of process.argv.slice(2)) {
  await p.keyboard.press("Escape");
  const [region, cp, ...flags] = a.split(",");
  await p.evaluate(
    ({ region, cp, flags }) =>
      localStorage.setItem(
        "sky.slot",
        JSON.stringify({
          region: +region,
          version: 2,
          reach: +region,
          cp: +cp,
          flags,
        }),
      ),
    { region, cp, flags },
  );
  await p.evaluate(() => localStorage.removeItem("sky.realm"));
  await p.reload();
  for (const cmd of ["kingdom", "roam"])
    await p.locator("[data-do=" + cmd + "]").evaluate((el) => el.click());
  await p.waitForTimeout(1400);
  await p.screenshot({
    path: "/tmp/region" + region + cp + ".jpg",
    quality: 94,
  });
}
await browser.close();
