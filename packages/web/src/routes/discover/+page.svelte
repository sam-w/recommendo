<script lang="ts">
  import { publicListPath } from "#lib/list-view.ts";
  import { RATING_NAMES } from "#lib/rating.ts";
  import { Billboard, Card, Marquee, Poster, RatingHearts, Tip } from "#lib/ui/index.ts";
  import { fortuneFor } from "./fortune.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  // Each card is pinned up a little crooked, in degrees, repeating down the list.
  const TILTS = [-1.5, 1, -0.5, 1.5, -1];
  // Degrees between neighbouring posters in a pick's fan.
  const FAN_ANGLE = 7;

  const recommendationsFrom = (count: number) =>
    `${count} ${count === 1 ? "recommendation" : "recommendations"} from:`;
</script>

<svelte:head>
  <title>Discover</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<Billboard>
  {#snippet title()}
    <Marquee level={1} size="lg" lit>Discover</Marquee>
  {/snippet}

  {#if data.people.length === 0}
    <p class="py-8 text-center font-display text-lg text-brass-200">No one is here yet.</p>
  {:else}
    <p class="mb-8 text-center font-display text-lg text-brass-200">
      Recommend-o has read everyone's cards.
    </p>

    <ul class="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {#each data.people as person, index (person.handle)}
        {@const fortune = fortuneFor(person.handle)}
        {@const [first] = person.picks}
        <li style:rotate="{TILTS[index % TILTS.length]}deg">
          <Card class="h-full">
            <div
              class="flex h-full flex-col rounded-[2px] border-4 border-double border-(--accent)/35 px-4 pt-3 pb-4"
            >
              <p
                class="text-center font-mono text-xs tracking-widest text-balance uppercase opacity-70"
              >
                ✦ {recommendationsFrom(person.recommended)} ✦
              </p>
              <h2 class="mt-1 text-center font-display text-2xl">
                <!-- Stretched over the card, so all of it is the link. -->
                <a
                  href={publicListPath(person.handle, true)}
                  class="no-underline after:absolute after:inset-0 after:z-10 after:rounded-sm"
                >
                  @{person.handle}
                </a>
              </h2>

              <!-- Centred in what's left, so short fortunes don't leave a gap above the footer. -->
              <div class="flex flex-1 flex-col justify-center">
                {#if first}
                  <ul class="mt-4 flex justify-center">
                    {#each person.picks as pick, at (at)}
                      {@const turn = (at - (person.picks.length - 1) / 2) * FAN_ANGLE}
                      <!-- Above the card's link, so its tip opens; raised over its neighbours on
                         hover. -->
                      <li
                        class="relative z-20 flex not-first:-ml-5 hover:z-30"
                        style:rotate="{turn}deg"
                        style:translate="0 {Math.abs(turn) / 2}px"
                      >
                        <Tip label={pick.title}>
                          <Poster src={pick.imageUrl} width={80} mobileWidth={72} />
                        </Tip>
                      </li>
                    {/each}
                  </ul>
                  {#if first.rating}
                    <p
                      class="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold tracking-widest text-(--accent) uppercase"
                    >
                      <RatingHearts rating={first.rating} />
                      {RATING_NAMES[first.rating]}
                    </p>
                  {/if}
                  <p class="mt-3 text-center italic">
                    {fortune.before}<span class="font-semibold not-italic">{first.title}</span
                    >{fortune.after}
                  </p>
                {:else}
                  <p class="mt-4 text-center italic">The mists around this one have yet to part.</p>
                {/if}
              </div>

              <p
                class="pt-4 text-center text-xs font-semibold tracking-widest text-(--accent) uppercase"
              >
                Read their cards →
              </p>
            </div>
          </Card>
        </li>
      {/each}
    </ul>
  {/if}
</Billboard>
