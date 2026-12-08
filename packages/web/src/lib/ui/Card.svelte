<!--
  @component
  A card pinned to the billboard: parchment, or charred dark paper in dark mode. Its colours are
  the `--card-*` variables in app.css, and it sets `--accent` and `--error` for elements inside it.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  let {
    children,
    class: className,
    ...rest
  }: HTMLAttributes<HTMLElement> & { children: Snippet } = $props();
</script>

<article {...rest} class={["card relative rounded-sm p-4 sm:p-5", className]}>
  <span class="pin left-2 [--wear-turn:20deg]" aria-hidden="true"></span>
  <span class="pin right-2 [--wear-turn:200deg]" aria-hidden="true"></span>
  {@render children()}
</article>

<style>
  .card {
    color: var(--card-ink);
    background:
      radial-gradient(ellipse at 20% 0%, var(--card-sheen), transparent 55%),
      radial-gradient(ellipse at 100% 100%, var(--card-stain), transparent 60%), var(--card-bg);
    box-shadow:
      0 1px 0 var(--card-sheen) inset,
      0 0 0 1px var(--card-edge),
      0 10px 22px -6px rgb(0 0 0 / 0.75),
      0 2px 4px rgb(0 0 0 / 0.4);
  }

  /* An old brass tack, lit from the top left. Its wear sits in ::before (verdigris on part of the
     rim) and ::after (tarnish, pitting, scratches), both turned by --wear-turn so each pin differs. */
  .pin {
    position: absolute;
    top: 8px;
    width: 5px;
    height: 5px;
    border-radius: 9999px;
    background:
      radial-gradient(circle at 33% 27%, rgb(255 240 200 / 0.75), transparent 16%),
      radial-gradient(circle at 40% 35%, #d9b862, #a37a2c 50%, var(--color-brass-700) 78%, #3f2c0e);
    box-shadow:
      inset 0 0 0 1px rgb(50 32 8 / 0.6),
      inset -1px -1px 1px rgb(255 230 170 / 0.2),
      1px 1px 1px rgb(0 0 0 / 0.55),
      0 0 0 2px rgb(60 40 20 / 0.12);
  }

  .pin::before,
  .pin::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    rotate: var(--wear-turn, 0deg);
  }

  .pin::before {
    background: radial-gradient(
      circle,
      transparent 52%,
      rgb(110 160 125 / 0.7) 66%,
      rgb(70 120 95 / 0.55) 78%,
      transparent 92%
    );
    mask: conic-gradient(from 100deg, black, transparent 35%, transparent 75%, black);
  }

  .pin::after {
    background:
      linear-gradient(62deg, transparent 44%, rgb(255 236 190 / 0.3) 50%, transparent 56%) 70% 40% /
        40% 35% no-repeat,
      radial-gradient(circle at 61% 36%, rgb(40 25 5 / 0.5), transparent 5%),
      radial-gradient(circle at 38% 68%, rgb(40 25 5 / 0.4), transparent 4%),
      radial-gradient(circle at 76% 62%, rgb(40 25 5 / 0.45), transparent 6%),
      radial-gradient(ellipse 45% 35% at 68% 76%, rgb(55 38 12 / 0.65), transparent),
      radial-gradient(ellipse 25% 38% at 86% 45%, rgb(70 50 18 / 0.55), transparent),
      radial-gradient(ellipse 30% 20% at 30% 52%, rgb(70 50 18 / 0.3), transparent);
  }
</style>
