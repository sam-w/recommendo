<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import { listHref } from "#lib/list-view.ts";
  import type { Recommendation, SaveFailure } from "#lib/server/recommendations.ts";
  import type { TmdbDescriptionLookup } from "#lib/server/tmdb/lookup.ts";
  import { keepScroll } from "#lib/forms.ts";
  import { Button, Field, Notice, Textarea } from "#lib/ui/index.ts";
  import DescriptionInput from "./DescriptionInput.svelte";
  import NotSaved from "./NotSaved.svelte";

  let { item, failed }: { item: Recommendation; failed?: SaveFailure } = $props();

  let description = $state(untrack(() => item.description ?? ""));
  let copying = $state(false);
  let copyProblem: string | null = $state(null);

  /** Fetches TMDB's description now rather than with the page, as most edits never need it. */
  async function copyTmdb() {
    if (item.tmdbId === null) return;
    copying = true;
    copyProblem = null;
    try {
      const response = await fetch(`/me/tmdb-description?kind=${item.kind}&tmdbId=${item.tmdbId}`);
      const lookup: TmdbDescriptionLookup | { ok: false; error: string } = await response.json();
      if (!lookup.ok) copyProblem = `Could not reach TMDB: ${lookup.error}`;
      else if (lookup.text === null) copyProblem = "TMDB has no description for this title.";
      else description = lookup.text;
    } catch {
      copyProblem = "Could not reach TMDB.";
    } finally {
      copying = false;
    }
  }
</script>

<!-- The page's query goes along with the form, so saving keeps the list's sort and grouping. -->
<form
  method="POST"
  action="?/update&{page.url.searchParams}"
  use:enhance={keepScroll}
  class="flex w-full flex-col gap-4"
>
  <input type="hidden" name="id" value={item.id} />
  <DescriptionInput bind:value={description}>
    {#snippet actions()}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={item.tmdbId === null || copying}
        onclick={copyTmdb}
      >
        Copy TMDB
      </Button>
    {/snippet}
  </DescriptionInput>
  {#if copyProblem}<Notice tone="error">{copyProblem}</Notice>{/if}

  <Field label="Note">
    <Textarea name="note" rows={3} value={item.note ?? ""} />
  </Field>

  {#if failed}<NotSaved {failed} />{/if}
  <div class="flex gap-2">
    <Button size="sm">Save</Button>
    <Button
      href="{listHref(page.url, { edit: null })}#{item.id}"
      size="sm"
      variant="ghost"
      data-sveltekit-reset={false}
    >
      Cancel
    </Button>
  </div>
</form>
