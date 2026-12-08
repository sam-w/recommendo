<!--
  @component
  Why a recommendation wasn't saved, in the form's words.
-->
<script lang="ts">
  import type { FieldError, FieldErrors, SaveResult } from "#lib/server/recommendations.ts";
  import { Notice } from "#lib/ui/index.ts";

  let { failed }: { failed: Extract<SaveResult, { ok: false }> } = $props();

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
    Already on your list: <a href="#{failed.existingId}">see it below</a>.
  {:else if failed.reason === "invalid"}
    Not saved: {explain(failed.errors)}.
  {:else}
    Not saved: it's no longer on your list.
  {/if}
</Notice>
