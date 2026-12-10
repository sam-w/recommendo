/**
 * How highly the user rates content they recommend, 1 being the best. Stored as these numbers, so
 * tiers can be renamed, or added, without touching the data.
 */
export const RATINGS = [1, 2, 3] as const;

export type Rating = (typeof RATINGS)[number];

export const GOD_TIER: Rating = 1;

/** Where a God-tier title goes when another takes its place. */
export const CLOSE_TO_PERFECTION: Rating = 2;

/** How many God-tier titles a user can have of each kind. */
export const GOD_TIER_LIMIT = 5;

export const RATING_NAMES = {
  1: "God-tier",
  2: "Close to Perfection",
  3: "Premium-quality Entertainment",
} as const satisfies Record<Rating, string>;

/** How many hearts each tier shows. */
export const RATING_HEARTS = { 1: 3, 2: 2, 3: 1 } as const satisfies Record<Rating, number>;

export function isRating(value: unknown): value is Rating {
  return RATINGS.some((rating) => rating === value);
}
