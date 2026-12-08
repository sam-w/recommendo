<!--
  @component
  The page frame: velvet curtains drawn back on either side, held by brass tiebacks, under a
  swagged pelmet. They are one screen tall and scroll away with the page. Content is padded clear
  of the pelmet. With `curtains` off, it is a bare dark stage.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import pelmet from "#lib/assets/pelmet.webp";
  import type { Painted } from "./curtain.ts";
  import type { CurtainRequest } from "./curtain.worker.ts";

  let { curtains = true, children }: { curtains?: boolean; children: Snippet } = $props();

  let painted = $state(false);

  // The cloth is painted to fit, in a worker, and repainted when the curtain changes size. One
  // paint runs at a time; sizes that arrive meanwhile collapse into one more paint after it.
  const paint: Attachment<HTMLCanvasElement> = (left) => {
    const right = left.nextElementSibling as HTMLCanvasElement;
    const worker = new Worker(new URL("./curtain.worker.ts", import.meta.url), { type: "module" });
    let sent: CurtainRequest | undefined;
    let stale = false;

    function request() {
      if (sent) {
        stale = true;
        return;
      }
      const { clientWidth: width, clientHeight: height } = left;
      if (!width || !height) return;
      sent = { scale: Math.min(devicePixelRatio, 2), width, height };
      worker.postMessage(sent);
    }

    worker.addEventListener("message", ({ data }: MessageEvent<Painted>) => {
      sent = undefined;
      left.width = right.width = data.width;
      left.height = right.height = data.height;
      left.getContext("2d")!.putImageData(new ImageData(data.data, data.width, data.height), 0, 0);
      right.getContext("2d")!.drawImage(left, 0, 0);
      painted = true;
      if (stale) {
        stale = false;
        request();
      }
    });

    const observer = new ResizeObserver(request);
    observer.observe(left);
    return () => {
      observer.disconnect();
      worker.terminate();
    };
  };
</script>

<div class={["stage relative min-h-dvh overflow-x-clip", !curtains && "bare"]}>
  {#if curtains}
    <div class="curtains" aria-hidden="true">
      <div class="pelmet" style:background-image="url({pelmet})"></div>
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
    background-repeat: repeat-x;
    background-position: center top;
    background-size: auto 100%;
    filter: drop-shadow(0 6px 10px rgb(0 0 0 / 0.6));
  }
</style>
