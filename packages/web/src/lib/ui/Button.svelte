<!--
  @component
  A button, or a link styled as one when `href` is set. Other attributes pass through.

  Lettered like the Segmented sign: stamped machinery-label capitals.

  - `primary`: aged brass, for the main action on a page.
  - `secondary`: burgundy velvet.
  - `ghost`: text only, for minor actions.
  - `danger`: near-black red with a skull, for destructive actions.
-->
<script lang="ts">
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";
  import SkullIcon from "./SkullIcon.svelte";

  type Common = {
    variant?: "primary" | "secondary" | "ghost" | "danger";
    size?: "sm" | "md" | "lg";
  };
  type Props = Common &
    (({ href: string } & HTMLAnchorAttributes) | ({ href?: undefined } & HTMLButtonAttributes));

  let { variant = "primary", size = "md", class: className, children, ...rest }: Props = $props();

  const variants = {
    primary: "raised aged-brass border-aged-brass-900 text-ink brightness-110",
    secondary:
      "raised border-brass-600 bg-linear-to-b from-burgundy-600 to-burgundy-800 text-brass-200",
    ghost: "border-transparent bg-transparent text-(--accent) hover:bg-(--accent)/10",
    danger: "raised border-red-900/80 bg-linear-to-b from-red-950 to-[#1a0303] text-red-200",
  };
  const sizes = {
    sm: "gap-1.5 px-2 py-1 text-xs",
    md: "gap-2 px-2.5 py-1.5 text-sm",
    lg: "gap-2.5 px-5 py-3 text-base",
  };
  const classes = $derived([
    "group inline-flex cursor-pointer items-center justify-center rounded-md border font-mono tracking-widest uppercase no-underline transition select-none disabled:cursor-not-allowed disabled:opacity-50",
    variant,
    variants[variant],
    sizes[size],
    className,
  ]);
</script>

{#snippet content()}
  <span
    class="inline-flex items-center gap-[inherit] group-not-disabled:group-active:translate-y-px"
  >
    {#if variant === "danger"}<SkullIcon />{/if}
    {@render children?.()}
  </span>
{/snippet}

{#if rest.href !== undefined}
  <a {...rest as HTMLAnchorAttributes} class={classes}>{@render content()}</a>
{:else}
  <button {...rest as HTMLButtonAttributes} class={classes}>{@render content()}</button>
{/if}

<style>
  /* Raised variants sit flush in the surface, ringed by a dark seam, their top edge catching the
     light. Pressed, they sink below it: shaded from the top edge, and the lettering drops a pixel. */
  .raised {
    box-shadow:
      inset 0 1px 0 var(--highlight),
      inset 0 -1px 1px rgb(0 0 0 / 0.25),
      0 0 0 1px rgb(0 0 0 / 0.55);
  }

  .raised:not(:disabled):active {
    box-shadow:
      inset 0 3px 8px rgb(0 0 0 / 0.75),
      inset 0 0 0 1px rgb(0 0 0 / 0.25),
      0 0 0 1px rgb(0 0 0 / 0.55);
  }

  .primary {
    --highlight: rgb(255 245 215 / 0.35);
    /* Lettering stamped into the brass. */
    text-shadow:
      0 1px 0 rgb(255 245 215 / 0.4),
      0 -0.5px 0 rgb(0 0 0 / 0.25);
  }

  .secondary {
    --highlight: rgb(255 255 255 / 0.15);
  }

  .danger {
    --highlight: rgb(255 255 255 / 0.08);
  }
</style>
