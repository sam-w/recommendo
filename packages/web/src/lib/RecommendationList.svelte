<script lang="ts">
  import type { Snippet } from "svelte";
  import { page } from "$app/state";
  import {
    GROUPINGS,
    SORTS,
    groupItems,
    parseView,
    sortItems,
    viewHref,
    type ItemGroup,
    type ShowData,
  } from "#lib/list-view.ts";
  import type { Recommendation } from "#lib/server/recommendations.ts";
  import type { ShowDetails } from "#lib/server/shows/details.ts";
  import type { Availability, WatchOption } from "#lib/server/watch/availability.ts";

  let {
    items,
    availability,
    details,
    actions,
  }: {
    items: Recommendation[];
    /** Where each show streams, by TMDB id. */
    availability?: Promise<Record<number, Availability | null>>;
    /** Each show's genres and status, by TMDB id. */
    details?: Promise<Record<number, ShowDetails | null>>;
    actions?: Snippet<[Recommendation]>;
  } = $props();

  const view = $derived(parseView(page.url.searchParams));
  const sorted = $derived(sortItems(items, view.sort));
  const showData: Promise<ShowData> = $derived(
    Promise.all([availability ?? {}, details ?? {}]).then(([byShow, detailsByShow]) => ({
      availability: byShow,
      details: detailsByShow,
    })),
  );

  /** The group each item first appears in, which carries its `id` for links to it. */
  function firstGroups(groups: ItemGroup<Recommendation>[]): Map<string, string> {
    const first = new Map<string, string>();
    for (const group of groups) {
      for (const item of group.items) if (!first.has(item.id)) first.set(item.id, group.key);
    }
    return first;
  }
</script>

{#snippet choices<T extends string>(
  label: string,
  options: { value: T; label: string }[],
  current: T,
  href: (value: T) => string,
)}
  <p>
    {label}:
    {#each options as option, index (option.value)}
      {#if index > 0}·{/if}
      {#if option.value === current}
        <strong aria-current="true">{option.label}</strong>
      {:else}
        <a href={href(option.value)}>{option.label}</a>
      {/if}
    {/each}
  </p>
{/snippet}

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

{#snippet entry(item: Recommendation, anchor: boolean)}
  <li id={anchor ? item.id : undefined}>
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
{/snippet}

{#snippet ungrouped()}
  <ul>
    {#each sorted as item (item.id)}
      {@render entry(item, true)}
    {/each}
  </ul>
{/snippet}

{#if items.length === 0}
  <p>No recommendations yet.</p>
{:else}
  {@render choices("Sort", SORTS, view.sort, (sort) => viewHref(page.url, { sort }))}
  {@render choices("Group", GROUPINGS, view.group, (group) => viewHref(page.url, { group }))}

  {#if view.group === "none"}
    {@render ungrouped()}
  {:else}
    {@const grouping = view.group}
    {#await showData}
      <p>Grouping…</p>
      {@render ungrouped()}
    {:then data}
      {@const groups = groupItems(sorted, grouping, data)}
      {@const first = firstGroups(groups)}
      {#each groups as group (group.key)}
        <h3>{group.label} ({group.items.length})</h3>
        <ul>
          {#each group.items as item (item.id)}
            {@render entry(item, first.get(item.id) === group.key)}
          {/each}
        </ul>
      {/each}
    {:catch}
      <p>Could not group the list.</p>
      {@render ungrouped()}
    {/await}
  {/if}
{/if}

{#if availability && items.length > 0}
  <p>
    Where-to-watch data provided by <a href="https://www.justwatch.com/au">JustWatch</a> and by
    <a href="https://www.movieofthenight.com/about/api"
      >Streaming Availability API by Movie of the Night</a
    >.
  </p>
{/if}
