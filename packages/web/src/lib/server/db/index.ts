import { DATABASE_AUTH_TOKEN, DATABASE_URL } from "$app/env/private";
import type { DataContext } from "../context";
import { createDb } from "./client";

if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");

export const data: DataContext = {
  db: createDb(DATABASE_URL, DATABASE_AUTH_TOKEN),
  now: () => new Date(),
  newId: () => crypto.randomUUID(),
};
