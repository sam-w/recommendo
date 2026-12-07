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
  import {
    Badge,
    Billboard,
    Card,
    GroupIcon,
    Loading,
    Marquee,
    Poster,
    Segmented,
  } from "#lib/ui/index.ts";

  let {
    items,
    availability,
    details,
    actions,
    title,
  }: {
    items: Recommendation[];
    /** Where each show streams, by TMDB id. */
    availability?: Promise<Record<number, Availability | null>>;
    /** Each show's genres and status, by TMDB id. */
    details?: Promise<Record<number, ShowDetails | null>>;
    actions?: Snippet<[Recommendation]>;
    /** The sign across the top of the billboard. */
    title?: Snippet;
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

{#snippet services(options: WatchOption[], tone: "free" | "subscription")}
  {#each options as option (option.serviceId)}
    <Badge {tone} href={option.link}>{option.name}</Badge>
  {/each}
{/snippet}

{#snippet whereToWatch(tmdbId: number, byShow: Record<number, Availability | null>)}
  {@const where = byShow[tmdbId]}
  {#if !where}
    <span class="opacity-70">Where to watch: unknown</span>
  {:else if where.free.length === 0 && where.subscription.length === 0}
    <span class="opacity-70">Not streaming in Australia</span>
  {:else}
    {#if where.free.length > 0}
      <span class="text-xs font-semibold tracking-wide uppercase opacity-70">Free</span>
      {@render services(where.free, "free")}
    {/if}
    {#if where.subscription.length > 0}
      <span class="text-xs font-semibold tracking-wide uppercase opacity-70">Subscription</span>
      {@render services(where.subscription, "subscription")}
    {/if}
  {/if}
  {#if where?.tmdbLink}<a href={where.tmdbLink}>Where to watch</a>{/if}
{/snippet}

{#snippet entry(item: Recommendation, anchor: boolean)}
  <li id={anchor ? item.id : undefined} class="scroll-mt-6">
    <Card>
      <div class="flex gap-4">
        <Poster src={item.imageUrl} width={80} />
        <div class="flex min-w-0 flex-1 flex-col gap-2.5">
          <h3 class="pr-4 font-display text-xl leading-snug">
            {item.title}
            {#if item.firstAirDate}
              <span class="font-serif text-sm font-normal opacity-60">
                {item.firstAirDate.slice(0, 4)}
              </span>
            {/if}
          </h3>
          {#if item.note}
            <blockquote class="border-l-2 border-(--card-accent) pl-3 text-sm italic">
              “{item.note}”
            </blockquote>
          {/if}
          {#if item.description}
            <p class="text-sm leading-relaxed opacity-85">{item.description}</p>
          {/if}
          {#if availability && item.tmdbId !== null}
            {@const tmdbId = item.tmdbId}
            <div class="flex flex-wrap items-center gap-1.5 text-sm">
              {#await availability}
                <Loading>Finding where to watch…</Loading>
              {:then byShow}
                {@render whereToWatch(tmdbId, byShow)}
              {:catch}
                <span class="opacity-70">Where to watch: unavailable</span>
              {/await}
            </div>
          {/if}
          <p class="flex flex-wrap gap-x-3 text-xs">
            {#if item.url}
              <a href={item.url} rel="noreferrer">{item.service ?? "Link"}</a>
            {/if}
            {#if item.tmdbId}<a href="https://www.themoviedb.org/tv/{item.tmdbId}">TMDB</a>{/if}
          </p>
          {#if actions}
            <div class="mt-1 flex flex-wrap items-start gap-2">{@render actions(item)}</div>
          {/if}
        </div>
      </div>
    </Card>
  </li>
{/snippet}

{#snippet cards(list: Recommendation[], anchorOf: (item: Recommendation) => boolean)}
  <ul class="flex flex-col gap-5">
    {#each list as item (item.id)}
      {@render entry(item, anchorOf(item))}
    {/each}
  </ul>
{/snippet}

<Billboard {title}>
  {#if items.length === 0}
    <p class="py-8 text-center font-display text-lg text-brass-200">No recommendations yet.</p>
  {:else}
    <div class="mb-6 flex flex-wrap justify-between gap-4">
      <Segmented
        label="Sort"
        options={SORTS.map((option) => ({
          label: option.label,
          href: viewHref(page.url, { sort: option.value }),
          current: option.value === view.sort,
        }))}
      />
      <Segmented
        label="Group"
        options={GROUPINGS.map((option) => ({
          label: option.label,
          href: viewHref(page.url, { group: option.value }),
          current: option.value === view.group,
        }))}
      />
    </div>

    {#if view.group === "none"}
      {@render cards(sorted, () => true)}
    {:else}
      {@const grouping = view.group}
      {#await showData}
        <p class="mb-4 text-brass-200"><Loading>Grouping…</Loading></p>
        {@render cards(sorted, () => true)}
      {:then data}
        {@const groups = groupItems(sorted, grouping, data)}
        {@const first = firstGroups(groups)}
        <div class="flex flex-col gap-10">
          {#each groups as group (group.key)}
            <section>
              <div class="mb-4">
                <Marquee level={3} size="sm">
                  <span class="inline-flex items-center gap-2.5 align-top">
                    {#if group.icon}<GroupIcon src={group.icon} class="-ml-3" />{/if}
                    {group.label} ({group.items.length})
                  </span>
                </Marquee>
              </div>
              {@render cards(group.items, (item) => first.get(item.id) === group.key)}
            </section>
          {/each}
        </div>
      {:catch}
        <p class="mb-4 text-brass-200">Could not group the list.</p>
        {@render cards(sorted, () => true)}
      {/await}
    {/if}
  {/if}

  {#if availability && items.length > 0}
    <p class="mt-8 text-center text-xs text-parchment-200/80">
      Where-to-watch data provided by <a href="https://www.justwatch.com/au">JustWatch</a> and by
      <a href="https://www.movieofthenight.com/about/api"
        >Streaming Availability API by Movie of the Night</a
      >.
    </p>
  {/if}
</Billboard>
