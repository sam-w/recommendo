<!--
  @component
  A television set in the signs' wood-type style: a square-cornered set with aerials, pointed spurs,
  a slab base and ink-trap notches in the screen. Filled with the current text colour at about the
  text's size. Stands for TV content.

  One path, so translucent ink doesn't darken where parts overlap; the screen is wound the other
  way to cut it out.
-->
<script lang="ts">
  let { class: className }: { class?: string } = $props();
</script>

<svg
  viewBox="0 0 48 48"
  fill="currentColor"
  aria-hidden="true"
  class={["size-[1.15em] shrink-0", className]}
>
  <path
    d="M6 16L42 16L42 25.5L43.8 28L42 30.5L42 38L43.8 38L43.8 40L4.2 40L4.2 38L6 38L6 30.5L4.2 28L6 25.5ZM10 34.9L9.2 36.8L11.1 36L36.9 36L38.8 36.8L38 34.9L38 21.1L38.8 19.2L36.9 20L11.1 20L9.2 19.2L10 21.1ZM22.62 17L14.18 6.57L16.82 4.43L23.4 12.5L24 14.6L24.6 12.5L31.18 4.43L33.82 6.57L25.38 17Z"
  />
</svg>
