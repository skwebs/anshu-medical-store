import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function getDatabaseUrl(): string | null {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return null;
  // Strip accidental surrounding quotes from .env files
  const cleaned = raw.replace(/^["']|["']$/g, "").trim();
  return cleaned || null;
}

export function isDatabaseConfigured(): boolean {
  const url = getDatabaseUrl();
  if (!url) return false;
  if (url.includes("USER:PASSWORD@HOST")) return false;
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

function createDb() {
  const url = getDatabaseUrl();
  if (!url || !isDatabaseConfigured()) {
    throw new DatabaseNotConfiguredError();
  }
  const sql = neon(url, {
    fetchOptions: {
      cache: "no-store",
    },
  });
  return drizzle(sql, { schema });
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "NeonDB DATABASE_URL is not configured or invalid. Add a valid postgresql:// URL to .env.local and restart the server."
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

let _db: ReturnType<typeof createDb> | null = null;
let _dbUrl: string | null = null;

/**
 * Lazily initializes the Neon HTTP Drizzle client with `cache: "no-store"`
 * so Next.js never serves stale DB results and `next build` stays safe
 * before DATABASE_URL is configured.
 */
export function getDb() {
  const currentUrl = getDatabaseUrl();
  if (!_db || _dbUrl !== currentUrl) {
    _db = createDb();
    _dbUrl = currentUrl;
  }
  return _db;
}

export type DbClient = ReturnType<typeof createDb>;
