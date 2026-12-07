<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Recommendation } from "#lib/server/recommendations.ts";

  let { items, actions }: { items: Recommendation[]; actions?: Snippet<[Recommendation]> } =
    $props();
</script>

{#if items.length === 0}
  <p>No recommendations yet.</p>
{:else}
  <ul>
    {#each items as item (item.id)}
      <li id={item.id}>
        {#if item.imageUrl}
          <img src={item.imageUrl} alt="" width="92" loading="lazy" referrerpolicy="no-referrer" />
          <br />
        {/if}
        <strong>{item.title}</strong>
        {#if item.firstAirDate}({item.firstAirDate.slice(0, 4)}){/if}
        {#if item.service}<br />Service: {item.service}{/if}
        {#if item.url}<br />Link: <a href={item.url} rel="noreferrer">{item.url}</a>{/if}
        {#if item.description}<br />Description: {item.description}{/if}
        {#if item.note}<br />Note: {item.note}{/if}
        {#if item.tmdbId}
          <br />TMDB: <a href="https://www.themoviedb.org/tv/{item.tmdbId}">{item.tmdbId}</a>
        {/if}
        {@render actions?.(item)}
      </li>
    {/each}
  </ul>
{/if}
