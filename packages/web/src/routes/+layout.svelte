<script lang="ts">
  import "@fontsource/rye/index.css";
  import "@fontsource/share-tech-mono/index.css";
  import "@fontsource-variable/fraunces/opsz.css";
  import "@fontsource-variable/fraunces/opsz-italic.css";
  import frauncesUrl from "@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2?url";
  import ryeUrl from "@fontsource/rye/files/rye-latin-400-normal.woff2?url";
  import "../app.css";
  import { page, updated } from "$app/state";
  import { applyUpdate } from "#lib/app-update.ts";
  import CardThemeToggle from "#lib/CardThemeToggle.svelte";
  import favicon from "#lib/assets/favicon.png";
  import { cardThemeCookie, setCardTheme, type CardTheme } from "#lib/card-theme.ts";
  import { Recommendo, Stage, UpdateBanner } from "#lib/ui/index.ts";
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
  // On your own lists he isn't a link home.
  const linkHome = $derived(!page.route.id?.startsWith("/me"));
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  <!-- Titles and body text, fetched with the page rather than once the styles show they're needed. -->
  <link rel="preload" as="font" type="font/woff2" href={ryeUrl} crossorigin="anonymous" />
  <link rel="preload" as="font" type="font/woff2" href={frauncesUrl} crossorigin="anonymous" />
</svelte:head>

<div data-card-theme={cardTheme}>
  <!-- SvelteKit checks for a newer deploy when the app comes back into view, on navigation and hourly. -->
  {#if updated.current}
    <UpdateBanner onupdate={() => applyUpdate(navigator.serviceWorker, () => location.reload())} />
  {/if}
  <Stage curtains={!home}>
    <!-- The page's first panel hides the foot of his cabinet. Under the curtains, he also stands
         clear of the pelmet's tassels. -->
    <header class={["tucked flex justify-center", home ? "pt-2" : "pt-6"]}>
      {#if linkHome}
        <a href="/" class="recede block no-underline" aria-label="recommendo home">
          <Recommendo class={home ? "w-64 sm:w-96" : "w-70 sm:w-104"} />
        </a>
      {:else}
        <div class="recede"><Recommendo class="w-70 sm:w-104" /></div>
      {/if}
    </header>

    <!-- Above the header, so the page slides over Recommend-o as he recedes. -->
    <main class="relative z-10 mx-auto max-w-6xl pb-16">
      {@render children()}
    </main>

    <footer class="mx-auto max-w-6xl pb-6 text-center text-xs text-parchment-200/70">
      <div class="mb-6 flex items-center justify-center gap-3">
        <CardThemeToggle />
        <a href="/settings">Settings</a>
      </div>
      <div class="border-t border-brass-700/40 pt-6">
        <a href="/">recommendo</a>. Content details from
        <a href="https://www.themoviedb.org/">TMDB</a>. This product uses the TMDB API but is not
        endorsed or certified by TMDB.
        <p class="mt-1">
          Where-to-watch data provided by <a href="https://www.justwatch.com/au">JustWatch</a> and
          by
          <a href="https://www.movieofthenight.com/about/api"
            >Streaming Availability API by Movie of the Night</a
          >.
        </p>
      </div>
    </footer>
  </Stage>
</div>

<style>
  /* Parallax: as the page slides over Recommend-o, he drifts down at half the scroll speed,
     reaching his lowest once the page has scrolled three quarters of the screen's height. He
     vanishes down to his eyes by about when they go under the page's first sign or off the top. */
  @supports (animation-timeline: scroll()) {
    .recede {
      animation:
        drift linear both,
        vanish linear both;
      animation-timeline: scroll(root block), scroll(root block);
      animation-range:
        0 75vh,
        0 25rem;
    }

    @media (width >= 40rem) {
      .recede {
        animation-range:
          0 75vh,
          0 39rem;
      }
    }
  }

  .tucked {
    margin-bottom: -12px;
  }

  .tucked + main > :global(:first-child) {
    margin-top: 0;
  }

  @keyframes drift {
    to {
      translate: 0 37.5vh;
    }
  }

  @keyframes vanish {
    to {
      --vanish: 1;
    }
  }
</style>
