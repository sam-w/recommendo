<script lang="ts">
  import "@fontsource/rye/index.css";
  import "@fontsource/share-tech-mono/index.css";
  import "@fontsource-variable/fraunces/opsz.css";
  import "@fontsource-variable/fraunces/opsz-italic.css";
  import "../app.css";
  import { page } from "$app/state";
  import CardThemeToggle from "#lib/CardThemeToggle.svelte";
  import favicon from "#lib/assets/favicon.svg";
  import { cardThemeCookie, setCardTheme, type CardTheme } from "#lib/card-theme.ts";
  import { Recommendo, Stage } from "#lib/ui/index.ts";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();

  // Changed by the toggle straight away; the cookie keeps it for later visits.
  let cardTheme = $derived(data.cardTheme);
  setCardTheme({
    get current() {
      return cardTheme;
    },
    set current(theme: CardTheme) {
      cardTheme = theme;
      document.cookie = cardThemeCookie(theme);
    },
  });

  // The home page is a bare stage with Recommend-o at full size.
  const home = $derived(page.route.id === "/");
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

<div data-card-theme={cardTheme}>
  <Stage curtains={!home}>
    <!-- Under the curtains, he stands clear of the pelmet's tassels and the page's first panel
         hides the foot of his cabinet. -->
    <header class={["flex justify-center", home ? "pt-2 pb-6" : "tucked pt-6"]}>
      <a href="/" class="recede block no-underline" aria-label="recommendo home">
        <Recommendo class={home ? "w-64 sm:w-96" : "w-70 sm:w-104"} />
      </a>
    </header>

    <!-- Above the header, so the page slides over Recommend-o as he recedes. -->
    <main class="relative z-10 mx-auto max-w-6xl pb-16">
      {@render children()}
    </main>

    <footer
      class="mx-auto max-w-6xl border-t border-brass-700/40 py-6 text-center text-xs text-parchment-200/70"
    >
      <a href="/">recommendo</a>. Show details from
      <a href="https://www.themoviedb.org/">TMDB</a>. This product uses the TMDB API but is not
      endorsed or certified by TMDB.
      <div class="mt-3"><CardThemeToggle /></div>
    </footer>
  </Stage>
</div>

<style>
  /* Parallax: Recommend-o drifts down at half the scroll speed, then fades once he's mostly covered. */
  @supports (animation-timeline: scroll()) {
    .recede {
      animation: recede linear both;
      animation-timeline: scroll(root block);
      animation-range: 0 500px;
    }
  }

  .tucked {
    margin-bottom: -12px;
  }

  .tucked + main > :global(:first-child) {
    margin-top: 0;
  }

  @keyframes recede {
    60% {
      opacity: 1;
    }
    to {
      translate: 0 250px;
      opacity: 0;
    }
  }
</style>
