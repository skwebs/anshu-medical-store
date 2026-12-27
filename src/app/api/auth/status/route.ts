import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { users } from "@/db/schema";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      databaseConfigured: false,
      hasOwner: false,
      error: "DATABASE_URL is not configured yet.",
    });
  }

  try {
    const db = getDb();
    const [row] = await db.select({ count: sql<string>`COUNT(*)` }).from(users);
    return NextResponse.json({
      databaseConfigured: true,
      hasOwner: Number(row?.count ?? 0) > 0,
    });
  } catch (err) {
    console.error("[Auth Status]", err);
    return NextResponse.json({
      databaseConfigured: true,
      hasOwner: false,
      schemaMissing: true,
      error: "Database tables not initialized yet. Run `npm run db:push`.",
    });
  }
}
