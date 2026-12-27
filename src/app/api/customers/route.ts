import { getDb } from "@/db";
import { customers } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { fetchCustomerSummaries } from "@/lib/ledger-queries";
import { customerSchema } from "@/lib/validators";
import { handleApiError, jsonNoStore } from "@/lib/api-helpers";
import type { CustomerFilters } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(request.url);
    const archiveParam = searchParams.get("archive");
    const archive: CustomerFilters["archive"] =
      archiveParam === "active" || archiveParam === "archived"
        ? archiveParam
        : "all";

    const filters: CustomerFilters = {
      search: searchParams.get("search") ?? undefined,
      status: (searchParams.get("status") as CustomerFilters["status"]) ?? "all",
      archive,
      minDue: searchParams.get("minDue") ?? undefined,
      maxDue: searchParams.get("maxDue") ?? undefined,
      sort: (searchParams.get("sort") as CustomerFilters["sort"]) ?? "highest_due",
    };

    const list = await fetchCustomerSummaries(filters);
    return jsonNoStore({ customers: list });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth();
    const body = await request.json();
    const parsed = customerSchema.parse(body);

    const db = getDb();
    const [created] = await db
      .insert(customers)
      .values({
        name: parsed.name,
        phone: parsed.phone,
        email: parsed.email,
        address: parsed.address,
        notes: parsed.notes,
        creditLimit: parsed.creditLimit !== null ? parsed.creditLimit.toFixed(2) : null,
      })
      .returning();

    if (!created) {
      return jsonNoStore(
        { error: "Customer could not be saved.", code: "WRITE_FAILED" },
        { status: 500 }
      );
    }

    return jsonNoStore(
      {
        customer: {
          ...created,
          creditLimit: created.creditLimit !== null ? Number(created.creditLimit) : null,
          isArchived: Boolean(created.isArchived),
          archivedAt: created.archivedAt ? created.archivedAt.toISOString() : null,
          archivedReason: created.archivedReason ?? null,
          totalCredit: 0,
          totalPaid: 0,
          balanceDue: 0,
          transactionCount: 0,
          lastTransactionDate: null,
          lastCreditDate: null,
          lastPaymentDate: null,
          isOverLimit: false,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
