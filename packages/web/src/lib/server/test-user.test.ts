import { describe, expect, it } from "vitest";
import { createRecommendation, getPublicList } from "./recommendations";
import { createTestContext } from "./testing";
import { testUser } from "./test-user";

describe("testUser", () => {
  it("creates the @test user with an empty public list", async () => {
    const ctx = await createTestContext();

    expect(await testUser(ctx)).toEqual({ id: "test-user", handle: "test" });
    expect(await getPublicList(ctx, "@test")).toEqual({
      handle: "test",
      name: "Test",
      image: null,
      items: [],
    });
  });

  it("keeps the existing user and list on later calls", async () => {
    const ctx = await createTestContext();
    await testUser(ctx);
    await createRecommendation(ctx, "test-user", { title: "Silo" });

    expect(await testUser(ctx)).toEqual({ id: "test-user", handle: "test" });
    expect((await getPublicList(ctx, "test"))?.items.map((item) => item.title)).toEqual(["Silo"]);
  });
});
