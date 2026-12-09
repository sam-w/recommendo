import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Tip from "./Tip.svelte";

const icon = createRawSnippet(() => ({ render: () => '<svg aria-hidden="true"></svg>' }));

describe("Tip", () => {
  it("wraps its content in a button named by the label, for tapping on touch screens", () => {
    const { body } = render(Tip, { props: { label: "Comedy", children: icon } });
    const button = /<button\b[^>]*>/.exec(body)?.[0] ?? "";

    expect(button).toContain('type="button"');
    expect(button).toContain('aria-label="Comedy"');
    expect(body).toMatch(/<button\b[^>]*>.*<svg aria-hidden="true"><\/svg>.*<\/button>/s);
  });

  it("puts the label in a bubble that screen readers skip, as the button already says it", () => {
    const { body } = render(Tip, { props: { label: "Comedy", children: icon } });

    expect(body).toMatch(/<span\b[^>]*class="[^"]*\bbubble\b[^"]*"[^>]*>\s*Comedy\s*<\/span>/);
    expect(/<span\b[^>]*\bbubble\b[^>]*>/.exec(body)?.[0]).toContain('aria-hidden="true"');
  });

  it("starts with the bubble closed", () => {
    const { body } = render(Tip, { props: { label: "Comedy", children: icon } });
    const root = /<span\b[^>]*>/.exec(body)?.[0] ?? "";

    expect(root).toMatch(/class="[^"]*\btip\b/);
    expect(root).not.toMatch(/class="[^"]*\bopen\b/);
  });
});
