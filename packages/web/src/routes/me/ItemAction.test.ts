import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import ItemAction from "./ItemAction.svelte";

describe("ItemAction", () => {
  it("lays its button out as a flex item, so it lines up with button links beside it", () => {
    const { body } = render(ItemAction, {
      props: { action: "?/delete", id: "abc", variant: "danger", label: "Delete" },
    });
    const form = /<form\b[^>]*>/.exec(body)?.[0] ?? "";

    expect(form).toMatch(/class="[^"]*\bflex\b/);
  });

  it("sends the item and, when moving it, which list it moves to", () => {
    const { body } = render(ItemAction, {
      props: {
        action: "?/consumed",
        id: "abc",
        consumed: false,
        variant: "secondary",
        label: "Not consumed yet",
      },
    });

    expect(body).toContain('action="?/consumed"');
    expect(body).toContain('<input type="hidden" name="id" value="abc"/>');
    expect(body).toContain('<input type="hidden" name="consumed" value="false"/>');
    expect(body).toContain("Not consumed yet");
  });

  it("sends no list when deleting", () => {
    const { body } = render(ItemAction, {
      props: { action: "?/delete", id: "abc", variant: "danger", label: "Delete" },
    });

    expect(body).not.toContain('name="consumed"');
  });
});
