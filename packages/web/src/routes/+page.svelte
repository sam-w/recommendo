<script lang="ts">
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>recommendo</title>
</svelte:head>

<h1>recommendo</h1>

{#if data.signedIn}
  <p><a href="/me">My list</a></p>
{:else}
  <form method="POST" action="?/signIn">
    <button>Sign in with Google</button>
  </form>
{/if}
