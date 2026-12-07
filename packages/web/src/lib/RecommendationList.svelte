<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Recommendation } from "#lib/server/recommendations.ts";
  import type { Availability, WatchOption } from "#lib/server/watch/availability.ts";

  let {
    items,
    availability,
    actions,
  }: {
    items: Recommendation[];
    /** Where each show streams, by TMDB id. */
    availability?: Promise<Record<number, Availability | null>>;
    actions?: Snippet<[Recommendation]>;
  } = $props();
</script>

{#snippet services(options: WatchOption[])}
  {#each options as option, index (option.serviceId)}
    {#if index > 0},{/if}
    {#if option.link}
      <a href={option.link} rel="noreferrer">{option.name}</a>
    {:else}
      {option.name}
    {/if}
  {/each}
{/snippet}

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
        {#if availability && item.tmdbId !== null}
          {@const tmdbId = item.tmdbId}
          <br />
          {#await availability}
            Where to watch: loading…
          {:then byShow}
            {@const where = byShow[tmdbId]}
            {#if !where}
              Where to watch: unknown
            {:else if where.free.length === 0 && where.subscription.length === 0}
              Not streaming in Australia
            {:else}
              {#if where.free.length > 0}Free: {@render services(where.free)}<br />{/if}
              {#if where.subscription.length > 0}
                Subscription: {@render services(where.subscription)}<br />
              {/if}
            {/if}
            {#if where?.tmdbLink}<br /><a href={where.tmdbLink}>Where to watch</a>{/if}
          {:catch}
            Where to watch: unavailable
          {/await}
        {/if}
        {@render actions?.(item)}
      </li>
    {/each}
  </ul>
{/if}

{#if availability && items.length > 0}
  <p>
    Where-to-watch data provided by <a href="https://www.justwatch.com/au">JustWatch</a> and by
    <a href="https://www.movieofthenight.com/about/api"
      >Streaming Availability API by Movie of the Night</a
    >.
  </p>
{/if}
