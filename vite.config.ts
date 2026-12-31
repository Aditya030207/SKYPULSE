import { defineConfig } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

// Content-address the pieces so cached data is safe across deploys.
export default defineConfig(({ command }) => {
  const chunks = new Map<string, Buffer>(),
    manifest: Record<string, string[]> = {};
  if (command === "build") {
    for (const id of ["utopia", "runner", "cael"]) {
      const file = id + ".glb",
        bytes = gzipSync(readFileSync("public/assets/" + file)),
        block = 384 * 1024;
      const names: string[] = (manifest[file] = []);
      for (let i = 0; i < bytes.length; i += block) {
        const part = bytes.subarray(i, i + block),
          hash = createHash("sha256").update(part).digest("hex").slice(0, 16);
        const name = id + "-" + hash + ".bin";
        chunks.set(name, part);
        names.push(name);
      }
    }
  }
  return {
    define: { __MODEL_PARTS__: JSON.stringify(manifest) },
    plugins: [
      {
        name: "packed-models",
        apply: "build",
        writeBundle({ dir }) {
          for (const [name, data] of chunks)
            writeFileSync(dir + "/assets/" + name, data);
        },
      },
    ],
    build: { rolldownOptions: { output: { codeSplitting: false } } },
  };
});
