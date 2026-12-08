import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Loading from "./Loading.svelte";

const children = createRawSnippet(() => ({ render: () => "<span>Loading</span>" }));

describe("Loading", () => {
  it("shows at once without a delay", () => {
    expect(render(Loading, { props: { children } }).body).toContain("<svg");
  });

  it("shows nothing at first with a delay", () => {
    expect(render(Loading, { props: { delay: 300, children } }).body).not.toContain("<svg");
  });
});
