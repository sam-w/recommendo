import { isActionFailure } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { getProfile, setHandle } from "#lib/server/profiles.ts";
import {
  createTestContext,
  insertUser,
  partialEvent,
  redirectLocation,
  signedInLocals,
} from "#lib/server/testing.ts";
import { actions, load } from "./+page.server";

vi.mock("#lib/server/db/index.ts", () => ({ data: {} }));

beforeEach(async () => {
  Object.assign(data, await createTestContext());
  await insertUser(data, { id: "user-a", name: "Ada", email: "ada.l@example.com" });
});

type LoadEvent = Parameters<typeof load>[0];
type ActionEvent = Parameters<typeof actions.default>[0];

function runLoad(locals: App.Locals) {
  return load(partialEvent<LoadEvent>({ locals }));
}

function submit(locals: App.Locals, handle: string) {
  const body = new FormData();
  body.set("handle", handle);
  const request = new Request("http://localhost/welcome", { method: "POST", body });
  return actions.default(partialEvent<ActionEvent>({ locals, request }));
}

describe("load", () => {
  it("sends anonymous visitors to the landing page", async () => {
    expect(await redirectLocation(() => runLoad({}))).toBe("/");
  });

  it("suggests a handle from the email", async () => {
    expect(await runLoad(signedInLocals("user-a", "ada.l@example.com"))).toEqual({
      suggestion: "ada-l",
    });
  });

  it("sends users who already have a handle to their list", async () => {
    await setHandle(data, "user-a", "ada");

    expect(
      await redirectLocation(() => runLoad(signedInLocals("user-a", "ada.l@example.com"))),
    ).toBe("/me");
  });
});

describe("claiming a handle", () => {
  it("rejects anonymous requests without saving", async () => {
    expect(await redirectLocation(() => submit({}, "ada"))).toBe("/");
    expect(await getProfile(data, "user-a")).toBeUndefined();
  });

  it("saves the handle and goes to the list", async () => {
    const locals = signedInLocals("user-a", "ada.l@example.com");

    expect(await redirectLocation(() => submit(locals, "Ada"))).toBe("/me");
    expect((await getProfile(data, "user-a"))?.handle).toBe("ada");
  });

  it("returns the error and the typed value when the handle is taken", async () => {
    await insertUser(data, { id: "user-b", name: "Bo", email: "bo@example.com" });
    await setHandle(data, "user-b", "ada");

    const result = await submit(signedInLocals("user-a", "ada.l@example.com"), "ada");

    expect(isActionFailure(result)).toBe(true);
    expect(result).toMatchObject({ status: 400, data: { handle: "ada", error: "taken" } });
  });
});
