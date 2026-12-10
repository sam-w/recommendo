<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import type { ContentKind } from "#lib/content.ts";
  import { listHref } from "#lib/list-view.ts";
  import type { GodTierItem, SaveFailure } from "#lib/server/recommendations.ts";
  import type { ContentLookup } from "#lib/server/tmdb/lookup.ts";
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
  import DescriptionInput from "./DescriptionInput.svelte";
  import NotSaved from "./NotSaved.svelte";
  import RatingPicker from "./RatingPicker.svelte";

  let {
    lookup,
    showingRecommended,
    showingKind,
    godTier,
  }: {
    lookup: Extract<ContentLookup, { ok: true }>;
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
  let failed = $state<SaveFailure>();
  const choice = $derived(lookup.choices[chosen]);
  const overviews = $derived(choice?.details.overviewChoices ?? []);
  // Starts as the preferred source's text, and starts again when another title is picked.
  let description = $derived(overviews[0]?.text ?? "");
  const tmdbText = $derived(overviews.find((overview) => overview.from === "tmdb")?.text ?? null);
  const pageChoices = $derived(
    overviews
      .filter((overview) => overview.from === "page")
      .map(({ text }) => ({ label: "From the linked page", text })),
  );
</script>

{#snippet kindIcon(kind: ContentKind)}
  {#if kind === "movie"}<FilmIcon class="opacity-70" />{:else}<TvIcon class="opacity-70" />{/if}
  <span class="sr-only">{KIND_NAMES[kind]}:</span>
{/snippet}

{#if lookup.choices.length === 0}
  <Notice>No matching content found.</Notice>
{:else}
  {#if lookup.choices.length > 1}
    <!-- A save's error belongs to the title it was for, so picking another clears it. -->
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
    {@const content = choice.details}
    {@const kind = content.kind ?? unmatchedKind}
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
          <Poster src={content.imageUrl} width={110} />
          <div class="flex flex-1 flex-col gap-4">
            <Field label="Title"><Input name="title" value={content.title} /></Field>
            <Field label="Link"><Input name="url" value={lookup.url ?? ""} /></Field>
            {#if content.kind === null}
              <fieldset class="flex flex-wrap gap-x-5 gap-y-2">
                <legend class="mb-2 text-sm font-semibold tracking-wide">It's</legend>
                <Radio name="kind" bind:group={unmatchedKind} value="tv">TV</Radio>
                <Radio name="kind" bind:group={unmatchedKind} value="movie">A movie</Radio>
              </fieldset>
            {:else}
              <input type="hidden" name="kind" value={content.kind} />
            {/if}
            <p class="text-sm text-parchment-200">
              {kind === "movie" ? "Released" : "First aired"}: {content.releaseDate ?? "unknown"} · TMDB:
              {#if content.tmdbUrl}<a href={content.tmdbUrl}>{content.tmdbId}</a>{:else}no match{/if}
            </p>
          </div>
        </div>

        <DescriptionInput
          bind:value={() => description, (value) => (description = value)}
          choices={pageChoices}
        >
          {#snippet actions()}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={tmdbText === null}
              onclick={() => (description = tmdbText ?? description)}
            >
              Copy TMDB
            </Button>
          {/snippet}
        </DescriptionInput>

        <Field label="Note"><Textarea name="note" rows={3} /></Field>

        <input type="hidden" name="imageUrl" value={content.imageUrl ?? ""} />
        <input type="hidden" name="tmdbId" value={content.tmdbId ?? ""} />
        <input type="hidden" name="releaseDate" value={content.releaseDate ?? ""} />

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
        <div class="flex gap-2">
          <Button size="lg">Add to my list</Button>
          <!-- Navigating clears the page's form result, closing this form and emptying the search. -->
          <Button href={listHref(page.url, { edit: null })} size="lg" variant="ghost">Cancel</Button
          >
        </div>
      </form>
    {/key}
  {/if}
{/if}
