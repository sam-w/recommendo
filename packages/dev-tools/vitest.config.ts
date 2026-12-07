import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "dev-tools",
    environment: "node",
    include: ["src/**/*.test.ts"],
    expect: { requireAssertions: true },
  },
});
