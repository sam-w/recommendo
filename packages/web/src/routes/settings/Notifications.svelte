<!--
  @component
  Turns notifications on or off for this device. What the browser allows is only known once
  the page is running, so nothing shows until then.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import {
    checkInBackground,
    pushState,
    sendTest,
    turnOff,
    turnOn,
    type PushState,
  } from "#lib/push.ts";
  import { Button, Notice, Panel } from "#lib/ui/index.ts";

  /** Null when this server doesn't send push; notifications then come from the service worker. */
  let { publicKey }: { publicKey: string | null } = $props();

  let status: PushState | undefined = $state();
  /** Whether this device checks for newly streaming content in the background; known once on. */
  let background: boolean | undefined = $state();
  let busy = $state(false);
  let tested: number | undefined = $state();

  onMount(() => {
    void pushState(publicKey).then(settle);
  });

  async function settle(current: PushState) {
    status = current;
    background = current === "on" ? await checkInBackground() : undefined;
  }

  async function run(change: () => Promise<PushState>) {
    busy = true;
    tested = undefined;
    try {
      await settle(await change());
    } finally {
      busy = false;
    }
  }

  async function test() {
    busy = true;
    try {
      tested = await sendTest(publicKey);
    } finally {
      busy = false;
    }
  }
</script>

<Panel heading="Notifications" class="mx-auto mt-10 max-w-xl">
  <p class="mb-5 text-sm text-parchment-200">
    Be notified when content on your To consume list becomes available.
  </p>

  {#if status === "unsupported"}
    <p>This browser can't show notifications from recommendo.</p>
  {:else if status === "install-first"}
    <p>
      On iPhone and iPad, add recommendo to your Home Screen first: tap Share, then Add to Home
      Screen, and open it from there.
    </p>
  {:else if status === "blocked"}
    <p>
      Notifications are blocked for recommendo. Allow them in your browser's settings for this site,
      then come back.
    </p>
  {:else if status === "off"}
    <Button size="sm" disabled={busy} onclick={() => run(() => turnOn(publicKey))}>
      Turn on notifications
    </Button>
  {:else if status === "on"}
    <p class="mb-4">
      Notifications are on for this device.
      {#if background === true}
        It checks for newly streaming content in the background, about once a day.
      {:else if background === false}
        It checks for newly streaming content when you open recommendo.
      {/if}
    </p>
    <div class="flex flex-wrap items-center gap-3">
      <Button size="sm" variant="secondary" disabled={busy} onclick={test}>
        Send a test notification
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onclick={() => run(turnOff)}>
        Turn off
      </Button>
    </div>
    {#if tested !== undefined}
      <Notice tone={tested > 0 ? "success" : "error"} class="mt-5">
        {tested > 0
          ? `Sent to ${tested} ${tested === 1 ? "device" : "devices"}.`
          : "It didn't reach any device. Try turning notifications off and on again."}
      </Notice>
    {/if}
  {/if}
</Panel>
