<script lang="ts">
  import favicon from "#lib/assets/favicon.svg";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<hr />
<footer>
  <a href="/">recommendo</a>. Show details from
  <a href="https://www.themoviedb.org/">TMDB</a>. This product uses the TMDB API but is not endorsed
  or certified by TMDB.
</footer>
