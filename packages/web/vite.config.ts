import { execSync } from "node:child_process";
import { defineConfig } from "vitest/config";
import adapter from "@sveltejs/adapter-vercel";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";

/** The short hash of the commit being built: Vercel's, or the local checkout's. */
function commit(): string {
  const vercel = process.env.VERCEL_GIT_COMMIT_SHA;
  if (vercel) return vercel.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "local";
  }
}

// `<commit>@<build time>`, shown in Settings (`lib/app-version.ts`). SvelteKit loads this config
// again in workers during the build, and the name must match there; they inherit the environment.
process.env.RECOMMENDO_VERSION ??= `${commit()}@${new Date().toISOString()}`;

export default defineConfig({
  // SvelteKit resolves src/ from the Vite root, which defaults to the cwd; Vitest runs from the repo root.
  root: import.meta.dirname,
  plugins: [
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
      },
      // syd1 is next to the Turso group (AWS ap-southeast-2); every query crosses the gap.
      adapter: adapter({ runtime: "nodejs24.x", regions: ["syd1"] }),
      version: { name: process.env.RECOMMENDO_VERSION },
    }),
  ],
  test: {
    name: "web",
    environment: "node",
    include: ["src/**/*.{test,spec}.ts"],
    expect: { requireAssertions: true },
  },
});
