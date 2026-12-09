<!--
  @component
  A set of linked options with one current, e.g. sort or grouping, built like an old sliding
  "open/closed" sign: every option is stamped into an enamel plate, and two tin shutters cover all
  but the current one, sliding across when it changes. On narrow screens the lettering and padding
  shrink so it still fits on one line. Each option is a plain link, so it works without JavaScript,
  and picking one keeps the scroll position. Its colours are the `--sign-*` variables in app.css.
  An option with an `icon` shows it instead of its label, which then names the link. `showLabel`
  false leaves the caption off; `label` still names the control.
-->
<script lang="ts">
  import type { Component } from "svelte";

  type Option = {
    label: string;
    href: string;
    current: boolean;
    icon?: Component<{ class?: string }>;
  };

  let {
    label,
    options,
    showLabel = true,
  }: { label: string; options: Option[]; showLabel?: boolean } = $props();

  const current = $derived(
    Math.max(
      0,
      options.findIndex((option) => option.current),
    ),
  );
</script>

{#snippet face(option: Option)}
  {#if option.icon}<option.icon class="icon" />{:else}{option.label}{/if}
{/snippet}

<nav
  aria-label={label}
  class="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2"
>
  {#if showLabel}
    <span class="text-xs font-semibold tracking-widest text-brass-300 uppercase">{label}</span>
  {/if}
  <span class="sign aged-brass" style:--count={options.length} style:--current={current}>
    <span class="plate" aria-hidden="true">
      {#each options as option (option.href)}
        <span class="enamel">{@render face(option)}</span>
      {/each}
    </span>
    <span class="shutter before" aria-hidden="true"></span>
    <span class="shutter after" aria-hidden="true"></span>
    {#each options as option (option.href)}
      <a
        href={option.href}
        aria-current={option.current ? "page" : undefined}
        aria-label={option.icon ? option.label : undefined}
        data-sveltekit-reset={false}
        class="option"
      >
        <span class="stencil">{@render face(option)}</span>
      </a>
    {/each}
    <span class="rail start aged-brass" aria-hidden="true"></span>
    <span class="rail end aged-brass" aria-hidden="true"></span>
  </span>
</nav>

<style>
  /* Every option gets an equal slot, so the shutters can be placed from the current index alone. */
  .sign {
    --rim: 4px;
    --cell: calc((100% - 2 * var(--rim)) / var(--count));
    --slide: 380ms cubic-bezier(0.5, 0, 0.2, 1);
    --type: 0.85rem;
    --tracking: 0.1em;
    --pad: 0.75rem;

    position: relative;
    display: inline-grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    padding: var(--rim);
    border-radius: 3px;
    /* Its brass rim, shaded by --sign-dim in dark mode. */
    box-shadow:
      inset 0 0 0 1px rgb(50 32 8 / 0.7),
      inset 0 1px 0 1px rgb(255 240 200 / 0.18),
      inset 0 0 0 var(--rim) var(--sign-dim),
      0 4px 8px -2px rgb(0 0 0 / 0.7);
  }

  .plate {
    position: absolute;
    inset: var(--rim);
    display: grid;
    grid-auto-flow: inherit;
    grid-auto-columns: inherit;
    border-radius: 1px;
    background:
      radial-gradient(ellipse at 25% 0%, var(--sign-enamel-sheen), transparent 60%),
      radial-gradient(ellipse at 90% 100%, var(--sign-enamel-stain), transparent 50%),
      var(--sign-enamel);
    box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.55);
  }

  /* Lettering like an old stamped machinery label. */
  .enamel,
  .stencil {
    font-family: var(--font-mono);
    font-size: var(--type);
    letter-spacing: var(--tracking);
    text-transform: uppercase;
    white-space: nowrap;
  }

  /* Stamped into the enamel and inked. */
  .enamel {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 var(--pad);
    color: var(--sign-ink);
    text-shadow: var(--sign-ink-dent);
  }

  /* Icons are pressed in like the lettering; text-shadow doesn't reach SVG. */
  .enamel :global(.icon),
  .stencil :global(.icon) {
    display: block;
    width: 1.6rem;
    height: 1.6rem;
  }

  .enamel :global(.icon) {
    filter: drop-shadow(0 1px 0 rgb(255 255 255 / 0.5));
  }

  .stencil :global(.icon) {
    filter: drop-shadow(0 -1px 0 rgb(0 0 0 / 0.6));
  }

  /* Painted tin with a raised lip on the edge that meets the open slot. */
  .shutter {
    position: absolute;
    top: var(--rim);
    bottom: var(--rim);
    background:
      repeating-linear-gradient(90deg, transparent 0 3px, rgb(0 0 0 / 0.06) 3px 4px),
      linear-gradient(180deg, rgb(255 255 255 / 0.14), transparent 45%, rgb(0 0 0 / 0.3)),
      var(--sign-tin);
    transition:
      width var(--slide),
      left var(--slide);
  }

  .shutter.before {
    left: var(--rim);
    width: calc(var(--cell) * var(--current));
    box-shadow:
      inset -3px 0 0 var(--sign-lip),
      inset -4px 0 0 rgb(0 0 0 / 0.4),
      4px 0 5px -1px rgb(0 0 0 / 0.5);
  }

  .shutter.after {
    left: calc(var(--rim) + var(--cell) * (var(--current) + 1));
    right: var(--rim);
    box-shadow:
      inset 3px 0 0 var(--sign-lip),
      inset 4px 0 0 rgb(0 0 0 / 0.4),
      -4px 0 5px -1px rgb(0 0 0 / 0.5);
  }

  /* The aged brass lips the shutters slide behind. */
  .rail {
    position: absolute;
    left: var(--rim);
    right: var(--rim);
    height: 3px;
    pointer-events: none;
  }

  .rail.start {
    top: calc(var(--rim) - 1px);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.55);
  }

  .rail.end {
    bottom: calc(var(--rim) - 1px);
    box-shadow: 0 -1px 1px rgb(0 0 0 / 0.3);
  }

  .option {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 2rem;
    padding: 0 var(--pad);
    text-decoration: none;
  }

  /* Stamped into the shutter through its paint to bare metal, so it shows once the shutter has
     slid over. Set like the enamel lettering, so each slot fits either. */
  .stencil {
    color: var(--sign-bare-metal);
    text-shadow:
      0 -1px 0 rgb(0 0 0 / 0.6),
      0 1px 0 rgb(255 255 255 / 0.12);
    transition: color 150ms 250ms;
  }

  .option[aria-current] .stencil {
    color: transparent;
    text-shadow: none;
    transition: none;
  }

  .option:not([aria-current]):hover .stencil {
    color: var(--color-brass-200);
    transition-delay: 0s;
  }

  .option:focus-visible {
    outline: 2px solid var(--color-brass-400);
    outline-offset: -2px;
  }

  @media (width < 40rem) {
    .sign {
      --rim: 3px;
      --type: 0.7rem;
      --tracking: 0.06em;
      --pad: 0.45rem;
    }

    .option {
      min-height: 1.75rem;
    }

    .enamel :global(.icon),
    .stencil :global(.icon) {
      width: 1.35rem;
      height: 1.35rem;
    }
  }
</style>
