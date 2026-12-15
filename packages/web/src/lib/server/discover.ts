import { and, asc, eq, isNotNull, lte, sql } from "drizzle-orm";
import { GOD_TIER, type Rating } from "../rating";
import type { DataContext } from "./context";
import { profile, recommendation } from "./db/schema";

/** How many picks a person's card shows. */
export const PICK_LIMIT = 3;

export type Pick = { title: string; imageUrl: string | null; rating: Rating | null };

/** Someone with public lists, and what they'd press on a stranger. */
export type Discoverable = {
  handle: string;
  /** How much is on their Recommended list. */
  recommended: number;
  /**
   * Their God-tier content, most recently consumed first, up to `PICK_LIMIT`. Without any, their
   * single highest-rated content; empty when Recommended is.
   */
  picks: Pick[];
};

/** Everyone with a handle, alphabetically. Users without one have no public lists. */
export async function listDiscoverable(ctx: DataContext): Promise<Discoverable[]> {
  const ranked = ctx.db.$with("ranked").as(
    ctx.db
      .select({
        userId: recommendation.userId,
        title: recommendation.title,
        imageUrl: recommendation.imageUrl,
        rating: recommendation.rating,
        // God-tier first and unrated last, then the most recently consumed.
        rank: sql<number>`row_number() over (
          partition by ${recommendation.userId}
          order by ${recommendation.rating} is null, ${recommendation.rating},
            ${recommendation.consumedAt} desc, ${recommendation.id} desc
        )`.as("rank"),
        recommended: sql<number>`count(*) over (partition by ${recommendation.userId})`.as(
          "recommended",
        ),
      })
      .from(recommendation)
      .where(isNotNull(recommendation.consumedAt)),
  );

  const rows = await ctx.db
    .with(ranked)
    .select({
      handle: profile.handle,
      title: ranked.title,
      imageUrl: ranked.imageUrl,
      rating: ranked.rating,
      rank: ranked.rank,
      recommended: ranked.recommended,
    })
    .from(profile)
    .leftJoin(ranked, and(eq(ranked.userId, profile.userId), lte(ranked.rank, PICK_LIMIT)))
    .orderBy(asc(profile.handle), asc(ranked.rank));

  const people = new Map<string, Discoverable>();
  for (const row of rows) {
    let person = people.get(row.handle);
    if (!person) {
      person = { handle: row.handle, recommended: row.recommended ?? 0, picks: [] };
      people.set(row.handle, person);
    }
    if (row.title === null) continue;
    // The top-ranked title stands in when there's no God-tier content; otherwise only God-tier.
    if (row.rank === 1 || row.rating === GOD_TIER) {
      person.picks.push({ title: row.title, imageUrl: row.imageUrl, rating: row.rating });
    }
  }
  return [...people.values()];
}
