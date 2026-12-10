<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import { listHref } from "#lib/list-view.ts";
  import type { Recommendation, SaveFailure } from "#lib/server/recommendations.ts";
  import type { DescriptionLookup } from "#lib/server/tmdb/lookup.ts";
  import { keepScroll } from "#lib/forms.ts";
  import { Button, Field, Loading, Notice, Textarea } from "#lib/ui/index.ts";
  import DescriptionInput, { sourceChoice, type Choice } from "./DescriptionInput.svelte";
  import NotSaved from "./NotSaved.svelte";

  let {
    item,
    descriptions,
    failed,
  }: {
    item: Recommendation;
    descriptions: Promise<DescriptionLookup | { ok: false; error: "tmdb_not_configured" }>;
    failed?: SaveFailure;
  } = $props();

  // The starting text. Held here rather than in DescriptionInput so typing while the choices load
  // survives the swap below.
  let description = $state(untrack(() => item.description ?? ""));

  // A source's text is only worth offering when it differs from what is already saved.
  function newChoices(lookup: Awaited<typeof descriptions>): Choice[] {
    if (!lookup.ok) return [];
    const savedText = item.description?.trim() ?? "";
    return lookup.choices.map(sourceChoice).filter((choice) => choice.text.trim() !== savedText);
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
  {#await descriptions}
    <DescriptionInput bind:value={description} choices={[]}>
      <Loading>Fetching descriptions from the link and TMDB…</Loading>
    </DescriptionInput>
  {:then lookup}
    <DescriptionInput bind:value={description} choices={newChoices(lookup)}>
      {#if !lookup.ok}<Notice tone="error">Could not fetch descriptions: {lookup.error}</Notice
        >{/if}
    </DescriptionInput>
  {/await}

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
