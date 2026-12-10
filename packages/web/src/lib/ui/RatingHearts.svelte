<!--
  @component
  A rating's anatomical hearts in a row, filled with the current text colour: three for God-tier
  down to one. Each heart is a little taller than the one before it, the first as tall as the text,
  and they share a vertical centre. Decorative: name it, e.g. by wrapping it in a Tip or putting the tier's
  name beside it.
-->
<script lang="ts">
  import { RATING_HEARTS, type Rating } from "#lib/rating.ts";
  import HeartIcon from "./HeartIcon.svelte";

  let { rating, class: className }: { rating: Rating; class?: string } = $props();

  const count = $derived(RATING_HEARTS[rating]);
</script>

<span aria-hidden="true" class={["inline-flex items-center gap-[0.2em]", className]}>
  {#each { length: count }, index (index)}
    <HeartIcon height="{1 + 0.12 * index}em" />
  {/each}
</span>
