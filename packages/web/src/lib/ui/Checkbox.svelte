<!--
  @component
  A checkbox with its label as `children`. `checked` is bindable, as on a native checkbox.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";

  let {
    checked = $bindable(false),
    children,
    class: className,
    ...rest
  }: Omit<HTMLInputAttributes, "type"> & { checked?: boolean; children: Snippet } = $props();
</script>

<label
  class={[
    "flex w-fit cursor-pointer items-center gap-3 rounded-md border border-brass-600/40 px-3 py-2 transition hover:border-brass-400 has-checked:border-brass-400 has-checked:bg-brass-300/10",
    className,
  ]}
>
  <input type="checkbox" bind:checked {...rest} class="size-4 accent-brass-500" />
  <span>{@render children()}</span>
</label>
