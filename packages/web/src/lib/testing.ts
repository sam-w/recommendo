import type { ContentKind } from "./content";
import type { Rating } from "./rating";

/** A list item with only the fields views read, named by `id`. */
export type TestItem = {
  id: string;
  kind: ContentKind;
  tmdbId: number | null;
  releaseDate: string | null;
  rating: Rating | null;
};

export const item = (
  id: string,
  tmdbId: number | null,
  releaseDate: string | null = null,
  kind: ContentKind = "tv",
  rating: Rating | null = null,
): TestItem => ({ id, kind, tmdbId, releaseDate, rating });

export const ids = (items: TestItem[]) => items.map((i) => i.id);

/** A way to watch on a service, with no deep link. */
export const option = (serviceId: string, name: string, logoUrl: string | null = null) => ({
  serviceId,
  name,
  link: null,
  logoUrl,
});
