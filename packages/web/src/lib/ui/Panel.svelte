<!--
  @component
  A velvet-lined box for forms and messages on the dark stage, with an optional heading; `level`
  picks its element. `above` renders over the heading, for things that belong to the page rather
  than the panel's contents.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    heading,
    level = 2,
    above,
    children,
    class: className,
  }: {
    heading?: string;
    level?: 1 | 2 | 3;
    above?: Snippet;
    children: Snippet;
    class?: string;
  } = $props();
</script>

<section
  class={[
    "velvet rounded-xl border border-brass-600/50 p-5 shadow-[0_20px_40px_-15px_rgb(0_0_0/0.8)] sm:p-7",
    className,
  ]}
>
  {@render above?.()}
  {#if heading}
    <svelte:element
      this={`h${level}`}
      class="mb-4 font-display text-xl tracking-wide text-brass-300 sm:text-2xl"
    >
      {heading}
    </svelte:element>
  {/if}
  {@render children()}
</section>

<style>
  .velvet {
    background:
      radial-gradient(ellipse at 50% 0%, rgb(156 36 64 / 0.25), transparent 70%),
      repeating-linear-gradient(90deg, rgb(0 0 0 / 0.12) 0 1px, transparent 1px 4px),
      var(--color-night-800);
  }
</style>
