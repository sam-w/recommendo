<!--
  @component
  Switches the list between TV and movies, keeping its sort and grouping.
-->
<script lang="ts">
  import { page } from "$app/state";
  import { listHref, parseView } from "#lib/list-view.ts";
  import FilmIcon from "#lib/ui/FilmIcon.svelte";
  import TvIcon from "#lib/ui/TvIcon.svelte";
  import { Segmented } from "#lib/ui/index.ts";
  import type { ContentKind } from "#lib/content.ts";

  const KINDS: { value: ContentKind; label: string; icon: typeof TvIcon }[] = [
    { value: "tv", label: "TV", icon: TvIcon },
    { value: "movie", label: "Movies", icon: FilmIcon },
  ];

  const kind = $derived(parseView(page.url.searchParams).kind);
</script>

<Segmented
  label="Content type"
  showLabel={false}
  options={KINDS.map(({ value, label, icon }) => ({
    label,
    icon,
    href: listHref(page.url, { kind: value, edit: null }),
    current: value === kind,
  }))}
/>
