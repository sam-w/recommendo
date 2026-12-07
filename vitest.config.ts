import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // dev-tools tests run git in temporary repositories; run them with `pnpm --filter dev-tools test`.
    projects: ["packages/web"],
  },
});
