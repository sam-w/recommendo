import { defineConfig } from "vitest/config";
import adapter from "@sveltejs/adapter-vercel";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";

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
    }),
  ],
  test: {
    name: "web",
    environment: "node",
    include: ["src/**/*.{test,spec}.ts"],
    expect: { requireAssertions: true },
  },
});
