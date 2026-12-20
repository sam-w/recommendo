<!--
  @component
  The wooden billboard the list hangs on: planked boards in a dark frame ringed with mirror-backed lightbulbs.
  `title` is mounted as a sign across the top edge. `titleAside` is set at the right end of the
  sign's row, its top level with the sign's, e.g. a link to another list. `cover` is laid over the
  whole board: pass a full-size link or button to make all of it clickable.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Bulbs from "./Bulbs.svelte";

  let {
    title,
    titleAside,
    cover,
    children,
    class: className,
  }: {
    title?: Snippet;
    titleAside?: Snippet;
    cover?: Snippet;
    children: Snippet;
    class?: string;
  } = $props();

  // Corner radius in px, shared with the bulbs so their channel curves parallel to the frame.
  const RADIUS = 18;
  // How far the bulb centres sit in from the edges, in px. The title's middle is on this line.
  const INSET = 14;
</script>

<section
  class={["billboard relative p-6 sm:p-8", title && "mt-8", className]}
  style:border-radius="{RADIUS}px"
>
  <Bulbs inset={INSET} radius={RADIUS} cornerPull={2} />
  {#if title}
    <!-- The row's top sits on the bulb track (14px in, against 24px or 32px of padding), and the
         row moves up half the title's height, so the title's middle is on the track whatever its
         size. The half it leaves behind is the gap before the boards. -->
    <div class="relative z-10 -mt-2.5 flex -translate-y-1/2 justify-center sm:-mt-4.5">
      <div>{@render title()}</div>
      {#if titleAside}
        <!-- Out through the padding to the frame's edge. -->
        <div class="absolute top-0 -right-6 sm:-right-8">{@render titleAside()}</div>
      {/if}
    </div>
  {/if}
  <div class="boards relative rounded-sm p-3 sm:p-6">
    {@render children()}
  </div>
  {@render cover?.()}
</section>

<style>
  .billboard {
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.06), transparent 30%), var(--color-wood-900);
    /* Frame edges; layered drop shadow; a shadow cast upward onto Recommend-o as the board slides
       over him; warm light from the bulbs on the backdrop. */
    box-shadow:
      inset 0 0 0 2px var(--color-wood-700),
      inset 0 0 0 4px var(--color-wood-950),
      0 1px 2px rgb(0 0 0 / 0.6),
      0 10px 18px -4px rgb(0 0 0 / 0.65),
      0 40px 70px -12px rgb(0 0 0 / 0.9),
      0 -16px 36px -8px rgb(0 0 0 / 0.75),
      0 0 90px -10px rgb(236 190 85 / 0.16);
  }

  .boards {
    background:
      /* plank seams */
      repeating-linear-gradient(
        180deg,
        transparent 0 116px,
        rgb(0 0 0 / 0.45) 116px 118px,
        rgb(255 255 255 / 0.05) 118px 119px,
        transparent 119px 120px
      ),
      /* grain */
      repeating-linear-gradient(
          178deg,
          transparent 0 5px,
          rgb(0 0 0 / 0.09) 5px 6px,
          transparent 6px 13px,
          rgb(255 255 255 / 0.03) 13px 14px,
          transparent 14px 23px
        ),
      linear-gradient(
        90deg,
        rgb(0 0 0 / 0.25),
        transparent 12%,
        transparent 88%,
        rgb(0 0 0 / 0.25)
      ),
      var(--color-wood-700);
    box-shadow:
      inset 0 2px 12px rgb(0 0 0 / 0.7),
      inset 0 0 0 1px rgb(0 0 0 / 0.5);
  }
</style>
