import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Segmented from "./Segmented.svelte";

describe("Segmented", () => {
  it("keeps the scroll position when an option is picked", () => {
    const { body } = render(Segmented, {
      props: {
        label: "Sort",
        options: [
          { label: "Recently added", href: "/me", current: true },
          { label: "Release date", href: "?sort=released", current: false },
        ],
      },
    });
    const links = body.match(/<a\b[^>]*>/g) ?? [];
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toContain('data-sveltekit-reset="false"');
  });
});
