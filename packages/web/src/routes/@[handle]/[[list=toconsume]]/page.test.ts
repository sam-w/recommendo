import type { ComponentProps } from "svelte";
import { render } from "svelte/server";
import { describe, expect, it, vi } from "vitest";
import Page from "./+page.svelte";

vi.mock("$app/state", () => ({ page: { url: new URL("http://localhost/@sam?sort=released") } }));

function renderList(consumed: boolean) {
  const props: ComponentProps<typeof Page> = {
    data: {
      cardTheme: "system",
      list: { handle: "sam", name: "Sam", image: null, items: [] },
      consumed,
      availability: Promise.resolve({}),
      details: Promise.resolve({}),
      hiddenServices: [],
    },
    form: undefined,
    params: { handle: "sam" },
  };
  return render(Page, { props }).body;
}

/** The opening tag and text of the link whose text includes `text`. */
function linkWith(body: string, text: string) {
  for (const [, tag, inner] of body.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/g)) {
    if (inner.includes(text)) return { tag, text: inner.replace(/<!--[\s\S]*?-->/g, "") };
  }
  throw new Error(`No link with ${text}`);
}

describe("/@handle", () => {
  it.each([
    { consumed: true, text: "wants to consume" },
    { consumed: false, text: "recommendations" },
  ])("links to the other list without moving the page (consumed: $consumed)", (list) => {
    const { tag } = linkWith(renderList(list.consumed), list.text);
    expect(tag).toContain('data-sveltekit-reset="false"');
  });

  // No space between the words and the hand, or the link's underline would run under it.
  it("points ahead to To consume and back to Recommended with manicules", () => {
    expect(linkWith(renderList(true), "wants to consume").text).toMatch(/consume<span[^>]*>☞/);
    expect(linkWith(renderList(false), "recommendations").text).toMatch(/☜<\/span>@sam/);
  });
});
