import { describe, expect, it } from "vitest";
import { fortuneFor } from "./fortune";

describe("fortuneFor", () => {
  it("gives a handle the same fortune every time", () => {
    expect(fortuneFor("ada")).toEqual(fortuneFor("ada"));
  });

  it("gives different handles different fortunes", () => {
    expect(fortuneFor("ada")).toEqual({ before: "Cross this palm and receive ", after: "." });
    expect(fortuneFor("bob")).toEqual({
      before: "A stranger will press ",
      after: " upon you. Accept it.",
    });
  });
});
