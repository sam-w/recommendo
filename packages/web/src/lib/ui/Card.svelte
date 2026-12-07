<!--
  @component
  A card pinned to the billboard: parchment, or charred dark paper in dark mode. Its colours are
  the `--card-*` variables in app.css, which elements inside it use too.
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
  <span class="pin left-3" aria-hidden="true"></span>
  <span class="pin right-3" aria-hidden="true"></span>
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

  .pin {
    position: absolute;
    top: 8px;
    width: 10px;
    height: 10px;
    border-radius: 9999px;
    background: radial-gradient(
      circle at 35% 30%,
      var(--color-brass-100),
      var(--color-brass-500) 55%,
      var(--color-brass-700)
    );
    box-shadow: 1px 2px 2px rgb(0 0 0 / 0.45);
  }
</style>
