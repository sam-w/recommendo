<!--
  @component
  A strip across the top of the screen saying a newer version of the app is deployed, with a button
  that calls `onupdate`. It sticks to the top while the page scrolls.
-->
<script lang="ts">
  import Button from "./Button.svelte";

  let { onupdate, class: className }: { onupdate: () => unknown; class?: string } = $props();

  // Stays set: the update ends in a reload.
  let updating = $state(false);

  async function update() {
    updating = true;
    await onupdate();
  }
</script>

<div
  role="status"
  class={[
    "banner sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b border-brass-600/70 px-4 py-2 text-center text-sm text-parchment-100",
    className,
  ]}
>
  <p>A new version of recommendo is ready.</p>
  <Button type="button" size="sm" disabled={updating} onclick={update}>
    {updating ? "Updating…" : "Update"}
  </Button>
</div>

<style>
  /* A velvet strip, darker at the foot, lifted off the page by its shadow. */
  .banner {
    background: linear-gradient(var(--color-burgundy-800), var(--color-burgundy-900));
    box-shadow: 0 4px 12px rgb(0 0 0 / 0.6);
  }
</style>
