<!--
  @component
  A button that shows a QR code for the user's public page, for sharing it in person. Opening the
  page with `?qr` (the home screen shortcut) shows it straight away.

  The open dialog is a history entry, so a phone's Back button closes it.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { pushState, replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import { Button, FortuneCard, QrCode } from "#lib/ui/index.ts";

  let { handle }: { handle: string } = $props();

  let dialog = $state<HTMLDialogElement>();
  const url = $derived(new URL(`/@${handle}`, page.url.origin));

  const show = () => pushState("", { qr: true });

  onMount(() => {
    if (!page.url.searchParams.has("qr")) return;
    // Swap `?qr` for a history entry, so closing it lands on the plain list rather than `?qr`.
    const underneath = new URL(page.url.href);
    underneath.searchParams.delete("qr");
    replaceState(underneath, {});
    show();
  });

  $effect(() => {
    if (page.state.qr && !dialog?.open) dialog?.showModal();
    if (!page.state.qr && dialog?.open) dialog.close();
  });

  function onclose() {
    // Closed some other way than Back: leave its history entry too.
    if (page.state.qr) history.back();
  }

  function onclick(event: MouseEvent) {
    // Taps on the backdrop land on the dialog itself.
    if (event.target === dialog) dialog.close();
  }
</script>

<Button variant="secondary" size="sm" onclick={show}>
  Share <span class="text-base leading-none" aria-hidden="true">☞</span>
</Button>

<!-- Escape closes it from the keyboard; the click handler only adds tapping outside. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
  bind:this={dialog}
  {onclose}
  {onclick}
  aria-labelledby="public-page-qr"
  class="m-auto w-full max-w-sm bg-transparent p-4 backdrop:bg-black/75"
>
  <FortuneCard kicker="Recommendations from:" headingId="public-page-qr">
    {#snippet heading()}@{handle}{/snippet}
    <!-- A slip pasted on the card. -->
    <QrCode text={url.href} class="mt-4 rounded-[2px] shadow-[0_1px_3px_rgb(0_0_0/0.45)]" />
    <p class="mt-3 text-center font-mono text-sm break-all opacity-80 select-all">
      {url.host}{url.pathname}
    </p>
    <form method="dialog" class="mt-2 flex justify-center">
      <Button variant="ghost">Close</Button>
    </form>
  </FortuneCard>
</dialog>
