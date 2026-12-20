import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Manicule from "./Manicule.svelte";

function hand(props: { back?: boolean } = {}) {
  const match = /<span\b([^>]*)>([^<]*)<\/span>/.exec(render(Manicule, { props }).body);
  if (!match) throw new Error("No span");
  return { attrs: match[1], text: match[2] };
}

describe("Manicule", () => {
  it("points ahead, or back", () => {
    expect(hand().text).toBe("☞");
    expect(hand({ back: true }).text).toBe("☜");
  });

  it("is decorative", () => {
    expect(hand().attrs).toContain('aria-hidden="true"');
  });

  // A link's underline doesn't carry into an inline-block, and its margin stands in for a space.
  it("keeps clear of a link's underline, spaced from the text on the side it points away from", () => {
    expect(hand().attrs).toMatch(/class="[^"]*\binline-block\b[^"]*\bms-/);
    expect(hand({ back: true }).attrs).toMatch(/class="[^"]*\binline-block\b[^"]*\bme-/);
  });
});
