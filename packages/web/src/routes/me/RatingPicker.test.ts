import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import type { GodTierItem } from "#lib/server/recommendations.ts";
import RatingPicker from "./RatingPicker.svelte";

const shows = (count: number, kind: "tv" | "movie" = "tv"): GodTierItem[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${kind}-${index + 1}`,
    title: `${kind} ${index + 1}`,
    kind,
  }));

const swaps = (body: string) => body.match(/name="demote"/g)?.length ?? 0;

describe("RatingPicker", () => {
  it("offers no rating and each tier", () => {
    const { body } = render(RatingPicker, { props: { kind: "tv", godTier: [] } });

    expect(body.match(/name="rating"/g)).toHaveLength(4);
    expect(body).toContain("Unrated");
    expect(body).toContain("God-tier");
  });

  it("asks which God-tier item to drop when God-tier is full", () => {
    const { body } = render(RatingPicker, {
      props: { kind: "tv", id: "new", rating: 1, godTier: shows(5) },
    });

    expect(swaps(body)).toBe(5);
    expect(body).toContain("drops to Close to Perfection?");
  });

  it("doesn't ask while God-tier has room for this kind", () => {
    const { body } = render(RatingPicker, {
      props: { kind: "tv", rating: 1, godTier: [...shows(4), ...shows(5, "movie")] },
    });

    expect(swaps(body)).toBe(0);
  });

  it("doesn't count the item itself", () => {
    const { body } = render(RatingPicker, {
      props: { kind: "tv", id: "tv-1", rating: 1, godTier: shows(5) },
    });

    expect(swaps(body)).toBe(0);
  });
});
