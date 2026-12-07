<!--
  @component
  A labelled form control: the label wraps `children`, with an optional hint or error beneath.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    label,
    hint,
    error,
    children,
    class: className,
  }: { label: string; hint?: string; error?: string; children: Snippet; class?: string } = $props();
</script>

<div class={["flex flex-col gap-1.5", className]}>
  <label class="flex flex-col gap-1.5">
    <span class="text-sm font-semibold tracking-wide">{label}</span>
    {@render children()}
  </label>
  {#if error}
    <p class="text-sm font-medium text-red-400 in-[.card]:text-(--card-error)">{error}</p>
  {:else if hint}
    <p class="text-sm opacity-75">{hint}</p>
  {/if}
</div>
