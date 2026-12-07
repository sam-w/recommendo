<!--
  @component
  A ring of marquee lightbulbs. Place inside a `relative` box; the ring sits `inset` px in from its
  edges. Alternate bulbs flicker out of step, so the lights chase.
-->
<script lang="ts">
  import { bulbPositions } from "./bulbs.ts";

  let {
    inset = 8,
    spacing = 28,
    size = 10,
    animated = true,
  }: { inset?: number; spacing?: number; size?: number; animated?: boolean } = $props();

  let width = $state(0);
  let height = $state(0);
  const bulbs = $derived(bulbPositions(width, height, spacing));
</script>

<div
  class="pointer-events-none absolute"
  style:inset="{inset}px"
  bind:clientWidth={width}
  bind:clientHeight={height}
  aria-hidden="true"
>
  {#each bulbs as bulb, index (index)}
    <span
      class={["bulb", animated && "animate-flicker"]}
      style:left="{bulb.x}px"
      style:top="{bulb.y}px"
      style:--size="{size}px"
      style:animation-delay={index % 2 ? "-1.2s" : "0s"}
    ></span>
  {/each}
</div>

<style>
  .bulb {
    position: absolute;
    width: var(--size);
    height: var(--size);
    translate: -50% -50%;
    border-radius: 9999px;
    background: radial-gradient(
      circle at 40% 35%,
      #fffdf2 0 25%,
      var(--color-brass-200) 45%,
      var(--color-brass-500) 100%
    );
    box-shadow:
      0 0 4px 1px rgb(255 214 120 / 0.85),
      0 0 14px 3px rgb(236 190 85 / 0.35);
  }
</style>
