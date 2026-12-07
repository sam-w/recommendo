<!--
  @component
  A ring of marquee lightbulbs set in a mirror-backed channel. Place inside a `relative` box; the
  bulb centres sit `inset` px in from its edges and their light spills over the whole box.
  Following the card theme, they burn steadily in light mode; in dark mode they run dimmer and
  alternate bulbs chase, cooling to an orange glow as they go out.
-->
<script lang="ts">
  import { bulbPositions, flickerTiming, outward, type Bulb } from "./bulbs.ts";

  let {
    inset = 8,
    spacing = 28,
    size = 10,
    channel,
    animated = true,
  }: {
    inset?: number;
    spacing?: number;
    size?: number;
    /** Width of the mirrored channel. Defaults to a little wider than the bulbs. */
    channel?: number;
    animated?: boolean;
  } = $props();

  // contentRect keeps fractional sizes; clientWidth/Height round, which would shift the far-edge
  // bulbs off the channel's centre line.
  let rect: DOMRectReadOnly | undefined = $state();
  const width = $derived(rect?.width ?? 0);
  const height = $derived(rect?.height ?? 0);
  const bulbs = $derived(bulbPositions(width, height, spacing));
  const channelWidth = $derived(channel ?? Math.round(size * 1.8));
  // Different for each ring, so two rings on a page don't flicker in step.
  const seed = Math.floor(Math.random() * 2 ** 31);

  /** One radial gradient per bulb of the given parity, each `x`, `y` moved by `shift`. */
  function lightLayer(
    parity: number,
    radius: string,
    stops: string,
    shift: (bulb: Bulb) => Bulb,
  ): string {
    const layers = bulbs
      .filter((_, index) => index % 2 === parity)
      .map((bulb) => {
        const { x, y } = shift(bulb);
        return `radial-gradient(circle ${radius} at ${x}px ${y}px var(--interp,), var(${stops}))`;
      });
    return layers.join(", ") || "none";
  }

  // The spill layers cover the host box, so bulb positions move out by `inset`.
  const spill = (parity: number) =>
    lightLayer(parity, "var(--reach)", "--spill", ({ x, y }) => ({ x: x + inset, y: y + inset }));

  // The mirror layers sit half a channel further out than the bulbs. Each reflection is centred
  // behind its bulb: with the bulb millimetres from the glass, parallax shifts it by under a pixel.
  const reflection = (parity: number) =>
    lightLayer(parity, `${Math.round(spacing * 1.2)}px`, "--reflection", ({ x, y }) => ({
      x: x + channelWidth / 2,
      y: y + channelWidth / 2,
    }));
</script>

<div
  class={["lights", animated && "animated"]}
  style:inset="{inset}px"
  style:--inset="{inset}px"
  style:--size="{size}px"
  style:--channel="{channelWidth}px"
  style:--reach="{Math.round(spacing * 1.9)}px"
  bind:contentRect={rect}
  aria-hidden="true"
>
  <div class="mirror">
    <div class="reflection" style:background-image={reflection(0)}></div>
    <div class="reflection odd" style:background-image={reflection(1)}></div>
  </div>
  <div class="lips"></div>
  {#each bulbs as bulb, index (index)}
    {@const out = outward(bulb, width, height)}
    {@const flicker = flickerTiming(seed, index)}
    <span
      class={["bulb", index % 2 && "odd", out.x !== 0 && out.y === 0 && "upright"]}
      style:left="{bulb.x}px"
      style:top="{bulb.y}px"
      style:--flicker-period="{flicker.period.toFixed(2)}s"
      style:--flicker-phase="{(-flicker.phase).toFixed(2)}s"
    ></span>
  {/each}
  <div class="spill" style:background-image={spill(0)}></div>
  <div class="spill odd" style:background-image={spill(1)}></div>
</div>

<style>
  /* How lit each half of the chase is, from 0 (cold) to 1 (full). Registering them lets the
     chase animation fade them; browsers without @property switch them on and off instead. */
  @property --lit-a {
    syntax: "<number>";
    inherits: true;
    initial-value: 1;
  }

  @property --lit-b {
    syntax: "<number>";
    inherits: true;
    initial-value: 1;
  }

  /* sRGB colours here; the @supports block below swaps in wide-gamut ones for the glass and
     reflections. */
  .lights {
    --lit-a: 1;
    --lit-b: 1;
    /* How bright the bulbs run, scaling their glow and the light they throw. */
    --dim: 1;
    --spill:
      rgb(255 214 150 / 0.75) 0, rgb(255 196 120 / 0.6) calc(var(--size) * 0.8),
      rgb(255 170 90 / 0.32) 24%, rgb(238 136 52 / 0.12) 48%, transparent 80%;
    --reflection:
      rgb(255 240 210 / 0.9) 0, rgb(255 218 150 / 0.8) calc(var(--size) * 0.5),
      rgb(250 175 85 / 0.45) calc(var(--size) * 0.75), rgb(246 158 70 / 0.2) 45%,
      rgb(214 116 40 / 0.06) 80%, transparent;

    position: absolute;
    pointer-events: none;
  }

  /* Light theme: always lit at full brightness. Dark theme (picked, or following the device on
     Auto): dimmed, and chasing unless the device asks for reduced motion. */
  :global([data-card-theme="dark"]) .lights {
    --dim: 0.7;
  }

  @media (prefers-color-scheme: dark) {
    :global([data-card-theme="system"]) .lights {
      --dim: 0.7;
    }
  }

  .animated {
    animation-duration: 2.4s;
    animation-timing-function: linear;
    animation-delay:
      0s,
      -1.2s;
    animation-iteration-count: infinite;
  }

  @media (prefers-reduced-motion: no-preference) {
    :global([data-card-theme="dark"]) .animated {
      animation-name: chase-a, chase-b;
    }
  }

  @media (prefers-reduced-motion: no-preference) and (prefers-color-scheme: dark) {
    :global([data-card-theme="system"]) .animated {
      animation-name: chase-a, chase-b;
    }
  }

  /* Incandescent bulbs don't snap: the filament takes ~70ms to heat and ~120ms to fade. */
  @keyframes chase-a {
    0%,
    46% {
      --lit-a: 1;
      animation-timing-function: ease-out;
      animation-timing-function: linear(
        0,
        0.3 5%,
        0.52 12%,
        0.7 22%,
        0.83 35%,
        0.92 52%,
        0.97 72%,
        1
      );
    }
    51%,
    97% {
      --lit-a: 0.05;
      animation-timing-function: ease-out;
      animation-timing-function: linear(0, 0.45 10%, 0.75 25%, 0.9 45%, 0.97 70%, 1);
    }
    100% {
      --lit-a: 1;
    }
  }

  @keyframes chase-b {
    0%,
    46% {
      --lit-b: 1;
      animation-timing-function: ease-out;
      animation-timing-function: linear(
        0,
        0.3 5%,
        0.52 12%,
        0.7 22%,
        0.83 35%,
        0.92 52%,
        0.97 72%,
        1
      );
    }
    51%,
    97% {
      --lit-b: 0.05;
      animation-timing-function: ease-out;
      animation-timing-function: linear(0, 0.45 10%, 0.75 25%, 0.9 45%, 0.97 70%, 1);
    }
    100% {
      --lit-b: 1;
    }
  }

  /* The channel's backing: old silvered glass, dark where it reflects the room. Without
     mask-composite it is a plain dark band. */
  .mirror {
    position: absolute;
    inset: calc(var(--channel) / -2);
    border: var(--channel) solid #1d1916;
    border-radius: 3px;
  }

  .reflection {
    display: none;
  }

  @supports (mask-composite: exclude) {
    .mirror {
      border: none;
      padding: var(--channel);
      background:
        linear-gradient(
          100deg,
          transparent 20%,
          rgb(255 255 255 / 0.08) 35%,
          transparent 45%,
          rgb(255 255 255 / 0.06) 70%,
          transparent 80%
        ),
        linear-gradient(160deg, #47423d, #1c1917 35%, #322d29 60%, #12100e);
      mask:
        linear-gradient(#000 0 0) content-box,
        linear-gradient(#000 0 0);
      mask-composite: exclude;
    }

    .reflection {
      display: block;
      position: absolute;
      inset: 0;
      mix-blend-mode: screen;
      mix-blend-mode: plus-lighter;
      opacity: calc(var(--lit-a) * var(--lit-a) * var(--dim));
    }

    .reflection.odd {
      opacity: calc(var(--lit-b) * var(--lit-b) * var(--dim));
    }
  }

  /* The channel's edges: shadowed on the outer lip, catching a little light on the inner. */
  .lips,
  .lips::after {
    position: absolute;
    border-radius: 3px;
  }

  .lips {
    inset: calc(var(--channel) / -2);
    box-shadow:
      inset 0 0 0 1px rgb(0 0 0 / 0.6),
      inset 0 2px 3px rgb(0 0 0 / 0.75),
      0 1px 0 rgb(255 225 170 / 0.08);
  }

  .lips::after {
    content: "";
    inset: var(--channel);
    border-radius: 2px;
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.6),
      0 -1px 2px rgb(0 0 0 / 0.55),
      inset 0 1px 0 rgb(255 225 170 / 0.08);
  }

  /* A clear glass globe. The bulb itself is the cold glass, ::before the orange glow of a
     cooling filament and ::after the white heat of a lit one. As --lit falls, the white fades
     faster than the orange, so a bulb going out reddens before it darkens. */
  .bulb {
    --lit: var(--lit-a);

    position: absolute;
    width: var(--size);
    height: var(--size);
    translate: -50% -50%;
    border-radius: 50%;
    /* An unlit bulb's neighbours are lit, so it catches them as soft warm glints on the sides
       facing them: left and right along the top and bottom, above and below up the sides. */
    --glint-size: 13% 26%;
    --glint-a: 16% 47%;
    --glint-b: 84% 47%;

    /* Glints, a faint sheen from above, the filament, then the globe: nearly clear, with a
       soft rim where the glass curves away. */
    background:
      radial-gradient(
        ellipse var(--glint-size) at var(--glint-a),
        rgb(255 226 178 / 0.55),
        transparent
      ),
      radial-gradient(
        ellipse var(--glint-size) at var(--glint-b),
        rgb(255 214 160 / 0.4),
        transparent
      ),
      radial-gradient(ellipse 50% 32% at 46% 24%, rgb(255 240 222 / 0.14), transparent),
      radial-gradient(ellipse 18% 3.5% at 51% 55%, rgb(255 150 70 / 0.3), transparent),
      radial-gradient(
        circle,
        rgb(20 16 13 / 0.22) 0 50%,
        rgb(48 40 34 / 0.35) 74%,
        rgb(175 160 140 / 0.3) 90%,
        rgb(70 58 48 / 0.2)
      );
    box-shadow: 0 0.5px 2px rgb(0 0 0 / 0.35);
  }

  .bulb.upright {
    --glint-size: 26% 13%;
    --glint-a: 47% 16%;
    --glint-b: 47% 84%;
  }

  .bulb.odd {
    --lit: var(--lit-b);
  }

  .bulb::before,
  .bulb::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }

  .bulb::before {
    opacity: min(1, var(--lit) * 2);
    background: radial-gradient(
      circle at 50% 54%,
      #ffd27a 0 15%,
      #f2a23a 42%,
      rgb(200 98 26 / 0.65) 72%,
      rgb(150 60 15 / 0.2)
    );
  }

  /* Lit, the glass is overexposed: its edge melts into the glare spilling past it. */
  .bulb::after {
    opacity: calc(var(--lit) * var(--lit) * var(--dim));
    background: radial-gradient(
      circle at 50% 52%,
      #fffef8 0 18%,
      #fff2c8 35%,
      #ffdb8a 58%,
      #ffc664 76%,
      rgb(250 168 70 / 0.7) 90%,
      rgb(240 140 50 / 0.35)
    );
    box-shadow:
      0 0 calc(var(--size) * 0.3) calc(var(--size) * 0.15) rgb(255 220 150 / 0.7),
      0 0 calc(var(--size) * 1.2) calc(var(--size) * 0.2) rgb(255 170 70 / 0.35);
  }

  /* Now and then a lit bulb's supply wavers: it flares 15% brighter, sags 15% dimmer and
     settles, over about 300ms. It scales only the lit glass and its glare, so an unlit bulb
     shows nothing. Each bulb has its own period and phase (set inline), so they flicker apart. */
  @media (prefers-reduced-motion: no-preference) {
    .animated .bulb::after {
      animation-name: flicker;
      animation-duration: var(--flicker-period, 10s);
      animation-delay: var(--flicker-phase, 0s);
      animation-timing-function: ease-in-out;
      animation-iteration-count: infinite;
    }
  }

  @keyframes flicker {
    0%,
    97% {
      filter: brightness(1);
    }
    97.6% {
      filter: brightness(1.15);
    }
    98.6% {
      filter: brightness(0.85);
    }
    100% {
      filter: brightness(1);
    }
  }

  /* Light thrown onto everything around. color-dodge scales what is beneath rather than adding
     to it, as light does to a surface: dark grain stays dark and pale wood glows. Above the
     host's content (z-index 1) so it falls on that too. */
  .spill {
    position: absolute;
    inset: calc(var(--inset) * -1);
    z-index: 1;
    border-radius: inherit;
    mix-blend-mode: color-dodge;
    opacity: calc(var(--lit-a) * var(--lit-a) * var(--dim));
    /* Its own layer, so fading it recomposites rather than repainting every gradient. */
    will-change: opacity;
  }

  .spill.odd {
    opacity: calc(var(--lit-b) * var(--lit-b) * var(--dim));
  }

  /* A mirror reflects rather than scatters, so the spill skips the channel: the box, less the
     channel's outer edge, plus its inner edge. */
  @supports (mask-composite: exclude) {
    .spill {
      --outer: calc(100% - 2 * (var(--inset) - var(--channel) / 2));
      --inner: calc(100% - 2 * (var(--inset) + var(--channel) / 2));

      mask-image: linear-gradient(#000 0 0), linear-gradient(#000 0 0), linear-gradient(#000 0 0);
      mask-size:
        100% 100%,
        var(--outer) var(--outer),
        var(--inner) var(--inner);
      mask-position: center;
      mask-repeat: no-repeat;
      mask-composite: exclude;
    }
  }

  /* Wide-gamut warm light, blended in a perceptual colour space so the falloff from white-hot to
     amber stays rich instead of going muddy. oklch colours beyond sRGB show on P3 screens and are
     mapped back on others. */
  @supports (color: color-mix(in oklab, red, blue)) and
    (background-image: radial-gradient(in oklab, red, blue)) {
    .lights {
      --interp: in oklab;
      --hot: oklch(98% 0.03 90);
      --warm: oklch(88% 0.15 78);
      --amber: oklch(78% 0.19 62);
      --ember: oklch(60% 0.2 42);
      --reflection:
        color-mix(in oklab, var(--hot) 90%, transparent) 0,
        color-mix(in oklab, var(--warm) 80%, transparent) calc(var(--size) * 0.5),
        color-mix(in oklab, var(--amber) 45%, transparent) calc(var(--size) * 0.75),
        color-mix(in oklab, var(--amber) 20%, transparent) 45%,
        color-mix(in oklab, var(--ember) 6%, transparent) 80%, transparent;
    }

    .bulb::before {
      background: radial-gradient(
        circle at 50% 54% in oklab,
        var(--warm) 0 15%,
        var(--amber) 42%,
        color-mix(in oklab, var(--ember) 65%, transparent) 72%,
        color-mix(in oklab, var(--ember) 20%, transparent)
      );
    }
  }
</style>
