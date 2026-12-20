import type { ComponentProps } from "svelte";
import { render } from "svelte/server";
import { describe, expect, it, vi } from "vitest";
import Page from "./+page.svelte";

vi.mock("$app/forms", () => ({ enhance: () => ({}) }));
vi.mock("$app/state", () => ({ page: { url: new URL("http://localhost/me?sort=released") } }));

function renderList(consumed: boolean) {
  const props: ComponentProps<typeof Page> = {
    data: {
      cardTheme: "system",
      name: "Sam",
      handle: "sam",
      consumed,
      items: [],
      availability: Promise.resolve({}),
      details: Promise.resolve({}),
      hiddenServices: [],
      godTier: [],
      editingId: null,
    },
    form: null,
    params: {},
  };
  return render(Page, { props }).body;
}

/** The opening tag and text of the link to the other list, found by its short name. */
function otherListLink(body: string, shortName: string) {
  for (const [, tag, text] of body.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/g)) {
    if (text.includes(`>${shortName}<`)) return { tag, text: text.replace(/<!--[\s\S]*?-->/g, "") };
  }
  throw new Error(`No link to ${shortName}`);
}

describe("/me", () => {
  it.each([
    { consumed: false, shortName: "Recs" },
    { consumed: true, shortName: "Want" },
  ])("links to the other list without moving the page (consumed: $consumed)", (list) => {
    const { tag } = otherListLink(renderList(list.consumed), list.shortName);
    expect(tag).toContain('data-sveltekit-reset="false"');
  });

  // No space between the name and the hand, or the link's underline would run under it.
  it("points to the other list with a manicule", () => {
    const { text } = otherListLink(renderList(false), "Recs");
    expect(text).toMatch(/Recommended<\/span><span[^>]*>☞/);
    expect(text).not.toContain("→");
  });
});
