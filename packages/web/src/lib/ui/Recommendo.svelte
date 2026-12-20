<!--
  @component
  The Amazing Recommend-o, the fortune-telling machine, in a spotlight that throws his shadow on the
  backdrop and the floor. Size it with `class` (e.g. `w-56`); the height follows.

  Animate `--vanish` from 0 to 1 on him or an ancestor to make him vanish: the dark closes in until
  only his eyes are left.
-->
<script lang="ts">
  import small from "#lib/assets/recommendo-himself-440.avif";
  import large from "#lib/assets/recommendo-himself-878.avif";
  import fallback from "#lib/assets/recommendo-himself.webp";

  let { class: className }: { class?: string } = $props();
</script>

<span class={["recommendo relative inline-block", className]}>
  <span class="vignette">
    <!-- A layer of its own, painted once, so only the mask is repainted as he vanishes. -->
    <span class="block will-change-transform">
      <span class="spotlight" aria-hidden="true"></span>
      <span class="floor" aria-hidden="true"></span>
      <!-- At the top of every page, so he loads first. `sizes` is his largest width, from the
           layout; the 878px image is the source's full resolution, for 2-3x screens. The WebP, at
           640px, is for browsers without AVIF. -->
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
  </span>
</span>

<style>
  @property --vanish {
    syntax: "<number>";
    inherits: true;
    initial-value: 0;
  }

  /* Lengths inside are in `cqw`, hundredths of his width, so the vignette scales with him. */
  .recommendo {
    container-type: inline-size;
  }

  /* A mask clips everything outside its element's box, so this box reaches past his edges to keep
     the spotlight and shadows. The mask is a circle centred just below his eyes: solid out to
     `--solid`, then easing out over five times that, along a smoothstep curve so the fade has no
     hard start or end. At 0 its solid part just reaches his bottom corners, so he's whole and the
     dark starts closing in at once. It shrinks fastest at first, and at 1 only his eyes are left. */
  .vignette {
    --centre-x: 126.4cqw; /* 75cqw of padding + 51.4% of his width, between his eyes */
    --centre-y: 88.7cqw; /* 30cqw of padding + 39.8% of his height, which is 147.6cqw */
    --solid: calc(104cqw * pow(0.0221, pow(var(--vanish), 0.7))); /* 104cqw down to 2.3cqw */
    display: block;
    margin: -30cqw -75cqw;
    padding: 30cqw 75cqw;
    mask-image: radial-gradient(
      circle calc(var(--solid) * 6) at var(--centre-x) var(--centre-y),
      #000 16.7%,
      rgb(0 0 0 / 0.84) 37.5%,
      rgb(0 0 0 / 0.5) 58.3%,
      rgb(0 0 0 / 0.16) 79.2%,
      transparent
    );
  }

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
