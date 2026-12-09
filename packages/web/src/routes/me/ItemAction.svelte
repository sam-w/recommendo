<!--
  @component
  A form with one small button that acts on an item on the user's list.

  The form is a flex box so its button is laid out like a Button link beside it. In a block form
  the button would sit on a line of text, lowered to the text's baseline.
-->
<script lang="ts">
  import { enhance } from "$app/forms";
  import { Button } from "#lib/ui/index.ts";

  let {
    action,
    id,
    consumed,
    variant,
    label,
  }: {
    action: "?/consumed" | "?/delete";
    id: string;
    /** For `?/consumed`: whether the item moves to Recommended rather than To consume. */
    consumed?: boolean;
    variant: "secondary" | "danger";
    label: string;
  } = $props();
</script>

<form method="POST" {action} use:enhance class="flex">
  <input type="hidden" name="id" value={id} />
  {#if consumed !== undefined}
    <input type="hidden" name="consumed" value={String(consumed)} />
  {/if}
  <Button size="sm" {variant}>{label}</Button>
</form>
