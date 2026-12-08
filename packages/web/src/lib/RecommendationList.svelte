<script lang="ts">
  import type { Snippet } from "svelte";
  import { page } from "$app/state";
  import {
    GROUPINGS,
    SORTS,
    groupItems,
    listHref,
    parseView,
    sortItems,
    type ItemGroup,
    type View,
  } from "#lib/list-view.ts";
  import type { Recommendation } from "#lib/server/recommendations.ts";
  import type { ShowDetails } from "#lib/server/shows/details.ts";
  import type { Availability, WatchOption } from "#lib/server/watch/availability.ts";
  import { Badge, Billboard, Card, Loading, Marquee, Poster, Segmented } from "#lib/ui/index.ts";

  let {
    items,
    availability,
    details,
    actions,
    title,
    nav,
    empty,
  }: {
    items: Recommendation[];
    /** Where each show streams, by TMDB id. */
    availability: Promise<Record<number, Availability | null>>;
    /** Each show's genres and status, by TMDB id. */
    details: Promise<Record<number, ShowDetails | null>>;
    actions?: Snippet<[Recommendation]>;
    /** The sign across the top of the billboard. */
    title?: Snippet;
    /** Links shown at the top of the board, e.g. to another list. */
    nav?: Snippet;
    /** Shown on the billboard when `items` is empty. */
    empty: string;
  } = $props();

  type Group = ItemGroup<Recommendation>;

  const view = $derived(parseView(page.url.searchParams));
  const sorted = $derived(sortItems(items, view.sort));
  // Every item in one group with no label: the list without grouping, or while the data to group
  // it by loads, or if that fails.
  const ungrouped: Group[] = $derived([{ key: "all", label: "", icon: null, items: sorted }]);
  const grouped: Group[] | Promise<Group[]> = $derived.by(() => {
    const grouping = view.group;
    if (grouping === "none") return ungrouped;
    return Promise.all([availability, details]).then(([byShow, detailsByShow]) =>
      groupItems(sorted, grouping, { availability: byShow, details: detailsByShow }),
    );
  });

  /** Links to each of `choices` for the view's `key`, for a Segmented control. */
  function viewOptions<K extends keyof View>(key: K, choices: { value: View[K]; label: string }[]) {
    return choices.map(({ value, label }) => ({
      label,
      href: listHref(page.url, { ...view, [key]: value }),
      current: value === view[key],
    }));
  }

  /** The group each item first appears in, which carries its `id` for links to it. */
  function firstGroups(groups: Group[]): Map<string, string> {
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
            <blockquote class="border-l-2 border-(--accent) pl-3 text-sm italic">
              “{item.note}”
            </blockquote>
          {/if}
          {#if item.description}
            <p class="text-sm leading-relaxed opacity-85">{item.description}</p>
          {/if}
          {#if item.tmdbId !== null}
            {@const tmdbId = item.tmdbId}
            <!-- At least as tall as the loading bulb or a row of badges, so the card keeps its height
                 when the services arrive, and the billboard's bulbs needn't be rebuilt. -->
            <div class="flex min-h-6 flex-wrap items-center gap-1.5 text-sm">
              {#await availability}
                <Loading delay={300}>Finding where to watch…</Loading>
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

{#snippet list(groups: Group[])}
  {@const first = firstGroups(groups)}
  <div class="flex flex-col gap-10">
    {#each groups as group (group.key)}
      <section>
        {#if group.label}
          <div class="mb-4">
            <Marquee level={3} size="sm" icon={group.icon} count={group.items.length}>
              {group.label}
            </Marquee>
          </div>
        {/if}
        <ul class="flex flex-col gap-5">
          {#each group.items as item (item.id)}
            {@render entry(item, first.get(item.id) === group.key)}
          {/each}
        </ul>
      </section>
    {/each}
  </div>
{/snippet}

<Billboard {title}>
  {#if nav}<p class="mb-4 text-right text-sm text-brass-200">{@render nav()}</p>{/if}
  {#if items.length === 0}
    <p class="py-8 text-center font-display text-lg text-brass-200">{empty}</p>
  {:else}
    <div class="mb-6 flex flex-wrap justify-between gap-4">
      <Segmented label="Sort" options={viewOptions("sort", SORTS)} />
      <Segmented label="Group" options={viewOptions("group", GROUPINGS)} />
    </div>

    {#await grouped}
      <p class="mb-4 text-brass-200"><Loading>Grouping…</Loading></p>
      {@render list(ungrouped)}
    {:then groups}
      {@render list(groups)}
    {:catch}
      <p class="mb-4 text-brass-200">Could not group the list.</p>
      {@render list(ungrouped)}
    {/await}
  {/if}

  {#if items.length > 0}
    <p class="mt-8 text-center text-xs text-parchment-200/80">
      Where-to-watch data provided by <a href="https://www.justwatch.com/au">JustWatch</a> and by
      <a href="https://www.movieofthenight.com/about/api"
        >Streaming Availability API by Movie of the Night</a
      >.
    </p>
  {/if}
</Billboard>
