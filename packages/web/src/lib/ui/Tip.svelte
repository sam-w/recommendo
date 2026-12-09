<!--
  @component
  Explains its content, e.g. an icon, with `label` in a small bubble above it. The bubble shows on
  hover, on keyboard focus, and on a tap, since touch screens can't hover; tapping again, tapping
  elsewhere or Escape hides it. The content should be decorative: the button is named by `label`.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { on } from "svelte/events";

  let {
    label,
    children,
    class: className,
  }: { label: string; children: Snippet; class?: string } = $props();

  let open = $state(false);
  let root = $state<HTMLElement>();

  // Listens only while open, as a list can have a tip on every card.
  $effect(() => {
    if (!open) return;
    const offOutside = on(window, "pointerdown", (event) => {
      if (!(event.target instanceof Node && root?.contains(event.target))) open = false;
    });
    const offEscape = on(window, "keydown", (event) => {
      if (event.key === "Escape") open = false;
    });
    return () => {
      offOutside();
      offEscape();
    };
  });
</script>

<span bind:this={root} class={["tip relative inline-block", { open }, className]}>
  <button type="button" aria-label={label} class="block cursor-help" onclick={() => (open = !open)}>
    {@render children()}
  </button>
  <span
    aria-hidden="true"
    class="bubble pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded-sm px-1.5 py-0.5 font-serif text-xs font-normal tracking-normal whitespace-nowrap"
  >
    {label}
  </span>
</span>

<style>
  /* The card's colours swapped, so it stands out in either card theme. */
  .bubble {
    background: var(--card-ink, var(--color-ink));
    color: var(--card-bg, var(--color-parchment-100));
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.35);
    visibility: hidden;
    opacity: 0;
    transition:
      opacity 120ms,
      visibility 120ms;
  }

  .open .bubble,
  .tip:has(:focus-visible) .bubble {
    visibility: visible;
    opacity: 1;
  }

  /* Touch screens keep :hover after a tap, so only real hovering shows it this way. */
  @media (hover: hover) {
    .tip:hover .bubble {
      visibility: visible;
      opacity: 1;
    }
  }
</style>
