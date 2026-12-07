<script lang="ts">
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import RecommendationList from "#lib/RecommendationList.svelte";
  import AddShow from "./AddShow.svelte";
  import EditRecommendation from "./EditRecommendation.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  /** This page, keeping the list's sort and grouping, with `id`'s edit form open. */
  function editHref(id: string): string {
    const params = new URLSearchParams(page.url.search);
    params.set("edit", id);
    return `?${params}#${id}`;
  }
</script>

<svelte:head>
  <title>My recommendations</title>
</svelte:head>

<h1>My recommendations</h1>
<p>Public page: <a href="/@{data.handle}">/@{data.handle}</a></p>

<h2>Add a show</h2>
<form method="POST" action="?/find" use:enhance>
  <label>
    Link or title
    <input name="show" size="60" value={form?.input ?? ""} />
  </label>
  <button>Find</button>
</form>

{#if form?.error}
  <p>Lookup failed: {form.error}</p>
{:else if form?.added}
  <p>Added {form.added}.</p>
{:else if form?.lookup}
  {#key form.lookup}
    <AddShow lookup={form.lookup} />
  {/key}
{/if}

<h2>List</h2>
<RecommendationList items={data.items} availability={data.availability} details={data.details}>
  {#snippet actions(item)}
    {#if item.id === data.editingId && data.descriptions}
      <EditRecommendation {item} descriptions={data.descriptions} failed={form?.updateFailed} />
    {:else}
      <a href={editHref(item.id)}>Edit</a>
    {/if}
    <form method="POST" action="?/delete" use:enhance>
      <input type="hidden" name="id" value={item.id} />
      <button>Delete</button>
    </form>
  {/snippet}
</RecommendationList>

<form method="POST" action="/sign-out">
  <button>Sign out</button>
</form>
