import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      ok: false,
      databaseConfigured: false,
      message: "DATABASE_URL is not configured yet in .env.local.",
    });
  }

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ ok: true, databaseConfigured: true });
  } catch (err) {
    console.error("[Health Check]", err);
    return NextResponse.json(
      {
        ok: false,
        databaseConfigured: true,
        message: "Unable to connect to NeonDB. Check DATABASE_URL and run db:push.",
      },
      { status: 503 }
    );
  }
}
