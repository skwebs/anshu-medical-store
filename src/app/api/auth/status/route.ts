import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { users } from "@/db/schema";
import { isSchemaError, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonNoStore({
      databaseConfigured: false,
      hasOwner: false,
      error: "DATABASE_URL is not configured yet.",
    });
  }

  try {
    const db = getDb();
    const [row] = await db.select({ count: sql<string>`COUNT(*)` }).from(users);
    return jsonNoStore({
      databaseConfigured: true,
      hasOwner: Number(row?.count ?? 0) > 0,
    });
  } catch (err) {
    console.error("[Auth Status]", err);
    if (isSchemaError(err)) {
      return jsonNoStore({
        databaseConfigured: true,
        hasOwner: false,
        schemaMissing: true,
        error: "Database tables not initialized yet. Run `npm run db:push`.",
      });
    }
    return jsonNoStore(
      {
        databaseConfigured: true,
        hasOwner: false,
        connectionError: true,
        error: "Unable to reach NeonDB. Check DATABASE_URL, SSL, and network connectivity.",
      },
      { status: 503 }
    );
  }
}
