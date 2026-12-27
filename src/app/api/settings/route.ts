import { getDb } from "@/db";
import { shopSettings } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getShopSettings } from "@/lib/ledger-queries";
import { shopSettingsSchema } from "@/lib/validators";
import { handleApiError, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAuth();
    const settings = await getShopSettings();
    return jsonNoStore({ settings });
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

    if (!saved) {
      return jsonNoStore(
        { error: "Shop settings could not be saved.", code: "WRITE_FAILED" },
        { status: 500 }
      );
    }

    return jsonNoStore({
      settings: {
        ...saved,
        updatedAt: saved.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
