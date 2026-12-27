import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { customers } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { fetchCustomerById } from "@/lib/ledger-queries";
import { customerSchema } from "@/lib/validators";
import { handleApiError, isValidUuid, jsonNoStore } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonNoStore({ error: "Invalid customer ID" }, { status: 400 });
    }

    const customer = await fetchCustomerById(id);
    if (!customer) {
      return jsonNoStore({ error: "Customer not found" }, { status: 404 });
    }
    return jsonNoStore({ customer });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonNoStore({ error: "Invalid customer ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = customerSchema.parse(body);

    const db = getDb();
    const [updated] = await db
      .update(customers)
      .set({
        name: parsed.name,
        phone: parsed.phone,
        email: parsed.email,
        address: parsed.address,
        notes: parsed.notes,
        creditLimit: parsed.creditLimit !== null ? parsed.creditLimit.toFixed(2) : null,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, id))
      .returning();

    if (!updated) {
      return jsonNoStore({ error: "Customer not found" }, { status: 404 });
    }

    const summary = await fetchCustomerById(id);
    return jsonNoStore({ customer: summary });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    await requireAuth();
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonNoStore({ error: "Invalid customer ID" }, { status: 400 });
    }

    const customer = await fetchCustomerById(id);
    if (!customer) {
      return jsonNoStore({ error: "Customer not found" }, { status: 404 });
    }

    return jsonNoStore(
      {
        error:
          customer.transactionCount > 0
            ? `Cannot permanently delete ${customer.name} because they have ${customer.transactionCount} transaction record${customer.transactionCount === 1 ? "" : "s"}. Archive this customer instead to keep financial history safe.`
            : "Customer records cannot be permanently deleted. Archive this customer instead.",
        code: "ARCHIVE_REQUIRED",
        transactionCount: customer.transactionCount,
      },
      { status: 409 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
