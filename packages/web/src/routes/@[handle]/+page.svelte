<script lang="ts">
  import RecommendationList from "#lib/RecommendationList.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>@{data.list.handle}'s recommendations</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<h1>@{data.list.handle}'s recommendations</h1>

<RecommendationList
  items={data.list.items}
  availability={data.availability}
  details={data.details}
/>
