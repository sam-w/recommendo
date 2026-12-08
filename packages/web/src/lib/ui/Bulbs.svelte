<!--
  @component
  A ring of marquee lightbulbs set in a mirror-backed channel. Place inside a `relative` box; the
  bulb centres sit `inset` px in from its edges and their light spills over the whole box and
  onto whatever lies just outside it.
  Following the card theme, they burn steadily in light mode; in dark mode they run dimmer and
  alternate bulbs chase, cooling to an orange glow as they go out. Their theme is the `--bulb-*`
  variables in app.css.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    bulbPositions,
    bulbsIn,
    lightBands,
    outward,
    pullCorners,
    randomWait,
    roundedRectPath,
    type Band,
    type Bulb,
  } from "./bulbs.ts";

  let {
    inset = 8,
    spacing = 28,
    size = 10,
    channel,
    radius = 0,
    cornerPull = 0,
    animated = true,
  }: {
    inset?: number;
    spacing?: number;
    size?: number;
    /** Width of the mirrored channel. Defaults to a little wider than the bulbs. */
    channel?: number;
    /** Corner radius of the host box, in px. The channel's outer edge curves parallel to it. */
    radius?: number;
    /** How far the corner bulbs move inward on each axis, in px, to sit clear of the curve. */
    cornerPull?: number;
    animated?: boolean;
  } = $props();

  // contentRect keeps fractional sizes; clientWidth/Height round, which would shift the far-edge
  // bulbs off the channel's centre line.
  let rect: DOMRectReadOnly | undefined = $state();
  const width = $derived(rect?.width ?? 0);
  const height = $derived(rect?.height ?? 0);
  const bulbs = $derived(
    pullCorners(bulbPositions(width, height, spacing), width, height, cornerPull),
  );
  const channelWidth = $derived(channel ?? Math.round(size * 1.8));
  // Corner radii of the channel's outer and inner edges, in px.
  const outerRadius = $derived(Math.max(0, radius - inset + channelWidth / 2));
  const INNER_RADIUS = 4;
  // The chase alternates bulbs, so each half shares its light layers and fades them as one.
  const halves = $derived([0, 1].map((parity) => bulbs.filter((_, i) => i % 2 === parity)));

  let root: HTMLDivElement | undefined = $state();

  // Now and then the supply to one half of the chase wavers: every other bulb flares 15% brighter,
  // sags 15% dimmer and settles, each half about every 10s. Started from a timer, so nothing
  // animates between flickers. It scales only the lit glass and its glare, so an unlit bulb shows
  // nothing.
  const FLICKER: Keyframe[] = [
    { filter: "brightness(1)" },
    { filter: "brightness(1.15)", offset: 0.2 },
    { filter: "brightness(0.85)", offset: 0.53 },
    { filter: "brightness(1)" },
  ];
  const FLICKER_EVERY_MS = 10_000;

  $effect(() => {
    if (!animated || !root) return;
    const lights = root;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout>;
    // Two halves, so one or other flickers twice as often as each.
    const schedule = () => (timer = setTimeout(flicker, randomWait(FLICKER_EVERY_MS / 2)));
    function flicker() {
      if (!reducedMotion.matches && !document.hidden) {
        // A half's glass is split across the light bands; all of it flickers together.
        const half = Math.random() < 0.5 ? ".hot:not(.odd)" : ".hot.odd";
        for (const layer of lights.querySelectorAll<HTMLElement>(half)) {
          layer.animate(FLICKER, { duration: 300, easing: "ease-in-out" });
        }
      }
      schedule();
    }
    schedule();
    return () => clearTimeout(timer);
  });

  // A chase layer's animation runs from when the layer appears, and they appear at different times:
  // the server renders some bands, the rest come once the box's size is known. Starting them all
  // at the page's time zero keeps them in step, so a bulb's light doesn't fade at different moments
  // either side of a band's edge. Layers that appear later, or start chasing when the theme turns
  // dark, are caught as they start.
  function keepInStep(animations: Animation[]) {
    for (const animation of animations) {
      if (animation instanceof CSSAnimation && animation.animationName.startsWith("bulbs-chase")) {
        animation.startTime = 0;
      }
    }
  }

  $effect(() => {
    if (root) keepInStep(root.getAnimations({ subtree: true }));
  });

  type LightLayer = { image: string; position: string; size: string };

  /**
   * One radial gradient of `glowRadius` px per bulb in a half of the chase, centred on the bulb moved
   * by `shift`. Each gradient is sized to its own square rather than the whole layer, so painting
   * a tile draws only the few that reach it.
   */
  function lightLayer(
    half: Bulb[],
    glowRadius: number,
    stops: string,
    shift: (bulb: Bulb) => Bulb,
  ): LightLayer {
    const gradient = `radial-gradient(circle ${glowRadius}px var(--interp,), var(${stops}))`;
    return {
      image: half.map(() => gradient).join(", ") || "none",
      position: half
        .map(shift)
        .map(({ x, y }) => `${x - glowRadius}px ${y - glowRadius}px`)
        .join(", "),
      size: `${glowRadius * 2}px ${glowRadius * 2}px`,
    };
  }

  const spillRadius = $derived(Math.round(spacing * 1.9));
  // How far the spill layers reach past the host box, so light from bulbs near its edge fades out
  // over the backdrop instead of stopping at the box's square bounds.
  const bloom = $derived(Math.max(0, spillRadius - inset));

  const reflectionRadius = $derived(Math.round(spacing * 1.2));

  /**
   * A mask for a layer of `layerWidth` × `layerHeight` px whose channel's outer edge sits `outset`
   * px in from the layer's edges. It shows the channel, or with `outside` everything but it.
   */
  function channelMask(layerWidth: number, layerHeight: number, outset: number, outside = false) {
    const edge = (offset: number, r: number) =>
      roundedRectPath(offset, offset, layerWidth - 2 * offset, layerHeight - 2 * offset, r);
    const path = [
      outside ? `M0 0H${layerWidth}V${layerHeight}H0Z` : "",
      edge(outset, outerRadius),
      edge(outset + channelWidth, INNER_RADIUS),
    ].join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${layerWidth}" height="${layerHeight}"><path fill-rule="evenodd" d="${path}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  // The mirror's backing fills the channel, which overhangs the bulb centres by half its width.
  const mirrorMask = $derived(channelMask(width + channelWidth, height + channelWidth, 0));

  // A mirror reflects rather than scatters, so the spill skips the channel.
  const spillMask = $derived(
    channelMask(
      width + 2 * (inset + bloom),
      height + 2 * (inset + bloom),
      bloom + inset - channelWidth / 2,
      true,
    ),
  );

  // The layers that fade in the chase (reflections, glass, spill) are clipped to bands around the
  // ring, so each step of the chase redraws only the ring, not the whole box. A band holds only
  // the bulbs whose light reaches it; inside it, a `rig` the size of the host lays out its layers
  // exactly as they would be unclipped.
  type BandLights = Band & {
    halves: Bulb[][];
    reflection: LightLayer[];
    spill: LightLayer[];
  };
  const bands: BandLights[] = $derived(
    lightBands(width, height, inset + bloom).map((band) => {
      const lit = halves.map((half) => bulbsIn(half, band, spillRadius));
      return {
        ...band,
        halves: lit,
        // The mirror layers sit half a channel further out than the bulbs. Each reflection is
        // centred behind its bulb: with the bulb millimetres from the glass, parallax shifts it
        // by under a pixel.
        reflection: lit.map((half) =>
          lightLayer(half, reflectionRadius, "--reflection", ({ x, y }) => ({
            x: x + channelWidth / 2,
            y: y + channelWidth / 2,
          })),
        ),
        // The spill layers cover the host box plus `bloom`, so bulb positions move out by both.
        spill: lit.map((half) =>
          lightLayer(half, spillRadius, "--spill", ({ x, y }) => ({
            x: x + inset + bloom,
            y: y + inset + bloom,
          })),
        ),
      };
    }),
  );
</script>

{#snippet clipped(band: BandLights, layers: Snippet<[BandLights]>)}
  <div
    class="band"
    style:left="{band.x}px"
    style:top="{band.y}px"
    style:width="{band.width}px"
    style:height="{band.height}px"
  >
    <div
      class="rig"
      style:left="{-band.x}px"
      style:top="{-band.y}px"
      style:width="{width}px"
      style:height="{height}px"
    >
      {@render layers(band)}
    </div>
  </div>
{/snippet}

{#snippet mirror(band: BandLights)}
  <div class="mirror" style:mask-image={mirrorMask}>
    {#each band.reflection as layer, parity (parity)}
      <div
        class={["reflection chase", parity && "odd"]}
        style:background-image={layer.image}
        style:background-position={layer.position}
        style:background-size={layer.size}
      ></div>
    {/each}
  </div>
{/snippet}

{#snippet light(band: BandLights)}
  {#each ["ember", "hot"] as glow (glow)}
    {#each band.halves as half, parity (parity)}
      <div class={["glow chase", glow, parity && "odd"]}>
        {#each half as bulb, index (index)}
          <span class="glass" style:left="{bulb.x}px" style:top="{bulb.y}px"></span>
        {/each}
      </div>
    {/each}
  {/each}
  {#each band.spill as layer, parity (parity)}
    <div
      class={["spill chase", parity && "odd"]}
      style:mask-image={spillMask}
      style:background-image={layer.image}
      style:background-position={layer.position}
      style:background-size={layer.size}
    ></div>
  {/each}
{/snippet}

<div
  class={["bulbs", animated && "animated"]}
  style:inset="{inset}px"
  style:--inset="{inset}px"
  style:--bloom="{bloom}px"
  style:--size="{size}px"
  style:--channel="{channelWidth}px"
  style:--outer-radius="{outerRadius}px"
  style:--inner-radius="{INNER_RADIUS}px"
  bind:contentRect={rect}
  bind:this={root}
  onanimationstart={(event) => keepInStep((event.target as Element).getAnimations())}
  aria-hidden="true"
>
  {#each bands as band, index (index)}{@render clipped(band, mirror)}{/each}
  <div class="lips"></div>
  {#each bulbs as bulb, index (index)}
    {@const out = outward(bulb, width, height)}
    <span
      class={["bulb", out.x !== 0 && out.y === 0 && "upright"]}
      style:left="{bulb.x}px"
      style:top="{bulb.y}px"
    ></span>
  {/each}
  {#each bands as band, index (index)}{@render clipped(band, light)}{/each}
</div>

<style>
  /* sRGB colours here; the @supports block below swaps in wide-gamut ones for the glass and
     reflections. */
  .bulbs {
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

  /* Each half of the chase is a handful of layers (glass, mirror reflections, spilled light)
     whose opacity alone animates, so the browser's compositor runs the chase without restyling or
     repainting anything. The card theme turns it on, through the --bulb-chase-* names in app.css. */
  .animated .chase {
    animation-name: var(--bulb-chase-hot);
    animation-duration: 2.4s;
    animation-timing-function: linear;
    animation-iteration-count: infinite;
  }

  .animated .chase.ember {
    animation-name: var(--bulb-chase-ember);
  }

  .animated .chase.odd {
    animation-delay: -1.2s;
  }

  /* The chase keyframes have global names: the theme picks them through a custom property,
     where Svelte can't rename them to match scoped ones.

     Opacity of the white-hot glass, its reflections and the light it throws over one chase
     cycle. It follows the filament's heat h (1 lit, 0.05 cold) as h², at the dark theme's 0.7.
     The filament takes ~70ms to heat and ~120ms to cool. */
  @keyframes -global-bulbs-chase-hot {
    0%,
    46% {
      opacity: 0.7;
      animation-timing-function: ease-out;
      animation-timing-function: linear(0, 0.49 5%, 0.75 12%, 0.89 22%, 0.96 35%, 0.99 52%, 1);
    }
    51%,
    97% {
      opacity: 0;
      animation-timing-function: ease-in;
      animation-timing-function: linear(0, 0.23 10%, 0.58 25%, 0.82 45%, 0.94 70%, 1);
    }
    100% {
      opacity: 0.7;
    }
  }

  /* The cooling filament's orange, as min(1, 2h): it holds while the white fades, so a bulb going
     out reddens before it darkens. */
  @keyframes -global-bulbs-chase-ember {
    0%,
    46% {
      opacity: 1;
      animation-timing-function: ease-in;
      animation-timing-function: linear(0, 0 12%, 0.37 22%, 0.64 35%, 0.83 52%, 0.94 72%, 1);
    }
    51%,
    97% {
      opacity: 0.1;
      animation-timing-function: ease-out;
      animation-timing-function: linear(0, 0.95 10%, 1 25%, 1);
    }
    100% {
      opacity: 1;
    }
  }

  .band {
    position: absolute;
    overflow: clip;
  }

  .rig {
    position: absolute;
  }

  /* The channel's backing: old silvered glass, dark where it reflects the room, cut to the
     channel's shape by a mask. Without mask support it is a plain dark band. */
  .mirror {
    position: absolute;
    inset: calc(var(--channel) / -2);
    border: var(--channel) solid #1d1916;
    border-radius: var(--outer-radius);
  }

  .reflection {
    display: none;
  }

  @supports (mask-image: none) {
    .mirror {
      border: none;
      mask-size: 100% 100%;
      mask-repeat: no-repeat;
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
    }

    .reflection {
      display: block;
      position: absolute;
      inset: 0;
      mix-blend-mode: screen;
      mix-blend-mode: plus-lighter;
      opacity: var(--bulb-dim);
    }
  }

  /* The channel's edges: shadowed on the outer lip, catching a little light on the inner. */
  .lips,
  .lips::after {
    position: absolute;
    border-radius: var(--outer-radius);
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
    border-radius: var(--inner-radius);
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.6),
      0 -1px 2px rgb(0 0 0 / 0.55),
      inset 0 1px 0 rgb(255 225 170 / 0.08);
  }

  /* A clear glass globe. The bulb itself is the cold glass; over it, in the glow layers, sit the
     orange of a cooling filament (.ember) and the white heat of a lit one (.hot). */
  .bulb,
  .glass {
    position: absolute;
    width: var(--size);
    height: var(--size);
    translate: -50% -50%;
    border-radius: 50%;
  }

  .bulb {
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

  .glow {
    position: absolute;
    inset: 0;
  }

  /* Every layer that fades or flickers is kept on its own compositor layer, even when still (as in
     the light theme), so changing it never repaints the large, gradient-heavy layers around it. */
  .glow,
  .spill,
  .reflection {
    will-change: opacity;
  }

  .spill,
  .reflection {
    background-repeat: no-repeat;
  }

  .hot {
    opacity: var(--bulb-dim);
  }

  .ember .glass {
    background: radial-gradient(
      circle at 50% 54%,
      #ffd27a 0 15%,
      #f2a23a 42%,
      rgb(200 98 26 / 0.65) 72%,
      rgb(150 60 15 / 0.2)
    );
  }

  /* Lit, the glass is overexposed: its edge melts into the glare spilling past it. */
  .hot .glass {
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

  /* Light thrown onto everything around. color-dodge scales what is beneath rather than adding
     to it, as light does to a surface: dark grain stays dark and pale wood glows. Above the
     host's content (z-index 1) so it falls on that too, and past the host's edges onto the
     backdrop. */
  .spill {
    position: absolute;
    inset: calc((var(--inset) + var(--bloom)) * -1);
    z-index: 1;
    mix-blend-mode: color-dodge;
    opacity: var(--bulb-dim);
    mask-size: 100% 100%;
    mask-repeat: no-repeat;
  }

  /* Wide-gamut warm light, blended in a perceptual colour space so the falloff from white-hot to
     amber stays rich instead of going muddy. oklch colours beyond sRGB show on P3 screens and are
     mapped back on others. */
  @supports (color: color-mix(in oklab, red, blue)) and
    (background-image: radial-gradient(in oklab, red, blue)) {
    .bulbs {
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

    .ember .glass {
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
