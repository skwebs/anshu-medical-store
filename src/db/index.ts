import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("USER:PASSWORD@HOST"));
}

function createDb() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new DatabaseNotConfiguredError();
  }
  const sql = neon(url);
  return drizzle(sql, { schema });
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "NeonDB DATABASE_URL is not configured. Add it to your .env.local file and restart the server."
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

let _db: ReturnType<typeof createDb> | null = null;

/**
 * Lazily initializes the Neon HTTP Drizzle client so `next build` succeeds
 * cleanly even before DATABASE_URL is configured.
 */
export function getDb() {
  if (!_db) {
    _db = createDb();
  }
  return _db;
}

export type DbClient = ReturnType<typeof createDb>;
