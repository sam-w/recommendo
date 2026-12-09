import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import ComedyIcon from "./ComedyIcon.svelte";

describe("ComedyIcon", () => {
  it("is decorative, leaving its Tip to name it on hover, on tap and to screen readers", () => {
    const { body } = render(ComedyIcon);
    // The first element; hydration comments come before it.
    const outer = /<[a-z][^>]*>/.exec(body)?.[0] ?? "";

    expect(outer).toMatch(/^<svg\b/);
    expect(outer).toContain('aria-hidden="true"');
    expect(outer).not.toContain("title=");
    expect(body).not.toContain("<title>");
  });
});
