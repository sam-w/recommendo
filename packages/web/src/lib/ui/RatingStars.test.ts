import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import RatingStars from "./RatingStars.svelte";

const stars = (rating: 1 | 2 | 3) =>
  render(RatingStars, { props: { rating } }).body.match(/<path\b/g)?.length;

describe("RatingStars", () => {
  it("shows three stars for God-tier, down to one for Premium-quality Entertainment", () => {
    expect([stars(1), stars(2), stars(3)]).toEqual([3, 2, 1]);
  });

  it("is decorative, leaving its Tip or label to name it", () => {
    const { body } = render(RatingStars, { props: { rating: 1 } });
    const outer = /<[a-z][^>]*>/.exec(body)?.[0] ?? "";

    expect(outer).toMatch(/^<svg\b/);
    expect(outer).toContain('aria-hidden="true"');
  });
});
