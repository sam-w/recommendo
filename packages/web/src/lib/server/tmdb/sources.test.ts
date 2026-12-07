import { describe, expect, it } from "vitest";
import { primarySourceFor } from "./sources";

describe("primarySourceFor", () => {
  it.each([
    ["https://www.netflix.com/title/80057281", "netflix"],
    ["https://www.netflix.com/au/title/80057281", "netflix"],
    ["https://tv.apple.com/us/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx", "apple-tv"],
    ["https://www.primevideo.com/detail/0S1FYJ3LY9KTL9C7WFFAGA9F6F", "prime-video"],
    ["https://www.amazon.com/gp/video/detail/B07FKQ8X5M", "prime-video"],
    ["https://www.amazon.com.au/gp/video/detail/B07FKQ8X5M", "prime-video"],
    ["https://www.stan.com.au/watch/bump", "stan"],
    ["https://play.stan.com.au/programs/123", "stan"],
    ["https://iview.abc.net.au/show/bluey", "abc-iview"],
    ["https://www.hbomax.com/au/en/show/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a", "hbo-max"],
    ["https://play.max.com/show/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a", "hbo-max"],
  ])("%s → %s", (url, id) => {
    expect(primarySourceFor(new URL(url))?.id).toBe(id);
  });

  it.each([
    "https://www.justwatch.com/us/tv-show/severance",
    "https://www.amazon.com/dp/B07FKQ8X5M",
    "https://www.apple.com/apple-tv-plus/",
    "https://www.abc.net.au/news",
    "https://notnetflix.com/title/1",
    "https://netflix.com.evil.example/title/1",
  ])("%s is not a primary source", (url) => {
    expect(primarySourceFor(new URL(url))).toBeUndefined();
  });
});
