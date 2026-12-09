import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import FilmIcon from "./FilmIcon.svelte";
import Segmented from "./Segmented.svelte";
import TvIcon from "./TvIcon.svelte";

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

  it("names icon options by their label, and can leave its caption off", () => {
    const { body } = render(Segmented, {
      props: {
        label: "Content type",
        showLabel: false,
        options: [
          { label: "TV", icon: TvIcon, href: "/me", current: true },
          { label: "Movies", icon: FilmIcon, href: "/me?kind=movie", current: false },
        ],
      },
    });
    const links = body.match(/<a\b[^>]*>/g) ?? [];
    expect(links.map((link) => /aria-label="([^"]*)"/.exec(link)?.[1])).toEqual(["TV", "Movies"]);
    expect(body).toContain('<nav aria-label="Content type"');
    expect(body).not.toContain(">Content type</span>");
    expect(body).not.toContain(">Movies<");
  });
});
