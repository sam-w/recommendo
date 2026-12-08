<!--
  @component
  Inline loading text with a glowing filament lightbulb, seen side on. With `delay`, it shows only
  after that many ms, so a quick load never flashes it, and many at once don't animate for nothing.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    delay = 0,
    children,
    class: className,
  }: { delay?: number; children: Snippet; class?: string } = $props();

  let waited = $state(false);
  const shown = $derived(delay === 0 || waited);
  $effect(() => {
    if (delay === 0) return;
    const timer = setTimeout(() => (waited = true), delay);
    return () => clearTimeout(timer);
  });

  // Gradient and filter ids are document-wide, so each bulb needs its own.
  const uid = $props.id();
  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  // A fine wire looped over hooks between the support wires and the centre rod, sagging a little
  // between them.
  const filament =
    "M6.6 10.5 Q7 7.4 7.5 7.7 Q8 8 8.3 10.3 Q8.7 7.3 9.2 7.6 Q9.7 8 10 10.4 Q10.3 7.5 10.8 7.7 Q11.3 8 11.7 10.3 Q12 7.4 12.5 7.7 Q13 8 13.4 10.5";
  const glass = "M7 22 C7 19 2 16.5 2 10.5 A8 8 0 0 1 18 10.5 C18 16.5 13 19 13 22 Z";
</script>

{#if shown}
  <span class={["inline-flex items-center gap-2", className]}>
    <svg class="h-[1.6em] w-auto shrink-0 overflow-visible" viewBox="0 0 20 32" aria-hidden="true">
      <defs>
        <radialGradient id={id("glow")} cx="10" cy="9" r="9" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#fff0c8" stop-opacity="0.6" />
          <stop offset="0.35" stop-color="#ffb35a" stop-opacity="0.28" />
          <stop offset="1" stop-color="#ff9a40" stop-opacity="0" />
        </radialGradient>
        <!-- Glare from the filament at its brightest, reaching well past the glass. -->
        <radialGradient id={id("bloom")} cx="10" cy="9" r="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#fffdf5" stop-opacity="0.95" />
          <stop offset="0.12" stop-color="#ffe7b0" stop-opacity="0.7" />
          <stop offset="0.3" stop-color="#ffc068" stop-opacity="0.32" />
          <stop offset="0.6" stop-color="#ffa448" stop-opacity="0.1" />
          <stop offset="1" stop-color="#ff9a40" stop-opacity="0" />
        </radialGradient>
        <!-- Glass is near invisible face on and thickens towards the edges, where it curves away. -->
        <radialGradient id={id("glass")} cx="9" cy="9.5" r="9.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="currentColor" stop-opacity="0" />
          <stop offset="0.75" stop-color="currentColor" stop-opacity="0.02" />
          <stop offset="0.92" stop-color="currentColor" stop-opacity="0.12" />
          <stop offset="1" stop-color="currentColor" stop-opacity="0.26" />
        </radialGradient>
        <linearGradient id={id("rim")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="currentColor" stop-opacity="0.4" />
          <stop offset="0.55" stop-color="currentColor" stop-opacity="0.08" />
          <stop offset="1" stop-color="currentColor" stop-opacity="0.28" />
        </linearGradient>
        <!-- Lit from the upper left, so the cylinder's highlight sits left of centre. -->
        <linearGradient id={id("brass")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#4a330e" />
          <stop offset="0.18" stop-color="#b8892c" />
          <stop offset="0.32" stop-color="#fff1c4" />
          <stop offset="0.5" stop-color="#c8932f" />
          <stop offset="0.82" stop-color="#6e4d12" />
          <stop offset="1" stop-color="#2e1f07" />
        </linearGradient>
        <linearGradient id={id("insulator")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#050404" />
          <stop offset="0.35" stop-color="#3d3531" />
          <stop offset="1" stop-color="#0b0908" />
        </linearGradient>
        <filter id={id("blur")} filterUnits="userSpaceOnUse" x="0" y="0" width="20" height="32">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
        <filter id={id("soften")} filterUnits="userSpaceOnUse" x="0" y="0" width="20" height="32">
          <feGaussianBlur stdDeviation="0.2" />
        </filter>
      </defs>

      <circle class="animate-glow" cx="10" cy="9" r="9" fill={url("glow")} />

      <!-- Glass stem, centre rod and support wires. -->
      <path d="M8.4 22 L9.2 17.4 H10.8 L11.6 22 Z" fill="currentColor" fill-opacity="0.07" />
      <path
        d="M10 17.4 V10.5 M9.3 17.4 L6.6 10.5 M10.7 17.4 L13.4 10.5"
        fill="none"
        stroke="currentColor"
        stroke-opacity="0.35"
        stroke-width="0.25"
      />

      <g class="animate-glow" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d={filament} stroke="#ff9a3c" stroke-width="1.4" filter={url("blur")} />
        <path class="flare" d={filament} stroke="#fff4d0" stroke-width="2.6" filter={url("blur")} />
        <path class="flare" d={filament} stroke="#fff" stroke-width="1.3" filter={url("soften")} />
        <path d={filament} stroke="#ffc46b" stroke-width="0.55" />
        <path d={filament} stroke="#fff6dc" stroke-width="0.22" />
      </g>

      <path d={glass} fill={url("glass")} stroke={url("rim")} stroke-width="0.5" />
      <!-- Window reflections on the glass. -->
      <g fill="none" stroke="#fff" stroke-linecap="round" filter={url("soften")}>
        <path d="M4.4 7.6 Q5.4 4.4 8.6 3.5" stroke-opacity="0.75" stroke-width="0.8" />
        <path d="M15.8 12.2 Q15.5 14.3 14.1 15.8" stroke-opacity="0.3" stroke-width="0.5" />
      </g>

      <circle class="bloom" cx="10" cy="9" r="22" fill={url("bloom")} />

      <!-- Screw base: crimped collar, threaded shell, black glass insulator, solder contact. -->
      <path
        d="M6.6 22.4 H13.4 Q14.1 23.1 13.4 23.8 Q14.1 24.5 13.4 25.2 Q14.1 25.9 13.4 26.6 Q14.1 27.3 13.4 28 H6.6 Q5.9 27.3 6.6 26.6 Q5.9 25.9 6.6 25.2 Q5.9 24.5 6.6 23.8 Q5.9 23.1 6.6 22.4 Z"
        fill={url("brass")}
      />
      <g fill="none" stroke-width="0.35">
        <path
          d="M6.5 23.8 Q10 24.4 13.5 23.8 M6.5 25.2 Q10 25.8 13.5 25.2 M6.5 26.6 Q10 27.2 13.5 26.6"
          stroke="#2e1f07"
          stroke-opacity="0.6"
        />
        <path
          d="M6.7 24.2 Q10 24.8 13.3 24.2 M6.7 25.6 Q10 26.2 13.3 25.6 M6.7 27 Q10 27.6 13.3 27"
          stroke="#fff1c4"
          stroke-opacity="0.25"
        />
      </g>
      <rect x="6.8" y="21.6" width="6.4" height="1.1" rx="0.4" fill={url("brass")} />
      <rect x="7.4" y="28" width="5.2" height="1.3" rx="0.5" fill={url("insulator")} />
      <path d="M8.6 29.2 H11.4 Q11.2 30.6 10 30.7 Q8.8 30.6 8.6 29.2 Z" fill={url("brass")} />
    </svg>
    <span class="italic opacity-80">{@render children()}</span>
  </span>
{/if}

<style>
  /* The flare and bloom run in step with animate-glow, but only show near its peak. */
  .flare,
  .bloom {
    opacity: 0;
    animation: peak 2.4s ease-in-out infinite;
  }

  .bloom {
    transform-box: fill-box;
    transform-origin: center;
    animation-name: bloom;
  }

  @keyframes peak {
    0%,
    25%,
    75%,
    100% {
      opacity: 0;
    }
    50% {
      opacity: 1;
    }
  }

  @keyframes bloom {
    0%,
    25%,
    75%,
    100% {
      opacity: 0;
      transform: scale(0.5);
    }
    50% {
      opacity: 1;
      transform: scale(1);
    }
  }
</style>
