<!--
  @component
  One item on a list: poster (linking to TMDB), title with its rating and comedy mask, note, where
  to watch, description, link, and the owner's `actions`.
-->
<script lang="ts" module>
  /** The card's poster width in pixels, and its width below the `sm` breakpoint. */
  export const POSTER_WIDTH = 125;
  export const POSTER_MOBILE_WIDTH = 75;
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { itemContentKey, tmdbPageUrl } from "#lib/content.ts";
  import { isComedy } from "#lib/grouping.ts";
  import { RATING_NAMES } from "#lib/rating.ts";
  import type { Recommendation } from "#lib/server/recommendations.ts";
  import type { ContentDetails } from "#lib/server/content/details.ts";
  import type { Availability, WatchOption } from "#lib/server/watch/availability.ts";
  import { streamingOptions } from "#lib/streaming.ts";
  import ComedyIcon from "#lib/ui/ComedyIcon.svelte";
  import { Badge, Card, Loading, Poster, RatingHearts, Tip } from "#lib/ui/index.ts";

  let {
    item,
    availability,
    details,
    actions,
  }: {
    item: Recommendation;
    /** Where each title streams, by `contentKey`, without the viewer's hidden services. */
    availability: Promise<Record<string, Availability | null>>;
    /** Each title's genres and status, by `contentKey`. */
    details: Promise<Record<string, ContentDetails | null>>;
    actions?: Snippet<[Recommendation]>;
  } = $props();

  const key = $derived(itemContentKey(item));
</script>

{#snippet services(options: WatchOption[], tone: "free" | "subscription")}
  {#each options as option (option.serviceId)}
    <Badge {tone} href={option.link}>{option.name}</Badge>
  {/each}
{/snippet}

{#snippet whereToWatch(where: Availability | null | undefined)}
  {#if !where}
    <span class="opacity-70">Where to watch: unknown</span>
  {:else if streamingOptions(where).length === 0}
    <span class="opacity-70">Not streaming in Australia</span>
  {:else}
    {@render services(where.free, "free")}
    {@render services(where.subscription, "subscription")}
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

<li id={item.id} class="scroll-mt-6">
  <Card>
    <!-- On a phone in portrait the description and what follows it span the card under the poster;
         from sm up the poster spans both rows, and the last row takes any spare height so the rows
         stay together at the top. -->
    <div class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 sm:grid-rows-[auto_1fr]">
      {#if item.tmdbId}
        <a
          href={tmdbPageUrl(item.kind, item.tmdbId)}
          aria-label="{item.title} on TMDB"
          title="{item.title} on TMDB"
          class="self-start sm:row-span-2"
        >
          <Poster src={item.imageUrl} width={POSTER_WIDTH} mobileWidth={POSTER_MOBILE_WIDTH} />
        </a>
      {:else}
        <Poster
          src={item.imageUrl}
          width={POSTER_WIDTH}
          mobileWidth={POSTER_MOBILE_WIDTH}
          class="sm:row-span-2"
        />
      {/if}
      <div class="flex flex-col gap-2.5">
        <h3 class="pr-4 font-display text-xl leading-snug">
          {#if key !== null}
            {#await details then byContent}
              {#if isComedy(byContent[key])}
                <Tip label="Comedy" class="pr-1 align-[-0.1em]"><ComedyIcon /></Tip>
              {/if}
            {:catch}
              <!-- Without details there's no telling. -->
            {/await}
          {/if}
          {item.title}
          {#if item.rating !== null}
            <Tip label={RATING_NAMES[item.rating]} class="align-[-0.1em]">
              <RatingHearts rating={item.rating} class="text-(--accent)" />
            </Tip>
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
        {#if key !== null}
          <!-- At least as tall as the loading bulb or a row of badges, so the card keeps its height
               when the services arrive, and the billboard's bulbs needn't be rebuilt. -->
          <div class="flex min-h-6 flex-wrap items-center gap-1.5 text-sm">
            {#await availability}
              <Loading delay={300}>Finding where to watch…</Loading>
            {:then byContent}
              {@render whereToWatch(byContent[key])}
            {:catch}
              <span class="opacity-70">Where to watch: unavailable</span>
            {/await}
          </div>
        {/if}
      </div>
      {#if item.description || item.url || actions}
        <div class="col-span-2 flex flex-col gap-2.5 sm:col-span-1">
          {#if item.description}
            <p class="text-sm leading-relaxed opacity-85">{item.description}</p>
          {/if}
          {#if item.url}
            <p class="text-xs">
              <a href={item.url} rel="noreferrer">{item.service ?? "Link"}</a>
            </p>
          {/if}
          {#if actions}
            <div class="mt-1 flex flex-wrap items-start gap-2">{@render actions(item)}</div>
          {/if}
        </div>
      {/if}
    </div>
  </Card>
</li>
