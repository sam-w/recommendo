<!--
  @component
  A parchment card pinned to the billboard. Links inside switch to dark ink so they stay readable.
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

<article {...rest} class={["parchment relative rounded-sm p-4 text-ink sm:p-5", className]}>
  <span class="pin left-3" aria-hidden="true"></span>
  <span class="pin right-3" aria-hidden="true"></span>
  {@render children()}
</article>

<style>
  .parchment {
    --link-color: var(--color-burgundy-700);
    --link-hover-color: var(--color-burgundy-500);
    background:
      radial-gradient(ellipse at 20% 0%, rgb(255 255 255 / 0.55), transparent 55%),
      radial-gradient(ellipse at 100% 100%, rgb(160 110 50 / 0.22), transparent 60%),
      var(--color-parchment-100);
    box-shadow:
      0 1px 0 rgb(255 255 255 / 0.5) inset,
      0 0 0 1px rgb(90 60 30 / 0.35),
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
