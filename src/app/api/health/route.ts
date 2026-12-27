import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { isSchemaError, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonNoStore(
      {
        ok: false,
        databaseConfigured: false,
        code: "DB_NOT_CONFIGURED",
        message: "DATABASE_URL is not configured yet in .env.local.",
      },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return jsonNoStore({ ok: true, databaseConfigured: true });
  } catch (err) {
    console.error("[Health Check]", err);
    return jsonNoStore(
      {
        ok: false,
        databaseConfigured: true,
        code: isSchemaError(err) ? "SCHEMA_MISMATCH" : "DB_CONNECTION_ERROR",
        message: isSchemaError(err)
          ? "Database tables are missing. Run `npm run db:push`."
          : "Unable to connect to NeonDB. Check DATABASE_URL and network access.",
      },
      { status: 503 }
    );
  }
}
