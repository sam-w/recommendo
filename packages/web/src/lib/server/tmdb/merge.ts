import type { ContentKind } from "../../content";
import type { UnfurlMetadata } from "../unfurl/unfurl";
import type { TmdbContent } from "./client";
import { titleFromPage } from "./resolve";
import type { PrimarySource } from "./sources";

type Origin = "page" | "tmdb";

/** A title's details combined from the linked page and the TMDB match the user chose. */
export type MergedContent = {
  title: string;
  overview: string | null;
  /** Every distinct description found, `overview` first, for the user to choose from. */
  overviewChoices: { from: Origin; text: string }[];
  imageUrl: string | null;
  releaseDate: string | null;
  /** TMDB's kind for the title, or null without a TMDB match. */
  kind: ContentKind | null;
  tmdbId: number | null;
  tmdbUrl: string | null;
  /** Where each of title, overview and image came from, or null if neither had it. */
  from: { title: Origin; overview: Origin | null; imageUrl: Origin | null };
};

/**
 * Prefers TMDB and fills gaps from the page, except that a primary source's page wins over TMDB.
 * Returns undefined if neither has a title.
 */
export function mergeContent(
  tmdb: TmdbContent | undefined,
  page: UnfurlMetadata | null,
  primarySource: PrimarySource | null,
): MergedContent | undefined {
  const preferPage = primarySource !== null;
  const title = pick(preferPage, titleFromPage(page?.title ?? null), tmdb?.name);
  if (!title) return undefined;
  const overview = pick(preferPage, page?.description, tmdb?.overview);
  const imageUrl = pick(preferPage, page?.imageUrl, tmdb?.posterUrl);

  return {
    title: title.value,
    overview: overview?.value ?? null,
    overviewChoices: choices(preferPage, page?.description, tmdb?.overview),
    imageUrl: imageUrl?.value ?? null,
    releaseDate: tmdb?.releaseDate ?? null,
    kind: tmdb?.kind ?? null,
    tmdbId: tmdb?.tmdbId ?? null,
    tmdbUrl: tmdb?.tmdbUrl ?? null,
    from: {
      title: title.origin,
      overview: overview?.origin ?? null,
      imageUrl: imageUrl?.origin ?? null,
    },
  };
}

function pick<T>(
  preferPage: boolean,
  fromPage: T | null | undefined,
  fromTmdb: T | null | undefined,
): { value: NonNullable<T>; origin: Origin } | undefined {
  const page = fromPage == null ? undefined : { value: fromPage, origin: "page" as const };
  const tmdb = fromTmdb == null ? undefined : { value: fromTmdb, origin: "tmdb" as const };
  return preferPage ? (page ?? tmdb) : (tmdb ?? page);
}

function choices(
  preferPage: boolean,
  fromPage: string | null | undefined,
  fromTmdb: string | null | undefined,
): { from: Origin; text: string }[] {
  const page = fromPage ? [{ from: "page" as const, text: fromPage }] : [];
  const tmdb = fromTmdb && fromTmdb !== fromPage ? [{ from: "tmdb" as const, text: fromTmdb }] : [];
  return preferPage ? [...page, ...tmdb] : [...tmdb, ...page];
}
