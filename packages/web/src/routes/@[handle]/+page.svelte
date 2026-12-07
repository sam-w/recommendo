<script lang="ts">
  import RecommendationList from "#lib/RecommendationList.svelte";
  import { Marquee } from "#lib/ui/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>@{data.list.handle}'s recommendations</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<RecommendationList items={data.list.items} availability={data.availability} details={data.details}>
  {#snippet title()}
    <Marquee level={1} size="lg" lit>@{data.list.handle}</Marquee>
  {/snippet}
</RecommendationList>
