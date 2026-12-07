<!--
  @component
  A row of linked options with one current, e.g. sort or grouping. Each option is a plain link, so
  it works without JavaScript, and picking one keeps the scroll position.
-->
<script lang="ts">
  let {
    label,
    options,
  }: { label: string; options: { label: string; href: string; current: boolean }[] } = $props();
</script>

<nav aria-label={label} class="flex flex-wrap items-center gap-2">
  <span class="text-xs font-semibold tracking-widest text-brass-300 uppercase">{label}</span>
  <span class="inline-flex flex-wrap gap-1 rounded-full bg-black/35 p-1 ring-1 ring-brass-700">
    {#each options as option (option.href)}
      <a
        href={option.href}
        aria-current={option.current ? "page" : undefined}
        data-sveltekit-reset={false}
        class={[
          "rounded-full px-3 py-1 text-sm no-underline transition",
          option.current
            ? "bg-linear-to-b from-brass-200 to-brass-500 font-semibold text-ink shadow"
            : "text-parchment-100 hover:bg-brass-300/15 hover:text-brass-200",
        ]}
      >
        {option.label}
      </a>
    {/each}
  </span>
</nav>
