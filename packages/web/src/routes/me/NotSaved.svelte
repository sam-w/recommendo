<!--
  @component
  Why a recommendation wasn't saved, in the form's words.
-->
<script lang="ts">
  import { DEFAULT_KIND, type ContentKind } from "#lib/content.ts";
  import { listHref, myListPath } from "#lib/list-view.ts";
  import { GOD_TIER_LIMIT } from "#lib/rating.ts";
  import type { FieldError, FieldErrors } from "#lib/server/recommendation-input.ts";
  import type { SaveFailure } from "#lib/server/recommendations.ts";
  import { Notice } from "#lib/ui/index.ts";

  let {
    failed,
    showingRecommended = false,
    showingKind = DEFAULT_KIND,
    addingConsumed = showingRecommended,
  }: {
    failed: SaveFailure;
    /** Whether this page shows Recommended rather than To consume. */
    showingRecommended?: boolean;
    /** The kind this page shows. */
    showingKind?: ContentKind;
    /** Whether the save was for Recommended. */
    addingConsumed?: boolean;
  } = $props();

  // In the order the form shows them.
  const FIELDS = {
    title: "the title",
    url: "the link",
    description: "the description",
    note: "the note",
    imageUrl: "the poster",
    kind: "whether it's TV or a movie",
    tmdbId: "the TMDB id",
    releaseDate: "the release date",
    rating: "the rating",
  } satisfies Record<keyof FieldErrors, string>;

  const PROBLEMS = {
    required: "is missing",
    too_long: "is too long",
    invalid: "isn't valid",
  } satisfies Record<FieldError, string>;

  function explain(errors: FieldErrors): string {
    return (Object.keys(FIELDS) as (keyof FieldErrors)[])
      .flatMap((field) => {
        const error = errors[field];
        return error ? [`${FIELDS[field]} ${PROBLEMS[error]}`] : [];
      })
      .join("; ");
  }
</script>

<Notice tone="error">
  {#if failed.reason === "duplicate"}
    {@const here =
      failed.existingConsumed === showingRecommended && failed.existingKind === showingKind}
    {@const list = { pathname: myListPath(failed.existingConsumed), search: "" }}
    {@const href = `${here ? "" : listHref(list, { kind: failed.existingKind })}#${failed.existingId}`}
    {#if failed.existingConsumed && !addingConsumed}
      Memory like a goldfish? You already consumed this and recommended it: <a {href}>see it</a>.
    {:else}
      Already on your {failed.existingConsumed ? "Recommended" : "To consume"} list:
      <a {href}>see it{here ? " below" : ""}</a>.
    {/if}
  {:else if failed.reason === "god_tier_full"}
    Not saved: you already have {GOD_TIER_LIMIT} God-tier
    {failed.kind === "movie" ? "movies" : "TV shows"}. Pick one to drop to Close to Perfection.
  {:else if failed.reason === "invalid"}
    Not saved: {explain(failed.errors)}.
  {:else}
    Not saved: it's no longer on your list.
  {/if}
</Notice>
