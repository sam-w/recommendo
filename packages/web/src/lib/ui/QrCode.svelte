<!--
  @component
  A QR code for `text`, printed on a parchment slip: its three eyes are rings of the aged brass the
  Segmented sign's rim is made of in dark mode, and Recommend-o's face sits in a circle in the
  middle. Square, as wide as it's allowed to be.

  Always dark on light whatever the theme, as some scanners can't read it the other way round. Its
  colours are written out rather than taken from the theme, so the scanning test, which renders it
  without the stylesheet, sees what a browser shows.
-->
<script lang="ts">
  import agedBrass from "./aged-brass.svg";
  import { qrDrawing } from "./qr-code.ts";

  let { text, class: className }: { text: string; class?: string } = $props();

  const PARCHMENT = "#fdf8ec"; // parchment-50
  const INK = "#2a1a12"; // ink
  // The `aged-brass` utility in app.css: its texture's 400px tile over this gradient, top to bottom,
  // shaded as `--sign-dim` shades the Segmented sign's rim in dark mode. Unshaded, its light top
  // reads as background to the scanning test.
  const AGED_BRASS = [
    { offset: 0, color: "#d8b87c" }, // aged-brass-300
    { offset: 0.55, color: "#bc9a5f" }, // aged-brass-500
    { offset: 1, color: "#9d7b45" }, // aged-brass-700
  ];
  const AGED_BRASS_SHADE = 0.25;
  // The texture's tile at 400px for a code about 280px wide, as in the dialog on a phone.
  const TEXTURE_SHARE = 400 / 280;
  // His face, as on the app icon.
  const FACE = "/icons/icon-192.png";

  const id = $props.id();
  const qr = $derived(qrDrawing(text));
  const medallion = $derived(qr.medallion);
  const texture = $derived(qr.size * TEXTURE_SHARE);

  /** A circle as path data. Several in one even-odd path make rings. */
  const circle = (x: number, y: number, r: number) =>
    `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 {qr.size} {qr.size}"
  role="img"
  aria-label="QR code for {text}"
  class={["block w-full", className]}
>
  <defs>
    <linearGradient id="{id}-brass" x1="0" y1="0" x2="0" y2="1">
      {#each AGED_BRASS as stop (stop.offset)}
        <stop offset={stop.offset} stop-color={stop.color} />
      {/each}
    </linearGradient>
    <pattern id="{id}-texture" patternUnits="userSpaceOnUse" width={texture} height={texture}>
      <image href={agedBrass} width={texture} height={texture} />
    </pattern>
    <clipPath id="{id}-face">
      <circle cx={medallion.x} cy={medallion.y} r={medallion.r} />
    </clipPath>
  </defs>

  <rect width={qr.size} height={qr.size} fill={PARCHMENT} />
  <path d={qr.path} fill={INK} shape-rendering="crispEdges" />

  <!-- Each eye's ring and centre fill the same modules as the square ones they replace. -->
  <!-- One path per eye, so the gradient runs top to bottom over the eye as a whole. -->
  {#each qr.eyes as eye, index (index)}
    {@const d = circle(eye.x, eye.y, 3.5) + circle(eye.x, eye.y, 2.5) + circle(eye.x, eye.y, 1.5)}
    <path {d} fill-rule="evenodd" fill="url(#{id}-brass)" />
    <path {d} fill-rule="evenodd" fill="url(#{id}-texture)" />
    <path {d} fill-rule="evenodd" fill="#000" fill-opacity={AGED_BRASS_SHADE} />
  {/each}

  <image
    href={FACE}
    x={medallion.x - medallion.r}
    y={medallion.y - medallion.r}
    width={medallion.r * 2}
    height={medallion.r * 2}
    clip-path="url(#{id}-face)"
  />
</svg>
