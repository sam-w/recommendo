<script lang="ts">
  import type { HandleError } from "#lib/server/profiles.ts";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  const messages: Record<HandleError, string> = {
    invalid: "3–30 characters: a–z, 0–9 and hyphens, not starting or ending with a hyphen.",
    reserved: "That handle is reserved.",
    taken: "That handle is taken.",
  };
</script>

<h1>Pick a handle</h1>
<p>Your list will be public at /@handle.</p>

<form method="POST">
  <label>
    Handle
    <input name="handle" value={form?.handle ?? data.suggestion} required />
  </label>
  {#if form?.error}
    <p>{messages[form.error]}</p>
  {/if}
  <button>Save</button>
</form>
