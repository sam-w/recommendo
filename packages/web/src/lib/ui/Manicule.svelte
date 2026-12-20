<!--
  @component
  A manicule, the printer's pointing hand: ☞, or ☜ with `back`. Decorative. Size it with `class`.

  Put it right against the words, with no space between: its margin stands in for one, so a link's
  underline stops at the words and leaves the hand clear.
-->
<script lang="ts">
  let { back = false, class: className }: { back?: boolean; class?: string } = $props();
</script>

<!-- Inline-block, as underlines don't carry into one. -->
<span
  aria-hidden="true"
  class={["inline-block leading-none", back ? "me-[0.25em]" : "ms-[0.25em]", className]}
  >{back ? "☜" : "☞"}</span
>
