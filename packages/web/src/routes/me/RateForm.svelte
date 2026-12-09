<!--
  @component
  A small button on a card that opens a form to rate the item: on To consume, as it moves to
  Recommended (`?/consumed`); on Recommended, to change its rating (`?/rate`).
-->
<script lang="ts">
  import { enhance } from "$app/forms";
  import type { GodTierItem, Recommendation, SaveResult } from "#lib/server/recommendations.ts";
  import { Button } from "#lib/ui/index.ts";
  import NotSaved from "./NotSaved.svelte";
  import RatingPicker from "./RatingPicker.svelte";

  let {
    action,
    item,
    godTier,
    label,
    submitLabel,
    failed,
  }: {
    action: "?/consumed" | "?/rate";
    item: Recommendation;
    godTier: GodTierItem[];
    /** The button that opens the form. */
    label: string;
    submitLabel: string;
    /** Why the last submission for this item wasn't saved. */
    failed?: Extract<SaveResult, { ok: false }>;
  } = $props();

  let open = $state(false);
</script>

<Button size="sm" variant="secondary" type="button" onclick={() => (open = !open)}>
  {label}
</Button>

{#if open}
  <!-- Full width, so it wraps onto a line of its own below the buttons. -->
  <form
    method="POST"
    {action}
    class="flex w-full flex-col gap-4"
    use:enhance={() =>
      async ({ result, update }) => {
        if (result.type === "success") open = false;
        await update();
      }}
  >
    <input type="hidden" name="id" value={item.id} />
    {#if action === "?/consumed"}<input type="hidden" name="consumed" value="true" />{/if}
    <RatingPicker
      kind={item.kind}
      id={item.id}
      rating={item.rating}
      godTier={failed?.reason === "god_tier_full" ? failed.godTier : godTier}
    />
    {#if failed}<NotSaved {failed} />{/if}
    <div class="flex gap-2">
      <Button size="sm">{submitLabel}</Button>
      <Button size="sm" variant="ghost" type="button" onclick={() => (open = false)}>Cancel</Button>
    </div>
  </form>
{/if}
