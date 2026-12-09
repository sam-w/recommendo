<!--
  @component
  A rating's stars in a row, filled with the current text colour and as tall as the text: three for
  God-tier down to one. Decorative: name it, e.g. by wrapping it in a Tip or putting the tier's
  name beside it.
-->
<script lang="ts">
  import { RATING_STARS, type Rating } from "#lib/rating.ts";

  let { rating, class: className }: { rating: Rating; class?: string } = $props();

  const count = $derived(RATING_STARS[rating]);
</script>

<svg
  viewBox="0 0 {24 * count} 24"
  fill="currentColor"
  aria-hidden="true"
  class={["inline-block h-[1em] w-auto", className]}
>
  {#each { length: count }, index (index)}
    <path
      transform="translate({24 * index} 0)"
      d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
    />
  {/each}
</svg>
