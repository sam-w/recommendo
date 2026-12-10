<!--
  @component
  One item on a list: poster, title with its rating and comedy mask, note, description, where to
  watch, links, and the owner's `actions`.
-->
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
  import { Badge, Card, Loading, Poster, RatingStars, Tip } from "#lib/ui/index.ts";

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
            {#await details then byContent}
              {#if isComedy(byContent[key])}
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
            {#await availability}
              <Loading delay={300}>Finding where to watch…</Loading>
            {:then byContent}
              {@render whereToWatch(byContent[key])}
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
