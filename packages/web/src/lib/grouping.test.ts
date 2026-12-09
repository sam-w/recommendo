import { describe, expect, it } from "vitest";
import { assignToLargest, genreCandidates, type Candidate, type Group } from "./grouping";

const candidate = (label: string, key = label.toLowerCase(), icon?: string | null): Candidate => ({
  key,
  label,
  icon,
});

const netflix = candidate("Netflix");
const stan = candidate("Stan");
const binge = candidate("Binge");

const entry = (item: string, ...candidates: Candidate[]) => ({ item, candidates });

const summary = (groups: Group<string>[]) =>
  groups.map((group) => `${group.label}: ${group.items.join(", ")}`);

describe("genreCandidates", () => {
  it("drops basic genres when the show has others", () => {
    expect(genreCandidates(["Drama", "Sci-Fi & Fantasy"])).toEqual(["Sci-Fi & Fantasy"]);
    expect(genreCandidates(["Animation", "Reality", "Mystery"])).toEqual(["Mystery"]);
  });

  it("drops movies' basic genres too", () => {
    expect(genreCandidates(["Action", "Adventure", "Thriller"])).toEqual(["Thriller"]);
  });

  it("keeps a basic genre that is the only one", () => {
    expect(genreCandidates(["Drama"])).toEqual(["Drama"]);
    expect(genreCandidates(["Action & Adventure"])).toEqual(["Action & Adventure"]);
    expect(genreCandidates(["Reality"])).toEqual(["Reality"]);
  });

  it("keeps every genre when they are all basic", () => {
    expect(genreCandidates(["Drama", "Reality"])).toEqual(["Drama", "Reality"]);
  });

  it("treats Comedy as basic", () => {
    expect(genreCandidates(["Comedy", "Crime"])).toEqual(["Crime"]);
    expect(genreCandidates(["Comedy"])).toEqual(["Comedy"]);
  });

  it("keeps every genre, in the given order, when none are basic", () => {
    expect(genreCandidates(["Mystery", "Crime"])).toEqual(["Mystery", "Crime"]);
  });

  it("returns no genres for none", () => {
    expect(genreCandidates([])).toEqual([]);
  });
});

describe("assignToLargest", () => {
  it("puts an entry with one candidate in that group", () => {
    expect(summary(assignToLargest([entry("silo", netflix)]))).toEqual(["Netflix: silo"]);
  });

  it("puts an entry in the candidate group more entries share", () => {
    const entries = [entry("a", netflix, stan), entry("b", stan), entry("c", stan)];

    expect(summary(assignToLargest(entries))).toEqual(["Stan: a, b, c"]);
  });

  it("breaks ties by label, not by key or candidate order", () => {
    const entries = [entry("a", candidate("Stan", "k1"), candidate("Binge", "k2"))];

    expect(summary(assignToLargest(entries))).toEqual(["Binge: a"]);
  });

  it("counts every entry's candidates, including entries that end up in another group", () => {
    // Binge: x, p, q (3). Stan: x, r (2). Netflix: p, q, s, t (4).
    const entries = [
      entry("x", binge, stan),
      entry("p", binge, netflix),
      entry("q", binge, netflix),
      entry("r", stan),
      entry("s", netflix),
      entry("t", netflix),
    ];

    expect(summary(assignToLargest(entries))).toEqual([
      "Binge: x",
      "Netflix: p, q, s, t",
      "Stan: r",
    ]);
  });

  it("puts each entry in exactly one group", () => {
    const entries = [
      entry("a", binge, stan, netflix),
      entry("b", stan, netflix),
      entry("c", netflix),
      entry("d", binge),
      entry("e", stan, binge),
    ];

    const items = assignToLargest(entries).flatMap((group) => group.items);

    expect(items.toSorted()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("keeps the given order of items within a group, and orders groups as first met", () => {
    const entries = [entry("a", stan), entry("b", netflix), entry("c", stan)];

    expect(summary(assignToLargest(entries))).toEqual(["Stan: a, c", "Netflix: b"]);
  });

  it("gives a group its candidate's icon, or null without one", () => {
    const entries = [
      entry("a", candidate("Netflix", "netflix", "https://logos.example/netflix.png")),
      entry("b", candidate("Drama")),
    ];

    expect(assignToLargest(entries).map((group) => group.icon)).toEqual([
      "https://logos.example/netflix.png",
      null,
    ]);
  });

  it("leaves out entries without candidates", () => {
    expect(summary(assignToLargest([entry("a"), entry("b", stan)]))).toEqual(["Stan: b"]);
  });

  it("returns no groups for no entries", () => {
    expect(assignToLargest([])).toEqual([]);
  });
});
