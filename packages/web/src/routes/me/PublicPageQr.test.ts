import { render } from "svelte/server";
import { describe, expect, it, vi } from "vitest";
import PublicPageQr from "./PublicPageQr.svelte";

vi.mock("$app/state", () => ({
  page: { url: new URL("https://recommend-o.vercel.app/me?sort=added"), state: {} },
}));
vi.mock("$app/navigation", () => ({ pushState: () => {}, replaceState: () => {} }));

describe("PublicPageQr", () => {
  it("links the QR code to the public page on this site", () => {
    const { body } = render(PublicPageQr, { props: { handle: "sam" } });

    expect(body).toContain('aria-label="QR code for https://recommend-o.vercel.app/@sam"');
    expect(body).toContain("recommend-o.vercel.app/@sam");
  });

  it("starts with the dialog closed", () => {
    const { body } = render(PublicPageQr, { props: { handle: "sam" } });
    const dialog = /<dialog\b[^>]*>/.exec(body)?.[0] ?? "";

    expect(dialog).not.toBe("");
    expect(dialog).not.toMatch(/\bopen\b/);
  });
});
