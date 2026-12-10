import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import RatingHearts from "./RatingHearts.svelte";

const hearts = (rating: 1 | 2 | 3) =>
  render(RatingHearts, { props: { rating } }).body.match(/<path\b/g)?.length;

describe("RatingHearts", () => {
  it("shows three hearts for God-tier, down to one for Premium-quality Entertainment", () => {
    expect([hearts(1), hearts(2), hearts(3)]).toEqual([3, 2, 1]);
  });

  it("makes each heart a little taller than the one before it", () => {
    const { body } = render(RatingHearts, { props: { rating: 1 } });
    const heights = [...body.matchAll(/height: ([\d.]+em)/g)].map((match) => match[1]);

    expect(heights).toEqual(["1em", "1.12em", "1.24em"]);
  });

  it("is decorative, leaving its Tip or label to name it", () => {
    const { body } = render(RatingHearts, { props: { rating: 1 } });
    // The first element; hydration comments come before it.
    const outer = /<[a-z][^>]*>/.exec(body)?.[0] ?? "";

    expect(outer).toContain('aria-hidden="true"');
  });
});
