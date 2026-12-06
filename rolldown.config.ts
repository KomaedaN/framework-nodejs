import { defineConfig } from "rolldown";

export default defineConfig({
  platform: "node",
  input: "apps/api/src/main.ts",
  output: {
    file: "dist/index.js",
  },
});
