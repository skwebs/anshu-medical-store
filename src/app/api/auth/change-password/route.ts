import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, requireAuth, verifyPassword } from "@/lib/auth";
import { changePasswordSchema } from "@/lib/validators";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(request: Request) {
  try {
    const authUser = await requireAuth();
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);

    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.id, authUser.id)).limit(1);
    if (!row || !verifyPassword(parsed.currentPassword, row.passwordHash)) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(parsed.newPassword),
        updatedAt: new Date(),
      })
      .where(eq(users.id, authUser.id));

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
