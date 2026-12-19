// Which build is running, read from SvelteKit's `version.name`. `vite.config.ts` sets it to
// `<commit>@<ISO build time>`.

// Sydney, like the app's servers, so the page renders the same on the server and in the browser.
const BUILT_AT = new Intl.DateTimeFormat("en-AU", {
  timeZone: "Australia/Sydney",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** For example "a1b2c3d · 19 Dec, 3:51 pm". A name in any other form is returned as it is. */
export function describeVersion(name: string): string {
  const [commit, builtAt, ...rest] = name.split("@");
  const date = new Date(builtAt ?? "");
  if (!commit || rest.length > 0 || Number.isNaN(date.getTime())) return name;
  return `${commit} · ${BUILT_AT.format(date)}`;
}
