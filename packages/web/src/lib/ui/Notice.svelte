<!--
  @component
  A short status message. `tone` sets the colour and the ARIA role: errors are alerts, the rest
  are polite status updates.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    tone = "info",
    children,
    class: className,
  }: { tone?: "info" | "success" | "error"; children: Snippet; class?: string } = $props();

  const tones = {
    info: "border-brass-500/60 bg-brass-300/10 text-brass-100",
    success: "border-mystic-400/60 bg-mystic-400/10 text-mystic-300",
    error: "border-red-500/70 bg-red-950/60 text-red-200",
  };
</script>

<div
  role={tone === "error" ? "alert" : "status"}
  class={["rounded-md border px-4 py-3 text-sm", tones[tone], className]}
>
  {@render children()}
</div>
