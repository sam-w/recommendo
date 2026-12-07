<script lang="ts" module>
  import type { ShowDetails } from "#lib/server/tmdb/merge.ts";

  export type Choice = { label: string; text: string };

  export function sourceChoice({ from, text }: ShowDetails["overviewChoices"][number]): Choice {
    return { label: from === "page" ? "From the linked page" : "From TMDB", text };
  }
</script>

<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    value = $bindable(),
    choices,
    children,
  }: { value: string; choices: Choice[]; children?: Snippet } = $props();
</script>

<fieldset>
  <legend>Description</legend>
  {#each choices as choice, index (index)}
    <p>
      {choice.label}: {choice.text}
      <button type="button" onclick={() => (value = choice.text)}>Use this</button>
    </p>
  {/each}
  {@render children?.()}
  <textarea name="description" rows="4" cols="60" bind:value></textarea><br />
  <button type="button" onclick={() => (value = "")}>Clear</button>
</fieldset>
