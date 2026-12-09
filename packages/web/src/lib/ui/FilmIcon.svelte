<!--
  @component
  A clapperboard in TvIcon's wood-type style: the same spurred, slab-based frame, with the clapper
  raised, its stripes cut down from the top edge and its free end forked. Filled with the current
  text colour at about the text's size. Stands for movies.

  One path, so translucent ink doesn't darken where parts overlap; the board's opening is wound the
  other way to cut it out.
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
    d="M8 22L42 22L42 29L43.8 31.5L42 34L42 39L43.8 39L43.8 41L6.2 41L6.2 39L8 39L8 34L6.2 31.5L8 29ZM12 35.9L11.2 37.8L13.1 37L36.9 37L38.8 37.8L38 35.9L38 27.1L38.8 25.2L36.9 26L13.1 26L11.2 25.2L12 27.1ZM6.55 14.58L17.02 11.97L16.12 16.62L20.39 15.56L21.29 10.9L27.11 9.45L26.21 14.11L30.47 13.04L31.38 8.38L38.56 6.59L37.15 10.04L40.01 12.41L8 20.4ZM8 20L11 20L11 22.5L8 22.5Z"
  />
</svg>
