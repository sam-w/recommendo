<script lang="ts">
  import { Billboard, Card } from "#lib/ui/index.ts";
  import Manicule from "#lib/ui/Manicule.svelte";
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
      <p class="mt-1 font-mono text-sm tracking-widest uppercase opacity-80">
        Infinite content awaits
      </p>
      <p class="mt-3">
        Keep track of what you mean to consume and what you recommend, and share it with anyone at
        your own page.
      </p>
      <p class="mt-5 text-sm font-semibold tracking-widest text-(--accent) uppercase">
        {data.signedIn ? "Enter" : "Sign in with Google"}<Manicule class="text-base" />
      </p>
    </Card>
  </Billboard>
{/snippet}

{#if data.signedIn}
  {@render board()}
{:else}
  <form method="POST" action="?/signIn">{@render board()}</form>
{/if}
