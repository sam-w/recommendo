<script lang="ts">
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import { listHref } from "#lib/list-view.ts";
  import RecommendationList from "#lib/RecommendationList.svelte";
  import { Button, Field, Input, Notice, Panel } from "#lib/ui/index.ts";
  import AddShow from "./AddShow.svelte";
  import EditRecommendation from "./EditRecommendation.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
</script>

<svelte:head>
  <title>My recommendations</title>
</svelte:head>

<h1 class="sr-only">My recommendations</h1>

<Panel heading="Add a show">
  {#snippet above()}
    <div
      class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-brass-700/40 pb-4 text-sm"
    >
      <p>Your public page: <a href="/@{data.handle}">/@{data.handle}</a></p>
      <form method="POST" action="/sign-out">
        <Button variant="ghost" size="sm">Sign out</Button>
      </form>
    </div>
  {/snippet}
  <form method="POST" action="?/find" use:enhance class="flex flex-wrap items-end gap-3">
    <Field label="Link or title" class="min-w-60 flex-1">
      <Input name="show" value={form?.input ?? ""} placeholder="Paste a link or type a title" />
    </Field>
    <!-- As tall as the input beside it, so their tops line up as well as their bottoms. -->
    <Button class="h-11">Find</Button>
  </form>

  {#if form?.error}
    <Notice tone="error" class="mt-5">Lookup failed: {form.error}</Notice>
  {:else if form?.added}
    <Notice tone="success" class="mt-5">Added {form.added}.</Notice>
  {:else if form?.lookup}
    <div class="mt-6">
      {#key form.lookup}
        <AddShow lookup={form.lookup} />
      {/key}
    </div>
  {/if}
</Panel>

<div class="mt-10">
  <RecommendationList items={data.items} availability={data.availability} details={data.details}>
    {#snippet actions(item)}
      {#if item.id === data.editingId && data.descriptions}
        <EditRecommendation {item} descriptions={data.descriptions} failed={form?.updateFailed} />
      {:else}
        <!-- Opening the form fetches the show's linked page and TMDB, too much to do on hover. -->
        <Button
          href="{listHref(page.url, { edit: item.id })}#{item.id}"
          size="sm"
          variant="secondary"
          data-sveltekit-reset={false}
          data-sveltekit-preload-data="tap"
        >
          Edit
        </Button>
      {/if}
      <form method="POST" action="?/delete" use:enhance>
        <input type="hidden" name="id" value={item.id} />
        <Button size="sm" variant="danger">Delete</Button>
      </form>
    {/snippet}
  </RecommendationList>
</div>
