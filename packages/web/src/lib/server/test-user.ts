import type { DataContext } from "./context";
import { profile, user } from "./db/schema";

// Stands in for the signed-in user until sign-in exists.
const TEST_USER = { id: "test-user", name: "Test", email: "test@example.com", handle: "test" };

/** The @test user, created on first use. */
export async function testUser(ctx: DataContext): Promise<{ id: string; handle: string }> {
  const { id, name, email, handle } = TEST_USER;
  const at = ctx.now();
  await ctx.db
    .insert(user)
    .values({ id, name, email, createdAt: at, updatedAt: at })
    .onConflictDoNothing();
  await ctx.db.insert(profile).values({ userId: id, handle, createdAt: at }).onConflictDoNothing();
  return { id, handle };
}
