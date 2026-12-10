<!--
  @component
  A title's poster in a thin brass frame, or a blank placeholder when there is no image or it fails
  to load. Always 2:3, so the card doesn't shift when it loads; other shapes are cropped to fit.
  `width` is in pixels; `mobileWidth`, if set, replaces it below the `sm` breakpoint.
-->
<script lang="ts">
  import { posterSrcset } from "./poster.ts";

  let {
    src,
    width = 92,
    mobileWidth,
    class: className,
  }: {
    src: string | null | undefined;
    width?: number;
    mobileWidth?: number;
    class?: string;
  } = $props();

  // Tailwind's `sm` breakpoint, 40rem.
  const sizes = $derived(
    mobileWidth === undefined ? `${width}px` : `(width < 40rem) ${mobileWidth}px, ${width}px`,
  );

  // Offline, posters that weren't cached fail; a new src gets its own try.
  let failedSrc = $state<string>();
</script>

<div
  class={[
    "w-(--poster-width) shrink-0 self-start overflow-hidden rounded-sm bg-wood-800 p-0.5 shadow-[0_4px_10px_rgb(0_0_0/0.45)] ring-1 ring-brass-600",
    mobileWidth !== undefined && "max-sm:w-(--poster-mobile-width)",
    className,
  ]}
  style:--poster-width="{width}px"
  style:--poster-mobile-width={mobileWidth === undefined ? undefined : `${mobileWidth}px`}
>
  {#if src && src !== failedSrc}
    <img
      {src}
      srcset={posterSrcset(src)}
      {sizes}
      alt=""
      {width}
      height={Math.round(width * 1.5)}
      loading="lazy"
      referrerpolicy="no-referrer"
      onerror={() => (failedSrc = src)}
      class="block aspect-2/3 w-full object-cover"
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
