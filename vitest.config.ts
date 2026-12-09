import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/framework/tests/**/*.test.ts"],
    environment: "node",
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["packages/framework/src/**/*.ts"],
      reporter: ["text", "html"],
      thresholds: {
        100: true,
      },
    },
  },
});
