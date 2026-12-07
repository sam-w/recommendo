import type { Db } from "./db/client";

/** What data functions need. Tests pass a fixed clock and predictable ids. */
export type DataContext = {
  db: Db;
  now: () => Date;
  newId: () => string;
};
