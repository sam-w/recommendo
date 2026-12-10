<!--
  @component
  Fields for an optional rating (`rating`). When God-tier is picked and the user already has the
  most God-tier items of that kind, it asks which one drops to Close to Perfection (`demote`).
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { ContentKind } from "#lib/content.ts";
  import { GOD_TIER, GOD_TIER_LIMIT, RATING_NAMES, RATINGS, type Rating } from "#lib/rating.ts";
  import type { GodTierItem } from "#lib/server/recommendations.ts";
  import { Radio, RatingHearts } from "#lib/ui/index.ts";

  let {
    kind,
    id = null,
    rating = null,
    godTier,
  }: {
    kind: ContentKind;
    /** The item being rated; null for one being added. */
    id?: string | null;
    /** The item's current rating. */
    rating?: Rating | null;
    /** The user's God-tier items, both kinds. */
    godTier: GodTierItem[];
  } = $props();

  let chosen = $state(untrack(() => (rating === null ? "" : String(rating))));
  let demote = $state<string>();
  const others = $derived(godTier.filter((item) => item.kind === kind && item.id !== id));
  const full = $derived(chosen === String(GOD_TIER) && others.length >= GOD_TIER_LIMIT);
</script>

<fieldset>
  <legend class="mb-2 text-sm font-semibold tracking-wide">Rating</legend>
  <div class="flex flex-wrap gap-2">
    <Radio name="rating" bind:group={chosen} value="">Unrated</Radio>
    {#each RATINGS.toReversed() as tier (tier)}
      <Radio name="rating" bind:group={chosen} value={String(tier)}>
        <span class="inline-flex items-center gap-2">
          <RatingHearts rating={tier} class="text-(--accent)" />
          {RATING_NAMES[tier]}
        </span>
      </Radio>
    {/each}
  </div>

  {#if full}
    <fieldset class="mt-4 flex flex-col gap-2">
      <legend class="mb-2 text-sm">
        You already have {GOD_TIER_LIMIT} God-tier {kind === "movie" ? "movies" : "TV shows"}. Which
        one drops to Close to Perfection?
      </legend>
      {#each others as other (other.id)}
        <Radio name="demote" value={other.id} bind:group={demote} required>{other.title}</Radio>
      {/each}
    </fieldset>
  {/if}
</fieldset>
