<script lang="ts">
  import { Billboard, Card } from "#lib/ui/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  // Rounded like the board, so its focus ring follows the frame.
  const coverClass = "absolute inset-0 z-20 cursor-pointer rounded-[inherit]";
</script>

<svelte:head>
  <title>recommendo</title>
</svelte:head>

<h1 class="sr-only">recommendo</h1>

{#snippet board()}
  <Billboard class="group mx-auto max-w-xl">
    {#snippet cover()}
      {#if data.signedIn}
        <a href="/me" class={coverClass}><span class="sr-only">My list</span></a>
      {:else}
        <button class={coverClass}><span class="sr-only">Sign in with Google</span></button>
      {/if}
    {/snippet}
    <Card
      class="text-center transition duration-200 group-hover:-translate-y-0.5 group-hover:rotate-[-0.25deg]"
    >
      <p class="font-display text-3xl leading-snug text-(--accent) sm:text-4xl">Step right up!</p>
      <p class="mt-3">
        Keep a list of the TV shows you recommend, and share it with anyone at your own page.
      </p>
      <p class="mt-5 text-sm font-semibold tracking-widest text-(--accent) uppercase">
        {data.signedIn ? "Your list awaits" : "Sign in with Google"} →
      </p>
    </Card>
  </Billboard>
{/snippet}

{#if data.signedIn}
  {@render board()}
{:else}
  <form method="POST" action="?/signIn">{@render board()}</form>
{/if}
