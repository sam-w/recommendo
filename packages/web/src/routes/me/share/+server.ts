import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

/**
 * Where the phone's share sheet sends what's shared to the installed app (`share_target` in
 * `manifest.webmanifest`): on to To consume, which looks it up in its add form.
 */
export const GET: RequestHandler = ({ url }) => {
  redirect(303, `/me?${new URLSearchParams({ find: sharedQuery(url.searchParams) })}`);
};

/** A shared link if there is one, since it finds content more reliably than words do. */
function sharedQuery(params: URLSearchParams): string {
  const field = (name: string) => params.get(name)?.trim() ?? "";
  const url = field("url");
  if (url) return url;
  const text = field("text");
  // Apps usually share their link inside the text, after something like "Check out X on Netflix".
  const link = /https?:\/\/\S+/.exec(text)?.[0];
  return link ?? (text || field("title"));
}
