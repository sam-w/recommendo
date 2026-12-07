<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import type { Recommendation, SaveResult } from "#lib/server/recommendations.ts";
  import type { DescriptionLookup } from "#lib/server/tmdb/lookup.ts";
  import DescriptionInput, { sourceChoice, type Choice } from "./DescriptionInput.svelte";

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

<form method="POST" action="?/update" use:enhance>
  <input type="hidden" name="id" value={item.id} />
  {#await descriptions}
    <DescriptionInput bind:value={description} choices={saved}>
      <p>Fetching descriptions from the link and TMDB…</p>
    </DescriptionInput>
  {:then lookup}
    <DescriptionInput
      bind:value={description}
      choices={[...saved, ...(lookup.ok ? lookup.choices.map(sourceChoice) : [])]}
    >
      {#if !lookup.ok}<p>Could not fetch descriptions: {lookup.error}</p>{/if}
    </DescriptionInput>
  {/await}

  <label>Note <textarea name="note" rows="3" cols="60" value={item.note ?? ""}></textarea></label>
  <br />

  {#if failed?.reason === "invalid"}
    <p>Not saved: {JSON.stringify(failed.errors)}</p>
  {:else if failed}
    <p>Not saved: {failed.reason}</p>
  {/if}
  <button>Save</button>
  <a href="/me#{item.id}">Cancel</a>
</form>
