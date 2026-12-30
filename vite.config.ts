import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative asset paths, so that the site also works when it is served from a subdirectory.
  base: "./",
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tools/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
