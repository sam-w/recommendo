import { describe, expect, it } from "vitest";
import { cardThemeCookie, parseCardTheme } from "./card-theme.ts";

describe("parseCardTheme", () => {
  it("reads a saved light or dark theme", () => {
    expect(parseCardTheme("light")).toBe("light");
    expect(parseCardTheme("dark")).toBe("dark");
  });

  it("follows the system when there is no cookie or it holds anything else", () => {
    expect(parseCardTheme(undefined)).toBe("system");
    expect(parseCardTheme("sepia")).toBe("system");
  });
});

describe("cardThemeCookie", () => {
  it("saves light or dark for a year", () => {
    expect(cardThemeCookie("dark")).toBe("card-theme=dark; max-age=31536000; path=/; samesite=lax");
  });

  it("clears the cookie to follow the system", () => {
    expect(cardThemeCookie("system")).toBe("card-theme=; max-age=0; path=/; samesite=lax");
  });
});
