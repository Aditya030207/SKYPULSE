import { chromium, webkit } from "playwright";

// Never attach to a running browser. Each probe owns its context and closes
// it in a finally block. WebKit also works on machines without Chrome.
export function launchProbe() {
  return process.env.SKY_BROWSER === "webkit"
    ? webkit.launch({ headless: true })
    : chromium.launch({
        channel: "chrome",
        headless: true,
        args: ["--mute-audio"],
      });
}
