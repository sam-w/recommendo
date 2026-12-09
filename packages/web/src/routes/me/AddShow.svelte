<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import type { ContentKind } from "#lib/content.ts";
  import type { GodTierItem, SaveResult } from "#lib/server/recommendations.ts";
  import type { ShowLookup } from "#lib/server/tmdb/lookup.ts";
  import {
    Button,
    Checkbox,
    Field,
    Input,
    Notice,
    Poster,
    Radio,
    Textarea,
  } from "#lib/ui/index.ts";
  import FilmIcon from "#lib/ui/FilmIcon.svelte";
  import TvIcon from "#lib/ui/TvIcon.svelte";
  import DescriptionInput, { sourceChoice } from "./DescriptionInput.svelte";
  import NotSaved from "./NotSaved.svelte";
  import RatingPicker from "./RatingPicker.svelte";

  let {
    lookup,
    showingRecommended,
    showingKind,
    godTier,
  }: {
    lookup: Extract<ShowLookup, { ok: true }>;
    /** Whether this page shows Recommended, which is where the form adds to unless changed. */
    showingRecommended: boolean;
    /** The kind this page shows, which content TMDB couldn't match is added as unless changed. */
    showingKind: ContentKind;
    /** The user's God-tier items, for the rating picker. */
    godTier: GodTierItem[];
  } = $props();

  const KIND_NAMES = { tv: "TV", movie: "Movie" } satisfies Record<ContentKind, string>;

  let chosen = $state(0);
  let consumed = $state(untrack(() => showingRecommended));
  let unmatchedKind = $state(untrack(() => showingKind));
  let failed = $state<Extract<SaveResult, { ok: false }>>();
  const choice = $derived(lookup.choices[chosen]);
</script>

{#snippet kindIcon(kind: ContentKind)}
  {#if kind === "movie"}<FilmIcon class="opacity-70" />{:else}<TvIcon class="opacity-70" />{/if}
  <span class="sr-only">{KIND_NAMES[kind]}:</span>
{/snippet}

{#if lookup.choices.length === 0}
  <Notice>No matching content found.</Notice>
{:else}
  {#if lookup.choices.length > 1}
    <!-- A save's error belongs to the show it was for, so picking another clears it. -->
    <fieldset class="mb-6 flex flex-col gap-2" onchange={() => (failed = undefined)}>
      <legend class="mb-2 text-sm font-semibold tracking-wide">Which one?</legend>
      {#each lookup.choices as { tmdb, details }, index (index)}
        <Radio bind:group={chosen} value={index}>
          <span class="inline-flex items-center gap-2">
            {#if tmdb}{@render kindIcon(tmdb.kind)}{/if}
            <span>
              {tmdb?.name ?? details.title}
              <span class="opacity-60">({tmdb?.releaseDate?.slice(0, 4) ?? "?"})</span>
            </span>
          </span>
        </Radio>
      {/each}
    </fieldset>
  {/if}

  {#if choice}
    {@const show = choice.details}
    {@const kind = show.kind ?? unmatchedKind}
    {#key choice}
      <form
        method="POST"
        action="?/add"
        class="flex flex-col gap-5"
        use:enhance={() =>
          async ({ result, update }) => {
            // Keep the form and its edits on failure so the user can fix them.
            if (result.type === "failure") failed = result.data?.addFailed as typeof failed;
            else await update();
          }}
      >
        <p class="text-parchment-200">Check the details, then add it.</p>
        <div class="flex flex-col gap-5 sm:flex-row">
          <Poster src={show.imageUrl} width={110} />
          <div class="flex flex-1 flex-col gap-4">
            <Field label="Title"><Input name="title" value={show.title} /></Field>
            <Field label="Link"><Input name="url" value={lookup.url ?? ""} /></Field>
            {#if show.kind === null}
              <fieldset class="flex flex-wrap gap-x-5 gap-y-2">
                <legend class="mb-2 text-sm font-semibold tracking-wide">It's</legend>
                <Radio name="kind" bind:group={unmatchedKind} value="tv">TV</Radio>
                <Radio name="kind" bind:group={unmatchedKind} value="movie">A movie</Radio>
              </fieldset>
            {:else}
              <input type="hidden" name="kind" value={show.kind} />
            {/if}
            <p class="text-sm text-parchment-200">
              {kind === "movie" ? "Released" : "First aired"}: {show.releaseDate ?? "unknown"} · TMDB:
              {#if show.tmdbUrl}<a href={show.tmdbUrl}>{show.tmdbId}</a>{:else}no match{/if}
            </p>
          </div>
        </div>

        <DescriptionInput
          value={show.overviewChoices[0]?.text ?? ""}
          choices={show.overviewChoices.map(sourceChoice)}
        />

        <Field label="Note"><Textarea name="note" rows={3} /></Field>

        <input type="hidden" name="imageUrl" value={show.imageUrl ?? ""} />
        <input type="hidden" name="tmdbId" value={show.tmdbId ?? ""} />
        <input type="hidden" name="releaseDate" value={show.releaseDate ?? ""} />

        <Checkbox name="consumed" bind:checked={consumed}>I've consumed it</Checkbox>
        {#if consumed}
          <RatingPicker
            {kind}
            godTier={failed?.reason === "god_tier_full" ? failed.godTier : godTier}
          />
        {/if}

        {#if failed}
          <NotSaved {failed} {showingRecommended} {showingKind} addingConsumed={consumed} />
        {/if}
        <div><Button size="lg">Add to my list</Button></div>
      </form>
    {/key}
  {/if}
{/if}
