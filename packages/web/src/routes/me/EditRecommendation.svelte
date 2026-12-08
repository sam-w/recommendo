<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import { listHref } from "#lib/list-view.ts";
  import type { Recommendation, SaveResult } from "#lib/server/recommendations.ts";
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
    failed?: Extract<SaveResult, { ok: false }>;
  } = $props();

  // The starting text. Held here rather than in DescriptionInput so typing while the choices load
  // survives the swap below.
  let description = $state(untrack(() => item.description ?? ""));
  const saved: Choice[] = $derived(
    item.description ? [{ label: "Saved", text: item.description }] : [],
  );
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
    <DescriptionInput bind:value={description} choices={saved}>
      <Loading>Fetching descriptions from the link and TMDB…</Loading>
    </DescriptionInput>
  {:then lookup}
    <DescriptionInput
      bind:value={description}
      choices={[...saved, ...(lookup.ok ? lookup.choices.map(sourceChoice) : [])]}
    >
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
