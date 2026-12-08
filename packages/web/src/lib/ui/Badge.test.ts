import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Badge from "./Badge.svelte";

const children = createRawSnippet(() => ({ render: () => "<span>Netflix</span>" }));

describe("Badge", () => {
  it("only reacts to hover when it is a link", () => {
    const plain = render(Badge, { props: { tone: "subscription", children } }).body;
    const linked = render(Badge, {
      props: { tone: "subscription", href: "https://example.com", children },
    }).body;
    expect(plain).not.toContain("hover:");
    expect(linked).toContain("hover:bg-burgundy-800");
  });
});
