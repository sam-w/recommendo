<!--
  @component
  A quiet icon toggle for the card theme: Auto (follow the device), Light or Dark. Needs the root
  layout's card theme.
-->
<script lang="ts">
  import { CARD_THEMES, getCardTheme, type CardTheme } from "#lib/card-theme.ts";

  const theme = getCardTheme();

  const icons: Record<CardTheme, string> = {
    // Half-filled circle
    system: "M12 3a9 9 0 1 0 0 18V3Z M12 3a9 9 0 0 1 0 18",
    // Sun
    light:
      "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4",
    // Crescent moon
    dark: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  };
</script>

<div role="group" aria-label="Card theme" class="inline-flex items-center gap-0.5">
  {#each CARD_THEMES as option (option.value)}
    {@const current = option.value === theme.current}
    <button
      type="button"
      aria-label="{option.label} cards"
      title="{option.label} cards"
      aria-pressed={current}
      onclick={() => (theme.current = option.value)}
      class={[
        "cursor-pointer rounded-full p-1 transition",
        current ? "text-brass-300" : "text-parchment-200/35 hover:text-parchment-200/80",
      ]}
    >
      <svg
        viewBox="0 0 24 24"
        class="size-3.5"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d={icons[option.value]} fill={option.value === "system" ? "currentColor" : "none"} />
      </svg>
    </button>
  {/each}
</div>
