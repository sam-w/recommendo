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

  it("links to the show already on the list", () => {
    const { body } = render(NotSaved, {
      props: { failed: { ok: false, reason: "duplicate", existingId: "abc" } },
    });
    expect(body).toContain('<a href="#abc">see it below</a>');
  });
});
