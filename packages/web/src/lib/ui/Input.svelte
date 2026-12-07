<!--
  @component
  A text input. Attributes pass through; `value` is bindable.
-->
<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";
  import { fieldClasses } from "./fields.ts";

  let { value = $bindable(), class: className, ...rest }: HTMLInputAttributes = $props();
</script>

<input bind:value {...rest} class={[fieldClasses, className]} />
