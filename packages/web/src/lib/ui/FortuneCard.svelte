<!--
  @component
  A fortune card from Recommend-o: a `Card` ruled with a double frame, a small starred line above a
  playbill heading, then its contents. Other attributes pass to the card.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import Card from "./Card.svelte";

  let {
    kicker,
    heading,
    headingId,
    children,
    ...rest
  }: HTMLAttributes<HTMLElement> & {
    /** The line above the heading. */
    kicker: string;
    heading: Snippet;
    /** For naming a dialog or region by the heading. */
    headingId?: string;
    children: Snippet;
  } = $props();
</script>

<Card {...rest}>
  <div
    class="flex h-full flex-col rounded-[2px] border-4 border-double border-(--accent)/35 px-4 pt-3 pb-4"
  >
    <p class="text-center font-mono text-xs tracking-widest text-balance uppercase opacity-70">
      ✦ {kicker} ✦
    </p>
    <h2 id={headingId} class="mt-1 text-center font-display text-2xl">{@render heading()}</h2>
    {@render children()}
  </div>
</Card>
