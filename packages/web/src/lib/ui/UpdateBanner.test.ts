import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import UpdateBanner from "./UpdateBanner.svelte";

describe("UpdateBanner", () => {
  it("is announced politely when it appears", () => {
    const { body } = render(UpdateBanner, { props: { onupdate: () => {} } });

    expect(/<div\b[^>]*>/.exec(body)?.[0]).toContain('role="status"');
    expect(body).toContain("A new version of recommendo is ready.");
  });

  it("offers an Update button that doesn't submit a form", () => {
    const { body } = render(UpdateBanner, { props: { onupdate: () => {} } });
    const button = /<button\b[^>]*>/.exec(body)?.[0] ?? "";

    expect(button).toContain('type="button"');
    expect(button).not.toMatch(/\sdisabled(=|\s|>)/);
    expect(body).toMatch(/<button\b[^>]*>.*Update.*<\/button>/s);
  });
});
