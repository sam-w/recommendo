<!--
  @component
  A small ticket-stub label, linked when `href` is set. `tone` picks the colour: `free` for free
  services, `subscription` for paid ones, `plain` for anything else.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    tone = "plain",
    href,
    children,
    class: className,
  }: {
    tone?: "free" | "subscription" | "plain";
    href?: string | null;
    children: Snippet;
    class?: string;
  } = $props();

  const tones = {
    free: "border-mystic-800 bg-mystic-600 text-white",
    subscription: "border-burgundy-950 bg-burgundy-700 text-parchment-50",
    plain: "border-wood-700 bg-wood-600 text-parchment-50",
  };
  // Only linked badges react to hover, so plain ones don't look clickable.
  const hovers = {
    free: "hover:bg-mystic-800",
    subscription: "hover:bg-burgundy-800",
    plain: "hover:bg-wood-700",
  };
  const classes = $derived([
    "inline-flex items-center rounded-sm border border-dashed px-2 py-0.5 text-xs font-semibold tracking-wide whitespace-nowrap no-underline",
    tones[tone],
    className,
  ]);
</script>

{#if href}
  <a {href} rel="noreferrer" class={[classes, hovers[tone], "hover:text-white"]}
    >{@render children()}</a
  >
{:else}
  <span class={classes}>{@render children()}</span>
{/if}
