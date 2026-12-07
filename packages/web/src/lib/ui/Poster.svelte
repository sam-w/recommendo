<!--
  @component
  A show's poster in a thin brass frame, or a blank placeholder when there is no image.
-->
<script lang="ts">
  let {
    src,
    width = 92,
    class: className,
  }: { src: string | null | undefined; width?: number; class?: string } = $props();
</script>

<div
  class={[
    "shrink-0 self-start overflow-hidden rounded-sm bg-wood-800 p-0.5 shadow-[0_4px_10px_rgb(0_0_0/0.45)] ring-1 ring-brass-600",
    className,
  ]}
  style:width="{width}px"
>
  {#if src}
    <img
      {src}
      alt=""
      {width}
      loading="lazy"
      referrerpolicy="no-referrer"
      class="block h-auto w-full"
    />
  {:else}
    <div
      class="flex aspect-2/3 w-full items-center justify-center bg-night-800 text-2xl text-brass-600"
      aria-hidden="true"
    >
      ★
    </div>
  {/if}
</div>
