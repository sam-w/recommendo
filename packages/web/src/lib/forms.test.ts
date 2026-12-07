import type { ActionResult } from "$app/forms";
import { beforeEach, describe, expect, it, vi } from "vitest";

const goto = vi.fn<(url: string, options: object) => Promise<void>>();
vi.mock("$app/navigation", () => ({ goto }));

const { keepScroll } = await import("./forms.ts");

/** The part of `use:enhance`'s callback that `keepScroll` reads. */
type Callback = (options: { result: ActionResult; update: () => Promise<void> }) => Promise<void>;

function submitted(result: ActionResult) {
  const update = vi.fn<() => Promise<void>>();
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only result and update are read
  const callback = keepScroll({} as Parameters<typeof keepScroll>[0]) as Callback;
  return { update, done: callback({ result, update }) };
}

describe("keepScroll", () => {
  beforeEach(() => goto.mockReset());

  it("follows a redirect without scrolling", async () => {
    const { update, done } = submitted({ type: "redirect", status: 303, location: "/me#abc" });
    await done;
    expect(goto).toHaveBeenCalledWith("/me#abc", { refreshAll: true, reset: false });
    expect(update).not.toHaveBeenCalled();
  });

  it("leaves other results to the default handling", async () => {
    const { update, done } = submitted({ type: "success", status: 200, location: "/me" });
    await done;
    expect(update).toHaveBeenCalled();
    expect(goto).not.toHaveBeenCalled();
  });
});
