<script lang="ts">
  import { enhance } from "$app/forms";
  import type { SaveResult } from "#lib/server/recommendations.ts";
  import type { ShowLookup } from "#lib/server/tmdb/lookup.ts";

  let { lookup }: { lookup: Extract<ShowLookup, { ok: true }> } = $props();

  let chosen = $state(0);
  let failed = $state<Extract<SaveResult, { ok: false }>>();
  const choice = $derived(lookup.choices[chosen]);
</script>

{#if lookup.choices.length === 0}
  <p>No matching show found.</p>
{:else}
  {#if lookup.choices.length > 1}
    <fieldset>
      <legend>Which show?</legend>
      {#each lookup.choices as { tmdb, details }, index (index)}
        <label>
          <input type="radio" bind:group={chosen} value={index} />
          {tmdb?.name ?? details.title}
          ({tmdb?.firstAirDate?.slice(0, 4) ?? "?"})
        </label>
        <br />
      {/each}
    </fieldset>
  {/if}

  {#if choice}
    {@const show = choice.details}
    {#key choice}
      <form
        method="POST"
        action="?/add"
        use:enhance={() =>
          async ({ result, update }) => {
            // Keep the form and its edits on failure so the user can fix them.
            if (result.type === "failure") failed = result.data?.addFailed as typeof failed;
            else await update();
          }}
      >
        <p>Check the details, then add the show.</p>
        {#if show.imageUrl}
          <img src={show.imageUrl} alt="" width="92" referrerpolicy="no-referrer" /><br />
        {/if}
        <label>Title <input name="title" size="60" value={show.title} /></label><br />
        <label>Link <input name="url" size="60" value={lookup.url ?? ""} /></label><br />
        First aired: {show.firstAirDate ?? "unknown"}<br />
        TMDB:
        {#if show.tmdbUrl}<a href={show.tmdbUrl}>{show.tmdbId}</a>{:else}no match{/if}

        <fieldset>
          <legend>Description</legend>
          {#each show.overviewChoices as { from, text }, index (index)}
            <label>
              <input type="radio" name="description" value={text} checked={index === 0} />
              From {from === "page" ? "the linked page" : "TMDB"}: {text}
            </label>
            <br />
          {/each}
          <label>
            <input
              type="radio"
              name="description"
              value=""
              checked={show.overviewChoices.length === 0}
            />
            None
          </label>
        </fieldset>

        <label>Note <textarea name="note" rows="3" cols="60"></textarea></label><br />

        <input type="hidden" name="imageUrl" value={show.imageUrl ?? ""} />
        <input type="hidden" name="tmdbId" value={show.tmdbId ?? ""} />
        <input type="hidden" name="firstAirDate" value={show.firstAirDate ?? ""} />

        {#if failed?.reason === "duplicate"}
          <p>Already on your list: <a href="#{failed.existingId}">see it below</a>.</p>
        {:else if failed?.reason === "invalid"}
          <p>Not saved: {JSON.stringify(failed.errors)}</p>
        {:else if failed}
          <p>Not saved: {failed.reason}</p>
        {/if}
        <button>Add to my list</button>
      </form>
    {/key}
  {/if}
{/if}
