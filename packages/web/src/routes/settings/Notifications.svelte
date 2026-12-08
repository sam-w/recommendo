<!--
  @component
  Turns push notifications on or off for this device. What the browser allows is only known once
  the page is running, so nothing shows until then.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { pushState, sendTest, turnOff, turnOn, type PushState } from "#lib/push.ts";
  import { Button, Notice, Panel } from "#lib/ui/index.ts";

  let { publicKey }: { publicKey: string } = $props();

  let status: PushState | undefined = $state();
  let busy = $state(false);
  let tested: number | undefined = $state();

  onMount(() => {
    void pushState().then((current) => (status = current));
  });

  async function run(change: () => Promise<PushState>) {
    busy = true;
    tested = undefined;
    try {
      status = await change();
    } finally {
      busy = false;
    }
  }

  async function test() {
    busy = true;
    try {
      tested = await sendTest();
    } finally {
      busy = false;
    }
  }
</script>

<Panel heading="Notifications" class="mx-auto mt-10 max-w-xl">
  <p class="mb-5 text-sm text-parchment-200">
    Get notifications from recommendo on this device. What they'll tell you about is coming soon.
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
    <p class="mb-4">Notifications are on for this device.</p>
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
