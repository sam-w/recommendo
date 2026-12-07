import type { SubmitFunction } from "$app/forms";
import { goto } from "$app/navigation";

/**
 * For `use:enhance`: follows a redirect without SvelteKit's scroll reset, which would otherwise
 * jump to the top or to the redirect's `#hash`. Other results get the default handling.
 */
export const keepScroll: SubmitFunction =
  () =>
  async ({ result, update }) => {
    if (result.type === "redirect") await goto(result.location, { refreshAll: true, reset: false });
    else await update();
  };
