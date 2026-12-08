<!--
  @component
  Why a recommendation wasn't saved, in the form's words.
-->
<script lang="ts">
  import { myListPath } from "#lib/list-view.ts";
  import type { FieldError, FieldErrors, SaveResult } from "#lib/server/recommendations.ts";
  import { Notice } from "#lib/ui/index.ts";

  let {
    failed,
    showingRecommended = false,
    addingConsumed = showingRecommended,
  }: {
    failed: Extract<SaveResult, { ok: false }>;
    /** Whether this page shows Recommended rather than To consume. */
    showingRecommended?: boolean;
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
    tmdbId: "the TMDB id",
    firstAirDate: "the first air date",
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
    {@const here = failed.existingConsumed === showingRecommended}
    {@const href = `${here ? "" : myListPath(failed.existingConsumed)}#${failed.existingId}`}
    {#if failed.existingConsumed && !addingConsumed}
      Memory like a goldfish? You already consumed this and recommended it: <a {href}>see it</a>.
    {:else}
      Already on your {failed.existingConsumed ? "Recommended" : "To consume"} list:
      <a {href}>see it{here ? " below" : ""}</a>.
    {/if}
  {:else if failed.reason === "invalid"}
    Not saved: {explain(failed.errors)}.
  {:else}
    Not saved: it's no longer on your list.
  {/if}
</Notice>
