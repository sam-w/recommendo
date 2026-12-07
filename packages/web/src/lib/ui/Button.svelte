<!--
  @component
  A button, or a link styled as one when `href` is set. Other attributes pass through.

  - `primary`: polished brass, for the main action on a page.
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
    primary:
      "border-brass-700 bg-linear-to-b from-brass-200 via-brass-400 to-brass-600 text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_3px_0_var(--color-brass-700),0_6px_14px_rgb(0_0_0/0.5)] hover:from-brass-100 hover:via-brass-300 hover:to-brass-500 active:translate-y-0.5 active:shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_1px_0_var(--color-brass-700)]",
    secondary:
      "border-brass-600 bg-linear-to-b from-burgundy-600 to-burgundy-800 text-brass-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_3px_0_var(--color-burgundy-950),0_6px_14px_rgb(0_0_0/0.45)] hover:from-burgundy-500 hover:to-burgundy-700 active:translate-y-0.5",
    ghost:
      "border-transparent bg-transparent text-brass-300 hover:bg-brass-300/10 hover:text-brass-200 in-[.parchment]:text-burgundy-700 in-[.parchment]:hover:bg-burgundy-700/10 in-[.parchment]:hover:text-burgundy-800",
    danger:
      "border-red-900/80 bg-linear-to-b from-red-950 to-[#1a0303] text-red-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_3px_0_#0d0101,0_6px_14px_rgb(0_0_0/0.45)] hover:from-[#5c0d0d] hover:to-red-950 hover:text-red-100 active:translate-y-0.5",
  };
  const sizes = {
    sm: "gap-1.5 px-3 py-1 text-sm",
    md: "gap-2 px-5 py-2 text-base",
    lg: "gap-2.5 px-7 py-3 text-lg",
  };
  const classes = $derived([
    "inline-flex cursor-pointer items-center justify-center rounded-md border font-semibold tracking-wide no-underline transition select-none disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  ]);
</script>

{#snippet content()}
  {#if variant === "danger"}<SkullIcon />{/if}
  {@render children?.()}
{/snippet}

{#if rest.href !== undefined}
  <a {...rest as HTMLAnchorAttributes} class={classes}>{@render content()}</a>
{:else}
  <button {...rest as HTMLButtonAttributes} class={classes}>{@render content()}</button>
{/if}
