<script lang="ts">
  import { onMount } from "svelte";
  import { enhance } from "$app/forms";
  import { describeVersion, describeWorkerStatus } from "#lib/app-version.ts";
  import { GOD_TIER_LIMIT } from "#lib/rating.ts";
  import { Button, Notice, Panel } from "#lib/ui/index.ts";
  import { workerStatus, type WorkerStatus } from "#lib/worker-version.ts";
  import Notifications from "./Notifications.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let fileInput: HTMLInputElement | undefined = $state();

  // Read once, when the page opens.
  let worker: WorkerStatus | undefined = $state();
  onMount(() => {
    void workerStatus(navigator.serviceWorker).then((status) => (worker = status));
  });

  const item = (index: number, title: string | null) =>
    title ? `"${title}" (item ${index + 1})` : `Item ${index + 1}`;

  const imported = $derived(form && "imported" in form ? form.imported : undefined);
  const importMessage = $derived.by(() => {
    if (!imported) return null;
    if (imported.ok) return `Imported: ${imported.added} added, ${imported.updated} updated.`;
    switch (imported.reason) {
      case "unreadable":
        return "That isn't a recommendo export. Nothing was imported.";
      case "too_many":
        return "That file has too many items. Nothing was imported.";
      case "invalid_item":
        return `${item(imported.index, imported.title)} isn't valid. Nothing was imported.`;
      case "duplicate_item":
        return `${item(imported.index, imported.title)} is in the file twice. Nothing was imported.`;
      case "too_many_god_tier":
        return `That would make more than ${GOD_TIER_LIMIT} God-tier ${imported.kind === "movie" ? "movies" : "TV shows"}. Nothing was imported.`;
    }
  });
</script>

<svelte:head>
  <title>Settings</title>
</svelte:head>

<h1 class="sr-only">Settings</h1>

<Panel heading="Hidden services" class="mx-auto max-w-xl">
  <p class="mb-5 text-sm text-parchment-200">
    Content only streaming on these services is hidden from every list you see. Hide a service from
    its heading on any list grouped by service.
    {#if !data.signedIn}These are saved in this browser; sign in to keep them everywhere.{/if}
  </p>

  {#if data.hiddenServices.length === 0}
    <p class="text-brass-200">No hidden services.</p>
  {:else}
    <ul class="flex flex-col divide-y divide-brass-700/40">
      {#each data.hiddenServices as service (service.id)}
        <li class="flex items-center justify-between gap-3 py-2.5">
          <span>{service.name}</span>
          <form method="POST" action="?/unhide" use:enhance>
            <input type="hidden" name="service" value={service.id} />
            <Button size="sm" variant="secondary">Unhide</Button>
          </form>
        </li>
      {/each}
    </ul>
  {/if}
</Panel>

{#if data.signedIn}
  <Panel heading="Your lists" class="mx-auto mt-10 max-w-xl">
    <p class="mb-5 text-sm text-parchment-200">
      Export both your lists as a JSON file, or import one, for example to copy them to another
      environment. Importing replaces content already on your lists with the file's version and adds
      the rest; nothing is deleted.
    </p>
    <div class="flex flex-wrap items-center gap-3">
      <Button href="/me/export" download size="sm" variant="secondary">Export JSON</Button>
      <form
        method="POST"
        action="?/import"
        enctype="multipart/form-data"
        use:enhance={({ formElement, cancel }) => {
          if (!confirm("Import this file into your lists?")) {
            // Lets the same file be picked again.
            formElement.reset();
            cancel();
          }
        }}
      >
        <input
          bind:this={fileInput}
          type="file"
          name="file"
          accept="application/json,.json"
          class="sr-only"
          tabindex="-1"
          onchange={(event) => event.currentTarget.form?.requestSubmit()}
        />
        <Button type="button" size="sm" variant="secondary" onclick={() => fileInput?.click()}>
          Import JSON
        </Button>
      </form>
    </div>
    {#if importMessage}
      <Notice tone={imported?.ok ? "success" : "error"} class="mt-5">{importMessage}</Notice>
    {/if}
  </Panel>
{/if}

{#if data.pushPublicKey}
  <Notifications publicKey={data.pushPublicKey} />
{/if}

<!-- The service worker's build is what this device has installed, and opens offline. -->
<dl
  class="mx-auto mt-10 grid w-fit grid-cols-[auto_auto] gap-x-3 gap-y-1 font-mono text-xs text-parchment-200/70"
>
  <dt class="text-right">Deployed</dt>
  <dd>{describeVersion(data.deployedVersion)}</dd>
  <dt class="text-right">Service worker</dt>
  <dd>{worker ? describeWorkerStatus(worker) : "…"}</dd>
</dl>
