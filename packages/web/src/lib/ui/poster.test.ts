import { describe, expect, it } from "vitest";
import { posterSrcset } from "./poster.ts";

describe("posterSrcset", () => {
  it("offers each poster width TMDB serves", () => {
    expect(posterSrcset("https://image.tmdb.org/t/p/w342/abc.jpg")).toBe(
      "https://image.tmdb.org/t/p/w92/abc.jpg 92w, " +
        "https://image.tmdb.org/t/p/w154/abc.jpg 154w, " +
        "https://image.tmdb.org/t/p/w185/abc.jpg 185w, " +
        "https://image.tmdb.org/t/p/w342/abc.jpg 342w, " +
        "https://image.tmdb.org/t/p/w500/abc.jpg 500w",
    );
  });

  it("leaves other images alone", () => {
    expect(posterSrcset("https://occ.a.nflxso.net/dnm/api/v6/abc.jpg")).toBeUndefined();
  });
});
