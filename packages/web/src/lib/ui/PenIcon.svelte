<!--
  @component
  A fountain pen nib, pointing down and left, with its breather hole and slit cut out. Marks editing. Filled with the current text colour. Decorative: sits beside a button's label.

  Traced from a reference image with potrace; the cut-outs are even-odd holes in the one path.
-->
<script lang="ts">
  let { class: className }: { class?: string } = $props();
</script>

<svg
  viewBox="0 0 512 512"
  fill="currentColor"
  aria-hidden="true"
  class={["size-[1.15em] shrink-0", className]}
>
  <path
    fill-rule="evenodd"
    d="M368 1C366 2 351 21 314 69C286 105 262 135 262 135C261 136 260 136 257 135C241 127 224 138 224 156C224 160 223 163 222 164C222 165 219 169 216 172C195 204 145 249 112 267C98 275 96 279 97 293C98 315 81 358 46 422C38 436 37 437 35 437C23 437 10 446 4 459C-11 490 22 523 53 508C65 503 75 489 75 477C75 475 76 474 89 467C153 431 197 414 219 415C233 416 237 414 245 400C263 367 307 317 341 295C349 289 350 288 356 288C374 288 384 271 377 255C376 251 376 251 378 249C379 248 410 224 445 197C515 142 513 144 512 135C511 132 504 124 447 67C410 30 381 2 379 1C375 0 372 0 368 1ZM188 314C198 318 203 329 198 340C195 347 185 352 177 350L174 349L121 402L68 455L62 449L57 444L110 391L163 339L162 335C158 321 174 308 188 314Z"
  />
</svg>
