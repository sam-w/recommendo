<!--
  @component
  The page frame: burgundy curtains drawn back on either side, held by brass tiebacks, with a
  scalloped valance across the top. Content is padded clear of the curtains. With `curtains` off, it
  is a bare dark stage.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { curtains = true, children }: { curtains?: boolean; children: Snippet } = $props();
</script>

<div class={["stage relative min-h-dvh overflow-x-clip", !curtains && "bare"]}>
  {#if curtains}
    <div class="valance" aria-hidden="true"></div>
    <div class="curtain left" aria-hidden="true">
      <span class="drape animate-sway"></span>
      <span class="tieback"></span>
    </div>
    <div class="curtain right" aria-hidden="true">
      <span class="drape animate-sway"></span>
      <span class="tieback"></span>
    </div>
  {/if}

  <div class="stage-content relative">
    {@render children()}
  </div>
</div>

<style>
  .stage {
    --curtain-width: clamp(24px, 10vw, 160px);
  }

  .stage.bare {
    --curtain-width: 0px;
  }

  /* Clear the curtains at their widest, at the top. */
  .stage-content {
    padding-inline: calc(var(--curtain-width) + 16px);
    padding-top: 56px;
  }

  .curtain {
    position: fixed;
    top: 0;
    bottom: 0;
    width: var(--curtain-width);
    z-index: 20;
    pointer-events: none;
    filter: drop-shadow(6px 0 14px rgb(0 0 0 / 0.7));
  }

  .curtain.left {
    left: 0;
  }

  .curtain.right {
    right: 0;
    scale: -1 1;
  }

  .drape {
    position: absolute;
    inset: 0;
    transform-origin: top center;
    background:
      linear-gradient(
        180deg,
        rgb(0 0 0 / 0.35),
        transparent 18%,
        transparent 70%,
        rgb(0 0 0 / 0.6)
      ),
      repeating-linear-gradient(
        90deg,
        var(--color-burgundy-950) 0,
        var(--color-burgundy-800) 9px,
        var(--color-burgundy-600) 16px,
        var(--color-burgundy-700) 22px,
        var(--color-burgundy-900) 30px,
        var(--color-burgundy-950) 36px
      );
    /* Drawn back: full width at the top, gathered at the tieback, flaring out to the floor. */
    clip-path: polygon(
      0% 0%,
      100% 0%,
      100% 8%,
      99% 12%,
      97% 16%,
      95% 20%,
      93% 24%,
      89% 28%,
      85% 32%,
      80% 36%,
      74% 40%,
      67% 44%,
      59% 48%,
      51% 52%,
      43% 56%,
      38% 58%,
      41% 60%,
      48% 64%,
      54% 68%,
      60% 72%,
      65% 76%,
      70% 80%,
      74% 84%,
      78% 88%,
      80% 92%,
      82% 96%,
      82% 100%,
      0% 100%
    );
  }

  .tieback {
    position: absolute;
    top: 57%;
    left: 0;
    width: 42%;
    height: 10px;
    border-radius: 0 9999px 9999px 0;
    background: linear-gradient(
      180deg,
      var(--color-brass-200),
      var(--color-brass-500) 50%,
      var(--color-brass-700)
    );
    box-shadow: 0 3px 6px rgb(0 0 0 / 0.6);
  }

  .valance {
    position: absolute;
    inset: 0 0 auto;
    height: 64px;
    z-index: 30;
    background:
      linear-gradient(180deg, transparent 60%, rgb(0 0 0 / 0.4)),
      repeating-linear-gradient(
        90deg,
        var(--color-burgundy-900) 0,
        var(--color-burgundy-700) 14px,
        var(--color-burgundy-600) 22px,
        var(--color-burgundy-900) 40px
      );
    border-top: 6px solid var(--color-wood-900);
    /* Scalloped hem: a solid band with a row of half-circles below it. */
    mask:
      linear-gradient(#000 0 0) top / 100% calc(100% - 20px) no-repeat,
      radial-gradient(circle 20px at 50% 0, #000 98%, transparent 100%) bottom / 40px 20px repeat-x;
  }

  .valance::after {
    content: "";
    position: absolute;
    inset: auto 0 20px;
    height: 4px;
    background: linear-gradient(
      180deg,
      var(--color-brass-200),
      var(--color-brass-500),
      var(--color-brass-700)
    );
  }
</style>
