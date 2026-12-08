import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Bulbs from "./Bulbs.svelte";

describe("Bulbs", () => {
  // Each chase layer is composited on its own, and the spill and reflections blend with what lies
  // beneath, costing an offscreen pass every frame. Phones scrolling past many of them flicker.
  it("lights each half of the chase with one layer of each kind", () => {
    const { body } = render(Bulbs);
    expect(body.match(/class="[^"]*\bchase\b/g)).toHaveLength(8); // 2 halves x (ember, hot, spill, reflection)
  });
});
