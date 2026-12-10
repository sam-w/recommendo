/** A plain object, such as parsed JSON; not null or an array. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `value` as an http(s) URL, resolved against `base` when relative; undefined otherwise. */
export function parseHttpUrl(value: string, base?: URL): URL | undefined {
  if (!URL.canParse(value, base)) return undefined;
  const url = new URL(value, base);
  return url.protocol === "http:" || url.protocol === "https:" ? url : undefined;
}
