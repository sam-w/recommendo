/** Whether `test` holds for `error` or any error in its `cause` chain. */
export function someCause(error: unknown, test: (error: Error) => boolean): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (test(e)) return true;
  }
  return false;
}

/**
 * Whether `error` comes from SQLite rejecting a write to a unique index, named by its columns as
 * SQLite reports them, e.g. "profile.handle".
 */
export function isUniqueViolation(error: unknown, columns: string): boolean {
  return someCause(error, (e) => e.message.includes(`UNIQUE constraint failed: ${columns}`));
}
