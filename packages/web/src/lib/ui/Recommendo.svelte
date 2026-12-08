<!--
  @component
  The Amazing Recommend-o, the fortune-telling machine, in a spotlight that throws his shadow on the
  backdrop and the floor. Size it with `class` (e.g. `w-56`); the height follows.
-->
<script lang="ts">
  import small from "#lib/assets/recommendo-himself-440.avif";
  import large from "#lib/assets/recommendo-himself-878.avif";
  import fallback from "#lib/assets/recommendo-himself.webp";

  let { class: className }: { class?: string } = $props();
</script>

<span class={["relative inline-block", className]}>
  <span class="spotlight" aria-hidden="true"></span>
  <span class="floor" aria-hidden="true"></span>
  <!-- At the top of every page, so he loads first. `sizes` is his largest width, from the layout;
       the 878px image is the source's full resolution, for 2-3x screens. The WebP, at 640px, is
       for browsers without AVIF. -->
  <picture class="contents">
    <source
      srcset="{small} 440w, {large} 878w"
      sizes="(min-width: 40rem) 416px, 280px"
      type="image/avif"
    />
    <img
      src={fallback}
      alt="The Amazing Recommend-o, a fortune-telling machine"
      width="878"
      height="1296"
      fetchpriority="high"
      class="machine relative block h-auto w-full"
    />
  </picture>
</span>

<style>
  .machine {
    filter: drop-shadow(0 0 36px rgb(236 190 85 / 0.22)) drop-shadow(0 4px 6px rgb(0 0 0 / 0.6))
      drop-shadow(14px 26px 22px rgb(0 0 0 / 0.8));
  }

  .spotlight {
    position: absolute;
    inset: -12% -70% -10%;
    background: radial-gradient(
      ellipse 50% 55% at 50% 48%,
      rgb(255 205 140 / 0.17),
      rgb(185 55 79 / 0.08) 55%,
      transparent 75%
    );
  }

  .floor {
    position: absolute;
    inset: auto -8% -14px;
    height: 36px;
    border-radius: 9999px;
    background: radial-gradient(closest-side, rgb(0 0 0 / 0.9), rgb(0 0 0 / 0.5) 55%, transparent);
  }
</style>
