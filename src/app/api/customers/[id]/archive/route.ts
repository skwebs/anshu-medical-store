import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { customers } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { fetchCustomerById } from "@/lib/ledger-queries";
import { archiveCustomerSchema } from "@/lib/validators";
import { handleApiError, isValidUuid, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonNoStore({ error: "Invalid customer ID" }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = archiveCustomerSchema.parse(body ?? {});

    const db = getDb();
    const [existing] = await db
      .select({ id: customers.id, isArchived: customers.isArchived })
      .from(customers)
      .where(eq(customers.id, id))
      .limit(1);

    if (!existing) {
      return jsonNoStore({ error: "Customer not found" }, { status: 404 });
    }

    if (!existing.isArchived) {
      await db
        .update(customers)
        .set({
          isArchived: true,
          archivedAt: new Date(),
          archivedReason: parsed.reason,
          updatedAt: new Date(),
        })
        .where(eq(customers.id, id));
    }

    const summary = await fetchCustomerById(id);
    return jsonNoStore({ customer: summary });
  } catch (error) {
    return handleApiError(error);
  }
}
