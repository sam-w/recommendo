<!--
  @component
  A carnival sign: brass lettering on a burgundy board. Use for page titles and section headings;
  `level` picks the heading element, `size` the look. `lit` rings it with bulbs. `icon` is an image
  set before the lettering, e.g. a streaming service's logo on a group heading, and `count` follows
  it in the body font, e.g. the number of shows in the group. `footer` is set in the sign below the
  heading, e.g. a control for what the section shows.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Bulbs from "./Bulbs.svelte";
  import GroupIcon from "./GroupIcon.svelte";

  let {
    level = 2,
    size = "md",
    lit = false,
    icon,
    count,
    children,
    footer,
    class: className,
  }: {
    level?: 1 | 2 | 3 | 4;
    size?: "sm" | "md" | "lg";
    lit?: boolean;
    icon?: string | null;
    count?: number;
    children: Snippet;
    footer?: Snippet;
    class?: string;
  } = $props();

  const sizes = {
    sm: "px-5 py-2 text-lg sm:text-xl",
    md: "px-6 py-2.5 text-xl sm:text-2xl",
    lg: "px-8 py-4 text-2xl sm:text-4xl",
  };
  const tag = $derived(`h${level}`);
  // Corner radius of a lit sign in px, shared with the bulbs so their channel curves parallel to
  // the sign's edge.
  const LIT_RADIUS = 11.5;
</script>

{#snippet lettering()}
  <span class={["relative", icon && "inline-flex items-center gap-2.5 align-top"]}>
    {#if icon}<GroupIcon src={icon} class="-ml-3" />{/if}
    <span>
      {@render children()}{#if count !== undefined}<span
          class="font-serif text-[0.85em] text-parchment-200">&nbsp;({count})</span
        >{/if}
    </span>
  </span>
{/snippet}

<!-- With a footer, the sign is a box holding the heading, so the footer isn't part of it. -->
<svelte:element
  this={footer ? "div" : tag}
  class={[
    "marquee relative inline-block text-center font-display leading-tight font-normal tracking-wide text-brass-300",
    sizes[size],
    lit ? "lit" : "rounded-md",
    className,
  ]}
  style:border-radius={lit ? `${LIT_RADIUS}px` : undefined}
>
  {#if lit}<Bulbs inset={8} spacing={22} size={7} radius={LIT_RADIUS} cornerPull={2} />{/if}
  {#if footer}
    <svelte:element this={tag} class="relative">{@render lettering()}</svelte:element>
    <div class="relative mt-2.5 flex justify-center">{@render footer()}</div>
  {:else}
    {@render lettering()}
  {/if}
</svelte:element>

<style>
  .marquee {
    background:
      radial-gradient(ellipse at 50% 0%, rgb(255 255 255 / 0.12), transparent 60%),
      linear-gradient(180deg, var(--color-burgundy-700), var(--color-burgundy-900));
    box-shadow:
      inset 0 0 0 2px var(--color-brass-600),
      inset 0 0 0 4px var(--color-burgundy-950),
      0 6px 18px rgb(0 0 0 / 0.6);
    text-shadow:
      0 1px 0 var(--color-burgundy-950),
      0 0 12px rgb(236 190 85 / 0.45);
  }

  .lit {
    padding-inline: calc(var(--spacing) * 10);
    padding-block: calc(var(--spacing) * 5);
  }
</style>
