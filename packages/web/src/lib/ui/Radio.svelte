<!--
  @component
  A radio button with its label as `children`. `group` is bindable, as on a native radio.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";

  let {
    group = $bindable(),
    children,
    class: className,
    ...rest
  }: Omit<HTMLInputAttributes, "type"> & { group?: unknown; children: Snippet } = $props();
</script>

<label
  class={[
    "flex cursor-pointer items-center gap-3 rounded-md border border-brass-600/40 px-3 py-2 transition hover:border-brass-400 has-checked:border-brass-400 has-checked:bg-brass-300/10",
    className,
  ]}
>
  <input type="radio" bind:group {...rest} class="size-4 accent-brass-500" />
  <span>{@render children()}</span>
</label>
