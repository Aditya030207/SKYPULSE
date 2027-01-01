import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (name) => readFileSync("dist/" + name, "utf8");
const url = (name, type) =>
  "data:" + type + ";base64," + readFileSync("dist/" + name).toString("base64");
const assets = readdirSync("dist/assets");
const modules = assets.filter((name) => name.endsWith(".js"));
assert.equal(
  modules.length,
  1,
  "The offline build needs one bundled entry module",
);
let html = read("index.html"),
  js = read("assets/" + modules[0]),
  css = read("assets/" + assets.find((s) => s.endsWith(".css")));
const poster = url("assets/poster.jpg", "image/jpeg"),
  icon = url("mark.svg", "image/svg+xml");
const table = Object.fromEntries(
  assets
    .filter((s) => s.endsWith(".mp3"))
    .map((f) => [f.slice(0, -4), url("assets/" + f, "audio/mpeg")]),
);
css = css
  .replace("../assets/poster.jpg", poster)
  .replace(/\.\/([-\w]+\.woff2)/g, (_, f) => url("assets/" + f, "font/woff2"));
js = js
  .replace("./assets/utopia.glb", url("assets/utopia.glb", "model/gltf-binary"))
  .replace(
    "./assets/runner.glb?rig=7",
    url("assets/runner.glb", "model/gltf-binary"),
  )
  .replace(
    "./assets/cael.glb?rig=7",
    url("assets/cael.glb", "model/gltf-binary"),
  )
  .replace("./assets/sky.jpg", url("assets/sky.jpg", "image/jpeg"))
  .replaceAll("./mark.svg", icon)
  .replace(
    /fetch\(.\.\/assets\/.\+([\w$]+)\+.\.mp3.\)/,
    (_, key) => "fetch(" + JSON.stringify(table) + "[" + key + "])",
  );
assert(!js.includes("./assets/"), "bundle asset path changed");
const licenses = readdirSync("dist/licenses")
  .map((f) => read("licenses/" + f))
  .join("\n");
html = html
  .replace(/<link rel="preload"[^>]*>/g, "")
  .replaceAll("./mark.svg", icon)
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    /<script type="module".*?<\/script>/,
    () =>
      '<script type="module">' +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    "</body>",
    () =>
      '<script type="text/plain" id="licenses">' +
      licenses +
      "</script></body>",
  );
// Some file viewers guess a legacy encoding when opening a local alias.
// Jolt's embedded WASM string must decode as UTF-8 before the module starts.
writeFileSync("SKYPULSE.html", "\uFEFF" + html);
