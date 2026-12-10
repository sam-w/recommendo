import type { ContentKind } from "./content";
import type { Rating } from "./rating";

/** A list item with only the fields views read, named by `id`. */
export type TestItem = {
  id: string;
  kind: ContentKind;
  tmdbId: number | null;
  releaseDate: string | null;
  rating: Rating | null;
};

export const item = (
  id: string,
  tmdbId: number | null,
  releaseDate: string | null = null,
  kind: ContentKind = "tv",
  rating: Rating | null = null,
): TestItem => ({ id, kind, tmdbId, releaseDate, rating });

export const ids = (items: TestItem[]) => items.map((i) => i.id);

/** A way to watch on a service, with no deep link. */
export const option = (serviceId: string, name: string, logoUrl: string | null = null) => ({
  serviceId,
  name,
  link: null,
  logoUrl,
});

/** The opening tag of the server-rendered button labelled `label`, if there is one. */
export function buttonTag(body: string, label: string): string | undefined {
  const button = body.split("<button").find((part) => part.split("</button>")[0].includes(label));
  return button && `<button${button.slice(0, button.indexOf(">") + 1)}`;
}

/** Whether a tag has the `disabled` attribute, as opposed to Tailwind's `disabled:` classes. */
export function isDisabled(tag: string | undefined): boolean {
  return tag !== undefined && /\sdisabled(?=[\s>=])/.test(tag);
}
