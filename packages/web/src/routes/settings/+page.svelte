<script lang="ts">
  import { enhance } from "$app/forms";
  import { Button, Panel } from "#lib/ui/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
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
