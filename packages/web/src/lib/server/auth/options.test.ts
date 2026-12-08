import { beforeEach, describe, expect, it } from "vitest";
import { createTestAuth, createTestContext, type TestAuth } from "../testing";

let auth: TestAuth;

beforeEach(async () => {
  auth = createTestAuth((await createTestContext()).db);
});

describe("sessions against the migrated schema", () => {
  it("returns the signed-in user for a session cookie", async () => {
    const test = (await auth.$context).test;
    const user = await test.saveUser(test.createUser({ email: "ada@example.com", name: "Ada" }));
    const headers = await test.getAuthHeaders({ userId: user.id });

    const session = await auth.api.getSession({ headers });

    expect(session?.user).toMatchObject({ id: user.id, email: "ada@example.com", name: "Ada" });
  });

  it("reads a recent session from its cookie rather than the database", async () => {
    const context = await auth.$context;
    const user = await context.test.saveUser(context.test.createUser({ email: "ada@example.com" }));
    const headers = await context.test.getAuthHeaders({ userId: user.id });
    const first = await auth.api.getSession({ headers, returnHeaders: true });
    const cached = first.headers.getSetCookie().map((cookie) => cookie.split(";")[0]);
    const withCache = new Headers({ cookie: [headers.get("cookie"), ...cached].join("; ") });

    await context.internalAdapter.deleteUserSessions(user.id);

    expect((await auth.api.getSession({ headers: withCache }))?.user.id).toBe(user.id);
  });

  it("returns no session without a cookie", async () => {
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
  });

  it("ends the session on sign-out", async () => {
    const test = (await auth.$context).test;
    const user = await test.saveUser(test.createUser({ email: "ada@example.com" }));
    const headers = await test.getAuthHeaders({ userId: user.id });

    await auth.api.signOut({ headers });

    expect(await auth.api.getSession({ headers })).toBeNull();
  });
});

describe("Google sign-in", () => {
  it("redirects to Google with our client id and callback", async () => {
    const { url } = await auth.api.signInSocial({
      body: { provider: "google", callbackURL: "/me", newUserCallbackURL: "/welcome" },
    });

    const google = new URL(url ?? "");
    expect(google.origin).toBe("https://accounts.google.com");
    expect(google.searchParams.get("client_id")).toBe("google-client-id");
    expect(google.searchParams.get("redirect_uri")).toBe(
      "http://localhost:5173/api/auth/callback/google",
    );
    expect(google.searchParams.get("prompt")).toBe("select_account");
  });
});
