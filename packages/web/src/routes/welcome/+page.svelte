<script lang="ts">
  import type { HandleError } from "#lib/server/profiles.ts";
  import { Button, Field, Input, Panel } from "#lib/ui/index.ts";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  const messages: Record<HandleError, string> = {
    invalid: "3–30 characters: a–z, 0–9 and hyphens, not starting or ending with a hyphen.",
    reserved: "That handle is reserved.",
    taken: "That handle is taken.",
  };
</script>

<svelte:head>
  <title>Pick a handle</title>
</svelte:head>

<Panel class="mx-auto max-w-xl">
  <h1 class="font-display text-2xl text-brass-300 sm:text-3xl">Pick a handle</h1>
  <p class="mt-2 mb-5 text-parchment-200">Your list will be public at /@handle.</p>

  <form method="POST" class="flex flex-col gap-4">
    <Field label="Handle" error={form?.error ? messages[form.error] : undefined}>
      <Input name="handle" value={form?.handle ?? data.suggestion} required />
    </Field>
    <div><Button>Save</Button></div>
  </form>
</Panel>
