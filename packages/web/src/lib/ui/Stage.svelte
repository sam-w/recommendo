<!--
  @component
  The page frame: velvet curtains drawn back on either side, held by brass tiebacks, under a
  swagged pelmet. They are one screen tall and scroll away with the page. Content is padded clear
  of the pelmet. With `curtains` off, it is a bare dark stage.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import pelmetAvif from "#lib/assets/pelmet.avif";
  import type { Painted } from "./curtain.ts";
  import type { CurtainRequest } from "./curtain.worker.ts";

  let { curtains = true, children }: { curtains?: boolean; children: Snippet } = $props();

  // Whether the curtains' canvases hold a paint; new canvases start blank.
  let painted = $state(false);
  // The latest paint and the size it was for. The stage stays while its curtains come and go (the
  // home page has none), so coming back at the same size shows them at once, without a repaint.
  let last: (CurtainRequest & { image: ImageData }) | undefined;

  // The cloth is painted to fit, in a worker, and repainted when the curtain changes size. One
  // paint runs at a time; sizes that arrive meanwhile collapse into one more paint after it.
  const paint: Attachment<HTMLCanvasElement> = (left) => {
    const right = left.nextElementSibling as HTMLCanvasElement;
    let worker: Worker | undefined;
    let sent: CurtainRequest | undefined;
    let stale = false;

    function show(image: ImageData) {
      left.width = right.width = image.width;
      left.height = right.height = image.height;
      left.getContext("2d")!.putImageData(image, 0, 0);
      right.getContext("2d")!.drawImage(left, 0, 0);
      painted = true;
    }

    function request() {
      if (sent) {
        stale = true;
        return;
      }
      const { clientWidth: width, clientHeight: height } = left;
      if (!width || !height) return;
      const scale = Math.min(devicePixelRatio, 2);
      if (last?.width === width && last.height === height && last.scale === scale) {
        if (!painted) show(last.image);
        return;
      }
      sent = { scale, width, height };
      worker ??= startWorker();
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Worker takes no target origin
      worker.postMessage(sent);
    }

    function startWorker() {
      const painter = new Worker(new URL("./curtain.worker.ts", import.meta.url), {
        type: "module",
      });
      painter.addEventListener("message", ({ data }: MessageEvent<Painted>) => {
        last = { ...sent!, image: new ImageData(data.data, data.width, data.height) };
        sent = undefined;
        show(last.image);
        if (stale) {
          stale = false;
          request();
        }
      });
      return painter;
    }

    const observer = new ResizeObserver(request);
    observer.observe(left);
    return () => {
      observer.disconnect();
      worker?.terminate();
      painted = false;
    };
  };
</script>

<svelte:head>
  <!-- A CSS background, which the browser would otherwise only find once the styles apply. -->
  {#if curtains}<link rel="preload" as="image" href={pelmetAvif} type="image/avif" />{/if}
</svelte:head>

<div class={["stage relative min-h-dvh overflow-x-clip", !curtains && "bare"]}>
  {#if curtains}
    <div class="curtains" aria-hidden="true">
      <div class="pelmet"></div>
      <canvas class={["curtain left", painted && "painted"]} {@attach paint}></canvas>
      <canvas class={["curtain right", painted && "painted"]}></canvas>
    </div>
  {/if}

  <div class="stage-content relative">
    {@render children()}
  </div>
</div>

<style>
  .stage {
    --curtain-width: clamp(24px, 10vw, 160px);
    /* One repeat of the pelmet image holds five swags; it is 2166 x 238 px. */
    --pelmet-repeat: clamp(720px, 70vw, 1100px);
    --pelmet-height: calc(var(--pelmet-repeat) * 238 / 2166);
  }

  .stage.bare {
    --curtain-width: 0px;
    --pelmet-height: 0px;
  }

  /* Clear the pelmet down to its fringe; only the longest tassels hang lower. The curtains are
     drawn back by the time the page's panels start, so content runs close to the screen edges. */
  .stage-content {
    padding-inline: 16px;
    padding-top: max(56px, calc(var(--pelmet-height) * 0.86));
  }

  /* One screen tall, at the top of the page, so they scroll out of view. In front of the page's
     panels (`z-10` in the layout), which pass behind them on narrow screens. */
  .curtains {
    position: absolute;
    inset: 0 0 auto;
    height: 100svh;
    z-index: 20;
    pointer-events: none;
  }

  .curtain {
    position: absolute;
    top: 0;
    width: var(--curtain-width);
    height: 100%;
    visibility: hidden;
    filter: drop-shadow(6px 0 14px rgb(0 0 0 / 0.7));
  }

  .curtain.painted {
    visibility: visible;
  }

  .curtain.left {
    left: 0;
  }

  /* The left curtain, mirrored. */
  .curtain.right {
    right: 0;
    scale: -1 1;
  }

  /* Centred, so a swag hangs over the middle of the stage. */
  .pelmet {
    position: absolute;
    inset: 0 0 auto;
    height: var(--pelmet-height);
    z-index: 1;
    background-image: url("../assets/pelmet.webp");
    background-repeat: repeat-x;
    background-position: center top;
    background-size: auto 100%;
    filter: drop-shadow(0 6px 10px rgb(0 0 0 / 0.6));
  }

  /* AVIF where supported. Behind @supports because the CSS minifier drops a plain fallback declared
     before image-set(). */
  @supports (background-image: image-set(url("x.avif") type("image/avif"))) {
    .pelmet {
      background-image: image-set(
        url("../assets/pelmet.avif") type("image/avif"),
        url("../assets/pelmet.webp") type("image/webp")
      );
    }
  }
</style>
