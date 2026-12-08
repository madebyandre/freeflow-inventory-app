import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/api/**/*.test.ts"],
    globalSetup: ["tests/api/support/global-setup.ts"],
    // API tests share one database; run files one after another so they can't
    // interfere with each other's data.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
