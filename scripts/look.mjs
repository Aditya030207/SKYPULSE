import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("console", (m) => {
  if (["error", "warning"].includes(m.type()))
    console.log(m.text().slice(0, 500));
});
p.on("pageerror", console.error);
await p.goto("http://localhost:5175");
await p.waitForTimeout(1400);
const snap = (name) =>
  p.screenshot({ path: "/tmp/" + name + ".jpg", quality: 93 });
await snap("menu");
await p.locator("[data-do=new]").click({ timeout: 20000 });
await p.waitForTimeout(1700);
await snap("start");
await p.keyboard.down("w");
await p.waitForTimeout(950);
await p.keyboard.press("e");
await p.waitForTimeout(530);
await snap("air");
await p.waitForTimeout(660);
await p.keyboard.up("w");
await p.waitForTimeout(700);
await snap("land");
console.log(await p.locator("body").innerText());
await b.close();
