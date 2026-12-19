import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Bulbs from "./Bulbs.svelte";

describe("Bulbs", () => {
  // Every layer of light covers the whole ring, and the spill and reflections blend with what lies
  // beneath, so each one adds to every frame the phone composites as it scrolls.
  it("lights each group of bulbs with one layer of each kind", () => {
    const { body } = render(Bulbs);
    expect(body.match(/class="[^"]*\b(glow|spill|reflection)\b/g)).toHaveLength(8); // 2 groups x (ember, hot, spill, reflection)
  });
});
