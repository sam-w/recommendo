<script lang="ts">
  import { page } from "$app/state";
  import { listHref, publicListPath } from "#lib/list-view.ts";
  import KindSwitch from "#lib/KindSwitch.svelte";
  import RecommendationList from "#lib/RecommendationList.svelte";
  import { Marquee } from "#lib/ui/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const handle = $derived(data.list.handle);
  // A link to the other list, with the same sort and grouping.
  const otherList = $derived(
    listHref({ pathname: publicListPath(handle, !data.consumed), search: page.url.search }),
  );
</script>

<svelte:head>
  <title>@{handle}'s {data.consumed ? "recommendations" : "to-consume list"}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<RecommendationList
  items={data.list.items}
  availability={data.availability}
  details={data.details}
  hiddenServices={data.hiddenServices}
  owner={handle}
  empty={data.consumed ? "No recommendations yet." : "Nothing to consume yet."}
>
  {#snippet title()}
    <!-- The caption hangs below, so the sign alone is centred on the bulb track. -->
    <div class="relative">
      <Marquee level={1} size="lg" lit>
        @{handle}
        {#snippet footer()}<KindSwitch />{/snippet}
      </Marquee>
      <p
        class="absolute top-full left-1/2 mt-2 -translate-x-1/2 text-xs font-semibold tracking-widest whitespace-nowrap text-brass-300 uppercase"
      >
        {data.consumed ? "Recommended" : "To consume"}
      </p>
    </div>
  {/snippet}
  {#snippet nav()}
    {#if data.consumed}
      <a href={otherList}>See what @{handle} wants to consume →</a>
    {:else}
      <a href={otherList}>← @{handle}'s recommendations</a>
    {/if}
  {/snippet}
</RecommendationList>
