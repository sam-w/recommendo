<!--
  @component
  Inline loading text with a glowing crystal-ball dot.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { children, class: className }: { children: Snippet; class?: string } = $props();
</script>

<span class={["inline-flex items-center gap-2", className]}>
  <span
    class="size-2.5 animate-glow rounded-full bg-mystic-400 shadow-[0_0_10px_2px_var(--color-mystic-400)]"
    aria-hidden="true"
  ></span>
  <span class="italic opacity-80">{@render children()}</span>
</span>
