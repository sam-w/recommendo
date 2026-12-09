<script lang="ts">
  import type { Snippet } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import { applyAction, enhance, type SubmitFunction } from "$app/forms";
  import { page } from "$app/state";
  import { online } from "svelte/reactivity/window";
  import { tmdbPageUrl } from "#lib/content.ts";
  import {
    SORTS,
    groupItems,
    groupRating,
    groupServiceId,
    groupingsFor,
    isComedy,
    isRecommendedPath,
    listHref,
    parseView,
    showKey,
    sortItems,
    splitHidden,
    withoutServices,
    type ItemGroup,
    type View,
  } from "#lib/list-view.ts";
  import { RATING_NAMES } from "#lib/rating.ts";
  import type { Recommendation } from "#lib/server/recommendations.ts";
  import type { ShowDetails } from "#lib/server/shows/details.ts";
  import type { Availability, WatchOption } from "#lib/server/watch/availability.ts";
  import ComedyIcon from "#lib/ui/ComedyIcon.svelte";
  import {
    Badge,
    Billboard,
    Button,
    Card,
    Loading,
    Marquee,
    Poster,
    RatingStars,
    Segmented,
    Tip,
  } from "#lib/ui/index.ts";

  let {
    items,
    availability,
    details,
    hiddenServices,
    owner,
    actions,
    title,
    nav,
    empty,
  }: {
    /** TV and movies; the list shows the kind chosen in the URL. */
    items: Recommendation[];
    /** Where each show streams, by `contentKey`. */
    availability: Promise<Record<string, Availability | null>>;
    /** Each show's genres and status, by `contentKey`. */
    details: Promise<Record<string, ShowDetails | null>>;
    /** Services the viewer has hidden: their badges, groups and content only on them are left out. */
    hiddenServices: string[];
    /** The list owner's handle; leave it out on the viewer's own list. */
    owner?: string;
    actions?: Snippet<[Recommendation]>;
    /** The sign across the top of the billboard. */
    title?: Snippet;
    /** Links shown at the top of the board, e.g. to another list. */
    nav?: Snippet;
    /** Shown on the billboard when there are none of the chosen kind. */
    empty: string;
  } = $props();

  type Group = ItemGroup<Recommendation>;

  type Shown = { items: Recommendation[]; hidden: ReturnType<typeof splitHidden> | null };

  const view = $derived(parseView(page.url));
  const ofKind = $derived(items.filter((item) => item.kind === view.kind));
  const sorted = $derived(sortItems(ofKind, view.sort));
  const visibleAvailability = $derived.by(() => {
    const hidden = hiddenServices;
    return availability.then((byShow) => withoutServices(byShow, hidden));
  });
  // Which items are only on hidden services needs their availability, so with anything hidden
  // the list waits for it rather than showing content that then disappears. If it fails, nothing
  // can be hidden.
  const shown: Shown | Promise<Shown> = $derived.by(() => {
    // Read outside the callback, so this derivation tracks them.
    const [all, hidden] = [sorted, hiddenServices];
    if (hidden.length === 0) return { items: all, hidden: null };
    return availability.then(
      (byShow) => {
        const split = splitHidden(all, byShow, hidden);
        return { items: split.visible, hidden: split.hidden.length > 0 ? split : null };
      },
      () => ({ items: all, hidden: null }),
    );
  });

  // Every item in one group with no label: the list without grouping, or while the data to group
  // it by loads, or if that fails.
  function ungrouped(list: Recommendation[]): Group[] {
    return [{ key: "all", label: "", icon: null, items: list }];
  }

  function grouped(list: Recommendation[]): Group[] | Promise<Group[]> {
    const grouping = view.group;
    if (grouping === "none") return ungrouped(list);
    // Ratings are on the items, so there's nothing to wait for.
    if (grouping === "rating") return groupItems(list, grouping, { availability: {}, details: {} });
    return Promise.all([visibleAvailability, details]).then(([byShow, detailsByShow]) =>
      groupItems(list, grouping, { availability: byShow, details: detailsByShow }),
    );
  }

  /** "Binge", "Binge or Stan", "Binge, Stan or Netflix". */
  function either(names: string[]): string {
    return names.length < 2
      ? (names[0] ?? "")
      : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
  }

  // The hide action redirects back here; reloading the data instead keeps the scroll position. Its
  // result belongs to /settings, so it isn't applied to this page's form.
  const hideService: SubmitFunction =
    () =>
    async ({ result }) => {
      if (result.type === "error") await applyAction(result);
      else await invalidateAll();
    };

  /** Links to each of `choices` for the view's `key`, for a Segmented control. */
  function viewOptions<K extends keyof View>(key: K, choices: { value: View[K]; label: string }[]) {
    return choices.map(({ value, label }) => ({
      label,
      href: listHref(page.url, { ...view, [key]: value }),
      current: value === view[key],
    }));
  }
</script>

{#snippet services(options: WatchOption[], tone: "free" | "subscription")}
  {#each options as option (option.serviceId)}
    <Badge {tone} href={option.link}>{option.name}</Badge>
  {/each}
{/snippet}

{#snippet hiddenNotice(hidden: NonNullable<Shown["hidden"]>)}
  {@const count = hidden.hidden.length}
  <Card class="mt-8 text-center text-sm">
    {owner ? "This user also has" : "You also have"}
    {count}
    {count === 1 ? "piece of content which is" : "pieces of content which are"} hidden because you don't
    like
    {either(hidden.services)}.
    <a href="/settings" class="ml-1 whitespace-nowrap">Manage hidden services</a>
  </Card>
{/snippet}

{#snippet whereToWatch(key: string, byShow: Record<string, Availability | null>)}
  {@const where = byShow[key]}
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
  {#if where?.tmdbLink}
    <a
      href={where.tmdbLink}
      aria-label="All ways to watch, on TMDB"
      title="All ways to watch, on TMDB"
      class="text-xl leading-none no-underline">☞</a
    >
  {/if}
{/snippet}

{#snippet entry(item: Recommendation)}
  {@const key = showKey(item)}
  <li id={item.id} class="scroll-mt-6">
    <Card>
      <div class="flex gap-4">
        <Poster src={item.imageUrl} width={80} />
        <div class="flex min-w-0 flex-1 flex-col gap-2.5">
          <h3 class="pr-4 font-display text-xl leading-snug">
            {item.title}
            {#if item.rating !== null}
              <Tip label={RATING_NAMES[item.rating]} class="align-[-0.1em]">
                <RatingStars rating={item.rating} class="text-(--accent)" />
              </Tip>
            {/if}
            {#if key !== null}
              {#await details then byShow}
                {#if isComedy(byShow[key])}
                  <Tip label="Comedy" class="align-[-0.25em]"><ComedyIcon /></Tip>
                {/if}
              {:catch}
                <!-- Without details there's no telling. -->
              {/await}
            {/if}
            {#if item.releaseDate}
              <span class="font-serif text-sm font-normal opacity-60">
                {item.releaseDate.slice(0, 4)}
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
          {#if key !== null}
            <!-- At least as tall as the loading bulb or a row of badges, so the card keeps its height
                 when the services arrive, and the billboard's bulbs needn't be rebuilt. -->
            <div class="flex min-h-6 flex-wrap items-center gap-1.5 text-sm">
              {#await visibleAvailability}
                <Loading delay={300}>Finding where to watch…</Loading>
              {:then byShow}
                {@render whereToWatch(key, byShow)}
              {:catch}
                <span class="opacity-70">Where to watch: unavailable</span>
              {/await}
            </div>
          {/if}
          <p class="flex flex-wrap gap-x-3 text-xs">
            {#if item.url}
              <a href={item.url} rel="noreferrer">{item.service ?? "Link"}</a>
            {/if}
            {#if item.tmdbId}<a href={tmdbPageUrl(item.kind, item.tmdbId)}>TMDB</a>{/if}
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
  <div class="flex flex-col gap-10">
    {#each groups as group (group.key)}
      <section>
        {#if group.label}
          {@const serviceId = groupServiceId(group.key)}
          {@const rating = groupRating(group.key)}
          <div class="mb-4 flex flex-wrap items-center gap-3">
            <Marquee level={3} size="sm" icon={group.icon} count={group.items.length}>
              {#if rating !== null}<RatingStars {rating} class="mr-1.5 align-[-0.1em]" />{/if}
              {group.label}
            </Marquee>
            <!-- Unknown (undefined) while rendering on the server, which is only ever online. -->
            {#if serviceId && online.current !== false}
              <form method="POST" action="/settings?/hide" use:enhance={hideService}>
                <input type="hidden" name="service" value={serviceId} />
                <input
                  type="hidden"
                  name="redirectTo"
                  value={page.url.pathname + page.url.search}
                />
                <Button size="sm" variant="ghost" title="Hide content only on {group.label}">
                  Hide
                </Button>
              </form>
            {/if}
          </div>
        {/if}
        <ul class="flex flex-col gap-5">
          {#each group.items as item (item.id)}
            {@render entry(item)}
          {/each}
        </ul>
      </section>
    {/each}
  </div>
{/snippet}

<Billboard {title}>
  {#if nav}<p class="mb-4 text-right text-sm text-brass-200">{@render nav()}</p>{/if}
  {#if ofKind.length === 0}
    <p class="py-8 text-center font-display text-lg text-brass-200">{empty}</p>
  {:else}
    <div class="mb-6 flex flex-wrap justify-between gap-4">
      <Segmented label="Sort" options={viewOptions("sort", SORTS)} />
      <Segmented
        label="Group"
        options={viewOptions(
          "group",
          groupingsFor(view.kind, isRecommendedPath(page.url.pathname)),
        )}
      />
    </div>

    {#await shown}
      <p class="text-brass-200"><Loading>Leaving out services you've hidden…</Loading></p>
    {:then { items: visible, hidden }}
      {#if visible.length > 0}
        {#await grouped(visible)}
          <p class="mb-4 text-brass-200"><Loading>Grouping…</Loading></p>
          {@render list(ungrouped(visible))}
        {:then groups}
          {@render list(groups)}
        {:catch}
          <p class="mb-4 text-brass-200">Could not group the list.</p>
          {@render list(ungrouped(visible))}
        {/await}
      {/if}
      {#if hidden}{@render hiddenNotice(hidden)}{/if}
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
