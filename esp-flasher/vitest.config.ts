import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["server/tests/**/*.test.ts", "client/src/**/*.test.{ts,tsx}"],
    environment: "node",
    fileParallelism: false,
  },
});
