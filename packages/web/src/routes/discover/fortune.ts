/** A fortune's words either side of the title it foretells. */
export type Fortune = { before: string; after: string };

const SPIRITS: Fortune = { before: "The spirits see ", after: " in your future." };

const FORTUNES: Fortune[] = [
  SPIRITS,
  { before: "You will soon consume ", after: ", and you will not regret it." },
  { before: "A stranger will press ", after: " upon you. Accept it." },
  { before: "The cards reveal ", after: ". The cards are never wrong." },
  { before: "Cross this palm and receive ", after: "." },
];

/** The fortune on `handle`'s card. Chosen by handle, so it stays the same between visits. */
export function fortuneFor(handle: string): Fortune {
  let hash = 0;
  for (const char of handle) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return FORTUNES[hash % FORTUNES.length] ?? SPIRITS;
}
