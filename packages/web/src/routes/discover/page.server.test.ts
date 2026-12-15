import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { setHandle } from "#lib/server/profiles.ts";
import { createTestContext, insertUser, partialEvent } from "#lib/server/testing.ts";
import { load } from "./+page.server";

vi.mock("#lib/server/db/index.ts", () => ({ data: {} }));

beforeEach(async () => {
  Object.assign(data, await createTestContext());
  await insertUser(data, { id: "user-a", name: "Ada", email: "ada@example.com" });
  await insertUser(data, { id: "user-b", name: "Bo", email: "bo@example.com" });
});

describe("load", () => {
  it("lists everyone with a handle to anonymous visitors", async () => {
    await setHandle(data, "user-a", "ada");
    await setHandle(data, "user-b", "bob");

    expect(await load(partialEvent<Parameters<typeof load>[0]>({ locals: {} }))).toEqual({
      people: [
        { handle: "ada", recommended: 0, picks: [] },
        { handle: "bob", recommended: 0, picks: [] },
      ],
    });
  });
});
