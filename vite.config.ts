import { defineConfig } from "vite";

// Keep the embedded Jolt runtime in the entry module for the offline export.
export default defineConfig({
  build: { rolldownOptions: { output: { codeSplitting: false } } },
});
