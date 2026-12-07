<!--
  @component
  A set of linked options with one current, e.g. sort or grouping, built like an old sliding
  "open/closed" sign: every option is stamped into an enamel plate, and two tin shutters cover all
  but the current one, sliding across when it changes. On narrow screens the sign stands upright
  and the shutters slide vertically. Each option is a plain link, so it works without JavaScript,
  and picking one keeps the scroll position. Its colours are the `--sign-*` variables in app.css.
-->
<script lang="ts">
  import "@fontsource/share-tech-mono/index.css";

  let {
    label,
    options,
  }: { label: string; options: { label: string; href: string; current: boolean }[] } = $props();

  const current = $derived(
    Math.max(
      0,
      options.findIndex((option) => option.current),
    ),
  );
</script>

<nav
  aria-label={label}
  class="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2"
>
  <span class="text-xs font-semibold tracking-widest text-brass-300 uppercase">{label}</span>
  <span class="sign" style:--count={options.length} style:--current={current}>
    <span class="plate" aria-hidden="true">
      {#each options as option (option.href)}
        <span class="enamel">{option.label}</span>
      {/each}
    </span>
    <span class="shutter before" aria-hidden="true"></span>
    <span class="shutter after" aria-hidden="true"></span>
    {#each options as option (option.href)}
      <a
        href={option.href}
        aria-current={option.current ? "page" : undefined}
        data-sveltekit-reset={false}
        class="option"
      >
        <span class="stencil">{option.label}</span>
      </a>
    {/each}
    <span class="rail start" aria-hidden="true"></span>
    <span class="rail end" aria-hidden="true"></span>
  </span>
</nav>

<style>
  /* Every option gets an equal slot, so the shutters can be placed from the current index alone.
     Slots run along the main axis: left to right, or top to bottom when upright. */
  .sign {
    --rim: 4px;
    --cell: calc((100% - 2 * var(--rim)) / var(--count));
    --slide: 380ms cubic-bezier(0.5, 0, 0.2, 1);

    position: relative;
    display: inline-grid;
    grid-auto-flow: row;
    grid-auto-rows: 1fr;
    padding: var(--rim);
    border-radius: 3px;
    /* Old brass: dulled, tarnished in patches, with verdigris creeping in from two corners. */
    background:
      linear-gradient(var(--sign-dim), var(--sign-dim)),
      radial-gradient(ellipse 35% 100% at 0% 100%, rgb(100 150 115 / 0.75), transparent),
      radial-gradient(ellipse 22% 80% at 100% 0%, rgb(100 150 115 / 0.6), transparent),
      radial-gradient(ellipse 12% 60% at 55% 100%, rgb(100 150 115 / 0.4), transparent),
      radial-gradient(ellipse 25% 70% at 28% 5%, rgb(45 30 8 / 0.65), transparent),
      radial-gradient(ellipse 18% 90% at 70% 95%, rgb(45 30 8 / 0.7), transparent),
      radial-gradient(ellipse 14% 60% at 88% 35%, rgb(60 42 12 / 0.55), transparent),
      radial-gradient(ellipse 10% 50% at 12% 30%, rgb(60 42 12 / 0.5), transparent),
      radial-gradient(ellipse 8% 40% at 42% 60%, rgb(255 236 190 / 0.25), transparent),
      linear-gradient(180deg, rgb(255 240 200 / 0.22), transparent 45%, rgb(0 0 0 / 0.35)), #8f6a28;
    box-shadow:
      inset 0 0 0 1px rgb(50 32 8 / 0.7),
      inset 0 1px 0 1px rgb(255 240 200 / 0.18),
      0 4px 8px -2px rgb(0 0 0 / 0.7);
  }

  .plate {
    position: absolute;
    inset: var(--rim);
    display: grid;
    grid-auto-flow: inherit;
    grid-auto-rows: inherit;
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
    font-family: "Share Tech Mono", ui-monospace, monospace;
    font-size: 0.85rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  /* Stamped into the enamel and inked. */
  .enamel {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 0.75rem;
    color: var(--sign-ink);
    text-shadow: var(--sign-ink-dent);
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

  /* The worn brass lips the shutters slide behind. */
  .rail {
    position: absolute;
    left: var(--rim);
    right: var(--rim);
    height: 3px;
    background:
      radial-gradient(ellipse 20% 100% at 20% 50%, rgb(55 38 12 / 0.5), transparent),
      radial-gradient(ellipse 15% 100% at 75% 50%, rgb(95 140 110 / 0.45), transparent),
      linear-gradient(180deg, #c9a456, #7a5a1c);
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
    padding: 0 0.75rem;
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

  @media (width >= 40rem) {
    .sign {
      grid-auto-flow: column;
      grid-auto-columns: 1fr;
    }
  }

  /* Upright: the shutters slide top to bottom and the rails run down the sides. */
  @media (width < 40rem) {
    .option {
      min-height: 2.5rem;
    }

    .shutter {
      left: var(--rim);
      right: var(--rim);
      background:
        repeating-linear-gradient(180deg, transparent 0 3px, rgb(0 0 0 / 0.06) 3px 4px),
        linear-gradient(90deg, rgb(255 255 255 / 0.14), transparent 45%, rgb(0 0 0 / 0.3)),
        var(--sign-tin);
      transition:
        height var(--slide),
        top var(--slide);
    }

    .shutter.before {
      top: var(--rim);
      bottom: auto;
      width: auto;
      height: calc(var(--cell) * var(--current));
      box-shadow:
        inset 0 -3px 0 var(--sign-lip),
        inset 0 -4px 0 rgb(0 0 0 / 0.4),
        0 4px 5px -1px rgb(0 0 0 / 0.5);
    }

    .shutter.after {
      top: calc(var(--rim) + var(--cell) * (var(--current) + 1));
      left: var(--rim);
      box-shadow:
        inset 0 3px 0 var(--sign-lip),
        inset 0 4px 0 rgb(0 0 0 / 0.4),
        0 -4px 5px -1px rgb(0 0 0 / 0.5);
    }

    .rail {
      top: var(--rim);
      bottom: var(--rim);
      width: 3px;
      height: auto;
      background:
        radial-gradient(ellipse 100% 20% at 50% 20%, rgb(55 38 12 / 0.5), transparent),
        radial-gradient(ellipse 100% 15% at 50% 75%, rgb(95 140 110 / 0.45), transparent),
        linear-gradient(90deg, #c9a456, #7a5a1c);
    }

    .rail.start {
      top: var(--rim);
      left: calc(var(--rim) - 1px);
      right: auto;
      box-shadow: 1px 0 2px rgb(0 0 0 / 0.55);
    }

    .rail.end {
      left: auto;
      right: calc(var(--rim) - 1px);
      bottom: var(--rim);
      box-shadow: -1px 0 1px rgb(0 0 0 / 0.3);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .shutter {
      transition: none;
    }
  }
</style>
