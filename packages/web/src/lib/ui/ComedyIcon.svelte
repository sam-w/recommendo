<!--
  @component
  A carved comedy theatre mask, tilted: laughing eyes, raised brows, a nose, smile lines and an open
  grin are cut out, and faint highlights on the brow, cheeks, nose and chin give it relief. Filled
  with the current text colour, a little larger than the text so the carving stays legible. Marks
  comedy content. Decorative: name it, e.g. by wrapping it in a Tip.

  The carving is a mask over one silhouette, so translucent ink doesn't darken where parts overlap.
-->
<script lang="ts">
  let { class: className }: { class?: string } = $props();

  // Every card with the mask has its own copy; ids must not repeat on the page.
  const uid = $props.id();
</script>

<svg
  viewBox="6 3 34 44"
  fill="currentColor"
  aria-hidden="true"
  class={["h-[1.3em] w-[1em] shrink-0", className]}
>
  <defs>
    <radialGradient id="{uid}-highlight">
      <stop offset="0" stop-color="black" stop-opacity="0.36" />
      <stop offset="1" stop-color="black" stop-opacity="0" />
    </radialGradient>
    <mask id="{uid}-carving" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
      <rect width="48" height="48" fill="white" />
      <!-- Lit from the top left. -->
      <g fill="url(#{uid}-highlight)">
        <ellipse cx="21.75" cy="8.2" rx="6" ry="3.4" />
        <ellipse cx="17.81" cy="24" rx="2.54" ry="4.5" />
        <ellipse cx="29.34" cy="24" rx="2.54" ry="4.5" />
        <ellipse cx="23.55" cy="23.5" rx="1.24" ry="2.2" />
        <ellipse cx="23.25" cy="43.6" rx="1.8" ry="1.4" />
      </g>
      <g fill="black">
        <!-- Eyes, mouth, brows, smile lines and lower lip. -->
        <path d="M13.12 19.2C14.62 13.8 19.88 13 22.2 17.8C19.5 17.4 15.75 17.8 13.12 19.2Z" />
        <path d="M34.88 19.2C33.38 13.8 28.12 13 25.8 17.8C28.5 17.4 32.25 17.8 34.88 19.2Z" />
        <path
          d="M14.25 29.5C17.62 31.2 21 30.2 24 31.2C27 30.2 30.38 31.2 33.75 29.5C31.5 36.5 27.75 38.6 24 38.6C20.25 38.6 16.5 36.5 14.25 29.5Z"
        />
        <path d="M22.88 13.2C20.62 9.2 15.75 8.7 11.85 11.6C15.75 10.2 20.25 10.6 22.05 14.2Z" />
        <path d="M25.12 13.2C27.38 9.2 32.25 8.7 36.15 11.6C32.25 10.2 27.75 10.6 25.95 14.2Z" />
        <path d="M20.25 25.4C16.5 25.9 13.88 28.4 13.2 33.2C14.4 29.5 16.88 27.3 20.25 26.8Z" />
        <path d="M27.75 25.4C31.5 25.9 34.12 28.4 34.8 33.2C33.6 29.5 31.12 27.3 27.75 26.8Z" />
        <path d="M16.88 38.2C20.25 42.6 27.75 42.6 31.12 38.2C27.75 41.2 20.25 41.2 16.88 38.2Z" />
      </g>
      <g fill="none" stroke="black" stroke-width="1.1" stroke-linecap="round">
        <!-- The sides of the nose, round each nostril. -->
        <path d="M22.65 14.6C22.35 19 21.98 22.5 21.15 25.4C20.4 27.6 21.75 29.2 23.4 28.3" />
        <path d="M25.35 14.6C25.65 19 26.02 22.5 26.85 25.4C27.6 27.6 26.25 29.2 24.6 28.3" />
      </g>
    </mask>
  </defs>
  <g transform="rotate(-8 24 24)">
    <path
      mask="url(#{uid}-carving)"
      d="M10.88 6.5C15.75 3.8 32.25 3.8 37.12 6.5C39.15 7.6 39.45 10.5 39 13.5C38.55 17 38.7 20 38.55 23C38.25 28 36.75 31 34.88 33.8C32.25 37.8 28.12 42 24 45.5C19.88 42 15.75 37.8 13.12 33.8C11.25 31 9.75 28 9.45 23C9.3 20 9.45 17 9 13.5C8.55 10.5 8.85 7.6 10.88 6.5Z"
    />
  </g>
</svg>
