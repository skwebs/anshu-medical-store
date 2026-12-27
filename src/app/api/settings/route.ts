import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { shopSettings } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getShopSettings } from "@/lib/ledger-queries";
import { shopSettingsSchema } from "@/lib/validators";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireAuth();
    const settings = await getShopSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAuth();
    const body = await request.json();
    const parsed = shopSettingsSchema.parse(body);

    const db = getDb();
    const [saved] = await db
      .insert(shopSettings)
      .values({
        id: "default",
        shopName: parsed.shopName,
        tagline: parsed.tagline,
        phone: parsed.phone,
        email: parsed.email,
        address: parsed.address,
        gstNumber: parsed.gstNumber,
        dlNumber: parsed.dlNumber,
        upiId: parsed.upiId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: shopSettings.id,
        set: {
          shopName: parsed.shopName,
          tagline: parsed.tagline,
          phone: parsed.phone,
          email: parsed.email,
          address: parsed.address,
          gstNumber: parsed.gstNumber,
          dlNumber: parsed.dlNumber,
          upiId: parsed.upiId,
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json({
      settings: {
        ...saved,
        updatedAt: saved.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
