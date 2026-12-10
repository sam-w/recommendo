<!--
  @component
  A list group's sign, with its count and, for a service group, a button to hide that service.
-->
<script lang="ts">
  import { applyAction, enhance, type SubmitFunction } from "$app/forms";
  import { invalidateAll } from "$app/navigation";
  import { page } from "$app/state";
  import { online } from "svelte/reactivity/window";
  import type { Group } from "#lib/grouping.ts";
  import { Button, Marquee, RatingHearts } from "#lib/ui/index.ts";

  let { group }: { group: Group<unknown> } = $props();

  // The hide action redirects back here; reloading the data instead keeps the scroll position. Its
  // result belongs to /settings, so it isn't applied to this page's form.
  const hideService: SubmitFunction =
    () =>
    async ({ result }) => {
      if (result.type === "error") await applyAction(result);
      else await invalidateAll();
    };
</script>

<div class="mb-4 flex flex-wrap items-center gap-3">
  <Marquee level={3} size="sm" icon={group.icon} count={group.items.length}>
    {#if group.rating}<RatingHearts rating={group.rating} class="mr-1.5 align-[-0.1em]" />{/if}
    {group.label}
  </Marquee>
  <!-- Unknown (undefined) while rendering on the server, which is only ever online. -->
  {#if group.serviceId && online.current !== false}
    <form method="POST" action="/settings?/hide" use:enhance={hideService}>
      <input type="hidden" name="service" value={group.serviceId} />
      <input type="hidden" name="redirectTo" value={page.url.pathname + page.url.search} />
      <Button size="sm" variant="ghost" title="Hide content only on {group.label}">Hide</Button>
    </form>
  {/if}
</div>
