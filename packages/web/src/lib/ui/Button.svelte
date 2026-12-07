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

  /* Raised variants sit flush in the surface, ringed by a dark seam. Pressed, they sink below it:
     shaded from the top edge, and the lettering drops a pixel. */
  const pressed =
    "not-disabled:active:shadow-[inset_0_3px_8px_rgb(0_0_0/0.75),inset_0_0_0_1px_rgb(0_0_0/0.25),0_0_0_1px_rgb(0_0_0/0.55)]";

  const variants = {
    primary: `aged-brass border-aged-brass-900 text-ink shadow-[inset_0_1px_0_rgb(255_245_215/0.35),inset_0_-1px_1px_rgb(0_0_0/0.25),0_0_0_1px_rgb(0_0_0/0.55)] brightness-110 ${pressed}`,
    secondary: `border-brass-600 bg-linear-to-b from-burgundy-600 to-burgundy-800 text-brass-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.15),inset_0_-1px_1px_rgb(0_0_0/0.25),0_0_0_1px_rgb(0_0_0/0.55)] ${pressed}`,
    ghost:
      "border-transparent bg-transparent text-brass-300 hover:bg-brass-300/10 hover:text-brass-200 in-[.card]:text-(--card-accent) in-[.card]:hover:bg-(--card-accent)/10 in-[.card]:hover:text-(--card-accent)",
    danger: `border-red-900/80 bg-linear-to-b from-red-950 to-[#1a0303] text-red-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),inset_0_-1px_1px_rgb(0_0_0/0.25),0_0_0_1px_rgb(0_0_0/0.55)] ${pressed}`,
  };
  const sizes = {
    sm: "gap-1.5 px-3 py-1 text-xs",
    md: "gap-2 px-5 py-2 text-sm",
    lg: "gap-2.5 px-7 py-3 text-base",
  };
  const classes = $derived([
    "group inline-flex cursor-pointer items-center justify-center rounded-md border font-mono tracking-widest uppercase no-underline transition select-none disabled:cursor-not-allowed disabled:opacity-50",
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
  /* Desaturated, splotchy brass; the texture is in aged-brass.svg. Lettering stamped in. */
  .aged-brass {
    background:
      url("./aged-brass.svg") 0 0 / 400px 400px,
      linear-gradient(
        180deg,
        var(--color-aged-brass-300),
        var(--color-aged-brass-500) 55%,
        var(--color-aged-brass-700)
      );
    text-shadow:
      0 1px 0 rgb(255 245 215 / 0.4),
      0 -0.5px 0 rgb(0 0 0 / 0.25);
  }
</style>
