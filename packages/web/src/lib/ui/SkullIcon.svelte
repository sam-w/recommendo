<!--
  @component
  A skull, drawn in the current text colour at about the text's size. Marks destructive actions.
-->
<script lang="ts">
  let { class: className }: { class?: string } = $props();
</script>

<svg
  viewBox="0 0 24 24"
  fill="currentColor"
  aria-hidden="true"
  class={["size-[1.15em] shrink-0", className]}
>
  <path
    fill-rule="evenodd"
    d="M12 2C7 2 3.5 5.6 3.5 10.2c0 2.7 1.2 4.6 3 5.8V19a1 1 0 0 0 1 1h1.2v-1.6a.75.75 0 0 1 1.5 0V20h1.05v-1.6a.75.75 0 0 1 1.5 0V20h1.05v-1.6a.75.75 0 0 1 1.5 0V20h1.2a1 1 0 0 0 1-1v-3c1.8-1.2 3-3.1 3-5.8C20.5 5.6 17 2 12 2Zm-3.5 7.2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 13.6l-1.2 2.2h2.4L12 13.6Z"
  />
</svg>
