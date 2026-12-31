import { defineConfig } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const models = ["utopia", "runner", "cael"];
export default defineConfig({
  plugins: [
    {
      name: "packed-models",
      apply: "build",
      transformIndexHtml(html) {
        return html.replace(
          "</head>",
          models
            .map(
              (id) =>
                '<link rel="preload" href="./assets/' +
                id +
                '.glb.gz" as="fetch" crossorigin>',
            )
            .join("") + "</head>",
        );
      },
      writeBundle({ dir }) {
        for (const id of models)
          writeFileSync(
            dir + "/assets/" + id + ".glb.gz",
            gzipSync(readFileSync("public/assets/" + id + ".glb")),
          );
      },
    },
  ],
  build: { rolldownOptions: { output: { codeSplitting: false } } },
});
