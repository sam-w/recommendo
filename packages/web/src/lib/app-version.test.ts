import { describe, expect, it } from "vitest";
import { describeVersion, describeWorkerStatus } from "./app-version";

/** Date formats can use narrow no-break spaces, depending on the ICU data. */
const plain = (text: string) => text.replace(/\s/g, " ");

describe("describeVersion", () => {
  it("shows the commit and when it was built, in Sydney time", () => {
    // 04:51 UTC is 15:51 in Sydney, on daylight time (UTC+11) in December.
    expect(plain(describeVersion("a1b2c3d@2026-12-19T04:51:16.000Z"))).toBe(
      "a1b2c3d · 19 Dec, 3:51 pm",
    );
  });

  it("returns any other name as it is", () => {
    expect(describeVersion("1766119876000")).toBe("1766119876000");
    expect(describeVersion("a1b2c3d@not a date")).toBe("a1b2c3d@not a date");
    expect(describeVersion("@2026-12-19T04:51:16.000Z")).toBe("@2026-12-19T04:51:16.000Z");
  });
});

describe("describeWorkerStatus", () => {
  const answered = { status: "answered", name: "a1b2c3d@2026-12-19T04:51:16.000Z" } as const;

  it("shows the active worker's build", () => {
    expect(plain(describeWorkerStatus({ active: answered, newer: null }))).toBe(
      "a1b2c3d · 19 Dec, 3:51 pm",
    );
  });

  it("says when there's no worker, or it doesn't answer", () => {
    expect(describeWorkerStatus({ active: { status: "none" }, newer: null })).toBe("none");
    expect(describeWorkerStatus({ active: { status: "silent" }, newer: null })).toBe("no answer");
  });

  it("adds a newer build installing or waiting", () => {
    expect(plain(describeWorkerStatus({ active: answered, newer: "waiting" }))).toBe(
      "a1b2c3d · 19 Dec, 3:51 pm · new build waiting",
    );
    expect(describeWorkerStatus({ active: { status: "silent" }, newer: "waiting" })).toBe(
      "no answer · new build waiting",
    );
    expect(describeWorkerStatus({ active: { status: "none" }, newer: "installing" })).toBe(
      "none · new build installing",
    );
  });
});
