<!--
  @component
  Quiet footer links to export the signed-in user's lists as JSON and import such a file, for
  copying lists between environments. Only works on `/me` pages, which have the `import` action.
-->
<script lang="ts">
  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import type { ImportResult } from "#lib/server/list-transfer.ts";

  // The `/me` import action's result, if it was the last form submitted.
  const result = $derived<ImportResult | undefined>(page.form?.imported);

  const item = (index: number, title: string | null) =>
    title ? `"${title}" (item ${index + 1})` : `Item ${index + 1}`;

  const message = $derived.by(() => {
    if (!result) return null;
    if (result.ok) return `Imported: ${result.added} added, ${result.updated} updated.`;
    switch (result.reason) {
      case "unreadable":
        return "That isn't a recommendo export. Nothing was imported.";
      case "too_many":
        return "That file has too many items. Nothing was imported.";
      case "invalid_item":
        return `${item(result.index, result.title)} isn't valid. Nothing was imported.`;
      case "duplicate_item":
        return `${item(result.index, result.title)} is in the file twice. Nothing was imported.`;
    }
  });

  const quiet = "text-parchment-200/35 no-underline hover:text-parchment-200/80";
</script>

<div class="inline-flex items-center gap-3">
  <a href="/me/export" download class={quiet}>Export JSON</a>
  <form
    method="POST"
    action="?/import"
    enctype="multipart/form-data"
    use:enhance={({ formElement, cancel }) => {
      const go = confirm(
        "Import this file? Content already on your lists is replaced by the file's version; nothing is deleted.",
      );
      if (!go) {
        // Lets the same file be picked again.
        formElement.reset();
        cancel();
      }
    }}
  >
    <label class={["cursor-pointer focus-within:text-parchment-200/80", quiet]}>
      Import JSON
      <input
        type="file"
        name="file"
        accept="application/json,.json"
        class="sr-only"
        onchange={(event) => event.currentTarget.form?.requestSubmit()}
      />
    </label>
  </form>
</div>
{#if message}
  <p role="status" class="mt-2">{message}</p>
{/if}
