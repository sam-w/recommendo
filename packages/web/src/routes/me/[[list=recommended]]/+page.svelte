<script lang="ts">
  import { onMount } from "svelte";
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import { online } from "svelte/reactivity/window";
  import { listHref, listName, myListPath, parseView, shortListName } from "#lib/list-view.ts";
  import KindSwitch from "#lib/KindSwitch.svelte";
  import RecommendationList from "#lib/RecommendationList.svelte";
  import { Button, Field, Input, Marquee, Notice, Panel } from "#lib/ui/index.ts";
  import Manicule from "#lib/ui/Manicule.svelte";
  import PenIcon from "#lib/ui/PenIcon.svelte";
  import AddContent from "../AddContent.svelte";
  import EditRecommendation from "../EditRecommendation.svelte";
  import ItemAction from "../ItemAction.svelte";
  import PublicPageQr from "../PublicPageQr.svelte";
  import RateForm from "../RateForm.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  const kind = $derived(parseView(page.url).kind);
  // A link to the other list, with the same sort and grouping.
  const otherList = $derived(
    listHref({ pathname: myListPath(!data.consumed), search: page.url.search }, { edit: null }),
  );
  // Undefined while rendering on the server, which is only ever online. Offline, the service
  // worker serves the list as last loaded, and nothing on it can be changed.
  const offline = $derived(online.current === false);
  const heading = $derived(data.consumed ? "My recommendations" : "My to-consume list");

  let findForm = $state<HTMLFormElement>();

  // The home screen shortcut opens `?find`, which focuses the search. Sharing to the app (via
  // `/me/share`) opens `?find=<what was shared>`, which also searches for it.
  onMount(() => {
    const find = page.url.searchParams.get("find");
    const query = findForm?.elements.namedItem("query");
    if (find === null || !(query instanceof HTMLInputElement)) return;
    query.focus();
    if (!find) return;
    query.value = find;
    findForm?.requestSubmit();
  });
</script>

<svelte:head>
  <title>{heading}</title>
</svelte:head>

<h1 class="sr-only">{heading}</h1>

{#snippet move(id: string, consumed: boolean, label: string)}
  <ItemAction action="?/consumed" {id} {consumed} variant="secondary" {label} />
{/snippet}

<Panel heading="Add content">
  {#snippet above()}
    <div
      class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-brass-700/40 pb-4 text-sm"
    >
      <div class="flex flex-wrap items-center gap-3">
        <p>Your public page: <a href="/@{data.handle}">/@{data.handle}</a></p>
        <PublicPageQr handle={data.handle} />
      </div>
      {#if !offline}
        <form method="POST" action="/sign-out">
          <Button variant="ghost" size="sm">Sign out</Button>
        </form>
      {/if}
    </div>
  {/snippet}
  {#if offline}
    <Notice>
      You're offline, so this is your list as it was last loaded. Changes are off until you
      reconnect.
    </Notice>
  {:else}
    <!-- Submitting lands on the list without `?find`, so reopening the app doesn't search again. -->
    <form
      bind:this={findForm}
      method="POST"
      action="?/find"
      use:enhance
      class="flex flex-wrap items-end gap-3"
    >
      <Field label="Link or title" class="min-w-60 flex-1">
        <Input name="query" value={form?.input ?? ""} placeholder="Paste a link or type a title" />
      </Field>
      <!-- As tall as the input beside it, so their tops line up as well as their bottoms. -->
      <Button class="h-11">Find</Button>
    </form>

    {#if form?.error}
      <Notice tone="error" class="mt-5">Lookup failed: {form.error}</Notice>
    {:else if form?.added}
      {@const list = listName(form.consumed === true)}
      {@const href = listHref(
        { pathname: myListPath(form.consumed === true), search: page.url.search },
        { kind: form.kind, edit: null },
      )}
      <Notice tone="success" class="mt-5">
        Added {form.added} to
        {#if form.consumed === data.consumed && form.kind === kind}
          {list}
        {:else}
          <a {href}>{list}</a>
        {/if}.
      </Notice>
    {:else if form?.lookup}
      <div class="mt-6">
        {#key form.lookup}
          <AddContent
            lookup={form.lookup}
            showingRecommended={data.consumed}
            showingKind={kind}
            godTier={data.godTier}
          />
        {/key}
      </div>
    {/if}
  {/if}
</Panel>

<!-- From sm up the list's sign stands 6px taller above the billboard, so 6px more margin keeps the
     gap above the sign the same. -->
<div class="mt-13 sm:mt-14.5">
  <RecommendationList
    items={data.items}
    availability={data.availability}
    details={data.details}
    hiddenServices={data.hiddenServices}
  >
    {#snippet title()}
      <Marquee>
        {listName(data.consumed)}
        {#snippet footer()}<KindSwitch />{/snippet}
      </Marquee>
    {/snippet}
    {#snippet titleAside()}
      <!-- Trimmed to the capitals, so their tops sit a fixed 4px below the sign's. Switching lists
           keeps the scroll position, so the sign stays where it was. -->
      <a
        href={otherList}
        data-sveltekit-reset={false}
        class="mt-1 block leading-none whitespace-nowrap [text-box:trim-both_cap_alphabetic]"
      >
        <!-- Beside the sign on a phone, only a short name fits. -->
        <span class="sm:hidden">{shortListName(!data.consumed)}</span><span class="max-sm:hidden"
          >{listName(!data.consumed)}</span
        ><Manicule class="text-lg" />
      </a>
    {/snippet}
    {#snippet actions(item)}
      {#if !offline}
        {@const editing = item.id === data.editingId}
        {#if editing}
          <EditRecommendation {item} failed={form?.updateFailed} />
        {:else}
          <!-- Opening the form fetches the item's linked page and TMDB, too much to do on hover. -->
          <Button
            href="{listHref(page.url, { edit: item.id })}#{item.id}"
            variant="secondary"
            data-sveltekit-reset={false}
            data-sveltekit-preload-data="tap"
          >
            <PenIcon /> Edit
          </Button>
        {/if}
        {@const failed = [form?.moveFailed, form?.rateFailed].find((f) => f?.id === item.id)}
        {#if data.consumed}
          <RateForm
            action="?/rate"
            {item}
            godTier={data.godTier}
            label={item.rating === null ? "Rate" : "Change rating"}
            submitLabel="Save"
            failed={failed?.failed}
          />
          {@render move(item.id, false, "Not consumed yet")}
        {:else if !editing}
          <RateForm
            action="?/consumed"
            {item}
            godTier={data.godTier}
            label="Recommended"
            submitLabel="Move to Recommended"
            failed={failed?.failed}
          />
        {/if}
        {#if !editing}<ItemAction
            action="?/delete"
            id={item.id}
            variant="danger"
            label="Delete"
          />{/if}
      {/if}
    {/snippet}
  </RecommendationList>
</div>
