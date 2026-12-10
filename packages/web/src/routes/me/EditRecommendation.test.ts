import { render } from "svelte/server";
import { describe, expect, it, vi } from "vitest";
import type { Recommendation } from "#lib/server/recommendations.ts";
import { buttonTag, isDisabled } from "#lib/testing.ts";
import EditRecommendation from "./EditRecommendation.svelte";

vi.mock("$app/state", () => ({ page: { url: new URL("http://localhost/me?edit=abc") } }));
vi.mock("$app/forms", () => ({ enhance: () => ({}) }));

const item = {
  id: "abc",
  kind: "tv",
  tmdbId: 125988,
  description: "Saved text",
  note: null,
} as Recommendation;

describe("EditRecommendation", () => {
  it("offers Copy TMDB straight away, without fetching anything first", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { body } = render(EditRecommendation, { props: { item } });

    expect(body).toContain("Saved text");
    const copy = buttonTag(body, "Copy TMDB");
    expect(copy).toBeDefined();
    expect(isDisabled(copy)).toBe(false);
    expect(body).not.toContain("Fetching descriptions");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("disables Copy TMDB for a title with no TMDB match", () => {
    const { body } = render(EditRecommendation, { props: { item: { ...item, tmdbId: null } } });

    expect(isDisabled(buttonTag(body, "Copy TMDB"))).toBe(true);
  });
});
