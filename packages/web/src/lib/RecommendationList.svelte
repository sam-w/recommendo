<script lang="ts">
  import type { Snippet } from "svelte";
  import { page } from "$app/state";
  import GroupHeading from "#lib/GroupHeading.svelte";
  import { groupItems, type Group as GroupOf } from "#lib/grouping.ts";
  import {
    SORTS,
    emptyText,
    groupingsFor,
    isRecommendedPath,
    listHref,
    parseView,
    sortItems,
    type View,
  } from "#lib/list-view.ts";
  import RecommendationCard, {
    POSTER_MOBILE_WIDTH,
    POSTER_WIDTH,
  } from "#lib/RecommendationCard.svelte";
  import type { Recommendation } from "#lib/server/recommendations.ts";
  import type { ContentDetails } from "#lib/server/content/details.ts";
  import type { Availability } from "#lib/server/watch/availability.ts";
  import { listNames, splitHidden, withoutServices } from "#lib/streaming.ts";
  import { Billboard, Card, Loading, Poster, Segmented, Tip } from "#lib/ui/index.ts";

  let {
    items,
    availability,
    details,
    hiddenServices,
    owner,
    actions,
    title,
    titleAside,
    nav,
  }: {
    /** TV and movies; the list shows the kind chosen in the URL. */
    items: Recommendation[];
    /** Where each title streams, by `contentKey`. */
    availability: Promise<Record<string, Availability | null>>;
    /** Each title's genres and status, by `contentKey`. */
    details: Promise<Record<string, ContentDetails | null>>;
    /** Services the viewer has hidden: their badges, groups and content only on them are left out. */
    hiddenServices: string[];
    /** The list owner's handle; leave it out on the viewer's own list. */
    owner?: string;
    actions?: Snippet<[Recommendation]>;
    /** The sign across the top of the billboard. */
    title?: Snippet;
    /** Set level with the top of the sign, at the right, e.g. a link to another list. */
    titleAside?: Snippet;
    /** Links shown at the top of the board, e.g. to another list. */
    nav?: Snippet;
  } = $props();

  type Group = GroupOf<Recommendation>;

  type Shown = {
    items: Recommendation[];
    hidden: ReturnType<typeof splitHidden<Recommendation>> | null;
  };

  // Hidden content's posters are half the size of a card's.
  const HIDDEN_POSTER_WIDTH = Math.round(POSTER_WIDTH / 2);
  const HIDDEN_POSTER_MOBILE_WIDTH = Math.round(POSTER_MOBILE_WIDTH / 2);

  const recommended = $derived(isRecommendedPath(page.url.pathname));
  const view = $derived(parseView(page.url));
  const ofKind = $derived(items.filter((item) => item.kind === view.kind));
  const sorted = $derived(sortItems(ofKind, view.sort));
  const visibleAvailability = $derived.by(() => {
    const hidden = hiddenServices;
    return availability.then((byContent) => withoutServices(byContent, hidden));
  });
  // Which items are only on hidden services needs their availability, so with anything hidden
  // the list waits for it rather than showing content that then disappears. If it fails, nothing
  // can be hidden.
  const shown: Shown | Promise<Shown> = $derived.by(() => {
    // Read outside the callback, so this derivation tracks them.
    const [all, hidden] = [sorted, hiddenServices];
    if (hidden.length === 0) return { items: all, hidden: null };
    return availability.then(
      (byContent) => {
        const split = splitHidden(all, byContent, hidden);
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
    return Promise.all([visibleAvailability, details]).then(([byContent, detailsByContent]) =>
      groupItems(list, grouping, { availability: byContent, details: detailsByContent }),
    );
  }

  /** Links to each of `choices` for the view's `key`, for a Segmented control. */
  function viewOptions<K extends keyof View>(key: K, choices: { value: View[K]; label: string }[]) {
    return choices.map(({ value, label }) => ({
      label,
      href: listHref(page.url, { ...view, [key]: value }),
      current: value === view[key],
    }));
  }
</script>

{#snippet hiddenNotice(hidden: NonNullable<Shown["hidden"]>)}
  {@const count = hidden.hidden.length}
  <Card class="mt-8 text-center text-sm">
    {owner ? "This user also has" : "You also have"}
    {count}
    {count === 1 ? "piece of content which is" : "pieces of content which are"} hidden because you've
    excluded
    {listNames(hidden.services)}.
    <a href="/settings" class="ml-1 whitespace-nowrap">Manage hidden services</a>
    <ul class="mt-3 flex flex-wrap justify-center gap-2">
      {#each hidden.hidden as item (item.id)}
        <!-- Flex, so the tip isn't inline and leaves no line gap under the poster. -->
        <li class="flex">
          <Tip
            label={item.releaseDate
              ? `${item.title} (${item.releaseDate.slice(0, 4)})`
              : item.title}
          >
            <Poster
              src={item.imageUrl}
              width={HIDDEN_POSTER_WIDTH}
              mobileWidth={HIDDEN_POSTER_MOBILE_WIDTH}
            />
          </Tip>
        </li>
      {/each}
    </ul>
  </Card>
{/snippet}

{#snippet list(groups: Group[])}
  <div class="flex flex-col gap-10">
    {#each groups as group (group.key)}
      <section>
        {#if group.label}<GroupHeading {group} />{/if}
        <ul class="flex flex-col gap-5">
          {#each group.items as item (item.id)}
            <RecommendationCard {item} availability={visibleAvailability} {details} {actions} />
          {/each}
        </ul>
      </section>
    {/each}
  </div>
{/snippet}

<Billboard {title} {titleAside}>
  {#if nav}<p class="mb-4 text-right text-sm text-brass-200">{@render nav()}</p>{/if}
  {#if ofKind.length === 0}
    <p class="py-8 text-center font-display text-lg text-brass-200">{emptyText(recommended)}</p>
  {:else}
    <div class="mb-6 flex flex-wrap justify-between gap-4">
      <Segmented label="Sort" options={viewOptions("sort", SORTS)} />
      <Segmented
        label="Group"
        options={viewOptions("group", groupingsFor(view.kind, recommended))}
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
</Billboard>
