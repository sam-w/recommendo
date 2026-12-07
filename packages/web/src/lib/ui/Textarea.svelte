<!--
  @component
  A multi-line text input. Attributes pass through; `value` is bindable.
-->
<script lang="ts">
  import type { HTMLTextareaAttributes } from "svelte/elements";
  import { fieldClasses } from "./fields.ts";

  let { value = $bindable(), class: className, ...rest }: HTMLTextareaAttributes = $props();
</script>

<textarea bind:value {...rest} class={[fieldClasses, "min-h-20 resize-y", className]}></textarea>
