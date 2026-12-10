<script lang="ts" module>
  import type { MergedContent } from "#lib/server/tmdb/merge.ts";

  export type Choice = { label: string; text: string };

  export function sourceChoice({ from, text }: MergedContent["overviewChoices"][number]): Choice {
    return { label: from === "page" ? "From the linked page" : "From TMDB", text };
  }
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { Button, Textarea } from "#lib/ui/index.ts";

  let {
    value = $bindable(),
    choices,
    children,
  }: { value: string; choices: Choice[]; children?: Snippet } = $props();
</script>

<fieldset class="flex flex-col gap-3">
  <legend class="mb-2 text-sm font-semibold tracking-wide">Description</legend>
  {#each choices as choice, index (index)}
    <div class="rounded-md border border-current/20 bg-black/5 p-3 text-sm">
      <p class="mb-1 text-xs font-semibold tracking-wide uppercase opacity-70">{choice.label}</p>
      <p class="mb-2 leading-relaxed">{choice.text}</p>
      <Button type="button" size="sm" variant="secondary" onclick={() => (value = choice.text)}>
        Use this
      </Button>
    </div>
  {/each}
  {@render children?.()}
  <Textarea name="description" rows={4} aria-label="Description" bind:value />
  <div>
    <Button type="button" size="sm" variant="ghost" onclick={() => (value = "")}>Clear</Button>
  </div>
</fieldset>
