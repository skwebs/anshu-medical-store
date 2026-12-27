import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { shopSettings, users } from "@/db/schema";
import { createSession, hashPassword, setSessionCookie } from "@/lib/auth";
import { setupOwnerSchema } from "@/lib/validators";
import { handleApiError, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = setupOwnerSchema.parse(body);

    const db = getDb();
    const [existing] = await db.select({ count: sql<string>`COUNT(*)` }).from(users);
    if (Number(existing?.count ?? 0) > 0) {
      return jsonNoStore(
        { error: "An owner account is already configured. Please sign in instead." },
        { status: 403 }
      );
    }

    const email = parsed.email.toLowerCase();
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.name,
        email,
        passwordHash: hashPassword(parsed.password),
        role: "owner",
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      });

    await db
      .insert(shopSettings)
      .values({
        id: "default",
        shopName: parsed.shopName?.trim() || "Anshu Medical Store",
      })
      .onConflictDoNothing();

    const { token, expiresAt } = await createSession(created.id);
    await setSessionCookie(token, expiresAt, request);

    return jsonNoStore({ user: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
