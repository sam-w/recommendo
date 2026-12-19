import { describe, expect, it } from "vitest";
import { partialEvent, redirectLocation } from "#lib/server/testing.ts";
import { GET } from "./+server";

function share(params: Record<string, string>) {
  const url = new URL(`http://localhost:5173/me/share?${new URLSearchParams(params)}`);
  return redirectLocation(() => GET(partialEvent<Parameters<typeof GET>[0]>({ url })));
}

describe("GET /me/share", () => {
  it("looks up a shared link", async () => {
    expect(
      await share({
        title: "Silo",
        url: "https://tv.apple.com/au/show/silo/umc.cmc.3yksgc857px0k0rqe5zd4jice",
      }),
    ).toBe(
      "/me?find=https%3A%2F%2Ftv.apple.com%2Fau%2Fshow%2Fsilo%2Fumc.cmc.3yksgc857px0k0rqe5zd4jice",
    );
  });

  it("looks up the link inside shared text", async () => {
    const text = 'Check out "Silo" on Netflix\nhttps://www.netflix.com/title/81337049';
    expect(await share({ title: "", text, url: "" })).toBe(
      "/me?find=https%3A%2F%2Fwww.netflix.com%2Ftitle%2F81337049",
    );
  });

  it("looks up shared text without a link", async () => {
    expect(await share({ title: "Some page", text: " Silo " })).toBe("/me?find=Silo");
  });

  it("looks up the title when nothing else was shared", async () => {
    expect(await share({ title: "Silo", text: "" })).toBe("/me?find=Silo");
  });

  it("opens the add form empty when nothing was shared", async () => {
    expect(await share({})).toBe("/me?find=");
  });
});
