import { render } from "svelte/server";
import { describe, expect, it, vi } from "vitest";
import type { MergedContent } from "#lib/server/tmdb/merge.ts";
import AddContent from "./AddContent.svelte";
import { buttonTag, isDisabled } from "#lib/testing.ts";

vi.mock("$app/forms", () => ({ enhance: () => ({}) }));
vi.mock("$app/state", () => ({
  page: { url: new URL("http://localhost/me/recommended?kind=movie&edit=abc") },
}));

const pageText = "Watch Silo on Apple TV.";
const tmdbText = "In a ruined and toxic future, thousands live in a giant silo deep underground.";

const silo: MergedContent = {
  title: "Silo",
  overview: pageText,
  overviewChoices: [
    { from: "page", text: pageText },
    { from: "tmdb", text: tmdbText },
  ],
  imageUrl: null,
  releaseDate: "2023-05-04",
  kind: "tv",
  tmdbId: 125988,
  tmdbUrl: "https://www.themoviedb.org/tv/125988",
  from: { title: "page", overview: "page", imageUrl: null },
};

function renderWith(details: MergedContent) {
  const { body } = render(AddContent, {
    props: {
      lookup: { ok: true, url: null, choices: [{ tmdb: null, details }] },
      showingRecommended: false,
      showingKind: "tv",
      godTier: [],
    },
  });
  return body;
}

describe("AddContent", () => {
  it("offers TMDB's description as a Copy TMDB button, not a panel", () => {
    const body = renderWith(silo);

    expect(body).not.toContain("From TMDB");
    expect(body).toContain("From the linked page");
    const copy = buttonTag(body, "Copy TMDB");
    expect(copy).toBeDefined();
    expect(isDisabled(copy)).toBe(false);
  });

  it("starts the description as the preferred source's text", () => {
    const body = renderWith(silo);

    expect(body).toMatch(/<textarea name="description"[^>]*>Watch Silo on Apple TV\.<\/textarea>/);
  });

  it("disables Copy TMDB when TMDB has no description", () => {
    const body = renderWith({ ...silo, overviewChoices: [{ from: "page", text: pageText }] });

    expect(isDisabled(buttonTag(body, "Copy TMDB"))).toBe(true);
  });

  it("cancels back to the same list, with any open edit form closed", () => {
    const body = renderWith(silo);

    expect(body).toMatch(/<a href="\/me\/recommended\?kind=movie"[^>]*>.*?Cancel/s);
  });
});
