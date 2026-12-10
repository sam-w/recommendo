import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import NotSaved from "./NotSaved.svelte";

describe("NotSaved", () => {
  it("names each field's problem, in the form's order", () => {
    const { body } = render(NotSaved, {
      props: {
        failed: { ok: false, reason: "invalid", errors: { note: "too_long", title: "required" } },
      },
    });
    expect(body).toContain("Not saved: the title is missing; the note is too long.");
  });

  it("links to the title already on this page's list", () => {
    const { body } = render(NotSaved, {
      props: {
        failed: {
          ok: false,
          reason: "duplicate",
          existingId: "abc",
          existingConsumed: false,
          existingKind: "tv",
        },
      },
    });
    expect(body).toContain('Already on your To consume list: <a href="#abc">see it below</a>.');
  });

  it("links to the title on the other list", () => {
    const { body } = render(NotSaved, {
      props: {
        failed: {
          ok: false,
          reason: "duplicate",
          existingId: "abc",
          existingConsumed: false,
          existingKind: "tv",
        },
        showingRecommended: true,
        addingConsumed: true,
      },
    });
    expect(body).toContain('Already on your To consume list: <a href="/me#abc">see it</a>.');
  });

  it("links to the title among the other kind", () => {
    const { body } = render(NotSaved, {
      props: {
        failed: {
          ok: false,
          reason: "duplicate",
          existingId: "abc",
          existingConsumed: false,
          existingKind: "movie",
        },
      },
    });
    expect(body).toContain(
      'Already on your To consume list: <a href="/me?kind=movie#abc">see it</a>.',
    );
  });

  it("teases the user for adding to To consume what they already recommend", () => {
    const { body } = render(NotSaved, {
      props: {
        failed: {
          ok: false,
          reason: "duplicate",
          existingId: "abc",
          existingConsumed: true,
          existingKind: "tv",
        },
      },
    });
    expect(body).toContain(
      'Memory like a goldfish? You already consumed this and recommended it: <a href="/me/recommended#abc">see it</a>.',
    );
  });
});
