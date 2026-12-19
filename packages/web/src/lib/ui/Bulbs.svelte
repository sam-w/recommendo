<!--
  @component
  A ring of marquee lightbulbs set in a mirror-backed channel. Place inside a `relative` box; the
  bulb centres sit `inset` px in from its edges and their light spills over the whole box and
  onto whatever lies just outside it.
  Following the card theme, every bulb burns in light mode; in dark mode every third bulb burns
  dimmer and the two between are dark. Nothing animates. Their theme is the `--bulb-*`
  variables in app.css.
-->
<script lang="ts">
  import { bulbPositions, channelMask, lightLayer, outward, pullCorners } from "./bulbs.ts";

  let {
    inset = 8,
    spacing = 28,
    size = 10,
    channel,
    radius = 0,
    cornerPull = 0,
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
  } = $props();

  // contentRect keeps fractional sizes; clientWidth/Height round, which would shift the far-edge
  // bulbs off the channel's centre line.
  let rect: DOMRectReadOnly | undefined = $state();
  const width = $derived(rect?.width ?? 0);
  const height = $derived(rect?.height ?? 0);
  // In the dark theme, one bulb on and the next two off, all the way round.
  const LIT_EVERY = 3;
  const bulbs = $derived(
    pullCorners(bulbPositions(width, height, spacing, LIT_EVERY), width, height, cornerPull),
  );
  const channelWidth = $derived(channel ?? Math.round(size * 1.8));
  // Corner radii of the channel's outer and inner edges, in px.
  const outerRadius = $derived(Math.max(0, radius - inset + channelWidth / 2));
  const INNER_RADIUS = 4;
  // Every third bulb, lit in both themes, then the rest, lit only in light mode. Each group shares
  // one layer of each kind of light.
  const groups = $derived([
    bulbs.filter((_, i) => i % LIT_EVERY === 0),
    bulbs.filter((_, i) => i % LIT_EVERY !== 0),
  ]);

  const spillRadius = $derived(Math.round(spacing * 1.9));
  // How far the spill layers reach past the host box, so light from bulbs near its edge fades out
  // over the backdrop instead of stopping at the box's square bounds.
  const bloom = $derived(Math.max(0, spillRadius - inset));

  // The spill layers cover the host box plus `bloom`, so bulb positions move out by both.
  const spill = $derived(
    groups.map((group) =>
      lightLayer(group, spillRadius, "--spill", ({ x, y }) => ({
        x: x + inset + bloom,
        y: y + inset + bloom,
      })),
    ),
  );

  // The mirror layers sit half a channel further out than the bulbs. Each reflection is centred
  // behind its bulb: with the bulb millimetres from the glass, parallax shifts it by under a pixel.
  const reflection = $derived(
    groups.map((group) =>
      lightLayer(group, Math.round(spacing * 1.2), "--reflection", ({ x, y }) => ({
        x: x + channelWidth / 2,
        y: y + channelWidth / 2,
      })),
    ),
  );

  // The mirror's backing fills the channel, which overhangs the bulb centres by half its width.
  const mirrorMask = $derived(
    channelMask({
      width: width + channelWidth,
      height: height + channelWidth,
      outset: 0,
      channelWidth,
      outerRadius,
      innerRadius: INNER_RADIUS,
    }),
  );

  // A mirror reflects rather than scatters, so the spill skips the channel.
  const spillMask = $derived(
    channelMask({
      width: width + 2 * (inset + bloom),
      height: height + 2 * (inset + bloom),
      outset: bloom + inset - channelWidth / 2,
      channelWidth,
      outerRadius,
      innerRadius: INNER_RADIUS,
      outside: true,
    }),
  );
</script>

<div
  class="bulbs"
  style:inset="{inset}px"
  style:--inset="{inset}px"
  style:--bloom="{bloom}px"
  style:--size="{size}px"
  style:--channel="{channelWidth}px"
  style:--outer-radius="{outerRadius}px"
  style:--inner-radius="{INNER_RADIUS}px"
  bind:contentRect={rect}
  aria-hidden="true"
>
  <div class="mirror" style:mask-image={mirrorMask}>
    {#each reflection as layer, rest (rest)}
      <div
        class={["reflection", rest && "rest"]}
        style:background-image={layer.image}
        style:background-position={layer.position}
        style:background-size={layer.size}
      ></div>
    {/each}
  </div>
  <div class="lips"></div>
  {#each bulbs as bulb, index (index)}
    {@const out = outward(bulb, width, height)}
    <span
      class={["bulb", out.x !== 0 && out.y === 0 && "upright"]}
      style:left="{bulb.x}px"
      style:top="{bulb.y}px"
    ></span>
  {/each}
  {#each ["ember", "hot"] as glow (glow)}
    {#each groups as group, rest (rest)}
      <div class={["glow", glow, rest && "rest"]}>
        {#each group as bulb, index (index)}
          <span class="glass" style:left="{bulb.x}px" style:top="{bulb.y}px"></span>
        {/each}
      </div>
    {/each}
  {/each}
  {#each spill as layer, rest (rest)}
    <div
      class={["spill", rest && "rest"]}
      style:mask-image={spillMask}
      style:background-image={layer.image}
      style:background-position={layer.position}
      style:background-size={layer.size}
    ></div>
  {/each}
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

  /* The bulbs left dark in the dark theme, through --bulb-rest in app.css. A hidden layer isn't
     painted at all. */
  .rest {
    visibility: var(--bulb-rest);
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

  /* A clear glass globe. The bulb itself is the cold glass; when lit, the glow layers lay over it
     the filament's orange (.ember) and its white heat (.hot), which lets the orange through where
     the theme dims it. */
  .bulb,
  .glass {
    position: absolute;
    width: var(--size);
    height: var(--size);
    translate: -50% -50%;
    border-radius: 50%;
  }

  .bulb {
    /* An unlit bulb catches the lit ones near it as soft warm glints on the sides facing along
       the channel: left and right along the top and bottom, above and below up the sides. */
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

  /* The whole ring sits above the host's content, so its light falls on it. The z-index goes on
     each part, not on .bulbs, so .bulbs makes no stacking context and the spill still blends with
     the content. Nothing here animates: an animated layer over content makes Chrome lift the
     content onto a compositor layer of its own, and Android Chrome drops parts of it. */
  .mirror,
  .lips,
  .bulb,
  .glow,
  .spill {
    z-index: 1;
  }

  /* Light thrown onto everything around. color-dodge scales what is beneath rather than adding
     to it, as light does to a surface: dark grain stays dark and pale wood glows. It falls on the
     host's content too, and past the host's edges onto the backdrop. */
  .spill {
    position: absolute;
    inset: calc((var(--inset) + var(--bloom)) * -1);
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
