<script lang="ts">
  import {
    Badge,
    Billboard,
    Button,
    Card,
    Checkbox,
    Field,
    FortuneCard,
    Input,
    Loading,
    Marquee,
    Notice,
    Panel,
    Poster,
    QrCode,
    Radio,
    RatingHearts,
    Segmented,
    Textarea,
    Tip,
    UpdateBanner,
  } from "#lib/ui/index.ts";

  import Bulbs from "#lib/ui/Bulbs.svelte";
  import ComedyIcon from "#lib/ui/ComedyIcon.svelte";
  import GroupIcon from "#lib/ui/GroupIcon.svelte";
  import HeartIcon from "#lib/ui/HeartIcon.svelte";
  import Manicule from "#lib/ui/Manicule.svelte";
  import PenIcon from "#lib/ui/PenIcon.svelte";
  import { RATING_NAMES, RATINGS } from "#lib/rating.ts";
  import FilmIcon from "#lib/ui/FilmIcon.svelte";
  import TvIcon from "#lib/ui/TvIcon.svelte";
  import sadClown from "#lib/assets/sad-clown.svg";

  const NETFLIX_LOGO = "https://image.tmdb.org/t/p/w92/rK1KljqmbvO9HQa1PBFLILWah72.png";

  let picked = $state("one");
  let consumed = $state(false);
</script>

<svelte:head>
  <title>UI components</title>
  <meta name="robots" content="noindex" />
</svelte:head>

{#snippet section(title: string)}
  <h2 class="mt-12 mb-4 text-xs font-semibold tracking-[0.3em] text-brass-400 uppercase">
    {title}
  </h2>
{/snippet}

<div class="text-center">
  <Marquee level={1} size="lg" lit>UI components</Marquee>
</div>

{@render section("Marquee")}
<div class="flex flex-wrap items-center gap-4">
  <Marquee level={3} size="sm">Small</Marquee>
  <Marquee level={3}>Medium</Marquee>
  <Marquee level={3} size="lg">Large</Marquee>
  <Marquee level={3} lit>Lit</Marquee>
</div>
<div class="mt-6 flex flex-wrap items-start gap-6">
  <Marquee level={3}>
    With a footer
    {#snippet footer()}{@render kinds("#footer")}{/snippet}
  </Marquee>
  <Marquee level={3} size="lg" lit>
    Lit, with a footer
    {#snippet footer()}{@render kinds("#lit-footer")}{/snippet}
  </Marquee>
</div>

{#snippet kinds(prefix: string)}
  <Segmented
    label="Content type"
    showLabel={false}
    options={[
      { label: "TV", icon: TvIcon, href: `${prefix}-tv`, current: true },
      { label: "Movies", icon: FilmIcon, href: `${prefix}-movies`, current: false },
    ]}
  />
{/snippet}

{@render section("Button")}
<div class="flex flex-col gap-4">
  {#each ["sm", "md", "lg"] as const as size (size)}
    <div class="flex flex-wrap items-center gap-3">
      <Button {size}>Primary</Button>
      <Button {size} variant="secondary">Secondary</Button>
      <Button {size} variant="ghost">Ghost</Button>
      <Button {size} variant="danger">Delete</Button>
    </div>
  {/each}
  <div class="flex flex-wrap items-center gap-3">
    <Button href="#top">As a link</Button>
    <Button disabled>Disabled</Button>
  </div>
</div>

{@render section("Segmented")}
<div class="flex flex-wrap gap-6">
  <Segmented
    label="Sort"
    options={[
      { label: "Recently added", href: "#added", current: true },
      { label: "Release date", href: "#released", current: false },
    ]}
  />
  <Segmented
    label="Group"
    options={[
      { label: "None", href: "#none", current: false },
      { label: "Service", href: "#service", current: true },
      { label: "Genre", href: "#genre", current: false },
      { label: "Status", href: "#status", current: false },
    ]}
  />
  <Segmented
    label="With icons"
    options={[
      { label: "TV", icon: TvIcon, href: "#tv", current: false },
      { label: "Movies", icon: FilmIcon, href: "#movies", current: true },
    ]}
  />
</div>

{@render section("Group headings: Marquee with an icon")}
<div class="flex flex-wrap items-center gap-4">
  {#each [["Netflix", "/rK1KljqmbvO9HQa1PBFLILWah72.png"], ["ABC iview", "/wy6HfNZHCKX2q9gTGk0Rgutd0VA.png"], ["Stan", "/6dOWQKIRIxDmX5FD4g5dPsHxFn3.png"], ["SBS On Demand", "/o337eBcyEUYm1kcFkgkaOLLjnEz.png"], ["Disney+", "/5eZ872CghnHFLB1j8grszbrx0dx.png"]] as [name, path] (name)}
    <Marquee level={3} size="sm" icon="https://image.tmdb.org/t/p/w92{path}" count={3}>
      {name}
    </Marquee>
  {/each}
  {#each ["Not streaming in Australia", "Cancelled"] as name (name)}
    <Marquee level={3} size="sm" icon={sadClown} count={2}>{name}</Marquee>
  {/each}
</div>

{@render section("GroupIcon sizes")}
<div class="flex flex-wrap items-center gap-4 text-brass-200">
  <GroupIcon src={NETFLIX_LOGO} />
  <GroupIcon src={NETFLIX_LOGO} size="2.5em" />
  <GroupIcon src={sadClown} size="2.5em" />
</div>

{@render section("Notice and Loading")}
<div class="flex flex-col gap-3">
  <Notice>Recommend-o is consulting the spirits.</Notice>
  <Notice tone="success">Added Severance.</Notice>
  <Notice tone="error">Lookup failed: no matching content.</Notice>
  <Loading>Fetching where to watch…</Loading>
  <Loading delay={1500}>Shown only after 1.5s, so quick loads don't flash…</Loading>
</div>

{@render section("UpdateBanner: sticks to the top of the screen in the layout")}
<!-- Update shows its busy state; with nothing to reload here, it stays that way. -->
<UpdateBanner onupdate={() => {}} />

{@render section("Panel and form fields")}
<Panel heading="Add content">
  <form class="flex flex-col gap-4" onsubmit={(event) => event.preventDefault()}>
    <Field label="Link or title" hint="Paste a Netflix, Stan or iview link, or type a title.">
      <Input placeholder="https://www.netflix.com/title/…" />
    </Field>
    <Field label="Handle" error="That handle is taken.">
      <Input value="recommendo" />
    </Field>
    <Field label="Note">
      <Textarea rows={3} placeholder="Why should they consume it?" />
    </Field>
    <fieldset class="flex flex-col gap-2">
      <legend class="mb-2 text-sm font-semibold">Which one?</legend>
      <Radio bind:group={picked} value="one">The Office (2001)</Radio>
      <Radio bind:group={picked} value="two">The Office (2005)</Radio>
    </fieldset>
    <Checkbox bind:checked={consumed}>I've consumed it</Checkbox>
    <div><Button>Find</Button></div>
  </form>
</Panel>

{@render section("Panel without a heading, with content above")}
<Panel>
  {#snippet above()}
    <p class="mb-5 border-b border-brass-700/40 pb-4 text-sm">Above the panel's content</p>
  {/snippet}
  <p>A panel's content with no heading.</p>
</Panel>

{@render section("Badge and Poster")}
<div class="flex flex-wrap items-end gap-6">
  <div class="flex flex-wrap gap-2">
    <Badge tone="free" href="#sbs">SBS On Demand</Badge>
    <Badge tone="subscription" href="#netflix">Netflix</Badge>
    <Badge>Drama</Badge>
    <Badge href="#plain">Plain, as a link</Badge>
  </div>
  <Poster src={null} />
  <Poster src="https://image.tmdb.org/t/p/w342/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg" />
</div>

{@render section("RatingHearts")}
<div class="flex flex-wrap items-center gap-6">
  {#each RATINGS as rating (rating)}
    <Marquee level={3} size="sm" count={2}>
      <RatingHearts {rating} class="mr-1.5 align-[-0.1em]" />{RATING_NAMES[rating]}
    </Marquee>
  {/each}
</div>

{@render section("QrCode and FortuneCard")}
<div class="flex flex-wrap items-start gap-6">
  <FortuneCard kicker="Recommendations from:" class="w-80">
    {#snippet heading()}@sam{/snippet}
    <QrCode
      text="https://recommend-o.vercel.app/@sam"
      class="mt-4 rounded-[2px] shadow-[0_1px_3px_rgb(0_0_0/0.45)]"
    />
  </FortuneCard>
  <QrCode text="https://recommend-o.vercel.app/@abcdefghijklmnopqrstuvwxyz0123" class="w-60" />
</div>

{@render section("Billboard and Card")}
<Billboard>
  {#snippet title()}<Marquee level={3} lit>Now showing</Marquee>{/snippet}
  {#snippet titleAside()}<a href="#coming-soon">Coming soon<Manicule class="text-lg" /></a
    >{/snippet}
  <div class="grid gap-5 sm:grid-cols-2">
    <Card>
      <div class="flex gap-4">
        <Poster src={null} width={72} />
        <div class="flex min-w-0 flex-col gap-2">
          <h3 class="font-display text-xl leading-snug">
            <Tip label="Comedy" class="pr-1 align-[-0.1em]"><ComedyIcon /></Tip>
            A Comedy
            <Tip label="God-tier" class="align-[-0.1em]">
              <RatingHearts rating={1} class="text-(--accent)" />
            </Tip> (2024)
          </h3>
          <p class="text-sm">A short description sits here.</p>
          <div class="flex flex-wrap items-center gap-1.5 text-sm">
            <Badge tone="free">ABC iview</Badge>
            <Badge tone="subscription">Stan</Badge>
            <a
              href="#tmdb"
              aria-label="All ways to watch"
              title="All ways to watch"
              class="text-xl leading-none no-underline">☞</a
            >
          </div>
          <a href="#tmdb" class="text-sm">A link on parchment</a>
          <div class="flex gap-2">
            <Button variant="secondary"><PenIcon /> Edit</Button>
            <Button variant="secondary"><HeartIcon /> Recommended</Button>
            <Button variant="danger">Delete</Button>
          </div>
        </div>
      </div>
    </Card>
    <Card>
      <Field label="A field on parchment" error="Errors stay readable here too.">
        <Input value="Some text" />
      </Field>
    </Card>
  </div>
</Billboard>

{@render section("Billboard without a title, with a cover")}
<Billboard class="group mx-auto max-w-md">
  {#snippet cover()}
    <a href="#cover" class="absolute inset-0 z-20 rounded-[inherit]">
      <span class="sr-only">The whole board is a link</span>
    </a>
  {/snippet}
  <Card class="text-center">The whole board is a link.</Card>
</Billboard>

{@render section("Bulbs")}
<div class="relative h-28 w-56 rounded-[18px] bg-wood-800">
  <Bulbs inset={14} radius={18} cornerPull={2} />
</div>
