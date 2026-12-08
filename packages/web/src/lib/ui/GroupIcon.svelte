<!--
  @component
  A list group's icon, e.g. a streaming service's logo, toned to old brass and set in a worn brass
  bezel so brand colours don't fight the theme, or an empty bezel when the logo fails to load.
  Decorative: put the group's name next to it.
  `size` is a CSS length; the default scales with the surrounding text.
-->
<script lang="ts">
  let {
    src,
    size = "1.5em",
    class: className,
  }: { src: string; size?: string; class?: string } = $props();

  // Offline, logos that weren't cached fail; a new src gets its own try.
  let failedSrc = $state<string>();
</script>

<span class={["bezel", className]} style:--size={size} aria-hidden="true">
  {#if src !== failedSrc}
    <img {src} alt="" loading="lazy" decoding="async" onerror={() => (failedSrc = src)} />
  {:else}
    <span class="blank"></span>
  {/if}
</span>

<style>
  .bezel {
    display: inline-block;
    flex: none;
    padding: 2px;
    border-radius: 6px;
    background:
      radial-gradient(ellipse 60% 50% at 85% 90%, rgb(100 150 115 / 0.6), transparent),
      radial-gradient(ellipse 50% 40% at 20% 15%, rgb(45 30 8 / 0.5), transparent),
      linear-gradient(160deg, #c9a456, #8f6a28 55%, #5e4413);
    box-shadow:
      inset 0 0 0 1px rgb(50 32 8 / 0.6),
      0 1px 2px rgb(0 0 0 / 0.6);
    vertical-align: middle;
  }

  img,
  .blank {
    display: block;
    width: var(--size);
    height: var(--size);
    border-radius: 4px;
  }

  .blank {
    background: var(--color-night-800);
  }

  img {
    /* Brand colours drained and warmed to brass; contrast kept so the mark still reads. */
    filter: grayscale(1) sepia(0.85) saturate(1.5) hue-rotate(-8deg) brightness(0.9) contrast(1.15);
  }
</style>
